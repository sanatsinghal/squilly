import { NextResponse } from "next/server";
import { bbSelect, bbSelectOne, bbInsert, bbUpdate } from "@/lib/butterbase";
import { generateDraft } from "@/lib/squilly";
import { recallCustomerContext } from "@/lib/memory";
import type { Ticket, Customer, KbArticle, Draft } from "@/lib/types";

export const runtime = "edge";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const ticket = await bbSelectOne<Ticket>("tickets", id);
    if (!ticket) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    const [customer, kb] = await Promise.all([
      ticket.customer_id
        ? bbSelectOne<Customer>("customers", ticket.customer_id)
        : Promise.resolve(null),
      bbSelect<KbArticle>("kb_articles", { order: "created_at.asc" }),
    ]);

    // XTrace: recall this customer's prior issues/preferences to ground the draft
    const memory = await recallCustomerContext(
      ticket.customer_id,
      `${ticket.subject}\n${ticket.body}`
    );

    const { draft, model } = await generateDraft(ticket, customer, kb, memory);

    // Persist the draft (Butterbase is the system of record)
    const inserted = await bbInsert<Draft>("drafts", {
      ticket_id: ticket.id,
      draft_reply: draft.draft_reply,
      confidence: draft.confidence,
      needs_human: draft.needs_human,
      notes: draft.notes,
      model,
      status: "pending",
      cited_kb: kb.map((k) => ({ id: k.id, title: k.title })),
    });

    // Reflect Squilly's classification back onto the ticket
    await bbUpdate("tickets", ticket.id, {
      category: draft.category,
      urgency: draft.urgency,
      sentiment: draft.sentiment,
      status: ticket.status === "resolved" ? "resolved" : "awaiting_review",
    });

    return NextResponse.json({ draft: inserted });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
