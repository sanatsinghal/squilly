// Squilly — RocketRide local check/demo.
// Runs squilly.pipe (chat -> llm_openai_api[Butterbase gateway] -> answers) to
// produce a structured draft for a ticket. Demonstrates all three tools wired:
//   RocketRide (orchestration) + Butterbase (data + model gateway) + XTrace (memory).
//
// Prereqs: RocketRide engine running in Cursor, and .env has ROCKETRIDE_URI + ROCKETRIDE_APIKEY.
// Usage: node scripts/rocketride-draft.mjs [ticketId]
import fs from "node:fs";
import path from "node:path";
import { RocketRideClient, Question } from "rocketride";

const ROOT = path.join(import.meta.dirname, "..");
function envVal(file, k) {
  try {
    const e = fs.readFileSync(path.join(ROOT, file), "utf8");
    const m = e.match(new RegExp(`^${k}=(.+)$`, "m"));
    return m ? m[1].split("#")[0].trim() : undefined;
  } catch { return undefined; }
}
const BB_API = envVal(".env.local", "BUTTERBASE_API_URL");
const BB_KEY = envVal(".env.local", "BUTTERBASE_SERVICE_KEY");
const XT_KEY = envVal(".env.local", "XTRACE_API_KEY");
const XT_ORG = envVal(".env.local", "XTRACE_ORG_ID");

async function bbGet(table, qs) {
  const r = await fetch(`${BB_API}/${table}?${qs}`, { headers: { Authorization: `Bearer ${BB_KEY}` } });
  if (!r.ok) throw new Error(`bbGet ${table} ${r.status}`);
  return r.json();
}
async function xtraceRecall(userId, query) {
  if (!XT_KEY || !XT_ORG || !userId) return null;
  try {
    const r = await fetch("https://api.production.xtrace.ai/v1/memories/search", {
      method: "POST",
      headers: { Authorization: `Bearer ${XT_KEY}`, "X-Org-Id": XT_ORG, "Content-Type": "application/json" },
      body: JSON.stringify({ query: query.slice(0, 2000), user_id: userId, mode: "retrieve", limit: 5 }),
    });
    if (!r.ok) return null;
    const j = await r.json();
    const lines = (j.data || []).filter((m) => m.text && (m.score ?? 1) >= 0.2).map((m) => `- ${m.text}`);
    return lines.length ? lines.join("\n") : null;
  } catch { return null; }
}

const RULES = `You are Squilly, a suggest-only customer support copilot. A human reviews every reply before it is sent. You DRAFT replies; you never send and never take account actions. Ground the reply in the KNOWLEDGE and CUSTOMER MEMORY provided; never invent policy/order facts. Set needs_human=true and lower confidence for money, anger, account security, or uncertainty. Never claim an action was already taken. If memory is provided, personalize and note which memory you used.`;

async function main() {
  const ticketId = process.argv[2] || "93814f8c-44b4-4683-977e-1165446b6d10"; // Maria, double charge
  const ticket = (await bbGet("tickets", `id=eq.${ticketId}&limit=1`))[0];
  if (!ticket) throw new Error("ticket not found: " + ticketId);
  const customer = ticket.customer_id ? (await bbGet("customers", `id=eq.${ticket.customer_id}&limit=1`))[0] : null;
  const kb = await bbGet("kb_articles", "order=created_at.asc");
  const memory = await xtraceRecall(ticket.customer_id, `${ticket.subject}\n${ticket.body}`);

  const knowledge = kb.map((k) => `- [${k.category}] ${k.title}: ${k.body}`).join("\n");
  const context =
    `CUSTOMER: ${customer ? `${customer.name} (${customer.email}, plan ${customer.plan})` : "unknown"}\n\n` +
    (memory ? `CUSTOMER MEMORY (past interactions):\n${memory}\n\n` : "") +
    `KNOWLEDGE BASE:\n${knowledge}`;

  const question = new Question({ expectJson: true });
  question.addInstruction("Role", RULES);
  question.addInstruction("Output", "Return ONLY a JSON object with fields: category, urgency, sentiment, draft_reply, confidence (0-1), needs_human (bool), notes.");
  question.addContext(context);
  question.addExample("Billing duplicate charge from an upset customer", {
    category: "billing", urgency: "high", sentiment: "negative",
    draft_reply: "Hi <name>, I'm sorry... our team can process the refund...",
    confidence: 0.9, needs_human: true, notes: "Duplicate charge; agent must verify and refund.",
  });
  question.addQuestion(`Draft a reply to this ticket.\nSubject: ${ticket.subject}\nChannel: ${ticket.channel}\nMessage:\n${ticket.body}`);

  console.log("Connecting to RocketRide engine (from .env ROCKETRIDE_URI/APIKEY)...");
  const client = new RocketRideClient();
  try {
    await client.connect();
    console.log("Starting squilly.pipe...");
    const { token } = await client.use({ filepath: path.join(ROOT, "squilly.pipe") });
    console.log("pipeline token:", token, "\nAsking...");
    const res = await client.chat({ token, question });
    const draft = res?.answers?.[0];
    console.log("\n=== DRAFT (via RocketRide → Butterbase gateway) ===");
    console.log(typeof draft === "string" ? draft : JSON.stringify(draft, null, 2));
  } catch (e) {
    console.error("\nERROR:", e instanceof Error ? e.message : e);
    console.error("\nChecklist: (1) RocketRide engine running in Cursor? (2) .env has ROCKETRIDE_URI + ROCKETRIDE_APIKEY? (3) squilly.pipe opens in the builder?");
    process.exitCode = 1;
  } finally {
    try { await client.disconnect(); } catch {}
  }
}
main();
