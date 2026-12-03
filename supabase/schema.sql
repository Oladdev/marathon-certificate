-- ============================================================================
-- BUSA Marathon 2026 Certificate Portal - Supabase Database Schema
-- Run this entire script once in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Participants table
create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text,
  bib_number text,
  download_count integer not null default 0,
  last_downloaded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint participants_identifier_check check (
    coalesce(nullif(trim(email), ''), nullif(trim(bib_number), '')) is not null
  )
);

-- Case-insensitive unique indexes on email and bib_number (ignoring NULL/blank)
create unique index if not exists participants_email_unique_idx
  on public.participants (lower(trim(email)))
  where email is not null and trim(email) <> '';

create unique index if not exists participants_bib_unique_idx
  on public.participants (upper(trim(bib_number)))
  where bib_number is not null and trim(bib_number) <> '';

create index if not exists participants_full_name_idx
  on public.participants (full_name);

-- 2. Certificate template & text overlay settings (singleton row id = 1)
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

-- Insert default row pre-calibrated for the 2026 BUSA Marathon certificate
insert into public.certificate_settings (id)
values (1)
on conflict (id) do nothing;

-- 3. Automatic updated_at trigger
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

drop trigger if exists trg_certificate_settings_updated_at on public.certificate_settings;
create trigger trg_certificate_settings_updated_at
  before update on public.certificate_settings
  for each row execute function public.set_updated_at();

-- 4. Row Level Security (RLS)
alter table public.participants enable row level security;
alter table public.certificate_settings enable row level security;

-- Participants: ONLY authenticated admins can read/write directly.
-- Public runners look up their own certificate via the /api/lookup server route.
drop policy if exists "Admins can manage participants" on public.participants;
create policy "Admins can manage participants"
  on public.participants
  for all
  to authenticated
  using (true)
  with check (true);

-- Certificate settings: Public can read active layout; only admins can update.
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

-- 5. Storage bucket for uploaded certificate templates
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'certificates',
  'certificates',
  true,
  10485760, -- 10 MB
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
