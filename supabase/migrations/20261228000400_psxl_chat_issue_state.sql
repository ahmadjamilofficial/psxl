-- Per-thread issue lifecycle for one-time Ask PSXL return check-ins.
-- Kept separate from ledger, FIFO, CGT, and transaction audit tables.
create table if not exists public.psxl_chat_issue_state (
  thread_id uuid primary key references public.chat_threads(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  issue_id uuid not null default gen_random_uuid(),
  open_issue_detected boolean not null default false,
  issue_resolved_confirmed boolean not null default false,
  issue_summary text,
  issue_category text,
  issue_detected_at timestamptz,
  issue_resolved_at timestamptz,
  last_user_message_at timestamptz,
  last_assistant_message_at timestamptz,
  followup_sent_for_issue boolean not null default false,
  followup_sent_at timestamptz,
  followup_claimed_at timestamptz,
  followup_gap_seconds integer not null default 86400 check (followup_gap_seconds between 3600 and 2592000),
  state_version integer not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.psxl_chat_issue_state enable row level security;

drop policy if exists "Users can read their own PSXL chat issue state" on public.psxl_chat_issue_state;
create policy "Users can read their own PSXL chat issue state"
  on public.psxl_chat_issue_state for select
  using (user_id = auth.uid());

drop policy if exists "Users can insert their own PSXL chat issue state" on public.psxl_chat_issue_state;
create policy "Users can insert their own PSXL chat issue state"
  on public.psxl_chat_issue_state for insert
  with check (user_id = auth.uid());

drop policy if exists "Users can update their own PSXL chat issue state" on public.psxl_chat_issue_state;
create policy "Users can update their own PSXL chat issue state"
  on public.psxl_chat_issue_state for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create index if not exists psxl_chat_issue_state_user_updated_idx
  on public.psxl_chat_issue_state(user_id, updated_at desc);

comment on table public.psxl_chat_issue_state is
  'One active issue lifecycle per chat thread; used for conditional one-time Ask PSXL follow-up check-ins. Separate from financial ledger data.';
