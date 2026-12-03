"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  LogOut,
  Palette,
  Phone,
  Radio,
  Users,
} from "lucide-react";
import {
  formatClaimTimestamp,
  formatRelativeTime,
} from "@/lib/date-utils";
import { normalizeCertificateSettings } from "@/lib/settings-utils";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import {
  CertificateClaim,
  CertificateSettings,
  DEFAULT_CERTIFICATE_SETTINGS,
  Participant,
  SportsDirector,
} from "@/lib/types";
import { BusaLoader } from "../BusaLoader";
import { LiveClaimsFeed } from "./LiveClaimsFeed";
import { ParticipantsManager } from "./ParticipantsManager";
import { SportsContactsManager } from "./SportsContactsManager";
import { TemplateEditor } from "./TemplateEditor";

interface AdminDashboardProps {
  adminEmail: string | null;
}

type AdminTab = "participants" | "claims" | "template" | "contacts";

export function AdminDashboard({ adminEmail }: AdminDashboardProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>("participants");
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [claims, setClaims] = useState<CertificateClaim[]>([]);
  const [claimsTableReady, setClaimsTableReady] = useState(true);
  const [directors, setDirectors] = useState<SportsDirector[]>([]);
  const [directorsTableReady, setDirectorsTableReady] = useState(true);
  const [settings, setSettings] = useState<CertificateSettings>(
    DEFAULT_CERTIFICATE_SETTINGS
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [liveToast, setLiveToast] = useState<string | null>(null);
  const [serviceHealthError, setServiceHealthError] = useState<string | null>(
    null
  );

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [partRes, setRes, claimsRes, healthRes, directorsRes] =
        await Promise.all([
          fetch("/api/admin/participants", { cache: "no-store" }),
          fetch("/api/settings", { cache: "no-store" }),
          fetch("/api/admin/claims", { cache: "no-store" }),
          fetch("/api/admin/health", { cache: "no-store" }),
          fetch("/api/directors", { cache: "no-store" }),
        ]);

      if (partRes.status === 401) {
        router.refresh();
        return;
      }

      const partJson = await partRes.json();
      const setJson = await setRes.json();
      const claimsJson = await claimsRes.json();
      const healthJson = healthRes.ok ? await healthRes.json() : null;
      const directorsJson = directorsRes.ok ? await directorsRes.json() : null;

      if (!partRes.ok) {
        setError(partJson.error || "Unable to load participants.");
      } else {
        setParticipants(partJson.participants ?? []);
      }

      if (setRes.ok && setJson.settings) {
        setSettings(setJson.settings);
      }

      if (claimsRes.ok) {
        setClaims(claimsJson.claims ?? []);
        setClaimsTableReady(Boolean(claimsJson.claimsTableReady));
      }

      if (directorsJson) {
        setDirectors(directorsJson.directors ?? []);
        setDirectorsTableReady(Boolean(directorsJson.tableReady));
      }

      if (healthJson) {
        setServiceHealthError(
          healthJson.serviceRoleOk ? null : healthJson.serviceRoleError || null
        );
      }
    } catch {
      setError("Failed to reach admin API.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Subscribe to Supabase Realtime for instant claim updates
  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;

    let toastTimer: ReturnType<typeof setTimeout> | null = null;

    const showToast = (msg: string) => {
      setLiveToast(msg);
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => setLiveToast(null), 6000);
    };

    const channel = supabase
      .channel("busa-marathon-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "participants" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const added = payload.new as Participant;
            setParticipants((prev) =>
              prev.some((p) => p.id === added.id) ? prev : [added, ...prev]
            );
          } else if (payload.eventType === "UPDATE") {
            const updated = payload.new as Participant;
            const prevRow = payload.old as Partial<Participant>;
            setParticipants((prev) =>
              prev.map((p) => (p.id === updated.id ? updated : p))
            );
            if (
              typeof updated.download_count === "number" &&
              typeof prevRow.download_count === "number" &&
              updated.download_count > prevRow.download_count
            ) {
              showToast(
                `${updated.full_name} (${updated.matric_number}) just claimed their certificate!`
              );
            }
          } else if (payload.eventType === "DELETE") {
            const removed = payload.old as Partial<Participant>;
            if (removed.id) {
              setParticipants((prev) =>
                prev.filter((p) => p.id !== removed.id)
              );
            }
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "certificate_claims" },
        (payload) => {
          const newClaim = payload.new as CertificateClaim;
          setClaimsTableReady(true);
          setClaims((prev) =>
            prev.some((c) => c.id === newClaim.id)
              ? prev
              : [newClaim, ...prev].slice(0, 200)
          );
          showToast(
            `${newClaim.full_name} (${newClaim.matric_number}) downloaded their ${newClaim.format.toUpperCase()} certificate!`
          );
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "sports_directors" },
        () => {
          fetch("/api/directors", { cache: "no-store" })
            .then((r) => r.json())
            .then((j) => {
              if (j.directors) {
                setDirectors(j.directors);
                setDirectorsTableReady(Boolean(j.tableReady));
              }
            })
            .catch(() => {});
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "certificate_settings" },
        (payload) => {
          setSettings(
            normalizeCertificateSettings(payload.new as Record<string, unknown>)
          );
        }
      )
      .subscribe((status) => {
        setRealtimeConnected(status === "SUBSCRIBED");
      });

    // Periodic safety refresh every 30s in case Realtime publication isn't enabled yet
    const pollInterval = setInterval(() => {
      loadData();
    }, 30000);

    return () => {
      if (toastTimer) clearTimeout(toastTimer);
      clearInterval(pollInterval);
      supabase.removeChannel(channel);
    };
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

  const latestClaim =
    claims[0] ??
    (() => {
      const claimed = participants
        .filter((p) => p.last_downloaded_at)
        .sort(
          (a, b) =>
            new Date(b.last_downloaded_at || 0).getTime() -
            new Date(a.last_downloaded_at || 0).getTime()
        )[0];
      if (!claimed || !claimed.last_downloaded_at) return null;
      return {
        full_name: claimed.full_name,
        matric_number: claimed.matric_number,
        claimed_at: claimed.last_downloaded_at,
      };
    })();

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Admin Topbar */}
      <header className="border-b border-white/10 bg-[#0a1c63] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-[#0028d6] p-0.5 shadow-md ring-1 ring-[#e5c267]/60">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/busa-logo.png"
                alt="BUSA Logo"
                className="h-full w-full rounded-[10px] object-cover"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold tracking-wide text-white">
                  BUSA MARATHON ADMIN
                </p>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    realtimeConnected
                      ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40"
                      : "bg-white/10 text-blue-200"
                  }`}
                >
                  <Radio
                    className={`h-2.5 w-2.5 ${realtimeConnected ? "animate-pulse text-emerald-300" : ""}`}
                  />
                  {realtimeConnected ? "Realtime Live" : "Connecting"}
                </span>
              </div>
              <p className="text-xs text-blue-200">
                {adminEmail || "Authenticated Admin"}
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

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-blue-100 transition hover:border-red-300/40 hover:bg-red-500/20 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              {signingOut ? "Signing out..." : "Sign Out"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        {/* Service Role Health Alert */}
        {serviceHealthError && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-900 shadow-sm"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div>
              <p className="font-bold">Action Required: Invalid Server API Key</p>
              <p className="mt-0.5 text-xs leading-relaxed text-red-800">
                {serviceHealthError}
              </p>
            </div>
          </div>
        )}

        {/* Live Claim Notification Banner */}
        {liveToast && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900 shadow-sm">
            <Radio className="h-4 w-4 animate-pulse text-emerald-600" />
            <span>{liveToast}</span>
          </div>
        )}

        {/* Stats Row */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Latest Claim
              </p>
              <Clock className="h-4 w-4 text-[#0e257e]" />
            </div>
            {latestClaim ? (
              <div className="mt-2">
                <p className="truncate text-sm font-bold text-slate-900">
                  {latestClaim.full_name}
                </p>
                <p
                  title={formatClaimTimestamp(latestClaim.claimed_at)}
                  className="mt-0.5 text-xs text-slate-500"
                >
                  {formatRelativeTime(latestClaim.claimed_at)} •{" "}
                  {latestClaim.matric_number}
                </p>
              </div>
            ) : (
              <p className="mt-2 text-sm font-medium text-slate-400">
                Waiting for first claim...
              </p>
            )}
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
            onClick={() => setActiveTab("claims")}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-t-xl border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              activeTab === "claims"
                ? "border-[#0e257e] text-[#0e257e]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Activity className="h-4 w-4" />
            Live Claim Activity ({claimsTableReady ? claims.length : uniqueDownloaded})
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

          <button
            type="button"
            onClick={() => setActiveTab("contacts")}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-t-xl border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              activeTab === "contacts"
                ? "border-[#0e257e] text-[#0e257e]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Phone className="h-4 w-4" />
            Sports Directorate Contacts
          </button>
        </div>

        {/* Content Area */}
        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20">
            <BusaLoader
              size="lg"
              variant="light"
              label="Loading BUSA Admin Dashboard..."
            />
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
        ) : activeTab === "claims" ? (
          <LiveClaimsFeed
            claims={claims}
            participants={participants}
            claimsTableReady={claimsTableReady}
            realtimeConnected={realtimeConnected}
          />
        ) : activeTab === "template" ? (
          <TemplateEditor
            initialSettings={settings}
            onSettingsSaved={(updated) => setSettings(updated)}
          />
        ) : (
          <SportsContactsManager
            directors={directors}
            tableReady={directorsTableReady}
            onRefresh={loadData}
          />
        )}
      </main>
    </div>
  );
}
