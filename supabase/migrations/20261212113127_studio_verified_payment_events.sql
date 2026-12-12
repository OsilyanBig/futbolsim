-- A trusted adapter verifies the provider signature before calling these backend-only functions.
alter table public.fs_orders add column currency text not null default 'TRY' check(currency='TRY'),
 add column product_snapshot jsonb not null default '{}';
create table public.fs_payment_events(provider_event text primary key,order_id uuid not null references public.fs_orders on delete cascade,
 state text not null check(state in('captured','refunded')),amount_kurus int not null check(amount_kurus>=0),
 created_at timestamptz not null default now());
create index fs_payment_events_order on public.fs_payment_events(order_id);
alter table public.fs_payment_events enable row level security;
revoke all on public.fs_payment_events from public,anon,authenticated;
grant select on public.fs_payment_events to authenticated;
create policy admin_read on public.fs_payment_events for select to authenticated using((select fs_private.is_admin()));
create function public.fs_prepare_order(p_user uuid,p_product text,p_request uuid) returns jsonb language plpgsql security invoker set search_path='' as $$
declare pr public.fs_products;ord public.fs_orders;
begin
 if (select value from public.fs_settings where key='payments_enabled') is distinct from 'true'::jsonb then raise exception 'Ödemeler kapalı.';end if;
 if not exists(select from public.fs_profiles p join auth.users u on u.id=p.user_id where p.user_id=p_user and not p.blocked and not u.is_anonymous and u.email_confirmed_at is not null) then raise exception 'Uygun hesap bulunamadı.';end if;
 select * into strict pr from public.fs_products where id=p_product and enabled and price_kurus>0;
 insert into public.fs_orders(id,user_id,product_id,price_kurus,status,source,product_snapshot) values(p_request,p_user,pr.id,pr.price_kurus,'pending','shopier',to_jsonb(pr)) on conflict(id) do nothing;
 select * into strict ord from public.fs_orders where id=p_request and user_id=p_user and product_id=p_product and source='shopier';
 return jsonb_build_object('id',ord.id,'amount_kurus',ord.price_kurus,'currency',ord.currency,'status',ord.status);
end $$;
create function fs_private.settle_order(p_order uuid,p_event text,p_payment text,p_amount int,p_currency text,p_state text) returns text language plpgsql security definer set search_path='' as $$
declare ord public.fs_orders;e public.fs_payment_events;pr public.fs_products;p public.fs_profiles;bal int; quantity int;
begin
 if p_state is null or p_state not in('captured','refunded') or not coalesce(length(p_event) between 1 and 240 and length(p_payment) between 1 and 240,false) then raise exception 'Ödeme olayı geçersiz.';end if;
 select * into strict ord from public.fs_orders where id=p_order and source='shopier' for update;
 if ord.price_kurus is distinct from p_amount or ord.currency is distinct from p_currency or (ord.provider_ref is not null and ord.provider_ref<>p_payment) then raise exception 'Tutar, para birimi veya ödeme referansı uyuşmuyor.';end if;
 select * into e from public.fs_payment_events where provider_event=p_event;
 if found then if (e.order_id,e.state,e.amount_kurus) is distinct from (p_order,p_state,p_amount) then raise exception 'Çakışan ödeme olayı.';end if;return 'duplicate';end if;
 if (select value from public.fs_settings where key='payments_enabled') is distinct from 'true'::jsonb then raise exception 'Ödemeler kapalı.';end if;
 if ord.status='pending' and p_state='captured' then
   p:=fs_private.get_profile(ord.user_id);
   if ord.product_snapshot->>'kind'='credits' then
     quantity:=(ord.product_snapshot->>'quantity')::int;bal:=coalesce((fs_private.snapshot(p)->>'credits')::int,p.purchased_credits+p.referral_credits);
     update public.fs_profiles set purchased_credits=purchased_credits+quantity where user_id=p.user_id;
     insert into public.fs_ledger(user_id,amount,before_balance,after_balance,reason,operation) values(p.user_id,quantity,bal,bal+quantity,'purchase_grant',ord.id);
   else perform fs_private.grant_product(ord.user_id,ord.product_id,ord.id);end if;
   update public.fs_orders set status='paid',provider_ref=p_payment where id=ord.id;
 elsif ord.status='paid' and p_state='refunded' then
   -- A refund can concern overlapping memberships, consumed credits or duplicate permanent entitlements.
   -- Keep the financial refund independent of review of the affected benefits.
   update public.fs_orders set status='refunded' where id=ord.id;
   insert into public.fs_audit(action,details) values('refund_benefits_review',jsonb_build_object('order',ord.id,'user',ord.user_id,'before','paid','after','refunded','reason','Doğrulanmış sağlayıcı iadesi'));
 elsif not ((ord.status='paid' and p_state='captured') or (ord.status='refunded' and p_state='refunded')) then raise exception 'Geçersiz ödeme geçişi.';end if;
 insert into public.fs_payment_events(provider_event,order_id,state,amount_kurus) values(p_event,p_order,p_state,p_amount);
 return 'applied';
end $$;
create function public.fs_settle_order(p_order uuid,p_event text,p_payment text,p_amount int,p_currency text,p_state text) returns text language sql security invoker set search_path='' as $$
 select fs_private.settle_order(p_order,p_event,p_payment,p_amount,p_currency,p_state) $$;
revoke all on function public.fs_prepare_order,public.fs_settle_order,fs_private.settle_order from public,anon,authenticated;
grant usage on schema fs_private to service_role;
grant execute on function public.fs_prepare_order,public.fs_settle_order,fs_private.settle_order to service_role;
grant select on public.fs_settings,public.fs_products,public.fs_profiles to service_role;
grant select,insert on public.fs_orders to service_role;
