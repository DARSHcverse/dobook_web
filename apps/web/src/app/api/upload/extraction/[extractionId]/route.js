import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { requireSession } from "@/app/api/_utils/auth";

export async function GET(request, context) {
  const auth = await requireSession(request);
  if (auth.error) return auth.error;

  const params = await context.params;
  const extractionId = params?.extractionId;
  if (!extractionId) return NextResponse.json({ detail: "Extraction ID required" }, { status: 400 });

  const sb = supabaseAdmin();
  const { data: extraction, error } = await sb
    .from("extractions")
    .select("id,processing_status,extracted_data,created_at")
    .eq("id", extractionId)
    .maybeSingle();

  if (error || !extraction) return NextResponse.json({ detail: "Extraction not found" }, { status: 404 });

  return NextResponse.json(extraction);
}

