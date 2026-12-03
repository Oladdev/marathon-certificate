"use client";

import React, { useRef, useState } from "react";
import {
  AlignCenter,
  CheckCircle2,
  Eye,
  FileDown,
  ImageDown,
  ImagePlus,
  Loader2,
  Move,
  RotateCcw,
  Save,
} from "lucide-react";
import {
  downloadCertificateAsPdf,
  downloadCertificateAsPng,
} from "@/lib/certificate-renderer";
import {
  CERTIFICATE_FONTS,
  CertificateSettings,
  DEFAULT_CERTIFICATE_SETTINGS,
  PRESET_COLORS,
  TextTransformOption,
} from "@/lib/types";
import { CertificatePreviewCanvas } from "../CertificatePreviewCanvas";

interface TemplateEditorProps {
  initialSettings: CertificateSettings;
  onSettingsSaved: (updated: CertificateSettings) => void;
}

const SAMPLE_NAMES = [
  "John Doe",
  "Jane Doe",
  "John and Jane Doe",
];

export function TemplateEditor({
  initialSettings,
  onSettingsSaved,
}: TemplateEditorProps) {
  const [draft, setDraft] = useState<CertificateSettings>(initialSettings);
  const [previewName, setPreviewName] = useState(SAMPLE_NAMES[0]);
  const [showGuideBox, setShowGuideBox] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "png" | null>(null);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const updateField = <K extends keyof CertificateSettings>(
    key: K,
    value: CertificateSettings[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleTemplateUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setMessage(null);

    try {
      // Measure natural dimensions client-side for accurate aspect metadata
      const objectUrl = URL.createObjectURL(file);
      const dims = await new Promise<{ width: number; height: number }>(
        (resolve) => {
          const img = new Image();
          img.onload = () => {
            resolve({
              width: img.naturalWidth || 1080,
              height: img.naturalHeight || 721,
            });
            URL.revokeObjectURL(objectUrl);
          };
          img.onerror = () => {
            resolve({ width: 1080, height: 721 });
            URL.revokeObjectURL(objectUrl);
          };
          img.src = objectUrl;
        }
      );

      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/admin/upload-template", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();

      if (!response.ok) {
        setMessage({
          type: "error",
          text: data.error || "Failed to upload template image.",
        });
        return;
      }

      setDraft((prev) => ({
        ...prev,
        template_url: data.url,
        template_width: dims.width,
        template_height: dims.height,
      }));
      setMessage({
        type: "success",
        text: "Template image uploaded! Click 'Save Template Settings' to publish it to runners.",
      });
    } catch {
      setMessage({
        type: "error",
        text: "Network error while uploading template image.",
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);

    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const data = await response.json();

      if (!response.ok) {
        setMessage({
          type: "error",
          text: data.error || "Failed to save template settings.",
        });
        return;
      }

      setDraft(data.settings);
      onSettingsSaved(data.settings);
      setMessage({
        type: "success",
        text: "Template settings saved and live for all participants!",
      });
    } catch {
      setMessage({
        type: "error",
        text: "Network error while saving settings.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = () => {
    setDraft((prev) => ({
      ...DEFAULT_CERTIFICATE_SETTINGS,
      sports_contacts: prev.sports_contacts,
    }));
    setMessage({
      type: "success",
      text: "Restored 2026 BUSA Marathon default alignment. Click Save to apply.",
    });
  };

  return (
    <div className="space-y-6">
      {message && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
            message.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {message.type === "success" && (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          )}
          {message.text}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left: Live Interactive Certificate Stage */}
        <div className="space-y-4 xl:col-span-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <Move className="h-4 w-4 text-[#0e257e]" />
                  Live Interactive Certificate Canvas
                </h2>
                <p className="text-xs text-slate-500">
                  Click or drag anywhere on the certificate to position the
                  participant&apos;s Full Name.
                </p>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={showGuideBox}
                  onChange={(e) => setShowGuideBox(e.target.checked)}
                  className="rounded border-slate-300 text-[#0e257e]"
                />
                <Eye className="h-3.5 w-3.5 text-slate-500" />
                Show Alignment Guide
              </label>
            </div>

            <CertificatePreviewCanvas
              participantName={previewName || "Participant Full Name"}
              settings={draft}
              showGuideBox={showGuideBox}
              interactive
              onPositionChange={(x, y) => {
                setDraft((prev) => ({
                  ...prev,
                  name_x_percent: x,
                  name_y_percent: y,
                }));
              }}
            />

            {/* Sample Name Tester & Quick Test Download */}
            <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex-1 space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Test Preview Name (check short &amp; long names)
                </label>
                <input
                  type="text"
                  value={previewName}
                  onChange={(e) => setPreviewName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-[#0e257e] focus:bg-white focus:outline-none"
                />
                <div className="flex flex-wrap gap-1.5">
                  {SAMPLE_NAMES.map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setPreviewName(sample)}
                      className="cursor-pointer rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 transition hover:border-[#0e257e]/40 hover:text-[#0e257e]"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={async () => {
                    setExporting("png");
                    try {
                      await downloadCertificateAsPng(previewName, draft);
                    } finally {
                      setExporting(null);
                    }
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  {exporting === "png" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ImageDown className="h-3.5 w-3.5" />
                  )}
                  Test PNG
                </button>
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={async () => {
                    setExporting("pdf");
                    try {
                      await downloadCertificateAsPdf(previewName, draft);
                    } finally {
                      setExporting(null);
                    }
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#0e257e] bg-[#0e257e]/5 px-3.5 py-2 text-xs font-semibold text-[#0e257e] transition hover:bg-[#0e257e]/10"
                >
                  {exporting === "pdf" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FileDown className="h-3.5 w-3.5" />
                  )}
                  Test PDF
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Controls Panel */}
        <div className="space-y-4 xl:col-span-4">
          <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            {/* Template Upload */}
            <div className="space-y-2.5 border-b border-slate-100 pb-5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold tracking-wider text-slate-700 uppercase">
                  Certificate Template Image
                </h3>
                <button
                  type="button"
                  onClick={handleResetDefault}
                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#0e257e]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset BUSA Default
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleTemplateUpload}
                className="hidden"
                id="template-image-upload"
              />
              <label
                htmlFor="template-image-upload"
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-semibold text-[#0e257e] transition hover:border-[#0e257e] hover:bg-blue-50/40"
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Uploading template...
                  </>
                ) : (
                  <>
                    <ImagePlus className="h-4 w-4" />
                    Upload New Template (PNG / JPG)
                  </>
                )}
              </label>
            </div>

            {/* Position Controls */}
            <div className="space-y-3 border-b border-slate-100 pb-5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold tracking-wider text-slate-700 uppercase">
                  Position &amp; Auto-Fit Box
                </h3>
                <button
                  type="button"
                  onClick={() => updateField("name_x_percent", 50)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                >
                  <AlignCenter className="h-3 w-3" />
                  Center X
                </button>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-600">Horizontal (X)</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {draft.name_x_percent.toFixed(1)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={95}
                  step={0.5}
                  value={draft.name_x_percent}
                  onChange={(e) =>
                    updateField("name_x_percent", Number(e.target.value))
                  }
                  className="w-full accent-[#0e257e]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-600">Vertical (Y)</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {draft.name_y_percent.toFixed(1)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={95}
                  step={0.5}
                  value={draft.name_y_percent}
                  onChange={(e) =>
                    updateField("name_y_percent", Number(e.target.value))
                  }
                  className="w-full accent-[#0e257e]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-600">Max Name Width</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {draft.name_max_width_percent}%
                  </span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={90}
                  step={1}
                  value={draft.name_max_width_percent}
                  onChange={(e) =>
                    updateField(
                      "name_max_width_percent",
                      Number(e.target.value)
                    )
                  }
                  className="w-full accent-[#0e257e]"
                />
              </div>
            </div>

            {/* Typography Controls */}
            <div className="space-y-3 border-b border-slate-100 pb-5">
              <h3 className="text-xs font-bold tracking-wider text-slate-700 uppercase">
                Typography &amp; Color
              </h3>

              <div>
                <label className="mb-1 block text-xs text-slate-600">
                  Font Family
                </label>
                <select
                  value={draft.font_family}
                  onChange={(e) => updateField("font_family", e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-[#0e257e] focus:bg-white focus:outline-none"
                >
                  {CERTIFICATE_FONTS.map((font) => (
                    <option key={font.family} value={font.family}>
                      {font.label} ({font.category})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-600">Font Size</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {draft.font_size}px
                  </span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={96}
                  step={1}
                  value={draft.font_size}
                  onChange={(e) =>
                    updateField("font_size", Number(e.target.value))
                  }
                  className="w-full accent-[#0e257e]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs text-slate-600">
                    Weight
                  </label>
                  <select
                    value={draft.font_weight}
                    onChange={(e) => updateField("font_weight", e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 focus:border-[#0e257e] focus:outline-none"
                  >
                    <option value="400">Regular (400)</option>
                    <option value="500">Medium (500)</option>
                    <option value="600">SemiBold (600)</option>
                    <option value="700">Bold (700)</option>
                    <option value="800">ExtraBold (800)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-600">
                    Casing
                  </label>
                  <select
                    value={draft.text_transform}
                    onChange={(e) =>
                      updateField(
                        "text_transform",
                        e.target.value as TextTransformOption
                      )
                    }
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 focus:border-[#0e257e] focus:outline-none"
                  >
                    <option value="none">As Entered</option>
                    <option value="capitalize">Title Case</option>
                    <option value="uppercase">UPPERCASE</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-600">Letter Spacing</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {draft.letter_spacing}px
                  </span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={10}
                  step={0.5}
                  value={draft.letter_spacing}
                  onChange={(e) =>
                    updateField("letter_spacing", Number(e.target.value))
                  }
                  className="w-full accent-[#0e257e]"
                />
              </div>

              <div className="flex items-center gap-4 pt-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={draft.font_style === "italic"}
                    onChange={(e) =>
                      updateField(
                        "font_style",
                        e.target.checked ? "italic" : "normal"
                      )
                    }
                    className="rounded border-slate-300 text-[#0e257e]"
                  />
                  Italic
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={draft.text_shadow}
                    onChange={(e) =>
                      updateField("text_shadow", e.target.checked)
                    }
                    className="rounded border-slate-300 text-[#0e257e]"
                  />
                  Subtle Shadow
                </label>
              </div>

              {/* Color Picker + Swatches */}
              <div className="space-y-2 pt-1">
                <label className="block text-xs text-slate-600">
                  Text Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={draft.text_color}
                    onChange={(e) => updateField("text_color", e.target.value)}
                    className="h-9 w-12 cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
                  />
                  <input
                    type="text"
                    value={draft.text_color}
                    onChange={(e) => updateField("text_color", e.target.value)}
                    className="w-28 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_COLORS.map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        title={preset.label}
                        onClick={() => updateField("text_color", preset.value)}
                        style={{ backgroundColor: preset.value }}
                        className={`h-6 w-6 cursor-pointer rounded-full border shadow-sm transition hover:scale-110 ${
                          draft.text_color.toLowerCase() ===
                          preset.value.toLowerCase()
                            ? "ring-2 ring-[#0e257e] ring-offset-1"
                            : "border-slate-300"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Save Button */}
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0e257e] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-[#0e257e]/20 transition hover:bg-[#15339e] disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving Settings...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 text-[#e5c267]" />
                  Save Template Settings
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
