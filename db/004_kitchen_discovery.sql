alter table nodes add column postal_code text check(postal_code ~ '^[1-9][0-9]{5}$');
create index nodes_postal_code on nodes(postal_code);

create table coverage_requests(
  owner uuid not null references users,
  postal_code text not null check(postal_code ~ '^[1-9][0-9]{5}$'),
  community text not null check(char_length(community) between 2 and 120),
  created timestamptz not null default now(),
  primary key(owner,postal_code)
);

alter table drafts add column single_meal boolean not null default false;
