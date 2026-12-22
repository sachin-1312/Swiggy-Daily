alter table meals drop constraint meals_status_check;
alter table meals add check(status in ('scheduled','skipped','paused','canceled','replaced','locked','preparing','packed','dispatched','ready','collected','failed','no_show'));
alter table intents add column source_meal uuid references meals;
alter table intents add column source_revision int;
create unique index one_confirmed_replacement on intents(source_meal)
where source_meal is not null and state='confirmed_simulated';
