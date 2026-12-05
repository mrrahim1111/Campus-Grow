-- CampusGrow Project Hub: Persistent Project Memory, Agent Runs, and Snapshots

create table if not exists public.ide_project_memory (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.ide_projects(id) on delete cascade unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  requirements jsonb not null default '[]'::jsonb,
  selected_stack jsonb not null default '[]'::jsonb,
  architecture_decisions jsonb not null default '[]'::jsonb,
  completed_tasks jsonb not null default '[]'::jsonb,
  pending_tasks jsonb not null default '[]'::jsonb,
  previous_errors jsonb not null default '[]'::jsonb,
  user_instructions text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.ide_agent_runs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.ide_projects(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null,
  prompt text not null,
  status text not null default 'running' check (status in ('pending', 'running', 'completed', 'failed', 'waiting_for_approval', 'cancelled')),
  tasks jsonb not null default '[]'::jsonb,
  changed_files jsonb not null default '[]'::jsonb,
  credits_charged integer not null default 0,
  error_message text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.ide_project_snapshots (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.ide_projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null,
  files jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_ide_project_memory_user on public.ide_project_memory(user_id);
create index if not exists idx_ide_agent_runs_user_project on public.ide_agent_runs(user_id, project_id, created_at desc);
create index if not exists idx_ide_project_snapshots_project on public.ide_project_snapshots(project_id, created_at desc);

alter table public.ide_project_memory enable row level security;
alter table public.ide_agent_runs enable row level security;
alter table public.ide_project_snapshots enable row level security;

drop policy if exists "Users manage own project memory" on public.ide_project_memory;
create policy "Users manage own project memory"
  on public.ide_project_memory for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own agent runs" on public.ide_agent_runs;
create policy "Users manage own agent runs"
  on public.ide_agent_runs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own project snapshots" on public.ide_project_snapshots;
create policy "Users manage own project snapshots"
  on public.ide_project_snapshots for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
