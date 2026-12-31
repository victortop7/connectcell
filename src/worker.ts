import { handleCrm, listStages, stageExists } from './crm';
import { setStage, logStage, onMessage, advanceFunnels, autoQueue, enterFlowUp } from './funis';
import { loadFees, saveFees, parcela, handlePerfil } from './perfil';
import { handleSpecs, productPage } from './aparelho';
import { organizeStage, organizeBacklog, iaReady, runBg, setCtx } from './ia-etapas';
import { handleUpload, servePublicFile, sendFile, mediaLink, typeOf, LABEL } from './midia';
export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  APP_PASSWORD: string; // senha do app (secret)
  N8N_KEY: string; // chave que o n8n usa para falar com o Connect Cell (secret)
  N8N_SEND_URL: string; // webhook do n8n que envia mensagens pelo WhatsApp
  ANTHROPIC_API_KEY?: string; // chave da Anthropic para a IA que organiza as etapas (secret, opcional)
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

async function addMessage(env: Env, phone: string, sender: string, body: string, extId: string | null, now: number, media: { type: string; name?: string; fileId?: string } = { type: 'texto' }): Promise<boolean> {
  const res = await env.DB.prepare(
    'INSERT INTO messages (phone, sender, body, ext_id, created_at, type, file_name, file_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING',
  ).bind(phone, sender, body, extId, now, media.type, media.name ?? '', media.fileId ?? null).run();
  return (res.meta.changes ?? 0) > 0;
}

const COLOR_EMOJI: Record<string, string> = { branco: '⚪', preto: '⚫', azul: '🔵', roxo: '🟣', verde: '🟢', cinza: '🔘', laranja: '🟠', amarelo: '💛', rosa: '🌸', dourado: '🟡', prata: '⚪', vermelho: '🔴' };

const brl = (n: number) => 'R$' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

interface Product { id: number; category: string; brand: string; name: string; spec: string; colors: string; price: number; inst10: number | null; inst12: number | null; active: number; updated_at: number }

/* Parcelas mostradas no cartão de orçamento (só as que têm taxa definida ou valor digitado no aparelho) */
const SHOW_INST = [10, 12, 18];

function installments(p: Product, fees: Record<number, number>) {
  const calc = (n: number) => {
    const manual = n === 10 ? p.inst10 : n === 12 ? p.inst12 : null;
    if (manual != null) return manual;
    return fees[n] > 0 ? parcela(p.price, n, fees[n]) : null;
  };
  return { i10: calc(10), i12: calc(12), i18: calc(18) };
}

/* Card de orçamento no mesmo formato que a loja já manda no WhatsApp. Pagamento: Pix ou cartão à vista, ou cartão parcelado com a taxa do cliente. */
function productCard(p: Product, fees: Record<number, number>): string {
  const inst = installments(p, fees);
  const icon = p.category === 'tablet' ? '💻' : '📲';
  const colors = p.colors
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean)
    .map((c) => (COLOR_EMOJI[c.toLowerCase()] || '') + c)
    .join(' / ');
  const lines = [`${icon} ${p.name}${p.spec ? ' - ' + p.spec : ''}`];
  if (colors) lines.push('Cores: ' + colors);
  for (const n of SHOW_INST) {
    const v = n === 10 ? inst.i10 : n === 12 ? inst.i12 : inst.i18;
    if (v) lines.push(`💳 ${n}x de ` + brl(v));
  }
  lines.push('💰 À vista: ' + brl(p.price) + ' (PIX ou cartão à vista)');
  return lines.join('\n');
}

async function feeSettings(env: Env) {
  return loadFees(env);
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
};

function cleanProduct(b: Record<string, any>) {
  return {
    category: b.category === 'tablet' ? 'tablet' : 'celular',
    brand: String(b.brand ?? '').slice(0, 40),
    name: String(b.name ?? '').trim().slice(0, 120),
    spec: String(b.spec ?? '').trim().slice(0, 60),
    colors: String(b.colors ?? '').slice(0, 120),
    price: num(b.price),
    inst10: num(b.inst10),
    inst12: num(b.inst12),
    active: b.active === 0 || b.active === false ? 0 : 1,
  };
}

/* Depois que o atendente envia algo: assume a conversa, pausa o agente e anda o funil */
async function afterSend(env: Env, phone: string, mode: string, text: string, extId: string | null, now: number, media?: { type: string; name?: string; fileId?: string }) {
  if (mode === 'auto') {
    await env.DB.prepare("UPDATE contacts SET mode = 'human' WHERE phone = ?").bind(phone).run();
    await addMessage(env, phone, 'sys', 'Atendente assumiu a conversa', null, now);
  }
  await addMessage(env, phone, 'me', text, extId, now + 1, media);
  await onMessage(env, phone, false, now + 1);
  const was = await env.DB.prepare('SELECT stage FROM contacts WHERE phone = ?').bind(phone).first<{ stage: string }>();
  await env.DB.prepare("UPDATE contacts SET last_at = ?, stage = CASE WHEN stage = 'novo' THEN 'atendimento' ELSE stage END WHERE phone = ?").bind(now + 1, phone).run();
  if (was?.stage === 'novo') await logStage(env, phone, 'novo', 'atendimento', now + 1, 'atendente respondeu');
  runBg(organizeStage(env, phone));
}

async function readBody(req: Request): Promise<Record<string, any>> {
  try { return (await req.json()) as Record<string, any>; } catch { return {}; }
}

async function listConversations(env: Env) {
  const contacts = await env.DB.prepare('SELECT * FROM contacts ORDER BY last_at DESC LIMIT 300').all();
  const last = await env.DB.prepare(
    'SELECT m.phone, m.sender, m.body, m.created_at FROM messages m JOIN (SELECT phone, MAX(id) AS id FROM messages WHERE sender != \'sys\' GROUP BY phone) x ON x.id = m.id',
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
    stages: await listStages(env),
    tasks_due: (await env.DB.prepare('SELECT COUNT(*) AS n FROM tasks WHERE done = 0 AND date <= ?').bind(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date())).first<{ n: number }>())?.n ?? 0,
    next_tasks: (await env.DB.prepare('SELECT phone, MIN(date) AS date FROM tasks WHERE done = 0 GROUP BY phone').all()).results,
    settings: {
      default_mode: await getSetting(env, 'default_mode', 'off'),
      promo: (await getSetting(env, 'promo', '1')) === '1',
      ia_etapas: await iaReady(env),
      ad_triggers: await getSetting(env, 'ad_triggers', AD_DEFAULT),
      hours: await getSetting(env, 'hours', '09:00 às 19:00'),
      store_whatsapp: await getSetting(env, 'store_whatsapp', ''),
      fee10_pct: await getSetting(env, 'fee10_pct', ''),
      fee12_pct: await getSetting(env, 'fee12_pct', ''),
      fees: await loadFees(env),
    },
  };
}

const AD_DEFAULT = 'Quero saber o valor desse modelo\nQuero aproveitar essa oferta\nQuero simular parcelamento\nQuero ver outros modelos\nTem pronta entrega?';
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
async function adTriggers(env: Env): Promise<string[]> {
  return (await getSetting(env, 'ad_triggers', AD_DEFAULT)).split(/\r?\n/).map(norm).filter(Boolean);
}

async function handleN8n(req: Request, env: Env, url: URL): Promise<Response> {
  const now = Date.now();
  // POST /api/n8n/ingest  { phone, name, text, from, ext_id }
  if (url.pathname === '/api/n8n/ingest' && req.method === 'POST') {
    const b = await readBody(req);
    const phone = cleanPhone(b.phone);
    const from = SENDERS.includes(b.from) ? b.from : 'c';
    let text = String(b.text ?? '').slice(0, 4000);
    const type = typeOf(b.type);
    // mídia sem legenda chega como [AudioMessage]: troca por [Áudio]
    if (type !== 'texto' && (!text || /^\[\w+\]$/.test(text))) text = `[${LABEL[type]}]`;
    if (!phone || !text) return json({ error: 'phone e text são obrigatórios' }, 400);
    await ensureContact(env, phone, String(b.name ?? '').slice(0, 120), now);
    // o lead só sai de Novo contato quando RESPONDE à saudação (já existe mensagem nossa na conversa)
    const hadReply = from === 'c' && !!(await env.DB.prepare("SELECT 1 AS x FROM messages WHERE phone = ? AND sender IN ('bot', 'me') LIMIT 1").bind(phone).first());
    const added = await addMessage(env, phone, from, text, b.ext_id ? String(b.ext_id) : null, now, { type, name: String(b.file_name ?? '').slice(0, 120) });
    if (b.origin === 'anuncio') await env.DB.prepare("UPDATE contacts SET origin = 'anuncio' WHERE phone = ? AND origin = ''").bind(phone).run();
    if (added) {
      if (from !== 'sys') await onMessage(env, phone, from === 'c', now);
      if (from === 'c') {
        const was = hadReply ? await env.DB.prepare('SELECT stage FROM contacts WHERE phone = ?').bind(phone).first<{ stage: string }>() : null;
        await env.DB.prepare("UPDATE contacts SET status = 'aberto', unread = unread + 1, last_at = ?, stage = CASE WHEN stage = 'novo' AND ? = 1 THEN 'atendimento' ELSE stage END WHERE phone = ?").bind(now, hadReply ? 1 : 0, phone).run();
        if (was?.stage === 'novo') await logStage(env, phone, 'novo', 'atendimento', now, 'cliente respondeu');
      } else {
        await env.DB.prepare('UPDATE contacts SET last_at = ? WHERE phone = ?').bind(now, phone).run();
      }
      if (from !== 'sys') runBg(organizeStage(env, phone));
    }
    const c = await env.DB.prepare('SELECT phone, name, brand, item, stage, mode, created_at, origin FROM contacts WHERE phone = ?').bind(phone).first<any>();
    const hours = await getSetting(env, 'hours', '09:00 às 19:00');
    const promo = (await getSetting(env, 'promo', '1')) === '1';
    const g = await env.DB.prepare("SELECT 1 AS x FROM messages WHERE phone = ? AND sender IN ('bot', 'me') LIMIT 1").bind(phone).first();
    // saudação: só UMA execução do n8n pode mandar. Se chegar outra mensagem enquanto a saudação sai, ela não dispara a IA.
    let greeted = !!g, pending = false, skip = false;
    // a saudação é só para quem veio de anúncio: marcado pelo WhatsApp como anúncio ou primeira mensagem igual a um gatilho
    const isAd = c?.origin === 'anuncio' || b.origin === 'anuncio' || (await adTriggers(env)).some((t) => norm(text).includes(t));
    if (!greeted && from === 'c' && added && !isAd) skip = true;
    if (!greeted && from === 'c' && added && isAd) {
      const claim = await env.DB.prepare('UPDATE contacts SET greet_claim = ? WHERE phone = ? AND (greet_claim IS NULL OR greet_claim < ?)').bind(now, phone, now - 180000).run();
      if (!(claim.meta.changes ?? 0)) { greeted = true; pending = true; }
    }
    // últimas mensagens: o agente vê a saudação, os follow-ups e o que o cliente falou antes (as respostas 1, 2 e 3 do último follow-up fazem sentido)
    const rec = await env.DB.prepare("SELECT sender, body FROM messages WHERE phone = ? AND sender != 'sys' ORDER BY id DESC LIMIT 8").bind(phone).all<{ sender: string; body: string }>();
    const recent = rec.results.reverse().map((m) => (m.sender === 'c' ? 'Cliente: ' : 'Atendimento: ') + m.body.slice(0, 400)).join('\n');
    return json({ ok: true, duplicate: !added, greeted, greeting_pending: pending, skip_greeting: skip, recent, contact: c, settings: { hours, promo } });
  }
  // POST /api/n8n/lead { phone, brand, item, stage }  (usado pela ferramenta do agente)
  if (url.pathname === '/api/n8n/lead' && req.method === 'POST') {
    const b = await readBody(req);
    const phone = cleanPhone(b.phone);
    if (!phone) return json({ error: 'phone é obrigatório' }, 400);
    await ensureContact(env, phone, '', now);
    if (b.brand) await env.DB.prepare('UPDATE contacts SET brand = ? WHERE phone = ?').bind(String(b.brand).slice(0, 40), phone).run();
    if (b.item) await env.DB.prepare('UPDATE contacts SET item = ? WHERE phone = ?').bind(String(b.item).slice(0, 120), phone).run();
    if (STAGES.includes(b.stage)) {
      await setStage(env, phone, b.stage, now);
    }
    return json({ ok: true });
  }
  // GET /api/n8n/catalog  -> tabela de preços já formatada para o agente
  if (url.pathname === '/api/n8n/catalog' && req.method === 'GET') {
    const fees = await feeSettings(env);
    const r = await env.DB.prepare('SELECT * FROM products WHERE active = 1 AND price > 0 ORDER BY category, brand, name, price').all<Product>();
    if (!r.results.length) return json({ count: 0, text: 'TABELA DE PREÇOS VAZIA: não informe valores, diga que um vendedor vai passar o orçamento.' });
    const text = r.results.map((p) => productCard(p, fees)).join('\n\n---\n\n');
    return json({ count: r.results.length, text });
  }
  // GET /api/n8n/followups -> quem está há mais de 1h sem responder o orçamento (marca como enviado)
  if (url.pathname === '/api/n8n/followups' && req.method === 'GET') {
    const hour = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Fortaleza' }).format(new Date())) % 24;
    await advanceFunnels(env, now);
    if (hour < 8 || hour >= 21) return json({ items: [] });
    const r = await env.DB.prepare(
      `SELECT phone, name, item FROM contacts c
       WHERE mode = 'auto' AND stage = 'orcamento' AND followups = 0 AND quote_at IS NOT NULL
         AND quote_at <= ? AND quote_at >= ?
         AND (SELECT sender FROM messages WHERE phone = c.phone ORDER BY id DESC LIMIT 1) IN ('bot', 'me')
       LIMIT 5`,
    ).bind(now - 3600000, now - 23 * 3600000).all<{ phone: string; name: string; item: string }>();
    const items = [];
    for (const c of r.results) {
      await env.DB.prepare('UPDATE contacts SET followups = followups + 1 WHERE phone = ?').bind(c.phone).run();
      const first = (c.name || '').split(' ')[0];
      const nm = /^[A-Za-zÀ-ú]{2,15}$/.test(first) ? ', ' + first : '';
      const it = c.item ? ' do ' + c.item : '';
      const variants = [`Oi${nm}! Conseguiu ver o orçamento${it}? Qualquer dúvida estou por aqui 😊`, `Opa${nm}, tudo bem? Passando pra saber se ficou alguma dúvida sobre o orçamento${it}.`, `Oi${nm}! Posso te ajudar com mais alguma informação sobre o aparelho${it ? it : ''}? 😊`];
      const text = variants[Math.floor(Math.random() * variants.length)];
      // o primeiro follow-up coloca o lead no funil Flow up
      await setStage(env, c.phone, 'fu1', now);
      await env.DB.prepare('UPDATE contacts SET fu_sent_at = ?, fu_auto_at = NULL WHERE phone = ?').bind(now, c.phone).run();
      items.push({ phone: c.phone, text });
    }
    // lead que não respondeu a saudação em 30 min entra no Flow up; depois sai a mensagem da etapa (Flow up e Reativação)
    await enterFlowUp(env, now, 5 - items.length);
    items.push(...(await autoQueue(env, now, 5 - items.length)));
    return json({ items });
  }
  return json({ error: 'not found' }, 404);
}

async function handleApp(req: Request, env: Env, url: URL): Promise<Response> {
  const crm = await handleCrm(req, env, url);
  if (crm) return crm;
  const now = Date.now();
  const p = url.pathname;
  const perfil = await handlePerfil(req, env, url);
  if (perfil) return perfil;
  const up = await handleUpload(req, env, url);
  if (up) return up;
  const media = p.match(/^\/api\/media\/(\d+)$/);
  if (media && req.method === 'GET') return mediaLink(env, url.origin, Number(media[1]));
  if (p === '/api/conversations' && req.method === 'GET') return json(await listConversations(env));

  const m = p.match(/^\/api\/conversations\/(\d+)(?:\/(messages|read|mode|stage|send|send-media))?$/);
  if (m) {
    const phone = m[1];
    const action = m[2];
    if (!action && req.method === 'DELETE') {
      await env.DB.batch([env.DB.prepare('DELETE FROM interests WHERE phone = ?').bind(phone), env.DB.prepare('DELETE FROM sales WHERE phone = ?').bind(phone), env.DB.prepare('DELETE FROM messages WHERE phone = ?').bind(phone), env.DB.prepare('DELETE FROM contacts WHERE phone = ?').bind(phone), env.DB.prepare('DELETE FROM tasks WHERE phone = ?').bind(phone)]);
      return json({ ok: true });
    }
    if (!action && req.method === 'GET') {
      const c = await env.DB.prepare('SELECT * FROM contacts WHERE phone = ?').bind(phone).first();
      return c ? json(c) : json({ error: 'not found' }, 404);
    }
    if (action === 'messages' && req.method === 'GET') {
      const after = Number(url.searchParams.get('after') || 0);
      const r = await env.DB.prepare('SELECT id, sender, body, created_at, type, file_name, ext_id, file_id FROM messages WHERE phone = ? AND id > ? ORDER BY id ASC LIMIT 500').bind(phone, after).all<{ id: number; sender: string; body: string; created_at: number; type: string; file_name: string; ext_id: string | null; file_id: string | null }>();
      const messages = r.results.map(({ ext_id, file_id, ...x }) => {
        // mensagens antigas, de antes das mídias: descobre o tipo pelo texto gravado
        const old = x.type === 'texto' && x.sender !== 'sys' ? (x.body.match(/^\[(\w+Message)\]$/)?.[1] ?? (x.body.startsWith('[Áudio transcrito]') ? 'AudioMessage' : '')) : '';
        const type = old ? typeOf(old) : x.type;
        return { ...x, type, available: type !== 'texto' && !!(ext_id || file_id) };
      });
      return json({ messages });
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
      if (!(await stageExists(env, b.stage))) return json({ error: 'etapa inválida' }, 400);
      await setStage(env, phone, b.stage, now);
      await env.DB.prepare('UPDATE contacts SET ia_lock = 1 WHERE phone = ?').bind(phone).run(); // a equipe mexeu: a IA deixa esta conversa em paz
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
      const d = (await r.json().catch(() => ({}))) as Record<string, any>;
      await afterSend(env, phone, c.mode, text, d.messageid ? String(d.messageid) : null, now);
      return json({ ok: true });
    }
    if (action === 'send-media' && req.method === 'POST') {
      const b = await readBody(req);
      const c = await env.DB.prepare('SELECT mode FROM contacts WHERE phone = ?').bind(phone).first<{ mode: string }>();
      if (!c) return json({ error: 'contato não encontrado' }, 404);
      const caption = String(b.caption ?? '').trim().slice(0, 1000);
      try {
        const s = await sendFile(env, url.origin, phone, String(b.file_id ?? ''), caption, b.voice === true);
        await afterSend(env, phone, c.mode, caption || `[${LABEL[s.type]}]`, s.extId, Date.now(), { type: s.type, name: s.name, fileId: s.fileId });
        return json({ ok: true });
      } catch (e) {
        return json({ error: (e as Error).message }, 422);
      }
    }
  }

  const spr = await handleSpecs(req, env, p); if (spr) return spr;
  if (p === '/api/catalog/photos' && req.method === 'GET') {
    const r = await env.DB.prepare('SELECT id, name_key, updated_at FROM product_photos').all<{ id: number; name_key: string; updated_at: number }>();
    return json({ photos: r.results.map((x) => ({ id: x.id, key: x.name_key, v: x.updated_at })) });
  }
  if (p === '/api/catalog/photo' && req.method === 'POST') {
    const b = (await req.json().catch(() => ({}))) as { name?: string; data?: string };
    const key = photoKey(String(b.name || ''));
    const data = String(b.data || '');
    if (!key || !/^[A-Za-z0-9+/=]+$/.test(data) || data.length > 700000) return json({ error: 'foto inválida ou grande demais' }, 400);
    await env.DB.prepare('INSERT INTO product_photos (name_key, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(name_key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at').bind(key, data, Date.now()).run();
    return json({ ok: true });
  }
  if (p === '/api/catalog/photo' && req.method === 'DELETE') {
    await env.DB.prepare('DELETE FROM product_photos WHERE name_key = ?').bind(photoKey(url.searchParams.get('name') || '')).run();
    return json({ ok: true });
  }

  if (p === '/api/products' && req.method === 'GET') {
    const r = await env.DB.prepare('SELECT * FROM products ORDER BY category, brand, name, price').all<Product>();
    const fees = await feeSettings(env);
    return json({ products: r.results.map((x) => ({ ...x, calc: installments(x, fees) })), fee10: fees[10] ?? 0, fee12: fees[12] ?? 0, fees });
  }
  if (p === '/api/products' && req.method === 'POST') {
    const c = cleanProduct(await readBody(req));
    if (!c.name || c.price === null) return json({ error: 'Informe nome e preço à vista' }, 400);
    const r = await env.DB.prepare('INSERT INTO products (category, brand, name, spec, colors, price, inst10, inst12, active, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .bind(c.category, c.brand, c.name, c.spec, c.colors, c.price, c.inst10, c.inst12, c.active, now).run();
    return json({ ok: true, id: r.meta.last_row_id });
  }
  if (p === '/api/products/adjust' && req.method === 'POST') {
    const b = await readBody(req);
    const pct = Number(b.percent);
    if (!Number.isFinite(pct) || Math.abs(pct) > 50) return json({ error: 'Percentual inválido (use entre -50 e 50)' }, 400);
    const f = 1 + pct / 100;
    const where = b.category === 'tablet' || b.category === 'celular' ? "WHERE category = '" + b.category + "'" : '';
    await env.DB.prepare(`UPDATE products SET price = ROUND(price * ?, 2), inst10 = CASE WHEN inst10 IS NULL THEN NULL ELSE ROUND(inst10 * ?, 2) END, inst12 = CASE WHEN inst12 IS NULL THEN NULL ELSE ROUND(inst12 * ?, 2) END, updated_at = ? ${where}`).bind(f, f, f, now).run();
    return json({ ok: true });
  }
  if (p === '/api/products/import' && req.method === 'POST') {
    const b = await readBody(req);
    const items = Array.isArray(b.items) ? b.items.slice(0, 300) : [];
    let added = 0, updated = 0;
    for (const raw of items) {
      const c = cleanProduct(raw);
      if (!c.name || c.price === null) continue;
      const ex = await env.DB.prepare('SELECT id FROM products WHERE lower(name) = lower(?) AND lower(spec) = lower(?)').bind(c.name, c.spec).first<{ id: number }>();
      if (ex) {
        await env.DB.prepare('UPDATE products SET price = ?, colors = CASE WHEN ? != \'\' THEN ? ELSE colors END, brand = CASE WHEN ? != \'\' THEN ? ELSE brand END, active = 1, updated_at = ? WHERE id = ?').bind(c.price, c.colors, c.colors, c.brand, c.brand, now, ex.id).run();
        updated++;
      } else {
        await env.DB.prepare('INSERT INTO products (category, brand, name, spec, colors, price, inst10, inst12, active, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)').bind(c.category, c.brand, c.name, c.spec, c.colors, c.price, c.inst10, c.inst12, 1, now).run();
        added++;
      }
    }
    return json({ ok: true, added, updated });
  }
  const pm = p.match(/^\/api\/products\/(\d+)$/);
  if (pm) {
    const id = Number(pm[1]);
    if (req.method === 'PUT') {
      const c = cleanProduct(await readBody(req));
      if (!c.name || c.price === null) return json({ error: 'Informe nome e preço à vista' }, 400);
      await env.DB.prepare('UPDATE products SET category=?, brand=?, name=?, spec=?, colors=?, price=?, inst10=?, inst12=?, active=?, updated_at=? WHERE id=?')
        .bind(c.category, c.brand, c.name, c.spec, c.colors, c.price, c.inst10, c.inst12, c.active, now, id).run();
      return json({ ok: true });
    }
    if (req.method === 'DELETE') {
      await env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
      return json({ ok: true });
    }
  }

  const iaOne = p.match(/^\/api\/ia\/classificar\/(\d+)$/);
  if (iaOne && req.method === 'POST') {
    if (!env.ANTHROPIC_API_KEY) return json({ error: 'Falta a chave da Anthropic (ANTHROPIC_API_KEY) no Cloudflare' }, 400);
    const to = await organizeStage(env, iaOne[1], { force: true, ignoreLock: true });
    return json({ ok: true, moved: to });
  }
  if (p === '/api/ia/organizar' && req.method === 'POST') {
    if (!env.ANTHROPIC_API_KEY) return json({ error: 'Falta a chave da Anthropic (ANTHROPIC_API_KEY) no Cloudflare' }, 400);
    return json(await organizeBacklog(env));
  }

  if (p === '/api/settings' && req.method === 'POST') {
    const b = await readBody(req);
    if (b.default_mode === 'auto' || b.default_mode === 'off') await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('default_mode', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(b.default_mode).run();
    if (typeof b.ad_triggers === 'string') await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('ad_triggers', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(b.ad_triggers.slice(0, 4000)).run();
    if (b.fees && typeof b.fees === 'object') {
      try { await saveFees(env, b.fees); } catch (e) { return json({ error: (e as Error).message }, 400); }
    }
    for (const k of ['fee10_pct', 'fee12_pct']) {
      if (k in b && !b.fees) {
        const v = b[k] === '' || b[k] === null ? '' : String(Number(String(b[k]).replace(',', '.')));
        if (v === 'NaN') return json({ error: 'Taxa inválida' }, 400);
        await env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(k, v).run();
      }
    }
    if (typeof b.store_whatsapp === 'string') await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('store_whatsapp', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(b.store_whatsapp.replace(/\D/g, '').slice(0, 15)).run();
    if (typeof b.ia_etapas === 'boolean') await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('ia_etapas', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(b.ia_etapas ? '1' : '0').run();
    if (typeof b.promo === 'boolean') await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('promo', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(b.promo ? '1' : '0').run();
    return json({ ok: true });
  }
  return json({ error: 'not found' }, 404);
}

const photoKey = (name: string) => name.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 120);

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    setCtx(ctx);
    const url = new URL(req.url);
    if (url.pathname.startsWith('/p/') && req.method === 'GET') return await productPage(env, decodeURIComponent(url.pathname.slice(3)).toLowerCase());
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
      // endereço público (com código secreto) de onde o Orkesio baixa o arquivo enviado
      if (url.pathname.startsWith('/api/foto/') && req.method === 'GET') {
        const row = await env.DB.prepare('SELECT data FROM product_photos WHERE id = ?').bind(Number(url.pathname.slice(10)) || 0).first<{ data: string }>();
        if (!row) return new Response('não encontrada', { status: 404 });
        const bin = atob(row.data); const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new Response(bytes, { headers: { 'content-type': row.data.startsWith('UklGR') ? 'image/webp' : row.data.startsWith('iVBOR') ? 'image/png' : 'image/jpeg', 'cache-control': 'public, max-age=86400' } });
      }
      if (url.pathname.startsWith('/api/file/') && req.method === 'GET') return await servePublicFile(env, url.pathname.slice('/api/file/'.length));
      if (!isApp(req, env)) return json({ error: 'unauthorized' }, 401);
      return await handleApp(req, env, url);
    } catch (e) {
      return json({ error: 'erro interno', detail: String((e as Error).message || e) }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
