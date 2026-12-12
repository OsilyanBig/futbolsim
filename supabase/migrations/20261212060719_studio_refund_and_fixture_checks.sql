create or replace function fs_private.fs_admin_refund(p_session uuid,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $func$

declare actor uuid:=fs_private.require_admin();s public.fs_sessions;p public.fs_profiles;restored_weekly int;restore int;bal int;delta int;pr record;
begin if not fs_private.reason_ok(p_reason) then raise exception 'Teknik hata gerekçesi gerekli.';end if;
 select * into strict s from public.fs_sessions where id=p_session;
 p:=fs_private.get_profile(s.user_id);select * into strict s from public.fs_sessions where id=p_session for update;
 if s.status='refunded' then return '{"ok":true}';end if;
 if s.status<>'started' or s.cost=0 or s.exported_at is not null then raise exception 'İade edilebilir teknik işlem bulunamadı.';end if;
 bal:=coalesce((fs_private.snapshot(p)->>'credits')::int,p.purchased_credits+p.referral_credits);
 restored_weekly:=case when (s.debits->>'week')::date=p.weekly then least((s.debits->>'weekly')::int,p.spent) else 0 end;
 restore:=restored_weekly+(s.debits->>'purchased')::int+(s.debits->>'referral')::int;
 for pr in select * from jsonb_each_text(s.debits->'promo') loop
  delta:=pr.value::int;update public.fs_redemptions set remaining=remaining+delta where user_id=p.user_id and code=pr.key and expires_at>now();if found then restore:=restore+delta;end if;
 end loop;
 update public.fs_profiles set spent=spent-restored_weekly,purchased_credits=purchased_credits+(s.debits->>'purchased')::int,referral_credits=referral_credits+(s.debits->>'referral')::int where user_id=p.user_id;
 update public.fs_sessions set status='refunded' where id=s.id;
 insert into public.fs_ledger(user_id,amount,before_balance,after_balance,reason,operation) values(p.user_id,restore,bal,bal+restore,'technical_refund',s.id);
 insert into public.fs_audit(actor,action,details) values(actor,'technical_refund',jsonb_build_object('user',p.user_id,'session',s.id,'reason',p_reason,'before',bal,'after',bal+restore));return '{"ok":true}';
end
$func$;

create function fs_private.validate_fixture() returns trigger language plpgsql security definer set search_path='' as $$
declare n int;
begin
 if new.mode='tournament' then
   select case when new.league in('super-lig','premier-league','la-liga','bundesliga','serie-a','ligue-1') then cardinality(g.teams)
    when new.league in('world-cup','champions-league','europa-league','conference-league','euro') then 16 else 8 end
    into strict n from fs_private.organizations o join fs_private.team_groups g on g.name=o.team_group where o.id=new.league;
   if cardinality(new.team_ids)<>n then raise exception 'Turnuva kadrosu formatla eşleşmiyor.';end if;
 end if;
 return new;end $$;
revoke all on function fs_private.validate_fixture from public,anon,authenticated;
create trigger fs_validate_fixture before insert on public.fs_sessions for each row execute function fs_private.validate_fixture();
