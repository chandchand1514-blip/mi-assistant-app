-- MI Assistant Supabase migration foundation
-- Run in the Supabase SQL Editor. Safe to re-run.
-- Auth identities are keyed by auth.users.id; no Firebase UID is required.

create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  photo_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chat_sessions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New Conversation',
  messages jsonb not null default '[]'::jsonb,
  is_pinned boolean not null default false,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists chat_sessions_user_updated_idx
  on public.chat_sessions(user_id, updated_at desc);

create table if not exists public.payment_utrs (
  utr text primary key,
  user_id uuid references auth.users(id) on delete set null,
  amount numeric(12,2) not null default 19,
  customer_name text,
  customer_phone text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'active', 'rejected')),
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;
alter table public.chat_sessions enable row level security;
alter table public.payment_utrs enable row level security;

drop policy if exists "Users read own profile" on public.user_profiles;
create policy "Users read own profile" on public.user_profiles
  for select to authenticated using (id = auth.uid());
drop policy if exists "Users insert own profile" on public.user_profiles;
create policy "Users insert own profile" on public.user_profiles
  for insert to authenticated with check (id = auth.uid());
drop policy if exists "Users update own profile" on public.user_profiles;
create policy "Users update own profile" on public.user_profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "Users manage own chat sessions" on public.chat_sessions;
create policy "Users manage own chat sessions" on public.chat_sessions
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Payment status changes must be performed by a trusted backend/admin workflow.
drop policy if exists "Users read own payment UTRs" on public.payment_utrs;
create policy "Users read own payment UTRs" on public.payment_utrs
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "Users submit own payment UTRs" on public.payment_utrs;
create policy "Users submit own payment UTRs" on public.payment_utrs
  for insert to authenticated with check (user_id = auth.uid() and status = 'pending');
