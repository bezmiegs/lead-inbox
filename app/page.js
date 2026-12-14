"use client";

import { useState } from "react";
import { INDUSTRIES, REVENUES } from "@/lib/constants";

const EMPTY = { name: "", phone: "", email: "", company: "", industry: "", revenue: "", goal: "", website: "" };

export default function LeadForm() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [state, setState] = useState("idle"); // idle | sending | done | error

  const set = (k) => (e) => {
    setForm({ ...form, [k]: e.target.value });
    if (errors[k]) setErrors({ ...errors, [k]: undefined });
  };

  async function submit(e) {
    e.preventDefault();
    setState("sending");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 422) {
        setErrors(data.errors || {});
        setState("idle");
        return;
      }
      if (!res.ok) throw new Error(data.error);
      setState("done");
    } catch {
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <main className="mx-auto max-w-lg px-5 py-16">
        <h1 className="text-2xl font-bold">Paldies, {form.name.split(" ")[0]}!</h1>
        <p className="mt-3 text-neutral-600">
          Pieteikums saņemts. Darba laikā piezvanīsim 15 minūšu laikā uz {form.phone}.
        </p>
        <button className="btn btn-ghost mt-8" onClick={() => { setForm(EMPTY); setState("idle"); }}>
          Aizpildīt vēlreiz
        </button>
      </main>
    );
  }

  const err = (k) => errors[k] && <p className="mt-1 text-sm font-medium">{errors[k]}</p>;

  return (
    <main className="mx-auto max-w-lg px-5 py-10 sm:py-16">
      <h1 className="text-2xl sm:text-3xl font-bold">Bezmaksas konsultācija</h1>
      <p className="mt-2 text-neutral-600">Aizpildi formu — piezvanīsim 15 minūšu laikā.</p>

      <form onSubmit={submit} noValidate className="mt-8 space-y-5">
        {/* honeypot */}
        <input type="text" name="website" value={form.website} onChange={set("website")}
          tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

        <div>
          <label htmlFor="name" className="block text-sm font-semibold mb-1.5">Vārds, uzvārds</label>
          <input id="name" className="field" autoComplete="name" required
            value={form.name} onChange={set("name")} aria-invalid={!!errors.name} />
          {err("name")}
        </div>

        <div>
          <label htmlFor="phone" className="block text-sm font-semibold mb-1.5">Telefons</label>
          <input id="phone" type="tel" inputMode="tel" className="field" autoComplete="tel" placeholder="+371 20 000 000" required
            value={form.phone} onChange={set("phone")} aria-invalid={!!errors.phone} />
          {err("phone")}
        </div>

        <div>
          <label htmlFor="email" className="block text-sm font-semibold mb-1.5">E-pasts</label>
          <input id="email" type="email" inputMode="email" className="field" autoComplete="email" required
            value={form.email} onChange={set("email")} aria-invalid={!!errors.email} />
          {err("email")}
        </div>

        <div>
          <label htmlFor="company" className="block text-sm font-semibold mb-1.5">
            Uzņēmums <span className="font-normal text-neutral-500">(ja ir)</span>
          </label>
          <input id="company" className="field" autoComplete="organization"
            value={form.company} onChange={set("company")} />
        </div>

        <div>
          <label htmlFor="industry" className="block text-sm font-semibold mb-1.5">Nozare</label>
          <select id="industry" className="field" required value={form.industry} onChange={set("industry")} aria-invalid={!!errors.industry}>
            <option value="" disabled>Izvēlies nozari</option>
            {INDUSTRIES.map((i) => <option key={i}>{i}</option>)}
          </select>
          {err("industry")}
        </div>

        <div>
          <label htmlFor="revenue" className="block text-sm font-semibold mb-1.5">Mēneša apgrozījums</label>
          <select id="revenue" className="field" required value={form.revenue} onChange={set("revenue")} aria-invalid={!!errors.revenue}>
            <option value="" disabled>Izvēlies</option>
            {REVENUES.map((r) => <option key={r}>{r}</option>)}
          </select>
          {err("revenue")}
        </div>

        <div>
          <label htmlFor="goal" className="block text-sm font-semibold mb-1.5">Ko vēlies sasniegt?</label>
          <textarea id="goal" rows={4} className="field" required maxLength={1000}
            placeholder="Piem.: divkāršot pieteikumus no mājaslapas līdz vasarai"
            value={form.goal} onChange={set("goal")} aria-invalid={!!errors.goal} />
          {err("goal")}
        </div>

        {state === "error" && <p className="font-medium">Neizdevās nosūtīt. Pārbaudi internetu un mēģini vēlreiz.</p>}

        <button type="submit" className="btn w-full" disabled={state === "sending"}>
          {state === "sending" ? "Sūta…" : "Nosūtīt pieteikumu"}
        </button>
      </form>
    </main>
  );
}
