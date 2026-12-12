create function fs_private.is_admin() returns boolean language sql stable security definer set search_path='' as $$select exists(select from public.fs_profiles where user_id=auth.uid() and is_admin and not blocked)$$;
revoke all on function fs_private.is_admin from public,anon;grant execute on function fs_private.is_admin to authenticated;
do $$ declare t text;begin foreach t in array array['fs_profiles','fs_products','fs_sessions','fs_orders','fs_ledger','fs_entitlements','fs_referrals','fs_promos','fs_redemptions','fs_audit'] loop
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy admin_read on public.%I for select to authenticated using ((select fs_private.is_admin()))',t);end loop;end $$;
create table public.fs_settings(key text primary key,value jsonb not null);
alter table public.fs_settings enable row level security;
revoke all on public.fs_settings from public,anon,authenticated;
grant select on public.fs_settings to anon,authenticated;
create policy read_settings on public.fs_settings for select to anon,authenticated using(true);
insert into public.fs_settings values('maintenance','false'),('signups_open','true'),('payments_enabled','false'),('store_visible','true'),('announcement','""');
alter table public.fs_products add column description text not null default '';
create function fs_private.reason_ok(v text) returns boolean language sql immutable set search_path='' as $$select coalesce(length(trim(v)) between 3 and 500,false)$$;
revoke all on function fs_private.reason_ok from public,anon,authenticated;
drop function public.fs_admin_grant(uuid,text,uuid);
alter function fs_private.fs_admin_grant(uuid,text,uuid) rename to do_grant;
revoke all on function fs_private.do_grant from authenticated;
drop function public.fs_admin_promo(text,text,int,text,timestamptz,timestamptz,int);
alter function fs_private.fs_admin_promo(text,text,int,text,timestamptz,timestamptz,int) rename to do_promo;
revoke all on function fs_private.do_promo from authenticated;
create function fs_private.fs_admin_grant(p_user uuid,p_product text,p_request uuid,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $func$

declare actor uuid:=fs_private.require_admin(); before_state jsonb; result jsonb;
begin
 if not fs_private.reason_ok(p_reason) then raise exception 'Gerekçe gerekli.';end if;
 before_state:=fs_private.snapshot(fs_private.get_profile(p_user));
 result:=fs_private.do_grant(p_user,p_product,p_request);
 update public.fs_audit set details=details||jsonb_build_object('reason',p_reason,'before',before_state,'after',fs_private.snapshot(fs_private.get_profile(p_user))) where action='grant' and details->>'order'=p_request::text and not(details?'reason');
 return result;
end
$func$;
create function public.fs_admin_grant(p_user uuid,p_product text,p_request uuid,p_reason text) returns jsonb language sql security invoker set search_path='' as $call$ select fs_private.fs_admin_grant(p_user,p_product,p_request,p_reason) $call$;
revoke all on function public.fs_admin_grant,fs_private.fs_admin_grant from PUBLIC,anon;grant execute on function public.fs_admin_grant,fs_private.fs_admin_grant to authenticated;
create function fs_private.fs_admin_promo(p_code text,p_kind text,p_value int,p_product text,p_start timestamptz,p_end timestamptz,p_limit int,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $func$

declare actor uuid:=fs_private.require_admin(); result jsonb;
begin
 if not fs_private.reason_ok(p_reason) then raise exception 'Gerekçe gerekli.';end if;
 result:=fs_private.do_promo(p_code,p_kind,p_value,p_product,p_start,p_end,p_limit);
 update public.fs_audit set details=details||jsonb_build_object('reason',p_reason,'before',null,'after',(select to_jsonb(p) from public.fs_promos p where p.code=upper(trim(p_code)))) where action='promo_create' and details->>'code'=upper(trim(p_code));
 return result;
end
$func$;
create function public.fs_admin_promo(p_code text,p_kind text,p_value int,p_product text,p_start timestamptz,p_end timestamptz,p_limit int,p_reason text) returns jsonb language sql security invoker set search_path='' as $call$ select fs_private.fs_admin_promo(p_code,p_kind,p_value,p_product,p_start,p_end,p_limit,p_reason) $call$;
revoke all on function public.fs_admin_promo,fs_private.fs_admin_promo from PUBLIC,anon;grant execute on function public.fs_admin_promo,fs_private.fs_admin_promo to authenticated;
create function fs_private.fs_admin_action(p_user uuid,p_action text,p_value int,p_request uuid,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $func$

declare actor uuid:=fs_private.require_admin();p public.fs_profiles; prior jsonb;bal int;previous public.fs_audit;
begin
 if not fs_private.reason_ok(p_reason) or p_request is null then raise exception 'İşlem ve gerekçe gerekli.';end if;
 select * into strict p from public.fs_profiles where user_id=p_user for update;
 if p.is_admin and p_action='block' then raise exception 'Yönetici engellenemez.';end if;
 select * into previous from public.fs_audit where id=p_request;
 if found then if previous.action<>p_action or previous.details->>'user'<>p_user::text or (previous.details->>'value')::int is distinct from p_value then raise exception 'İşlem kimliği çakışması.';end if;return '{"ok":true}';end if;
 prior:=to_jsonb(p);
 case p_action
 when 'block','unblock' then update public.fs_profiles set blocked=p_action='block' where user_id=p_user;
 when 'credits' then
  p:=fs_private.get_profile(p_user);bal:=coalesce((fs_private.snapshot(p)->>'credits')::int,p.purchased_credits+p.referral_credits);
  update public.fs_profiles set purchased_credits=purchased_credits+p_value where user_id=p_user;
  insert into public.fs_ledger(user_id,amount,before_balance,after_balance,reason,operation) values(p_user,p_value,bal,bal+p_value,'adjustment',p_request);
 when 'downloads' then update public.fs_profiles set extra_downloads=extra_downloads+p_value where user_id=p_user;
 when 'end_plan' then update public.fs_profiles set plan='free',expires_at=null where user_id=p_user;
 else raise exception 'Geçersiz işlem.';end case;
 insert into public.fs_audit(id,actor,action,details) values(p_request,actor,p_action,jsonb_build_object('user',p_user,'value',p_value,'before',prior,'after',(select to_jsonb(x) from public.fs_profiles x where user_id=p_user),'reason',p_reason));
 return '{"ok":true}';
end
$func$;
create function public.fs_admin_action(p_user uuid,p_action text,p_value int,p_request uuid,p_reason text) returns jsonb language sql security invoker set search_path='' as $call$ select fs_private.fs_admin_action(p_user,p_action,p_value,p_request,p_reason) $call$;
revoke all on function public.fs_admin_action,fs_private.fs_admin_action from PUBLIC,anon;grant execute on function public.fs_admin_action,fs_private.fs_admin_action to authenticated;
create function fs_private.fs_admin_setting(p_key text,p_value jsonb,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $func$

declare actor uuid:=fs_private.require_admin();old jsonb;
begin if not fs_private.reason_ok(p_reason) then raise exception 'Gerekçe gerekli.';end if;
 select value into strict old from public.fs_settings where key=p_key for update;
 if (p_key='announcement' and (jsonb_typeof(p_value)<>'string' or length(p_value::text)>1200)) or (p_key<>'announcement' and jsonb_typeof(p_value)<>'boolean') then raise exception 'Geçersiz değer.';end if;
 if p_key='payments_enabled' and p_value='true' then raise exception 'Shopier doğrulaması bekleniyor.';end if;
 update public.fs_settings set value=p_value where key=p_key;insert into public.fs_audit(actor,action,details) values(actor,'setting',jsonb_build_object('key',p_key,'before',old,'after',p_value,'reason',p_reason));return '{"ok":true}';end
$func$;
create function public.fs_admin_setting(p_key text,p_value jsonb,p_reason text) returns jsonb language sql security invoker set search_path='' as $call$ select fs_private.fs_admin_setting(p_key,p_value,p_reason) $call$;
revoke all on function public.fs_admin_setting,fs_private.fs_admin_setting from PUBLIC,anon;grant execute on function public.fs_admin_setting,fs_private.fs_admin_setting to authenticated;
create function fs_private.fs_admin_product(p_id text,p_name text,p_description text,p_price int,p_enabled bool,p_quantity int,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $func$

declare actor uuid:=fs_private.require_admin();pr public.fs_products;
begin if not fs_private.reason_ok(p_reason) or p_id !~ '^[a-z0-9-]{2,64}$' or length(trim(p_name)) not between 1 and 128 or length(p_description)>2000 or p_price<0 or p_quantity not between 1 and 1000000 then raise exception 'Geçersiz ürün.';end if;
 select * into pr from public.fs_products where id=p_id for update;
 insert into public.fs_products(id,name,description,price_kurus,enabled,quantity,kind) values(p_id,p_name,p_description,p_price,p_enabled,p_quantity,'credits')
 on conflict(id) do update set name=excluded.name,description=excluded.description,price_kurus=excluded.price_kurus,enabled=excluded.enabled,quantity=excluded.quantity;
 insert into public.fs_audit(actor,action,details) values(actor,'product',jsonb_build_object('product',p_id,'before',to_jsonb(pr),'after',(select to_jsonb(x) from public.fs_products x where x.id=p_id),'reason',p_reason));return '{"ok":true}';end
$func$;
create function public.fs_admin_product(p_id text,p_name text,p_description text,p_price int,p_enabled bool,p_quantity int,p_reason text) returns jsonb language sql security invoker set search_path='' as $call$ select fs_private.fs_admin_product(p_id,p_name,p_description,p_price,p_enabled,p_quantity,p_reason) $call$;
revoke all on function public.fs_admin_product,fs_private.fs_admin_product from PUBLIC,anon;grant execute on function public.fs_admin_product,fs_private.fs_admin_product to authenticated;
create function fs_private.fs_admin_users(p_search text,p_offset int) returns jsonb language plpgsql security definer set search_path='' as $func$

begin perform fs_private.require_admin();return (select coalesce(jsonb_agg(to_jsonb(t)),'[]') from (select p.*,u.email from public.fs_profiles p join auth.users u on u.id=p.user_id where not u.is_anonymous and (p_search='' or position(lower(p_search) in lower(u.email))>0 or p.user_id::text=p_search) order by p.created_at desc,p.user_id limit 50 offset greatest(0,p_offset)) t);end
$func$;
create function public.fs_admin_users(p_search text,p_offset int) returns jsonb language sql security invoker set search_path='' as $call$ select fs_private.fs_admin_users(p_search,p_offset) $call$;
revoke all on function public.fs_admin_users,fs_private.fs_admin_users from PUBLIC,anon;grant execute on function public.fs_admin_users,fs_private.fs_admin_users to authenticated;
