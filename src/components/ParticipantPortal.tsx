"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Download,
  FileDown,
  Hash,
  HelpCircle,
  ImageDown,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import {
  downloadCertificateAsPdf,
  downloadCertificateAsPng,
} from "@/lib/certificate-renderer";
import { normalizeCertificateSettings } from "@/lib/settings-utils";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import {
  CertificateSettings,
  PublicParticipant,
  SportsDirector,
} from "@/lib/types";
import { BusaLoader } from "./BusaLoader";
import { CertificatePreviewCanvas } from "./CertificatePreviewCanvas";

interface ParticipantPortalProps {
  directors: SportsDirector[];
}

function buildWhatsAppHref(phone: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  if (!digits) return "";
  // Normalize Nigerian local numbers (e.g., 080... -> 23480...)
  const intl = digits.startsWith("0") ? `234${digits.slice(1)}` : digits;
  return `https://wa.me/${intl}?text=${encodeURIComponent(
    "Hello, I need help downloading my 2026 BUSA Marathon Certificate."
  )}`;
}

export function ParticipantPortal({ directors }: ParticipantPortalProps) {
  const [liveDirectors, setLiveDirectors] =
    useState<SportsDirector[]>(directors);
  const [fullName, setFullName] = useState("");
  const [matricNumber, setMatricNumber] = useState("");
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

  // Sync server-rendered directors prop
  useEffect(() => {
    setLiveDirectors(directors);
  }, [directors]);

  // Subscribe to Supabase Realtime so admin edits to directors & template reflect live without refresh
  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;

    const refreshDirectors = async () => {
      try {
        const res = await fetch("/api/directors", { cache: "no-store" });
        if (!res.ok) return;
        const json = await res.json();
        if (Array.isArray(json.directors)) {
          setLiveDirectors(json.directors);
        }
      } catch {
        // Non-blocking refresh
      }
    };

    const channel = supabase
      .channel("busa-public-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "sports_directors" },
        () => {
          refreshDirectors();
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "certificate_settings" },
        (payload) => {
          const updated = normalizeCertificateSettings(
            payload.new as Record<string, unknown>
          );
          setSettings((prev) => (prev ? updated : prev));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const performLookup = async (nameInput: string, matricInput: string) => {
    const trimmedName = nameInput.trim();
    const trimmedMatric = matricInput.trim();

    if (!trimmedName || !trimmedMatric) {
      setError("Please enter both your Full Name and Matriculation Number.");
      return;
    }

    setSearching(true);
    setError(null);
    setDownloadSuccess(null);

    try {
      const response = await fetch("/api/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: trimmedName,
          matricNumber: trimmedMatric,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setParticipant(null);
        setSettings(null);
        setError(data.error || "Participant could not be verified.");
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
    performLookup(fullName, matricNumber);
  };

  const trackDownload = async (
    participantId: string,
    format: "pdf" | "png"
  ) => {
    try {
      await fetch("/api/downloads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ participantId, format }),
      });
    } catch {
      // Non-blocking realtime claim tracking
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

      await trackDownload(participant.id, format);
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
    setFullName("");
    setMatricNumber("");
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      {/* Top Navigation */}
      <header className="border-b border-white/10 bg-[#0a1c63] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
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

      {/* Hero Section */}
      <section className="busa-hero-pattern relative overflow-hidden pb-24 pt-12 text-white sm:pb-28 sm:pt-16">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <div className="mx-auto mb-5 h-20 w-20 overflow-hidden rounded-2xl bg-[#0028d6] p-1 shadow-xl shadow-black/30 ring-2 ring-[#e5c267]/70">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/busa-logo.png"
              alt="Babcock University Students Association Logo"
              className="h-full w-full rounded-xl object-cover"
            />
          </div>

          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#e5c267]/40 bg-[#e5c267]/10 px-4 py-1.5 text-xs font-semibold tracking-wider text-[#f4df9e] uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            Official Certificates of Participation • Nov 29, 2026
          </div>

          <h1 className="font-serif text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Download Your{" "}
            <span className="text-[#e5c267]">2026 BUSA Marathon</span>{" "}
            Certificate
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-blue-100 sm:text-base">
            Thank you for running with us! Enter your{" "}
            <strong className="font-semibold text-white">Full Name</strong> and{" "}
            <strong className="font-semibold text-white">
              Matriculation Number
            </strong>{" "}
            below to verify your participation and download your personalized
            certificate.
          </p>
        </div>
      </section>

      {/* Main Content Card */}
      <main className="mx-auto -mt-16 w-full max-w-4xl flex-1 space-y-8 px-4 pb-16 sm:px-6">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <label
                  htmlFor="lookup-name"
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  Full Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="lookup-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., John and Jane Doe"
                    autoComplete="name"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 py-3.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0e257e] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0e257e]/10"
                  />
                </div>
              </div>

              <div className="sm:col-span-5">
                <label
                  htmlFor="lookup-matric"
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  Matriculation Number
                </label>
                <div className="relative">
                  <Hash className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="lookup-matric"
                    type="text"
                    required
                    value={matricNumber}
                    onChange={(e) => setMatricNumber(e.target.value)}
                    placeholder="e.g., 25/0000"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 py-3.5 pl-10 pr-4 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#0e257e] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0e257e]/10"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col items-stretch justify-between gap-3 pt-1 sm:flex-row sm:items-center">
              <p className="text-xs text-slate-500">
                Works whether you enter Surname First or First Name First.
              </p>

              <button
                type="submit"
                disabled={searching}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0e257e] px-7 py-3.5 text-sm font-semibold text-white shadow-md shadow-[#0e257e]/20 transition hover:bg-[#15339e] disabled:cursor-not-allowed disabled:opacity-60"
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
          </form>

          {/* Verifying Loader */}
          {searching && (
            <div className="mt-6 flex justify-center border-t border-slate-100 py-8">
              <BusaLoader
                size="md"
                variant="light"
                label="Verifying your marathon registration..."
              />
            </div>
          )}

          {/* Error Alert */}
          {error && (
            <div
              role="alert"
              aria-live="polite"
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
                  <p className="mt-0.5 text-sm text-slate-500">
                    Matric Number:{" "}
                    <span className="font-mono font-semibold text-slate-800">
                      {participant.matric_number}
                    </span>
                  </p>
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
                  Enter your Full Name and Babcock Matriculation Number as
                  registered for the 2026 BUSA Marathon.
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-bold tracking-wider text-[#0e257e] uppercase">
                  2. Live Preview
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Confirm that your full name appears accurately on your
                  official Certificate of Participation.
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

        {/* Directorate of Sports Support Contacts Card */}
        <section
          id="sports-directorate-contact"
          className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0e257e]/10 text-[#0e257e]">
              <HelpCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Having Issues? Contact the BUSA Directorate of Sports
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                If your name has a typo, your matric number is not recognized,
                or you need any assistance claiming your certificate, please
                reach out to any of the BUSA Sports Directorate officials below.
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {liveDirectors.map((contact) => {
              const whatsappUrl = contact.phone
                ? buildWhatsAppHref(contact.phone)
                : "";
              return (
                <div
                  key={contact.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-[#0e257e]/30 hover:bg-white"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {contact.name}
                    </p>
                    <p className="text-xs font-semibold text-[#0e257e]">
                      {contact.role}
                    </p>
                    {contact.campus && (
                      <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {contact.campus}
                      </p>
                    )}
                  </div>

                  <div className="mt-3.5 space-y-2 border-t border-slate-200/70 pt-3">
                    {contact.phone ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={`tel:${contact.phone.replace(/\s+/g, "")}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-[#0e257e]/40 hover:text-[#0e257e]"
                        >
                          <Phone className="h-3.5 w-3.5 text-[#0e257e]" />
                          {contact.phone}
                        </a>
                        {whatsappUrl && (
                          <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 transition hover:bg-emerald-100"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            WhatsApp
                          </a>
                        )}
                      </div>
                    ) : null}

                    {contact.email ? (
                      <a
                        href={`mailto:${contact.email}`}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition hover:text-[#0e257e]"
                      >
                        <Mail className="h-3.5 w-3.5 text-slate-400" />
                        {contact.email}
                      </a>
                    ) : null}

                    {!contact.phone && !contact.email && (
                      <p className="text-xs text-slate-500">
                        Contact via the BUSA Sports Directorate office.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        <div className="mx-auto flex flex-col items-center gap-2">
          <div className="h-9 w-9 overflow-hidden rounded-lg bg-[#0028d6] p-0.5 ring-1 ring-[#e5c267]/60">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/busa-logo.png"
              alt="BUSA Logo"
              className="h-full w-full rounded-[6px] object-cover"
            />
          </div>
          <p className="font-medium text-slate-700">
            Babcock University Students Association (BUSA) — Directorate of
            Sports
          </p>
          <p>2026 BUSA Marathon • Official Certificate Portal</p>
        </div>
      </footer>
    </div>
  );
}
