-- Portfolio performance snapshots, corporate actions and benchmark definitions.
-- Snapshot writes should be performed by a trusted scheduled/server process.
create table if not exists public.portfolio_valuation_snapshots (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  snapshot_date date not null,
  currency char(3) not null,
  portfolio_value numeric(28,10) not null check (portfolio_value > 0),
  external_flow numeric(28,10) not null default 0,
  cash_value numeric(28,10),
  holdings_value numeric(28,10),
  valuation_complete boolean not null default false,
  source text not null default 'manual',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (org_id, snapshot_date, currency)
);
create index if not exists portfolio_valuation_org_date_idx
  on public.portfolio_valuation_snapshots(org_id, currency, snapshot_date desc);
alter table public.portfolio_valuation_snapshots enable row level security;
drop policy if exists portfolio_valuation_select on public.portfolio_valuation_snapshots;
create policy portfolio_valuation_select on public.portfolio_valuation_snapshots
  for select using (org_id = public.current_org_id());
drop policy if exists portfolio_valuation_insert on public.portfolio_valuation_snapshots;
create policy portfolio_valuation_insert on public.portfolio_valuation_snapshots
  for insert with check (org_id = public.current_org_id() and exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('owner','admin')
  ));
drop policy if exists portfolio_valuation_update on public.portfolio_valuation_snapshots;
create policy portfolio_valuation_update on public.portfolio_valuation_snapshots
  for update using (org_id = public.current_org_id() and exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('owner','admin')
  )) with check (org_id = public.current_org_id() and exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('owner','admin')
  ));

create table if not exists public.portfolio_corporate_actions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  exchange text not null,
  ticker text not null,
  action_type text not null check (action_type in ('split','reverse_split','cash_dividend','stock_dividend','rights_issue','merger','symbol_change','delisting')),
  ex_date date not null,
  record_date date,
  payment_date date,
  split_ratio numeric(28,10),
  cash_per_share numeric(28,10),
  currency char(3),
  source text not null default 'manual',
  source_event_id text,
  evidence_url text,
  verification_status text not null default 'pending' check (verification_status in ('pending','verified','rejected')),
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, exchange, ticker, action_type, ex_date, source)
);
create index if not exists portfolio_corporate_actions_lookup_idx
  on public.portfolio_corporate_actions(org_id, exchange, ticker, ex_date desc);
alter table public.portfolio_corporate_actions enable row level security;
drop policy if exists portfolio_corporate_actions_select on public.portfolio_corporate_actions;
create policy portfolio_corporate_actions_select on public.portfolio_corporate_actions
  for select using (org_id = public.current_org_id());
drop policy if exists portfolio_corporate_actions_write on public.portfolio_corporate_actions;
create policy portfolio_corporate_actions_write on public.portfolio_corporate_actions
  for all using (org_id = public.current_org_id() and exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('owner','admin')
  )) with check (org_id = public.current_org_id() and exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('owner','admin')
  ));

create table if not exists public.portfolio_benchmarks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  label text not null,
  ticker text not null,
  exchange text not null,
  currency char(3) not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  unique (org_id, ticker, exchange)
);
alter table public.portfolio_benchmarks enable row level security;
drop policy if exists portfolio_benchmarks_org_access on public.portfolio_benchmarks;
create policy portfolio_benchmarks_org_access on public.portfolio_benchmarks
  for all using (org_id = public.current_org_id()) with check (org_id = public.current_org_id());
