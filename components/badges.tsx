const STATUS_STYLES: Record<string, string> = {
  open: "bg-blue-50 text-blue-700 ring-blue-600/20",
  awaiting_review: "bg-amber-50 text-amber-700 ring-amber-600/20",
  resolved: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
};

const STATUS_LABEL: Record<string, string> = {
  open: "Open",
  awaiting_review: "Needs review",
  resolved: "Resolved",
};

export function StatusBadge({ status }: { status: string }) {
  const cls = STATUS_STYLES[status] ?? "bg-slate-100 text-slate-600 ring-slate-500/20";
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${cls}`}>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

const URGENCY_STYLES: Record<string, string> = {
  high: "bg-red-50 text-red-700 ring-red-600/20",
  medium: "bg-orange-50 text-orange-700 ring-orange-600/20",
  low: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

export function UrgencyBadge({ urgency }: { urgency: string }) {
  const cls = URGENCY_STYLES[urgency] ?? "bg-slate-100 text-slate-600 ring-slate-500/20";
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${cls}`}>
      {urgency}
    </span>
  );
}

export function Pill({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">
      <span className="text-slate-400">{label}</span>
      <span className="font-medium text-slate-700">{value}</span>
    </span>
  );
}
