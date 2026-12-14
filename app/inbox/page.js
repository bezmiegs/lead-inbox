"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SCORES, SCORE_EMOJI, STATUSES } from "@/lib/constants";

const POLL_MS = 5000;

function minutesSince(iso, now) {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
}

function ago(min) {
  if (min < 1) return "tikko";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ${min % 60} min`;
  return `${Math.floor(h / 24)} d`;
}

const telHref = (p) => `tel:${p.replace(/[^\d+]/g, "")}`;

function PinScreen({ onOk }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    });
    setBusy(false);
    if (res.ok) onOk();
    else { setError("Nepareizs PIN"); setPin(""); }
  }

  return (
    <main className="mx-auto max-w-xs px-5 py-24">
      <h1 className="text-2xl font-bold">Lead Inbox</h1>
      <form onSubmit={submit} className="mt-6 space-y-3">
        <label htmlFor="pin" className="block text-sm font-semibold">PIN kods</label>
        <input id="pin" type="password" inputMode="numeric" autoComplete="current-password" autoFocus
          className="field text-center tracking-[0.4em]" value={pin} onChange={(e) => setPin(e.target.value)} />
        {error && <p className="text-sm font-medium">{error}</p>}
        <button className="btn w-full" disabled={busy || !pin}>{busy ? "Pārbauda…" : "Ieiet"}</button>
      </form>
    </main>
  );
}

function LeadCard({ lead, now, isNew, onStatus }) {
  const [copied, setCopied] = useState(false);
  const min = minutesSince(lead.created_at, now);
  const waiting = lead.status === "Jauns";
  const overdue = waiting && min >= 5;

  return (
    <article className={`rounded-xl border p-4 sm:p-5 ${isNew ? "border-neutral-900 border-2" : "border-neutral-200"}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide">
            {lead.ai_score ? `${SCORE_EMOJI[lead.ai_score]} ${lead.ai_score}` : "⏳ Vērtē…"}
          </p>
          <h2 className="mt-1 text-lg font-bold leading-tight">{lead.name}</h2>
          <p className="text-sm text-neutral-600">
            {[lead.company, lead.industry, `${lead.revenue}/mēn.`].filter(Boolean).join(" · ")}
          </p>
        </div>
        <p className={`text-sm whitespace-nowrap ${overdue ? "font-bold underline" : "text-neutral-500"}`}
          title={new Date(lead.created_at).toLocaleString("lv-LV")}>
          {waiting ? "⏱ " : ""}{ago(min)}{waiting && min >= 1 ? " gaida" : ""}
        </p>
      </div>

      <p className="mt-3 text-sm"><span className="font-semibold">Mērķis:</span> {lead.goal}</p>

      {lead.ai_reason && (
        <p className="mt-2 text-sm text-neutral-700"><span className="font-semibold">AI:</span> {lead.ai_reason}</p>
      )}

      {lead.ai_opener && (
        <div className="mt-3 rounded-lg bg-neutral-100 p-3 text-sm">
          <p className="font-semibold">Sāc sarunu ar:</p>
          <p className="mt-1 italic">“{lead.ai_opener}”</p>
          <button className="mt-2 text-xs underline" onClick={() => {
            navigator.clipboard?.writeText(lead.ai_opener);
            setCopied(true); setTimeout(() => setCopied(false), 1500);
          }}>{copied ? "Nokopēts ✓" : "Kopēt"}</button>
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <a href={telHref(lead.phone)} className="btn">📞 Zvanīt</a>
        <a href={`mailto:${lead.email}`} className="btn btn-ghost">✉️ E-pasts</a>
        <select aria-label="Statuss" className="field col-span-2 sm:w-auto sm:flex-1"
          value={lead.status} onChange={(e) => onStatus(lead.id, e.target.value)}>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <p className="mt-2 text-xs text-neutral-500">{lead.phone} · {lead.email}</p>
    </article>
  );
}

export default function Inbox() {
  const [auth, setAuth] = useState("checking"); // checking | no | yes
  const [leads, setLeads] = useState([]);
  const [now, setNow] = useState(() => Date.now());
  const [status, setStatus] = useState("Visi");
  const [score, setScore] = useState("Visi");
  const [q, setQ] = useState("");
  const [freshIds, setFreshIds] = useState(new Set());
  const known = useRef(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/leads", { cache: "no-store" });
    if (res.status === 401) { setAuth("no"); return; }
    if (!res.ok) { setError("Neizdevās ielādēt līdus"); return; }
    const { leads } = await res.json();
    setError("");
    setAuth("yes");
    // Highlight leads that arrived since the page was opened.
    if (known.current) {
      const fresh = leads.filter((l) => !known.current.has(l.id)).map((l) => l.id);
      if (fresh.length) setFreshIds((prev) => new Set([...prev, ...fresh]));
    }
    known.current = new Set(leads.map((l) => l.id));
    setLeads(leads);
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (auth !== "yes") return;
    const poll = setInterval(load, POLL_MS);
    const tick = setInterval(() => setNow(Date.now()), 15000);
    return () => { clearInterval(poll); clearInterval(tick); };
  }, [auth, load]);

  const newCount = leads.filter((l) => l.status === "Jauns").length;
  useEffect(() => { document.title = newCount ? `(${newCount}) Lead Inbox` : "Lead Inbox"; }, [newCount]);

  async function changeStatus(id, next) {
    const prev = leads;
    setLeads(leads.map((l) => (l.id === id ? { ...l, status: next } : l)));
    const res = await fetch(`/api/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (!res.ok) { setLeads(prev); setError("Statusu neizdevās saglabāt"); }
  }

  async function logout() {
    await fetch("/api/login", { method: "DELETE" });
    setAuth("no");
    setLeads([]);
  }

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return leads.filter((l) =>
      (status === "Visi" || l.status === status) &&
      (score === "Visi" || l.ai_score === score) &&
      (!term || [l.name, l.company, l.phone, l.email, l.goal, l.industry].join(" ").toLowerCase().includes(term))
    );
  }, [leads, status, score, q]);

  const counts = useMemo(() => {
    const c = { Visi: leads.length };
    STATUSES.forEach((s) => (c[s] = leads.filter((l) => l.status === s).length));
    return c;
  }, [leads]);

  if (auth === "checking") return <main className="p-8 text-neutral-500">Ielādē…</main>;
  if (auth === "no") return <PinScreen onOk={load} />;

  return (
    <main className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Lead Inbox</h1>
          <p className="text-sm text-neutral-500">{newCount} jauni · atjaunojas ik pēc 5 s</p>
        </div>
        <button className="btn btn-ghost text-sm" onClick={logout}>Iziet</button>
      </header>

      <div className="mt-5 space-y-3">
        <input type="search" className="field" placeholder="Meklēt: vārds, uzņēmums, telefons…"
          value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
          {["Visi", ...STATUSES].map((s) => (
            <button key={s} onClick={() => setStatus(s)}
              className={`shrink-0 rounded-full border px-3 py-2 text-sm ${status === s ? "bg-neutral-900 text-white border-neutral-900" : "border-neutral-300"}`}>
              {s} <span className="opacity-60">{counts[s]}</span>
            </button>
          ))}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
          {["Visi", ...SCORES].map((s) => (
            <button key={s} onClick={() => setScore(s)}
              className={`shrink-0 rounded-full border px-3 py-2 text-sm ${score === s ? "bg-neutral-900 text-white border-neutral-900" : "border-neutral-300"}`}>
              {s === "Visi" ? "Visi vērtējumi" : `${SCORE_EMOJI[s]} ${s}`}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="mt-4 font-medium">{error}</p>}

      <section className="mt-5 space-y-3">
        {shown.length === 0 && (
          <p className="rounded-xl border border-dashed border-neutral-300 p-8 text-center text-neutral-500">
            {leads.length ? "Nekas neatbilst filtriem" : "Vēl nav neviena līda"}
          </p>
        )}
        {shown.map((l) => (
          <LeadCard key={l.id} lead={l} now={now} isNew={freshIds.has(l.id)} onStatus={changeStatus} />
        ))}
      </section>
    </main>
  );
}
