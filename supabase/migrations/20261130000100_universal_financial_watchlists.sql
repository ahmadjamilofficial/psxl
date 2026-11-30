-- Universal financial watchlists: symbols are scoped to an organisation and
-- remain separate by exchange so identical tickers are never conflated.
create table if not exists public.financial_watchlist_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  symbol text not null check (symbol ~ '^[A-Z0-9.^&_-]{1,20}$'),
  exchange text not null check (exchange ~ '^[A-Z0-9 _.-]{2,40}$'),
  note text,
  created_at timestamptz not null default now(),
  unique (org_id, symbol, exchange)
);

create index if not exists financial_watchlist_org_created_idx
  on public.financial_watchlist_items (org_id, created_at desc);

alter table public.financial_watchlist_items enable row level security;

drop policy if exists financial_watchlist_select on public.financial_watchlist_items;
create policy financial_watchlist_select on public.financial_watchlist_items
  for select using (org_id = public.current_org_id());

drop policy if exists financial_watchlist_insert on public.financial_watchlist_items;
create policy financial_watchlist_insert on public.financial_watchlist_items
  for insert with check (
    org_id = public.current_org_id()
    and exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role in ('owner','admin')
    )
  );

drop policy if exists financial_watchlist_delete on public.financial_watchlist_items;
create policy financial_watchlist_delete on public.financial_watchlist_items
  for delete using (
    org_id = public.current_org_id()
    and exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role in ('owner','admin')
    )
  );
