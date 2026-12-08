-- MI Assistant user-isolated app data store.
create table if not exists public.cloud_records (
  user_id uuid not null references auth.users(id) on delete cascade,
  collection_name text not null,
  record_id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, collection_name, record_id)
);

alter table public.cloud_records enable row level security;

drop policy if exists "Users can read their own cloud records" on public.cloud_records;
create policy "Users can read their own cloud records"
  on public.cloud_records for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own cloud records" on public.cloud_records;
create policy "Users can insert their own cloud records"
  on public.cloud_records for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own cloud records" on public.cloud_records;
create policy "Users can update their own cloud records"
  on public.cloud_records for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own cloud records" on public.cloud_records;
create policy "Users can delete their own cloud records"
  on public.cloud_records for delete
  using (auth.uid() = user_id);

create index if not exists cloud_records_collection_idx
  on public.cloud_records (user_id, collection_name);
create index if not exists cloud_records_updated_idx
  on public.cloud_records (updated_at desc);

do $$
begin
  alter publication supabase_realtime add table public.cloud_records;
exception when duplicate_object then null;
end $$;

grant select, insert, update, delete on public.cloud_records to authenticated;
