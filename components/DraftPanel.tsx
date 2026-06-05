"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Draft } from "@/lib/types";

function ConfidenceBar({ value }: { value: number }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  const color = pct >= 80 ? "bg-emerald-500" : pct >= 60 ? "bg-amber-500" : "bg-red-500";
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
        <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-slate-500">{pct}% confident</span>
    </div>
  );
}

export function DraftPanel({
  ticketId,
  initialDraft,
}: {
  ticketId: string;
  initialDraft: Draft | null;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(initialDraft);
  const [reply, setReply] = useState(initialDraft?.draft_reply ?? "");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sent = draft?.status === "sent";

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/draft`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to generate draft");
      setDraft(data.draft as Draft);
      setReply((data.draft as Draft).draft_reply);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function approveAndSend() {
    if (!draft) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draftId: draft.id, reply }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to send");
      setDraft({ ...draft, status: "sent", draft_reply: reply });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="grid h-6 w-6 place-items-center rounded bg-indigo-600 text-xs font-bold text-white">
            S
          </span>
          <h2 className="text-sm font-semibold text-slate-900">Squilly&apos;s draft</h2>
        </div>
        {draft && <ConfidenceBar value={draft.confidence ?? 0} />}
      </div>

      {!draft && (
        <div className="mt-4 rounded-lg border border-dashed border-slate-200 p-6 text-center">
          <p className="text-sm text-slate-500">No draft yet.</p>
          <button
            onClick={generate}
            disabled={loading}
            className="mt-3 inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? "Drafting…" : "Generate draft"}
          </button>
        </div>
      )}

      {draft && (
        <div className="mt-4">
          {draft.needs_human && (
            <div className="mb-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-inset ring-amber-600/20">
              <span aria-hidden>⚠️</span>
              <span>Squilly flagged this for human review before sending.</span>
            </div>
          )}

          <textarea
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            disabled={sent}
            rows={10}
            className="w-full resize-y rounded-lg border border-slate-200 p-3 text-sm leading-relaxed text-slate-800 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50"
          />

          {draft.notes && (
            <div className="mt-3 rounded-lg bg-slate-50 p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Agent notes
              </p>
              <p className="mt-1 text-sm text-slate-600">{draft.notes}</p>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between">
            <button
              onClick={generate}
              disabled={loading || sending || sent}
              className="text-sm font-medium text-indigo-600 hover:underline disabled:opacity-40"
            >
              {loading ? "Regenerating…" : "↻ Regenerate"}
            </button>
            {sent ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                ✓ Approved &amp; sent
              </span>
            ) : (
              <button
                onClick={approveAndSend}
                disabled={sending || !reply.trim()}
                className="inline-flex items-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-50"
              >
                {sending ? "Sending…" : "Approve & mark sent"}
              </button>
            )}
          </div>

          {draft.model && (
            <p className="mt-3 text-right text-xs text-slate-400">
              drafted by {draft.model}
            </p>
          )}
        </div>
      )}

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </div>
  );
}
