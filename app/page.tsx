import Link from "next/link";
import RedirectToInbox from "@/components/RedirectToInbox";

// Static landing page (prerendered to index.html) that forwards to the dynamic
// /inbox route. Keeps "/" served as real HTML on the edge host.
export default function Home() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center py-24 text-center">
      <RedirectToInbox />
      <span className="grid h-12 w-12 place-items-center rounded-xl bg-indigo-600 text-2xl font-bold text-white">
        S
      </span>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">Squilly</h1>
      <p className="mt-1 text-sm text-slate-500">AI drafts, you decide.</p>
      <Link
        href="/inbox"
        className="mt-6 inline-flex items-center rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700"
      >
        Open inbox →
      </Link>
    </div>
  );
}
