import { NextResponse } from "next/server";
import { normalizeMatricNumber } from "@/lib/name-match";
import { requireAdmin } from "@/lib/supabase/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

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
    return NextResponse.json(
      { error: "Missing participant ID." },
      { status: 400 }
    );
  }

  let body: { full_name?: string; matric_number?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const full_name =
    typeof body.full_name === "string"
      ? body.full_name.replace(/\s+/g, " ").trim()
      : "";
  const matric_number =
    typeof body.matric_number === "string"
      ? normalizeMatricNumber(body.matric_number)
      : "";

  if (!full_name) {
    return NextResponse.json(
      { error: "Full name is required." },
      { status: 400 }
    );
  }
  if (!matric_number) {
    return NextResponse.json(
      { error: "Matriculation number is required." },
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
    .from("participants")
    .update({ full_name, matric_number })
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    const isUnique = error.code === "23505";
    return NextResponse.json(
      {
        error: isUnique
          ? "Another participant already uses that Matriculation Number."
          : error.message,
      },
      { status: isUnique ? 409 : 500 }
    );
  }

  return NextResponse.json({ participant: data });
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
    return NextResponse.json(
      { error: "Missing participant ID." },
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

  const { error } = await supabase.from("participants").delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { error: `Failed to delete participant: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
