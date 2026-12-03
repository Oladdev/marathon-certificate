"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  Download,
  FileDown,
  ImageDown,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
  RotateCcw,
} from "lucide-react";
import {
  downloadCertificateAsPdf,
  downloadCertificateAsPng,
} from "@/lib/certificate-renderer";
import { CertificateSettings, PublicParticipant } from "@/lib/types";
import { CertificatePreviewCanvas } from "./CertificatePreviewCanvas";

interface ParticipantPortalProps {
  supabaseConfigured: boolean;
}

export function ParticipantPortal({
  supabaseConfigured,
}: ParticipantPortalProps) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [participant, setParticipant] = useState<PublicParticipant | null>(
    null
  );
  const [settings, setSettings] = useState<CertificateSettings | null>(null);
  const [downloadingFormat, setDownloadingFormat] = useState<
    "pdf" | "png" | null
  >(null);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

  const performLookup = async (searchText: string) => {
    const trimmed = searchText.trim();
    if (!trimmed) {
      setError("Please enter your Bib Number or registered Email address.");
      return;
    }

    setSearching(true);
    setError(null);
    setDownloadSuccess(null);

    try {
      const response = await fetch("/api/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed }),
      });

      const data = await response.json();

      if (!response.ok) {
        setParticipant(null);
        setSettings(null);
        setError(data.error || "Participant not found.");
        return;
      }

      setParticipant(data.participant);
      setSettings(data.settings);
    } catch {
      setError("Network error while verifying your registration. Try again.");
    } finally {
      setSearching(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performLookup(query);
  };

  const trackDownload = async (participantId: string) => {
    try {
      await fetch("/api/downloads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ participantId }),
      });
    } catch {
      // Non-blocking analytics call
    }
  };

  const handleDownload = async (format: "pdf" | "png") => {
    if (!participant || !settings) return;
    setDownloadingFormat(format);
    setDownloadSuccess(null);
    setError(null);

    try {
      if (format === "pdf") {
        await downloadCertificateAsPdf(participant.full_name, settings);
      } else {
        await downloadCertificateAsPng(participant.full_name, settings);
      }

      trackDownload(participant.id);
      setDownloadSuccess(
        format === "pdf"
          ? "Your print-ready PDF certificate has been downloaded!"
          : "Your high-resolution PNG certificate has been downloaded!"
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to generate certificate download."
      );
    } finally {
      setDownloadingFormat(null);
    }
  };

  const handleReset = () => {
    setParticipant(null);
    setSettings(null);
    setError(null);
    setDownloadSuccess(null);
    setQuery("");
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      {/* Top Navigation */}
      <header className="border-b border-white/10 bg-[#0a1c63] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e5c267]/15 ring-1 ring-[#e5c267]/50">
              <Award className="h-5 w-5 text-[#e5c267]" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-wide text-white">
                BUSA MARATHON 2026
              </p>
              <p className="text-xs text-blue-200">
                Babcock University Students Association
              </p>
            </div>
          </div>

          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-blue-100 transition hover:border-[#e5c267]/50 hover:bg-white/10 hover:text-white"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#e5c267]" />
            Admin Portal
          </Link>
        </div>
      </header>

      {/* Local Preview Banner when Supabase is not yet connected */}
      {!supabaseConfigured && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900">
          <span className="font-semibold">Local Preview Mode:</span> Using
          sample runner data until Supabase keys are added to{" "}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">
            .env.local
          </code>
          . Visit{" "}
          <Link href="/admin" className="font-semibold underline">
            Admin Portal
          </Link>{" "}
          to manage participants or customize the template.
        </div>
      )}

      {/* Hero Section */}
      <section className="busa-hero-pattern relative overflow-hidden pb-24 pt-14 text-white sm:pb-28 sm:pt-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#e5c267]/40 bg-[#e5c267]/10 px-4 py-1.5 text-xs font-semibold tracking-wider text-[#f4df9e] uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            Official Finisher &amp; Participation Certificates • Nov 29, 2026
          </div>

          <h1 className="font-serif text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Download Your{" "}
            <span className="text-[#e5c267]">2026 BUSA Marathon</span>{" "}
            Certificate
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-blue-100 sm:text-base">
            Thank you for running with us! Enter your{" "}
            <strong className="font-semibold text-white">Bib Number</strong> or{" "}
            <strong className="font-semibold text-white">
              registered Email address
            </strong>{" "}
            below to instantly verify your participation and download your
            personalized certificate.
          </p>
        </div>
      </section>

      {/* Main Content Card */}
      <main className="mx-auto -mt-16 w-full max-w-4xl flex-1 px-4 pb-16 sm:px-6">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <label
              htmlFor="lookup-input"
              className="block text-sm font-semibold text-slate-800"
            >
              Bib Number or Email Address
            </label>

            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                  id="lookup-input"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g., BUSA-001 or yourname@babcock.edu.ng"
                  autoComplete="email"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 py-3.5 pl-11 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0e257e] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0e257e]/10"
                />
              </div>

              <button
                type="submit"
                disabled={searching}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0e257e] px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-[#0e257e]/20 transition hover:bg-[#15339e] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {searching ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4 text-[#e5c267]" />
                    Find My Certificate
                  </>
                )}
              </button>
            </div>

            {!supabaseConfigured && !participant && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-500">
                <span>Try a sample runner:</span>
                {["BUSA-001", "demo@babcock.edu.ng", "BUSA-003"].map(
                  (sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => {
                        setQuery(sample);
                        performLookup(sample);
                      }}
                      className="cursor-pointer rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 font-medium text-slate-700 transition hover:border-[#0e257e]/30 hover:bg-[#0e257e]/5 hover:text-[#0e257e]"
                    >
                      {sample}
                    </button>
                  )
                )}
              </div>
            )}
          </form>

          {/* Error Alert */}
          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          {/* Matched Participant Certificate Preview & Download */}
          {participant && settings && (
            <div className="mt-8 space-y-6 border-t border-slate-200 pt-8">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Registration Verified
                  </div>
                  <h2 className="mt-2 font-serif text-2xl font-bold text-slate-900">
                    Congratulations, {participant.full_name}!
                  </h2>
                  {participant.bib_number && (
                    <p className="mt-0.5 text-sm text-slate-500">
                      Bib Number:{" "}
                      <span className="font-semibold text-slate-800">
                        {participant.bib_number}
                      </span>
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex cursor-pointer items-center gap-1.5 self-start rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 sm:self-center"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Search Another Runner
                </button>
              </div>

              {/* Live Certificate Canvas */}
              <CertificatePreviewCanvas
                participantName={participant.full_name}
                settings={settings}
              />

              {/* Download Action Buttons */}
              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => handleDownload("pdf")}
                  disabled={downloadingFormat !== null}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0e257e] px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#0e257e]/20 transition hover:bg-[#15339e] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {downloadingFormat === "pdf" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileDown className="h-4 w-4 text-[#e5c267]" />
                  )}
                  Download Print-Ready PDF
                </button>

                <button
                  type="button"
                  onClick={() => handleDownload("png")}
                  disabled={downloadingFormat !== null}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-[#0e257e] bg-white px-5 py-3.5 text-sm font-semibold text-[#0e257e] transition hover:bg-[#0e257e]/5 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {downloadingFormat === "png" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ImageDown className="h-4 w-4" />
                  )}
                  Download High-Res PNG (Social)
                </button>
              </div>

              {downloadSuccess && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  {downloadSuccess}
                </div>
              )}
            </div>
          )}

          {/* Helpful instructions before lookup */}
          {!participant && (
            <div className="mt-8 grid gap-4 border-t border-slate-100 pt-6 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-bold tracking-wider text-[#0e257e] uppercase">
                  1. Verify Identity
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Enter the exact Bib Number or Email you used to register for
                  the 2026 BUSA Marathon.
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-bold tracking-wider text-[#0e257e] uppercase">
                  2. Live Preview
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Check that your full name appears accurately on your official
                  Certificate of Participation.
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-bold tracking-wider text-[#0e257e] uppercase">
                  3. Download &amp; Share
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Save as a crisp print-ready PDF or high-res PNG to share on
                  WhatsApp, Instagram, and LinkedIn.
                </p>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        <p className="font-medium text-slate-700">
          Babcock University Students Association (BUSA) — Sports Directorate
        </p>
        <p className="mt-1">
          Need a name correction? Contact the BUSA Sports Desk.
        </p>
      </footer>
    </div>
  );
}
