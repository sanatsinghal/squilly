// Squilly — provision schema + seed demo data in Butterbase via MCP.
// Idempotent-ish: manage_schema apply is a migration; seeding may duplicate if re-run.
// Usage: node scripts/setup-db.mjs [--schema-only | --seed-only]
import fs from 'node:fs';

const ENDPOINT = 'https://api.butterbase.ai/mcp';

function envVal(key) {
  if (process.env[key]) return process.env[key];
  const env = fs.readFileSync(new URL('../.env.local', import.meta.url), 'utf8');
  const m = env.match(new RegExp(`^${key}=(.+)$`, 'm'));
  return m ? m[1].split('#')[0].trim() : undefined;
}

const KEY = envVal('BUTTERBASE_SERVICE_KEY');
const APP_ID = envVal('BUTTERBASE_APP_ID');
let sessionId = null;

function parseSSE(text) {
  const data = text.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).trim());
  return data.length ? JSON.parse(data.join('')) : (text ? JSON.parse(text) : null);
}
async function rpc(method, params, isNotification = false) {
  const body = { jsonrpc: '2.0', method };
  if (params !== undefined) body.params = params;
  if (!isNotification) body.id = Math.floor(Math.random() * 1e6);
  const headers = { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
  if (sessionId) headers['Mcp-Session-Id'] = sessionId;
  const res = await fetch(ENDPOINT, { method: 'POST', headers, body: JSON.stringify(body) });
  const sid = res.headers.get('mcp-session-id'); if (sid) sessionId = sid;
  if (isNotification) return null;
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text}`);
  return parseSSE(text);
}
async function call(name, args) {
  const r = await rpc('tools/call', { name, arguments: args });
  const txt = r.result?.content?.[0]?.text ?? JSON.stringify(r.result ?? r);
  return txt;
}
async function handshake() {
  await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'squilly-setup', version: '0.1.0' } });
  await rpc('notifications/initialized', undefined, true);
}

const schema = {
  tables: {
    customers: {
      columns: {
        id: { type: 'uuid', primaryKey: true, default: 'gen_random_uuid()' },
        name: { type: 'text', nullable: false },
        email: { type: 'text', unique: true, nullable: false },
        plan: { type: 'text', default: "'free'" },
        created_at: { type: 'timestamptz', default: 'now()' },
      },
    },
    tickets: {
      columns: {
        id: { type: 'uuid', primaryKey: true, default: 'gen_random_uuid()' },
        customer_id: { type: 'uuid', references: 'customers.id', nullable: true },
        subject: { type: 'text', nullable: false },
        body: { type: 'text', nullable: false },
        channel: { type: 'text', default: "'email'" },
        status: { type: 'text', default: "'open'" },        // open | awaiting_review | resolved
        category: { type: 'text', nullable: true },
        urgency: { type: 'text', nullable: true },
        sentiment: { type: 'text', nullable: true },
        created_at: { type: 'timestamptz', default: 'now()' },
      },
    },
    drafts: {
      columns: {
        id: { type: 'uuid', primaryKey: true, default: 'gen_random_uuid()' },
        ticket_id: { type: 'uuid', references: { table: 'tickets', column: 'id', onDelete: 'CASCADE' }, nullable: false },
        draft_reply: { type: 'text', nullable: false },
        confidence: { type: 'real', nullable: true },
        needs_human: { type: 'boolean', default: 'true' },
        notes: { type: 'text', nullable: true },
        cited_kb: { type: 'jsonb', nullable: true },
        model: { type: 'text', nullable: true },
        status: { type: 'text', default: "'pending'" },      // pending | edited | sent
        created_at: { type: 'timestamptz', default: 'now()' },
      },
    },
    kb_articles: {
      columns: {
        id: { type: 'uuid', primaryKey: true, default: 'gen_random_uuid()' },
        title: { type: 'text', nullable: false },
        body: { type: 'text', nullable: false },
        category: { type: 'text', nullable: true },
        created_at: { type: 'timestamptz', default: 'now()' },
      },
    },
  },
};

async function applySchema() {
  console.log('Applying schema...');
  console.log(await call('manage_schema', { app_id: APP_ID, action: 'apply', schema }));
}

async function seed() {
  console.log('\nSeeding customers...');
  const customers = [
    { name: 'Maria Gonzalez', email: 'maria@northwind.co', plan: 'pro' },
    { name: 'James Okafor', email: 'james.okafor@gmail.com', plan: 'free' },
    { name: 'Priya Patel', email: 'priya@acmelabs.io', plan: 'enterprise' },
  ];
  console.log(await call('seed_database', { app_id: APP_ID, table: 'customers', rows: customers }));

  console.log('\nSeeding kb_articles...');
  const kb = [
    { title: 'Refund policy', category: 'billing', body: 'Refunds are available within 30 days of purchase. Duplicate charges are always refunded in full. Refunds post to the original payment method within 5–7 business days. Agents can initiate a refund from the Billing tab; no manager approval is needed under $200.' },
    { title: 'Resetting your password', category: 'account', body: 'Users can reset their password from the login screen via "Forgot password". The reset link expires after 1 hour. If the email does not arrive, check spam and confirm the account email. Agents cannot see or set passwords.' },
    { title: 'Shipping times and tracking', category: 'shipping', body: 'Standard shipping is 5–7 business days; expedited is 2 business days. Tracking numbers are emailed when the order ships. Delays past 10 business days qualify for a free reship or refund.' },
    { title: 'Supported integrations', category: 'technical', body: 'We integrate with Slack, Gmail, and Google Calendar. OAuth connection is required. If a sync fails, disconnecting and reconnecting the integration resolves most token errors.' },
    { title: 'Cancelling a subscription', category: 'billing', body: 'Subscriptions can be cancelled anytime from Settings → Billing. Cancellation takes effect at the end of the current billing period; no proration. Enterprise plans require 30 days notice per contract.' },
  ];
  console.log(await call('seed_database', { app_id: APP_ID, table: 'kb_articles', rows: kb }));

  // fetch customer ids to attach tickets
  console.log('\nFetching customer ids...');
  const rowsTxt = await call('select_rows', { app_id: APP_ID, table: 'customers', select: 'id,email' });
  console.log(rowsTxt);
  const parsed = JSON.parse(rowsTxt);
  const rows = parsed.rows || parsed.data || parsed;
  const byEmail = Object.fromEntries(rows.map(r => [r.email, r.id]));

  console.log('\nSeeding tickets...');
  const tickets = [
    { customer_id: byEmail['maria@northwind.co'], subject: 'Charged twice for order #4821', channel: 'email', status: 'open',
      body: 'I was charged twice for my order #4821 and I am really frustrated. I see two identical charges of $129.00 on my card. Please fix this ASAP.' },
    { customer_id: byEmail['james.okafor@gmail.com'], subject: 'Can\'t log in', channel: 'chat', status: 'open',
      body: 'Hi, I forgot my password and the reset email never arrives. Can you help me get back into my account?' },
    { customer_id: byEmail['priya@acmelabs.io'], subject: 'Where is my order?', channel: 'email', status: 'open',
      body: 'My order shipped 11 business days ago and tracking has not updated. When will it arrive? This is for an event next week.' },
    { customer_id: byEmail['james.okafor@gmail.com'], subject: 'Slack integration keeps disconnecting', channel: 'web', status: 'open',
      body: 'The Slack integration disconnects every few hours and I have to reconnect. Is there a fix?' },
  ];
  console.log(await call('seed_database', { app_id: APP_ID, table: 'tickets', rows: tickets }));
}

async function main() {
  if (!KEY || !APP_ID) throw new Error('Missing BUTTERBASE_SERVICE_KEY or BUTTERBASE_APP_ID');
  await handshake();
  const mode = process.argv[2];
  if (mode !== '--seed-only') await applySchema();
  if (mode !== '--schema-only') await seed();
  console.log('\nDone.');
}
main().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
