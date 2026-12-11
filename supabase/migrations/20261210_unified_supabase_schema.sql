-- Unified Supabase schema for MI Assistant.
-- Apply this migration in the SAME Supabase project used by My-App-Builder.
-- Authentication is managed by Supabase Auth; never store passwords in app tables.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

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
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists chat_sessions_user_updated_idx
  on public.chat_sessions(user_id, updated_at desc);

create table if not exists public.user_files (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  content text not null default '',
  language text,
  updated_at timestamptz not null default now()
);
create index if not exists user_files_user_idx on public.user_files(user_id);

create table if not exists public.created_android_apps (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  app_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists created_android_apps_user_idx
  on public.created_android_apps(user_id, updated_at desc);

create table if not exists public.published_apps (
  id text primary key,
  slug text not null unique,
  title text not null default 'Untitled App',
  description text not null default '',
  author text not null default '',
  code text not null default '',
  status text not null default 'Ready',
  owner_id uuid references auth.users(id) on delete set null,
  published_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists published_apps_owner_idx on public.published_apps(owner_id);

-- Payment verification is server-managed. Do not grant anon/authenticated direct access.
create table if not exists public.payment_utrs (
  utr text primary key check (utr ~ '^[0-9]{12}$'),
  amount numeric(12,2) not null default 0,
  customer_name text,
  customer_phone text,
  status text not null default 'pending'
    check (status in ('pending', 'active', 'approved', 'rejected')),
  submitted_at timestamptz not null default now(),
  approved_at timestamptz,
  rejected_at timestamptz,
  updated_at timestamptz not null default now()
);

drop trigger if exists user_profiles_updated_at on public.user_profiles;
create trigger user_profiles_updated_at before update on public.user_profiles
for each row execute function public.set_updated_at();
drop trigger if exists chat_sessions_updated_at on public.chat_sessions;
create trigger chat_sessions_updated_at before update on public.chat_sessions
for each row execute function public.set_updated_at();
drop trigger if exists user_files_updated_at on public.user_files;
create trigger user_files_updated_at before update on public.user_files
for each row execute function public.set_updated_at();
drop trigger if exists created_android_apps_updated_at on public.created_android_apps;
create trigger created_android_apps_updated_at before update on public.created_android_apps
for each row execute function public.set_updated_at();
drop trigger if exists published_apps_updated_at on public.published_apps;
create trigger published_apps_updated_at before update on public.published_apps
for each row execute function public.set_updated_at();

alter table public.user_profiles enable row level security;
alter table public.chat_sessions enable row level security;
alter table public.user_files enable row level security;
alter table public.created_android_apps enable row level security;
alter table public.published_apps enable row level security;
alter table public.payment_utrs enable row level security;

drop policy if exists "Users read own profile" on public.user_profiles;
create policy "Users read own profile" on public.user_profiles
for select to authenticated using (auth.uid() = id);
drop policy if exists "Users update own profile" on public.user_profiles;
create policy "Users update own profile" on public.user_profiles
for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Users manage own chat sessions" on public.chat_sessions;
create policy "Users manage own chat sessions" on public.chat_sessions
for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own files" on public.user_files;
create policy "Users manage own files" on public.user_files
for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own Android apps" on public.created_android_apps;
create policy "Users manage own Android apps" on public.created_android_apps
for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Public can read published apps" on public.published_apps;
create policy "Public can read published apps" on public.published_apps
for select to anon, authenticated using (lower(status) in ('ready', 'published'));
drop policy if exists "Owners manage published apps" on public.published_apps;
create policy "Owners manage published apps" on public.published_apps
for all to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- No client policies for payment_utrs: only trusted server/service-role operations may access it.

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_profiles (id, email, display_name, photo_url)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do update set
    email = excluded.email,
    display_name = coalesce(excluded.display_name, public.user_profiles.display_name),
    photo_url = coalesce(excluded.photo_url, public.user_profiles.photo_url),
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
after insert or update of email, raw_user_meta_data on auth.users
for each row execute function public.handle_new_auth_user();


-- Enable realtime updates for the tables used by the app's live listeners.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_sessions') then
      alter publication supabase_realtime add table public.chat_sessions;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'payment_utrs') then
      alter publication supabase_realtime add table public.payment_utrs;
    end if;
  end if;
end $$;
