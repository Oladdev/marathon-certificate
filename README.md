# 2026 BUSA Marathon — Certificate Portal

Official self-service certificate download portal and admin dashboard for the **2026 Babcock University Students Association (BUSA) Marathon**, built with **Next.js (App Router)**, **Tailwind CSS**, and **Supabase**.

## Features

- **Public Participant Portal (`/`)**:
  - Runners look up their certificate by **Bib Number** or **Email Address**.
  - Verified server-side via `/api/lookup` (never exposes the full participant roster publicly).
  - Live personalized certificate preview with auto-fitting for long names.
  - One-click **Print-Ready PDF** and **High-Res PNG** downloads.
- **Admin Dashboard (`/admin`)**:
  - Protected by **Supabase Auth** (email + password).
  - **Bulk CSV Import** (`full_name`, `bib_number`, `email`) with automatic duplicate handling and a downloadable sample CSV.
  - **Live Participant Management**: add late entries, fix name typos inline, delete records, preview any runner's certificate, and track download statistics.
  - **Live Template & Text Position Editor**: upload new PNG/JPG/WebP certificate templates to Supabase Storage, click/drag the participant name directly on the canvas, choose from 7 loaded Google Fonts, adjust color/size/spacing/casing, and test PDF/PNG output before saving.

---

## Quick Start (Local Preview Mode)

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
Without `.env.local`, the app runs in **Local Preview Mode** with sample runners (`BUSA-001`, `demo@babcock.edu.ng`, `BUSA-003`) so you can immediately test lookups, downloads, CSV imports, and the Template Editor.

---

## Connect Supabase (3-Minute Production Setup)

1. **Create a Supabase Project** at [supabase.com](https://supabase.com).
2. **Run the Database & Storage Schema**:
   - Open **SQL Editor → New Query** in Supabase.
   - Paste the full contents of [`supabase/schema.sql`](./supabase/schema.sql) and click **Run**.
   - This creates the `participants` table, `certificate_settings` table (pre-calibrated for the 2026 BUSA Marathon certificate), Row Level Security policies, and the public `certificates` storage bucket.
3. **Create Your Admin Login**:
   - In Supabase Dashboard, go to **Authentication → Users → Add user → Create new user**.
   - Enter your admin email and password (check **Auto Confirm User**).
4. **Add Environment Variables**:
   - Copy `.env.local.example` to `.env.local`.
   - Go to **Project Settings → API** in Supabase and fill in:
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - `SUPABASE_SERVICE_ROLE_KEY`
5. Restart `npm run dev` — you're live on Supabase!

---

## Deploy Free to Vercel

1. Push this repository to GitHub.
2. Import it at [vercel.com/new](https://vercel.com/new).
3. Add the three environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
4. Click **Deploy** and share your link with all BUSA Marathon runners!
