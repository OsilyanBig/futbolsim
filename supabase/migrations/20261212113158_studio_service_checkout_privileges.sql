create function fs_private.prepare_order(p_user uuid,p_product text,p_request uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare pr public.fs_products;ord public.fs_orders;
begin
 if (select value from public.fs_settings where key='payments_enabled') is distinct from 'true'::jsonb then raise exception 'Ödemeler kapalı.';end if;
 if not exists(select from public.fs_profiles p join auth.users u on u.id=p.user_id where p.user_id=p_user and not p.blocked and not u.is_anonymous and u.email_confirmed_at is not null) then raise exception 'Uygun hesap bulunamadı.';end if;
 select * into strict pr from public.fs_products where id=p_product and enabled and price_kurus>0;
 insert into public.fs_orders(id,user_id,product_id,price_kurus,status,source,product_snapshot) values(p_request,p_user,pr.id,pr.price_kurus,'pending','shopier',to_jsonb(pr)) on conflict(id) do nothing;
 select * into strict ord from public.fs_orders where id=p_request and user_id=p_user and product_id=p_product and source='shopier';
 return jsonb_build_object('id',ord.id,'amount_kurus',ord.price_kurus,'currency',ord.currency,'status',ord.status);
end $$;
create or replace function public.fs_prepare_order(p_user uuid,p_product text,p_request uuid) returns jsonb language sql security invoker set search_path='' as $$select fs_private.prepare_order(p_user,p_product,p_request)$$;
revoke all on function fs_private.prepare_order from public,anon,authenticated;grant execute on function fs_private.prepare_order to service_role;
