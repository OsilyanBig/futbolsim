create function fs_private.get_profile(p_uid uuid) returns public.fs_profiles language plpgsql security definer set search_path='' as $$
declare p public.fs_profiles; day date := (now() at time zone 'Europe/Istanbul')::date; week date:=date_trunc('week',day)::date;
begin
 select * into strict p from public.fs_profiles where user_id=p_uid for update;
 if p.blocked then raise exception 'Hesap engellendi.';end if;
 if p.weekly is distinct from week or p.today is distinct from day or (p.plan<>'free' and p.expires_at<=now()) then
  update public.fs_profiles set spent=case when weekly=week then spent else 0 end,exports=case when weekly=week then exports else 0 end,
  daily_exports=case when today=day then daily_exports else 0 end,weekly=week,today=day,
  plan=case when expires_at<=now() then 'free' else plan end,expires_at=case when expires_at>now() then expires_at end
  where user_id=p_uid returning * into p;
 end if;return p;
end $$;
revoke all on function fs_private.get_profile from public,anon,authenticated;
create function fs_private.snapshot(p public.fs_profiles) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare guest boolean; unlim boolean:=p.plan='pro' or p.is_admin; daily boolean; branded boolean; weekly_credits integer; promo integer; video integer; leagues jsonb;themes jsonb; mc integer;tc integer;ec integer;
begin
 select is_anonymous into guest from auth.users where id=p.user_id;
 select count(*) filter(where mode='match'),count(*) filter(where mode='tournament'),count(exported_at) into mc,tc,ec from public.fs_sessions where user_id=p.user_id;
 weekly_credits:=greatest(0,(case when p.plan='plus' then 300 else 30 end)-p.spent);
 select coalesce(sum(remaining),0) into promo from public.fs_redemptions where user_id=p.user_id and expires_at>now();
 select exists(select from public.fs_entitlements where user_id=p.user_id and product_id='daily-video' and expires_at>now()) into daily;
 branded:=not (unlim or p.plan='plus' or daily or exists(select from public.fs_entitlements where user_id=p.user_id and product_id='watermark' and (expires_at is null or expires_at>now())));
 video:=case when unlim then null when guest then 0 when p.plan='free' and daily then greatest(0,1-p.daily_exports)+p.extra_downloads else greatest(0,(case when p.plan='plus' then 14 else 4 end)-p.exports)+p.extra_downloads end;
 select coalesce(jsonb_agg(distinct a) filter(where kind='league'),'[]'),coalesce(jsonb_agg(distinct a) filter(where kind='theme'),'[]') into leagues,themes
 from public.fs_products pr cross join lateral unnest(pr.access_ids) a
 where unlim or pr.id in ('league-super','theme-classic') or (p.plan='plus' and pr.id in('league-champions','league-europa','league-conference','theme-neon','theme-frost','theme-midnight','theme-retro','theme-glass'))
 or exists(select from public.fs_entitlements e where e.user_id=p.user_id and e.product_id=pr.id and (e.expires_at is null or e.expires_at>now()));
 return jsonb_build_object('user_id',p.user_id,'plan',p.plan,'is_admin',p.is_admin,'is_guest',guest,'unlimited',unlim,'credits',case when unlim then null when guest then greatest(0,1-mc) else weekly_credits+promo+p.referral_credits+p.purchased_credits end,'weekly_credits',weekly_credits,'promo_credits',promo,'referral_credits',p.referral_credits,'purchased_credits',p.purchased_credits,'downloads',video,'watermark',branded,'leagues',leagues,'themes',themes,'referral_code',p.referral_code,'expires_at',p.expires_at,'match_count',mc,'tournament_count',tc,'export_count',ec,'next_reset',(p.weekly+7)::timestamp at time zone 'Europe/Istanbul');
end $$;
revoke all on function fs_private.snapshot from public,anon,authenticated;
create function fs_private.fs_account() returns jsonb language plpgsql security definer set search_path='' as $func$
begin return fs_private.snapshot(fs_private.get_profile(auth.uid()));end
$func$;
create function public.fs_account() returns jsonb language sql security invoker set search_path='' as $call$ select fs_private.fs_account() $call$;
revoke all on function public.fs_account,fs_private.fs_account from PUBLIC,anon;grant execute on function public.fs_account,fs_private.fs_account to authenticated;
