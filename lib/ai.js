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

"opener": viens dabisks teikums, ar ko pārdevējs sāk zvanu. Uzrunā vārdā uzrunas formā (Andri, Jāni, Ilze, Mārtiņ), atsaucies uz klienta paša mērķi un beidz ar vienkāršu atvērtu jautājumu. Bez "Labdien, es zvanu no…", bez "vai esam gatavi".
Labi piemēri:
- "Andri, redzu, ka gribat 15 privātmāju pasūtījumus nākamajā sezonā – no kurienes šobrīd nāk lielākā daļa klientu?"
- "Ilze, rakstījāt par tukšajiem rītiem darba dienās – cik pierakstu šobrīd ir parastā otrdienas rītā?"`;

function leadText(lead) {
  return [
    `Vārds: ${lead.name}`,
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

export async function scoreLead(lead) {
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
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || "";
  const parsed = JSON.parse(text);
  if (!SCORES.includes(parsed.score)) throw new Error(`Nederīgs vērtējums: ${parsed.score}`);
  return {
    ai_score: parsed.score,
    ai_reason: String(parsed.reason).trim().slice(0, 400),
    ai_opener: String(parsed.opener).trim().slice(0, 400),
  };
}
