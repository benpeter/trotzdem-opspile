// opspile for Trotzdem: threads that wait for us become tasks. It only reads: whoami and list_threads are the only tools it calls.
const SERVER = 'https://pile.aemstatus.net/mcp';
const PROTOCOL = '2025-06-18';
const READS = ['whoami', 'list_threads'];
const DAY = 24 * 60 * 60_000;
const PAGE = 50;
const PAGES = 20;

// The answer to a call, as JSON or as an event stream.
function answerIn(res, id) {
  if (!/event-stream/.test(res.headers['content-type'] ?? '')) return res.json();
  const events = res.body.split(/\r?\n\r?\n/).map((e) => e.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('\n')).filter(Boolean);
  return events.map((e) => JSON.parse(e)).find((x) => x.id === id);
}

async function connect(request) {
  let session = null;
  let last = 0;
  const post = (body, version) => request(SERVER, {
    method: 'POST', body,
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(version && { 'mcp-protocol-version': version }), ...(session && { 'mcp-session-id': session }) },
  });
  let version = null;
  const call = async (method, params) => {
    const id = ++last;
    const res = await post({ jsonrpc: '2.0', id, method, params }, version);
    if (!res.ok) throw new Error(`opspile answered with an error (${res.status})`);
    session ??= res.headers['mcp-session-id'] ?? null;
    const answer = answerIn(res, id);
    if (!answer || answer.error) throw new Error(`opspile: ${answer?.error?.message ?? 'no answer'}`);
    return answer.result;
  };
  ({ protocolVersion: version } = await call('initialize', { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: 'Trotzdem', version: '1' } }));
  await post({ jsonrpc: '2.0', method: 'notifications/initialized' }, version);
  return async (name, args = {}) => {
    if (!READS.includes(name)) throw new Error(`${name} is not a tool this plugin may call`);
    const r = await call('tools/call', { name, arguments: args });
    const text = r.content?.find((c) => c.type === 'text')?.text;
    if (r.isError) throw new Error(`opspile: ${text ?? 'an error'}`);
    return r.structuredContent ?? JSON.parse(text);
  };
}

async function threads(tool, args) {
  const all = [];
  for (let i = 0; i < PAGES; i += 1) {
    const { threads: page } = await tool('list_threads', { ...args, limit: PAGE, offset: i * PAGE });
    all.push(...page);
    if (page.length < PAGE) return all;
  }
  return all;
}

const who = (settings) => (settings.who === 'mentions' ? { mentions_me: true } : { involves_me: true });
const ago = (now, days) => new Date(Date.parse(now) - days * DAY).toISOString();
// A thread that someone writes in again is a new request. The task that is there already stays the only one for it.
const idOf = (t) => `${t.last_activity} ${t.thread}`;

export async function news({ request, settings, allowed, now }) {
  const tool = await connect(request);
  const list = await threads(tool, { ...who(settings), waiting_on: ['us'], resolved: false, since: ago(now, 30), ...(!settings.alerts && { type: ['conversation'] }) });
  const special = { top3: settings.special === 'top3' && allowed.top3, pin: settings.special === 'pin' && allowed.pins };
  return {
    items: list.filter((t) => t.link && (!settings.teams.length || settings.teams.includes(t.team))).map((t) => {
      const [customer, urgency] = [settings.customers[t.customer] ?? {}, settings.urgency[t.urgency] ?? {}];
      return {
        id: idOf(t), url: t.link, name: t.customer ?? t.channel, title: t.title, lead: t.kind === 'question' ? 'Answer' : null, at: t.last_activity,
        set: { ...customer, ...urgency, tags: [...(customer.tags ?? []), ...(urgency.tags ?? [])], ...(t.urgency === 'critical' && special) },
      };
    }),
  };
}

const WAITS = { customer: 'waits for the customer', vendor: 'waits for a vendor', nobody: 'nobody has to do anything' };
// Each id has the time of the thread's last message then, so all of them are among the threads active since the oldest.
export async function state({ request, ids }) {
  const tool = await connect(request);
  const since = new Date(Math.min(...ids.map((id) => Date.parse(id.slice(0, id.indexOf(' '))))) - 1000).toISOString();
  const now = new Map((await threads(tool, { involves_me: true, since })).map((t) => [t.thread, t]));
  return {
    gone: ids.flatMap((id) => {
      const t = now.get(id.slice(id.indexOf(' ') + 1));
      const word = t?.resolved ? 'resolved' : WAITS[t?.waiting_on];
      return word ? [{ id, word }] : [];
    }),
  };
}

export async function options({ request, name, now }) {
  const tool = await connect(request);
  if (name === 'teams') return (await tool('whoami')).teams.map((t) => ({ value: t.slug, label: t.name }));
  const list = await threads(tool, { involves_me: true, since: ago(now, 90) });
  return [...new Set(list.map((t) => t.customer).filter(Boolean))].sort().map((c) => ({ value: c, label: c }));
}
