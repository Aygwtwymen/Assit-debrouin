-- Hiwar scheduled agent tasks. Run once in the Supabase SQL editor.
create table if not exists public.agent_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  instruction text not null check (char_length(instruction) between 1 and 2500),
  status text not null default 'pending' check (status in ('pending','running','completed','failed','cancelled')),
  due_at timestamptz not null,
  started_at timestamptz,
  completed_at timestamptz,
  result text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists agent_tasks_due on public.agent_tasks(status,due_at);
create index if not exists agent_tasks_user_created on public.agent_tasks(user_id,created_at desc);
alter table public.agent_tasks enable row level security;
drop policy if exists "own agent tasks" on public.agent_tasks;
create policy "own agent tasks" on public.agent_tasks for all to authenticated
  using ((select auth.uid())=user_id)
  with check ((select auth.uid())=user_id);
revoke all on table public.agent_tasks from anon;
grant select,insert,update,delete on table public.agent_tasks to authenticated;
