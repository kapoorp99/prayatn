alter table users add column if not exists username text;
alter table users add column if not exists normalized_username text;
alter table users add column if not exists full_name text;

update users
set
  username = coalesce(username, regexp_replace(lower(full_name), '[^a-z0-9]+', '_', 'g')),
  normalized_username = coalesce(normalized_username, regexp_replace(lower(full_name), '[^a-z0-9]+', '_', 'g')),
  full_name = coalesce(full_name, username)
where username is null
  or normalized_username is null
  or full_name is null;

alter table users alter column username set not null;
alter table users alter column normalized_username set not null;
alter table users alter column full_name set not null;

create unique index if not exists users_normalized_username_idx on users (normalized_username);
