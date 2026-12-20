// Funis Flow up e Reativação (mesmas regras do Connect Óticas).
// O tempo de uma etapa só começa a contar quando a mensagem dela SAI. Passou o tempo sem resposta: próxima etapa do mesmo funil.
// O cliente respondeu: volta para o funil de vendas.
type Env = { DB: D1Database };

interface Stage { key: string; funnel: string; pos: number; wait_hours: number | null; auto_send: number }

// Uma mensagem por etapa da Reativação: 24h, 48h, 72h e 96h
const REACTIVATION_STAGES = ['re24', 're48', 're72', 're96'];
const REACTIVATION_DEFAULT = [
  'Oi! Conseguiu dar uma olhadinha na nossa proposta?',
  'Ainda tem interesse no aparelho? Estou à disposição para te ajudar! 📱',
  'Que tal aproveitar e garantir seu celular novo? Posso verificar as melhores condições para você! 🚀',
  'Oi! 😊 Ainda está procurando seu celular novo? Quando quiser, será um prazer atender você aqui na MD Imports!',
];

async function stageOf(env: Env, key: string) {
  return env.DB.prepare('SELECT key, funnel, pos, wait_hours, auto_send FROM stages WHERE key = ?').bind(key).first<Stage>();
}

/* Toda mudança de etapa passa por aqui */
export async function setStage(env: Env, phone: string, key: string, now: number) {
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

export async function reactivationMessages(env: Env): Promise<string[]> {
  const r = await env.DB.prepare("SELECT value FROM settings WHERE key = 'reativacao_msgs'").first<{ value: string }>();
  let list: unknown[] = [];
  try { const j = JSON.parse(r?.value || 'null'); if (Array.isArray(j)) list = j; } catch { /* usa o padrão */ }
  return REACTIVATION_DEFAULT.map((def, i) => String(list[i] ?? '').trim() || def);
}

export async function saveReactivation(env: Env, list: unknown) {
  const arr = Array.isArray(list) ? list : [];
  const ok = REACTIVATION_DEFAULT.map((_, i) => String(arr[i] ?? '').trim().slice(0, 600));
  await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('reativacao_msgs', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(JSON.stringify(ok)).run();
}

export function fillText(text: string, name: string, now: number) {
  const first = (name || '').trim().split(/\s+/)[0] || '';
  const nome = /^[A-Za-zÀ-ú]{2,15}$/.test(first) ? first : '';
  const h = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Fortaleza' }).format(new Date(now))) % 24;
  const saud = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  return text.replace(/\{saudacao\}/gi, saud).replace(/\{nome\}/gi, nome)
    .replace(/,\s*([!,.?])/g, '$1').replace(/\s+([!,.?])/g, '$1').replace(/ {2,}/g, ' ').replace(/^[,\s]+/, '').trim();
}

/* Reativação: cada etapa manda a sua mensagem, poucas por rodada */
export async function reactivationQueue(env: Env, now: number, limit: number) {
  if (limit <= 0) return [];
  const due = await env.DB.prepare(
    "SELECT phone, name, stage FROM contacts WHERE fu_auto_at IS NOT NULL AND fu_auto_at <= ? AND status = 'aberto' ORDER BY fu_auto_at LIMIT ?",
  ).bind(now, limit).all<{ phone: string; name: string; stage: string }>();
  if (!due.results.length) return [];
  const msgs = await reactivationMessages(env);
  const items: { phone: string; text: string }[] = [];
  for (const d of due.results) {
    await env.DB.prepare('UPDATE contacts SET fu_auto_at = NULL WHERE phone = ?').bind(d.phone).run();
    const i = REACTIVATION_STAGES.indexOf(d.stage);
    if (i >= 0) items.push({ phone: d.phone, text: fillText(msgs[i], d.name, now) });
  }
  return items;
}
