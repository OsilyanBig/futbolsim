begin;
do $$
declare uid uuid:=gen_random_uuid(); ord uuid:=gen_random_uuid(); ev text:=gen_random_uuid()::text; pay text:=gen_random_uuid()::text;
begin
 insert into auth.users(id,email,email_confirmed_at,is_anonymous) values(uid,uid::text||'@example.invalid',now(),false);
 if has_function_privilege('authenticated','public.fs_settle_order(uuid,text,text,int,text,text)','EXECUTE') then raise exception 'Untrusted payment caller';end if;
 set local role service_role;
 begin perform public.fs_prepare_order(uid,'credits-250',ord);raise exception 'Checkout opened while disabled';exception when raise_exception then if sqlerrm <> 'Ödemeler kapalı.' then raise;end if;end;
 reset role;
 update public.fs_settings set value='true' where key='payments_enabled';
 set local role service_role;
 perform public.fs_prepare_order(uid,'credits-250',ord);perform public.fs_prepare_order(uid,'credits-250',ord);
 begin perform public.fs_settle_order(ord,ev,pay,1,'TRY','captured');raise exception 'Price mismatch accepted';exception when raise_exception then if sqlerrm not like 'Tutar,%' then raise;end if;end;
 if public.fs_settle_order(ord,ev,pay,10000,'TRY','captured')<>'applied' or public.fs_settle_order(ord,ev,pay,10000,'TRY','captured')<>'duplicate' then raise exception 'Payment replay';end if;
 perform public.fs_settle_order(ord,gen_random_uuid()::text,pay,10000,'TRY','captured');
 reset role;
 if (select purchased_credits<>250 from public.fs_profiles where user_id=uid) or (select count(*)<>1 from public.fs_ledger where operation=ord) then raise exception 'Credit quantity granted multiple times';end if;
end $$;
rollback;
