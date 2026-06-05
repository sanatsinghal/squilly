// Squilly — end-to-end draft test through Butterbase AI gateway.
// Proves: model access + Squilly system prompt + grounded draft JSON.
import fs from 'node:fs';
const ENDPOINT = 'https://api.butterbase.ai/mcp';
function envVal(key){const e=fs.readFileSync(new URL('../.env.local',import.meta.url),'utf8');const m=e.match(new RegExp(`^${key}=(.+)$`,'m'));return m?m[1].split('#')[0].trim():undefined;}
const KEY=envVal('BUTTERBASE_SERVICE_KEY'), APP_ID=envVal('BUTTERBASE_APP_ID');
let sessionId=null;
function parseSSE(t){const d=t.split('\n').filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trim());return d.length?JSON.parse(d.join('')):(t?JSON.parse(t):null);}
async function rpc(method,params,notif=false){const b={jsonrpc:'2.0',method};if(params!==undefined)b.params=params;if(!notif)b.id=Math.floor(Math.random()*1e6);const h={Authorization:`Bearer ${KEY}`,'Content-Type':'application/json',Accept:'application/json, text/event-stream'};if(sessionId)h['Mcp-Session-Id']=sessionId;const r=await fetch(ENDPOINT,{method:'POST',headers:h,body:JSON.stringify(b)});const s=r.headers.get('mcp-session-id');if(s)sessionId=s;if(notif)return null;const t=await r.text();if(!r.ok)throw new Error(`HTTP ${r.status}: ${t}`);return parseSSE(t);}

const SYSTEM = `You are Squilly, a customer support copilot. A human support agent reviews everything you produce before it reaches the customer. You DRAFT replies; you never send them and you never take account actions (no refunds, cancellations, or data changes).

Output ONLY a single JSON object with exactly these fields:
{ "category": "billing|technical|account|shipping|general", "urgency": "low|medium|high", "sentiment": "positive|neutral|negative", "draft_reply": "<reply for an agent to edit>", "confidence": 0.0-1.0, "needs_human": true|false, "notes": "<short internal note>" }

Rules: warm, concise, professional. Ground the reply in the provided KNOWLEDGE and CUSTOMER context; do not invent policy/prices/order facts. Set needs_human=true and lower confidence for money, anger, account security, or uncertainty. Never claim an action was taken ("I've issued your refund"); phrase as what the agent can do. Output ONLY the JSON.`;

const USER = `CUSTOMER: Maria Gonzalez (plan: pro)
KNOWLEDGE (retrieved):
- Refund policy: Refunds available within 30 days. Duplicate charges are always refunded in full, posting to the original method in 5–7 business days. Agents can initiate a refund from the Billing tab; no manager approval under $200.

TICKET (subject: Charged twice for order #4821):
I was charged twice for my order #4821 and I am really frustrated. I see two identical charges of $129.00 on my card. Please fix this ASAP.`;

async function main(){
  await rpc('initialize',{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'squilly-test',version:'0.1.0'}});
  await rpc('notifications/initialized',undefined,true);
  const r=await rpc('tools/call',{name:'manage_ai',arguments:{app_id:APP_ID,action:'chat',model:'anthropic/claude-sonnet-4.6',temperature:0.3,max_tokens:700,messages:[{role:'system',content:SYSTEM},{role:'user',content:USER}]}});
  const txt=r.result?.content?.[0]?.text ?? JSON.stringify(r.result??r);
  console.log(txt);
}
main().catch(e=>{console.error('ERROR:',e.message);process.exit(1);});
