-- Seed Sample Recruiter Persona
INSERT INTO users (id, username, normalized_username, full_name, password_hash, role, created_at, updated_at)
VALUES (
  'demo-user-id',
  'recruiter_demo',
  'recruiter_demo',
  'Demo Recruiter',
  '$2b$10$wRkW/N5f5o8a6lDbe715h.582hJ/P7t8x9m0v2a5z1o3r4y5t6u7i', -- password123
  'user',
  now(),
  now()
) ON CONFLICT (id) DO NOTHING;

-- Seed Sample Resume Library Entry
INSERT INTO resumes (id, user_id, name, file_path, file_size, mime_type, parsed_text, parsed_sections, parsing_status, created_at, updated_at)
VALUES (
  'demo-resume-id',
  'demo-user-id',
  'John_Doe_Resume.pdf',
  '/uploads/John_Doe_Resume.pdf',
  15420,
  'application/pdf',
  'John Doe\nSoftware Engineer\nExperience: 5 years at Tech Corp\nSkills: React, Node.js, PostgreSQL',
  '{"experience": ["Tech Corp"], "skills": ["React", "Node.js", "PostgreSQL"]}'::jsonb,
  'completed',
  now(),
  now()
) ON CONFLICT (id) DO NOTHING;

-- Seed Sample Job Description
INSERT INTO job_descriptions (id, user_id, title, company, raw_text, url, created_at, updated_at)
VALUES (
  'demo-job-id',
  'demo-user-id',
  'Senior Software Engineer',
  'Google',
  'Looking for a Senior Software Engineer with strong background in React, Node.js, and Postgres databases.',
  'https://google.com/careers',
  now(),
  now()
) ON CONFLICT (id) DO NOTHING;

-- Seed Sample Email Outreach Template (Ensure Table Exists)
CREATE TABLE IF NOT EXISTS email_templates (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  name text not null,
  subject text not null,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

INSERT INTO email_templates (id, user_id, name, subject, body, created_at, updated_at)
VALUES (
  'demo-template-id',
  'demo-user-id',
  'Initial Technical Outreach',
  'Exciting opportunity at {{company}} - {{title}}',
  'Hi {{Name}},\n\nI came across your profile and was impressed by your background.\n\nWe are looking for a {{title}} at {{company}} and I think your skills would be a great fit.\n\nBest,\nRecruiter',
  now(),
  now()
) ON CONFLICT (id) DO NOTHING;

-- Seed Sample Contact (Ensure Table Exists)
CREATE TABLE IF NOT EXISTS contacts (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  name text not null,
  email text not null,
  organization text,
  role text,
  linkedin text,
  phone text,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

INSERT INTO contacts (id, user_id, name, email, organization, role, linkedin, phone, tags, created_at, updated_at)
VALUES (
  'demo-contact-id',
  'demo-user-id',
  'Alice Johnson',
  'alice@example.com',
  'Tech Corp',
  'Software Engineer',
  'https://linkedin.com/in/alice',
  '+1234567890',
  '{candidate,tech}'::text[],
  now(),
  now()
) ON CONFLICT (id) DO NOTHING;

-- Seed Sample AI Preferences (Ensure Table Exists)
CREATE TABLE IF NOT EXISTS ai_preferences (
  user_id text primary key references users(id) on delete cascade,
  default_model text not null default 'gemini-2.5-flash',
  custom_instructions text,
  updated_at timestamptz not null default now()
);

INSERT INTO ai_preferences (user_id, default_model, custom_instructions, updated_at)
VALUES (
  'demo-user-id',
  'gemini-2.5-flash',
  'Focus on matching core backend skills and database experience.',
  now()
) ON CONFLICT (user_id) DO NOTHING;
