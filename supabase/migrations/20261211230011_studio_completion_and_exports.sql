create function fs_private.fs_referral(p_code text) returns jsonb language plpgsql security definer set search_path='' as $func$

declare p public.fs_profiles:=fs_private.get_profile(auth.uid()); sponsor uuid;
begin
 if exists(select from auth.users where id=p.user_id and is_anonymous) then raise exception 'Kayıt gerekli.';end if;
 select user_id into sponsor from public.fs_profiles where referral_code=upper(trim(p_code)) and not blocked;
 if sponsor is null or sponsor=p.user_id then raise exception 'Geçersiz davet kodu.';end if;
 if exists(select from public.fs_referrals where invitee=p.user_id and inviter=sponsor) then return '{"ok":true}';end if;
 if exists(select from public.fs_sessions where user_id=p.user_id and status='completed') or exists(select from public.fs_referrals where invitee=p.user_id) then raise exception 'Davet yalnızca ilk simülasyondan önce tanımlanabilir.';end if;
 insert into public.fs_referrals(invitee,inviter) values(p.user_id,sponsor);return '{"ok":true}';
end
$func$;
create function public.fs_referral(p_code text) returns jsonb language sql security invoker set search_path='' as $call$ select fs_private.fs_referral(p_code) $call$;
revoke all on function public.fs_referral,fs_private.fs_referral from PUBLIC,anon;grant execute on function public.fs_referral,fs_private.fs_referral to authenticated;
create function fs_private.fs_finish(p_session uuid,p_summary jsonb) returns jsonb language plpgsql security definer set search_path='' as $func$

declare uid uuid:=auth.uid(); sponsor uuid;s public.fs_sessions;u uuid;p public.fs_profiles;bal int;
begin
 select inviter into sponsor from public.fs_referrals where invitee=uid and rewarded_at is null;
 perform 1 from public.fs_profiles where user_id in(uid,sponsor) order by user_id for update;
 p:=fs_private.get_profile(uid);
 select * into strict s from public.fs_sessions where id=p_session and user_id=uid for update;
 if s.status='completed' then return '{"ok":true}';end if;
 if s.status<>'started' or s.expires_at<now() or jsonb_typeof(p_summary) is distinct from 'object' or octet_length(p_summary::text)>2097152 then raise exception 'Geçersiz sonuç veya oturum süresi doldu.'; end if;
 update public.fs_sessions set status='completed',summary=p_summary where id=s.id;
 if sponsor is not null and now()-s.created_at>=interval '5 seconds' and exists(select from auth.users where id=uid and email_confirmed_at is not null and not is_anonymous) and exists(select from public.fs_profiles where user_id=sponsor and not blocked) then
  update public.fs_referrals set rewarded_at=now() where invitee=uid and rewarded_at is null;
  if found then
   foreach u in array array[uid,sponsor] loop
    p:=fs_private.get_profile(u);bal:=coalesce((fs_private.snapshot(p)->>'credits')::int,p.purchased_credits+p.referral_credits);
    update public.fs_profiles set referral_credits=referral_credits+10 where user_id=u;
    insert into public.fs_ledger(user_id,amount,before_balance,after_balance,reason,operation) values(u,10,bal,bal+10,'referral',s.id);
   end loop;
  end if;
 end if;
 return '{"ok":true}';
end
$func$;
create function public.fs_finish(p_session uuid,p_summary jsonb) returns jsonb language sql security invoker set search_path='' as $call$ select fs_private.fs_finish(p_session,p_summary) $call$;
revoke all on function public.fs_finish,fs_private.fs_finish from PUBLIC,anon;grant execute on function public.fs_finish,fs_private.fs_finish to authenticated;
create function fs_private.fs_cancel(p_session uuid) returns jsonb language plpgsql security definer set search_path='' as $func$

begin perform fs_private.get_profile(auth.uid());update public.fs_sessions set status='cancelled' where id=p_session and user_id=auth.uid() and status='started';return '{"ok":true}';end
$func$;
create function public.fs_cancel(p_session uuid) returns jsonb language sql security invoker set search_path='' as $call$ select fs_private.fs_cancel(p_session) $call$;
revoke all on function public.fs_cancel,fs_private.fs_cancel from PUBLIC,anon;grant execute on function public.fs_cancel,fs_private.fs_cancel to authenticated;
create function fs_private.fs_export(p_session uuid) returns jsonb language plpgsql security definer set search_path='' as $func$

declare p public.fs_profiles:=fs_private.get_profile(auth.uid()); a jsonb:=fs_private.snapshot(p);s public.fs_sessions;
begin
 if (a->>'is_guest')::boolean then raise exception 'Video indirmek için kayıt olun.';end if;
 select * into strict s from public.fs_sessions where user_id=p.user_id and id=p_session for update;
 if s.status<>'completed' then raise exception 'Önce simülasyonu tamamlayın.';end if;
 if s.exported_at is not null then return jsonb_build_object('ok',true,'downloads',a->'downloads');end if;
 if s.expires_at<now() then raise exception 'Oturum süresi doldu.';end if;
 if not (a->>'unlimited')::boolean then
  if (a->>'downloads')::int<=0 then raise exception 'Video hakkı tükendi.';end if;
  -- Additional single-use exports are consumed after recurring allowance.
  update public.fs_profiles set extra_downloads=extra_downloads-case when (a->>'downloads')::int<=extra_downloads then 1 else 0 end,
   exports=exports+1,daily_exports=daily_exports+1 where user_id=p.user_id;
 end if;
 update public.fs_sessions set exported_at=now() where id=s.id;
 return jsonb_build_object('ok',true,'downloads',fs_private.snapshot(fs_private.get_profile(p.user_id))->'downloads');
end
$func$;
create function public.fs_export(p_session uuid) returns jsonb language sql security invoker set search_path='' as $call$ select fs_private.fs_export(p_session) $call$;
revoke all on function public.fs_export,fs_private.fs_export from PUBLIC,anon;grant execute on function public.fs_export,fs_private.fs_export to authenticated;
