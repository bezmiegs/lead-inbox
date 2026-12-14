# Lead Inbox

Mazs rīks, kas palīdz pārdevējam zvanīt jaunam līdam pirmajam.

- **Forma** (`/`): publiska, mobilajam pielāgota pieteikuma forma.
- **Inbox** (`/inbox`): aizsargāta ar PIN. Jaunākie līdi augšā, statusi, AI vērtējums, "Zvanīt" poga, taimeris, filtri un meklēšana. Atjaunojas ik pēc 5 sekundēm.
- **Paziņojums**: katrs jauns līds pāris sekunžu laikā atnāk Telegram ar AI vērtējumu un pogu "Atvērt inbox".
- **AI vērtējums**: Gemini novērtē katru līdu kā 🔥 Karsts / 🌤 Silts / ❄️ Auksts, uzraksta vienu teikumu, kāpēc, un vienu teikumu, ar ko sākt sarunu.

## Kā tas strādā

```
Forma → POST /api/leads → Supabase (saglabā uzreiz)
                        ↘ (pēc atbildes formai) Gemini vērtējums → Supabase → Telegram
Inbox → GET /api/leads (tikai ar PIN sīkdatni), PATCH /api/leads/:id statusam
```

Līds vispirms tiek saglabāts, tāpēc tas nepazūd, pat ja AI vai Telegram uz brīdi nestrādā. Tādā gadījumā paziņojums tik un tā aiziet ar atzīmi "Nav novērtēts".

## Rīki

Next.js 15 (App Router) · Vercel · Supabase (Postgres) · Google Gemini API · Telegram Bot API · Tailwind CSS

## Pieņemtie lēmumi

- **Telegram** paziņojumiem: iestatīšana aizņem 5 minūtes, ziņa telefonā atnāk dažās sekundēs, un tajā var ielikt pogu uz inbox.
- **Apgrozījums un nozare ir izvēlnes**, nevis brīvs teksts: telefonā ātrāk aizpildīt, un AI to novērtē precīzāk.
- **Datubāzei piekļūst tikai serveris.** Supabase tabulai ir ieslēgts Row Level Security bez publiskām politikām, tāpēc no pārlūka to nevar nolasīt.
- **PIN glabājas tikai serverī.** Pēc pareiza PIN pārlūks saņem httpOnly sīkdatni ar PIN HMAC (nevis pašu PIN). Nepareizs PIN atbildi aizkavē, lai apgrūtinātu minēšanu.
- **AI vērtējums notiek pēc atbildes formai** (`after()`), tāpēc forma atbild uzreiz, bet paziņojums atnāk pāris sekunžu laikā.
- **Inbox atjaunojas ar pieprasījumiem ik pēc 5 s**, nevis ar realtime: vienkāršāk un pietiekami ātri.

## Palaišana

1. Supabase → SQL Editor → izpildi `supabase/schema.sql`.
2. Vercel → importē šo repozitoriju → pievieno vides mainīgos no `.env.example`.
3. Deploy.

Lokāli: `cp .env.example .env.local`, aizpildi vērtības, `npm install`, `npm run dev`.
