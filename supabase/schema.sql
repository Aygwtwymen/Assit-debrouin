-- Hiwar schema + RLS. Safe to re-run in the Supabase SQL editor.
-- After this file is applied, signed-in chats are capped per day via api_usage
-- (the API fails open if this table is missing). Verify with two accounts that
-- neither can read or modify the other's rows.

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text default '',
  assistant_name text default 'حوار',
  onboarding_completed boolean default false,
  updated_at timestamptz default now()
);

create table if not exists public.conversations (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text default '',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.messages (
  id uuid primary key,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'model')),
  content text not null,
  created_at timestamptz default now()
);

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  category text default 'general',
  updated_at timestamptz default now()
);

create table if not exists public.api_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default ((timezone('utc', now()))::date),
  created_at timestamptz not null default now()
);

create index if not exists conversations_user_updated on public.conversations (user_id, updated_at desc);
create index if not exists messages_conversation_created on public.messages (conversation_id, created_at);
create index if not exists memories_user_updated on public.memories (user_id, updated_at desc);
create index if not exists api_usage_user_day on public.api_usage (user_id, day);

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.memories enable row level security;
alter table public.api_usage enable row level security;

drop policy if exists "own profiles" on public.profiles;
drop policy if exists "own conversations" on public.conversations;
drop policy if exists "own messages" on public.messages;
drop policy if exists "own memories" on public.memories;
drop policy if exists "insert own usage" on public.api_usage;
drop policy if exists "read own usage" on public.api_usage;

create policy "own profiles" on public.profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own conversations" on public.conversations
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own messages" on public.messages
  for all using (
    auth.uid() = user_id
    and exists (select 1 from public.conversations c where c.id = conversation_id and c.user_id = auth.uid())
  ) with check (
    auth.uid() = user_id
    and exists (select 1 from public.conversations c where c.id = conversation_id and c.user_id = auth.uid())
  );
create policy "own memories" on public.memories
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Count and insert only. No update or delete, so a user cannot reset the daily cap.
create policy "insert own usage" on public.api_usage
  for insert with check (auth.uid() = user_id);
create policy "read own usage" on public.api_usage
  for select using (auth.uid() = user_id);
