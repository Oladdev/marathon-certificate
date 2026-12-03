-- ============================================================================
-- BUSA Marathon 2026 Certificate Portal - Supabase Database Schema
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Participants table (Full Name + Matriculation Number + Claim Tracking)
create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  matric_number text not null,
  download_count integer not null default 0,
  first_downloaded_at timestamptz,
  last_downloaded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists participants_matric_unique_idx
  on public.participants (upper(trim(matric_number)));

create index if not exists participants_full_name_idx
  on public.participants (full_name);

-- 2. Realtime Certificate Claim Audit Log (tracks every single claim + format + exact time)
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

-- 3. Dedicated Directorate of Sports Contacts table
create table if not exists public.sports_directors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null default 'Director of Sports',
  campus text not null default '',
  phone text not null default '',
  email text not null default '',
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists sports_directors_display_order_idx
  on public.sports_directors (display_order asc, created_at asc);

-- Seed initial directors if table is empty
insert into public.sports_directors (name, role, campus, phone, email, display_order)
select v.name, v.role, v.campus, v.phone, v.email, v.display_order
from (
  values
    ('Ojonta Uzuoma', 'Director of Sports', 'Main Campus (Ilishan-Remo)', '', '', 0),
    ('Oba Adedeji', 'Director of Sports', 'Iperu Campus', '', '', 1)
) as v(name, role, campus, phone, email, display_order)
where not exists (select 1 from public.sports_directors);

-- 4. Certificate template & text overlay settings (singleton row id = 1)
create table if not exists public.certificate_settings (
  id integer primary key default 1 check (id = 1),
  template_url text not null default '/default-certificate.png',
  template_width integer not null default 1080,
  template_height integer not null default 721,
  name_x_percent numeric not null default 50,
  name_y_percent numeric not null default 47.0,
  name_max_width_percent numeric not null default 60,
  font_family text not null default 'Playfair Display',
  font_size integer not null default 46,
  font_weight text not null default '700',
  font_style text not null default 'normal',
  letter_spacing numeric not null default 0.5,
  text_color text not null default '#FFFFFF',
  text_transform text not null default 'none',
  text_shadow boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into public.certificate_settings (id)
values (1)
on conflict (id) do nothing;

-- 5. Automatic updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_participants_updated_at on public.participants;
create trigger trg_participants_updated_at
  before update on public.participants
  for each row execute function public.set_updated_at();

drop trigger if exists trg_sports_directors_updated_at on public.sports_directors;
create trigger trg_sports_directors_updated_at
  before update on public.sports_directors
  for each row execute function public.set_updated_at();

drop trigger if exists trg_certificate_settings_updated_at on public.certificate_settings;
create trigger trg_certificate_settings_updated_at
  before update on public.certificate_settings
  for each row execute function public.set_updated_at();

-- 6. Row Level Security (RLS)
alter table public.participants enable row level security;
alter table public.certificate_claims enable row level security;
alter table public.sports_directors enable row level security;
alter table public.certificate_settings enable row level security;

drop policy if exists "Admins can manage participants" on public.participants;
create policy "Admins can manage participants"
  on public.participants
  for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Admins can read certificate claims" on public.certificate_claims;
create policy "Admins can read certificate claims"
  on public.certificate_claims
  for select
  to authenticated
  using (true);

drop policy if exists "Anyone can view sports directors" on public.sports_directors;
create policy "Anyone can view sports directors"
  on public.sports_directors
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can manage sports directors" on public.sports_directors;
create policy "Admins can manage sports directors"
  on public.sports_directors
  for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Anyone can read certificate settings" on public.certificate_settings;
create policy "Anyone can read certificate settings"
  on public.certificate_settings
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can update certificate settings" on public.certificate_settings;
create policy "Admins can update certificate settings"
  on public.certificate_settings
  for all
  to authenticated
  using (true)
  with check (true);

-- 7. Storage bucket for uploaded certificate templates
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'certificates',
  'certificates',
  true,
  10485760,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view certificate templates" on storage.objects;
create policy "Public can view certificate templates"
  on storage.objects
  for select
  to public
  using (bucket_id = 'certificates');

drop policy if exists "Admins can upload certificate templates" on storage.objects;
create policy "Admins can upload certificate templates"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'certificates');

drop policy if exists "Admins can update certificate templates" on storage.objects;
create policy "Admins can update certificate templates"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'certificates')
  with check (bucket_id = 'certificates');

drop policy if exists "Admins can delete certificate templates" on storage.objects;
create policy "Admins can delete certificate templates"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'certificates');

-- 8. Enable Supabase Realtime for live tracking
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'participants'
  ) then
    alter publication supabase_realtime add table public.participants;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'certificate_claims'
  ) then
    alter publication supabase_realtime add table public.certificate_claims;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sports_directors'
  ) then
    alter publication supabase_realtime add table public.sports_directors;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'certificate_settings'
  ) then
    alter publication supabase_realtime add table public.certificate_settings;
  end if;
end $$;
