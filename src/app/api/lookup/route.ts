import { NextResponse } from "next/server";
import { doesNameMatch, normalizeMatricNumber } from "@/lib/name-match";
import { normalizeCertificateSettings } from "@/lib/settings-utils";
import {
  isServiceRoleConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { CertificateSettings, PublicParticipant } from "@/lib/types";

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const lookupRateMap = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = lookupRateMap.get(ip);

  if (!entry || now > entry.resetAt) {
    lookupRateMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    // Prevent unbounded growth on long-lived instances
    if (lookupRateMap.size > 5000) {
      for (const [key, val] of lookupRateMap.entries()) {
        if (now > val.resetAt) lookupRateMap.delete(key);
      }
    }
    return false;
  }

  entry.count += 1;
  return entry.count > RATE_LIMIT_MAX_REQUESTS;
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

export async function POST(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const clientIp =
    forwardedFor?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";

  if (isRateLimited(clientIp)) {
    return NextResponse.json(
      {
        error:
          "Too many verification attempts. Please wait a minute and try again.",
      },
      { status: 429 }
    );
  }

  let fullName = "";
  let matricNumber = "";

  try {
    const body = await request.json();
    fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
    matricNumber =
      typeof body?.matricNumber === "string" ? body.matricNumber.trim() : "";
  } catch {
    return NextResponse.json(
      { error: "Please enter both your Full Name and Matriculation Number." },
      { status: 400 }
    );
  }

  if (!fullName || fullName.length < 2) {
    return NextResponse.json(
      { error: "Please enter your Full Name as registered for the marathon." },
      { status: 400 }
    );
  }

  const normalizedMatric = normalizeMatricNumber(matricNumber);
  if (!normalizedMatric || normalizedMatric.length < 4) {
    return NextResponse.json(
      { error: "Please enter a valid Matriculation Number (e.g., 25/0000)." },
      { status: 400 }
    );
  }

  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json(
      {
        error:
          "Database service connection is not configured. Ensure NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, and SUPABASE_SERVICE_ROLE_KEY are set in .env.local.",
      },
      { status: 500 }
    );
  }

  const supabase = createServiceRoleClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Database connection is unavailable." },
      { status: 500 }
    );
  }

  const escapedMatric = escapeLikePattern(normalizedMatric);

  const { data, error } = await supabase
    .from("participants")
    .select("id, full_name, matric_number, download_count")
    .ilike("matric_number", escapedMatric)
    .limit(1)
    .maybeSingle();

  if (error) {
    const isBadKey = error.message === "Invalid API key";
    return NextResponse.json(
      {
        error: isBadKey
          ? "Server database key (SUPABASE_SERVICE_ROLE_KEY) is invalid. Please contact the portal administrator."
          : "Unable to verify participant right now. Please try again.",
      },
      { status: 500 }
    );
  }

  const matched = data as PublicParticipant | null;

  if (!matched || !doesNameMatch(fullName, matched.full_name)) {
    return NextResponse.json(
      {
        error:
          "We couldn't verify that Name and Matriculation Number combination. Please check your spelling and matric number, or reach out to the Directorate of Sports below.",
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
  });
}
