-- ============================================================================
-- Run this ONLY if you already created the previous `participants` table
-- with `email` and `bib_number`. It replaces those columns with `matric_number`.
-- ============================================================================

alter table public.participants
  drop constraint if exists participants_identifier_check;

drop index if exists public.participants_email_unique_idx;
drop index if exists public.participants_bib_unique_idx;

alter table public.participants
  add column if not exists matric_number text;

update public.participants
set matric_number = coalesce(nullif(trim(matric_number), ''), nullif(trim(bib_number), ''), 'PENDING-' || left(id::text, 8))
where matric_number is null or trim(matric_number) = '';

alter table public.participants
  alter column matric_number set not null;

alter table public.participants
  drop column if exists email,
  drop column if exists bib_number;

create unique index if not exists participants_matric_unique_idx
  on public.participants (upper(trim(matric_number)));
