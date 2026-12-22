create table social_identities (
  role text not null check (role in ('customer','restaurant')),
  provider text not null check (provider = 'google'),
  subject text not null,
  user_id uuid not null references users(id) on delete cascade,
  primary key(role,provider,subject),
  unique(user_id,provider)
);

create table social_attempts (
  id text primary key,
  browser_digest text not null,
  provider text not null check (provider in ('google','truecaller')),
  role text not null check (role in ('customer','restaurant')),
  next_path text,
  link_user uuid references users(id) on delete cascade,
  verifier text,
  phone text,
  rejected boolean not null default false,
  expires timestamptz not null default clock_timestamp()+interval '5 minutes'
);
create index social_attempt_expiry on social_attempts(expires);
