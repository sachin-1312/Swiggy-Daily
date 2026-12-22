alter table drafts add column replacements jsonb not null default '[]';
alter table intents add column platform_fee int not null default 0 check (platform_fee >= 0);
