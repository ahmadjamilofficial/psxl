-- Persist forecast distributions and realized outcomes for versioned rolling calibration.
alter table public.psxl_prediction_runs
  add column if not exists forecast jsonb not null default '{}'::jsonb;

create table if not exists public.psxl_prediction_outcomes (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.psxl_prediction_runs(id) on delete cascade,
  symbol text not null,
  model_version text not null,
  horizon_sessions integer not null check (horizon_sessions > 0),
  forecast_as_of timestamptz not null,
  realized_as_of timestamptz,
  actual_price numeric,
  actual_return numeric,
  created_at timestamptz not null default now(),
  unique (run_id, horizon_sessions)
);
create index if not exists psxl_prediction_outcomes_calibration_idx
  on public.psxl_prediction_outcomes (symbol, model_version, horizon_sessions, realized_as_of);

create table if not exists public.psxl_prediction_calibration (
  symbol text not null,
  model_version text not null,
  horizon_sessions integer not null check (horizon_sessions > 0),
  coverage_50 numeric,
  coverage_80 numeric,
  crps numeric,
  brier numeric,
  sample_count integer not null default 0,
  grade text not null default 'D' check (grade in ('A','B','C','D','N/A')),
  computed_at timestamptz not null default now(),
  primary key (symbol, model_version, horizon_sessions)
);
alter table public.psxl_prediction_outcomes enable row level security;
alter table public.psxl_prediction_calibration enable row level security;
drop policy if exists "Users can read own prediction outcomes" on public.psxl_prediction_outcomes;
create policy "Users can read own prediction outcomes"
  on public.psxl_prediction_outcomes for select
  using (exists (select 1 from public.psxl_prediction_runs r where r.id=run_id and r.user_id=auth.uid()));
drop policy if exists "Users can read prediction calibration" on public.psxl_prediction_calibration;
create policy "Users can read prediction calibration"
  on public.psxl_prediction_calibration for select using (true);
comment on table public.psxl_prediction_outcomes is
  'Realized forward prices linked to forecast runs for rolling out-of-sample calibration; separate from ledger records.';
comment on table public.psxl_prediction_calibration is
  'Versioned calibration aggregates; only publish metrics once enough realized outcomes have been evaluated.';
