"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  UserCheck,
} from "lucide-react";
import {
  CertificateSettings,
  DEFAULT_SPORTS_CONTACTS,
  SportsContact,
} from "@/lib/types";

interface SportsContactsManagerProps {
  settings: CertificateSettings;
  onSettingsSaved: (updated: CertificateSettings) => void;
}

export function SportsContactsManager({
  settings,
  onSettingsSaved,
}: SportsContactsManagerProps) {
  const [contacts, setContacts] = useState<SportsContact[]>(
    settings.sports_contacts.map((c) => ({ ...c }))
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Keep form in sync whenever fresh settings load from Supabase
  useEffect(() => {
    setContacts(settings.sports_contacts.map((c) => ({ ...c })));
  }, [settings.sports_contacts]);

  const updateContact = (
    id: string,
    field: keyof SportsContact,
    value: string
  ) => {
    setContacts((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [field]: value } : c))
    );
  };

  const handleAddContact = () => {
    setContacts((prev) => [
      ...prev,
      {
        id: `official-${Date.now()}`,
        name: "",
        role: "Directorate of Sports Official",
        campus: "Main Campus (Ilishan-Remo)",
        phone: "",
        email: "",
      },
    ]);
  };

  const handleRemoveContact = (id: string) => {
    setContacts((prev) => prev.filter((c) => c.id !== id));
  };

  const handleLoadCodeDefaults = () => {
    setContacts(DEFAULT_SPORTS_CONTACTS.map((c) => ({ ...c })));
    setFeedback({
      type: "success",
      text: "Loaded default Directorate of Sports contacts from code. Click 'Save Directorate Contacts' to push them to Supabase.",
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);

    const cleanedContacts = contacts
      .map((c) => ({
        ...c,
        name: c.name.trim(),
        role: c.role.trim(),
        campus: c.campus.trim(),
        phone: c.phone.trim(),
        email: c.email.trim(),
      }))
      .filter((c) => c.name || c.role);

    if (cleanedContacts.length === 0) {
      setFeedback({
        type: "error",
        text: "Add at least one Directorate of Sports contact before saving.",
      });
      setSaving(false);
      return;
    }

    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...settings,
          sports_contacts: cleanedContacts,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Failed to save Directorate of Sports contacts.",
        });
        return;
      }

      onSettingsSaved(data.settings);
      setContacts(data.settings.sports_contacts);
      setFeedback({
        type: data.warning ? "error" : "success",
        text:
          data.warning ||
          "Directorate of Sports contacts saved and live on the public portal!",
      });
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while saving contacts.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          {feedback.type === "success" && (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          )}
          {feedback.text}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <UserCheck className="h-5 w-5 text-[#0e257e]" />
              Directorate of Sports Support Contacts
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Edit contacts directly here and click Save — changes sync to
              Supabase and appear immediately on the public certificate page.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadCodeDefaults}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Load Code Defaults
            </button>

            <button
              type="button"
              onClick={handleAddContact}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#0e257e] bg-[#0e257e]/5 px-3.5 py-2 text-xs font-semibold text-[#0e257e] transition hover:bg-[#0e257e]/10"
            >
              <Plus className="h-4 w-4" />
              Add Sports Official
            </button>
          </div>
        </div>

        <div className="mt-5 space-y-4">
          {contacts.map((contact, idx) => (
            <div
              key={contact.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-bold tracking-wider text-[#0e257e] uppercase">
                  Official #{idx + 1}
                </span>
                {contacts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveContact(contact.id)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={contact.name}
                    onChange={(e) =>
                      updateContact(contact.id, "name", e.target.value)
                    }
                    placeholder="e.g., Ojonta Uzuoma"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0e257e] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Title / Role
                  </label>
                  <input
                    type="text"
                    value={contact.role}
                    onChange={(e) =>
                      updateContact(contact.id, "role", e.target.value)
                    }
                    placeholder="e.g., Director of Sports"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0e257e] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <MapPin className="h-3 w-3 text-slate-400" />
                    Campus / Unit
                  </label>
                  <input
                    type="text"
                    value={contact.campus}
                    onChange={(e) =>
                      updateContact(contact.id, "campus", e.target.value)
                    }
                    placeholder="e.g., Main Campus / Iperu Campus"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0e257e] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <Phone className="h-3 w-3 text-slate-400" />
                    Phone / WhatsApp Number
                  </label>
                  <input
                    type="tel"
                    value={contact.phone}
                    onChange={(e) =>
                      updateContact(contact.id, "phone", e.target.value)
                    }
                    placeholder="e.g., +234 800 000 0000"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0e257e] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <Mail className="h-3 w-3 text-slate-400" />
                    Email Address (optional)
                  </label>
                  <input
                    type="email"
                    value={contact.email}
                    onChange={(e) =>
                      updateContact(contact.id, "email", e.target.value)
                    }
                    placeholder="e.g., sports@babcock.edu.ng"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0e257e] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-100 pt-5">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0e257e] px-6 py-3 text-sm font-semibold text-white shadow-md shadow-[#0e257e]/20 transition hover:bg-[#15339e] disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving Contacts...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 text-[#e5c267]" />
                Save Directorate Contacts
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
