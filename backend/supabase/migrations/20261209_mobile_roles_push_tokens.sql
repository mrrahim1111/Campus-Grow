-- CampusGrow Mobile Readiness: User Roles & Device Push Tokens

alter table public.profiles
  add column if not exists role text not null default 'student'
  check (role in ('student', 'instructor', 'admin'));

create table if not exists public.device_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('ios', 'android', 'web')),
  token text not null,
  device_name text not null default '',
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, token)
);

create index if not exists idx_device_push_tokens_user on public.device_push_tokens(user_id, enabled);

alter table public.device_push_tokens enable row level security;

drop policy if exists "Users manage own device push tokens" on public.device_push_tokens;
create policy "Users manage own device push tokens"
  on public.device_push_tokens for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
