import { SCORE_EMOJI } from "./constants";

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function notifyTelegram(lead, inboxUrl) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) throw new Error("TELEGRAM_BOT_TOKEN vai TELEGRAM_CHAT_ID nav iestatīts");

  const score = lead.ai_score ? `${SCORE_EMOJI[lead.ai_score]} <b>${esc(lead.ai_score)}</b>` : "⚪ <b>Nav novērtēts</b>";
  const goal = lead.goal.length > 300 ? lead.goal.slice(0, 300) + "…" : lead.goal;

  const lines = [
    `${score} · Jauns līds`,
    ``,
    `<b>${esc(lead.name)}</b>${lead.company ? ` · ${esc(lead.company)}` : ""}`,
    `${esc(lead.industry)} · ${esc(lead.revenue)}/mēn.`,
    `📞 ${esc(lead.phone)}`,
    `✉️ ${esc(lead.email)}`,
    ``,
    `🎯 ${esc(goal)}`,
  ];
  if (lead.ai_reason) lines.push(``, `🤖 ${esc(lead.ai_reason)}`);
  if (lead.ai_opener) lines.push(`💬 <i>${esc(lead.ai_opener)}</i>`);

  const body = {
    chat_id: chatId,
    text: lines.join("\n"),
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
  };
  // Telegram only accepts public https links for buttons.
  if (inboxUrl?.startsWith("https://")) {
    body.reply_markup = { inline_keyboard: [[{ text: "Atvērt inbox", url: inboxUrl }]] };
  }

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Telegram ${res.status}: ${(await res.text()).slice(0, 300)}`);
}
