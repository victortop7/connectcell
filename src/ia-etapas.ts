/* IA que organiza as etapas do funil (Claude Haiku). Só lê a conversa e move o card; nunca responde ao cliente e nunca marca "Venda ganha"
   (a venda ganha vem do registro da venda). Liga e desliga em Gestão (setting ia_etapas). Chave: secret ANTHROPIC_API_KEY. */
import { setStage } from './funis';
import type { Env } from './worker';

const MODEL = 'claude-haiku-5-5';
let CTX: ExecutionContext | null = null;
export const setCtx = (c: ExecutionContext) => { CTX = c; };
/* roda em segundo plano sem atrasar a resposta do webhook */
export function runBg(p: Promise<unknown>) {
  const safe = p.catch(() => undefined);
  if (CTX) CTX.waitUntil(safe);
}

const HINT: Record<string, string> = {
  novo: 'Lead acabou de chegar: só mandou a primeira mensagem ou a loja ainda não conversou de verdade.',
  atendimento: 'Conversa em andamento: a loja está entendendo o que o cliente quer (modelo, memória, orçamento) e ainda NÃO passou preço de um aparelho específico.',
  orcamento: 'A loja já informou preço e/ou parcelas de um aparelho específico e o cliente ainda está pensando ou comparando.',
  reservado: 'O cliente decidiu comprar: pediu para reservar, combinou retirada ou entrega, falou de pagamento, passou endereço ou disse que vai buscar.',
  perdido: 'O cliente desistiu: disse que não quer mais, comprou em outro lugar, pediu para parar de mandar mensagem ou recusou de forma clara.',
};

export async function iaReady(env: Env) {
  const on = (await env.DB.prepare("SELECT value FROM settings WHERE key = 'ia_etapas'").first<{ value: string }>())?.value === '1';
  return { on, key: !!env.ANTHROPIC_API_KEY };
}

/* Lê a conversa e move o card se a etapa estiver errada. Retorna a etapa nova, ou null se nada mudou. */
export async function organizeStage(env: Env, phone: string, opts: { force?: boolean; ignoreLock?: boolean } = {}): Promise<string | null> {
  if (!env.ANTHROPIC_API_KEY) return null;
  if (!opts.force && !(await iaReady(env)).on) return null;
  const c = await env.DB.prepare('SELECT c.stage, c.item, c.ia_lock, s.funnel FROM contacts c LEFT JOIN stages s ON s.key = c.stage WHERE c.phone = ?').bind(phone).first<{ stage: string; item: string; ia_lock: number; funnel: string | null }>();
  // etapas automáticas (Flow up, Reativação) e venda ganha não são mexidas pela IA; etapa movida pela equipe também não (até devolver para a IA)
  if (!c || c.funnel !== 'vendas' || c.stage === 'fechado') return null;
  if (c.ia_lock && !opts.ignoreLock) return null;
  const rows = (await env.DB.prepare("SELECT sender, body FROM messages WHERE phone = ? AND sender != 'sys' ORDER BY id DESC LIMIT 14").bind(phone).all<{ sender: string; body: string }>()).results.reverse();
  if (!rows.some((m) => m.sender === 'c')) return null;
  const stages = (await env.DB.prepare("SELECT key, name FROM stages WHERE funnel = 'vendas' AND key != 'fechado' ORDER BY pos").all<{ key: string; name: string }>()).results
    .filter((s) => s.key !== 'novo' || c.stage === 'novo'); // não volta para "Novo contato"
  if (stages.length < 2) return null;
  const keys = stages.map((s) => s.key);

  const system = `Você organiza o funil de vendas de uma loja de celulares (MD Imports, Fortaleza). Leia a conversa de WhatsApp e diga em qual etapa o cliente está AGORA.
Etapas possíveis:
${stages.map((s) => `- ${s.key} (${s.name}): ${HINT[s.key] || 'etapa personalizada da loja'}`).join('\n')}
Regras: na dúvida, mantenha a etapa atual. Só use perdido se o cliente deixou isso claro. Mensagens como [Áudio] ou [Imagem] sem texto não dizem nada: ignore-as. Nunca invente etapa fora da lista.
Responda SOMENTE com JSON: {"etapa":"<chave>","aparelho":"<modelo que o cliente quer, ou vazio>","motivo":"<até 8 palavras>"}`;
  const convo = rows.map((m) => (m.sender === 'c' ? 'Cliente: ' : 'Loja: ') + m.body.slice(0, 300)).join('\n');

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: MODEL, max_tokens: 150, system, messages: [{ role: 'user', content: `Etapa atual: ${c.stage}\n\nConversa:\n${convo}` }] }),
  });
  if (!res.ok) throw new Error('Anthropic ' + res.status + ' ' + (await res.text()).slice(0, 200));
  const out = (await res.json()) as { content?: { type: string; text?: string }[] };
  const text = (out.content || []).map((b) => b.text || '').join('');
  const m = text.match(/\{[\s\S]*\}/);
  let j: { etapa?: string; aparelho?: string; motivo?: string } = {};
  try { j = JSON.parse(m ? m[0] : '{}'); } catch { /* resposta fora do formato: não mexe */ }

  const now = Date.now();
  await env.DB.prepare('UPDATE contacts SET ia_checked_at = ? WHERE phone = ?').bind(now, phone).run();
  const aparelho = String(j.aparelho || '').trim().slice(0, 120);
  if (aparelho && !c.item) await env.DB.prepare("UPDATE contacts SET item = ? WHERE phone = ? AND item = ''").bind(aparelho, phone).run();
  const to = String(j.etapa || '');
  if (!keys.includes(to) || to === c.stage) return null;
  await setStage(env, phone, to, now, 'IA' + (j.motivo ? ': ' + String(j.motivo).slice(0, 80) : ''));
  return to;
}

/* Conversas que ainda não passaram pela IA (botão "Organizar conversas existentes"): poucas por vez, por causa do limite de chamadas do Worker */
export async function organizeBacklog(env: Env, limit = 8) {
  const todo = (await env.DB.prepare(
    "SELECT c.phone FROM contacts c JOIN stages s ON s.key = c.stage WHERE s.funnel = 'vendas' AND c.stage != 'fechado' AND c.ia_checked_at IS NULL ORDER BY c.last_at DESC LIMIT ?",
  ).bind(limit).all<{ phone: string }>()).results;
  let moved = 0, failed = 0;
  for (const t of todo) {
    try { if (await organizeStage(env, t.phone, { force: true })) moved++; } catch { failed++; }
  }
  const left = (await env.DB.prepare("SELECT COUNT(*) AS n FROM contacts c JOIN stages s ON s.key = c.stage WHERE s.funnel = 'vendas' AND c.stage != 'fechado' AND c.ia_checked_at IS NULL").first<{ n: number }>())?.n ?? 0;
  return { checked: todo.length, moved, failed, left };
}
