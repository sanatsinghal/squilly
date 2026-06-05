import Link from "next/link";
import { notFound } from "next/navigation";
import { bbSelect, bbSelectOne } from "@/lib/butterbase";
import type { Ticket, Customer, Draft } from "@/lib/types";
import { StatusBadge, UrgencyBadge, Pill } from "@/components/badges";
import { DraftPanel } from "@/components/DraftPanel";

export const dynamic = "force-dynamic";
export const runtime = "edge";

export default async function TicketPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ticket = await bbSelectOne<Ticket>("tickets", id);
  if (!ticket) notFound();

  const [customer, drafts] = await Promise.all([
    ticket.customer_id
      ? bbSelectOne<Customer>("customers", ticket.customer_id)
      : Promise.resolve(null),
    bbSelect<Draft>("drafts", {
      filters: { ticket_id: `eq.${id}` },
      order: "created_at.desc",
      limit: 1,
    }),
  ]);
  const latestDraft = drafts[0] ?? null;

  return (
    <div>
      <Link href="/inbox" className="text-sm text-indigo-600 hover:underline">
        ← Inbox
      </Link>

      <div className="mt-3 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: ticket + conversation */}
        <div className="lg:col-span-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-start justify-between gap-4">
              <h1 className="text-xl font-semibold tracking-tight">{ticket.subject}</h1>
              <StatusBadge status={ticket.status} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Pill label="channel" value={ticket.channel} />
              {ticket.category && <Pill label="category" value={ticket.category} />}
              {ticket.urgency && <UrgencyBadge urgency={ticket.urgency} />}
              {ticket.sentiment && <Pill label="sentiment" value={ticket.sentiment} />}
            </div>

            <div className="mt-5 rounded-lg bg-slate-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Customer message
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
                {ticket.body}
              </p>
            </div>
          </div>

          {/* Squilly draft panel (client) */}
          <div className="mt-6">
            <DraftPanel ticketId={ticket.id} initialDraft={latestDraft} />
          </div>
        </div>

        {/* Right: customer panel */}
        <aside className="lg:col-span-1">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">Customer</h2>
            {customer ? (
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-400">Name</dt>
                  <dd className="text-right font-medium text-slate-800">{customer.name}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-400">Email</dt>
                  <dd className="text-right text-slate-700">{customer.email}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-400">Plan</dt>
                  <dd className="text-right">
                    <span className="rounded bg-indigo-50 px-2 py-0.5 text-xs font-medium capitalize text-indigo-700">
                      {customer.plan}
                    </span>
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="mt-2 text-sm text-slate-400">No linked customer.</p>
            )}
          </div>

          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">How Squilly works</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              Squilly drafts a reply grounded in your knowledge base. It never sends —
              you review, edit, and approve every message.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
