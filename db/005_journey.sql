alter table locks add column meal_ids uuid[] not null default '{}';

create table meal_runs(
  id uuid primary key default gen_random_uuid(),
  kitchen_id text not null references kitchens,
  node_id text not null references nodes,
  day date not null,
  slot text not null,
  prepared_at timestamptz not null default now(),
  packed_at timestamptz,
  dispatched_at timestamptz,
  arrived_at timestamptz,
  completed_at timestamptz,
  unique(kitchen_id,node_id,day,slot),
  foreign key(kitchen_id,node_id,day,slot) references locks(kitchen_id,node_id,day,slot)
);
alter table batches add column run_id uuid references meal_runs;
create index batches_run on batches(run_id);

create table notifications(
  id uuid primary key default gen_random_uuid(),
  recipient uuid not null references users,
  event_key text not null,
  message text not null,
  href text not null,
  created timestamptz not null default now(),
  read_at timestamptz,
  unique(recipient,event_key)
);
create index notifications_inbox on notifications(recipient,created desc);

alter table cases add column category text;
create unique index meal_customer_query on cases(owner,meal_id) where category is not null;
create table case_replies(
  id bigint generated always as identity primary key,
  case_id uuid not null references cases,
  author uuid not null references users,
  role text not null check(role in ('customer','restaurant')),
  body text not null check(char_length(body) between 1 and 500),
  created timestamptz not null default now()
);
create index case_replies_thread on case_replies(case_id,id);
create table meal_reviews(
  meal_id uuid primary key references meals,
  rating integer not null check(rating between 1 and 5),
  comment text not null check(char_length(comment)<=500),
  reply text check(char_length(reply) between 1 and 500),
  created timestamptz not null default now()
);
