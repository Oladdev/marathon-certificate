"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Info,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Plus,
  Save,
  Trash2,
  UserCheck,
} from "lucide-react";
import { SportsDirector } from "@/lib/types";

interface SportsContactsManagerProps {
  directors: SportsDirector[];
  tableReady: boolean;
  onRefresh: () => Promise<void>;
}

export function SportsContactsManager({
  directors,
  tableReady,
  onRefresh,
}: SportsContactsManagerProps) {
  const [drafts, setDrafts] = useState<Record<string, SportsDirector>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Add new official form
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("Director of Sports");
  const [newCampus, setNewCampus] = useState("Main Campus (Ilishan-Remo)");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [adding, setAdding] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    const next: Record<string, SportsDirector> = {};
    for (const d of directors) {
      next[d.id] = { ...d };
    }
    setDrafts(next);
  }, [directors]);

  const updateDraftField = (
    id: string,
    field: keyof SportsDirector,
    value: string | number
  ) => {
    setDrafts((prev) => {
      const current = prev[id];
      if (!current) return prev;
      return {
        ...prev,
        [id]: { ...current, [field]: value },
      };
    });
  };

  const handleAddOfficial = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setAdding(true);

    try {
      const response = await fetch("/api/directors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          role: newRole,
          campus: newCampus,
          phone: newPhone,
          email: newEmail,
          display_order: directors.length,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Failed to add Directorate official.",
        });
        return;
      }

      setNewName("");
      setNewRole("Director of Sports");
      setNewCampus("Main Campus (Ilishan-Remo)");
      setNewPhone("");
      setNewEmail("");
      setFeedback({
        type: "success",
        text: `Added ${data.director.name} to the sports_directors table.`,
      });
      await onRefresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while adding official.",
      });
    } finally {
      setAdding(false);
    }
  };

  const handleSaveDirector = async (id: string) => {
    const item = drafts[id];
    if (!item) return;

    setSavingId(id);
    setFeedback(null);

    try {
      const response = await fetch(`/api/admin/directors/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: item.name,
          role: item.role,
          campus: item.campus,
          phone: item.phone,
          email: item.email,
          display_order: item.display_order,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Failed to update official.",
        });
        return;
      }

      setFeedback({
        type: "success",
        text: `Saved ${data.director.name} — live on the public portal!`,
      });
      await onRefresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while saving official.",
      });
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteDirector = async (id: string, name: string) => {
    if (!window.confirm(`Remove "${name}" from Directorate of Sports contacts?`)) {
      return;
    }

    setDeletingId(id);
    setFeedback(null);

    try {
      const response = await fetch(`/api/admin/directors/${id}`, {
        method: "DELETE",
      });
      const data = await response.json();

      if (!response.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Failed to delete official.",
        });
        return;
      }

      setFeedback({
        type: "success",
        text: `Removed ${name}.`,
      });
      await onRefresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while removing official.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {!tableReady && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <p className="font-bold">
              Run{" "}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">
                supabase/create-directors-table.sql
              </code>{" "}
              in Supabase SQL Editor
            </p>
            <p className="mt-0.5 text-amber-900">
              That creates the dedicated{" "}
              <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">
                sports_directors
              </code>{" "}
              table and migrates your existing directors cleanly.
            </p>
          </div>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {feedback.type === "success" && (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          )}
          {feedback.text}
        </div>
      )}

      {/* Add New Official Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <Plus className="h-5 w-5 text-[#0e257e]" />
          Add Directorate of Sports Official
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Stored in the dedicated{" "}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">
            sports_directors
          </code>{" "}
          Supabase table and displayed immediately on the certificate portal.
        </p>

        <form onSubmit={handleAddOfficial} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Full Name *
              </label>
              <input
                type="text"
                required
                disabled={!tableReady}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., John Doe"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-[#0e257e] focus:bg-white focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Title / Role
              </label>
              <input
                type="text"
                disabled={!tableReady}
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                placeholder="e.g., Director of Sports"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-[#0e257e] focus:bg-white focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Campus / Unit
              </label>
              <input
                type="text"
                disabled={!tableReady}
                value={newCampus}
                onChange={(e) => setNewCampus(e.target.value)}
                placeholder="e.g., Main Campus (Ilishan-Remo)"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-[#0e257e] focus:bg-white focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Phone / WhatsApp Number
              </label>
              <input
                type="tel"
                disabled={!tableReady}
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="e.g., +234 800 000 0000"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-[#0e257e] focus:bg-white focus:outline-none disabled:opacity-60"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Email Address (optional)
              </label>
              <input
                type="email"
                disabled={!tableReady}
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="e.g., sports@babcock.edu.ng"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-[#0e257e] focus:bg-white focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={!tableReady || adding}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0e257e] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#15339e] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {adding ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4 text-[#e5c267]" />
              )}
              Add Official
            </button>
          </div>
        </form>
      </div>

      {/* Existing Directors List */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <UserCheck className="h-5 w-5 text-[#0e257e]" />
            Directorate of Sports Directory ({directors.length})
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Edit any official&apos;s details below (or directly inside Supabase
            Table Editor → <code className="font-mono">sports_directors</code>).
          </p>
        </div>

        <div className="mt-5 space-y-4">
          {directors.map((director, idx) => {
            const draft = drafts[director.id] ?? director;
            return (
              <div
                key={director.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wider text-[#0e257e] uppercase">
                    Official #{idx + 1}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!tableReady || savingId === director.id}
                      onClick={() => handleSaveDirector(director.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0e257e] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#15339e] disabled:opacity-50"
                    >
                      {savingId === director.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5 text-[#e5c267]" />
                      )}
                      Save
                    </button>

                    <button
                      type="button"
                      disabled={!tableReady || deletingId === director.id}
                      onClick={() =>
                        handleDeleteDirector(director.id, director.name)
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      {deletingId === director.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      Remove
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Full Name
                    </label>
                    <input
                      type="text"
                      disabled={!tableReady}
                      value={draft.name}
                      onChange={(e) =>
                        updateDraftField(director.id, "name", e.target.value)
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0e257e] focus:outline-none disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Title / Role
                    </label>
                    <input
                      type="text"
                      disabled={!tableReady}
                      value={draft.role}
                      onChange={(e) =>
                        updateDraftField(director.id, "role", e.target.value)
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0e257e] focus:outline-none disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                      <MapPin className="h-3 w-3 text-slate-400" />
                      Campus / Unit
                    </label>
                    <input
                      type="text"
                      disabled={!tableReady}
                      value={draft.campus}
                      onChange={(e) =>
                        updateDraftField(director.id, "campus", e.target.value)
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0e257e] focus:outline-none disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                      <Phone className="h-3 w-3 text-slate-400" />
                      Phone / WhatsApp Number
                    </label>
                    <input
                      type="tel"
                      disabled={!tableReady}
                      value={draft.phone}
                      onChange={(e) =>
                        updateDraftField(director.id, "phone", e.target.value)
                      }
                      placeholder="e.g., +234 800 000 0000"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0e257e] focus:outline-none disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                      <Mail className="h-3 w-3 text-slate-400" />
                      Email Address
                    </label>
                    <input
                      type="email"
                      disabled={!tableReady}
                      value={draft.email}
                      onChange={(e) =>
                        updateDraftField(director.id, "email", e.target.value)
                      }
                      placeholder="e.g., sports@babcock.edu.ng"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0e257e] focus:outline-none disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Display Order
                    </label>
                    <input
                      type="number"
                      disabled={!tableReady}
                      value={draft.display_order}
                      onChange={(e) =>
                        updateDraftField(
                          director.id,
                          "display_order",
                          Number(e.target.value)
                        )
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0e257e] focus:outline-none disabled:opacity-60"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
