// Server-only Butterbase client: REST data API + OpenAI-compatible AI gateway.
// Uses the service key — never import this into a client component.
import "server-only";

const API = process.env.BUTTERBASE_API_URL; // https://api.butterbase.ai/v1/app_xxx
const KEY = process.env.BUTTERBASE_SERVICE_KEY;
const GATEWAY = "https://api.butterbase.ai/v1/chat/completions";

function requireEnv() {
  if (!API || !KEY) {
    throw new Error(
      "Missing BUTTERBASE_API_URL or BUTTERBASE_SERVICE_KEY in environment (.env.local)."
    );
  }
}

function headers(extra?: Record<string, string>) {
  return {
    Authorization: `Bearer ${KEY}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

export type SelectOpts = {
  filters?: Record<string, string>; // e.g. { status: "eq.open" }
  select?: string; // "id,subject,status"
  order?: string; // "created_at.desc"
  limit?: number;
  offset?: number;
};

export async function bbSelect<T = Record<string, unknown>>(
  table: string,
  opts: SelectOpts = {}
): Promise<T[]> {
  requireEnv();
  const q = new URLSearchParams();
  if (opts.select) q.set("select", opts.select);
  if (opts.order) q.set("order", opts.order);
  if (opts.limit != null) q.set("limit", String(opts.limit));
  if (opts.offset != null) q.set("offset", String(opts.offset));
  for (const [k, v] of Object.entries(opts.filters ?? {})) q.set(k, v);
  const res = await fetch(`${API}/${table}?${q.toString()}`, {
    headers: headers(),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`bbSelect ${table} ${res.status}: ${await res.text()}`);
  return (await res.json()) as T[];
}

export async function bbSelectOne<T = Record<string, unknown>>(
  table: string,
  id: string,
  select?: string
): Promise<T | null> {
  const rows = await bbSelect<T>(table, { filters: { id: `eq.${id}` }, limit: 1, select });
  return rows[0] ?? null;
}

// Butterbase's data API expects jsonb column values as a JSON-ENCODED STRING,
// not a raw nested object/array. Encode object/array values accordingly.
function encodeRow(data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    out[k] = v !== null && typeof v === "object" ? JSON.stringify(v) : v;
  }
  return out;
}

export async function bbInsert<T = Record<string, unknown>>(
  table: string,
  data: Record<string, unknown>
): Promise<T> {
  requireEnv();
  const res = await fetch(`${API}/${table}`, {
    method: "POST",
    headers: headers({ Prefer: "return=representation" }),
    body: JSON.stringify(encodeRow(data)),
  });
  if (!res.ok) throw new Error(`bbInsert ${table} ${res.status}: ${await res.text()}`);
  const j = await res.json();
  return (Array.isArray(j) ? j[0] : j) as T;
}

export async function bbUpdate<T = Record<string, unknown>>(
  table: string,
  id: string,
  data: Record<string, unknown>
): Promise<T> {
  requireEnv();
  const res = await fetch(`${API}/${table}/${id}`, {
    method: "PATCH",
    headers: headers({ Prefer: "return=representation" }),
    body: JSON.stringify(encodeRow(data)),
  });
  if (!res.ok) throw new Error(`bbUpdate ${table} ${res.status}: ${await res.text()}`);
  const j = await res.json();
  return (Array.isArray(j) ? j[0] : j) as T;
}

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export async function gatewayChat(
  messages: ChatMessage[],
  opts: { model?: string; temperature?: number; max_tokens?: number } = {}
): Promise<string> {
  requireEnv();
  const res = await fetch(GATEWAY, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      model: opts.model ?? "anthropic/claude-sonnet-4.6",
      temperature: opts.temperature ?? 0.3,
      max_tokens: opts.max_tokens ?? 800,
      messages,
    }),
  });
  if (!res.ok) throw new Error(`gateway ${res.status}: ${await res.text()}`);
  const j = await res.json();
  return j?.choices?.[0]?.message?.content ?? "";
}

export const MODEL_ID = "anthropic/claude-sonnet-4.6";
