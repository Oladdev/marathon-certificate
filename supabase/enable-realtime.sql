-- ============================================================================
-- Run this in Supabase SQL Editor if you already ran an earlier schema.sql
-- Adds: first_downloaded_at, certificate_claims log table, sports_contacts,
--       and enables Supabase Realtime for live claim tracking.
-- ============================================================================

alter table public.participants
  add column if not exists first_downloaded_at timestamptz;

update public.participants
set first_downloaded_at = last_downloaded_at
where first_downloaded_at is null and last_downloaded_at is not null;

create table if not exists public.certificate_claims (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.participants(id) on delete cascade,
  full_name text not null,
  matric_number text not null,
  format text not null check (format in ('pdf', 'png')),
  claimed_at timestamptz not null default now()
);

create index if not exists certificate_claims_claimed_at_idx
  on public.certificate_claims (claimed_at desc);

create index if not exists certificate_claims_participant_id_idx
  on public.certificate_claims (participant_id);

alter table public.certificate_claims enable row level security;

drop policy if exists "Admins can read certificate claims" on public.certificate_claims;
create policy "Admins can read certificate claims"
  on public.certificate_claims
  for select
  to authenticated
  using (true);

alter table public.certificate_settings
  add column if not exists sports_contacts jsonb not null default '[
    {
      "id": "main-campus-director",
      "name": "Ojonta Uzuoma",
      "role": "Director of Sports",
      "campus": "Main Campus (Ilishan-Remo)",
      "phone": "",
      "email": ""
    },
    {
      "id": "iperu-campus-director",
      "name": "Oba Adedeji",
      "role": "Director of Sports",
      "campus": "Iperu Campus",
      "phone": "",
      "email": ""
    }
  ]'::jsonb;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'participants'
  ) then
    alter publication supabase_realtime add table public.participants;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'certificate_claims'
  ) then
    alter publication supabase_realtime add table public.certificate_claims;
  end if;
end $$;
