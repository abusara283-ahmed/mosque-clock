-- الإصدار ١٨: الملفات العامة (المواقيت والمحتوى): الشاشة تقرأ، والمدير وحده ينشر ويستعيد
\set ON_ERROR_STOP 1
set role anon;
select mc_public_index() as empty_index;
do $$ begin perform mc_public_publish('content','marquee','{"text":"x"}'); raise exception 'should fail'; exception when others then if sqlerrm = 'should fail' then raise; end if; end $$;
do $$ begin perform * from mc_public_files; raise exception 'should fail'; exception when insufficient_privilege then null; end $$;
reset role;
-- المشرف لا ينشر
set role authenticated; set request.uid = '22222222-2222-2222-2222-222222222222';
do $$ begin perform mc_public_publish('content','marquee','{"text":"x"}'); raise exception 'should fail'; exception when others then if sqlerrm = 'should fail' then raise; end if; end $$;
reset role;
-- المدير ينشر مرتين ثم يستعيد
set role authenticated; set request.uid = '11111111-1111-1111-1111-111111111111';
select (mc_public_publish('content','marquee','{"text":"[حكمة] الأول","name":"a.txt"}', 1)->>'version')::bigint > 202600000000 as v1_ok;
select (mc_public_publish('content','marquee','{"text":"[حكمة] الثاني","name":"b.txt"}', 1)->>'version')::bigint as v2 \gset
select mc_public_publish('times','مسقط','{"wilayah":"مسقط","table":{"01-01":["05:30","06:50","12:20","15:25","17:45","19:00"]}}', 365) is not null as times_ok;
do $$ begin perform mc_public_publish('content','other','{"text":"x"}'); raise exception 'should fail'; exception when others then if sqlerrm = 'should fail' then raise; end if; end $$;
select jsonb_array_length(mc_public_admin_list()) as admin_list;
select (mc_public_restore('content','marquee')->>'version')::bigint > :v2 as restore_newer;
reset role;
set role anon;
select mc_public_get('content','marquee')->'body'->>'text' as after_restore;
select jsonb_array_length(mc_public_index()) as index_n;
select mc_public_get('times','مسقط')->'body'->>'wilayah' as times_w;
reset role;
select action from mc_audit_log where action like 'public%' order by id;
