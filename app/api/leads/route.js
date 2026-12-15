import { NextResponse, after } from "next/server";
import { db } from "@/lib/supabase";
import { isAuthed } from "@/lib/auth";
import { scoreLead } from "@/lib/ai";
import { notifyTelegram } from "@/lib/telegram";
import { INDUSTRIES, REVENUES } from "@/lib/constants";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const clean = (v, max) => String(v ?? "").trim().slice(0, max);

// Public: the form posts a new lead here.
export async function POST(req) {
  let input;
  try {
    input = await req.json();
  } catch {
    return NextResponse.json({ error: "Nederīgs pieprasījums" }, { status: 400 });
  }

  // Honeypot: bots fill hidden fields, people don't.
  if (input.website) return NextResponse.json({ ok: true });

  const lead = {
    name: clean(input.name, 100),
    phone: clean(input.phone, 30),
    email: clean(input.email, 150).toLowerCase(),
    company: clean(input.company, 150),
    industry: clean(input.industry, 60),
    revenue: clean(input.revenue, 40),
    goal: clean(input.goal, 1000),
  };

  const errors = {};
  if (lead.name.length < 2) errors.name = "Ievadi vārdu";
  if (!/^\+?[\d\s()-]{7,20}$/.test(lead.phone)) errors.phone = "Ievadi derīgu tālruni";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(lead.email)) errors.email = "Ievadi derīgu e-pastu";
  if (!INDUSTRIES.includes(lead.industry)) errors.industry = "Izvēlies nozari";
  if (!REVENUES.includes(lead.revenue)) errors.revenue = "Izvēlies apgrozījumu";
  if (lead.goal.length < 3) errors.goal = "Pastāsti, ko vēlies sasniegt";
  if (Object.keys(errors).length) return NextResponse.json({ errors }, { status: 422 });

  // 1) Save first, so the lead is never lost even if AI or Telegram fails.
  const { data: saved, error } = await db().from("leads").insert(lead).select().single();
  if (error) {
    console.error("DB insert failed", error);
    return NextResponse.json({ error: "Neizdevās saglabāt. Mēģini vēlreiz." }, { status: 500 });
  }

  // 2) Score + notify after the response is sent, so the form feels instant.
  const inboxUrl = `${new URL(req.url).origin}/inbox`;
  after(async () => {
    let final = saved;
    try {
      const ai = await scoreLead(saved);
      const { data } = await db().from("leads").update(ai).eq("id", saved.id).select().single();
      final = data || { ...saved, ...ai };
    } catch (e) {
      console.error("AI scoring failed", e);
    }
    try {
      await notifyTelegram(final, inboxUrl);
    } catch (e) {
      console.error("Telegram failed", e);
    }
  });

  return NextResponse.json({ ok: true, id: saved.id });
}

const rescoring = new Set();

// Private: the inbox reads all leads, newest first.
export async function GET() {
  if (!(await isAuthed())) return NextResponse.json({ error: "Nepieciešams PIN" }, { status: 401 });
  const { data, error } = await db()
    .from("leads")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Safety net: if AI scoring failed earlier (e.g. Gemini was briefly down),
  // score those leads again in the background when the inbox is open.
  const cutoff = Date.now() - 90_000;
  const unscored = data
    .filter((l) => !l.ai_score && new Date(l.created_at).getTime() < cutoff && !rescoring.has(l.id))
    .slice(0, 3);
  if (unscored.length) {
    unscored.forEach((l) => rescoring.add(l.id));
    after(async () => {
      for (const lead of unscored) {
        try {
          const ai = await scoreLead(lead);
          await db().from("leads").update(ai).eq("id", lead.id).is("ai_score", null);
        } catch (e) {
          console.error("AI re-scoring failed", lead.id, e);
        } finally {
          setTimeout(() => rescoring.delete(lead.id), 60_000);
        }
      }
    });
  }

  return NextResponse.json({ leads: data, now: new Date().toISOString() });
}
