import { NextResponse } from "next/server";
import { COOKIE, pinMatches, sessionToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req) {
  const { pin } = await req.json().catch(() => ({}));
  if (!pinMatches(pin ?? "")) {
    // Slow down guessing.
    await new Promise((r) => setTimeout(r, 800));
    return NextResponse.json({ error: "Nepareizs PIN" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, sessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
