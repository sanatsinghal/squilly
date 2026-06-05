export type Customer = {
  id: string;
  name: string;
  email: string;
  plan: string;
  created_at: string;
};

export type Ticket = {
  id: string;
  customer_id: string | null;
  subject: string;
  body: string;
  channel: string;
  status: string; // open | awaiting_review | resolved
  category: string | null;
  urgency: string | null;
  sentiment: string | null;
  created_at: string;
};

export type Draft = {
  id: string;
  ticket_id: string;
  draft_reply: string;
  confidence: number | null;
  needs_human: boolean;
  notes: string | null;
  cited_kb: unknown;
  model: string | null;
  status: string; // pending | edited | sent
  created_at: string;
};

export type KbArticle = {
  id: string;
  title: string;
  body: string;
  category: string | null;
  created_at: string;
};

// Shape Squilly returns from the model
export type SquillyDraft = {
  category: string;
  urgency: "low" | "medium" | "high" | string;
  sentiment: "positive" | "neutral" | "negative" | string;
  draft_reply: string;
  confidence: number;
  needs_human: boolean;
  notes: string;
};
