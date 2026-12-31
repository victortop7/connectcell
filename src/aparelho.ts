import { loadFees, parcela } from './perfil';
import type { Env } from './worker';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const brl = (n: number) => 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const specKey = (n: string) => n.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 120);
export const slugOf = (n: string) => specKey(n).replace(/ /g, '-');

interface P { id: number; name: string; spec: string; colors: string; price: number; inst10: number | null; inst12: number | null; active: number; category: string; brand: string }

function parseSpecs(text: string): { t: string; rows: [string, string][] }[] {
  const out: { t: string; rows: [string, string][] }[] = [];
  let cur = { t: 'Especificações', rows: [] as [string, string][] };
  for (const raw of text.split(/\r?\n/)) {
    const l = raw.trim(); if (!l) continue;
    if (l.startsWith('##')) { if (cur.rows.length) out.push(cur); cur = { t: l.replace(/^#+\s*/, ''), rows: [] }; continue; }
    const i = l.indexOf(':');
    if (i > 0) cur.rows.push([l.slice(0, i).trim(), l.slice(i + 1).trim()]); else cur.rows.push(['', l]);
  }
  if (cur.rows.length) out.push(cur);
  return out;
}

export async function handleSpecs(req: Request, env: Env, p: string): Promise<Response | null> {
  const json = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json; charset=utf-8' } });
  if (p === '/api/catalog/specs' && req.method === 'GET') {
    const r = await env.DB.prepare('SELECT name_key, text, source FROM product_specs').all<{ name_key: string; text: string; source: string }>();
    return json({ specs: r.results.map((x) => ({ key: x.name_key, text: x.text, source: x.source })) });
  }
  if (p === '/api/catalog/spec' && req.method === 'POST') {
    const b = (await req.json().catch(() => ({}))) as { name?: string; text?: string; source?: string };
    const key = specKey(String(b.name || ''));
    if (!key) return json({ error: 'modelo inválido' }, 400);
    const text = String(b.text || '').slice(0, 6000); const source = String(b.source || '').slice(0, 400);
    if (source && !/^https?:\/\//i.test(source)) return json({ error: 'A fonte precisa começar com http' }, 400);
    await env.DB.prepare('INSERT INTO product_specs (name_key, text, source, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(name_key) DO UPDATE SET text = excluded.text, source = excluded.source, updated_at = excluded.updated_at').bind(key, text, source, Date.now()).run();
    return json({ ok: true });
  }
  return null;
}

/* Página pública de venda: /p/<modelo> */
export async function productPage(env: Env, slug: string): Promise<Response> {
  const all = (await env.DB.prepare('SELECT * FROM products WHERE active = 1 ORDER BY price').all<P>()).results;
  const items = all.filter((x) => slugOf(x.name) === slug);
  if (!items.length) return new Response('<!doctype html><meta charset="utf-8"><title>Aparelho não encontrado</title><body style="font-family:sans-serif;padding:40px">Aparelho não encontrado.</body>', { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
  const name = items[0].name; const key = specKey(name);
  const ph = await env.DB.prepare('SELECT id, updated_at FROM product_photos WHERE name_key = ?').bind(key).first<{ id: number; updated_at: number }>();
  const sp = await env.DB.prepare('SELECT text, source FROM product_specs WHERE name_key = ?').bind(key).first<{ text: string; source: string }>();
  const wa = ((await env.DB.prepare("SELECT value FROM settings WHERE key = 'store_whatsapp'").first<{ value: string }>())?.value || '').replace(/\D/g, '');
  const store = (await env.DB.prepare("SELECT value FROM settings WHERE key = 'store_name'").first<{ value: string }>())?.value || 'MD Imports';
  const fees = await loadFees(env);
  const colors = [...new Set(items.flatMap((i) => (i.colors || '').split(',').map((c) => c.trim()).filter(Boolean)))];
  const link = (i: P) => wa ? `https://wa.me/${wa}?text=${encodeURIComponent(`Olá! Vi o ${i.name}${i.spec ? ' ' + i.spec : ''} no site e quero comprar. Ainda tem disponível?`)}` : '';
  const variants = items.map((i) => {
    const calc = (n: number) => (n === 10 && i.inst10) || (n === 12 && i.inst12) || (fees[n] > 0 && i.price > 0 ? parcela(i.price, n, fees[n]) : null);
    const par = [10, 12, 18].map((n) => ({ n, v: calc(n) })).filter((x) => x.v).map((x) => `<span>${x.n}x de <b>${brl(x.v as number)}</b></span>`).join('');
    const buy = i.price > 0 && link(i) ? `<a class="buy" href="${esc(link(i))}">Comprar pelo WhatsApp</a>` : '';
    return `<div class="var"><div class="vh"><b>${esc(i.spec || 'Padrão')}</b>${i.price > 0 ? `<strong>${brl(i.price)}</strong>` : '<em>Consulte o valor</em>'}</div>${i.price > 0 ? '<small>à vista no Pix ou cartão à vista</small>' : ''}${par ? `<div class="par">${par}</div>` : ''}${buy}</div>`;
  }).join('');
  const groups = parseSpecs(sp?.text || '');
  const specHtml = groups.length ? groups.map((g) => `<section><h3>${esc(g.t)}</h3>${g.rows.map(([l, v]) => `<div class="row">${l ? `<span>${esc(l)}</span>` : ''}<b>${esc(v)}</b></div>`).join('')}</section>`).join('') : '<p class="mut">Especificações em breve.</p>';
  const from = items.filter((i) => i.price > 0).map((i) => i.price);
  const desc = `${name}${from.length ? ' a partir de ' + brl(Math.min(...from)) : ''} na ${store}.`;
  const img = ph ? `/api/foto/${ph.id}?v=${ph.updated_at}` : '';
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(name)} | ${esc(store)}</title><meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(name)}"><meta property="og:description" content="${esc(desc)}">${img ? `<meta property="og:image" content="${esc(img)}">` : ''}
<style>
*{box-sizing:border-box}body{margin:0;font:16px/1.5 -apple-system,"Segoe UI",Roboto,sans-serif;background:#0d1411;color:#e8efe9}
.w{max-width:880px;margin:0 auto;padding:20px 16px 90px}.bar{display:flex;justify-content:space-between;align-items:center;padding:6px 0 18px;color:#8fa497;font-size:14px}
.hero{display:grid;gap:22px}@media(min-width:760px){.hero{grid-template-columns:340px 1fr;align-items:start}}
.pic{background:#fff;border-radius:14px;aspect-ratio:1;display:flex;align-items:center;justify-content:center;overflow:hidden}.pic img{max-width:100%;max-height:100%;object-fit:contain}
.pic span{color:#999;font-size:14px}h1{font-size:26px;margin:0 0 4px}.cores{color:#8fa497;font-size:14px;margin:0 0 16px}
.var{background:#141d18;border:1px solid #223028;border-radius:12px;padding:14px;margin-bottom:10px}.vh{display:flex;justify-content:space-between;align-items:baseline;gap:10px}
.vh strong{font-size:22px;color:#4ade80}.vh em{color:#8fa497}.var small{color:#8fa497}.par{display:flex;flex-wrap:wrap;gap:6px 16px;margin:8px 0;font-size:14px;color:#c4d2c8}
.buy{display:block;margin-top:10px;text-align:center;background:#16a34a;color:#fff;text-decoration:none;font-weight:600;padding:13px;border-radius:10px}
h2{font-size:18px;margin:34px 0 6px}section{background:#141d18;border:1px solid #223028;border-radius:12px;padding:6px 14px 8px;margin:10px 0}
h3{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#4ade80;margin:12px 0 4px}.row{display:flex;gap:14px;padding:8px 0;border-top:1px solid #1d2923;font-size:15px}
.row:first-of-type{border-top:0}.row span{flex:0 0 36%;color:#8fa497}.row b{font-weight:500}.mut{color:#8fa497}.src{font-size:12px;color:#6c8173;margin-top:10px}.src a{color:#8fa497}
.fix{position:fixed;left:0;right:0;bottom:0;padding:10px 16px;background:#0d1411ee;border-top:1px solid #223028}.fix .buy{max-width:880px;margin:0 auto}
</style></head><body><div class="w">
<div class="bar"><span>${esc(store)}</span><span>Pronta entrega</span></div>
<div class="hero"><div class="pic">${img ? `<img src="${esc(img)}" alt="${esc(name)}">` : '<span>Foto em breve</span>'}</div>
<div><h1>${esc(name)}</h1>${colors.length ? `<p class="cores">Cores: ${esc(colors.join(', '))}</p>` : ''}${variants}${wa ? '' : '<p class="mut">Chame a loja para comprar.</p>'}</div></div>
<h2>Especificações</h2>${specHtml}${sp?.source ? `<p class="src">Fonte das especificações: <a href="${esc(sp.source)}" rel="noopener">${esc(new URL(sp.source).hostname)}</a>. Valores e disponibilidade podem mudar.</p>` : ''}
</div>${wa ? `<div class="fix"><a class="buy" style="margin-top:0" href="${esc(link(items.find((i) => i.price > 0) || items[0]))}">Comprar pelo WhatsApp</a></div>` : ''}</body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=60' } });
}
