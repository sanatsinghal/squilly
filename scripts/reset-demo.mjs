// Squilly — reset demo to a clean state between runs:
// deletes all drafts and sets every ticket back to open with cleared classification.
import fs from 'node:fs';
function envVal(k){const e=fs.readFileSync(new URL('../.env.local',import.meta.url),'utf8');const m=e.match(new RegExp(`^${k}=(.+)$`,'m'));return m?m[1].split('#')[0].trim():undefined;}
const API=envVal('BUTTERBASE_API_URL'), KEY=envVal('BUTTERBASE_SERVICE_KEY');
const h={Authorization:`Bearer ${KEY}`,'Content-Type':'application/json'};

async function j(url,opts){const r=await fetch(url,opts);if(!r.ok&&r.status!==404)throw new Error(`${url} ${r.status}: ${await r.text()}`);const t=await r.text();return t?JSON.parse(t):null;}

const drafts=await j(`${API}/drafts?select=id`,{headers:h})||[];
for(const d of drafts){await fetch(`${API}/drafts/${d.id}`,{method:'DELETE',headers:h});}
console.log(`deleted ${drafts.length} drafts`);

const tickets=await j(`${API}/tickets?select=id`,{headers:h})||[];
for(const t of tickets){await fetch(`${API}/tickets/${t.id}`,{method:'PATCH',headers:h,body:JSON.stringify({status:'open',category:null,urgency:null,sentiment:null})});}
console.log(`reset ${tickets.length} tickets to open`);
console.log('Done.');
