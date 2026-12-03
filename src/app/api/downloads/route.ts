import { NextResponse } from "next/server";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  let participantId = "";
  let format: "pdf" | "png" = "pdf";

  try {
    const body = await request.json();
    participantId =
      typeof body?.participantId === "string" ? body.participantId.trim() : "";
    if (body?.format === "png") {
      format = "png";
    }
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  if (!participantId) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json(
      { ok: false, error: "SUPABASE_SERVICE_ROLE_KEY is not configured." },
      { status: 500 }
    );
  }

  const supabase = createServiceRoleClient();
  if (!supabase) {
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  const { data: participant, error: fetchError } = await supabase
    .from("participants")
    .select("id, full_name, matric_number, download_count, first_downloaded_at")
    .eq("id", participantId)
    .maybeSingle();

  // Fallback select if first_downloaded_at column has not been migrated yet
  let current = participant as {
    id: string;
    full_name: string;
    matric_number: string;
    download_count: number;
    first_downloaded_at?: string | null;
  } | null;

  let hasFirstDownloadedCol = true;
  if (fetchError && fetchError.message.includes("first_downloaded_at")) {
    hasFirstDownloadedCol = false;
    const { data: basic } = await supabase
      .from("participants")
      .select("id, full_name, matric_number, download_count")
      .eq("id", participantId)
      .maybeSingle();
    current = basic as typeof current;
  }

  if (!current) {
    return NextResponse.json(
      { ok: false, error: "Participant not found." },
      { status: 404 }
    );
  }

  const nowIso = new Date().toISOString();
  const nextCount = (current.download_count ?? 0) + 1;

  const updatePayload: Record<string, unknown> = {
    download_count: nextCount,
    last_downloaded_at: nowIso,
  };

  if (hasFirstDownloadedCol && !current.first_downloaded_at) {
    updatePayload.first_downloaded_at = nowIso;
  }

  await supabase
    .from("participants")
    .update(updatePayload)
    .eq("id", participantId);

  // Record audit trail row for Supabase Realtime live feed (non-fatal if table not migrated yet)
  await supabase.from("certificate_claims").insert({
    participant_id: current.id,
    full_name: current.full_name,
    matric_number: current.matric_number,
    format,
    claimed_at: nowIso,
  });

  return NextResponse.json({
    ok: true,
    claimed_at: nowIso,
    download_count: nextCount,
  });
}
