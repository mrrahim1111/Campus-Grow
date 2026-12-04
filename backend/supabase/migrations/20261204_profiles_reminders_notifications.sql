-- ============================================================
-- CampusGrow Upgrade Migration:
-- 1. Extended Student Profiles (DOB, College, Social Links, Bio, Avatar Type)
-- 2. Private Avatars Storage Bucket + RLS Policies
-- 3. Study Reminders, Notification Preferences & User Notifications
-- ============================================================

create extension if not exists "uuid-ossp";

-- ── 1. Extend Profiles Table ─────────────────────────────────────────────────
alter table public.profiles
  add column if not exists date_of_birth date,
  add column if not exists college_name text,
  add column if not exists linkedin_url text,
  add column if not exists github_url text,
  add column if not exists bio text,
  add column if not exists avatar_type text not null default 'generated',
  add column if not exists profile_completed boolean not null default false,
  add column if not exists notification_permission_asked boolean not null default false;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_avatar_type_check'
  ) then
    alter table public.profiles
      add constraint profiles_avatar_type_check
      check (avatar_type in ('uploaded', 'generated', 'google', 'github'));
  end if;
end $$;

-- Update signup trigger so both Manual and OAuth users populate safe metadata cleanly
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_provider text := coalesce(new.raw_app_meta_data->>'provider', 'email');
  v_name text := coalesce(
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'user_name'), '')
  );
  v_avatar text := coalesce(
    nullif(trim(new.raw_user_meta_data->>'avatar_url'), ''),
    nullif(trim(new.raw_user_meta_data->>'picture'), '')
  );
  v_avatar_type text := coalesce(
    nullif(trim(new.raw_user_meta_data->>'avatar_type'), ''),
    case
      when v_avatar is not null and v_provider = 'google' then 'google'
      when v_avatar is not null and v_provider = 'github' then 'github'
      else 'generated'
    end
  );
  v_github_url text := nullif(trim(new.raw_user_meta_data->>'github_url'), '');
  v_dob date := null;
  v_branch text := nullif(trim(new.raw_user_meta_data->>'branch'), '');
  v_year text := nullif(trim(new.raw_user_meta_data->>'year'), '');
  v_college text := nullif(trim(new.raw_user_meta_data->>'college_name'), '');
  v_profile_completed boolean := coalesce((new.raw_user_meta_data->>'profile_completed')::boolean, false);
begin
  -- Parse DOB safely only when supplied in YYYY-MM-DD format
  begin
    if new.raw_user_meta_data->>'date_of_birth' ~ '^\d{4}-\d{2}-\d{2}$' then
      v_dob := (new.raw_user_meta_data->>'date_of_birth')::date;
    end if;
  exception when others then
    v_dob := null;
  end;

  if v_github_url is null and v_provider = 'github' and (new.raw_user_meta_data->>'user_name') is not null then
    v_github_url := 'https://github.com/' || (new.raw_user_meta_data->>'user_name');
  end if;

  if v_branch is not null and v_year is not null and v_college is not null and v_dob is not null then
    v_profile_completed := true;
  end if;

  insert into public.profiles (
    id, email, name, branch, year, avatar_url, avatar_type,
    date_of_birth, college_name, linkedin_url, github_url, bio, profile_completed
  )
  values (
    new.id,
    coalesce(new.email, ''),
    v_name,
    v_branch,
    v_year,
    v_avatar,
    v_avatar_type,
    v_dob,
    v_college,
    nullif(trim(new.raw_user_meta_data->>'linkedin_url'), ''),
    v_github_url,
    nullif(trim(new.raw_user_meta_data->>'bio'), ''),
    v_profile_completed
  )
  on conflict (id) do update set
    email = coalesce(nullif(excluded.email, ''), public.profiles.email),
    name = coalesce(public.profiles.name, excluded.name),
    avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url),
    updated_at = now();

  insert into public.subscriptions (user_id, plan, status)
  values (new.id, 'free', 'active')
  on conflict (user_id) do nothing;

  insert into public.credit_wallets (user_id, plan, balance, monthly_allowance)
  values (new.id, 'free', 60, 60)
  on conflict (user_id) do nothing;

  insert into public.notification_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

-- ── 2. Study Reminders Table ─────────────────────────────────────────────────
create table if not exists public.study_reminders (
  id                 uuid primary key default uuid_generate_v4(),
  user_id            uuid not null references public.profiles(id) on delete cascade,
  title              text not null,
  subject            text not null default '',
  reminder_date      date not null,
  reminder_time      text not null,
  repeat_frequency   text not null default 'none'
    check (repeat_frequency in ('none', 'daily', 'weekdays', 'weekends', 'custom')),
  custom_days        integer[] not null default '{}',
  timezone           text not null default 'UTC',
  enabled            boolean not null default true,
  last_completed_at  timestamptz,
  last_triggered_key text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists idx_study_reminders_user_enabled
  on public.study_reminders(user_id, enabled, reminder_date);

-- ── 3. Notification Preferences Table ────────────────────────────────────────
create table if not exists public.notification_preferences (
  user_id                       uuid primary key references public.profiles(id) on delete cascade,
  browser_push_enabled          boolean not null default false,
  in_app_enabled                boolean not null default true,
  study_reminders_enabled       boolean not null default true,
  account_notifications_enabled boolean not null default true,
  reminder_frequency            text not null default 'normal' check (reminder_frequency in ('minimal', 'normal', 'proactive')),
  quiet_hours_start             text not null default '22:00',
  quiet_hours_end               text not null default '07:00',
  permission_state              text not null default 'default' check (permission_state in ('default', 'granted', 'denied', 'later')),
  updated_at                    timestamptz not null default now()
);

-- ── 4. User Notifications Table ──────────────────────────────────────────────
create table if not exists public.user_notifications (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  reminder_id uuid references public.study_reminders(id) on delete set null,
  type        text not null check (type in ('study_reminder', 'session_upcoming', 'account', 'subscription', 'product_update')),
  title       text not null,
  body        text not null,
  action_url  text,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);

create index if not exists idx_user_notifications_user_created
  on public.user_notifications(user_id, created_at desc);

-- ── 5. Row Level Security (RLS) ──────────────────────────────────────────────
alter table public.study_reminders          enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.user_notifications       enable row level security;

drop policy if exists "Users manage own study reminders" on public.study_reminders;
create policy "Users manage own study reminders" on public.study_reminders
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own notification preferences" on public.notification_preferences;
create policy "Users manage own notification preferences" on public.notification_preferences
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own notifications" on public.user_notifications;
create policy "Users manage own notifications" on public.user_notifications
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ── 6. Private Storage Bucket for Profile Pictures ───────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  false,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "Users upload own avatars" on storage.objects;
create policy "Users upload own avatars" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "Users read own avatars" on storage.objects;
create policy "Users read own avatars" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "Users update own avatars" on storage.objects;
create policy "Users update own avatars" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "Users delete own avatars" on storage.objects;
create policy "Users delete own avatars" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);

-- Updated-at triggers
drop trigger if exists study_reminders_updated_at on public.study_reminders;
create trigger study_reminders_updated_at
  before update on public.study_reminders
  for each row execute procedure public.update_updated_at();

drop trigger if exists notification_preferences_updated_at on public.notification_preferences;
create trigger notification_preferences_updated_at
  before update on public.notification_preferences
  for each row execute procedure public.update_updated_at();
