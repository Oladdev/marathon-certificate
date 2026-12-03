"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  Loader2,
  LogOut,
  Palette,
  Users,
} from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import {
  CertificateSettings,
  DEFAULT_CERTIFICATE_SETTINGS,
  Participant,
} from "@/lib/types";
import { ParticipantsManager } from "./ParticipantsManager";
import { TemplateEditor } from "./TemplateEditor";

interface AdminDashboardProps {
  supabaseConfigured: boolean;
  adminEmail: string | null;
}

export function AdminDashboard({
  supabaseConfigured,
  adminEmail,
}: AdminDashboardProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"participants" | "template">(
    "participants"
  );
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [settings, setSettings] = useState<CertificateSettings>(
    DEFAULT_CERTIFICATE_SETTINGS
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [partRes, setRes] = await Promise.all([
        fetch("/api/admin/participants", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
      ]);

      const partJson = await partRes.json();
      const setJson = await setRes.json();

      if (!partRes.ok) {
        setError(partJson.error || "Unable to load participants.");
      } else {
        setParticipants(partJson.participants ?? []);
      }

      if (setRes.ok && setJson.settings) {
        setSettings(setJson.settings);
      }
    } catch {
      setError("Failed to reach admin API.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSignOut = async () => {
    setSigningOut(true);
    const supabase = createBrowserSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.refresh();
  };

  const totalParticipants = participants.length;
  const uniqueDownloaded = participants.filter(
    (p) => p.download_count > 0
  ).length;
  const totalDownloads = participants.reduce(
    (sum, p) => sum + (p.download_count || 0),
    0
  );

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Admin Topbar */}
      <header className="border-b border-white/10 bg-[#0a1c63] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e5c267]/15 ring-1 ring-[#e5c267]/50">
              <Award className="h-5 w-5 text-[#e5c267]" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-wide text-white">
                BUSA MARATHON ADMIN
              </p>
              <p className="text-xs text-blue-200">
                {supabaseConfigured
                  ? adminEmail || "Authenticated Admin"
                  : "Local Preview Mode (Supabase not connected yet)"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-blue-100 transition hover:bg-white/10 hover:text-white"
            >
              View Public Portal
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>

            {supabaseConfigured && (
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-blue-100 transition hover:border-red-300/40 hover:bg-red-500/20 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                {signingOut ? "Signing out..." : "Sign Out"}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        {/* Supabase Setup Notice when in Local Preview Mode */}
        {!supabaseConfigured && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
            <div className="flex items-start gap-3">
              <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div className="space-y-1 text-xs leading-relaxed">
                <p className="text-sm font-bold text-amber-900">
                  Running in Local Preview Mode — Connect Supabase when ready to
                  go live
                </p>
                <p>
                  Everything works right now using in-memory sample data so you
                  can test CSV uploads and the Template Editor. To persist data
                  for Sunday&apos;s marathon: (1) Create a free Supabase
                  project, (2) run{" "}
                  <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">
                    supabase/schema.sql
                  </code>{" "}
                  in SQL Editor, (3) create an admin user under{" "}
                  <strong>Authentication → Users</strong>, and (4) copy{" "}
                  <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">
                    .env.local.example
                  </code>{" "}
                  to{" "}
                  <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">
                    .env.local
                  </code>{" "}
                  with your project keys.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Stats Row */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Registered Runners
              </p>
              <Users className="h-4 w-4 text-[#0e257e]" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {totalParticipants}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Certificates Claimed
              </p>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {uniqueDownloaded}
              <span className="ml-2 text-sm font-medium text-slate-400">
                {totalParticipants > 0
                  ? `(${Math.round((uniqueDownloaded / totalParticipants) * 100)}%)`
                  : "(0%)"}
              </span>
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Total Downloads
              </p>
              <Download className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {totalDownloads}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-1">
          <button
            type="button"
            onClick={() => setActiveTab("participants")}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-t-xl border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              activeTab === "participants"
                ? "border-[#0e257e] text-[#0e257e]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Users className="h-4 w-4" />
            Participants ({totalParticipants})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("template")}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-t-xl border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              activeTab === "template"
                ? "border-[#0e257e] text-[#0e257e]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Palette className="h-4 w-4" />
            Template &amp; Text Editor
          </button>
        </div>

        {/* Content Area */}
        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0e257e]" />
            Loading dashboard...
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
            {error}
          </div>
        ) : activeTab === "participants" ? (
          <ParticipantsManager
            participants={participants}
            settings={settings}
            onRefresh={loadData}
          />
        ) : (
          <TemplateEditor
            initialSettings={settings}
            onSettingsSaved={(updated) => setSettings(updated)}
          />
        )}
      </main>
    </div>
  );
}
