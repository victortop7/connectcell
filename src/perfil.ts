/* Perfil do cliente: dados, produtos de interesse e compras.
   Pagamento: Pix ou cartão à vista (sem taxa) e cartão parcelado de 2x a 18x, com a taxa sempre paga pelo cliente. */
import { setStage } from './funis';
import type { Env } from './worker';

export const MAX_INST = 18;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const body = async (req: Request): Promise<Record<string, any>> => { try { return (await req.json()) as Record<string, any>; } catch { return {}; } };
const str = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
const round2 = (n: number) => Math.round(n * 100) / 100;

/* Taxa (%) de cada número de parcelas, de 2 a 18. As taxas antigas de 10x e 12x continuam valendo se a tabela não tiver. */
export async function loadFees(env: Env): Promise<Record<number, number>> {
  const rows = await env.DB.prepare("SELECT key, value FROM settings WHERE key IN ('fees', 'fee10_pct', 'fee12_pct')").all<{ key: string; value: string }>();
  const by = Object.fromEntries(rows.results.map((r) => [r.key, r.value]));
  const fees: Record<number, number> = {};
  try {
    for (const [k, v] of Object.entries(JSON.parse(by.fees || '{}'))) {
      const n = Number(k), f = Number(v);
      if (n >= 2 && n <= MAX_INST && f > 0) fees[n] = f;
    }
  } catch { /* sem tabela */ }
  if (!fees[10] && Number(by.fee10_pct) > 0) fees[10] = Number(by.fee10_pct);
  if (!fees[12] && Number(by.fee12_pct) > 0) fees[12] = Number(by.fee12_pct);
  return fees;
}

export async function saveFees(env: Env, input: Record<string, unknown>) {
  const fees: Record<string, number> = {};
  for (let n = 2; n <= MAX_INST; n++) {
    const raw = input[n];
    if (raw === '' || raw === null || raw === undefined) continue;
    const f = Number(String(raw).replace(',', '.'));
    if (!Number.isFinite(f) || f < 0 || f > 60) throw new Error(`Taxa de ${n}x inválida`);
    if (f > 0) fees[n] = f;
  }
  const put = (k: string, v: string) => env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(k, v);
  await env.DB.batch([put('fees', JSON.stringify(fees)), put('fee10_pct', fees[10] ? String(fees[10]) : ''), put('fee12_pct', fees[12] ? String(fees[12]) : '')]);
}

export const parcela = (price: number, n: number, fee: number) => round2((price * (1 + fee / 100)) / n);

export async function handlePerfil(req: Request, env: Env, url: URL): Promise<Response | null> {
  const p = url.pathname;
  const method = req.method;

  // cadastrar cliente na mão
  if (p === '/api/clients' && method === 'POST') {
    const b = await body(req);
    const phone = String(b.phone ?? '').replace(/\D/g, '');
    if (phone.length < 10 || phone.length > 15) return json({ error: 'Telefone inválido. Use DDD + número, ex: 85999998888' }, 400);
    const full = phone.length <= 11 ? '55' + phone : phone; // sem o 55, assume Brasil
    const now = Date.now();
    const mode = (await env.DB.prepare("SELECT value FROM settings WHERE key = 'default_mode'").first<{ value: string }>())?.value === 'auto' ? 'auto' : 'off';
    const ins = await env.DB.prepare('INSERT INTO contacts (phone, name, mode, created_at, last_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(phone) DO NOTHING').bind(full, str(b.name, 120), mode, now, now).run();
    if (!(ins.meta.changes ?? 0)) return json({ error: 'Já existe um cliente com este telefone', phone: full }, 409);
    await env.DB.prepare('UPDATE contacts SET cpf = ?, address = ?, instagram = ?, notes = ?, origin = ? WHERE phone = ?')
      .bind(str(b.cpf, 20), str(b.address, 300), str(b.instagram, 60), str(b.notes, 2000), ['anuncio', 'indicacao', 'organico', 'outro'].includes(b.origin) ? b.origin : '', full).run();
    return json({ ok: true, phone: full });
  }

  if (p === '/api/sales' && method === 'GET') {
    const r = await env.DB.prepare('SELECT s.*, c.name FROM sales s LEFT JOIN contacts c ON c.phone = s.phone ORDER BY s.created_at DESC, s.id DESC LIMIT 1000').all();
    return json({ sales: r.results });
  }

  let m = p.match(/^\/api\/clients\/(\d+)$/);
  if (m && method === 'GET') {
    const phone = m[1];
    const contact = await env.DB.prepare('SELECT * FROM contacts WHERE phone = ?').bind(phone).first();
    if (!contact) return json({ error: 'Cliente não encontrado' }, 404);
    const interests = (await env.DB.prepare('SELECT * FROM interests WHERE phone = ? ORDER BY id DESC').bind(phone).all()).results;
    const sales = (await env.DB.prepare('SELECT * FROM sales WHERE phone = ? ORDER BY created_at DESC, id DESC').bind(phone).all()).results;
    return json({ contact, interests, sales });
  }

  m = p.match(/^\/api\/clients\/(\d+)\/interests$/);
  if (m && method === 'POST') {
    const b = await body(req);
    const label = str(b.label, 160);
    if (!label) return json({ error: 'Escolha ou escreva o aparelho' }, 400);
    const dup = await env.DB.prepare('SELECT id FROM interests WHERE phone = ? AND lower(label) = lower(?)').bind(m[1], label).first();
    if (dup) return json({ error: 'Este aparelho já está na lista' }, 409);
    await env.DB.prepare('INSERT INTO interests (phone, product_id, label, created_at) VALUES (?, ?, ?, ?)').bind(m[1], Number(b.product_id) || null, label, Date.now()).run();
    return json({ ok: true });
  }
  m = p.match(/^\/api\/interests\/(\d+)$/);
  if (m && method === 'DELETE') {
    await env.DB.prepare('DELETE FROM interests WHERE id = ?').bind(Number(m[1])).run();
    return json({ ok: true });
  }

  m = p.match(/^\/api\/clients\/(\d+)\/sales$/);
  if (m && method === 'POST') {
    const phone = m[1];
    const b = await body(req);
    const item = str(b.item, 160);
    const price = Number(b.price);
    if (!item) return json({ error: 'Informe o aparelho vendido' }, 400);
    if (!Number.isFinite(price) || price <= 0) return json({ error: 'Informe o valor à vista' }, 400);
    const method2 = ['pix', 'cartao_vista', 'cartao_parcelado'].includes(b.method) ? String(b.method) : '';
    if (!method2) return json({ error: 'Escolha a forma de pagamento' }, 400);
    let inst = 1, fee = 0;
    if (method2 === 'cartao_parcelado') {
      inst = Math.floor(Number(b.installments));
      if (!(inst >= 2 && inst <= MAX_INST)) return json({ error: `Parcelas de 2 a ${MAX_INST}` }, 400);
      fee = (await loadFees(env))[inst] ?? 0;
      if (!fee) return json({ error: `Defina a taxa de ${inst}x em Preços > Parcelas antes de vender nessa parcela` }, 400);
    }
    const total = round2(price * (1 + fee / 100)); // a taxa é sempre do cliente
    if (!(await env.DB.prepare('SELECT 1 AS x FROM contacts WHERE phone = ?').bind(phone).first())) return json({ error: 'Cliente não encontrado' }, 404);
    const now = Date.now();
    // data da venda (AAAA-MM-DD, horário de Fortaleza): vazia ou hoje = agora; passada = meio-dia daquele dia
    let soldAt = now;
    const dateStr = str(b.date, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      const t = Date.parse(dateStr + 'T12:00:00-03:00');
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date(now));
      if (!Number.isFinite(t)) return json({ error: 'Data da venda inválida' }, 400);
      if (dateStr > today) return json({ error: 'A data da venda não pode ser no futuro' }, 400);
      if (dateStr < today) soldAt = t;
    }
    await env.DB.prepare('INSERT INTO sales (phone, product_id, item, price, method, installments, fee_pct, total, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(phone, Number(b.product_id) || null, item, round2(price), method2, inst, fee, total, str(b.notes, 500), soldAt).run();
    // venda registrada: o valor do lead passa a ser o total vendido e ele vai para Fechado
    await env.DB.prepare('UPDATE contacts SET value = (SELECT COALESCE(SUM(total), 0) FROM sales WHERE phone = ?) WHERE phone = ?').bind(phone, phone).run();
    await setStage(env, phone, 'fechado', now);
    await env.DB.prepare("UPDATE contacts SET status = 'aberto', last_at = ? WHERE phone = ?").bind(now, phone).run();
    return json({ ok: true, total });
  }
  m = p.match(/^\/api\/sales\/(\d+)$/);
  if (m && method === 'DELETE') {
    const s = await env.DB.prepare('SELECT phone FROM sales WHERE id = ?').bind(Number(m[1])).first<{ phone: string }>();
    if (!s) return json({ error: 'Venda não encontrada' }, 404);
    await env.DB.prepare('DELETE FROM sales WHERE id = ?').bind(Number(m[1])).run();
    await env.DB.prepare('UPDATE contacts SET value = (SELECT COALESCE(SUM(total), 0) FROM sales WHERE phone = ?) WHERE phone = ?').bind(s.phone, s.phone).run();
    return json({ ok: true });
  }
  return null;
}
