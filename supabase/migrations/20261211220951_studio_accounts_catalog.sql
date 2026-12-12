create schema fs_private;
revoke all on schema fs_private from public,anon;
grant usage on schema fs_private to authenticated;
create table public.fs_profiles(
 user_id uuid primary key references auth.users(id) on delete cascade,
 plan text not null default 'free' check(plan in ('free','plus','pro')),
 expires_at timestamptz, is_admin boolean not null default false, blocked boolean not null default false,
 referral_code text not null unique default ('SIM-'||upper(replace(gen_random_uuid()::text,'-',''))),
 purchased_credits integer not null default 0 check(purchased_credits>=0),
 referral_credits integer not null default 0 check(referral_credits>=0),
 spent integer not null default 0 check(spent>=0), exports integer not null default 0 check(exports>=0),
 weekly date, today date, daily_exports integer not null default 0, extra_downloads integer not null default 0 check(extra_downloads>=0),
 created_at timestamptz not null default now());
create table public.fs_products(id text primary key,name text not null,kind text not null,price_kurus integer not null check(price_kurus>=0),quantity integer not null default 1,access_ids text[] not null default '{}',enabled boolean not null default true);
create table public.fs_entitlements(user_id uuid references public.fs_profiles on delete cascade,product_id text references public.fs_products,expires_at timestamptz,primary key(user_id,product_id));
create table public.fs_orders(id uuid primary key,user_id uuid not null references public.fs_profiles on delete cascade,product_id text not null references public.fs_products,price_kurus integer not null check(price_kurus>=0),status text not null,source text not null,provider_ref text unique,created_at timestamptz not null default now());
create index fs_orders_owner on public.fs_orders(user_id,created_at desc);
create table public.fs_sessions(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.fs_profiles on delete cascade,request_id uuid not null,mode text not null check(mode in('match','tournament')),league text not null,theme text not null,cost integer not null check(cost>=0),watermark boolean not null,status text not null default 'started',expires_at timestamptz not null,summary jsonb not null default '{}',debits jsonb not null default '{}',exported_at timestamptz,created_at timestamptz not null default now(),unique(user_id,request_id));
create index fs_sessions_owner on public.fs_sessions(user_id,created_at desc);
create table public.fs_ledger(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.fs_profiles on delete cascade,amount integer not null,before_balance integer not null,after_balance integer not null,reason text not null,operation uuid not null,created_at timestamptz not null default now(),unique(user_id,reason,operation));
create table public.fs_referrals(invitee uuid primary key references public.fs_profiles on delete cascade,inviter uuid not null references public.fs_profiles on delete cascade,created_at timestamptz not null default now(),rewarded_at timestamptz,check(inviter<>invitee));
create index fs_referrals_inviter on public.fs_referrals(inviter);
create table public.fs_promos(code text primary key,kind text not null check(kind in('credits','percent','fixed','theme','league','membership')),value integer not null check(value>0),product_id text references public.fs_products,starts_at timestamptz not null,ends_at timestamptz not null,usage_limit integer not null check(usage_limit>0),uses integer not null default 0,check(ends_at>starts_at));
create table public.fs_redemptions(user_id uuid references public.fs_profiles on delete cascade,code text references public.fs_promos,remaining integer not null default 0 check(remaining>=0),expires_at timestamptz not null,primary key(user_id,code));
create table public.fs_audit(id uuid primary key default gen_random_uuid(),actor uuid references public.fs_profiles on delete set null,action text not null,details jsonb not null,created_at timestamptz not null default now());
do $$ declare t text; begin
foreach t in array array['fs_profiles','fs_products','fs_entitlements','fs_sessions','fs_ledger','fs_orders','fs_referrals','fs_promos','fs_redemptions','fs_audit'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
end loop;
foreach t in array array['fs_profiles','fs_entitlements','fs_sessions','fs_orders','fs_ledger','fs_redemptions'] loop
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy owner_read on public.%I for select to authenticated using ((select auth.uid())=user_id)',t);
end loop;end $$;
grant select on public.fs_products to anon,authenticated;
create policy browse on public.fs_products for select to anon,authenticated using(enabled);
grant select on public.fs_referrals to authenticated;
create policy participants on public.fs_referrals for select to authenticated using((select auth.uid()) in(inviter,invitee));
create function fs_private.signup() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into public.fs_profiles(user_id) values(new.id) on conflict do nothing;return new;end $$;
revoke all on function fs_private.signup() from public,anon,authenticated;
create trigger futbolsim_signup after insert on auth.users for each row execute function fs_private.signup();
insert into public.fs_profiles(user_id) select id from auth.users on conflict do nothing;
insert into public.fs_products(id,name,kind,price_kurus,quantity,access_ids) values
('free','Free','plan',0,1,'{}'),('plus','Plus','plan',25000,1,'{}'),('pro','Pro','plan',40000,1,'{}'),
('credits-100','100 kredi','credits',5000,100,'{}'),('credits-250','250 kredi','credits',10000,250,'{}'),('credits-500','500 kredi','credits',15000,500,'{}'),('credits-1000','1.000 kredi','credits',25000,1000,'{}'),('credits-5000','5.000 kredi','credits',80000,5000,'{}'),
('league-super','Süper Lig','league',0,1,'{super-lig}'),('league-champions','UEFA Şampiyonlar Ligi','league',5000,1,'{champions-league}'),('league-europa','UEFA Avrupa Ligi','league',3000,1,'{europa-league}'),('league-conference','UEFA Konferans Ligi','league',2000,1,'{conference-league}'),('league-big5','5 Büyük Avrupa Ligi','league',3000,1,'{premier-league,la-liga,bundesliga,serie-a,ligue-1}'),('league-world','Dünya Kupası','league',5000,1,'{world-cup}'),('league-national','Diğer milli organizasyonlar','league',5000,1,'{euro,copa-america,afcon,asian-cup,gold-cup,uefa-nations-league,concacaf-nations-league,ofc-nations-cup}'),
('watermark','Kalıcı Filigran Kaldırma','video',15000,1,'{}'),('daily-video','Günlük Video Paketi','video',10000,1,'{}');
insert into public.fs_products(id,name,kind,price_kurus,access_ids)
select 'theme-'||id,title,'theme',case when id='classic' then 0 else 1500 end,array[id]
from (values('classic','Classic Arena'),('neon','Neon Arena'),('frost','Frost Arena'),('midnight','Midnight Stadium'),('retro','Retro Arena'),('glass','Minimal Glass Arena'),('golden','Golden Arena'),('inferno','Inferno Arena'),('galaxy','Galaxy Arena'),('cyber','Cyber Arena'),('royal','Royal Arena'),('champions','Champions Arena')) t(id,title);
