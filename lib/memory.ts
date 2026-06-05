// Server-only XTrace memory client (edge-safe: plain fetch, no SDK).
// Gracefully degrades to no-op if XTrace isn't configured or is unreachable —
// memory must never break the core draft flow.
import "server-only";

const BASE = "https://api.production.xtrace.ai";
const KEY = process.env.XTRACE_API_KEY;
const ORG = process.env.XTRACE_ORG_ID;

function enabled() {
  return Boolean(KEY && ORG);
}
function headers() {
  return {
    Authorization: `Bearer ${KEY}`,
    "X-Org-Id": ORG as string,
    "Content-Type": "application/json",
  };
}

export type MemoryMessage = { role: "user" | "assistant"; content: string };

/**
 * Recall a customer's prior facts/preferences as a prompt-ready context block.
 * Returns null when disabled, empty, or on any error.
 */
export async function recallCustomerContext(
  userId: string | null | undefined,
  query: string,
  limit = 5
): Promise<string | null> {
  if (!enabled() || !userId) return null;
  try {
    // "retrieve" returns raw vector-ranked rows. (compose's context-selection
    // over-filters on long, specific queries and can drop relevant memories.)
    const res = await fetch(`${BASE}/v1/memories/search`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({
        query: query.slice(0, 2000),
        user_id: userId,
        mode: "retrieve",
        limit,
      }),
    });
    if (!res.ok) return null;
    const j = await res.json();
    const rows: Array<{ text?: string; score?: number }> = j?.data ?? [];
    const MIN_SCORE = 0.2;
    const lines = rows
      .filter((m) => m.text && (m.score ?? 1) >= MIN_SCORE)
      .map((m) => `- ${m.text}`);
    return lines.length ? lines.join("\n") : null;
  } catch {
    return null;
  }
}

/**
 * Ingest a resolved ticket conversation into the customer's memory.
 * Fire-and-forget: returns immediately, never polls (edge 30s cap), never throws.
 */
export async function ingestResolvedTicket(
  userId: string | null | undefined,
  convId: string,
  messages: MemoryMessage[]
): Promise<void> {
  if (!enabled() || !userId) return;
  try {
    await fetch(`${BASE}/v1/memories`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ user_id: userId, conv_id: convId, messages }),
    });
  } catch {
    // non-fatal — memory is best-effort
  }
}
