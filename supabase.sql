-- Jalankan sekali di Supabase SQL Editor.
-- Struktur yang dipakai app.js: id (uuid), user_id (uuid), data (jsonb).
create table if not exists public.games (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists games_user_id_idx on public.games(user_id);

alter table public.games enable row level security;

drop policy if exists "Users can read own games" on public.games;
create policy "Users can read own games"
  on public.games for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own games" on public.games;
create policy "Users can insert own games"
  on public.games for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own games" on public.games;
create policy "Users can update own games"
  on public.games for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
