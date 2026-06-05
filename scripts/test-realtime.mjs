// Verify anonymous realtime: connect (no token), subscribe to tickets, trigger an
// update via REST, and confirm a change event arrives. Node 22+ has global WebSocket.
import fs from "node:fs";
import path from "node:path";
const ROOT = path.join(import.meta.dirname, "..");
function envVal(k){const e=fs.readFileSync(path.join(ROOT,".env.local"),"utf8");const m=e.match(new RegExp(`^${k}=(.+)$`,"m"));return m?m[1].split("#")[0].trim():undefined;}
const API = envVal("BUTTERBASE_API_URL"); const KEY = envVal("BUTTERBASE_SERVICE_KEY"); const APP = envVal("BUTTERBASE_APP_ID");
const WS_URL = `wss://api.butterbase.ai/v1/${APP}/realtime`; // anonymous (no token)

const ws = new WebSocket(WS_URL);
let gotChange = false;
ws.addEventListener("open", () => console.log("ws open (anonymous)"));
ws.addEventListener("message", async (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.type === "connected") {
    console.log("connected as role:", msg.role, "— subscribing...");
    ws.send(JSON.stringify({ type: "subscribe", table: "tickets" }));
  } else if (msg.type === "subscribed") {
    console.log("subscribed to", msg.table, "— triggering an update...");
    const t = (await (await fetch(`${API}/tickets?limit=1&select=id,urgency`, { headers: { Authorization: `Bearer ${KEY}` } })).json())[0];
    await fetch(`${API}/tickets/${t.id}`, { method: "PATCH", headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify({ urgency: t.urgency === "low" ? "medium" : "low" }) });
  } else if (msg.type === "change") {
    gotChange = true;
    console.log("CHANGE:", msg.op, msg.table, JSON.stringify(msg.record)?.slice(0, 120));
    ws.close();
  } else {
    console.log("msg:", msg.type);
  }
});
ws.addEventListener("error", (e) => console.log("ws error:", e.message || e));
ws.addEventListener("close", () => { console.log(gotChange ? "RESULT: anonymous realtime WORKS ✓" : "RESULT: no change received ✗"); process.exit(gotChange ? 0 : 1); });
setTimeout(() => { console.log("timeout"); try { ws.close(); } catch {} }, 15000);
