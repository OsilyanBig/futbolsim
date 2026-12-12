begin;
do $$
declare uid uuid:=gen_random_uuid();admin_id uuid:=gen_random_uuid();roster text[];sid uuid;a jsonb;
begin
 insert into auth.users(id,email,email_confirmed_at,is_anonymous) select u,u::text||'@example.invalid',now(),false from unnest(array[uid,admin_id]) u;
 update public.fs_profiles set is_admin=true where user_id=admin_id;
 perform set_config('request.jwt.claim.sub',admin_id::text,true);
 perform public.fs_admin_setting('free_weekly_credits','47','Allowances regression');
 perform public.fs_admin_setting('free_weekly_downloads','8','Allowances regression');
 perform public.fs_admin_setting('free_watermark','false','Allowances regression');
 perform public.fs_admin_setting('match_cost','3','Allowances regression');
 perform public.fs_admin_setting('tournament_cost','17','Allowances regression');
 perform public.fs_admin_promo('TEST-'||substr(admin_id::text,1,8), 'credits',10,null,now()-interval '1 day',now()+interval '2 days',1,'Synthetic promotion test');
 perform set_config('request.jwt.claim.sub',uid::text,true);
 a:=public.fs_account();
 if a->>'credits'<>'47' or a->>'downloads'<>'8' or a->>'watermark'<>'false' or a->>'match_cost'<>'3' or a->>'tournament_cost'<>'17' then raise exception 'Settings snapshot regression';end if;
 select teams into roster from fs_private.team_groups where name='Süper Lig';
 sid:=(public.fs_start(gen_random_uuid(),'match','super-lig','classic',roster[1:2])->>'id')::uuid;
 if (select cost<>3 or watermark from public.fs_sessions where id=sid) then raise exception 'Settings admission regression';end if;
 perform public.fs_finish(sid,'{}');perform public.fs_export(sid);
 perform public.fs_start(gen_random_uuid(),'tournament','super-lig','classic',roster);
 perform public.fs_promo('TEST-'||substr(admin_id::text,1,8));perform public.fs_promo('TEST-'||substr(admin_id::text,1,8));
 a:=public.fs_account();
 if a->>'credits'<>'37' or a->>'downloads'<>'7' or a->>'promo_credits'<>'10' then raise exception 'Configured spend, send and promotion';end if;
end $$;
rollback;
