insert into public.fs_settings values ('free_weekly_credits','30'),('plus_weekly_credits','300'),('free_weekly_downloads','4'),('plus_weekly_downloads','14'),('match_cost','1'),('tournament_cost','15'),('free_watermark','true');
create or replace function fs_private.snapshot(p public.fs_profiles) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare guest boolean; unlim boolean:=p.plan='pro' or p.is_admin; daily boolean; branded boolean; weekly_credits integer; promo integer; video integer; leagues jsonb;themes jsonb; mc integer;tc integer;ec integer; cfg jsonb;
begin
 select jsonb_object_agg(key,value) into cfg from public.fs_settings;
 select is_anonymous into guest from auth.users where id=p.user_id;
 select count(*) filter(where mode='match'),count(*) filter(where mode='tournament'),count(exported_at) into mc,tc,ec from public.fs_sessions where user_id=p.user_id;
 weekly_credits:=greatest(0,(case when p.plan='plus' then (cfg->>'plus_weekly_credits')::int else (cfg->>'free_weekly_credits')::int end)-p.spent);
 select coalesce(sum(remaining),0) into promo from public.fs_redemptions where user_id=p.user_id and expires_at>now();
 select exists(select from public.fs_entitlements where user_id=p.user_id and product_id='daily-video' and expires_at>now()) into daily;
 branded:=(cfg->>'free_watermark')::boolean and not (unlim or p.plan='plus' or daily or exists(select from public.fs_entitlements where user_id=p.user_id and product_id='watermark' and (expires_at is null or expires_at>now())));
 video:=case when unlim then null when guest then 0 when p.plan='free' and daily then greatest(0,1-p.daily_exports)+p.extra_downloads else greatest(0,(case when p.plan='plus' then (cfg->>'plus_weekly_downloads')::int else (cfg->>'free_weekly_downloads')::int end)-p.exports)+p.extra_downloads end;
 select coalesce(jsonb_agg(distinct a) filter(where kind='league'),'[]'),coalesce(jsonb_agg(distinct a) filter(where kind='theme'),'[]') into leagues,themes
 from public.fs_products pr cross join lateral unnest(pr.access_ids) a
 where unlim or pr.id in ('league-super','theme-classic') or (p.plan='plus' and pr.id in('league-champions','league-europa','league-conference','theme-neon','theme-frost','theme-midnight','theme-retro','theme-glass'))
 or exists(select from public.fs_entitlements e where e.user_id=p.user_id and e.product_id=pr.id and (e.expires_at is null or e.expires_at>now()));
 return (cfg - array['payments_enabled','announcement','store_visible','signups_open','maintenance']) || jsonb_build_object('match_cost',case when unlim or guest then 0 else (cfg->>'match_cost')::int end,'tournament_cost',case when unlim or guest then 0 else (cfg->>'tournament_cost')::int end,'user_id',p.user_id,'plan',p.plan,'is_admin',p.is_admin,'is_guest',guest,'unlimited',unlim,'credits',case when unlim then null when guest then greatest(0,1-mc) else weekly_credits+promo+p.referral_credits+p.purchased_credits end,'weekly_credits',weekly_credits,'promo_credits',promo,'referral_credits',p.referral_credits,'purchased_credits',p.purchased_credits,'downloads',video,'watermark',branded,'leagues',leagues,'themes',themes,'referral_code',p.referral_code,'expires_at',p.expires_at,'match_count',mc,'tournament_count',tc,'export_count',ec,'next_reset',(p.weekly+7)::timestamp at time zone 'Europe/Istanbul');
end $$;
create or replace function fs_private.fs_start(p_request uuid,p_mode text,p_league text,p_theme text,p_teams text[]) returns jsonb language plpgsql security definer set search_path='' as $func$

declare p public.fs_profiles:=fs_private.get_profile(auth.uid()); a jsonb:=fs_private.snapshot(p); s public.fs_sessions; cost int; week_spend int; promo_spend int:=0; ref_spend int; left_to_pay int; take int; pr record; used jsonb:='{}'; known text[];
begin
 select * into s from public.fs_sessions where user_id=p.user_id and request_id=p_request;
 if found then
  if (s.mode,s.league,s.theme,s.team_ids) is distinct from (p_mode,p_league,p_theme,p_teams) then raise exception 'İşlem kimliği başka bir simülasyona ait.';end if;
  return jsonb_build_object('id',s.id,'watermark',s.watermark,'expires_at',s.expires_at,'cost',s.cost);
 end if;
 if p_request is null or p_mode not in('match','tournament') or p_mode is null then raise exception 'Geçersiz simülasyon.';end if;
 if not coalesce((a->'leagues')?p_league and (a->'themes')?p_theme,false) then raise exception 'Lig veya tema erişimi gerekli.';end if;
 select teams into known from fs_private.team_groups g join fs_private.organizations o on o.team_group=g.name where o.id=p_league;
 if known is null or p_teams is null or cardinality(p_teams) not between 2 and 64 or not(p_teams<@known) or cardinality(p_teams)<>(select count(distinct t) from unnest(p_teams)t) or (p_mode='match' and cardinality(p_teams)<>2) then raise exception 'Organizasyon için geçersiz takım seçimi.';end if;
 if (a->>'is_guest')::boolean and (p_mode<>'match' or (a->>'match_count')::int>0) then raise exception 'Devam etmek için kayıt olun.';end if;
 if (select count(*) from public.fs_sessions where user_id=p.user_id and created_at>=now()-interval '1 minute')>=12 then raise exception 'Bir dakika sonra tekrar deneyin.';end if;
 cost:=case when (a->>'unlimited')::boolean or (a->>'is_guest')::boolean then 0 when p_mode='match' then (a->>'match_cost')::int else (a->>'tournament_cost')::int end;
 if cost>coalesce((a->>'credits')::int,0) then raise exception 'Yetersiz kredi.';end if;
 week_spend:=least(cost,(a->>'weekly_credits')::int); left_to_pay:=cost-week_spend;
 for pr in select * from public.fs_redemptions where user_id=p.user_id and expires_at>now() and remaining>0 order by expires_at,code for update loop
  exit when left_to_pay=0;take:=least(left_to_pay,pr.remaining);update public.fs_redemptions set remaining=remaining-take where user_id=p.user_id and code=pr.code;
  used:=used||jsonb_build_object(pr.code,take);promo_spend:=promo_spend+take;left_to_pay:=left_to_pay-take;
 end loop;
 ref_spend:=least(left_to_pay,p.referral_credits);left_to_pay:=left_to_pay-ref_spend;
 update public.fs_profiles set spent=spent+week_spend,referral_credits=referral_credits-ref_spend,purchased_credits=purchased_credits-left_to_pay where user_id=p.user_id;
 insert into public.fs_sessions(user_id,request_id,mode,league,theme,team_ids,cost,watermark,expires_at,debits) values(p.user_id,p_request,p_mode,p_league,p_theme,p_teams,cost,(a->>'watermark')::boolean,now()+case when p_mode='match' then interval '30 minutes' else interval '6 hours' end,jsonb_build_object('week',p.weekly,'weekly',week_spend,'promo',used,'referral',ref_spend,'purchased',left_to_pay)) returning * into s;
 if cost>0 then insert into public.fs_ledger(user_id,amount,before_balance,after_balance,reason,operation) values(p.user_id,-cost,(a->>'credits')::int,(a->>'credits')::int-cost,'simulation',s.id);end if;
 return jsonb_build_object('id',s.id,'watermark',s.watermark,'expires_at',s.expires_at,'cost',cost);
end
$func$;
create or replace function fs_private.fs_admin_setting(p_key text,p_value jsonb,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $func$

declare actor uuid:=fs_private.require_admin();old jsonb;
begin if not fs_private.reason_ok(p_reason) then raise exception 'Gerekçe gerekli.';end if;
 select value into strict old from public.fs_settings where key=p_key for update;
 if p_value is null or jsonb_typeof(p_value) is distinct from jsonb_typeof(old) then raise exception 'Değer türü geçersiz.';end if;
 if jsonb_typeof(old)='number' and (p_value::text !~ '^[0-9]{1,6}$' or p_value::text::numeric>100000) then raise exception '0 ile 100.000 arasında tam sayı girin.';end if;
 if p_key='announcement' and length(p_value::text)>1200 then raise exception 'Duyuru çok uzun.';end if;
 if p_key='payments_enabled' and p_value='true' then raise exception 'Shopier doğrulaması bekleniyor.';end if;
 update public.fs_settings set value=p_value where key=p_key;insert into public.fs_audit(actor,action,details) values(actor,'setting',jsonb_build_object('key',p_key,'before',old,'after',p_value,'reason',p_reason));return '{"ok":true}';end
$func$;
