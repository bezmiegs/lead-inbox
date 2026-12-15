import { SCORES } from "./constants";

const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

// What we sell. Can be changed in Vercel without touching code.
const BUSINESS =
  process.env.BUSINESS_CONTEXT ||
  "Mēs esam mārketinga aģentūra Rīgā, kas pakalpojumu uzņēmumiem iegūst klientus \"pēc atslēgas\": reklāmas Meta, Google, TikTok un LinkedIn, " +
    "reklāmu saturs, pārdošanas piltuves ar landing lapām, CRM ar līdu paziņojumiem un AI rīki. " +
    "Labs klients ir pakalpojumu uzņēmums ar stabilu apgrozījumu, kas grib vairāk klientu vai pieteikumu un ir gatavs investēt reklāmā. " +
    "Mazāk piemēroti: e-veikali ar zemu cenu precēm, uzņēmumi bez apgrozījuma, darba meklētāji.";

const SYSTEM = `Tu esi pieredzējis B2B pārdošanas vadītājs. Tu novērtē ienākošos līdus, lai pārdevējs zinātu, kam zvanīt pirmajam.

Par mums: ${BUSINESS}

Novērtē līdu kā vienu no:
- "Karsts": reāls uzņēmums ar apgrozījumu no 20 000 € mēnesī, konkrēts un izmērāms mērķis (skaitļi, termiņš, problēma, ko mēs varam atrisināt), dati izskatās īsti. Zvanīt tūlīt.
- "Silts": atbilstošs, bet kaut kā trūkst: mērķis ir vispārīgs, apgrozījums 5 000–20 000 €, vai nav skaidrs, cik steidzami. Vērts zvanīt šodien.
- "Auksts": apgrozījums līdz 5 000 € un neskaidrs mērķis, mērķis nav saistīts ar mūsu pakalpojumiem, dati izskatās viltoti vai testa (piem. "asdf", "test", 11111111), vai tas ir darba meklētājs, students vai pārdevējs, kas piedāvā savus pakalpojumus.

Signāli, kas paaugstina vērtējumu: uzņēmuma e-pasts (nevis gmail/inbox.lv), konkrēti skaitļi mērķī, steidzamība, lēmumu pieņēmēja signāli.
Signāli, kas pazemina: tukšs vai viena vārda mērķis, pretrunīgi dati, nav uzņēmuma nosaukuma.

Raksti tā, kā latvietis pārdevējs runā ar kolēģi: īsi, vienkārši, bez birokrātiskas valodas, bez "šis līds", "noteikti", "precīzi definējis".

"reason": viens īss teikums (līdz 18 vārdiem), kas nosauc 2–3 konkrētus faktus no pieteikuma, kāpēc tieši šis vērtējums.
Labi piemēri:
- "Apgrozījums virs 100k, mērķis 15 pasūtījumi sezonā un gatavs budžets 3000 €/mēn. no janvāra."
- "Mazs salons ar reālu vajadzību, bet mērķis vispārīgs un nav ne budžeta, ne termiņa."
- "Testa dati: mērķis 'test', gmail adrese un apgrozījums līdz 5k."

"opener": viens dabisks teikums, ar ko pārdevējs sāk zvanu. Sāc ar uzrunu TIEŠI tādā formā, kā dota laukā "Uzruna" (piem. Edgar, Andri, Jāni, Mārtiņ, Ilze), atsaucies uz klienta paša mērķi un beidz ar vienkāršu atvērtu jautājumu. Bez "Labdien, es zvanu no…", bez "vai esam gatavi".
Labi piemēri:
- "Andri, redzu, ka gribat 15 privātmāju pasūtījumus nākamajā sezonā – no kurienes šobrīd nāk lielākā daļa klientu?"
- "Ilze, rakstījāt par tukšajiem rītiem darba dienās – cik pierakstu šobrīd ir parastā otrdienas rītā?"`;

// Latvian vocative for addressing someone by first name:
// Edgars → Edgar, Jānis → Jāni, Andris → Andri, Mārtiņš → Mārtiņ, Ingus → Ingu; Ilze, Dace, Laura stay the same.
export function vocative(fullName) {
  const first = String(fullName || "").trim().split(/\s+/)[0] || "";
  return /[sš]$/i.test(first) && first.length > 2 ? first.slice(0, -1) : first;
}

// If the AI still started with a wrong form of the name ("Edgari,"), swap in the right one.
function fixGreeting(opener, fullName) {
  const first = String(fullName || "").trim().split(/\s+/)[0] || "";
  const voc = vocative(fullName);
  if (!first || first.length < 3) return opener;
  return opener.replace(/^([^\s,–—-]+)(\s*[,–—])/u, (m, word, sep) =>
    word.toLowerCase().startsWith(first.slice(0, 3).toLowerCase()) ? voc + sep : m
  );
}

function leadText(lead) {
  return [
    `Vārds: ${lead.name}`,
    `Uzruna: ${vocative(lead.name)}`,
    `Telefons: ${lead.phone}`,
    `E-pasts: ${lead.email}`,
    `Uzņēmums: ${lead.company || "(nav norādīts)"}`,
    `Nozare: ${lead.industry}`,
    `Mēneša apgrozījums: ${lead.revenue}`,
    `Ko vēlas sasniegt: ${lead.goal}`,
  ].join("\n");
}

async function callGemini(body) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY || "" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    }
  );
  return res;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Gemini sometimes answers 429/5xx or times out for a moment. Try again a
// few times before giving up, so one hiccup doesn't leave a lead unscored.
export async function scoreLead(lead) {
  let lastErr;
  for (const wait of [0, 2000, 5000]) {
    if (wait) await sleep(wait);
    try {
      return await scoreOnce(lead);
    } catch (e) {
      lastErr = e;
      if (e.permanent) break;
    }
  }
  throw lastErr;
}

async function scoreOnce(lead) {
  if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY nav iestatīts");

  const body = {
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: "user", parts: [{ text: leadText(lead) }] }],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          score: { type: "STRING", enum: SCORES },
          reason: { type: "STRING" },
          opener: { type: "STRING" },
        },
        required: ["score", "reason", "opener"],
      },
      // Fast answers: no long "thinking" for a 3-field classification.
      thinkingConfig: { thinkingBudget: 0 },
    },
  };

  let res = await callGemini(body);
  if (res.status === 400) {
    // Some models don't accept thinkingConfig; retry without it.
    delete body.generationConfig.thinkingConfig;
    res = await callGemini(body);
  }
  if (!res.ok) {
    const err = new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
    // 400/401/403/404 won't fix themselves on a retry.
    err.permanent = [400, 401, 403, 404].includes(res.status);
    throw err;
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || "";
  const parsed = JSON.parse(text);
  if (!SCORES.includes(parsed.score)) throw new Error(`Nederīgs vērtējums: ${parsed.score}`);
  return {
    ai_score: parsed.score,
    ai_reason: String(parsed.reason).trim().slice(0, 400),
    ai_opener: fixGreeting(String(parsed.opener).trim(), lead.name).slice(0, 400),
  };
}
