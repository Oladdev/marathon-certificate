import { NextResponse } from "next/server";
import { getDemoStore } from "@/lib/demo-store";
import { requireAdmin } from "@/lib/supabase/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { Participant } from "@/lib/types";

interface IncomingParticipant {
  full_name?: string;
  email?: string | null;
  bib_number?: string | null;
}

function normalizeParticipant(input: IncomingParticipant) {
  const full_name = typeof input.full_name === "string" ? input.full_name.trim() : "";
  const emailRaw = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const bibRaw = typeof input.bib_number === "string" ? input.bib_number.trim().toUpperCase() : "";

  return {
    full_name,
    email: emailRaw || null,
    bib_number: bibRaw || null,
  };
}

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  if (auth.mode === "demo") {
    const participants = getDemoStore().participants;
    return NextResponse.json({
      participants,
      mode: "demo",
    });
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
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: `Failed to fetch participants: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({
    participants: (data ?? []) as Participant[],
    mode: "supabase",
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  let body: { participants?: IncomingParticipant[] } & IncomingParticipant;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const isBulk = Array.isArray(body.participants);
  const rawList: IncomingParticipant[] = isBulk ? body.participants! : [body];

  const validRows: Array<{
    full_name: string;
    email: string | null;
    bib_number: string | null;
  }> = [];
  const errors: string[] = [];

  rawList.forEach((item, index) => {
    const normalized = normalizeParticipant(item);
    if (!normalized.full_name) {
      errors.push(`Row ${index + 1}: Missing full name.`);
      return;
    }
    if (!normalized.email && !normalized.bib_number) {
      errors.push(
        `Row ${index + 1} (${normalized.full_name}): Provide at least a Bib Number or Email.`
      );
      return;
    }
    validRows.push(normalized);
  });

  if (validRows.length === 0) {
    return NextResponse.json(
      {
        error: errors[0] || "No valid participant records provided.",
        errors,
      },
      { status: 400 }
    );
  }

  // Deduplicate within the incoming batch
  const seenEmails = new Set<string>();
  const seenBibs = new Set<string>();
  const dedupedRows = validRows.filter((row) => {
    if (row.email && seenEmails.has(row.email)) return false;
    if (row.bib_number && seenBibs.has(row.bib_number)) return false;
    if (row.email) seenEmails.add(row.email);
    if (row.bib_number) seenBibs.add(row.bib_number);
    return true;
  });

  if (auth.mode === "demo") {
    const store = getDemoStore();
    let inserted = 0;
    let skipped = 0;

    for (const row of dedupedRows) {
      const duplicate = store.participants.find(
        (existing) =>
          (row.email && existing.email?.toLowerCase() === row.email) ||
          (row.bib_number &&
            existing.bib_number?.toUpperCase() === row.bib_number)
      );
      if (duplicate) {
        skipped += 1;
        continue;
      }

      store.participants.unshift({
        id: `demo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        full_name: row.full_name,
        email: row.email,
        bib_number: row.bib_number,
        download_count: 0,
        last_downloaded_at: null,
        created_at: new Date().toISOString(),
      });
      inserted += 1;
    }

    if (!isBulk && inserted === 0 && skipped > 0) {
      return NextResponse.json(
        { error: "A participant with that Bib Number or Email already exists." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      inserted,
      skipped: skipped + (validRows.length - dedupedRows.length),
      errors,
      mode: "demo",
    });
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase client unavailable." },
      { status: 500 }
    );
  }

  // Single insert returns a clear duplicate error immediately
  if (!isBulk) {
    const { data, error } = await supabase
      .from("participants")
      .insert(dedupedRows[0])
      .select("*")
      .single();

    if (error) {
      const isUniqueViolation = error.code === "23505";
      return NextResponse.json(
        {
          error: isUniqueViolation
            ? "A participant with that Bib Number or Email already exists."
            : error.message,
        },
        { status: isUniqueViolation ? 409 : 500 }
      );
    }

    return NextResponse.json({
      participant: data,
      inserted: 1,
      skipped: 0,
      errors: [],
    });
  }

  // Bulk insert: check existing bibs/emails to avoid failing the whole batch on duplicates
  const { data: existingRows, error: fetchError } = await supabase
    .from("participants")
    .select("email, bib_number");

  if (fetchError) {
    return NextResponse.json(
      { error: `Failed to check existing participants: ${fetchError.message}` },
      { status: 500 }
    );
  }

  const existingEmailSet = new Set(
    (existingRows ?? [])
      .map((r) => r.email?.trim().toLowerCase())
      .filter(Boolean)
  );
  const existingBibSet = new Set(
    (existingRows ?? [])
      .map((r) => r.bib_number?.trim().toUpperCase())
      .filter(Boolean)
  );

  const toInsert = dedupedRows.filter((row) => {
    if (row.email && existingEmailSet.has(row.email)) return false;
    if (row.bib_number && existingBibSet.has(row.bib_number)) return false;
    return true;
  });

  const skipped = validRows.length - toInsert.length;

  if (toInsert.length === 0) {
    return NextResponse.json({
      inserted: 0,
      skipped,
      errors,
      message: "All valid rows already exist in the database.",
    });
  }

  // Insert in chunks of 250 for reliability with large marathon rosters
  let inserted = 0;
  for (let i = 0; i < toInsert.length; i += 250) {
    const chunk = toInsert.slice(i, i + 250);
    const { error: insertError } = await supabase
      .from("participants")
      .insert(chunk);

    if (insertError) {
      return NextResponse.json(
        {
          error: `Batch import failed after ${inserted} records: ${insertError.message}`,
          inserted,
          skipped,
          errors,
        },
        { status: 500 }
      );
    }
    inserted += chunk.length;
  }

  return NextResponse.json({
    inserted,
    skipped,
    errors,
    mode: "supabase",
  });
}
