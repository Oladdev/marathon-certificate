"use client";

import React, { useMemo, useRef, useState } from "react";
import Papa from "papaparse";
import {
  Check,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileDown,
  ImageDown,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  downloadCertificateAsPdf,
  downloadCertificateAsPng,
} from "@/lib/certificate-renderer";
import { CertificateSettings, Participant } from "@/lib/types";
import { CertificatePreviewCanvas } from "../CertificatePreviewCanvas";

interface ParticipantsManagerProps {
  participants: Participant[];
  settings: CertificateSettings;
  onRefresh: () => Promise<void>;
}

interface ParsedCsvRow {
  full_name: string;
  email: string;
  bib_number: string;
}

function pickField(
  row: Record<string, unknown>,
  candidates: string[]
): string {
  const entries = Object.entries(row);
  for (const candidate of candidates) {
    const found = entries.find(
      ([key]) =>
        key
          .trim()
          .toLowerCase()
          .replace(/[\s_-]+/g, "") === candidate
    );
    if (found && found[1] !== undefined && found[1] !== null) {
      return String(found[1]).trim();
    }
  }
  return "";
}

export function ParticipantsManager({
  participants,
  settings,
  onRefresh,
}: ParticipantsManagerProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "downloaded" | "pending"
  >("all");

  // Add single participant state
  const [fullName, setFullName] = useState("");
  const [bibNumber, setBibNumber] = useState("");
  const [email, setEmail] = useState("");
  const [adding, setAdding] = useState(false);

  // CSV bulk upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [csvRows, setCsvRows] = useState<ParsedCsvRow[]>([]);
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editBib, setEditBib] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete & Preview modal state
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [previewParticipant, setPreviewParticipant] =
    useState<Participant | null>(null);
  const [downloadingPreview, setDownloadingPreview] = useState<
    "pdf" | "png" | null
  >(null);

  // Feedback banner
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const filteredParticipants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return participants.filter((p) => {
      if (statusFilter === "downloaded" && p.download_count <= 0) return false;
      if (statusFilter === "pending" && p.download_count > 0) return false;
      if (!q) return true;
      return (
        p.full_name.toLowerCase().includes(q) ||
        (p.email && p.email.toLowerCase().includes(q)) ||
        (p.bib_number && p.bib_number.toLowerCase().includes(q))
      );
    });
  }, [participants, search, statusFilter]);

  const handleAddSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setAdding(true);

    try {
      const response = await fetch("/api/admin/participants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          bib_number: bibNumber || null,
          email: email || null,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        setFeedback({
          type: "error",
          message: data.error || "Failed to add participant.",
        });
        return;
      }

      setFullName("");
      setBibNumber("");
      setEmail("");
      setFeedback({
        type: "success",
        message: "Participant added successfully.",
      });
      await onRefresh();
    } catch {
      setFeedback({
        type: "error",
        message: "Network error while adding participant.",
      });
    } finally {
      setAdding(false);
    }
  };

  const handleCsvFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    setCsvFileName(file.name);

    Papa.parse<Record<string, unknown>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const parsed: ParsedCsvRow[] = [];
        for (const row of results.data) {
          const name = pickField(row, [
            "fullname",
            "name",
            "participantname",
            "runnername",
            "studentname",
          ]);
          const rowEmail = pickField(row, [
            "email",
            "emailaddress",
            "mail",
            "studentemail",
          ]);
          const rowBib = pickField(row, [
            "bibnumber",
            "bib",
            "bibno",
            "racenumber",
            "number",
            "tagnumber",
          ]);

          if (name && (rowEmail || rowBib)) {
            parsed.push({
              full_name: name,
              email: rowEmail,
              bib_number: rowBib,
            });
          }
        }

        if (parsed.length === 0) {
          setCsvRows([]);
          setFeedback({
            type: "error",
            message:
              "No valid rows found in CSV. Ensure columns include 'full_name' plus 'email' and/or 'bib_number'.",
          });
          return;
        }

        setCsvRows(parsed);
      },
      error: () => {
        setFeedback({
          type: "error",
          message: "Could not parse the selected CSV file.",
        });
      },
    });
  };

  const handleConfirmCsvImport = async () => {
    if (csvRows.length === 0) return;
    setImportingCsv(true);
    setFeedback(null);

    try {
      const response = await fetch("/api/admin/participants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ participants: csvRows }),
      });
      const data = await response.json();

      if (!response.ok) {
        setFeedback({
          type: "error",
          message: data.error || "CSV import failed.",
        });
        return;
      }

      setCsvRows([]);
      setCsvFileName(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setFeedback({
        type: "success",
        message: `Import complete: ${data.inserted} added${
          data.skipped > 0 ? `, ${data.skipped} duplicate(s) skipped` : ""
        }.`,
      });
      await onRefresh();
    } catch {
      setFeedback({
        type: "error",
        message: "Network error during CSV import.",
      });
    } finally {
      setImportingCsv(false);
    }
  };

  const startEditing = (p: Participant) => {
    setEditingId(p.id);
    setEditName(p.full_name);
    setEditBib(p.bib_number ?? "");
    setEditEmail(p.email ?? "");
    setFeedback(null);
  };

  const handleSaveEdit = async (id: string) => {
    setSavingEdit(true);
    setFeedback(null);

    try {
      const response = await fetch(`/api/admin/participants/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: editName,
          bib_number: editBib || null,
          email: editEmail || null,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        setFeedback({
          type: "error",
          message: data.error || "Failed to update participant.",
        });
        return;
      }

      setEditingId(null);
      setFeedback({
        type: "success",
        message: "Participant updated.",
      });
      await onRefresh();
    } catch {
      setFeedback({
        type: "error",
        message: "Network error while updating participant.",
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    const confirmed = window.confirm(
      `Remove "${name}" from the marathon certificate list?`
    );
    if (!confirmed) return;

    setDeletingId(id);
    setFeedback(null);

    try {
      const response = await fetch(`/api/admin/participants/${id}`, {
        method: "DELETE",
      });
      const data = await response.json();

      if (!response.ok) {
        setFeedback({
          type: "error",
          message: data.error || "Failed to delete participant.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message: `Removed ${name}.`,
      });
      await onRefresh();
    } catch {
      setFeedback({
        type: "error",
        message: "Network error while deleting participant.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Feedback Toast */}
      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === "success" && (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            )}
            {feedback.message}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="cursor-pointer rounded p-1 hover:bg-black/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Top Grid: Bulk CSV Import + Add Single Runner */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Bulk CSV Import Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <FileSpreadsheet className="h-5 w-5 text-[#0e257e]" />
                Bulk CSV Upload
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Upload a CSV with{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5">
                  full_name
                </code>
                ,{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5">
                  bib_number
                </code>
                , and/or{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5">email</code>.
              </p>
            </div>
            <a
              href="/sample-participants.csv"
              download
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-[#0e257e]"
            >
              <Download className="h-3.5 w-3.5" />
              Sample CSV
            </a>
          </div>

          <div className="mt-4">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvFileSelected}
              className="hidden"
              id="csv-upload-input"
            />
            <label
              htmlFor="csv-upload-input"
              className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center transition hover:border-[#0e257e]/50 hover:bg-[#0e257e]/[0.02]"
            >
              <Upload className="h-6 w-6 text-[#0e257e]" />
              <p className="mt-2 text-sm font-semibold text-slate-800">
                {csvFileName ? csvFileName : "Click to select participants CSV"}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Export directly from Google Sheets or Excel as .csv
              </p>
            </label>
          </div>

          {csvRows.length > 0 && (
            <div className="mt-4 space-y-3 rounded-xl border border-blue-100 bg-blue-50/60 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[#0e257e]">
                <span>Ready to import {csvRows.length} participant(s)</span>
                <button
                  type="button"
                  onClick={() => {
                    setCsvRows([]);
                    setCsvFileName(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="cursor-pointer text-slate-500 hover:text-slate-800"
                >
                  Clear
                </button>
              </div>
              <div className="max-h-32 overflow-y-auto rounded-lg bg-white p-2 text-xs text-slate-700 ring-1 ring-slate-200">
                {csvRows.slice(0, 5).map((r, i) => (
                  <div
                    key={`${r.full_name}-${i}`}
                    className="flex items-center justify-between border-b border-slate-100 py-1 last:border-0"
                  >
                    <span className="font-medium text-slate-900">
                      {r.full_name}
                    </span>
                    <span className="text-slate-500">
                      {[r.bib_number, r.email].filter(Boolean).join(" • ")}
                    </span>
                  </div>
                ))}
                {csvRows.length > 5 && (
                  <p className="pt-1 text-center text-[11px] text-slate-400">
                    + {csvRows.length - 5} more rows
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handleConfirmCsvImport}
                disabled={importingCsv}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0e257e] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#15339e] disabled:opacity-60"
              >
                {importingCsv ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4 text-[#e5c267]" />
                )}
                Import {csvRows.length} Participants
              </button>
            </div>
          )}
        </div>

        {/* Add Single Runner Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Plus className="h-5 w-5 text-[#0e257e]" />
            Add Individual Participant
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Quickly register a late entry or walk-in runner on race day.
          </p>

          <form onSubmit={handleAddSingle} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Oluwatobi Adewale"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0e257e] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0e257e]/15"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Bib Number
                </label>
                <input
                  type="text"
                  value={bibNumber}
                  onChange={(e) => setBibNumber(e.target.value)}
                  placeholder="e.g., BUSA-105"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0e257e] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0e257e]/15"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="runner@babcock.edu.ng"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0e257e] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0e257e]/15"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={adding}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0e257e] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#15339e] disabled:opacity-60"
            >
              {adding ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4 text-[#e5c267]" />
              )}
              Add Participant
            </button>
          </form>
        </div>
      </div>

      {/* Participants Table Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, bib number, or email..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-[#0e257e] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            {(
              [
                { id: "all", label: "All" },
                { id: "downloaded", label: "Downloaded" },
                { id: "pending", label: "Not Yet" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 transition ${
                  statusFilter === tab.id
                    ? "bg-white text-[#0e257e] shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3.5">Full Name</th>
                <th className="px-5 py-3.5">Bib Number</th>
                <th className="px-5 py-3.5">Email</th>
                <th className="px-5 py-3.5">Downloads</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredParticipants.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-12 text-center text-sm text-slate-500"
                  >
                    No participants match your filter.
                  </td>
                </tr>
              ) : (
                filteredParticipants.map((p) => {
                  const isEditing = editingId === p.id;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-medium text-slate-900">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full rounded-lg border border-[#0e257e] px-2.5 py-1.5 text-sm focus:outline-none"
                          />
                        ) : (
                          p.full_name
                        )}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-700">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editBib}
                            onChange={(e) => setEditBib(e.target.value)}
                            className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs focus:border-[#0e257e] focus:outline-none"
                          />
                        ) : p.bib_number ? (
                          <span className="rounded-md bg-blue-50 px-2 py-1 font-semibold text-[#0e257e]">
                            {p.bib_number}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        {isEditing ? (
                          <input
                            type="email"
                            value={editEmail}
                            onChange={(e) => setEditEmail(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-[#0e257e] focus:outline-none"
                          />
                        ) : (
                          p.email || <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        {p.download_count > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            {p.download_count}x
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
                            Pending
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(p.id)}
                              disabled={savingEdit}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0e257e] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#15339e]"
                            >
                              {savingEdit ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Check className="h-3.5 w-3.5" />
                              )}
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="cursor-pointer rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title="Preview Certificate"
                              onClick={() => setPreviewParticipant(p)}
                              className="cursor-pointer rounded-lg p-2 text-slate-500 transition hover:bg-blue-50 hover:text-[#0e257e]"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              title="Edit Participant"
                              onClick={() => startEditing(p)}
                              className="cursor-pointer rounded-lg p-2 text-slate-500 transition hover:bg-amber-50 hover:text-amber-700"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              title="Delete Participant"
                              disabled={deletingId === p.id}
                              onClick={() => handleDelete(p.id, p.full_name)}
                              className="cursor-pointer rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                            >
                              {deletingId === p.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Certificate Preview Modal */}
      {previewParticipant && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-sm"
          onClick={() => setPreviewParticipant(null)}
        >
          <div
            className="w-full max-w-3xl space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Certificate Preview — {previewParticipant.full_name}
                </h3>
                <p className="text-xs text-slate-500">
                  {[previewParticipant.bib_number, previewParticipant.email]
                    .filter(Boolean)
                    .join(" • ")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewParticipant(null)}
                className="cursor-pointer rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <CertificatePreviewCanvas
              participantName={previewParticipant.full_name}
              settings={settings}
            />

            <div className="flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                disabled={downloadingPreview !== null}
                onClick={async () => {
                  setDownloadingPreview("png");
                  try {
                    await downloadCertificateAsPng(
                      previewParticipant.full_name,
                      settings
                    );
                  } finally {
                    setDownloadingPreview(null);
                  }
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {downloadingPreview === "png" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ImageDown className="h-3.5 w-3.5" />
                )}
                Download PNG
              </button>
              <button
                type="button"
                disabled={downloadingPreview !== null}
                onClick={async () => {
                  setDownloadingPreview("pdf");
                  try {
                    await downloadCertificateAsPdf(
                      previewParticipant.full_name,
                      settings
                    );
                  } finally {
                    setDownloadingPreview(null);
                  }
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0e257e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15339e]"
              >
                {downloadingPreview === "pdf" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileDown className="h-3.5 w-3.5 text-[#e5c267]" />
                )}
                Download PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
