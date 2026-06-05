// Squilly — deploy PREBUILT Cloudflare worker (.worker-output, built in WSL) to *.butterbase.dev.
// Flow: manage_edge_ssr create -> zip .worker-output -> PUT -> set_env -> start -> poll.
import fs from "node:fs";
import path from "node:path";
import AdmZip from "adm-zip";

const ENDPOINT = "https://api.butterbase.ai/mcp";
const ROOT = path.join(import.meta.dirname, "..");
const OUT = path.join(ROOT, ".worker-output");

function envVal(k) {
  const e = fs.readFileSync(path.join(ROOT, ".env.local"), "utf8");
  const m = e.match(new RegExp(`^${k}=(.+)$`, "m"));
  return m ? m[1].split("#")[0].trim() : undefined;
}
const KEY = envVal("BUTTERBASE_SERVICE_KEY");
const APP_ID = envVal("BUTTERBASE_APP_ID");
const API_URL = envVal("BUTTERBASE_API_URL");
const XTRACE_API_KEY = envVal("XTRACE_API_KEY");
const XTRACE_ORG_ID = envVal("XTRACE_ORG_ID");
let sessionId = null;

function parseSSE(t) {
  const d = t.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim());
  return d.length ? JSON.parse(d.join("")) : t ? JSON.parse(t) : null;
}
async function rpc(method, params, notif = false) {
  const b = { jsonrpc: "2.0", method };
  if (params !== undefined) b.params = params;
  if (!notif) b.id = Math.floor(Math.random() * 1e6);
  const h = { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", Accept: "application/json, text/event-stream" };
  if (sessionId) h["Mcp-Session-Id"] = sessionId;
  const r = await fetch(ENDPOINT, { method: "POST", headers: h, body: JSON.stringify(b) });
  const s = r.headers.get("mcp-session-id");
  if (s) sessionId = s;
  if (notif) return null;
  const t = await r.text();
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${t}`);
  return parseSSE(t);
}
async function call(name, args) {
  const r = await rpc("tools/call", { name, arguments: args });
  if (r.error) throw new Error(`${name}: ${JSON.stringify(r.error)}`);
  const txt = r.result?.content?.[0]?.text;
  try { return txt ? JSON.parse(txt) : r.result; } catch { return txt; }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  if (!fs.existsSync(OUT)) throw new Error(".worker-output not found — run the WSL build first");
  // "/" is handled by middleware (redirect to /inbox) — leave next-on-pages'
  // generated _routes.json untouched so "/" routes to the worker.
  await rpc("initialize", { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "squilly-deploy-prebuilt", version: "0.1.0" } });
  await rpc("notifications/initialized", undefined, true);

  console.log("create (prebuilt edge-ssr)...");
  const created = await call("manage_edge_ssr", { app_id: APP_ID, action: "create", framework: "nextjs-edge" });
  const deployment_id = created?.deployment_id || created?.id;
  const upload_url = created?.upload_url || created?.uploadUrl;
  console.log("deployment_id:", deployment_id, "| upload_url?", !!upload_url);
  if (!deployment_id || !upload_url) throw new Error("create returned: " + JSON.stringify(created).slice(0, 400));

  console.log("zipping .worker-output (contents at root)...");
  const zip = new AdmZip();
  zip.addLocalFolder(OUT); // contents at zip root: _worker.js/, _routes.json, _next/, assets
  const buf = zip.toBuffer();
  console.log(`zip size: ${(buf.length / 1024 / 1024).toFixed(2)} MB`);

  console.log("PUT zip...");
  const put = await fetch(upload_url, { method: "PUT", headers: { "Content-Type": "application/zip" }, body: buf });
  if (!put.ok) throw new Error(`upload ${put.status}: ${await put.text()}`);
  console.log("upload ok:", put.status);

  console.log("set_env (runtime vars)...");
  try {
    await call("manage_frontend", { app_id: APP_ID, action: "set_env", vars: {
      BUTTERBASE_API_URL: API_URL,
      BUTTERBASE_SERVICE_KEY: KEY,
      XTRACE_API_KEY,
      XTRACE_ORG_ID,
    } });
    console.log("set_env ok");
  } catch (e) { console.log("set_env warning:", e.message); }

  console.log("start...");
  const started = await call("manage_edge_ssr", { app_id: APP_ID, action: "start", deployment_id });
  console.log("start:", JSON.stringify(started).slice(0, 400));

  console.log("\npolling status...");
  for (let i = 0; i < 40; i++) {
    const list = await call("manage_edge_ssr", { app_id: APP_ID, action: "list", limit: 5 });
    const arr = Array.isArray(list) ? list : (list?.deployments || []);
    const dep = arr.find((d) => (d.id || d.deployment_id) === deployment_id) || arr[0];
    console.log(`[${i}] status=${dep?.status} url=${dep?.url || ""} err=${dep?.error || ""}`);
    if (/READY|ERROR|FAILED|CANCEL/i.test(dep?.status || "")) { console.log("FINAL:", JSON.stringify(dep).slice(0, 600)); break; }
    await sleep(7000);
  }
}
main().catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
