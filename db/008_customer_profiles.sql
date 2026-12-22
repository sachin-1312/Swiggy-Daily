create table customer_profiles (
  user_id uuid primary key references users(id) on delete cascade,
  display_name text not null default '',
  contact_email text not null default '',
  address_line text not null default '',
  city text not null default '',
  postal_code text not null default '',
  pickup_node text references nodes(id) on delete set null
);
