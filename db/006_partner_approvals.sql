alter table memberships alter column kitchen_id drop not null;
alter table memberships add constraint approved_membership_has_kitchen
  check (status <> 'approved' or kitchen_id is not null);
