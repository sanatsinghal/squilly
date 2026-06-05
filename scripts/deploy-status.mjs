// Poll the latest edge-ssr deployment status until READY/ERROR.
import fs from "node:fs";
import path from "node:path";
const ENDPOINT = "https://api.butterbase.ai/mcp";
const ROOT = path.join(import.meta.dirname, "..");
function envVal(k){const e=fs.readFileSync(path.join(ROOT,".env.local"),"utf8");const m=e.match(new RegExp(`^${k}=(.+)$`,"m"));return m?m[1].split("#")[0].trim():undefined;}
const KEY=envVal("BUTTERBASE_SERVICE_KEY"), APP_ID=envVal("BUTTERBASE_APP_ID");
let sessionId=null;
function parseSSE(t){const d=t.split("\n").filter(l=>l.startsWith("data:")).map(l=>l.slice(5).trim());return d.length?JSON.parse(d.join("")):t?JSON.parse(t):null;}
async function rpc(method,params,notif=false){const b={jsonrpc:"2.0",method};if(params!==undefined)b.params=params;if(!notif)b.id=Math.floor(Math.random()*1e6);const h={Authorization:`Bearer ${KEY}`,"Content-Type":"application/json",Accept:"application/json, text/event-stream"};if(sessionId)h["Mcp-Session-Id"]=sessionId;const r=await fetch(ENDPOINT,{method:"POST",headers:h,body:JSON.stringify(b)});const s=r.headers.get("mcp-session-id");if(s)sessionId=s;if(notif)return null;const t=await r.text();if(!r.ok)throw new Error(`HTTP ${r.status}: ${t}`);return parseSSE(t);}
async function call(name,args){const r=await rpc("tools/call",{name,arguments:args});if(r.error)throw new Error(JSON.stringify(r.error));const txt=r.result?.content?.[0]?.text;try{return txt?JSON.parse(txt):r.result;}catch{return txt;}}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const wanted = fs.existsSync(path.join(ROOT,".deployment_id")) ? fs.readFileSync(path.join(ROOT,".deployment_id"),"utf8").trim() : null;
await rpc("initialize",{protocolVersion:"2024-11-05",capabilities:{},clientInfo:{name:"squilly-deploy-status",version:"0.1.0"}});
await rpc("notifications/initialized",undefined,true);
for(let i=0;i<60;i++){
  const list=await call("manage_edge_ssr",{app_id:APP_ID,action:"list",limit:10});
  const arr = Array.isArray(list)?list:(list?.deployments||list?.items||[]);
  const dep = wanted ? arr.find(d=>(d.id||d.deployment_id)===wanted) : arr[0];
  const status = dep?.status || dep?.state || "unknown";
  const url = dep?.url || dep?.deployment_url || "";
  console.log(`[${i}] status=${status} ${url}`);
  if(/READY|ERROR|FAILED|CANCEL/i.test(status)){ console.log("FINAL:", JSON.stringify(dep).slice(0,800)); break; }
  await sleep(8000);
}
