export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  APP_PASSWORD: string; // senha do app (secret)
  N8N_KEY: string; // chave que o n8n usa para falar com o Connect Cell (secret)
  N8N_SEND_URL: string; // webhook do n8n que envia mensagens pelo WhatsApp
}

const MODES = ['auto', 'human', 'off'];
const STAGES = ['novo', 'atendimento', 'orcamento', 'reservado', 'fechado'];
const SENDERS = ['c', 'me', 'bot', 'sys'];

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

function safeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const bearer = (req: Request) => (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
const isApp = (req: Request, env: Env) => safeEqual(bearer(req), env.APP_PASSWORD || '');
const isN8n = (req: Request, env: Env) => safeEqual(req.headers.get('x-api-key') || '', env.N8N_KEY || '');

const cleanPhone = (p: unknown) => String(p ?? '').replace(/\D/g, '');

async function getSetting(env: Env, key: string, fallback = ''): Promise<string> {
  const r = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first<{ value: string }>();
  return r ? r.value : fallback;
}

/* Cria o contato se não existir. Contato novo entra no modo padrão (por segurança, "off"). */
async function ensureContact(env: Env, phone: string, name: string, now: number) {
  const mode = (await getSetting(env, 'default_mode', 'off')) === 'auto' ? 'auto' : 'off';
  await env.DB.prepare(
    'INSERT INTO contacts (phone, name, mode, created_at, last_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(phone) DO NOTHING',
  ).bind(phone, name, mode, now, now).run();
  if (name) await env.DB.prepare("UPDATE contacts SET name = ? WHERE phone = ? AND name = ''").bind(name, phone).run();
}

async function addMessage(env: Env, phone: string, sender: string, body: string, extId: string | null, now: number): Promise<boolean> {
  const res = await env.DB.prepare(
    'INSERT INTO messages (phone, sender, body, ext_id, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING',
  ).bind(phone, sender, body, extId, now).run();
  return (res.meta.changes ?? 0) > 0;
}

async function readBody(req: Request): Promise<Record<string, any>> {
  try { return (await req.json()) as Record<string, any>; } catch { return {}; }
}

async function listConversations(env: Env) {
  const contacts = await env.DB.prepare('SELECT * FROM contacts ORDER BY last_at DESC LIMIT 300').all();
  const last = await env.DB.prepare(
    'SELECT m.phone, m.sender, m.body, m.created_at FROM messages m JOIN (SELECT phone, MAX(id) AS id FROM messages GROUP BY phone) x ON x.id = m.id',
  ).all<{ phone: string; sender: string; body: string; created_at: number }>();
  const lastBy = new Map(last.results.map((m) => [m.phone, m]));
  const dayMs = 86400000;
  const start = Date.now() - 6 * dayMs;
  const week = await env.DB.prepare('SELECT created_at FROM contacts WHERE created_at >= ?').bind(start - dayMs).all<{ created_at: number }>();
  const days = [0, 0, 0, 0, 0, 0, 0];
  for (const c of week.results) {
    const idx = 6 - Math.floor((Date.now() - c.created_at) / dayMs);
    if (idx >= 0 && idx <= 6) days[idx]++;
  }
  return {
    contacts: contacts.results.map((c: any) => ({ ...c, last: lastBy.get(c.phone) || null })),
    week: days,
    settings: {
      default_mode: await getSetting(env, 'default_mode', 'off'),
      promo: (await getSetting(env, 'promo', '1')) === '1',
      hours: await getSetting(env, 'hours', '09:00 às 19:00'),
    },
  };
}

async function handleN8n(req: Request, env: Env, url: URL): Promise<Response> {
  const now = Date.now();
  // POST /api/n8n/ingest  { phone, name, text, from, ext_id }
  if (url.pathname === '/api/n8n/ingest' && req.method === 'POST') {
    const b = await readBody(req);
    const phone = cleanPhone(b.phone);
    const from = SENDERS.includes(b.from) ? b.from : 'c';
    const text = String(b.text ?? '').slice(0, 4000);
    if (!phone || !text) return json({ error: 'phone e text são obrigatórios' }, 400);
    await ensureContact(env, phone, String(b.name ?? '').slice(0, 120), now);
    const added = await addMessage(env, phone, from, text, b.ext_id ? String(b.ext_id) : null, now);
    if (added) {
      if (from === 'c') {
        await env.DB.prepare("UPDATE contacts SET unread = unread + 1, last_at = ?, stage = CASE WHEN stage = 'novo' THEN 'atendimento' ELSE stage END WHERE phone = ?").bind(now, phone).run();
      } else {
        await env.DB.prepare('UPDATE contacts SET last_at = ? WHERE phone = ?').bind(now, phone).run();
      }
    }
    const c = await env.DB.prepare('SELECT phone, name, brand, item, stage, mode FROM contacts WHERE phone = ?').bind(phone).first();
    const hours = await getSetting(env, 'hours', '09:00 às 19:00');
    const promo = (await getSetting(env, 'promo', '1')) === '1';
    return json({ ok: true, duplicate: !added, contact: c, settings: { hours, promo } });
  }
  // POST /api/n8n/lead { phone, brand, item, stage }  (usado pela ferramenta do agente)
  if (url.pathname === '/api/n8n/lead' && req.method === 'POST') {
    const b = await readBody(req);
    const phone = cleanPhone(b.phone);
    if (!phone) return json({ error: 'phone é obrigatório' }, 400);
    await ensureContact(env, phone, '', now);
    if (b.brand) await env.DB.prepare('UPDATE contacts SET brand = ? WHERE phone = ?').bind(String(b.brand).slice(0, 40), phone).run();
    if (b.item) await env.DB.prepare('UPDATE contacts SET item = ? WHERE phone = ?').bind(String(b.item).slice(0, 120), phone).run();
    if (STAGES.includes(b.stage)) await env.DB.prepare('UPDATE contacts SET stage = ? WHERE phone = ?').bind(b.stage, phone).run();
    return json({ ok: true });
  }
  return json({ error: 'not found' }, 404);
}

async function handleApp(req: Request, env: Env, url: URL): Promise<Response> {
  const now = Date.now();
  const p = url.pathname;
  if (p === '/api/conversations' && req.method === 'GET') return json(await listConversations(env));

  const m = p.match(/^\/api\/conversations\/(\d+)(?:\/(messages|read|mode|stage|send))?$/);
  if (m) {
    const phone = m[1];
    const action = m[2];
    if (!action && req.method === 'GET') {
      const c = await env.DB.prepare('SELECT * FROM contacts WHERE phone = ?').bind(phone).first();
      return c ? json(c) : json({ error: 'not found' }, 404);
    }
    if (action === 'messages' && req.method === 'GET') {
      const after = Number(url.searchParams.get('after') || 0);
      const r = await env.DB.prepare('SELECT id, sender, body, created_at FROM messages WHERE phone = ? AND id > ? ORDER BY id ASC LIMIT 500').bind(phone, after).all();
      return json({ messages: r.results });
    }
    if (action === 'read' && req.method === 'POST') {
      await env.DB.prepare('UPDATE contacts SET unread = 0 WHERE phone = ?').bind(phone).run();
      return json({ ok: true });
    }
    if (action === 'mode' && req.method === 'POST') {
      const b = await readBody(req);
      if (!MODES.includes(b.mode)) return json({ error: 'modo inválido' }, 400);
      await env.DB.prepare('UPDATE contacts SET mode = ? WHERE phone = ?').bind(b.mode, phone).run();
      const txt = { auto: 'Atendimento automático ligado', human: 'Atendente assumiu a conversa', off: 'Atendimento desligado nesta conversa' }[b.mode as 'auto' | 'human' | 'off'];
      await addMessage(env, phone, 'sys', txt, null, now);
      return json({ ok: true });
    }
    if (action === 'stage' && req.method === 'POST') {
      const b = await readBody(req);
      if (!STAGES.includes(b.stage)) return json({ error: 'etapa inválida' }, 400);
      await env.DB.prepare('UPDATE contacts SET stage = ? WHERE phone = ?').bind(b.stage, phone).run();
      return json({ ok: true });
    }
    if (action === 'send' && req.method === 'POST') {
      const b = await readBody(req);
      const text = String(b.text ?? '').trim().slice(0, 4000);
      if (!text) return json({ error: 'mensagem vazia' }, 400);
      if (!env.N8N_SEND_URL) return json({ error: 'Envio ainda não configurado (N8N_SEND_URL)' }, 503);
      const c = await env.DB.prepare('SELECT mode FROM contacts WHERE phone = ?').bind(phone).first<{ mode: string }>();
      if (!c) return json({ error: 'contato não encontrado' }, 404);
      let r: Response;
      try {
        r = await fetch(env.N8N_SEND_URL, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-api-key': env.N8N_KEY },
          body: JSON.stringify({ phone, text }),
        });
      } catch {
        return json({ error: 'Não consegui falar com o n8n' }, 502);
      }
      if (!r.ok) return json({ error: `n8n respondeu ${r.status}` }, 502);
      // Atendente respondeu: assume a conversa e pausa o agente
      if (c.mode === 'auto') {
        await env.DB.prepare("UPDATE contacts SET mode = 'human' WHERE phone = ?").bind(phone).run();
        await addMessage(env, phone, 'sys', 'Atendente assumiu a conversa', null, now);
      }
      await addMessage(env, phone, 'me', text, null, now + 1);
      await env.DB.prepare("UPDATE contacts SET last_at = ?, stage = CASE WHEN stage = 'novo' THEN 'atendimento' ELSE stage END WHERE phone = ?").bind(now + 1, phone).run();
      return json({ ok: true });
    }
  }

  if (p === '/api/settings' && req.method === 'POST') {
    const b = await readBody(req);
    if (b.default_mode === 'auto' || b.default_mode === 'off') await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('default_mode', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(b.default_mode).run();
    if (typeof b.promo === 'boolean') await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('promo', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(b.promo ? '1' : '0').run();
    return json({ ok: true });
  }
  return json({ error: 'not found' }, 404);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      if (url.pathname === '/api/login' && req.method === 'POST') {
        const b = await readBody(req);
        return safeEqual(String(b.password ?? ''), env.APP_PASSWORD || '') ? json({ ok: true }) : json({ error: 'Senha incorreta' }, 401);
      }
      if (url.pathname.startsWith('/api/n8n/')) {
        if (!isN8n(req, env)) return json({ error: 'unauthorized' }, 401);
        return await handleN8n(req, env, url);
      }
      if (!isApp(req, env)) return json({ error: 'unauthorized' }, 401);
      return await handleApp(req, env, url);
    } catch (e) {
      return json({ error: 'erro interno', detail: String((e as Error).message || e) }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
