# 2026 BUSA Marathon — Official Certificate Portal

Self-service certificate verification, download portal, and realtime admin dashboard for the **2026 Babcock University Students Association (BUSA) Marathon**, built with **Next.js (App Router)**, **Tailwind CSS**, and **Supabase**.

## Features

- **Public Participant Portal (`/`)**
  - Runners verify with their **Full Name** and **Matriculation Number** (supports Surname First or First Name First).
  - Server-side verification via `/api/lookup` with rate limiting (`30 req/min`) and strict Row Level Security — the full participant roster is never exposed publicly.
  - High-resolution HTML5 Canvas certificate preview with automatic width scaling for long names.
  - One-click **Print-Ready PDF** and **High-Res PNG** (Blob-based for mobile Safari & WhatsApp WebView reliability).
  - Live **Directorate of Sports** support contacts card synced in real time from Supabase.
- **Authenticated Admin Dashboard (`/admin`)**
  - Protected with **Supabase Auth** (email + password).
  - **Participants Management**: Bulk CSV upload (`full_name`, `matric_number` — automatically strips extra columns), add/edit/delete participants live, **Needs Review** anomaly filter, and instant certificate preview.
  - **Realtime Claim Tracking**: Live WebSocket stream (`Supabase Realtime`) tracking every download with runner name, matric number, format (`PDF`/`PNG`), exact timestamp, and CSV Claims Report export.
  - **Live Template & Text Editor**: Upload PNG/JPG/WebP templates to Supabase Storage, click/drag the participant name directly on the canvas, customize font/size/color/spacing, and push updates live to the public portal.
  - **Directorate of Sports Directory**: Dedicated `sports_directors` table with full Add/Edit/Reorder/Delete synced in real time to the public homepage.

---

## Setup & Local Development

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Supabase
1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query**, paste and run [`supabase/schema.sql`](./supabase/schema.sql).
   - Creates `participants`, `certificate_claims`, `sports_directors`, `certificate_settings`, RLS policies, the public `certificates` storage bucket, and enables Supabase Realtime.
3. Go to **Authentication → Users → Add user** to create your admin login (check **Auto Confirm User**).
4. Under **Authentication → Sign In / Providers**, disable **Allow new users to sign up** so only manually created admins can access `/admin`.
5. Copy `.env.local.example` to `.env.local` and fill in your credentials from **Project Settings → API Keys**:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-secret-or-service-role-key
   ```

### 3. Run Locally
```bash
npm run dev
```
- Public Portal: [http://localhost:3000](http://localhost:3000)
- Admin Dashboard: [http://localhost:3000/admin](http://localhost:3000/admin) (upload your participant CSV under **Participants → Bulk CSV Upload**; see [`public/sample-participants.csv`](./public/sample-participants.csv) for format).

---

## Deploy to Vercel

1. Push the repository to GitHub.
2. Import it at [vercel.com/new](https://vercel.com/new).
3. Add the 3 environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
4. Deploy!
