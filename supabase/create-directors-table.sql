-- ============================================================================
-- Migration: Move Directorate of Sports contacts into a dedicated table
-- Run this once in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Create dedicated sports_directors table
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

-- 2. Automatic updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_sports_directors_updated_at on public.sports_directors;
create trigger trg_sports_directors_updated_at
  before update on public.sports_directors
  for each row execute function public.set_updated_at();

-- 3. Row Level Security (RLS)
alter table public.sports_directors enable row level security;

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

-- 4. Migrate existing JSON contacts from certificate_settings (if present & table is empty)
do $$
declare
  has_old_col boolean;
  existing_count integer;
begin
  select count(*) into existing_count from public.sports_directors;

  if existing_count = 0 then
    select exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'certificate_settings'
        and column_name = 'sports_contacts'
    ) into has_old_col;

    if has_old_col then
      insert into public.sports_directors (name, role, campus, phone, email, display_order)
      select
        coalesce(nullif(trim(elem->>'name'), ''), 'BUSA Sports Official'),
        coalesce(nullif(trim(elem->>'role'), ''), 'Director of Sports'),
        coalesce(trim(elem->>'campus'), ''),
        coalesce(trim(elem->>'phone'), ''),
        coalesce(trim(elem->>'email'), ''),
        (ord - 1)::integer
      from public.certificate_settings cs,
           jsonb_array_elements(cs.sports_contacts) with ordinality as arr(elem, ord)
      where cs.id = 1;
    end if;

    -- Fallback seed if nothing was migrated
    select count(*) into existing_count from public.sports_directors;
    if existing_count = 0 then
      insert into public.sports_directors (name, role, campus, phone, email, display_order)
      values
        ('Ojonta Uzuoma', 'Director of Sports', 'Main Campus (Ilishan-Remo)', '', '', 0),
        ('Oba Adedeji', 'Director of Sports', 'Iperu Campus', '', '', 1);
    end if;
  end if;
end $$;

-- 5. Remove the old JSON column from certificate_settings
alter table public.certificate_settings
  drop column if exists sports_contacts;

-- 6. Enable Supabase Realtime on sports_directors & certificate_settings
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'sports_directors'
  ) then
    alter publication supabase_realtime add table public.sports_directors;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'certificate_settings'
  ) then
    alter publication supabase_realtime add table public.certificate_settings;
  end if;
end $$;
