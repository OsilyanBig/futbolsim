create function fs_private.require_admin() returns uuid language plpgsql stable security definer set search_path='' as $$
begin if not exists(select 1 from public.fs_profiles p join auth.users u on p.user_id=u.id where p.user_id=auth.uid() and p.is_admin and not p.blocked and not u.is_anonymous) then raise exception 'Yönetici erişimi gerekli.' using errcode='42501';end if;return auth.uid();end $$;
revoke all on function fs_private.require_admin from public,anon,authenticated;
create function fs_private.grant_product(uid uuid,product text,op uuid,until_at timestamptz default null) returns void language plpgsql security definer set search_path='' as $$
declare p public.fs_profiles:=fs_private.get_profile(uid); pr public.fs_products; bal int; expires timestamptz;
begin
 select * into strict pr from public.fs_products where id=product and enabled;
 if pr.kind='credits' then
  bal:=coalesce((fs_private.snapshot(p)->>'credits')::int,p.purchased_credits+p.referral_credits);
  update public.fs_profiles set purchased_credits=purchased_credits+pr.quantity where user_id=uid;
  insert into public.fs_ledger(user_id,amount,before_balance,after_balance,reason,operation) values(uid,pr.quantity,bal,bal+pr.quantity,'purchase_grant',op);
 elsif pr.kind='plan' then
  if p.plan='pro' and pr.id='plus' then raise exception 'Pro erişimi devam ederken Plus tanımlanamaz.';end if;
  if pr.id='free' then raise exception 'Free plana geçiş için üyelik sonlandırma işlemini kullanın.';end if;
  expires:=coalesce(until_at,(case when p.plan=pr.id then greatest(p.expires_at,now()) else now() end)+interval '1 month');
  update public.fs_profiles set plan=pr.id,expires_at=expires where user_id=uid;
 elsif pr.kind in('theme','league','video') then
  expires:=until_at;
  if pr.id='daily-video' then select greatest(coalesce(max(expires_at),now()),now())+interval '1 month' into expires from public.fs_entitlements where user_id=uid and product_id=pr.id;end if;
  insert into public.fs_entitlements(user_id,product_id,expires_at) values(uid,pr.id,expires)
   on conflict(user_id,product_id) do update set expires_at=case when fs_entitlements.expires_at is null or excluded.expires_at is null then null else greatest(fs_entitlements.expires_at,excluded.expires_at) end;
 else raise exception 'Desteklenmeyen ürün.';end if;
end $$;
revoke all on function fs_private.grant_product from public,anon,authenticated;
create function fs_private.fs_admin_grant(p_user uuid,p_product text,p_request uuid) returns jsonb language plpgsql security definer set search_path='' as $func$

declare actor uuid:=fs_private.require_admin(); pr public.fs_products; existing public.fs_orders;
begin
 perform fs_private.get_profile(p_user);
 if exists(select from auth.users where id=p_user and is_anonymous) then raise exception 'Kayıtlı hesap gerekli.';end if;
 select * into existing from public.fs_orders where id=p_request;
 if found then if existing.user_id<>p_user or existing.product_id<>p_product or existing.source<>'admin' then raise exception 'Sipariş kimliği çakışması.';end if;return '{"ok":true}';end if;
 select * into strict pr from public.fs_products where id=p_product and enabled;
 insert into public.fs_orders(id,user_id,product_id,price_kurus,status,source) values(p_request,p_user,pr.id,pr.price_kurus,'granted','admin');
 perform fs_private.grant_product(p_user,p_product,p_request);
 insert into public.fs_audit(actor,action,details) values(actor,'grant',jsonb_build_object('order',p_request,'user',p_user,'product',p_product));
 return '{"ok":true}';
end
$func$;
create function public.fs_admin_grant(p_user uuid,p_product text,p_request uuid) returns jsonb language sql security invoker set search_path='' as $call$ select fs_private.fs_admin_grant(p_user,p_product,p_request) $call$;
revoke all on function public.fs_admin_grant,fs_private.fs_admin_grant from PUBLIC,anon;grant execute on function public.fs_admin_grant,fs_private.fs_admin_grant to authenticated;
create function fs_private.fs_admin_promo(p_code text,p_kind text,p_value int,p_product text,p_start timestamptz,p_end timestamptz,p_limit int) returns jsonb language plpgsql security definer set search_path='' as $func$

declare actor uuid:=fs_private.require_admin(); code text:=upper(trim(p_code));
begin
 if code !~ '^[A-Z0-9_-]{3,32}$' or (p_kind='percent' and p_value>100) or p_limit>100000 or p_value>1000000 then raise exception 'Geçersiz promosyon.';end if;
 if p_kind in ('theme','league','membership') and not exists(select from public.fs_products where id=p_product and enabled and kind=case when p_kind='membership' then 'plan' else p_kind end and id<>'free') then raise exception 'Promosyon ürünü geçersiz.';end if;
 insert into public.fs_promos(code,kind,value,product_id,starts_at,ends_at,usage_limit) values(code,p_kind,p_value,p_product,p_start,p_end,p_limit);
 insert into public.fs_audit(actor,action,details) values(actor,'promo_create',jsonb_build_object('code',code));return '{"ok":true}';
end
$func$;
create function public.fs_admin_promo(p_code text,p_kind text,p_value int,p_product text,p_start timestamptz,p_end timestamptz,p_limit int) returns jsonb language sql security invoker set search_path='' as $call$ select fs_private.fs_admin_promo(p_code,p_kind,p_value,p_product,p_start,p_end,p_limit) $call$;
revoke all on function public.fs_admin_promo,fs_private.fs_admin_promo from PUBLIC,anon;grant execute on function public.fs_admin_promo,fs_private.fs_admin_promo to authenticated;
create function fs_private.fs_promo(p_code text) returns jsonb language plpgsql security definer set search_path='' as $func$

declare p public.fs_profiles:=fs_private.get_profile(auth.uid());c public.fs_promos;op uuid:=gen_random_uuid();bal int;
begin
 if exists(select from auth.users where id=p.user_id and (is_anonymous or email_confirmed_at is null)) then raise exception 'Doğrulanmış hesap gerekli.';end if;
 select * into strict c from public.fs_promos where code=upper(trim(p_code)) for update;
 if exists(select from public.fs_redemptions where user_id=p.user_id and code=c.code) then return jsonb_build_object('ok',true,'kind',c.kind,'value',c.value);end if;
 if now()<c.starts_at or now()>=c.ends_at or c.uses>=c.usage_limit then raise exception 'Promosyon kullanılamıyor.';end if;
 bal:=coalesce((fs_private.snapshot(p)->>'credits')::int,p.purchased_credits+p.referral_credits);
 insert into public.fs_redemptions(user_id,code,remaining,expires_at) values(p.user_id,c.code,case when c.kind='credits' then c.value else 0 end,c.ends_at);
 update public.fs_promos set uses=uses+1 where code=c.code;
 if c.kind='credits' then
  insert into public.fs_ledger(user_id,amount,before_balance,after_balance,reason,operation) values(p.user_id,c.value,bal,bal+c.value,'promo',op);
 elsif c.kind in('membership','league','theme') then
  if c.kind='membership' and p.plan<>'free' then raise exception 'Önce mevcut üyeliğin süresi dolmalıdır.';end if;
  perform fs_private.grant_product(p.user_id,c.product_id,op,case when c.kind='theme' then null else now()+make_interval(days=>least(c.value,365)) end);
 end if;
 return jsonb_build_object('ok',true,'kind',c.kind,'value',c.value);
end
$func$;
create function public.fs_promo(p_code text) returns jsonb language sql security invoker set search_path='' as $call$ select fs_private.fs_promo(p_code) $call$;
revoke all on function public.fs_promo,fs_private.fs_promo from PUBLIC,anon;grant execute on function public.fs_promo,fs_private.fs_promo to authenticated;
