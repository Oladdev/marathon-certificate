# 2026 BUSA Marathon — Certificate Portal

Official self-service certificate download portal and admin dashboard for the **2026 Babcock University Students Association (BUSA) Marathon**, built with **Next.js (App Router)**, **Tailwind CSS**, and **Supabase**.

## Features

- **Public Participant Portal (`/`)**:
  - Runners verify with their **Full Name** and **Matriculation Number** (supports Surname First or First Name First).
  - Verified server-side via `/api/lookup` (never exposes the participant roster publicly).
  - Live personalized certificate preview with auto-fitting for long names.
  - One-click **Print-Ready PDF** and **High-Res PNG** downloads.
- **Admin Dashboard (`/admin`)**:
  - Protected by **Supabase Auth** (email + password).
  - **Cleaned 2-Column Data Model**: stores ONLY `full_name` and `matric_number` (all unnecessary fields like phone numbers, department, level, and hall of residence are stripped).
  - **Bulk CSV Import** (`full_name`, `matric_number`) — also automatically strips extra columns if a raw Google Forms CSV is uploaded.
  - **Full Participant Editing & Data Review**: click **Edit** on any runner to fix their Full Name or Matric Number live, with a **Needs Review** filter highlighting single-word names or unusual matric numbers.
  - **Live Template & Text Position Editor**: upload new PNG/JPG/WebP certificate templates to Supabase Storage, click/drag the participant name directly on the canvas, choose from 7 Google Fonts, adjust color/size/spacing/casing, and test PDF/PNG output before saving.

---

## Quick Start (Local Preview Mode)

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
Without Supabase credentials in `.env.local`, the app runs in **Local Preview Mode** pre-loaded with all **75 cleaned 2026 BUSA Marathon registrants**.

---

## Connect Supabase & Load All 75 Participants

1. **Create a Supabase Project** at [supabase.com](https://supabase.com).
2. **Run the Database Schema**:
   - Open **SQL Editor → New Query** in Supabase.
   - Paste and run [`supabase/schema.sql`](./supabase/schema.sql).
   - *(If you already ran an earlier version with `email`/`bib_number`, run [`supabase/migrate-to-matric.sql`](./supabase/migrate-to-matric.sql) instead.)*
3. **Load the 75 Cleaned Participants**:
   - **Option A (1-click SQL):** Paste and run [`supabase/seed-participants.sql`](./supabase/seed-participants.sql) in Supabase SQL Editor.
   - **Option B (Admin UI):** Sign in at `/admin` and upload [`data/busa-2026-participants.csv`](./data/busa-2026-participants.csv) via Bulk CSV Upload.
4. **Create Your Admin Login**:
   - Go to **Authentication → Users → Add user → Create new user** (check **Auto Confirm User**).
5. **Add Environment Variables** in `.env.local` (from **Project Settings → API**):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
6. Restart `npm run dev` — you're live!
