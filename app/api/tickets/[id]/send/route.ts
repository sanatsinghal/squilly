import { NextResponse } from "next/server";
import { bbUpdate, bbSelectOne } from "@/lib/butterbase";
import { ingestResolvedTicket } from "@/lib/memory";
import type { Ticket } from "@/lib/types";

export const runtime = "edge";

// "Send" in this suggest-only demo = the human agent approved the (possibly edited)
// reply. We record the approved text and mark the draft sent + ticket resolved in
// Butterbase. No real outbound email is sent.
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const body = (await req.json()) as { draftId?: string; reply?: string };
    if (!body.draftId) {
      return NextResponse.json({ error: "draftId is required" }, { status: 400 });
    }

    await bbUpdate("drafts", body.draftId, {
      draft_reply: body.reply ?? "",
      status: "sent",
    });
    await bbUpdate("tickets", id, { status: "resolved" });

    // XTrace: remember this resolved conversation for future personalization
    const ticket = await bbSelectOne<Ticket>("tickets", id, "id,customer_id,body");
    if (ticket?.customer_id) {
      await ingestResolvedTicket(ticket.customer_id, id, [
        { role: "user", content: ticket.body },
        { role: "assistant", content: body.reply ?? "" },
      ]);
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
