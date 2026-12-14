"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Flame, Lock, LogOut, Mail, Phone, Search, Snowflake, Sparkles, Sun, Timer } from "lucide-react";
import { REVENUE_SHORT, SCORES, STATUSES } from "@/lib/constants";

const POLL_MS = 5000;
const OVERDUE_MIN = 5;
const HOT_WINDOW_MIN = 30; // fresh hot leads glow red, fading to nothing over this time

const SCORE_STYLE = {
  Karsts: { icon: Flame, badge: "bg-rose-50 text-rose-700 border-rose-200", bar: "bg-rose-500" },
  Silts: { icon: Sun, badge: "bg-amber-50 text-amber-700 border-amber-200", bar: "bg-amber-400" },
  Auksts: { icon: Snowflake, badge: "bg-sky-50 text-sky-700 border-sky-200", bar: "bg-sky-400" },
};

const STATUS_DOT = {
  "Jauns": "bg-lime",
  "Piezvanīts": "bg-amber-500",
  "Tikšanās norunāta": "bg-emerald-500",
  "Nav aktuāls": "bg-slate-400",
};

const minutesBetween = (a, b) => Math.max(0, Math.floor((b - a) / 60000));

function ago(min) {
  if (min < 1) return "<1 min";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ${min % 60} min`;
  return `${Math.floor(h / 24)} d`;
}

const telHref = (p) => `tel:${p.replace(/[^\d+]/g, "")}`;

/* ---------------- PIN ---------------- */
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
    <main className="glow-bg grid min-h-screen place-items-center px-4">
      <form onSubmit={submit} className="w-full max-w-xs rounded-2xl border border-slate-200/80 bg-white p-6 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-slate-100 text-slate-700">
          <Lock className="h-5 w-5" strokeWidth={1.5} />
        </span>
        <h1 className="mt-4 text-xl font-bold text-slate-950">Lead Inbox</h1>
        <p className="text-sm text-slate-500">Ievadi PIN kodu</p>
        <label htmlFor="pin" className="sr-only">PIN kods</label>
        <input id="pin" type="password" inputMode="numeric" autoComplete="current-password" autoFocus
          className="field mt-5 text-center text-lg tracking-[0.5em]" value={pin} onChange={(e) => setPin(e.target.value)} />
        {error && <p className="mt-2 text-sm font-medium text-rose-600">{error}</p>}
        <button disabled={busy || !pin}
          className="btn-glow mt-4 w-full rounded-lg bg-lime px-4 py-3.5 font-bold text-ink disabled:pointer-events-none disabled:opacity-50">
          {busy ? "Pārbauda…" : "Ieiet"}
        </button>
      </form>
    </main>
  );
}

/* ---------------- Lead card ---------------- */
function LeadCard({ lead, now, isNew, onStatus }) {
  const [copied, setCopied] = useState(false);
  const created = new Date(lead.created_at).getTime();
  const waiting = lead.status === "Jauns";
  const min = minutesBetween(created, now);
  const overdue = waiting && min >= OVERDUE_MIN;
  // Red glow: hot, nobody has called yet, and younger than 30 min. Strength fades 1 → 0.
  const ageMin = Math.max(0, (now - created) / 60000);
  const hotFresh = lead.ai_score === "Karsts" && waiting && ageMin < HOT_WINDOW_MIN;
  const glow = hotFresh ? Math.max(0.12, 1 - ageMin / HOT_WINDOW_MIN) : 0;
  const responded = lead.status_changed_at ? minutesBetween(created, new Date(lead.status_changed_at).getTime()) : null;
  const s = SCORE_STYLE[lead.ai_score];
  const ScoreIcon = s?.icon;

  return (
    <article style={hotFresh ? { "--glow": glow } : undefined}
      className={`fade-in relative overflow-hidden rounded-2xl border bg-white transition-all hover:-translate-y-0.5 ${hotFresh ? "glow-red border-rose-300" : isNew ? "border-brand-600 ring-2 ring-lime/40" : "border-slate-200/80 hover:border-slate-300"} ${lead.status === "Nav aktuāls" ? "opacity-60" : ""}`}>
      <span className={`absolute inset-y-0 left-0 w-1 ${s ? s.bar : "bg-slate-200"}`} aria-hidden="true" />
      <div className="p-4 pl-5 sm:p-5 sm:pl-6">
        {/* Top row */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {s ? (
              <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold ${s.badge}`}>
                <ScoreIcon className="h-3.5 w-3.5" strokeWidth={2} /> {lead.ai_score}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-500">
                <Sparkles className="h-3.5 w-3.5 animate-pulse" /> AI vērtē…
              </span>
            )}
            {hotFresh && <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">Zvani tagad</span>}
            {isNew && !hotFresh && <span className="rounded-full bg-lime px-2 py-0.5 text-ink text-[11px] font-bold uppercase tracking-wide">Jauns</span>}
          </div>
          {waiting ? (
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${overdue ? "bg-rose-600 text-white" : "bg-slate-100 text-slate-600"}`}
              title={new Date(lead.created_at).toLocaleString("lv-LV")}>
              <Timer className="h-3.5 w-3.5" /> {min < 1 ? "tikko" : `gaida ${ago(min)}`}
            </span>
          ) : (
            <span className="text-xs text-slate-400" title={new Date(lead.created_at).toLocaleString("lv-LV")}>
              {min < 1 ? "tikko" : `pirms ${ago(min)}`}{responded !== null && ` · reakcija ${ago(responded)}`}
            </span>
          )}
        </div>

        <h2 className="mt-3 text-lg font-bold leading-tight text-slate-950">{lead.name}</h2>
        <p className="mt-0.5 text-sm text-slate-500">
          {[lead.company, lead.industry, `${REVENUE_SHORT[lead.revenue] || lead.revenue}/mēn.`].filter(Boolean).join(" · ")}
        </p>

        <p className="mt-3 text-[15px] leading-relaxed text-slate-800">{lead.goal}</p>

        {lead.ai_reason && (
          <p className="mt-3 flex gap-2 text-sm text-slate-600">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" strokeWidth={1.5} />
            <span>{lead.ai_reason}</span>
          </p>
        )}

        {lead.ai_opener && (
          <div className="mt-3 rounded-xl border border-slate-200/80 bg-paper p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Sāc sarunu ar</p>
              <button className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-white hover:text-slate-900"
                onClick={() => {
                  navigator.clipboard?.writeText(lead.ai_opener);
                  setCopied(true); setTimeout(() => setCopied(false), 1500);
                }}>
                {copied ? <><Check className="h-3.5 w-3.5" /> Nokopēts</> : <><Copy className="h-3.5 w-3.5" /> Kopēt</>}
              </button>
            </div>
            <p className="mt-1 text-sm italic text-slate-800">“{lead.ai_opener}”</p>
          </div>
        )}

        {/* Actions */}
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:flex sm:flex-wrap sm:items-center">
          <a href={telHref(lead.phone)} style={hotFresh ? { "--glow": glow } : undefined}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-3.5 font-bold sm:py-2.5 ${hotFresh ? "glow-red bg-rose-600 text-white transition-all hover:-translate-y-0.5 hover:bg-rose-500" : "btn-glow bg-lime text-ink"}`}>
            <Phone className="h-4 w-4" /> Zvanīt <span className="hidden font-medium opacity-70 sm:inline">{lead.phone}</span>
          </a>
          <a href={`mailto:${lead.email}`} aria-label={`E-pasts ${lead.email}`}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-3.5 font-semibold text-slate-800 transition-all hover:-translate-y-0.5 hover:border-slate-300 sm:py-2.5">
            <Mail className="h-4 w-4" /> <span className="hidden sm:inline">E-pasts</span>
          </a>
          <div className="relative col-span-2 sm:ml-auto sm:min-w-[210px]">
            <span className={`pointer-events-none absolute left-3.5 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full ${STATUS_DOT[lead.status]}`} />
            <select aria-label="Statuss" className="field py-3 pl-8 font-medium sm:py-2.5"
              value={lead.status} onChange={(e) => onStatus(lead.id, e.target.value)}>
              {STATUSES.map((st) => <option key={st}>{st}</option>)}
            </select>
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-400 sm:hidden">{lead.phone} · {lead.email}</p>
      </div>
    </article>
  );
}

function Chip({ active, onClick, children }) {
  return (
    <button onClick={onClick}
      className={`shrink-0 rounded-full border px-3 py-2 text-sm font-medium transition-colors ${active ? "border-ink bg-ink text-white" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"}`}>
      {children}
    </button>
  );
}

/* ---------------- Page ---------------- */
export default function Inbox() {
  const [auth, setAuth] = useState("checking"); // checking | no | yes
  const [leads, setLeads] = useState([]);
  const [now, setNow] = useState(() => Date.now());
  const [lastSync, setLastSync] = useState(null);
  const [status, setStatus] = useState("Visi");
  const [score, setScore] = useState("Visi");
  const [q, setQ] = useState("");
  const [freshIds, setFreshIds] = useState(new Set());
  const known = useRef(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/leads", { cache: "no-store" });
      if (res.status === 401) { setAuth("no"); return; }
      if (!res.ok) throw new Error();
      const { leads } = await res.json();
      setError("");
      setAuth("yes");
      if (known.current) {
        const fresh = leads.filter((l) => !known.current.has(l.id)).map((l) => l.id);
        if (fresh.length) setFreshIds((prev) => new Set([...prev, ...fresh]));
      }
      known.current = new Set(leads.map((l) => l.id));
      setLeads(leads);
      setLastSync(Date.now());
    } catch {
      setError("Nav savienojuma. Mēģina vēlreiz…");
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (auth !== "yes") return;
    const poll = setInterval(load, POLL_MS);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearInterval(poll); clearInterval(tick); };
  }, [auth, load]);

  const waitingCount = leads.filter((l) => l.status === "Jauns").length;
  useEffect(() => { document.title = waitingCount ? `(${waitingCount}) Lead Inbox` : "Lead Inbox"; }, [waitingCount]);

  const stats = useMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const responded = leads.filter((l) => l.status_changed_at)
      .map((l) => minutesBetween(new Date(l.created_at).getTime(), new Date(l.status_changed_at).getTime()));
    return {
      waiting: waitingCount,
      hot: leads.filter((l) => l.ai_score === "Karsts" && l.status !== "Nav aktuāls").length,
      today: leads.filter((l) => new Date(l.created_at) >= today).length,
      avg: responded.length ? Math.round(responded.reduce((a, b) => a + b, 0) / responded.length) : null,
    };
  }, [leads, waitingCount]);

  async function changeStatus(id, next) {
    const prev = leads;
    setLeads(leads.map((l) => (l.id === id ? { ...l, status: next, status_changed_at: l.status_changed_at || new Date().toISOString() } : l)));
    setFreshIds((s) => { const n = new Set(s); n.delete(id); return n; });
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
    known.current = null;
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

  if (auth === "checking") return <main className="grid min-h-screen place-items-center bg-paper text-slate-400">Ielādē…</main>;
  if (auth === "no") return <PinScreen onOk={load} />;

  const syncAgo = lastSync ? Math.max(0, Math.floor((now - lastSync) / 1000)) : null;

  return (
    <main className="min-h-screen bg-paper">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0e140f]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white">Lead Inbox</h1>
            <p className="flex items-center gap-1.5 text-xs text-white/60">
              <span className={`live-dot h-1.5 w-1.5 rounded-full ${error ? "bg-rose-500" : "bg-lime"}`} />
              {error ? error : `Tiešsaistē · atjaunots pirms ${syncAgo ?? 0} s`}
            </p>
          </div>
          <button onClick={logout} aria-label="Iziet"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2.5 text-sm font-medium text-white/80 hover:border-white/30 hover:text-white">
            <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Iziet</span>
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 py-5 sm:py-8">
        {/* Stats */}
        <section className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          {[
            { label: "Gaida zvanu", value: stats.waiting, accent: stats.waiting ? "text-brand-700" : "text-slate-950" },
            { label: "Karstie", value: stats.hot, accent: stats.hot ? "text-rose-600" : "text-slate-950" },
            { label: "Šodien", value: stats.today, accent: "text-slate-950" },
            { label: "Vid. reakcija", value: stats.avg === null ? "–" : ago(stats.avg), accent: "text-slate-950" },
          ].map((t) => (
            <div key={t.label} className="rounded-xl border border-slate-200/80 bg-white p-3 sm:p-4">
              <p className={`text-2xl font-extrabold tracking-tight ${t.accent}`}>{t.value}</p>
              <p className="text-xs text-slate-500">{t.label}</p>
            </div>
          ))}
        </section>

        {/* Filters */}
        <section className="mt-5 space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input type="search" className="field pl-10" placeholder="Meklēt: vārds, uzņēmums, telefons…"
              value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {["Visi", ...STATUSES].map((s) => (
              <Chip key={s} active={status === s} onClick={() => setStatus(s)}>
                {s} <span className="opacity-60">{counts[s]}</span>
              </Chip>
            ))}
          </div>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            <Chip active={score === "Visi"} onClick={() => setScore("Visi")}>Visi vērtējumi</Chip>
            {SCORES.map((s) => {
              const Icon = SCORE_STYLE[s].icon;
              return (
                <Chip key={s} active={score === s} onClick={() => setScore(s)}>
                  <span className="inline-flex items-center gap-1"><Icon className="h-3.5 w-3.5" /> {s}</span>
                </Chip>
              );
            })}
          </div>
        </section>

        {/* List */}
        <section className="mt-5 space-y-3">
          {shown.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="font-semibold text-slate-900">{leads.length ? "Nekas neatbilst filtriem" : "Vēl nav neviena līda"}</p>
              <p className="mt-1 text-sm text-slate-500">
                {leads.length ? "Pamēģini citu filtru vai meklēšanas vārdu." : "Jaunie pieteikumi parādīsies šeit automātiski."}
              </p>
            </div>
          )}
          {shown.map((l) => (
            <LeadCard key={l.id} lead={l} now={now} isNew={freshIds.has(l.id)} onStatus={changeStatus} />
          ))}
        </section>
      </div>
    </main>
  );
}
