// Funis Flow up e Reativação (mesmas regras do Connect Óticas).
// O tempo de uma etapa só começa a contar quando a mensagem dela SAI. Passou o tempo sem resposta: próxima etapa do mesmo funil.
// O cliente respondeu: volta para o funil de vendas.
type Env = { DB: D1Database };

interface Stage { key: string; funnel: string; pos: number; wait_hours: number | null; auto_send: number }

// Uma mensagem por etapa, nos dois funis automáticos
const SETS = {
  reativacao: {
    key: 'reativacao_msgs',
    stages: ['re24', 're48', 're72', 're96'],
    defaults: [
      'Oi! Conseguiu dar uma olhadinha na nossa proposta?',
      'Ainda tem interesse no aparelho? Estou à disposição para te ajudar! 📱',
      'Que tal aproveitar e garantir seu celular novo? Posso verificar as melhores condições para você! 🚀',
      'Oi! 😊 Ainda está procurando seu celular novo? Quando quiser, será um prazer atender você aqui na MD Imports!',
    ],
  },
  followup: {
    key: 'flowup_msgs',
    stages: ['fu1', 'fu24', 'fu48', 'fu72'],
    defaults: [
      'Oi, {nome}! 😊 Vi que você veio pelo anúncio do {modelo}. É esse que você está procurando ou tem outro celular em mente?',
      'Oi, {nome}! Ficou alguma dúvida sobre o {modelo}? Posso te passar o valor, as opções de parcelamento ou algum detalhe do aparelho. O que você gostaria de saber?',
      'Se você ainda estiver escolhendo um celular, posso te ajudar por aqui 😊 Tem algum modelo em mente ou prefere que eu te indique opções dentro de uma faixa de preço?',
      'Oi, {nome}! Vou encerrar meu contato por aqui pra não te incomodar. Se ainda estiver procurando um celular, é só me responder com o número da opção 👇\n\n1️⃣ Tenho interesse no {modelo} do anúncio\n2️⃣ Estou procurando outro celular\n3️⃣ Vou deixar pra depois',
    ],
  },
} as const;
export type AutoKind = keyof typeof SETS;
// sem o modelo registrado, a 1ª mensagem do Flow up troca a frase do anúncio por uma pergunta aberta
const FLOWUP_NO_MODEL = 'Oi, {nome}! 😊 Vi que você veio pelo nosso anúncio. Qual celular você está procurando? Se já tiver um modelo em mente, me conta!';

async function stageOf(env: Env, key: string) {
  return env.DB.prepare('SELECT key, funnel, pos, wait_hours, auto_send FROM stages WHERE key = ?').bind(key).first<Stage>();
}

/* Histórico: aviso no chat com a mudança de etapa (a hora aparece na própria conversa) */
export async function logStage(env: Env, phone: string, fromKey: string, toKey: string, now: number, why = '') {
  if (fromKey === toKey) return;
  await env.DB.prepare('INSERT INTO stage_events (phone, from_key, to_key, at) VALUES (?, ?, ?, ?)').bind(phone, fromKey, toKey, now).run();
  const names = await env.DB.prepare('SELECT key, name FROM stages WHERE key IN (?, ?)').bind(fromKey, toKey).all<{ key: string; name: string }>();
  const nm = (k: string) => names.results.find((x) => x.key === k)?.name ?? k;
  await env.DB.prepare("INSERT INTO messages (phone, sender, body, ext_id, created_at, type, file_name, file_id) VALUES (?, 'sys', ?, NULL, ?, 'etapa', '', NULL)")
    .bind(phone, 'Etapa: ' + nm(fromKey) + ' → ' + nm(toKey) + (why ? ' (' + why + ')' : ''), now).run();
}

/* Toda mudança de etapa passa por aqui */
export async function setStage(env: Env, phone: string, key: string, now: number, why = '') {
  const c = await env.DB.prepare('SELECT stage, prev_stage FROM contacts WHERE phone = ?').bind(phone).first<{ stage: string; prev_stage: string }>();
  if (!c || c.stage === key) return;
  const to = await stageOf(env, key);
  if (!to) return;
  const from = await stageOf(env, c.stage);
  const prev = to.funnel !== 'vendas' && (!from || from.funnel === 'vendas') ? c.stage : c.prev_stage;
  const auto = to.funnel !== 'vendas' && to.auto_send ? now : null;
  await env.DB.prepare(
    "UPDATE contacts SET stage = ?, stage_since = ?, prev_stage = ?, fu_sent_at = NULL, fu_auto_at = ?, quote_at = CASE WHEN ? = 'orcamento' THEN ? ELSE quote_at END WHERE phone = ?",
  ).bind(key, now, prev, auto, key, now, phone).run();
  await logStage(env, phone, c.stage, key, now, why);
}

/* Mensagem nova: cliente respondeu, ou a loja mandou a mensagem da etapa */
export async function onMessage(env: Env, phone: string, fromCustomer: boolean, now: number) {
  const c = await env.DB.prepare(
    'SELECT c.stage, c.prev_stage, c.fu_sent_at, s.funnel, s.wait_hours FROM contacts c JOIN stages s ON s.key = c.stage WHERE c.phone = ?',
  ).bind(phone).first<{ stage: string; prev_stage: string; fu_sent_at: number | null; funnel: string; wait_hours: number | null }>();
  if (!c || c.funnel === 'vendas') return;
  if (fromCustomer) {
    // flow up: volta para onde estava; reativação: Em atendimento
    const back = c.funnel === 'followup' && c.prev_stage ? c.prev_stage : 'atendimento';
    await setStage(env, phone, back, now);
  } else if (c.wait_hours != null && !c.fu_sent_at) {
    await env.DB.prepare('UPDATE contacts SET fu_sent_at = ?, fu_auto_at = NULL WHERE phone = ?').bind(now, phone).run();
  }
}

/* Passou o tempo da etapa sem resposta: próxima etapa do mesmo funil */
export async function advanceFunnels(env: Env, now: number) {
  const due = await env.DB.prepare(
    `SELECT c.phone, s.funnel, s.pos FROM contacts c JOIN stages s ON s.key = c.stage
     WHERE s.funnel != 'vendas' AND s.wait_hours IS NOT NULL AND c.status = 'aberto' AND c.fu_sent_at IS NOT NULL
       AND c.fu_sent_at <= ? - s.wait_hours * 3600000 LIMIT 100`,
  ).bind(now).all<{ phone: string; funnel: string; pos: number }>();
  for (const d of due.results) {
    const next = await env.DB.prepare('SELECT key FROM stages WHERE funnel = ? AND pos > ? ORDER BY pos LIMIT 1').bind(d.funnel, d.pos).first<{ key: string }>();
    if (next) await setStage(env, d.phone, next.key, now);
  }
  return due.results.length;
}

export async function autoMessages(env: Env, kind: AutoKind): Promise<string[]> {
  const set = SETS[kind];
  const r = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(set.key).first<{ value: string }>();
  let list: unknown[] = [];
  try { const j = JSON.parse(r?.value || 'null'); if (Array.isArray(j)) list = j; } catch { /* usa o padrão */ }
  return set.defaults.map((def, i) => String(list[i] ?? '').trim() || def);
}

export async function saveAutoMessages(env: Env, kind: AutoKind, list: unknown) {
  const set = SETS[kind];
  const arr = Array.isArray(list) ? list : [];
  const ok = set.defaults.map((_, i) => String(arr[i] ?? '').trim().slice(0, 900));
  await env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(set.key, JSON.stringify(ok)).run();
}

export function fillText(text: string, name: string, now: number, item = '') {
  const first = (name || '').trim().split(/\s+/)[0] || '';
  const nome = /^[A-Za-zÀ-ú]{2,15}$/.test(first) ? first : '';
  const h = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Fortaleza' }).format(new Date(now))) % 24;
  const saud = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  return text.replace(/\{saudacao\}/gi, saud).replace(/\{nome\}/gi, nome).replace(/\{modelo\}/gi, item.trim() || 'celular')
    .replace(/,\s*([!,.?])/g, '$1').replace(/[ \t]+([!,.?])/g, '$1').replace(/ {2,}/g, ' ').replace(/^[,\s]+/, '').trim();
}

/* Mensagens automáticas que estão na vez: cada etapa manda a sua, poucas por rodada */
export async function autoQueue(env: Env, now: number, limit: number) {
  if (limit <= 0) return [];
  const due = await env.DB.prepare(
    "SELECT phone, name, item, stage FROM contacts WHERE fu_auto_at IS NOT NULL AND fu_auto_at <= ? AND status = 'aberto' ORDER BY fu_auto_at LIMIT ?",
  ).bind(now, limit).all<{ phone: string; name: string; item: string; stage: string }>();
  if (!due.results.length) return [];
  const cache: Partial<Record<AutoKind, string[]>> = {};
  const items: { phone: string; text: string }[] = [];
  for (const d of due.results) {
    await env.DB.prepare('UPDATE contacts SET fu_auto_at = NULL WHERE phone = ?').bind(d.phone).run();
    const kind = (Object.keys(SETS) as AutoKind[]).find((k) => (SETS[k].stages as readonly string[]).includes(d.stage));
    if (!kind) continue;
    const i = (SETS[kind].stages as readonly string[]).indexOf(d.stage);
    const msgs = (cache[kind] ??= await autoMessages(env, kind));
    const raw = kind === 'followup' && i === 0 && !d.item.trim() ? FLOWUP_NO_MODEL : msgs[i];
    items.push({ phone: d.phone, text: fillText(raw, d.name, now, d.item) });
  }
  return items;
}

/* Lead em Novo contato que recebeu a saudação e não respondeu em 30 min entra no Flow up 1h (uma vez só) */
export async function enterFlowUp(env: Env, now: number, limit: number) {
  if (limit <= 0) return 0;
  const last = "(SELECT %s FROM messages WHERE phone = c.phone AND sender != 'sys' ORDER BY id DESC LIMIT 1)";
  const r = await env.DB.prepare(
    `SELECT c.phone FROM contacts c
     WHERE c.stage = 'novo' AND c.status = 'aberto' AND c.fu_greet = 0
       AND ${last.replace('%s', 'sender')} IN ('bot', 'me')
       AND ${last.replace('%s', 'created_at')} BETWEEN ? AND ?
     LIMIT ?`,
  ).bind(now - 23 * 3600000, now - 30 * 60000, limit).all<{ phone: string }>();
  for (const c of r.results) {
    await env.DB.prepare('UPDATE contacts SET fu_greet = 1 WHERE phone = ?').bind(c.phone).run();
    await setStage(env, c.phone, 'fu1', now);
  }
  return r.results.length;
}
