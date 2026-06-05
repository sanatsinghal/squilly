// Seed XTrace memories for the demo customers so recall has something to surface.
import fs from "node:fs";
import path from "node:path";
const ROOT = path.join(import.meta.dirname, "..");
function envVal(k){const e=fs.readFileSync(path.join(ROOT,".env.local"),"utf8");const m=e.match(new RegExp(`^${k}=(.+)$`,"m"));return m?m[1].split("#")[0].trim():undefined;}
const KEY = envVal("XTRACE_API_KEY"), ORG = envVal("XTRACE_ORG_ID");
const BASE = "https://api.production.xtrace.ai";
const H = { Authorization: `Bearer ${KEY}`, "X-Org-Id": ORG, "Content-Type": "application/json" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// customer ids from the Butterbase seed
const MEM = [
  {
    user_id: "38ec32f8-dccb-40f5-a9e7-71e78f36f2f1", // Maria Gonzalez (pro)
    conv_id: "hist_maria_1",
    messages: [
      { role: "user", content: "Back in March I was double-charged on order #3310. It was stressful but your team refunded it within 3 days and I really appreciated how fast it was. Also, I prefer short, direct replies." },
      { role: "assistant", content: "Glad we resolved order #3310 quickly. Noted your preference for concise replies." },
    ],
  },
  {
    user_id: "a94901e3-37b8-42a4-91da-3f74ea6aad10", // James Okafor (free)
    conv_id: "hist_james_1",
    messages: [
      { role: "user", content: "I'm not very technical, so step-by-step instructions help a lot. Last time I struggled with two-factor authentication during login." },
      { role: "assistant", content: "Understood — we'll keep instructions simple and step-by-step, and note your past 2FA login difficulty." },
    ],
  },
  {
    user_id: "a009613d-36e4-4033-89c6-157526df7370", // Priya Patel (enterprise)
    conv_id: "hist_priya_1",
    messages: [
      { role: "user", content: "Our orders are usually tied to live events with hard deadlines, so proactive shipping updates matter a lot to us. We're on the enterprise plan." },
      { role: "assistant", content: "Noted: enterprise account, event-driven deadlines, values proactive shipping updates." },
    ],
  },
];

async function main() {
  const jobs = [];
  for (const m of MEM) {
    const r = await fetch(`${BASE}/v1/memories`, { method: "POST", headers: H, body: JSON.stringify(m) });
    const j = await r.json();
    console.log(`ingest ${m.user_id.slice(0,8)}… → ${r.status} ${j.id || JSON.stringify(j).slice(0,120)}`);
    if (j.id) jobs.push(j.id);
  }
  console.log("\npolling jobs...");
  for (const id of jobs) {
    for (let i = 0; i < 4; i++) {
      const r = await fetch(`${BASE}/v1/memories/jobs/${id}?wait=true`, { headers: H });
      const j = await r.json();
      if (["completed", "succeeded", "failed"].includes(j.status)) { console.log(`  ${id.slice(0,12)}… ${j.status}`); break; }
      await sleep(2000);
    }
  }
  console.log("Done.");
}
main().catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
