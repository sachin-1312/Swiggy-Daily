alter table drafts add column schedule_start date;
update drafts set schedule_start=(meals->0->>'day')::date where jsonb_array_length(meals)>0;

create function deny_ledger_rewrite() returns trigger language plpgsql as $$
begin
  raise exception 'Meal credits are append-only';
end
$$;
create trigger ledger_append_only before update or delete on ledger
for each row execute function deny_ledger_rewrite();

create index cases_meal_open on cases(meal_id) where status='open';
create index batch_window on batches(kitchen_id,node_id,day,slot);
create index meal_cutoff_due on meals(cutoff) where status='scheduled';
create index session_expiry on sessions(expires);
