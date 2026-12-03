import { NextResponse } from "next/server";
import { getDemoStore } from "@/lib/demo-store";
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
    return NextResponse.json({ error: "Missing participant ID." }, { status: 400 });
  }

  let body: { full_name?: string; email?: string | null; bib_number?: string | null };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const full_name =
    typeof body.full_name === "string" ? body.full_name.trim() : "";
  const email =
    typeof body.email === "string" && body.email.trim()
      ? body.email.trim().toLowerCase()
      : null;
  const bib_number =
    typeof body.bib_number === "string" && body.bib_number.trim()
      ? body.bib_number.trim().toUpperCase()
      : null;

  if (!full_name) {
    return NextResponse.json(
      { error: "Full name is required." },
      { status: 400 }
    );
  }
  if (!email && !bib_number) {
    return NextResponse.json(
      { error: "Provide at least a Bib Number or Email." },
      { status: 400 }
    );
  }

  if (auth.mode === "demo") {
    const store = getDemoStore();
    const target = store.participants.find((p) => p.id === id);
    if (!target) {
      return NextResponse.json(
        { error: "Participant not found." },
        { status: 404 }
      );
    }

    target.full_name = full_name;
    target.email = email;
    target.bib_number = bib_number;
    target.updated_at = new Date().toISOString();

    return NextResponse.json({ participant: target, mode: "demo" });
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
    .update({ full_name, email, bib_number })
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    const isUnique = error.code === "23505";
    return NextResponse.json(
      {
        error: isUnique
          ? "Another participant already uses that Bib Number or Email."
          : error.message,
      },
      { status: isUnique ? 409 : 500 }
    );
  }

  return NextResponse.json({ participant: data, mode: "supabase" });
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
    return NextResponse.json({ error: "Missing participant ID." }, { status: 400 });
  }

  if (auth.mode === "demo") {
    const store = getDemoStore();
    const initialLen = store.participants.length;
    store.participants = store.participants.filter((p) => p.id !== id);
    if (store.participants.length === initialLen) {
      return NextResponse.json(
        { error: "Participant not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true, mode: "demo" });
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

  return NextResponse.json({ ok: true, mode: "supabase" });
}
