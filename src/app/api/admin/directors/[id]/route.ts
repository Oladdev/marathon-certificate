import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { SportsDirector } from "@/lib/types";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing director ID." }, { status: 400 });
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
    .update({ name, role, campus, phone, email, display_order })
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: `Failed to update official: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ director: data as SportsDirector });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing director ID." }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase client unavailable." },
      { status: 500 }
    );
  }

  const { error } = await supabase
    .from("sports_directors")
    .delete()
    .eq("id", id);

  if (error) {
    return NextResponse.json(
      { error: `Failed to remove official: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
