"use client";

import { useState } from "react";
import { ArrowRight, CalendarCheck, Check, Lock, MessageSquareText, PhoneCall } from "lucide-react";
import { INDUSTRIES, REVENUES, REVENUE_SHORT } from "@/lib/constants";

const EMPTY = { name: "", phone: "", email: "", company: "", industry: "", revenue: "", goal: "", website: "" };

const BENEFITS = [
  { icon: PhoneCall, title: "Zvans 15 minūšu laikā", text: "Darba dienās 9:00–18:00 sazināmies vēl tajā pašā stundā." },
  { icon: MessageSquareText, title: "30 minūšu saruna ar ekspertu", text: "Izrunājam tavu mērķi, budžetu un to, kas šobrīd nestrādā." },
  { icon: CalendarCheck, title: "Konkrēts plāns", text: "Pēc sarunas saņem 3 nākamos soļus, ko vari sākt jau šonedēļ." },
];

function Field({ id, label, hint, error, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-slate-900">
        {label} {hint && <span className="font-normal text-slate-400">{hint}</span>}
      </label>
      {children}
      {error && <p className="mt-1.5 text-sm font-medium text-rose-600">{error}</p>}
    </div>
  );
}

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
        const first = Object.keys(data.errors || {})[0];
        if (first) document.getElementById(first)?.focus();
        return;
      }
      if (!res.ok) throw new Error(data.error);
      setState("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setState("error");
    }
  }

  return (
    <main className="min-h-screen bg-paper">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-8 sm:px-6 sm:py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)] lg:gap-16 lg:py-20">
        {/* Pitch */}
        <section className="lg:pt-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Konsultanti šobrīd tiešsaistē
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight text-slate-950 md:text-5xl">
            Bezmaksas izaugsmes konsultācija
          </h1>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-slate-600 sm:text-lg">
            Pastāsti, ko gribi sasniegt. Piezvanīsim 15 minūšu laikā un pateiksim, kā to izdarīt ātrāk un lētāk.
          </p>
          <ul className="mt-8 hidden space-y-5 lg:block">
            {BENEFITS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <Icon className="mt-0.5 h-6 w-6 shrink-0 text-brand-600" strokeWidth={1.5} />
                <div>
                  <p className="font-semibold text-slate-950">{title}</p>
                  <p className="text-sm text-slate-500">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Form card */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-8">
          {state === "done" ? (
            <div className="fade-in py-6 text-center" role="status" aria-live="polite">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                <Check className="h-7 w-7" strokeWidth={2} />
              </span>
              <h2 className="mt-5 text-2xl font-bold tracking-tight text-slate-950">
                Paldies, {form.name.split(" ")[0]}!
              </h2>
              <p className="mx-auto mt-2 max-w-xs text-slate-600">
                Pieteikums saņemts. Piezvanīsim uz <span className="font-semibold text-slate-900">{form.phone}</span> 15 minūšu laikā.
              </p>
              <button
                className="mt-8 rounded-lg border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900 transition-all hover:-translate-y-0.5 hover:border-slate-300"
                onClick={() => { setForm(EMPTY); setState("idle"); }}
              >
                Aizpildīt vēlreiz
              </button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-slate-950">Pieteikums</h2>
                <p className="text-sm text-slate-500">Aizņem mazāk par minūti.</p>
              </div>

              {/* honeypot */}
              <input type="text" name="website" value={form.website} onChange={set("website")}
                tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

              <Field id="name" label="Vārds, uzvārds" error={errors.name}>
                <input id="name" className="field" autoComplete="name" placeholder="Jānis Bērziņš"
                  value={form.name} onChange={set("name")} aria-invalid={!!errors.name} />
              </Field>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <Field id="phone" label="Telefons" error={errors.phone}>
                  <input id="phone" type="tel" inputMode="tel" className="field" autoComplete="tel" placeholder="+371 20 000 000"
                    value={form.phone} onChange={set("phone")} aria-invalid={!!errors.phone} />
                </Field>
                <Field id="email" label="E-pasts" error={errors.email}>
                  <input id="email" type="email" inputMode="email" className="field" autoComplete="email" placeholder="janis@uznemums.lv"
                    value={form.email} onChange={set("email")} aria-invalid={!!errors.email} />
                </Field>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <Field id="company" label="Uzņēmums" hint="(ja ir)">
                  <input id="company" className="field" autoComplete="organization" placeholder="SIA Piemērs"
                    value={form.company} onChange={set("company")} />
                </Field>
                <Field id="industry" label="Nozare" error={errors.industry}>
                  <select id="industry" className="field" value={form.industry} onChange={set("industry")} aria-invalid={!!errors.industry}>
                    <option value="" disabled>Izvēlies</option>
                    {INDUSTRIES.map((i) => <option key={i}>{i}</option>)}
                  </select>
                </Field>
              </div>

              <fieldset>
                <legend className="mb-1.5 text-sm font-semibold text-slate-900">Mēneša apgrozījums</legend>
                <div id="revenue" tabIndex={-1} className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {REVENUES.map((r) => (
                    <label key={r} className="relative cursor-pointer" title={r}>
                      <input type="radio" name="revenue" value={r} checked={form.revenue === r}
                        onChange={set("revenue")} className="peer sr-only" />
                      <span className="flex h-full items-center justify-center rounded-lg border border-slate-200/80 px-2 py-3 text-center text-sm font-medium text-slate-700 transition-all hover:-translate-y-0.5 hover:border-slate-300 peer-checked:border-brand-600 peer-checked:bg-brand-50 peer-checked:text-brand-700 peer-checked:ring-1 peer-checked:ring-brand-600 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-600">
                        {REVENUE_SHORT[r] || r}
                      </span>
                    </label>
                  ))}
                </div>
                {errors.revenue && <p className="mt-1.5 text-sm font-medium text-rose-600">{errors.revenue}</p>}
              </fieldset>

              <Field id="goal" label="Ko vēlies sasniegt?" error={errors.goal}>
                <textarea id="goal" rows={4} className="field resize-y" maxLength={1000}
                  placeholder="Piem.: divkāršot pieteikumus no mājaslapas līdz vasarai"
                  value={form.goal} onChange={set("goal")} aria-invalid={!!errors.goal} />
              </Field>

              {state === "error" && (
                <p className="rounded-lg bg-rose-50 px-3 py-2.5 text-sm font-medium text-rose-700">
                  Neizdevās nosūtīt. Pārbaudi internetu un mēģini vēlreiz.
                </p>
              )}

              <button type="submit" disabled={state === "sending"}
                className="group inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-3.5 font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-brand-700 disabled:opacity-60 disabled:hover:translate-y-0">
                {state === "sending" ? "Sūta…" : <>Nosūtīt pieteikumu <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></>}
              </button>
              <p className="flex items-center justify-center gap-1.5 text-xs text-slate-400">
                <Lock className="h-3.5 w-3.5" /> Dati tiek izmantoti tikai, lai sazinātos ar tevi
              </p>
            </form>
          )}
        </section>

        {/* Benefits on mobile go under the form */}
        <ul className="space-y-4 lg:hidden">
          {BENEFITS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-3">
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" strokeWidth={1.5} />
              <div>
                <p className="font-semibold text-slate-950">{title}</p>
                <p className="text-sm text-slate-500">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
