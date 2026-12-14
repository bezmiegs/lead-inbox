import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { isAuthed } from "@/lib/auth";
import { STATUSES } from "@/lib/constants";

export const dynamic = "force-dynamic";

// Private: change a lead's status.
export async function PATCH(req, { params }) {
  if (!(await isAuthed())) return NextResponse.json({ error: "Nepieciešams PIN" }, { status: 401 });
  const { id } = await params;
  const { status } = await req.json().catch(() => ({}));
  if (!STATUSES.includes(status)) return NextResponse.json({ error: "Nederīgs statuss" }, { status: 422 });

  const { data, error } = await db().from("leads").update({ status }).eq("id", id).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // First reaction time: stamp only the first time a lead leaves "Jauns".
  if (status !== "Jauns" && !data.status_changed_at) {
    const stamp = new Date().toISOString();
    await db().from("leads").update({ status_changed_at: stamp }).eq("id", id).is("status_changed_at", null);
    data.status_changed_at = stamp;
  }
  return NextResponse.json({ lead: data });
}
