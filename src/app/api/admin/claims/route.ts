import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { CertificateClaim } from "@/lib/types";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase client unavailable." },
      { status: 500 }
    );
  }

  const { data, error } = await supabase
    .from("certificate_claims")
    .select("*")
    .order("claimed_at", { ascending: false })
    .limit(200);

  if (error) {
    // Table may not be migrated yet — return empty array gracefully with flag
    return NextResponse.json({
      claims: [],
      claimsTableReady: false,
      migrationHint:
        "Run supabase/enable-realtime.sql in Supabase SQL Editor to enable full claim audit history & Realtime.",
    });
  }

  return NextResponse.json({
    claims: (data ?? []) as CertificateClaim[],
    claimsTableReady: true,
  });
}
