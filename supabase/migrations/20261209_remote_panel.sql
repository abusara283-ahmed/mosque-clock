-- الإصدار ١٧: لوحة التحكم عن بُعد بالمساجد
-- الجداول: الحسابات والأدوار، المساجد، المشرفون، الشاشات، طابور الأوامر، سجل التدقيق.
-- الشاشات لا تملك حساباً: تتعرف بمعرّف وسر عشوائيين تولّدهما أول مرة، ولا تصل إلا لدالة mc_device_sync.

create extension if not exists pgcrypto with schema extensions;

-- ——— الحسابات ———
create table public.mc_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text,
  role text not null default 'pending' check (role in ('admin', 'supervisor', 'pending')),
  created_at timestamptz not null default now()
);

create table public.mc_mosques (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  city text,
  notes text,
  created_at timestamptz not null default now()
);

create table public.mc_mosque_supervisors (
  mosque_id uuid not null references public.mc_mosques(id) on delete cascade,
  user_id uuid not null references public.mc_profiles(id) on delete cascade,
  primary key (mosque_id, user_id)
);

create table public.mc_devices (
  id uuid primary key,
  secret_hash text not null,
  mosque_id uuid references public.mc_mosques(id) on delete set null,
  label text,
  pair_code text unique,
  pair_code_expires timestamptz,
  app_version text,
  screen_name text,
  info jsonb not null default '{}'::jsonb,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  shown_offset_ms integer,   -- الساعة المعروضة ناقص وقت الخادم
  device_offset_ms integer,  -- ساعة الجهاز الخام ناقص وقت الخادم
  time_level text,           -- green | yellow | gray | red من ClockSync
  paired_at timestamptz
);
create index mc_devices_mosque_idx on public.mc_devices(mosque_id);

create table public.mc_commands (
  id bigint generated always as identity primary key,
  device_id uuid not null references public.mc_devices(id) on delete cascade,
  mosque_id uuid references public.mc_mosques(id) on delete set null,
  kind text not null check (kind in ('announce', 'remove_announcement', 'settings', 'brightness', 'time_sync', 'time_adjust', 'screen', 'update_app', 'reload')),
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'delivered', 'executed', 'failed', 'cancelled', 'expired')),
  result text,
  batch uuid,
  created_by uuid references public.mc_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  delivered_at timestamptz,
  done_at timestamptz,
  expires_at timestamptz
);
create index mc_commands_device_pending_idx on public.mc_commands(device_id) where status in ('pending', 'delivered');
create index mc_commands_mosque_idx on public.mc_commands(mosque_id, created_at desc);

create table public.mc_audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid,
  user_email text,
  action text not null,
  mosque_id uuid,
  device_id uuid,
  details jsonb not null default '{}'::jsonb
);
create index mc_audit_at_idx on public.mc_audit_log(at desc);

-- بريد المدير (يُضاف عند التثبيت: insert into mc_admin_emails values ('...'))
create table public.mc_admin_emails (email text primary key);
alter table public.mc_admin_emails enable row level security;
revoke all on public.mc_admin_emails from anon, authenticated;

-- ——— دوال الصلاحيات ———
create or replace function public.mc_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from mc_profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.mc_can_manage(p_mosque uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.mc_is_admin() or exists (
    select 1 from mc_mosque_supervisors ms join mc_profiles p on p.id = ms.user_id
    where ms.mosque_id = p_mosque and ms.user_id = auth.uid() and p.role = 'supervisor');
$$;

create or replace function public.mc_audit(p_action text, p_mosque uuid, p_device uuid, p_details jsonb) returns void
language sql security definer set search_path = public as $$
  insert into mc_audit_log(user_id, user_email, action, mosque_id, device_id, details)
  values (auth.uid(), (select email from mc_profiles where id = auth.uid()), p_action, p_mosque, p_device, coalesce(p_details, '{}'::jsonb));
$$;

-- المشروع مشترك مع تطبيق آخر: لا مُشغّل على auth.users. الحساب يُنشأ عند أول دخول للوحة (mc_me):
-- البريد المسجّل في mc_admin_emails يصبح المدير، والبقية «بانتظار الموافقة» حتى يعيّنهم المدير مشرفين
create or replace function public.mc_me() returns jsonb
language plpgsql security definer set search_path = public as $$
declare p mc_profiles; u record;
begin
  if auth.uid() is null then raise exception 'سجّل الدخول أولاً'; end if;
  select * into p from mc_profiles where id = auth.uid();
  if not found then
    select email, raw_user_meta_data into u from auth.users where id = auth.uid();
    perform pg_advisory_xact_lock(4207);
    insert into mc_profiles(id, email, name, role)
    values (auth.uid(), u.email, coalesce(u.raw_user_meta_data->>'name', split_part(u.email, '@', 1)),
            case when lower(u.email) in (select lower(email) from mc_admin_emails) then 'admin' else 'pending' end)
    returning * into p;
  end if;
  return jsonb_build_object('id', p.id, 'email', p.email, 'name', p.name, 'role', p.role);
end $$;

-- ——— سجل التدقيق التلقائي لتغييرات الجداول ———
create or replace function public.mc_audit_trigger() returns trigger
language plpgsql security definer set search_path = public as $$
declare r jsonb; o jsonb; m uuid; d uuid;
begin
  r := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  if tg_table_name = 'mc_devices' then
    -- الشاشة نفسها تحدّث last_seen كثيراً: نسجّل فقط ما يغيّره إنسان
    if tg_op = 'UPDATE' and old.mosque_id is not distinct from new.mosque_id and old.label is not distinct from new.label then return null; end if;
    if auth.uid() is null then return null; end if;
    r := r - 'secret_hash' - 'info'; d := (r->>'id')::uuid;
  end if;
  if tg_table_name = 'mc_profiles' then r := jsonb_build_object('id', r->'id', 'email', r->'email', 'role', r->'role'); end if;
  if tg_table_name = 'mc_mosques' then m := (r->>'id')::uuid; else m := (r->>'mosque_id')::uuid; end if;
  if tg_op = 'UPDATE' then
    if tg_table_name = 'mc_devices' then o := jsonb_build_object('mosque_id', old.mosque_id, 'label', old.label);
    elsif tg_table_name = 'mc_profiles' then o := jsonb_build_object('role', old.role);
    else o := to_jsonb(old); end if;
    r := jsonb_build_object('new', r, 'old', o);
  end if;
  perform public.mc_audit(tg_table_name || '.' || lower(tg_op), m, d, r);
  return null;
end $$;
create trigger mc_audit_mosques after insert or update or delete on public.mc_mosques for each row execute function public.mc_audit_trigger();
create trigger mc_audit_supervisors after insert or delete on public.mc_mosque_supervisors for each row execute function public.mc_audit_trigger();
create trigger mc_audit_profiles after update on public.mc_profiles for each row execute function public.mc_audit_trigger();
create trigger mc_audit_devices after update or delete on public.mc_devices for each row execute function public.mc_audit_trigger();

-- ——— أمان الصفوف ———
alter table public.mc_profiles enable row level security;
alter table public.mc_mosques enable row level security;
alter table public.mc_mosque_supervisors enable row level security;
alter table public.mc_devices enable row level security;
alter table public.mc_commands enable row level security;
alter table public.mc_audit_log enable row level security;

create policy mc_profiles_read on public.mc_profiles for select to authenticated using (id = auth.uid() or public.mc_is_admin());
create policy mc_profiles_admin on public.mc_profiles for update to authenticated using (public.mc_is_admin()) with check (public.mc_is_admin());

create policy mc_mosques_read on public.mc_mosques for select to authenticated using (public.mc_can_manage(id));
create policy mc_mosques_admin_ins on public.mc_mosques for insert to authenticated with check (public.mc_is_admin());
create policy mc_mosques_admin_upd on public.mc_mosques for update to authenticated using (public.mc_is_admin()) with check (public.mc_is_admin());
create policy mc_mosques_admin_del on public.mc_mosques for delete to authenticated using (public.mc_is_admin());

create policy mc_sup_read on public.mc_mosque_supervisors for select to authenticated using (public.mc_is_admin() or user_id = auth.uid());
create policy mc_sup_admin_ins on public.mc_mosque_supervisors for insert to authenticated with check (public.mc_is_admin());
create policy mc_sup_admin_del on public.mc_mosque_supervisors for delete to authenticated using (public.mc_is_admin());

create policy mc_devices_read on public.mc_devices for select to authenticated using (mosque_id is not null and public.mc_can_manage(mosque_id));
create policy mc_devices_admin_del on public.mc_devices for delete to authenticated using (public.mc_is_admin());

create policy mc_commands_read on public.mc_commands for select to authenticated using (mosque_id is not null and public.mc_can_manage(mosque_id));
create policy mc_audit_read on public.mc_audit_log for select to authenticated using (public.mc_is_admin());

-- عمود السر لا يُقرأ أبداً من الواجهة
revoke all on public.mc_devices from authenticated;
revoke all on public.mc_devices, public.mc_commands, public.mc_audit_log from anon;
revoke all on public.mc_profiles, public.mc_mosques, public.mc_mosque_supervisors from anon;
grant select (id, mosque_id, label, pair_code, app_version, screen_name, info, first_seen, last_seen, shown_offset_ms, device_offset_ms, time_level, paired_at) on public.mc_devices to authenticated;

-- ——— دوال الشاشة (بلا حساب، بالمفتاح العام فقط) ———
create or replace function public.mc_device_check(p_id uuid, p_secret text) returns public.mc_devices
language plpgsql security definer set search_path = public, extensions as $$
declare d mc_devices; h text;
begin
  if p_id is null or length(coalesce(p_secret, '')) < 24 or length(p_secret) > 200 then raise exception 'bad device credentials'; end if;
  h := encode(extensions.digest(p_secret, 'sha256'), 'hex');
  select * into d from mc_devices where id = p_id;
  if not found then
    -- تنظيف شاشات لم تُربط منذ ٦٠ يوماً
    delete from mc_devices where mosque_id is null and last_seen < now() - interval '60 days';
    insert into mc_devices(id, secret_hash) values (p_id, h) returning * into d;
  elsif d.secret_hash <> h then
    raise exception 'bad device credentials';
  end if;
  return d;
end $$;

create or replace function public.mc_new_pair_code() returns text
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  loop
    c := lpad((floor(random() * 1000000))::int::text, 6, '0');
    exit when not exists (select 1 from mc_devices where pair_code = c);
  end loop;
  return c;
end $$;

-- مزامنة واحدة: تُبلّغ نتائج الأوامر السابقة (p_acks)، وتحدّث الحالة، وتُرجع رمز الربط أو الأوامر المنتظرة
-- p_acks: [{ "id": 12, "ok": true, "msg": "..." }]
-- p_client_ms: الوقت المعروض في الشاشة (ClockSync.now) لحظة الإرسال، p_device_ms: ساعة الجهاز الخام
create or replace function public.mc_device_sync(p_id uuid, p_secret text, p_info jsonb default '{}'::jsonb,
  p_acks jsonb default '[]'::jsonb, p_client_ms bigint default null, p_device_ms bigint default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare d mc_devices; srv bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint; a jsonb; cmds jsonb; mname text;
begin
  d := public.mc_device_check(p_id, p_secret);
  if jsonb_typeof(p_acks) = 'array' then
    for a in select * from jsonb_array_elements(p_acks) limit 200 loop
      update mc_commands set status = case when (a->>'ok')::boolean then 'executed' else 'failed' end,
        result = left(a->>'msg', 500), done_at = now()
      where id = (a->>'id')::bigint and device_id = d.id and status in ('pending', 'delivered');
    end loop;
  end if;
  update mc_commands set status = 'expired', done_at = now()
    where device_id = d.id and status in ('pending', 'delivered') and expires_at is not null and expires_at < now();
  if d.mosque_id is null and (d.pair_code is null or d.pair_code_expires < now()) then
    d.pair_code := public.mc_new_pair_code(); d.pair_code_expires := now() + interval '30 days';
  end if;
  update mc_devices set last_seen = now(),
    info = case when jsonb_typeof(p_info) = 'object' and length(p_info::text) < 8000 then p_info else info end,
    app_version = coalesce(left(p_info->>'version', 40), app_version),
    screen_name = coalesce(left(p_info->>'screenName', 80), screen_name),
    time_level = coalesce(left(p_info->>'timeLevel', 10), time_level),
    shown_offset_ms = case when p_client_ms is null then shown_offset_ms else greatest(-2147483000, least(2147483000, p_client_ms - srv)) end,
    device_offset_ms = case when p_device_ms is null then device_offset_ms else greatest(-2147483000, least(2147483000, p_device_ms - srv)) end,
    pair_code = d.pair_code, pair_code_expires = d.pair_code_expires
  where id = d.id;
  if d.mosque_id is null then
    return jsonb_build_object('paired', false, 'pairCode', d.pair_code, 'serverMs', srv);
  end if;
  select name into mname from mc_mosques where id = d.mosque_id;
  update mc_commands set status = 'delivered', delivered_at = now() where device_id = d.id and status = 'pending';
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'payload', payload, 'at', created_at) order by id), '[]'::jsonb)
    into cmds from (select * from mc_commands where device_id = d.id and status = 'delivered' order by id limit 50) c;
  return jsonb_build_object('paired', true, 'mosque', mname, 'label', d.label, 'serverMs', srv, 'commands', cmds);
end $$;

-- ——— دوال اللوحة ———
create or replace function public.mc_pair_device(p_code text, p_mosque uuid, p_label text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare d mc_devices;
begin
  if not public.mc_can_manage(p_mosque) then raise exception 'لا صلاحية لهذا المسجد'; end if;
  select * into d from mc_devices where pair_code = trim(p_code) and mosque_id is null and pair_code_expires > now();
  if not found then raise exception 'رمز الربط غير صحيح أو انتهت صلاحيته'; end if;
  update mc_devices set mosque_id = p_mosque, label = nullif(trim(coalesce(p_label, '')), ''), pair_code = null, pair_code_expires = null, paired_at = now() where id = d.id;
  return d.id;
end $$;

create or replace function public.mc_unpair_device(p_device uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m uuid;
begin
  select mosque_id into m from mc_devices where id = p_device;
  if m is null or not public.mc_is_admin() then raise exception 'لا صلاحية'; end if;
  update mc_commands set status = 'cancelled', done_at = now() where device_id = p_device and status in ('pending', 'delivered');
  update mc_devices set mosque_id = null, label = null, paired_at = null where id = p_device;
end $$;

create or replace function public.mc_rename_device(p_device uuid, p_label text) returns void
language plpgsql security definer set search_path = public as $$
declare m uuid;
begin
  select mosque_id into m from mc_devices where id = p_device;
  if m is null or not public.mc_can_manage(m) then raise exception 'لا صلاحية'; end if;
  update mc_devices set label = nullif(trim(coalesce(p_label, '')), '') where id = p_device;
end $$;

-- إرسال أمر لعدة شاشات (يُكتب صف لكل شاشة). المشرف محدود بأوامر الإعلانات والوقت والشاشة.
create or replace function public.mc_send_command(p_devices uuid[], p_kind text, p_payload jsonb default '{}'::jsonb, p_expires_hours integer default null)
returns integer
language plpgsql security definer set search_path = public as $$
declare n integer := 0; d record; b uuid := gen_random_uuid(); adm boolean := public.mc_is_admin();
begin
  if auth.uid() is null then raise exception 'سجّل الدخول أولاً'; end if;
  if not adm and p_kind not in ('announce', 'remove_announcement', 'time_sync', 'screen') then raise exception 'هذا الأمر للمدير فقط'; end if;
  if length(coalesce(p_payload, '{}'::jsonb)::text) > 200000 then raise exception 'الأمر أكبر من المسموح'; end if;
  for d in select id, mosque_id from mc_devices where id = any(p_devices) loop
    if d.mosque_id is null or not public.mc_can_manage(d.mosque_id) then raise exception 'لا صلاحية على إحدى الشاشات'; end if;
    insert into mc_commands(device_id, mosque_id, kind, payload, batch, created_by, expires_at)
    values (d.id, d.mosque_id, p_kind, coalesce(p_payload, '{}'::jsonb), b, auth.uid(),
            case when p_expires_hours > 0 then now() + make_interval(hours => p_expires_hours) end);
    n := n + 1;
  end loop;
  if n = 0 then raise exception 'لم تُختر أي شاشة'; end if;
  perform public.mc_audit('command.' || p_kind, case when (select count(distinct mosque_id) from mc_devices where id = any(p_devices)) = 1 then (select mosque_id from mc_devices where id = p_devices[1]) end,
    case when n = 1 then p_devices[1] end, jsonb_build_object('devices', n, 'batch', b, 'payload', p_payload));
  return n;
end $$;

create or replace function public.mc_cancel_command(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare c mc_commands;
begin
  select * into c from mc_commands where id = p_id;
  if not found or c.mosque_id is null or not public.mc_can_manage(c.mosque_id) then raise exception 'لا صلاحية'; end if;
  update mc_commands set status = 'cancelled', done_at = now() where id = p_id and status in ('pending', 'delivered');
  perform public.mc_audit('command.cancel', c.mosque_id, c.device_id, jsonb_build_object('id', p_id, 'kind', c.kind));
end $$;

-- لا تُنفّذ دوال الإدارة إلا من حساب مسجّل، ودوال الشاشة بالمفتاح العام، والدوال الداخلية لا تُنادى من الخارج
-- (المشروع مشترك: نقيّد دوال mc_ وحدها)
revoke execute on function public.mc_is_admin(), public.mc_can_manage(uuid), public.mc_audit(text, uuid, uuid, jsonb), public.mc_me(),
  public.mc_audit_trigger(), public.mc_device_check(uuid, text), public.mc_new_pair_code(),
  public.mc_device_sync(uuid, text, jsonb, jsonb, bigint, bigint), public.mc_pair_device(text, uuid, text), public.mc_unpair_device(uuid),
  public.mc_rename_device(uuid, text), public.mc_send_command(uuid[], text, jsonb, integer), public.mc_cancel_command(bigint)
  from public, anon, authenticated;
grant execute on function public.mc_device_sync(uuid, text, jsonb, jsonb, bigint, bigint) to anon, authenticated;
grant execute on function public.mc_pair_device(text, uuid, text), public.mc_unpair_device(uuid), public.mc_rename_device(uuid, text),
  public.mc_send_command(uuid[], text, jsonb, integer), public.mc_cancel_command(bigint), public.mc_is_admin(), public.mc_can_manage(uuid), public.mc_me() to authenticated;
grant delete on public.mc_devices to authenticated;
