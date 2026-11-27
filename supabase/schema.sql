-- Budsminton — Supabase (Postgres) Schema
--
-- How to apply:
-- 1. Open https://supabase.com/dashboard and select (or create) your project.
-- 2. Go to SQL Editor → New query.
-- 3. Paste this entire file and click Run.
-- 4. Browse or edit saved data anytime in your browser via Table Editor → players / matches.

-- 1. Shared player roster
create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_lower text generated always as (lower(trim(name))) stored unique,
  created_at timestamptz not null default now()
);

-- 2. Match history & scores
create table if not exists public.matches (
  id text primary key,
  played_at timestamptz not null default now(),
  mode text not null check (mode in ('singles', 'doubles')),
  best_of_games integer not null default 1 check (best_of_games >= 1),
  target_points integer not null default 25 check (target_points >= 1),
  team1_players text[] not null default '{}',
  team2_players text[] not null default '{}',
  team1_color text not null default '#2563EB',
  team2_color text not null default '#DC2626',
  games jsonb not null default '[]'::jsonb,
  team1_games_won integer not null default 0,
  team2_games_won integer not null default 0,
  winner text check (winner in ('team1', 'team2') or winner is null),
  duration_seconds integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists matches_played_at_idx
  on public.matches (played_at desc);

-- 3. Row Level Security (Single Shared Club Board)
alter table public.players enable row level security;
alter table public.matches enable row level security;

drop policy if exists "Shared club board access on players" on public.players;
create policy "Shared club board access on players"
  on public.players
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Shared club board access on matches" on public.matches;
create policy "Shared club board access on matches"
  on public.matches
  for all
  to anon, authenticated
  using (true)
  with check (true);
