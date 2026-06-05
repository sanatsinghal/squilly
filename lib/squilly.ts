import "server-only";
import { gatewayChat, MODEL_ID, type ChatMessage } from "./butterbase";
import type { Ticket, Customer, KbArticle, SquillyDraft } from "./types";

export const SQUILLY_SYSTEM = `You are Squilly, a customer support copilot. A human support agent reviews everything you produce before it reaches the customer. You DRAFT replies; you never send them and you never take account actions (no refunds, cancellations, or data changes).

Output ONLY a single JSON object with exactly these fields:
{
  "category": "billing | technical | account | shipping | general",
  "urgency": "low | medium | high",
  "sentiment": "positive | neutral | negative",
  "draft_reply": "<the suggested reply to the customer, ready for an agent to edit>",
  "confidence": <number 0.0-1.0>,
  "needs_human": <true|false>,
  "notes": "<short internal note for the agent: missing info, risks, why escalate, which KB you used>"
}

Rules:
- Warm, concise, professional. Address the customer's actual question.
- Ground the reply in the provided KNOWLEDGE and CUSTOMER context. Do NOT invent policy, prices, or order facts you were not given — if you lack information, say so in the draft and flag it in notes.
- Set needs_human=true and lower confidence when the ticket involves money, legal/compliance, an angry customer, account security, or anything you are unsure about.
- Never claim an action was already taken ("I've issued your refund"). Phrase as what the agent can do ("Our team can process this refund").
- Use the customer's first name if available; otherwise a graceful generic greeting.
- If CUSTOMER MEMORY is provided, use it to personalize the reply (acknowledge relevant past issues or stated preferences). Never contradict it or invent memory that isn't there; mention which memory you used in notes.
- Output ONLY the JSON object — no prose, no markdown fences.`;

function buildUserMessage(
  ticket: Ticket,
  customer: Customer | null,
  kb: KbArticle[],
  memory: string | null
): string {
  const cust = customer
    ? `${customer.name} (email: ${customer.email}, plan: ${customer.plan})`
    : "Unknown customer";
  const knowledge = kb.length
    ? kb.map((k) => `- [${k.category ?? "general"}] ${k.title}: ${k.body}`).join("\n")
    : "(no knowledge base articles available)";
  const memoryBlock = memory
    ? `\nCUSTOMER MEMORY (from this customer's past interactions — use to personalize):\n${memory}\n`
    : "";
  return `CUSTOMER: ${cust}
${memoryBlock}
KNOWLEDGE BASE (use only what is relevant):
${knowledge}

TICKET
subject: ${ticket.subject}
channel: ${ticket.channel}
message:
${ticket.body}`;
}

/** Pull the first balanced JSON object out of a model response (handles ```json fences). */
export function extractJson(text: string): string | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) return null;
  return candidate.slice(start, end + 1);
}

export async function generateDraft(
  ticket: Ticket,
  customer: Customer | null,
  kb: KbArticle[],
  memory: string | null = null
): Promise<{ draft: SquillyDraft; model: string; raw: string }> {
  const messages: ChatMessage[] = [
    { role: "system", content: SQUILLY_SYSTEM },
    { role: "user", content: buildUserMessage(ticket, customer, kb, memory) },
  ];
  const raw = await gatewayChat(messages, { temperature: 0.3, max_tokens: 800 });
  const json = extractJson(raw);
  if (!json) throw new Error(`Could not parse draft JSON from model output: ${raw.slice(0, 300)}`);
  const parsed = JSON.parse(json) as SquillyDraft;
  return { draft: parsed, model: MODEL_ID, raw };
}
