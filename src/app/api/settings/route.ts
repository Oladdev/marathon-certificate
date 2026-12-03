import { NextResponse } from "next/server";
import {
  normalizeCertificateSettings,
  normalizeSportsContacts,
} from "@/lib/settings-utils";
import { requireAdmin } from "@/lib/supabase/auth";
import {
  createServerSupabaseClient,
  createServiceRoleClient,
} from "@/lib/supabase/server";
import {
  CertificateSettings,
  DEFAULT_CERTIFICATE_SETTINGS,
} from "@/lib/types";

function sanitizeTemplateUrl(raw: unknown): string {
  if (typeof raw !== "string") {
    return DEFAULT_CERTIFICATE_SETTINGS.template_url;
  }
  const trimmed = raw.trim();
  if (
    trimmed.startsWith("/") ||
    /^https?:\/\//i.test(trimmed)
  ) {
    return trimmed;
  }
  return DEFAULT_CERTIFICATE_SETTINGS.template_url;
}

export async function GET() {
  // Use public/session client first since certificate_settings has public SELECT RLS
  const publicClient = await createServerSupabaseClient();
  if (publicClient) {
    const { data, error } = await publicClient
      .from("certificate_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (!error && data) {
      return NextResponse.json({
        settings: normalizeCertificateSettings(data as Record<string, unknown>),
      });
    }
  }

  const serviceClient = createServiceRoleClient();
  if (serviceClient) {
    const { data, error } = await serviceClient
      .from("certificate_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (!error && data) {
      return NextResponse.json({
        settings: normalizeCertificateSettings(data as Record<string, unknown>),
      });
    }
  }

  return NextResponse.json({
    settings: DEFAULT_CERTIFICATE_SETTINGS,
  });
}

export async function PUT(request: Request) {
  const auth = await requireAdmin();
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  let body: Partial<CertificateSettings>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const sanitized: CertificateSettings = {
    id: 1,
    template_url: sanitizeTemplateUrl(body.template_url),
    template_width: clampNumber(
      body.template_width,
      200,
      10000,
      DEFAULT_CERTIFICATE_SETTINGS.template_width
    ),
    template_height: clampNumber(
      body.template_height,
      200,
      10000,
      DEFAULT_CERTIFICATE_SETTINGS.template_height
    ),
    name_x_percent: clampNumber(
      body.name_x_percent,
      0,
      100,
      DEFAULT_CERTIFICATE_SETTINGS.name_x_percent
    ),
    name_y_percent: clampNumber(
      body.name_y_percent,
      0,
      100,
      DEFAULT_CERTIFICATE_SETTINGS.name_y_percent
    ),
    name_max_width_percent: clampNumber(
      body.name_max_width_percent,
      15,
      95,
      DEFAULT_CERTIFICATE_SETTINGS.name_max_width_percent
    ),
    font_family:
      typeof body.font_family === "string" && body.font_family.trim()
        ? body.font_family.trim()
        : DEFAULT_CERTIFICATE_SETTINGS.font_family,
    font_size: clampNumber(
      body.font_size,
      14,
      140,
      DEFAULT_CERTIFICATE_SETTINGS.font_size
    ),
    font_weight:
      typeof body.font_weight === "string" &&
      ["400", "500", "600", "700", "800"].includes(body.font_weight)
        ? body.font_weight
        : DEFAULT_CERTIFICATE_SETTINGS.font_weight,
    font_style: body.font_style === "italic" ? "italic" : "normal",
    letter_spacing: clampNumber(
      body.letter_spacing,
      -2,
      20,
      DEFAULT_CERTIFICATE_SETTINGS.letter_spacing
    ),
    text_color:
      typeof body.text_color === "string" &&
      /^#[0-9a-fA-F]{6}$/.test(body.text_color)
        ? body.text_color
        : DEFAULT_CERTIFICATE_SETTINGS.text_color,
    text_transform:
      body.text_transform === "uppercase" ||
      body.text_transform === "capitalize"
        ? body.text_transform
        : "none",
    text_shadow: Boolean(body.text_shadow),
    sports_contacts: normalizeSportsContacts(body.sports_contacts),
  };

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase client unavailable." },
      { status: 500 }
    );
  }

  const { data, error } = await supabase
    .from("certificate_settings")
    .upsert(sanitized, { onConflict: "id" })
    .select("*")
    .single();

  if (error) {
    if (error.message.includes("sports_contacts")) {
      const { sports_contacts: _ignored, ...withoutContacts } = sanitized;
      const { data: fallbackData, error: fallbackError } = await supabase
        .from("certificate_settings")
        .upsert(withoutContacts, { onConflict: "id" })
        .select("*")
        .single();

      if (fallbackError) {
        return NextResponse.json(
          { error: `Failed to save settings: ${fallbackError.message}` },
          { status: 500 }
        );
      }

      return NextResponse.json({
        settings: normalizeCertificateSettings(
          fallbackData as Record<string, unknown>
        ),
        warning:
          "Template settings saved, but run supabase/enable-realtime.sql in Supabase SQL Editor to persist Sports Directorate contacts.",
      });
    }

    return NextResponse.json(
      { error: `Failed to save settings: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({
    settings: normalizeCertificateSettings(data as Record<string, unknown>),
  });
}

function clampNumber(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}
