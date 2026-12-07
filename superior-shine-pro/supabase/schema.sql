-- Quote requests submitted by the public website. The anonymous role gets no
-- table privileges; the Edge Function inserts with a server-side secret key.
create table if not exists public.quote_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 120),
  phone text not null check (char_length(phone) between 7 and 40),
  address text,
  service text not null check (service in ('driveways', 'siding', 'decks', 'fences', 'gutters', 'bundle', 'other')),
  notes text,
  status text not null default 'new'
    check (status in ('new', 'quoted', 'scheduled', 'completed', 'cancelled'))
);

create index if not exists quote_requests_created_at_idx
  on public.quote_requests (created_at desc);

alter table public.quote_requests enable row level security;

revoke all on table public.quote_requests from public, anon, authenticated;
grant usage on schema public to authenticated, service_role;
grant select on table public.quote_requests to authenticated;
grant update (status) on table public.quote_requests to authenticated;
grant insert on table public.quote_requests to service_role;

drop policy if exists "Owner can read quote requests" on public.quote_requests;
create policy "Owner can read quote requests"
  on public.quote_requests
  for select
  to authenticated
  using ((select auth.uid()) = '00000000-0000-0000-0000-000000000000'::uuid);

drop policy if exists "Owner can update quote status" on public.quote_requests;
create policy "Owner can update quote status"
  on public.quote_requests
  for update
  to authenticated
  using ((select auth.uid()) = '00000000-0000-0000-0000-000000000000'::uuid)
  with check ((select auth.uid()) = '00000000-0000-0000-0000-000000000000'::uuid);

-- Before running this file, replace both instances of the all-zero UUID with
-- the owner's Supabase Auth user UUID. No other Auth user can read or update.
