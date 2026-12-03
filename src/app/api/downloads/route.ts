import { NextResponse } from "next/server";
import { getDemoStore } from "@/lib/demo-store";
import {
  isServiceRoleConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  let participantId = "";
  try {
    const body = await request.json();
    participantId =
      typeof body?.participantId === "string" ? body.participantId.trim() : "";
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  if (!participantId) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  if (!isSupabaseConfigured()) {
    const store = getDemoStore();
    const found = store.participants.find((p) => p.id === participantId);
    if (found) {
      found.download_count += 1;
      found.last_downloaded_at = new Date().toISOString();
    }
    return NextResponse.json({ ok: true });
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ ok: false }, { status: 200 });
  }

  const supabase = createServiceRoleClient();
  if (!supabase) {
    return NextResponse.json({ ok: false }, { status: 200 });
  }

  const { data: current } = await supabase
    .from("participants")
    .select("download_count")
    .eq("id", participantId)
    .maybeSingle();

  if (current) {
    await supabase
      .from("participants")
      .update({
        download_count: (current.download_count ?? 0) + 1,
        last_downloaded_at: new Date().toISOString(),
      })
      .eq("id", participantId);
  }

  return NextResponse.json({ ok: true });
}
