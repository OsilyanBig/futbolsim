create table public.fs_memberships(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.fs_profiles on delete cascade,plan text not null,starts_at timestamptz not null default now(),expires_at timestamptz not null,ended_at timestamptz,ending text);
create index fs_memberships_user on public.fs_memberships(user_id,starts_at desc);
alter table public.fs_memberships enable row level security;
revoke all on public.fs_memberships from public,anon,authenticated;
grant select on public.fs_memberships to authenticated;
create policy read_memberships on public.fs_memberships for select to authenticated using(user_id=(select auth.uid()) or (select fs_private.is_admin()));
create function fs_private.track_plan() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.plan is distinct from new.plan then
  update public.fs_memberships set ended_at=now(),ending=case when old.expires_at<=now() then 'expired' when new.plan='free' then 'cancelled' else 'changed' end where user_id=new.user_id and ended_at is null;
  if new.plan<>'free' then insert into public.fs_memberships(user_id,plan,expires_at) values(new.user_id,new.plan,new.expires_at);end if;
 elsif old.expires_at is distinct from new.expires_at and new.plan<>'free' then update public.fs_memberships set expires_at=new.expires_at where user_id=new.user_id and ended_at is null;
 end if;return new;
end $$;
revoke all on function fs_private.track_plan from public,anon,authenticated;
create trigger fs_track_plan after update of plan,expires_at on public.fs_profiles for each row execute function fs_private.track_plan();
create function fs_private.check_start() returns trigger language plpgsql security definer set search_path='' as $$
begin if (select value='true' from public.fs_settings where key='maintenance') and not fs_private.is_admin() then raise exception 'Bakım modu açık.';end if;return new;end $$;
revoke all on function fs_private.check_start from public,anon,authenticated;
create trigger fs_maintenance before insert on public.fs_sessions for each row execute function fs_private.check_start();
create function fs_private.check_signup() returns trigger language plpgsql security definer set search_path='' as $$
begin if (select value='false' from public.fs_settings where key='signups_open') and not new.is_anonymous then raise exception 'Yeni kayıtlar geçici olarak kapalı.';end if;return new;end $$;
revoke all on function fs_private.check_signup from public,anon,authenticated;
create trigger fs_signup_guard before insert on auth.users for each row execute function fs_private.check_signup();
create trigger fs_upgrade_guard before update of is_anonymous on auth.users for each row when (old.is_anonymous and not new.is_anonymous) execute function fs_private.check_signup();
create function fs_private.fs_admin_refund(p_session uuid,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $func$

declare actor uuid:=fs_private.require_admin();s public.fs_sessions;p public.fs_profiles;weekly int;restore int;bal int;delta int;pr record;
begin if not fs_private.reason_ok(p_reason) then raise exception 'Teknik hata gerekçesi gerekli.';end if;
 select * into strict s from public.fs_sessions where id=p_session;
 p:=fs_private.get_profile(s.user_id);select * into strict s from public.fs_sessions where id=p_session for update;
 if s.status='refunded' then return '{"ok":true}';end if;
 if s.status<>'started' or s.cost=0 or s.exported_at is not null then raise exception 'İade edilebilir teknik işlem bulunamadı.';end if;
 bal:=coalesce((fs_private.snapshot(p)->>'credits')::int,p.purchased_credits+p.referral_credits);
 weekly:=case when (s.debits->>'week')::date=p.weekly then least((s.debits->>'weekly')::int,p.spent) else 0 end;
 restore:=weekly+(s.debits->>'purchased')::int+(s.debits->>'referral')::int;
 for pr in select * from jsonb_each_text(s.debits->'promo') loop
  delta:=pr.value::int;update public.fs_redemptions set remaining=remaining+delta where user_id=p.user_id and code=pr.key and expires_at>now();if found then restore:=restore+delta;end if;
 end loop;
 update public.fs_profiles set spent=spent-weekly,purchased_credits=purchased_credits+(s.debits->>'purchased')::int,referral_credits=referral_credits+(s.debits->>'referral')::int where user_id=p.user_id;
 update public.fs_sessions set status='refunded' where id=s.id;
 insert into public.fs_ledger(user_id,amount,before_balance,after_balance,reason,operation) values(p.user_id,restore,bal,bal+restore,'technical_refund',s.id);
 insert into public.fs_audit(actor,action,details) values(actor,'technical_refund',jsonb_build_object('user',p.user_id,'session',s.id,'reason',p_reason,'before',bal,'after',bal+restore));return '{"ok":true}';
end
$func$;
create function public.fs_admin_refund(p_session uuid,p_reason text) returns jsonb language sql security invoker set search_path='' as $call$ select fs_private.fs_admin_refund(p_session,p_reason) $call$;
revoke all on function public.fs_admin_refund,fs_private.fs_admin_refund from PUBLIC,anon;grant execute on function public.fs_admin_refund,fs_private.fs_admin_refund to authenticated;
create function fs_private.fs_admin_report(p_from timestamptz,p_to timestamptz) returns jsonb language plpgsql security definer set search_path='' as $func$

declare result jsonb;
begin perform fs_private.require_admin();
 if p_from is null or p_to is null or p_from>=p_to then raise exception 'Geçersiz tarih aralığı.';end if;
 with accounts as (select p.*,case when expires_at<=now() then 'free' else plan end active_plan from public.fs_profiles p join auth.users u on u.id=p.user_id where not u.is_anonymous),
 runs as (select s.* from public.fs_sessions s join accounts a on s.user_id=a.user_id where s.created_at>=p_from and s.created_at<p_to),
 orders as (select * from public.fs_orders where created_at>=p_from and created_at<p_to),
 live as (select * from orders where source='shopier' and status='paid')
 select jsonb_build_object('users',(select count(*) from accounts),'active_users',(select count(distinct user_id) from runs),'new_users',(select count(*) from accounts where created_at>=p_from and created_at<p_to),
 'free',(select count(*) from accounts where active_plan='free'),'plus',(select count(*) from accounts where active_plan='plus'),'pro',(select count(*) from accounts where active_plan='pro'),
 'expired_memberships',(select count(*) from public.fs_memberships where expires_at>=p_from and expires_at<p_to and (ending='expired' or ended_at is null and expires_at<=now())),
 'cancelled_memberships',(select count(*) from public.fs_memberships where ending='cancelled' and ended_at>=p_from and ended_at<p_to),
 'matches',(select count(*) from runs where mode='match'),'tournaments',(select count(*) from runs where mode='tournament'),
 'exports',(select count(*) from public.fs_sessions where exported_at>=p_from and exported_at<p_to),'orders',(select count(*) from orders),
 'revenue_kurus',(select coalesce(sum(price_kurus),0) from live),'membership_revenue_kurus',(select coalesce(sum(price_kurus),0) from live where product_id in('plus','pro')),
 'average_order_kurus',(select coalesce(round(avg(price_kurus)),0) from live),'paying_users',(select count(distinct user_id) from live),
 'failed_payments',(select count(*) from orders where source='shopier' and status='failed'),'refunded_payments',(select count(*) from orders where source='shopier' and status='refunded'),
 'leagues',(select coalesce(jsonb_object_agg(league,n),'{}') from(select league,count(*) n from runs group by league)t),
 'themes',(select coalesce(jsonb_object_agg(theme,n),'{}') from(select theme,count(*) n from runs group by theme)t),
 'products',(select coalesce(jsonb_object_agg(product_id,n),'{}') from(select product_id,count(*) n from live group by product_id)t),
 'referrals',(select count(*) from public.fs_referrals where created_at>=p_from and created_at<p_to),'rewarded_referrals',(select count(*) from public.fs_referrals where rewarded_at>=p_from and rewarded_at<p_to)) into result;
 return result;end
$func$;
create function public.fs_admin_report(p_from timestamptz,p_to timestamptz) returns jsonb language sql security invoker set search_path='' as $call$ select fs_private.fs_admin_report(p_from,p_to) $call$;
revoke all on function public.fs_admin_report,fs_private.fs_admin_report from PUBLIC,anon;grant execute on function public.fs_admin_report,fs_private.fs_admin_report to authenticated;
