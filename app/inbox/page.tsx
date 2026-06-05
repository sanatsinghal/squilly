import Link from "next/link";
import { bbSelect } from "@/lib/butterbase";
import type { Ticket, Customer } from "@/lib/types";
import { StatusBadge, UrgencyBadge } from "@/components/badges";
import RealtimeRefresh from "@/components/RealtimeRefresh";

export const dynamic = "force-dynamic";
export const runtime = "edge";

export default async function InboxPage() {
  const [tickets, customers] = await Promise.all([
    bbSelect<Ticket>("tickets", { order: "created_at.desc" }),
    bbSelect<Customer>("customers", { select: "id,name,email,plan" }),
  ]);
  const custById = new Map(customers.map((c) => [c.id, c]));

  const open = tickets.filter((t) => t.status !== "resolved").length;

  return (
    <div>
      <div className="mb-5 flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Inbox</h1>
          <p className="mt-1 text-sm text-slate-500">
            {open} open · {tickets.length} total
          </p>
        </div>
        <RealtimeRefresh appId={process.env.BUTTERBASE_APP_ID} />
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <ul className="divide-y divide-slate-100">
          {tickets.map((t) => {
            const c = t.customer_id ? custById.get(t.customer_id) : undefined;
            return (
              <li key={t.id}>
                <Link
                  href={`/tickets/${t.id}`}
                  className="flex items-center gap-4 px-5 py-4 transition hover:bg-slate-50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium text-slate-900">{t.subject}</span>
                      {t.urgency && <UrgencyBadge urgency={t.urgency} />}
                    </div>
                    <p className="mt-0.5 truncate text-sm text-slate-500">
                      {c ? `${c.name} · ${c.plan}` : "Unknown customer"} · via {t.channel}
                    </p>
                  </div>
                  <StatusBadge status={t.status} />
                  <span className="hidden w-28 text-right text-xs text-slate-400 sm:block">
                    {new Date(t.created_at).toLocaleDateString()}
                  </span>
                </Link>
              </li>
            );
          })}
          {tickets.length === 0 && (
            <li className="px-5 py-10 text-center text-sm text-slate-400">No tickets yet.</li>
          )}
        </ul>
      </div>
    </div>
  );
}
