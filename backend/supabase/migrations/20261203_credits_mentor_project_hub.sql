-- ============================================================
-- CampusGrow Upgrade Migration:
-- 1. Server-side Atomic Credit Wallet & Ledger
-- 2. Persistent AI Mentor Conversations & Messages
-- 3. Persistent Project Hub Autonomous IDE Projects & Files
-- 4. Remove mandatory difficulty label constraints on Learning Hub
-- ============================================================

create extension if not exists "uuid-ossp";

-- ── 1. Credit Wallets ────────────────────────────────────────────────────────
create table if not exists public.credit_wallets (
  user_id                  uuid primary key references public.profiles(id) on delete cascade,
  plan                     text not null default 'free' check (plan in ('free', 'pro')),
  balance                  integer not null default 60 check (balance >= 0),
  monthly_allowance        integer not null default 60,
  credits_used_this_period integer not null default 0,
  lifetime_used            integer not null default 0,
  period_start             timestamptz not null default now(),
  period_end               timestamptz not null default (now() + interval '30 days'),
  updated_at               timestamptz not null default now()
);

-- ── 2. Credit Transactions Ledger (Idempotent) ───────────────────────────────
create table if not exists public.credit_transactions (
  id             uuid primary key default uuid_generate_v4(),
  user_id        uuid not null references public.profiles(id) on delete cascade,
  operation_id   text not null,
  action_type    text not null,
  credits_delta  integer not null,
  balance_after  integer not null,
  status         text not null default 'settled' check (status in ('reserved', 'settled', 'refunded')),
  reason         text not null,
  metadata       jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now(),
  unique(user_id, operation_id)
);

create index if not exists idx_credit_transactions_user_created
  on public.credit_transactions(user_id, created_at desc);

-- ── 3. Persistent AI Mentor Conversations & Messages ─────────────────────────
create table if not exists public.mentor_conversations (
  id              uuid primary key default uuid_generate_v4(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  title           text not null default 'New Engineering Session',
  persona         text not null default 'eli5',
  context_lesson  text,
  context_year    text,
  context_lang    text,
  total_credits   integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.mentor_messages (
  id              uuid primary key default uuid_generate_v4(),
  conversation_id uuid not null references public.mentor_conversations(id) on delete cascade,
  user_id         uuid not null references public.profiles(id) on delete cascade,
  role            text not null check (role in ('user', 'assistant')),
  content         text not null,
  payload         jsonb not null default '{}'::jsonb,
  model_used      text,
  tokens_used     integer not null default 0,
  credits_charged integer not null default 0,
  created_at      timestamptz not null default now()
);

create index if not exists idx_mentor_conversations_user
  on public.mentor_conversations(user_id, updated_at desc);
create index if not exists idx_mentor_messages_convo
  on public.mentor_messages(conversation_id, created_at asc);

-- ── 4. Persistent Project Hub IDE Projects & Files ───────────────────────────
create table if not exists public.ide_projects (
  id                uuid primary key default uuid_generate_v4(),
  user_id           uuid not null references public.profiles(id) on delete cascade,
  title             text not null,
  description       text not null default '',
  prompt            text not null default '',
  primary_language  text not null default 'python',
  status            text not null default 'ready' check (status in ('planning', 'building', 'validating', 'ready', 'failed')),
  architecture_plan jsonb not null default '{}'::jsonb,
  agent_history     jsonb not null default '[]'::jsonb,
  validation_report jsonb not null default '{}'::jsonb,
  credits_spent     integer not null default 0,
  featured          boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table if not exists public.ide_project_files (
  id         uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.ide_projects(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  path       text not null,
  language   text not null default 'plaintext',
  content    text not null default '',
  size_bytes integer not null default 0,
  updated_at timestamptz not null default now(),
  unique(project_id, path)
);

create index if not exists idx_ide_projects_user
  on public.ide_projects(user_id, updated_at desc);
create index if not exists idx_ide_project_files_project
  on public.ide_project_files(project_id, path);

-- ── 5. Row Level Security (RLS) ──────────────────────────────────────────────
alter table public.credit_wallets       enable row level security;
alter table public.credit_transactions  enable row level security;
alter table public.mentor_conversations enable row level security;
alter table public.mentor_messages      enable row level security;
alter table public.ide_projects         enable row level security;
alter table public.ide_project_files    enable row level security;

drop policy if exists "Users view own wallet" on public.credit_wallets;
create policy "Users view own wallet" on public.credit_wallets
  for select using (auth.uid() = user_id);

drop policy if exists "Users view own credit transactions" on public.credit_transactions;
create policy "Users view own credit transactions" on public.credit_transactions
  for select using (auth.uid() = user_id);

drop policy if exists "Users manage own mentor conversations" on public.mentor_conversations;
create policy "Users manage own mentor conversations" on public.mentor_conversations
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own mentor messages" on public.mentor_messages;
create policy "Users manage own mentor messages" on public.mentor_messages
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own ide projects" on public.ide_projects;
create policy "Users manage own ide projects" on public.ide_projects
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own ide project files" on public.ide_project_files;
create policy "Users manage own ide project files" on public.ide_project_files
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ── 6. Atomic Server-Side Credit RPCs ────────────────────────────────────────

create or replace function public.ensure_credit_wallet(p_user_id uuid)
returns public.credit_wallets
language plpgsql
security definer
set search_path = public
as $$
declare
  v_wallet public.credit_wallets;
  v_is_pro boolean := false;
  v_plan text := 'free';
  v_allowance integer := 60;
begin
  select coalesce(p.is_pro, false) into v_is_pro
  from public.profiles p
  where p.id = p_user_id;

  if v_is_pro then
    v_plan := 'pro';
    v_allowance := 600;
  end if;

  insert into public.credit_wallets (user_id, plan, balance, monthly_allowance)
  values (p_user_id, v_plan, v_allowance, v_allowance)
  on conflict (user_id) do nothing;

  select * into v_wallet
  from public.credit_wallets
  where user_id = p_user_id
  for update;

  -- Renew period if expired
  if v_wallet.period_end <= now() then
    update public.credit_wallets
    set
      plan = v_plan,
      monthly_allowance = v_allowance,
      balance = v_allowance,
      credits_used_this_period = 0,
      period_start = now(),
      period_end = now() + interval '30 days',
      updated_at = now()
    where user_id = p_user_id
    returning * into v_wallet;

    insert into public.credit_transactions (
      user_id, operation_id, action_type, credits_delta, balance_after, status, reason
    )
    values (
      p_user_id,
      'renewal:' || to_char(v_wallet.period_start, 'YYYY-MM-DD"T"HH24:MI:SS'),
      'subscription_grant',
      v_allowance,
      v_allowance,
      'settled',
      'Monthly ' || upper(v_plan) || ' plan credit renewal'
    )
    on conflict (user_id, operation_id) do nothing;
  end if;

  return v_wallet;
end;
$$;

create or replace function public.consume_user_credits(
  p_user_id uuid,
  p_operation_id text,
  p_cost integer,
  p_action_type text,
  p_reason text,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.credit_transactions;
  v_wallet public.credit_wallets;
  v_new_balance integer;
begin
  if p_cost < 0 then
    return jsonb_build_object('ok', false, 'error', 'invalid_cost');
  end if;

  perform public.ensure_credit_wallet(p_user_id);

  -- Idempotency guard: never charge twice for the same operation_id
  select * into v_existing
  from public.credit_transactions
  where user_id = p_user_id and operation_id = p_operation_id;

  if found then
    select * into v_wallet from public.credit_wallets where user_id = p_user_id;
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'transaction_id', v_existing.id,
      'balance', v_wallet.balance
    );
  end if;

  select * into v_wallet
  from public.credit_wallets
  where user_id = p_user_id
  for update;

  if v_wallet.balance < p_cost then
    return jsonb_build_object(
      'ok', false,
      'error', 'insufficient_credits',
      'balance', v_wallet.balance,
      'required', p_cost,
      'plan', v_wallet.plan
    );
  end if;

  v_new_balance := v_wallet.balance - p_cost;

  update public.credit_wallets
  set
    balance = v_new_balance,
    credits_used_this_period = credits_used_this_period + p_cost,
    lifetime_used = lifetime_used + p_cost,
    updated_at = now()
  where user_id = p_user_id;

  insert into public.credit_transactions (
    user_id, operation_id, action_type, credits_delta, balance_after, status, reason, metadata
  )
  values (
    p_user_id, p_operation_id, p_action_type, -p_cost, v_new_balance, 'settled', p_reason, coalesce(p_metadata, '{}'::jsonb)
  )
  returning id into v_existing;

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'transaction_id', v_existing.id,
    'balance', v_new_balance,
    'deducted', p_cost,
    'plan', v_wallet.plan
  );
end;
$$;

create or replace function public.refund_user_credits(
  p_user_id uuid,
  p_operation_id text,
  p_reason text default 'Refund for failed AI operation'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_orig public.credit_transactions;
  v_wallet public.credit_wallets;
  v_refund_amount integer;
  v_new_balance integer;
begin
  select * into v_orig
  from public.credit_transactions
  where user_id = p_user_id and operation_id = p_operation_id
  for update;

  if not found or v_orig.credits_delta >= 0 then
    return jsonb_build_object('ok', false, 'error', 'original_charge_not_found');
  end if;

  if v_orig.status = 'refunded' then
    select * into v_wallet from public.credit_wallets where user_id = p_user_id;
    return jsonb_build_object('ok', true, 'idempotent', true, 'balance', v_wallet.balance);
  end if;

  v_refund_amount := abs(v_orig.credits_delta);

  select * into v_wallet
  from public.credit_wallets
  where user_id = p_user_id
  for update;

  v_new_balance := v_wallet.balance + v_refund_amount;

  update public.credit_wallets
  set
    balance = v_new_balance,
    credits_used_this_period = greatest(0, credits_used_this_period - v_refund_amount),
    lifetime_used = greatest(0, lifetime_used - v_refund_amount),
    updated_at = now()
  where user_id = p_user_id;

  update public.credit_transactions
  set status = 'refunded'
  where id = v_orig.id;

  insert into public.credit_transactions (
    user_id, operation_id, action_type, credits_delta, balance_after, status, reason, metadata
  )
  values (
    p_user_id,
    p_operation_id || ':refund',
    'refund',
    v_refund_amount,
    v_new_balance,
    'settled',
    p_reason,
    jsonb_build_object('refunded_operation_id', p_operation_id)
  )
  on conflict (user_id, operation_id) do nothing;

  return jsonb_build_object(
    'ok', true,
    'refunded', v_refund_amount,
    'balance', v_new_balance
  );
end;
$$;

create or replace function public.grant_subscription_credits(
  p_user_id uuid,
  p_plan text,
  p_operation_id text,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_allowance integer := case when p_plan = 'pro' then 600 else 60 end;
  v_wallet public.credit_wallets;
begin
  perform public.ensure_credit_wallet(p_user_id);

  if exists (
    select 1 from public.credit_transactions
    where user_id = p_user_id and operation_id = p_operation_id
  ) then
    select * into v_wallet from public.credit_wallets where user_id = p_user_id;
    return jsonb_build_object('ok', true, 'idempotent', true, 'balance', v_wallet.balance);
  end if;

  update public.credit_wallets
  set
    plan = case when p_plan = 'pro' then 'pro' else 'free' end,
    monthly_allowance = v_allowance,
    balance = greatest(balance, v_allowance),
    credits_used_this_period = 0,
    period_start = now(),
    period_end = now() + interval '30 days',
    updated_at = now()
  where user_id = p_user_id
  returning * into v_wallet;

  insert into public.credit_transactions (
    user_id, operation_id, action_type, credits_delta, balance_after, status, reason
  )
  values (
    p_user_id, p_operation_id, 'subscription_grant', v_allowance, v_wallet.balance, 'settled', p_reason
  );

  return jsonb_build_object('ok', true, 'plan', v_wallet.plan, 'balance', v_wallet.balance);
end;
$$;

-- Update signup trigger so every new student automatically gets a Free credit wallet (60 credits)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, name, branch, year)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data->>'name',
    new.raw_user_meta_data->>'branch',
    new.raw_user_meta_data->>'year'
  )
  on conflict (id) do nothing;

  insert into public.subscriptions (user_id, plan, status)
  values (new.id, 'free', 'active')
  on conflict (user_id) do nothing;

  insert into public.credit_wallets (user_id, plan, balance, monthly_allowance)
  values (new.id, 'free', 60, 60)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

-- Remove artificial difficulty constraints on hub_courses & hub_lessons
alter table if exists public.hub_courses drop constraint if exists hub_courses_difficulty_check;
alter table if exists public.hub_lessons drop constraint if exists hub_lessons_difficulty_check;
alter table if exists public.hub_courses alter column difficulty set default 'Core';
alter table if exists public.hub_lessons alter column difficulty set default 'Core';

drop trigger if exists mentor_conversations_updated_at on public.mentor_conversations;
create trigger mentor_conversations_updated_at
  before update on public.mentor_conversations
  for each row execute procedure public.update_updated_at();

drop trigger if exists ide_projects_updated_at on public.ide_projects;
create trigger ide_projects_updated_at
  before update on public.ide_projects
  for each row execute procedure public.update_updated_at();

drop trigger if exists ide_project_files_updated_at on public.ide_project_files;
create trigger ide_project_files_updated_at
  before update on public.ide_project_files
  for each row execute procedure public.update_updated_at();
