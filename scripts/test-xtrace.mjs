// Validate XTrace creds + round-trip: ingest a memory, then search it back.
import fs from "node:fs";
import path from "node:path";
const ROOT = path.join(import.meta.dirname, "..");
function envVal(k){const e=fs.readFileSync(path.join(ROOT,".env.local"),"utf8");const m=e.match(new RegExp(`^${k}=(.+)$`,"m"));return m?m[1].split("#")[0].trim():undefined;}
const KEY = envVal("XTRACE_API_KEY"), ORG = envVal("XTRACE_ORG_ID");
const BASE = "https://api.production.xtrace.ai";
const H = { Authorization: `Bearer ${KEY}`, "X-Org-Id": ORG, "Content-Type": "application/json" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  console.log("org:", ORG, "| key:", (KEY||"").slice(0,8) + "…");

  console.log("\n[1] ingest...");
  const ing = await fetch(`${BASE}/v1/memories`, { method: "POST", headers: H, body: JSON.stringify({
    user_id: "cust_demo",
    conv_id: "tkt_demo_1",
    messages: [
      { role: "user", content: "Last month my order #1234 arrived 10 days late and I was pretty annoyed. Also, I always prefer email over phone." },
      { role: "assistant", content: "Apologies for the delay on #1234 — noted your preference for email contact." },
    ],
  })});
  const ingJson = await ing.json();
  console.log("ingest status", ing.status, JSON.stringify(ingJson).slice(0, 200));
  const jobId = ingJson.id;

  if (jobId) {
    console.log("\n[2] poll job (wait=true)...");
    for (let i = 0; i < 3; i++) {
      const r = await fetch(`${BASE}/v1/memories/jobs/${jobId}?wait=true`, { headers: H });
      const j = await r.json();
      console.log(`  poll ${i}: http=${r.status} status=${j.status}`);
      if (j.status === "completed" || j.status === "succeeded" || j.status === "failed") break;
      await sleep(2000);
    }
  }

  console.log("\n[3] search...");
  const s = await fetch(`${BASE}/v1/memories/search`, { method: "POST", headers: H, body: JSON.stringify({
    query: "what issues or preferences does this customer have?",
    user_id: "cust_demo",
    mode: "compose",
    limit: 5,
  })});
  const sj = await s.json();
  console.log("search status", s.status);
  console.log("memories:", (sj.data || []).map((m) => `(${m.score?.toFixed?.(2)}) ${m.text}`).join("\n  - "));
  console.log("\ncontext block:\n", (sj.context || "(none)").slice(0, 500));
}
main().catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
