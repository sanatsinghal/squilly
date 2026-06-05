# Squilly — Suggest-Only Support Copilot

**AI drafts every reply. A human decides.** Squilly is a customer-support copilot for the Agentic AI SF Hackathon, built on **RocketRide + Butterbase + XTrace**.

🔗 **Live demo:** https://squilly.butterbase.dev

## What it does

For every incoming support ticket, Squilly:
1. **Classifies** it (category, urgency, sentiment)
2. **Drafts a reply grounded in the knowledge base** (no invented policy)
3. **Recalls the customer's history** from memory to personalize the draft
4. **Scores its own confidence** and flags risky tickets (`needs_human`)
5. Lets a human agent **edit and approve** — Squilly never sends on its own

Suggest-only is the point: AI speed with human accountability. No hallucinated refunds, no rogue auto-sends.

## The three tools

| Tool | Role |
|------|------|
| **Butterbase** | System of record (Postgres: tickets, drafts, customers, KB), the OpenAI-compatible **Claude gateway** that powers drafting, **realtime** inbox updates, and **edge hosting** on `*.butterbase.dev` |
| **XTrace** | Per-customer **memory** — resolved tickets are ingested; new tickets recall the customer's history to personalize drafts |
| **RocketRide** | Agent **pipeline** (`squilly.pipe`: chat → LLM → answers) that orchestrates drafting, with its model node routed through Butterbase's gateway |

## Architecture

```
ticket → recall customer memory (XTrace)
       → retrieve knowledge base (Butterbase)
       → draft reply with Claude (Butterbase AI gateway / RocketRide pipeline)
       → store draft + decision (Butterbase, system of record)
       → human reviews, edits, approves  ── on resolve → ingest to XTrace
```

## Stack

Next.js 15 (App Router, edge runtime) · React 19 · Tailwind v4 · deployed as a Cloudflare Worker via Butterbase Edge SSR.

## Local development

```bash
npm install
# create .env.local with BUTTERBASE_*, XTRACE_* (see .env.example)
npm run dev        # http://localhost:3000
```

### Useful scripts
- `scripts/setup-db.mjs` — provision schema + seed demo data in Butterbase
- `scripts/seed-memory.mjs` — seed XTrace customer memories
- `scripts/reset-demo.mjs` — reset tickets/drafts to a clean demo state
- `scripts/rocketride-draft.mjs` — run a draft through the RocketRide pipeline (requires the local engine)
- `scripts/deploy-prebuilt.mjs` — deploy the built worker to `squilly.butterbase.dev`

## License

MIT
