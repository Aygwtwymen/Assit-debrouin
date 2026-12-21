-- Hiwar Supabase schema + RLS (documentation / migration source of truth).
-- Apply in Supabase SQL editor; verify with two different accounts that
-- neither can read or modify the other's rows.
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text default '', assistant_name text default 'حوار',
  onboarding_completed boolean default false, updated_at timestamptz default now());
create table if not exists public.conversations (
  id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade,
  title text default '', created_at timestamptz default now(), updated_at timestamptz default now());
create table if not exists public.messages (
  id uuid primary key, conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant','model')), content text not null,
  created_at timestamptz default now());
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  content text not null, category text default 'general', updated_at timestamptz default now());
alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.memories enable row level security;
-- Owner-only policies (drop/recreate idempotently in a real migration tool).
create policy "own profiles" on public.profiles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own conversations" on public.conversations for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own messages" on public.messages for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own memories" on public.memories for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
