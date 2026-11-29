-- Policy owner vs person covered on the Stage 2 lead form.
--
-- Until now the form described ONE person: whoever filled it in. When a mother
-- buys a policy for her child the application needs both -- the policy owner
-- (the form's own answers, documents and signature) and the person covered (a
-- second block: their details and the same three documents, no signature).
--
-- The owner's answers stay on the leads row exactly as before. The person
-- covered lives in their own table, one row per lead, present only when the
-- prospect said the two are different.

-- 1. Person covered ---------------------------------------------------------
create table if not exists public.lead_covered_persons (
	lead_id uuid primary key references public.leads(id) on delete cascade,
	full_name text not null,
	relationship text,
	id_no text,
	date_of_birth date,
	gender text check (gender is null or gender in ('male', 'female')),
	is_smoker boolean,
	nationality text,
	height_cm numeric(5, 1),
	weight_kg numeric(5, 1),
	has_medical_condition boolean,
	medical_condition_details text,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

alter table public.lead_covered_persons enable row level security;

-- Visibility is inherited from the lead (agent: own, leaders: downline, ...),
-- the same as lead_nominees. Written by the public form through the service
-- role; an agent may also correct it from the CRM.
drop policy if exists "covered person follows lead visibility" on public.lead_covered_persons;
create policy "covered person follows lead visibility" on public.lead_covered_persons for all using (
	exists (select 1 from public.leads l where l.id = lead_covered_persons.lead_id)
) with check (
	exists (select 1 from public.leads l where l.id = lead_id)
);

-- 2. Documents: whose are they? ---------------------------------------------
-- 'owner' keeps every existing row meaning exactly what it meant. One current
-- document per kind per SUBJECT per lead: a re-upload replaces the row.
alter table public.lead_documents
	add column if not exists subject text not null default 'owner'
	check (subject in ('owner', 'covered'));

alter table public.lead_documents drop constraint if exists lead_documents_lead_id_kind_key;
alter table public.lead_documents drop constraint if exists lead_documents_lead_subject_kind_key;
alter table public.lead_documents
	add constraint lead_documents_lead_subject_kind_key unique (lead_id, subject, kind);
