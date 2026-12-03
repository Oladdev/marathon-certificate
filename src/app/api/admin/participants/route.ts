import { NextResponse } from "next/server";
import { cleanFullName, normalizeMatricNumber } from "@/lib/name-match";
import { requireAdmin } from "@/lib/supabase/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { Participant } from "@/lib/types";

interface IncomingParticipant {
  full_name?: string;
  matric_number?: string;
}

function normalizeIncoming(input: IncomingParticipant) {
  const full_name =
    typeof input.full_name === "string" ? cleanFullName(input.full_name) : "";
  const matric_number =
    typeof input.matric_number === "string"
      ? normalizeMatricNumber(input.matric_number)
      : "";

  return { full_name, matric_number };
}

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

  const validRows: Array<{ full_name: string; matric_number: string }> = [];
  const errors: string[] = [];

  rawList.forEach((item, index) => {
    const normalized = normalizeIncoming(item);
    if (!normalized.full_name) {
      errors.push(`Row ${index + 1}: Missing full name.`);
      return;
    }
    if (!normalized.matric_number) {
      errors.push(
        `Row ${index + 1} (${normalized.full_name}): Missing matriculation number.`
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

  const seenMatrics = new Set<string>();
  const dedupedRows = validRows.filter((row) => {
    if (seenMatrics.has(row.matric_number)) return false;
    seenMatrics.add(row.matric_number);
    return true;
  });

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase client unavailable." },
      { status: 500 }
    );
  }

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
            ? "A participant with that Matriculation Number already exists."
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

  const { data: existingRows, error: fetchError } = await supabase
    .from("participants")
    .select("matric_number");

  if (fetchError) {
    return NextResponse.json(
      { error: `Failed to check existing participants: ${fetchError.message}` },
      { status: 500 }
    );
  }

  const existingMatricSet = new Set(
    (existingRows ?? []).map((r) => normalizeMatricNumber(r.matric_number || ""))
  );

  const toInsert = dedupedRows.filter(
    (row) => !existingMatricSet.has(row.matric_number)
  );

  const skipped = validRows.length - toInsert.length;

  if (toInsert.length === 0) {
    return NextResponse.json({
      inserted: 0,
      skipped,
      errors,
      message: "All valid rows already exist in the database.",
    });
  }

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
  });
}
