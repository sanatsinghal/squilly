// Squilly — minimal Butterbase MCP client over streamable HTTP.
// Usage:
//   node scripts/bb.mjs list                         # enumerate all tools
//   node scripts/bb.mjs call <toolName> '<jsonArgs>' # call a tool
// Reads BUTTERBASE_SERVICE_KEY from env or ../.env.local
import fs from 'node:fs';

const ENDPOINT = 'https://api.butterbase.ai/mcp';

function loadKey() {
  if (process.env.BUTTERBASE_SERVICE_KEY) return process.env.BUTTERBASE_SERVICE_KEY;
  try {
    const env = fs.readFileSync(new URL('../.env.local', import.meta.url), 'utf8');
    const m = env.match(/^BUTTERBASE_SERVICE_KEY=(.+)$/m);
    if (m) return m[1].split('#')[0].trim();
  } catch {}
  throw new Error('BUTTERBASE_SERVICE_KEY not found in env or .env.local');
}

const KEY = loadKey();
let sessionId = null;

function parseSSE(text) {
  const data = text.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).trim());
  if (!data.length) return text ? JSON.parse(text) : null;
  return JSON.parse(data.join(''));
}

async function rpc(method, params, isNotification = false) {
  const body = { jsonrpc: '2.0', method };
  if (params !== undefined) body.params = params;
  if (!isNotification) body.id = Math.floor(Math.random() * 1e6);
  const headers = {
    Authorization: `Bearer ${KEY}`,
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  };
  if (sessionId) headers['Mcp-Session-Id'] = sessionId;
  const res = await fetch(ENDPOINT, { method: 'POST', headers, body: JSON.stringify(body) });
  const sid = res.headers.get('mcp-session-id');
  if (sid) sessionId = sid;
  if (isNotification) return null;
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text}`);
  return parseSSE(text);
}

async function handshake() {
  await rpc('initialize', {
    protocolVersion: '2024-11-05',
    capabilities: {},
    clientInfo: { name: 'squilly-setup', version: '0.1.0' },
  });
  await rpc('notifications/initialized', undefined, true);
}

async function main() {
  const [, , cmd, name, argsJson] = process.argv;
  await handshake();

  if (cmd === 'list') {
    const r = await rpc('tools/list', {});
    const tools = r.result?.tools || [];
    for (const t of tools) {
      const props = t.inputSchema?.properties ? Object.keys(t.inputSchema.properties) : [];
      const req = t.inputSchema?.required || [];
      console.log(`\n### ${t.name}`);
      console.log((t.description || '').split('\n')[0]);
      console.log(`params: [${props.join(', ')}]  required: [${req.join(', ')}]`);
    }
    console.log(`\n=== ${tools.length} tools ===`);
  } else if (cmd === 'schema') {
    // print full input schema for one tool
    const r = await rpc('tools/list', {});
    const t = (r.result?.tools || []).find(x => x.name === name);
    console.log(JSON.stringify(t?.inputSchema ?? { error: 'not found' }, null, 2));
  } else if (cmd === 'call') {
    const args = argsJson ? JSON.parse(argsJson) : {};
    const r = await rpc('tools/call', { name, arguments: args });
    console.log(JSON.stringify(r.result ?? r, null, 2));
  } else {
    console.log('usage: node scripts/bb.mjs list | schema <tool> | call <tool> \'<jsonArgs>\'');
  }
}

main().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
