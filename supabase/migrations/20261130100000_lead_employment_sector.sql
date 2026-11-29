-- Employment sector, collected by the Stage 2 form (Employment section) and
-- editable by the agent. `employment_sector_other` holds the free-text sector
-- name and is only meaningful when employment_sector = 'Others'.
--
-- No check constraint on the list: it lives in code (lib/employment-sectors.ts)
-- so it can grow without a migration, and the app validates it on every write.
alter table public.leads
	add column if not exists employment_sector text,
	add column if not exists employment_sector_other text;

comment on column public.leads.employment_sector is 'Employment sector, one of lib/employment-sectors.ts.';
comment on column public.leads.employment_sector_other is 'Free-text sector name, only when employment_sector = Others.';
