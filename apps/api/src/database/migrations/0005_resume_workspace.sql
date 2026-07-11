create table if not exists resumes (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  name text not null,
  file_path text not null,
  file_size integer not null,
  mime_type text not null,
  parsed_text text,
  parsed_sections jsonb,
  parsing_status text not null default 'pending',
  parsing_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists resume_versions (
  id text primary key,
  resume_id text not null references resumes(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  version_number integer not null,
  name text not null,
  file_path text,
  parsed_text text,
  parsed_sections jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (resume_id, version_number)
);

create table if not exists job_descriptions (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  title text not null,
  company text,
  raw_text text not null,
  url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists resume_analyses (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  resume_id text not null references resumes(id) on delete cascade,
  resume_version_id text references resume_versions(id) on delete set null,
  job_description_id text not null references job_descriptions(id) on delete cascade,
  ats_score integer not null,
  keyword_matches jsonb not null,
  missing_skills jsonb not null,
  suggestions jsonb not null,
  raw_analysis text not null,
  created_at timestamptz not null default now()
);
