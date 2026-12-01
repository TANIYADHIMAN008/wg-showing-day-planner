import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorJson } from "@/lib/api";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return errorJson(404, "not_found", "Showing not found.");
  const { error } = await db().from("showings").delete().eq("id", id);
  if (error) return errorJson(500, "internal_error", "Couldn't remove the showing. Please try again.");
  return NextResponse.json({ ok: true });
}
