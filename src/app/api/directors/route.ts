import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { DEFAULT_SPORTS_DIRECTORS, SportsDirector } from "@/lib/types";

export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({
      directors: DEFAULT_SPORTS_DIRECTORS,
      tableReady: false,
    });
  }

  const { data, error } = await supabase
    .from("sports_directors")
    .select("*")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({
      directors: DEFAULT_SPORTS_DIRECTORS,
      tableReady: false,
      migrationHint:
        "Run supabase/create-directors-table.sql in Supabase SQL Editor to create the sports_directors table.",
    });
  }

  return NextResponse.json({
    directors: (data ?? []) as SportsDirector[],
    tableReady: true,
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  let body: Partial<SportsDirector>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const role =
    typeof body.role === "string" && body.role.trim()
      ? body.role.trim()
      : "Director of Sports";
  const campus = typeof body.campus === "string" ? body.campus.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const display_order = Number.isFinite(Number(body.display_order))
    ? Number(body.display_order)
    : 0;

  if (!name) {
    return NextResponse.json(
      { error: "Official name is required." },
      { status: 400 }
    );
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase client unavailable." },
      { status: 500 }
    );
  }

  const { data, error } = await supabase
    .from("sports_directors")
    .insert({ name, role, campus, phone, email, display_order })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: `Failed to add official: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ director: data as SportsDirector }, { status: 201 });
}
