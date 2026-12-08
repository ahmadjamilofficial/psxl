-- Product funnel instrumentation. Payloads are workflow metadata only;
-- financial records and document contents must never be stored here.
create table if not exists public.product_events (
  id uuid primary key default gen_random_uuid(),
  event_name text not null check (event_name in (
    'signup_started', 'signup_completed', 'trade_added', 'trade_imported',
    'portfolio_viewed', 'pnl_report_viewed', 'tax_export_generated'
  )),
  user_id uuid not null references auth.users(id) on delete cascade,
  org_id uuid null,
  properties jsonb not null default '{}'::jsonb,
  path text null,
  created_at timestamptz not null default now()
);

create index if not exists product_events_name_created_idx
  on public.product_events (event_name, created_at desc);
create index if not exists product_events_org_created_idx
  on public.product_events (org_id, created_at desc);

alter table public.product_events enable row level security;

drop policy if exists product_events_insert_own on public.product_events;
create policy product_events_insert_own on public.product_events
  for insert to authenticated
  with check (user_id = auth.uid());

-- Users may not read raw event rows from the client. Reporting should use a
-- server-side/admin aggregate later, keeping this table private by default.
drop policy if exists product_events_select_none on public.product_events;
create policy product_events_select_none on public.product_events
  for select to authenticated
  using (false);
