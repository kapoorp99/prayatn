create table if not exists connected_accounts (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  provider text not null,
  provider_account_id text not null,
  email text not null,
  display_name text,
  picture_url text,
  alias text,
  encrypted_refresh_token text not null,
  access_token_expires_at timestamptz,
  scopes text[] not null default '{}',
  status text not null default 'connected',
  is_default boolean not null default false,
  last_successful_sync_at timestamptz,
  last_health_check_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider, provider_account_id)
);

create table if not exists ai_provider_configs (
  user_id text not null references users(id) on delete cascade,
  provider text not null,
  encrypted_api_key text,
  default_model text,
  status text not null default 'not_configured',
  last_health_check_at timestamptz,
  last_error text,
  updated_at timestamptz not null default now(),
  primary key (user_id, provider)
);

create table if not exists application_preferences (
  user_id text primary key references users(id) on delete cascade,
  theme text not null default 'system',
  timezone text not null default 'Asia/Calcutta',
  language text not null default 'en',
  date_format text not null default 'dd/MM/yyyy',
  notifications_enabled boolean not null default true,
  default_resume_folder text,
  default_download_folder text,
  updated_at timestamptz not null default now()
);
