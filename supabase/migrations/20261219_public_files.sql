-- الإصدار ١٨: ملفات عامة تصل لكل الشاشات (مربوطة أو غير مربوطة)
--   times   / <الولاية>  : جدول مواقيت سنة كاملة { wilayah, table }
--   content / marquee | adhkar | fatawa | tafsir : ملف txt { text, name }
-- القراءة للجميع (الشاشات بالمفتاح العام)، والنشر والاستعادة للمدير فقط. كل نشر يحفظ النسخة السابقة.
-- رقم الإصدار: تاريخ ووقت النشر بتوقيت مسقط YYYYMMDDHHMI (ويزيد واحداً على الأقل عن السابق)، فيبقى متزايداً من أي مصدر.

create table if not exists public.mc_public_files (
  kind text not null check (kind in ('times', 'content')),
  key text not null check (length(key) between 1 and 80),
  version bigint not null,
  pub_date date not null,
  body jsonb not null,
  bytes integer,
  items integer,
  updated_by uuid references public.mc_profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (kind, key)
);
create table if not exists public.mc_public_files_history (
  id bigint generated always as identity primary key,
  kind text not null, key text not null, version bigint not null, pub_date date not null, body jsonb not null,
  items integer, updated_by uuid, updated_at timestamptz not null,
  archived_at timestamptz not null default now()
);
create index if not exists mc_public_files_history_idx on public.mc_public_files_history(kind, key, id desc);
alter table public.mc_public_files enable row level security;
alter table public.mc_public_files_history enable row level security;
revoke all on public.mc_public_files, public.mc_public_files_history from anon, authenticated;

-- قائمة الإصدارات (بلا المحتوى): تفحصها الشاشة لتنزّل الأحدث فقط
create or replace function public.mc_public_index() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'key', key, 'version', version, 'date', pub_date, 'items', items, 'bytes', bytes, 'at', updated_at) order by kind, key), '[]'::jsonb)
  from mc_public_files;
$$;

create or replace function public.mc_public_get(p_kind text, p_key text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('kind', kind, 'key', key, 'version', version, 'date', pub_date, 'items', items, 'body', body)
  from mc_public_files where kind = p_kind and key = p_key;
$$;

create or replace function public.mc_public_publish(p_kind text, p_key text, p_body jsonb, p_items integer default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare old mc_public_files; v bigint; stamp bigint; sz integer;
begin
  if not public.mc_is_admin() then raise exception 'النشر للمدير فقط'; end if;
  if p_kind not in ('times', 'content') then raise exception 'نوع غير معروف'; end if;
  if p_kind = 'content' and p_key not in ('marquee', 'adhkar', 'fatawa', 'tafsir') then raise exception 'قسم محتوى غير معروف'; end if;
  if jsonb_typeof(p_body) <> 'object' then raise exception 'محتوى غير صالح'; end if;
  if p_kind = 'times' and jsonb_typeof(p_body->'table') <> 'object' then raise exception 'لا يوجد جدول'; end if;
  if p_kind = 'content' and jsonb_typeof(p_body->'text') <> 'string' then raise exception 'لا يوجد نص'; end if;
  sz := length(p_body::text);
  if sz > 4000000 then raise exception 'الملف أكبر من المسموح'; end if;
  perform pg_advisory_xact_lock(4218);
  select * into old from mc_public_files where kind = p_kind and key = p_key;
  stamp := to_char(now() at time zone 'Asia/Muscat', 'YYYYMMDDHH24MI')::bigint;
  v := greatest(stamp, coalesce(old.version, 0) + 1);
  if found then
    insert into mc_public_files_history(kind, key, version, pub_date, body, items, updated_by, updated_at)
    values (old.kind, old.key, old.version, old.pub_date, old.body, old.items, old.updated_by, old.updated_at);
  end if;
  insert into mc_public_files(kind, key, version, pub_date, body, bytes, items, updated_by, updated_at)
  values (p_kind, p_key, v, (now() at time zone 'Asia/Muscat')::date, p_body, sz, p_items, auth.uid(), now())
  on conflict (kind, key) do update set version = excluded.version, pub_date = excluded.pub_date, body = excluded.body,
    bytes = excluded.bytes, items = excluded.items, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  perform public.mc_audit('public_publish', null, null, jsonb_build_object('kind', p_kind, 'key', p_key, 'version', v, 'items', p_items, 'bytes', sz));
  return jsonb_build_object('version', v, 'date', (now() at time zone 'Asia/Muscat')::date);
end $$;

-- استعادة النسخة السابقة بضغطة: تُنشر من جديد برقم إصدار أحدث فتصل لكل الشاشات
create or replace function public.mc_public_restore(p_kind text, p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare h mc_public_files_history; r jsonb;
begin
  if not public.mc_is_admin() then raise exception 'للمدير فقط'; end if;
  select * into h from mc_public_files_history where kind = p_kind and key = p_key order by id desc limit 1;
  if not found then raise exception 'لا توجد نسخة سابقة'; end if;
  delete from mc_public_files_history where id = h.id;
  r := public.mc_public_publish(p_kind, p_key, h.body, h.items);
  -- النسخة التي استُبدلت الآن صارت في السجل، فالضغط مرة أخرى يعيدها
  return r || jsonb_build_object('restoredFrom', h.version);
end $$;

-- للوحة: الإصدارات مع عدد النسخ السابقة لكل ملف
create or replace function public.mc_public_admin_list() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.mc_is_admin() then coalesce(jsonb_agg(jsonb_build_object('kind', f.kind, 'key', f.key, 'version', f.version, 'date', f.pub_date, 'items', f.items, 'bytes', f.bytes, 'at', f.updated_at,
    'prev', (select count(*) from mc_public_files_history h where h.kind = f.kind and h.key = f.key)) order by f.kind, f.key), '[]'::jsonb) else '[]'::jsonb end
  from mc_public_files f;
$$;

revoke all on function public.mc_public_index(), public.mc_public_get(text, text), public.mc_public_publish(text, text, jsonb, integer),
  public.mc_public_restore(text, text), public.mc_public_admin_list() from public;
grant execute on function public.mc_public_index(), public.mc_public_get(text, text) to anon, authenticated;
grant execute on function public.mc_public_publish(text, text, jsonb, integer), public.mc_public_restore(text, text), public.mc_public_admin_list() to authenticated;
