import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Squilly — Support Copilot",
  description: "AI drafts replies, you decide. A suggest-only customer support copilot.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
            <Link href="/inbox" className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 text-lg font-bold text-white">
                S
              </span>
              <span className="text-lg font-semibold tracking-tight">Squilly</span>
              <span className="ml-2 hidden rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 sm:inline">
                suggest-only
              </span>
            </Link>
            <p className="text-sm text-slate-500">AI drafts, you decide.</p>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-6">{children}</main>
        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-6xl px-6 py-3 text-xs text-slate-400">
            Squilly · RocketRide · Butterbase · XTrace
          </div>
        </footer>
      </body>
    </html>
  );
}
