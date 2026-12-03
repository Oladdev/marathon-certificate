"use client";

import React, { useMemo, useState } from "react";
import {
  Activity,
  Clock,
  Download,
  FileDown,
  ImageDown,
  Info,
  Radio,
  Search,
} from "lucide-react";
import {
  formatClaimTimestamp,
  formatRelativeTime,
} from "@/lib/date-utils";
import { CertificateClaim, Participant } from "@/lib/types";

interface LiveClaimsFeedProps {
  claims: CertificateClaim[];
  participants: Participant[];
  claimsTableReady: boolean;
  realtimeConnected: boolean;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  let str = String(value ?? "");
  // Prevent CSV formula injection when opened in Excel/Google Sheets
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function LiveClaimsFeed({
  claims,
  participants,
  claimsTableReady,
  realtimeConnected,
}: LiveClaimsFeedProps) {
  const [search, setSearch] = useState("");
  const [formatFilter, setFormatFilter] = useState<"all" | "pdf" | "png">(
    "all"
  );

  // Fallback list derived from participants.last_downloaded_at if certificate_claims table hasn't been created yet
  const fallbackClaimedParticipants = useMemo(() => {
    return participants
      .filter((p) => p.download_count > 0 && p.last_downloaded_at)
      .sort(
        (a, b) =>
          new Date(b.last_downloaded_at || 0).getTime() -
          new Date(a.last_downloaded_at || 0).getTime()
      );
  }, [participants]);

  const filteredClaims = useMemo(() => {
    const q = search.trim().toLowerCase();
    return claims.filter((c) => {
      if (formatFilter !== "all" && c.format !== formatFilter) return false;
      if (!q) return true;
      return (
        c.full_name.toLowerCase().includes(q) ||
        c.matric_number.toLowerCase().includes(q)
      );
    });
  }, [claims, search, formatFilter]);

  const handleExportReport = () => {
    const headers = [
      "Full Name",
      "Matric Number",
      "Status",
      "Total Downloads",
      "First Claimed At",
      "Last Claimed At",
    ];

    const rows = participants.map((p) => [
      p.full_name,
      p.matric_number,
      p.download_count > 0 ? "Claimed" : "Not Claimed",
      p.download_count,
      p.first_downloaded_at || "",
      p.last_downloaded_at || "",
    ]);

    const csvContent = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `BUSA-Marathon-2026-Claims-Report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Activity className="h-5 w-5 text-[#0e257e]" />
              Realtime Certificate Claim Activity
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                realtimeConnected
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              <Radio
                className={`h-3 w-3 ${realtimeConnected ? "animate-pulse text-emerald-600" : ""}`}
              />
              {realtimeConnected ? "Live Stream Active" : "Syncing"}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Tracks every certificate download automatically with runner name,
            matric number, file format, and exact timestamp.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportReport}
          className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0e257e] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#15339e]"
        >
          <Download className="h-4 w-4 text-[#e5c267]" />
          Export Claims Report (CSV)
        </button>
      </div>

      {!claimsTableReady && (
        <div className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-xs text-blue-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
          <div>
            <p className="font-semibold">
              Run <code className="rounded bg-blue-100 px-1.5 py-0.5">supabase/enable-realtime.sql</code> in Supabase SQL Editor
            </p>
            <p className="mt-0.5 text-blue-800">
              That enables per-download PDF/PNG audit logs and Supabase Realtime
              WebSocket streaming. Until then, latest claim timestamps from the
              participants table are shown below.
            </p>
          </div>
        </div>
      )}

      {/* Search & Format Filter */}
      {claimsTableReady && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter claim log by name or matric number..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-[#0e257e] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              {(["all", "pdf", "png"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormatFilter(fmt)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 uppercase transition ${
                    formatFilter === fmt
                      ? "bg-white text-[#0e257e] shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {fmt === "all" ? `All (${claims.length})` : fmt}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3.5">Participant</th>
                  <th className="px-5 py-3.5">Matric Number</th>
                  <th className="px-5 py-3.5">Format</th>
                  <th className="px-5 py-3.5">Time Claimed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredClaims.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-5 py-12 text-center text-sm text-slate-500"
                    >
                      No certificates have been claimed yet. Claims will appear
                      here live the instant runners download them.
                    </td>
                  </tr>
                ) : (
                  filteredClaims.map((claim) => (
                    <tr key={claim.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {claim.full_name}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs">
                        <span className="rounded-md bg-blue-50 px-2.5 py-1 font-semibold text-[#0e257e]">
                          {claim.matric_number}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        {claim.format === "pdf" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                            <FileDown className="h-3 w-3" />
                            PDF
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                            <ImageDown className="h-3 w-3" />
                            PNG
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-700">
                        <div className="flex items-center gap-1.5 font-medium text-slate-900">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {formatClaimTimestamp(claim.claimed_at)}
                        </div>
                        <p className="mt-0.5 pl-5 text-[11px] text-slate-500">
                          {formatRelativeTime(claim.claimed_at)}
                        </p>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Fallback Table if certificate_claims table hasn't been created yet */}
      {!claimsTableReady && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3.5">Participant</th>
                  <th className="px-5 py-3.5">Matric Number</th>
                  <th className="px-5 py-3.5">Downloads</th>
                  <th className="px-5 py-3.5">Last Claimed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fallbackClaimedParticipants.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-5 py-12 text-center text-sm text-slate-500"
                    >
                      No certificates have been claimed yet.
                    </td>
                  </tr>
                ) : (
                  fallbackClaimedParticipants.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {p.full_name}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#0e257e]">
                        {p.matric_number}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-semibold text-emerald-700">
                        {p.download_count}x
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-700">
                        {formatClaimTimestamp(p.last_downloaded_at)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
