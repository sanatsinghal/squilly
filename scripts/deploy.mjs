// Squilly — deploy Next.js (edge SSR) to *.butterbase.dev via Butterbase server-side build.
// Flow: create_from_source (get upload_url) -> zip source -> PUT zip -> set_env -> start_from_source.
// Butterbase runs `npx @cloudflare/next-on-pages` on its Linux infra. Run: node scripts/deploy.mjs
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import AdmZip from "adm-zip";

const ENDPOINT = "https://api.butterbase.ai/mcp";
const ROOT = path.join(import.meta.dirname, "..");

function envVal(k) {
  const e = fs.readFileSync(path.join(ROOT, ".env.local"), "utf8");
  const m = e.match(new RegExp(`^${k}=(.+)$`, "m"));
  return m ? m[1].split("#")[0].trim() : undefined;
}
const KEY = envVal("BUTTERBASE_SERVICE_KEY");
const APP_ID = envVal("BUTTERBASE_APP_ID");
const API_URL = envVal("BUTTERBASE_API_URL");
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

const INCLUDE_FILES = [
  "package.json", "package-lock.json", "next.config.ts", "tsconfig.json",
  "next-env.d.ts", "postcss.config.mjs", "eslint.config.mjs",
];
const INCLUDE_DIRS = ["app", "components", "lib", "public"];

function buildZip() {
  const zip = new AdmZip();
  for (const f of INCLUDE_FILES) {
    const p = path.join(ROOT, f);
    if (fs.existsSync(p)) zip.addLocalFile(p); // basename at zip root
  }
  for (const d of INCLUDE_DIRS) {
    const p = path.join(ROOT, d);
    if (fs.existsSync(p)) zip.addLocalFolder(p, d); // contents under d/
  }
  return zip.toBuffer();
}

async function main() {
  await rpc("initialize", { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "squilly-deploy", version: "0.1.0" } });
  await rpc("notifications/initialized", undefined, true);

  console.log("create_from_source...");
  const created = await call("manage_edge_ssr", { app_id: APP_ID, action: "create_from_source", framework: "nextjs-edge" });
  const deployment_id = created?.deployment_id || created?.id;
  const upload_url = created?.upload_url || created?.uploadUrl;
  console.log("deployment_id:", deployment_id);
  if (!deployment_id || !upload_url) throw new Error("Missing deployment_id/upload_url: " + JSON.stringify(created).slice(0, 300));

  console.log("zipping source...");
  const zipBuf = buildZip();
  console.log(`zip size: ${(zipBuf.length / 1024).toFixed(0)} KB`);

  console.log("PUT zip to presigned url...");
  const put = await fetch(upload_url, { method: "PUT", headers: { "Content-Type": "application/zip" }, body: zipBuf });
  if (!put.ok) throw new Error(`upload failed ${put.status}: ${await put.text()}`);
  console.log("upload ok:", put.status);

  const runtimeEnv = { BUTTERBASE_API_URL: API_URL, BUTTERBASE_SERVICE_KEY: KEY };
  if (process.env.SKIP_SETENV !== "1") {
    console.log("set_env (runtime vars)...");
    try {
      await call("manage_frontend", { app_id: APP_ID, action: "set_env", vars: runtimeEnv });
      console.log("set_env ok");
    } catch (e) { console.log("set_env warning:", e.message); }
  }

  const lockfile = fs.readFileSync(path.join(ROOT, "package-lock.json"));
  const lockfile_hash = crypto.createHash("sha256").update(lockfile).digest("hex");

  console.log("start_from_source...");
  const started = await call("manage_edge_ssr", {
    app_id: APP_ID,
    action: "start_from_source",
    deployment_id,
    lockfile_hash,
    package_manager: "npm",
  });
  console.log("start:", JSON.stringify(started).slice(0, 400));
  fs.writeFileSync(path.join(ROOT, ".deployment_id"), deployment_id);
  console.log(`\nBuilding. Poll: node scripts/deploy-status.mjs`);
}
main().catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
