create extension if not exists pgcrypto;

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  telegram_id text unique not null,
  telegram_username text,
  created_at timestamptz not null default now()
);

create table if not exists oauth_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  provider text not null check (provider in ('strava', 'oura', 'trainingpeaks', 'garmin')),
  access_token_encrypted text not null,
  refresh_token_encrypted text,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, provider)
);

create table if not exists workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  provider text not null check (provider in ('strava', 'oura', 'trainingpeaks', 'garmin')),
  external_id text not null,
  started_at timestamptz not null,
  duration_seconds integer not null,
  distance_meters numeric,
  avg_heart_rate numeric,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique(provider, external_id)
);

create table if not exists daily_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  provider text not null check (provider in ('strava', 'oura', 'trainingpeaks', 'garmin')),
  metric_date date not null,
  readiness_score numeric,
  resting_hr numeric,
  hrv numeric,
  sleep_minutes integer,
  payload jsonb not null default '{}'::jsonb,
  unique(user_id, provider, metric_date)
);

create table if not exists sync_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  provider text not null check (provider in ('strava', 'oura', 'trainingpeaks', 'garmin')),
  status text not null check (status in ('success', 'error')),
  message text,
  created_at timestamptz not null default now()
);

alter table users enable row level security;
alter table oauth_tokens enable row level security;
alter table workouts enable row level security;
alter table daily_metrics enable row level security;
alter table sync_logs enable row level security;
