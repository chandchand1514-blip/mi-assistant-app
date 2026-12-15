-- Per verified Supabase account: 20 Gemini 4 Hydrogen calls per India-local calendar day.
create table if not exists public.hydrogen_daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  request_count integer not null default 0 check (request_count between 0 and 20),
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_date)
);
alter table public.hydrogen_daily_usage enable row level security;
revoke all on table public.hydrogen_daily_usage from anon, authenticated;
grant all on table public.hydrogen_daily_usage to service_role;

create or replace function public.consume_hydrogen_daily_quota(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_count integer;
begin
  if p_user_id is null then raise exception 'Authenticated user ID is required'; end if;
  insert into public.hydrogen_daily_usage (user_id, usage_date, request_count)
  values (p_user_id, v_today, 1)
  on conflict (user_id, usage_date)
  do update set request_count = public.hydrogen_daily_usage.request_count + 1, updated_at = now()
  where public.hydrogen_daily_usage.request_count < 20
  returning request_count into v_count;

  if v_count is null then
    select request_count into v_count from public.hydrogen_daily_usage
    where user_id = p_user_id and usage_date = v_today;
    return jsonb_build_object('allowed', false, 'used', coalesce(v_count, 20), 'remaining', 0, 'limit', 20, 'date', v_today);
  end if;
  return jsonb_build_object('allowed', true, 'used', v_count, 'remaining', greatest(20 - v_count, 0), 'limit', 20, 'date', v_today);
end;
$$;
revoke all on function public.consume_hydrogen_daily_quota(uuid) from public, anon, authenticated;
grant execute on function public.consume_hydrogen_daily_quota(uuid) to service_role;
