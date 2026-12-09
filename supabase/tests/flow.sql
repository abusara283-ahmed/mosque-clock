-- اختبار التدفق كاملاً على Postgres محلي (مع بديل مبسّط لـ auth): node لا يلزم
\set ON_ERROR_STOP 1
insert into auth.users(id,email) values ('11111111-1111-1111-1111-111111111111','admin@x'),('22222222-2222-2222-2222-222222222222','sup@x'),('33333333-3333-3333-3333-333333333333','other@x');
insert into mc_admin_emails values ('admin@x');
set role authenticated;
set request.uid = '11111111-1111-1111-1111-111111111111'; select mc_me()->>'role' as admin_role;
set request.uid = '22222222-2222-2222-2222-222222222222'; select mc_me()->>'role' as sup_role;
set request.uid = '33333333-3333-3333-3333-333333333333'; select mc_me()->>'role' as other_role;
reset role;
-- الشاشة أول مرة: رمز ربط
set role anon;
select mc_device_sync('aaaaaaaa-0000-0000-0000-000000000001','secret-secret-secret-secret-1','{"version":"17.0.0"}') ->> 'paired' as paired1;
select (mc_device_sync('aaaaaaaa-0000-0000-0000-000000000001','secret-secret-secret-secret-1') ->> 'pairCode') ~ '^\d{6}$' as has_code;
-- سر خاطئ يُرفض
do $$ begin perform mc_device_sync('aaaaaaaa-0000-0000-0000-000000000001','WRONG-secret-secret-secret-1'); raise exception 'should fail'; exception when others then if sqlerrm = 'should fail' then raise; end if; end $$;
-- anon لا يقرأ الجداول
do $$ begin perform * from mc_devices; raise exception 'should fail'; exception when insufficient_privilege then null; end $$;
reset role;
select pair_code as code from mc_devices limit 1 \gset
-- المدير: مسجد + ربط + أمر
set role authenticated; set request.uid = '11111111-1111-1111-1111-111111111111';
insert into mc_mosques(name) values ('جامع الاختبار');
select mc_pair_device(:'code', (select id from mc_mosques limit 1), 'القاعة') is not null as paired;
do $$ begin perform secret_hash from mc_devices; raise exception 'should fail'; exception when insufficient_privilege then null; end $$;
select mc_send_command(array['aaaaaaaa-0000-0000-0000-000000000001'::uuid], 'announce', '{"ann":{"id":"c1","title":"درس","text":"بعد العشاء"}}') as sent;
update mc_profiles set role='supervisor' where email='sup@x';
insert into mc_mosque_supervisors select id, '22222222-2222-2222-2222-222222222222' from mc_mosques;
reset role;
-- المشرف: يرى مسجده، ويرسل إعلاناً، ولا يغيّر الإعدادات
set role authenticated; set request.uid = '22222222-2222-2222-2222-222222222222';
select count(*) as sup_sees_devices from mc_devices;
select mc_send_command(array['aaaaaaaa-0000-0000-0000-000000000001'::uuid], 'time_sync') as sup_sent;
do $$ begin perform mc_send_command(array['aaaaaaaa-0000-0000-0000-000000000001'::uuid], 'settings', '{"patch":{}}'); raise exception 'should fail'; exception when others then if sqlerrm = 'should fail' then raise; end if; end $$;
do $$ begin perform * from mc_audit_log; if found then raise exception 'sup sees audit'; end if; end $$;
reset role;
-- غير المعيّن لا يرى شيئاً
set role authenticated; set request.uid = '33333333-3333-3333-3333-333333333333';
select count(*) as other_sees from mc_devices;
do $$ begin perform mc_send_command(array['aaaaaaaa-0000-0000-0000-000000000001'::uuid], 'announce', '{}'); raise exception 'should fail'; exception when others then if sqlerrm = 'should fail' then raise; end if; end $$;
reset role;
-- الشاشة تسحب الأوامر ثم تُبلّغ
set role anon;
select jsonb_array_length(mc_device_sync('aaaaaaaa-0000-0000-0000-000000000001','secret-secret-secret-secret-1','{}','[]', 1000, 2000)->'commands') as pulled;
select mc_device_sync('aaaaaaaa-0000-0000-0000-000000000001','secret-secret-secret-secret-1','{}',
  (select jsonb_agg(jsonb_build_object('id',id,'ok',true,'msg','تم')) from (select 1) x, lateral (select id from (values (1),(2)) v(id)) y)) ->> 'mosque' as mosque;
reset role;
select kind, status from mc_commands order by id;
select action from mc_audit_log order by id;
