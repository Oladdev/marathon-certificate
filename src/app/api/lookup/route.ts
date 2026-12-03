import { NextResponse } from "next/server";
import { getDemoStore } from "@/lib/demo-store";
import { normalizeCertificateSettings } from "@/lib/settings-utils";
import {
  isServiceRoleConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { createServiceRoleClient } from "@/lib/supabase/server";
import {
  CertificateSettings,
  PublicParticipant,
} from "@/lib/types";

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

export async function POST(request: Request) {
  let rawQuery = "";
  try {
    const body = await request.json();
    rawQuery = typeof body?.query === "string" ? body.query.trim() : "";
  } catch {
    return NextResponse.json(
      { error: "Please enter your Bib Number or Email address." },
      { status: 400 }
    );
  }

  if (!rawQuery || rawQuery.length < 2) {
    return NextResponse.json(
      { error: "Please enter a valid Bib Number or Email address." },
      { status: 400 }
    );
  }

  // Local preview mode before Supabase env vars are configured
  if (!isSupabaseConfigured()) {
    const store = getDemoStore();
    const lowered = rawQuery.toLowerCase();
    const found = store.participants.find(
      (p) =>
        (p.email && p.email.trim().toLowerCase() === lowered) ||
        (p.bib_number && p.bib_number.trim().toLowerCase() === lowered)
    );

    if (!found) {
      return NextResponse.json(
        {
          error:
            "No participant matched that Bib Number or Email. Try BUSA-001 or demo@babcock.edu.ng in local preview mode.",
        },
        { status: 404 }
      );
    }

    const publicParticipant: PublicParticipant = {
      id: found.id,
      full_name: found.full_name,
      bib_number: found.bib_number,
      download_count: found.download_count,
    };

    return NextResponse.json({
      participant: publicParticipant,
      settings: store.settings,
      mode: "demo",
    });
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json(
      {
        error:
          "Server lookup is missing SUPABASE_SERVICE_ROLE_KEY in .env.local.",
      },
      { status: 500 }
    );
  }

  const supabase = createServiceRoleClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Database connection is not configured." },
      { status: 500 }
    );
  }

  const escaped = escapeLikePattern(rawQuery);
  const looksLikeEmail = rawQuery.includes("@");

  let matched: PublicParticipant | null = null;

  if (looksLikeEmail) {
    const { data, error } = await supabase
      .from("participants")
      .select("id, full_name, bib_number, download_count")
      .ilike("email", escaped)
      .limit(1)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: "Unable to verify participant right now. Please try again." },
        { status: 500 }
      );
    }
    matched = data as PublicParticipant | null;
  } else {
    // Check bib_number first, then fallback to email just in case
    const { data: bibMatch, error: bibError } = await supabase
      .from("participants")
      .select("id, full_name, bib_number, download_count")
      .ilike("bib_number", escaped)
      .limit(1)
      .maybeSingle();

    if (bibError) {
      return NextResponse.json(
        { error: "Unable to verify participant right now. Please try again." },
        { status: 500 }
      );
    }

    matched = bibMatch as PublicParticipant | null;

    if (!matched) {
      const { data: emailMatch } = await supabase
        .from("participants")
        .select("id, full_name, bib_number, download_count")
        .ilike("email", escaped)
        .limit(1)
        .maybeSingle();
      matched = emailMatch as PublicParticipant | null;
    }
  }

  if (!matched) {
    return NextResponse.json(
      {
        error:
          "We couldn't find a registration matching that Bib Number or Email. Please double-check your spelling or contact the BUSA Sports desk.",
      },
      { status: 404 }
    );
  }

  const { data: settingsRow } = await supabase
    .from("certificate_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  const settings: CertificateSettings = normalizeCertificateSettings(
    settingsRow as Record<string, unknown> | null
  );

  return NextResponse.json({
    participant: matched,
    settings,
    mode: "supabase",
  });
}
