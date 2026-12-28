-- Prediction run audit is deliberately isolated from ledger / FIFO / CGT data.
create table if not exists public.psxl_prediction_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  org_id uuid not null,
  symbol text not null,
  model_version text not null,
  seed bigint not null,
  paths integer not null check (paths > 0),
  horizons integer[] not null,
  lookback integer not null,
  last_bar_ts timestamptz not null,
  inputs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists psxl_prediction_runs_org_created_idx
  on public.psxl_prediction_runs (org_id, created_at desc);
create index if not exists psxl_prediction_runs_symbol_model_idx
  on public.psxl_prediction_runs (symbol, model_version, last_bar_ts desc);
alter table public.psxl_prediction_runs enable row level security;
drop policy if exists "Users can read own prediction runs" on public.psxl_prediction_runs;
create policy "Users can read own prediction runs"
  on public.psxl_prediction_runs for select
  using (user_id = auth.uid());
drop policy if exists "Users can create own prediction runs" on public.psxl_prediction_runs;
create policy "Users can create own prediction runs"
  on public.psxl_prediction_runs for insert
  with check (user_id = auth.uid());
comment on table public.psxl_prediction_runs is
  'Reproducibility audit for probabilistic market forecasts. Never used by FIFO/CGT ledger calculations.';
