# Squilly — Presentation & Demo Guide

**One-liner:** Squilly is a *suggest-only* customer-support copilot — **AI drafts every reply, a human decides.**

**Tagline:** "AI drafts, you decide."

**Live demo:** https://squilly.butterbase.dev/inbox  ·  **Local fallback:** http://localhost:3000

---

## 60-second positioning
Support teams face a brutal tradeoff: **fast** replies or **high-quality** replies — rarely both. Quality is inconsistent and agents burn out on repetitive tickets. Fully-autonomous AI support is risky: hallucinated refunds, wrong policy, rogue sends.

Squilly takes the **human-in-the-loop** path. For every incoming ticket it drafts a reply **grounded in your knowledge base**, classifies it, scores its own confidence, and **flags anything risky for human review**. The agent edits and approves — Squilly never sends on its own. You get the speed of AI with the safety of human judgment.

---

## Talk track (~5 min)

| Time | Beat | Say this |
|------|------|----------|
| 0:00 | **Hook** | "Support teams choose between fast and good. Squilly gives them both — safely." |
| 0:30 | **What it is** | "A suggest-only copilot. It drafts; a human decides. AI never sends on its own." |
| 1:00 | **Why suggest-only** | "Support is high-stakes — money, account security. So the human is always in the loop, and Squilly self-flags low-confidence or risky tickets." |
| 1:30 | **LIVE DEMO** | *(script below — this is the centerpiece, ~2 min)* |
| 3:30 | **Architecture** | "Built on Butterbase — database, the Claude gateway, and hosting, all on one platform." *(honest tool slide below)* |
| 4:30 | **Impact + roadmap** | "Faster, more consistent replies; agents focus on judgment. Next: auto-send for high-confidence, multi-turn, and tool actions." |

---

## Demo script (the money shot — rehearse this)

> **Before you start:** run `node scripts/reset-demo.mjs` so all tickets are fresh/open. Have the inbox open in a tab.

1. **Open the inbox** → "This is a live support inbox, hosted entirely on Butterbase at squilly.butterbase.dev."
2. **Click "Charged twice for order #4821"** → "Angry customer, billing issue — the hard kind."
3. **Click "Generate draft"** → narrate while it streams (~3s):
   - "Squilly auto-classified it: **billing, high urgency, negative sentiment**."
   - "The reply is **grounded in our refund-policy KB** — it cites the real 5–7 day timeline, doesn't invent anything."
   - "**88% confident**, and notice the **⚠️ flag for human review** — money plus an upset customer."
   - "Critically, it says our team *can* process the refund — it **never claims it already did**. No hallucinated actions."
4. **Edit one line** in the draft → "The agent stays in control — tweak anything."
5. **Click "Approve & mark sent"** → ticket flips to **Resolved**.
6. **Close:** "Every draft, edit, and decision is persisted in Butterbase — the system of record."

**If the live site hiccups:** switch to `http://localhost:3000` (identical app). Always have it running as backup.

---

## Architecture slide (honest version)

```
Incoming ticket
   → classify + retrieve knowledge base        (grounding)
   → draft reply with Claude                    (Butterbase AI gateway)
   → store draft + decision in Butterbase       (system of record)
   → human reviews, edits, approves             (suggest-only)
```

**Three-tool stack:**
- **Butterbase — LIVE.** Postgres system of record (tickets, drafts, customers, KB), the OpenAI-compatible **Claude gateway** that powers drafting (no separate model key needed), and **edge hosting** on `squilly.butterbase.dev`.
- **XTrace — LIVE.** Per-customer **memory**: every resolved ticket is ingested; on a new ticket we recall the customer's history and inject it into the draft. Demoable: Maria's draft flags her prior double-charge as a repeat issue. The "always-current knowledge brain."
- **RocketRide — designed.** An agent pipeline (`squilly.pipe`: webhook → classify → retrieve → draft → write) to orchestrate the loop as it grows beyond a single call. *Next integration (runs locally; production routes the model through Butterbase's gateway today).*

> Say it plainly: "Butterbase and XTrace are doing real work in production today; RocketRide is the orchestration layer we built the pipeline for and are wiring in next." Judges respect honesty far more than overclaiming.

---

## Judge Q&A prep

- **"Are all three tools connected?"** → "Two are live in production: Butterbase (DB + Claude gateway + hosting) and XTrace (per-customer memory — I can show you a draft that recalls a customer's past issue). RocketRide is the orchestration pipeline we've designed and is next to wire in. I'd rather show you what genuinely works than overclaim."
- **"Why not fully autonomous?"** → "Support is high-stakes. Suggest-only is the responsible default. Autonomy is a dial — we already compute confidence and a needs_human flag, so we can raise the threshold for auto-send when trust is earned."
- **"How do you prevent hallucinations?"** → "Three layers: ground every draft in the KB, instruct the model never to invent policy/order facts, and a human approves every send. Plus confidence scoring and explicit escalation."
- **"Why is this better than ChatGPT in the loop?"** → "It's a product, not a prompt: grounding, classification, confidence, escalation, an audit trail, and a review UX — all on a real backend."
- **"Cost / scale?"** → "~$0.006 per draft through the gateway, and usage is tracked in Butterbase. Drafting is cheap; human review is the bottleneck we're removing."
- **"What's mock vs real?"** → "The deployed app, the database, and the Claude-generated drafts are all real. The tickets and KB are sample seed data."
- **"Roadmap?"** → "Auto-send for high-confidence categories, multi-turn conversations, XTrace memory for personalization, and tool actions (lookups, refunds) behind approval."

---

## Pre-demo checklist
- [ ] `node scripts/reset-demo.mjs` (tickets fresh/open)
- [ ] Live site loads: `squilly.butterbase.dev/inbox`
- [ ] Local backup running: `npm run dev` → `localhost:3000`
- [ ] Browser zoomed in (text readable from the back of the room)
- [ ] One ticket pre-picked: **"Charged twice for order #4821"**
- [ ] Know your numbers: ~$0.006/draft, Claude Sonnet 4.6, 4 tables, hosted on butterbase.dev
