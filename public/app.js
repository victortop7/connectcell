'use strict';

/* ============ Utilidades ============ */
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDiaMes = (t) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
const fmtTime = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
const fmtList = (t) => {
  const d = new Date(t), n = new Date();
  const k = (x) => x.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  if (k(d) === k(n)) return fmtTime(t);
  if (k(d) === k(new Date(n - 864e5))) return 'Ontem';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
};
const initials = (n) => n.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
const money = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const rand = (a) => a[Math.floor(Math.random() * a.length)];

const ICON = {
  img: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m21 16-5-5-9 9"/></svg>',
  cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2l2.2 10.2a1 1 0 0 0 1 .8h8.6a1 1 0 0 0 1-.8L19.5 8H6"/><circle cx="9.5" cy="19" r="1.3"/><circle cx="16.5" cy="19" r="1.3"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6M18 14.8c2 .7 3.2 2.4 3.5 5.2"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12l16-8-6 16-3-6.5z"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="8" cy="8" r="1.4"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="19" r="1.7"/></svg>',
};

/* ============ Constantes ============ */
const STORE = 'MD Imports';
const BRANDS = ['iPhone', 'Xiaomi', 'Poco', 'Realme', 'Infinix', 'Black Shark'];
const MODES = { auto: 'Automático', human: 'Humano', off: 'Desligado' };

/* ============ Estado e API ============ */
const PW_KEY = 'connectcell.pw';
const PREF_KEY = 'connectcell.prefs';
const auth = { ok: !!localStorage.getItem(PW_KEY) };
let prefs = { notify: true };
try { prefs = Object.assign(prefs, JSON.parse(localStorage.getItem(PREF_KEY))); } catch { /* padrão */ }
const state = { contacts: [], stages: [], tasksDue: 0, nextTasks: {}, week: [0, 0, 0, 0, 0, 0, 0], settings: { default_mode: 'off', promo: true, hours: '' }, loaded: false };
const ui = { chatFilter: 'todas', chatQuery: '', cliStage: 'todos', cliQuery: '', typing: null, chatStage: '', prodQuery: '', prodCat: 'todos', catBrand: '', photos: {}, products: [], parsed: [], sig: '', busy: false };

async function api(path, opts = {}) {
  const r = await fetch('/api' + path, {
    method: opts.method || 'GET',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (localStorage.getItem(PW_KEY) || '') },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (r.status === 401 && path !== '/login') { auth.ok = false; showLogin(); throw new Error('Sessão expirada'); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Erro ' + r.status);
  return data;
}

function fmtPhone(p) {
  const d = String(p).replace(/\D/g, '');
  const m = d.match(/^55(\d{2})(9?\d{4})(\d{4})$/);
  return m ? `+55 (${m[1]}) ${m[2]}-${m[3]}` : '+' + d;
}
function adapt(r, old) {
  const phoneFmt = fmtPhone(r.phone);
  return {
    id: r.phone, raw: r.phone, phone: phoneFmt, name: r.name || phoneFmt, brand: r.brand || '', item: r.item || '',
    stage: r.stage, prevStage: r.prev_stage || '', fuSent: r.fu_sent_at || null, fuAuto: r.fu_auto_at || null, mode: r.mode, rawName: r.name || '', stageSince: r.stage_since || r.created_at, iaLock: r.ia_lock ? 1 : 0, status: r.status || 'aberto', priority: r.priority || 'normal', value: r.value || 0, tags: r.tags || '', notes: r.notes || '', origin: r.origin || '', unread: r.unread, created_at: r.created_at, last_at: r.last_at,
    lastMsg: r.last ? { from: r.last.sender, text: undecr(r.last.body), t: r.last.created_at } : null,
    msgs: old ? old.msgs : [], lastId: old ? old.lastId : 0, loaded: old ? old.loaded : false,
  };
}

const byId = (id) => state.contacts.find((c) => c.id === id);
const last = (c) => (c.msgs.length ? c.msgs[c.msgs.length - 1] : c.lastMsg || { from: 'sys', text: '', t: c.last_at });
const totalUnread = () => state.contacts.reduce((s, c) => s + c.unread, 0);
const isDesk = () => window.matchMedia('(min-width: 960px)').matches;
const openId = () => (location.hash.match(/^#\/conversas\/(\d+)/) || [])[1] || null;

let firstLoad = true;
async function loadList() {
  const d = await api('/conversations');
  const prev = new Map(state.contacts.map((c) => [c.id, c]));
  const next = d.contacts.map((r) => adapt(r, prev.get(r.phone)));
  const viewing = openId();
  for (const c of next) {
    const o = prev.get(c.id);
    if (!firstLoad && c.unread > (o ? o.unread : 0) && c.id !== viewing && prefs.notify) showToast(c);
  }
  firstLoad = false;
  state.contacts = next;
  state.week = d.week;
  state.settings = d.settings;
  state.stages = d.stages;
  state.tasksDue = d.tasks_due;
  state.nextTasks = Object.fromEntries(d.next_tasks.map((t) => [t.phone, t.date]));
  state.loaded = true;
  const sig = JSON.stringify([next.map((c) => [c.id, c.unread, c.mode, c.stage, c.last_at, c.name, c.brand, c.item, c.status, c.priority, c.value, c.origin, c.tags, c.fuSent, c.fuAuto, c.iaLock, c.stageSince]), d.week, d.settings, d.stages, d.tasks_due, d.next_tasks]);
  if (sig !== ui.sig) { ui.sig = sig; refresh(); }
}

async function loadMessages(c, force) {
  const d = await api(`/conversations/${c.id}/messages?after=${c.lastId || 0}`);
  if (!d.messages.length && !force && c.loaded) return;
  for (const m of d.messages) {
    c.msgs.push({ id: m.id, from: m.sender, text: undecr(m.body), t: m.created_at, type: m.type, name: m.file_name, available: m.available });
    c.lastId = Math.max(c.lastId || 0, m.id);
  }
  const first = !c.loaded;
  c.loaded = true;
  if (openId() === c.id) { paintChat(c, first || d.messages.length > 0); if (c.unread > 0) markRead(c); }
}

function markRead(c) {
  c.unread = 0;
  api(`/conversations/${c.id}/read`, { method: 'POST' }).catch(() => {});
}

let polling = null;
async function poll() {
  if (!auth.ok || document.hidden) return;
  try {
    await loadList();
    const id = openId();
    if (id && byId(id)) await loadMessages(byId(id));
  } catch { /* tenta de novo no próximo ciclo */ }
}
function startPolling() { stopPolling(); polling = setInterval(poll, 3000); }
function stopPolling() { clearInterval(polling); polling = null; }
document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });

async function sendHuman(c, text) {
  text = text.trim();
  if (!text || ui.busy) return false;
  ui.busy = true;
  try {
    await api(`/conversations/${c.id}/send`, { method: 'POST', body: { text } });
    await loadList();
    await loadMessages(c, true);
    return true;
  } catch (e) {
    flash('Não enviou', e.message);
    return false;
  } finally { ui.busy = false; }
}

async function setMode(c, mode) {
  if (c.mode === mode) return;
  try {
    await api(`/conversations/${c.id}/mode`, { method: 'POST', body: { mode } });
    c.mode = mode;
    await loadList();
    await loadMessages(c, true);
    refresh();
  } catch (e) { flash('Erro', e.message); }
}

/* ============ Toast e sheet ============ */
let toastT;
function showToast(c) {
  const el = $('#toast');
  const l = last(c);
  el.innerHTML = `<b>${esc(c.name)}</b><span>${esc(l.text)}</span>`;
  el.style.borderLeftColor = '';
  el.onclick = () => { location.hash = `#/conversas/${c.id}`; el.classList.remove('show'); };
  el.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('show'), 4000);
}
function flash(title, text) {
  const el = $('#toast');
  el.innerHTML = `<b>${esc(title)}</b><span>${esc(text)}</span>`;
  el.style.borderLeftColor = 'var(--red)';
  el.onclick = () => el.classList.remove('show');
  el.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('show'), 5000);
}
function openSheet(html) { const s = $('#sheet'); s.innerHTML = `<div class="panel">${html}</div>`; s.hidden = false; }
function closeSheet() { $('#sheet').hidden = true; }
$('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') closeSheet(); });

/* ============ Telas ============ */
const modeTag = (m) => `<span class="tag ${m}">${MODES[m]}</span>`;
const stageLabel = (id) => esc(stageInfo(id).name);

const PIN = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 3h6l-1 6 3 3v2H7v-2l3-3z"/></svg>';
function tabbar(active) {
  const u = totalUnread();
  const fixo = localStorage.getItem('connectcell.menu') === '1';
  $('#app').classList.toggle('menu-fixo', fixo);
  const items = [['painel', 'Painel', ICON.home], ['conversas', 'Atendimento', ICON.chat], ['clientes', 'Clientes', ICON.users], ['vendas', 'Vendas', ICON.cart], ['catalogo', 'Catálogo', ICON.img], ['precos', 'Preços', ICON.tag], ['gestao', 'Gestão', ICON.gear]];
  $('#tabbar').innerHTML = `<div class="brand"><span class="logo"><img src="logo-mark.png" alt=""></span><div class="bt"><b>Connect</b><small>${esc(STORE)}</small></div><button class="pin ${fixo ? 'on' : ''}" data-menupin="1" title="${fixo ? 'Soltar menu (recolher)' : 'Fixar menu aberto'}" aria-label="Fixar menu">${PIN}</button></div>` + items.map(([id, label, icon]) =>
    `<a class="tab ${active === id || (id === 'conversas' && AT_PAGES.includes(active)) ? 'on' : ''}" href="#/${id}" style="text-decoration:none">${icon}<span>${label}</span>${id === 'conversas' && u ? `<b class="dot">${u}</b>` : ''}</a>`).join('') + `<div class="foot"><span class="pulse"></span><span>WhatsApp via Orkesio</span></div>`;
}

/* ---------- Painel: números do período para decidir ---------- */
const dash = { per: '7d', data: null, key: '', at: 0, busy: false };
const DASH_PER = [['hoje', 'Hoje'], ['7d', '7 dias'], ['30d', '30 dias'], ['mes', 'Este mês']];
function dashRange() {
  const H3 = 3 * 36e5, D = 864e5, now = Date.now();
  const day0 = Math.floor((now - H3) / D) * D + H3; // começo de hoje em Fortaleza (UTC-3)
  if (dash.per === 'hoje') return [day0, now];
  if (dash.per === '7d') return [day0 - 6 * D, now];
  if (dash.per === '30d') return [day0 - 29 * D, now];
  const d = new Date(now - H3); // dia 1 do mês em Fortaleza
  return [Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) + H3, now];
}
function dashLoad(force) {
  const [from, to] = dashRange();
  const key = dash.per;
  if (dash.busy || (!force && dash.key === key && Date.now() - dash.at < 45000)) return;
  dash.busy = true;
  api(`/dashboard?from=${from}&to=${to}`).then((d) => { dash.data = d; dash.key = key; dash.at = Date.now(); })
    .catch((e) => flash('Erro no painel', e.message))
    .finally(() => { dash.busy = false; if ((location.hash || '#/painel').startsWith('#/painel')) viewPainel(); });
}
const pctDelta = (cur, prev) => (prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null);
function deltaTag(cur, prev) {
  const p = pctDelta(cur, prev);
  if (p === null) return cur > 0 ? '<span class="dlt up">novo</span>' : '';
  return `<span class="dlt ${p >= 0 ? 'up' : 'down'}">${p >= 0 ? '+' : ''}${p}% vs período anterior</span>`;
}
function fmtDur(ms) {
  if (ms == null) return '-';
  const m = Math.round(ms / 60000);
  if (m < 1) return 'menos de 1 min';
  if (m < 60) return m + ' min';
  const h = Math.floor(m / 60);
  if (h >= 48) return Math.floor(h / 24) + ' dias';
  return h + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : '');
}
const fmtAgo = (t) => fmtDur(Date.now() - t);
function barRows(rows) { // [{label, n, sub}] com barras relativas
  const mx = Math.max(...rows.map((r) => r.n), 1);
  return rows.map((r) => `<div class="drow"><div class="dl"><span>${esc(r.label)}</span>${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</div><div class="brand-bar"><i style="width:${(r.n / mx) * 100}%${r.color ? ';background:' + r.color : ''}"></i></div><b class="mono">${r.val != null ? r.val : r.n}</b></div>`).join('');
}
function dashSeries(d) { // um ponto por dia do período (máx. 31) com leads e vendas
  const [from, to] = [d.from, d.to];
  const fmt = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date(t));
  const lead = Object.fromEntries(d.leadsByDay.map((x) => [x.d, x.n]));
  const sale = Object.fromEntries(d.salesByDay.map((x) => [x.d, x.t]));
  const out = [];
  for (let t = from; t <= to + 864e5 - 1 && out.length < 31; t += 864e5) {
    const k = fmt(t);
    if (out.length && out[out.length - 1].k === k) continue;
    out.push({ k, lead: lead[k] || 0, sale: sale[k] || 0 });
    if (k === fmt(to)) break;
  }
  return out;
}

function viewPainel() {
  dashLoad(false);
  const cs = state.contacts;
  const pend = cs.filter((c) => c.unread > 0 || (last(c).from === 'c' && c.mode === 'human'));
  const d = dash.data;
  const chips = `<div class="chips">${DASH_PER.map(([k, l]) => `<button class="chip ${dash.per === k ? 'on' : ''}" data-dper="${k}">${l}</button>`).join('')}</div>`;
  const head = `
    <div class="top fade-up">
      <span class="store-badge"><span class="pulse"></span>${esc(STORE)}</span>
      <h1>Painel</h1>
      <p class="sub">Vendas, leads e atendimento para decidir o que fazer</p>
    </div>${chips}`;
  const attention = `
    <div class="section">
      <div class="section-title"><h2>Precisam de atenção</h2><a href="#/conversas">Abrir conversas</a></div>
      <div class="card">${pend.length ? pend.slice(0, 4).map((c) => rowChat(c)).join('') : '<div class="empty">Tudo respondido por aqui.</div>'}</div>
    </div>`;
  if (!d) { $('#view').innerHTML = head + '<div class="section"><div class="card"><div class="empty">Carregando números...</div></div></div>' + attention; return; }

  const s = d.sales, ps = d.prevSales;
  const ticket = s.n ? s.t / s.n : 0, pTicket = ps.n ? ps.t / ps.n : 0;
  const conv = d.leads ? Math.round((s.buyers / d.leads) * 100) : 0;
  const pConv = d.prevLeads ? Math.round((ps.buyers / d.prevLeads) * 100) : 0;
  const parcPct = s.n ? Math.round((s.parc / s.n) * 100) : 0;
  const series = dashSeries(d);
  const mxL = Math.max(...series.map((x) => x.lead), 1), mxS = Math.max(...series.map((x) => x.sale), 1);
  const dayLbl = (k) => k.slice(8) + '/' + k.slice(5, 7);
  const every = series.length > 14 ? 5 : series.length > 8 ? 2 : 1;

  const kpis = `
    <div class="kpis dkpis">
      <div class="kpi green fade-up" style="--cor:var(--green)"><div class="l">Faturamento</div><div class="v">${money(s.t)}</div><div class="d">${s.n} venda${s.n === 1 ? '' : 's'} ${deltaTag(s.t, ps.t)}</div></div>
      <div class="kpi accent fade-up" style="--cor:var(--accent)"><div class="l">Ticket médio</div><div class="v">${money(ticket)}</div><div class="d">por venda ${deltaTag(ticket, pTicket)}</div></div>
      <div class="kpi blue fade-up" style="--cor:var(--blue)"><div class="l">Leads novos</div><div class="v">${d.leads}</div><div class="d">${deltaTag(d.leads, d.prevLeads) || 'no período'}</div></div>
      <div class="kpi amber fade-up" style="--cor:var(--amber)"><div class="l">Conversão</div><div class="v">${conv}%</div><div class="d">${s.buyers} comprador${s.buyers === 1 ? '' : 'es'} de ${d.leads} leads${d.prevLeads ? ` <span class="dlt ${conv >= pConv ? 'up' : 'down'}">antes ${pConv}%</span>` : ''}</div></div>
      <div class="kpi fade-up"><div class="l">Em negociação</div><div class="v">${d.pipeline.n}</div><div class="d">${d.pipeline.v ? money(d.pipeline.v) + ' em aberto' : 'orçamento e reservado'}</div></div>
      <div class="kpi fade-up"><div class="l">1ª resposta</div><div class="v">${fmtDur(d.firstResponseMs)}</div><div class="d">tempo médio ao novo lead</div></div>
    </div>`;

  const chart = `
    <div class="section">
      <div class="section-title"><h2>Leads e vendas por dia</h2></div>
      <div class="card chart">
        <div class="bars dbars">${series.map((x, i) => `<div class="bar ${i === series.length - 1 ? 'today' : ''}" title="${dayLbl(x.k)}: ${x.lead} leads, ${money(x.sale)}"><b>${x.lead || ''}</b><i style="height:${Math.max(3, (x.lead / mxL) * 70)}px"></i><i class="sale" style="height:${x.sale ? Math.max(3, (x.sale / mxS) * 30) : 0}px"></i><span>${i % every === 0 || i === series.length - 1 ? dayLbl(x.k) : ''}</span></div>`).join('')}</div>
        <div class="legend"><span><i></i>Leads</span><span><i class="g"></i>Vendas (R$)</span></div>
      </div>
    </div>`;

  const items = d.topItems.length ? barRows(d.topItems.map((x) => ({ label: x.item, n: x.n, sub: money(x.t), val: x.n }))) : '<div class="empty">Nenhuma venda no período.</div>';
  const pay = { pix: 'Pix', cartao_vista: 'Cartão à vista', cartao_parcelado: 'Cartão parcelado' };
  const payRows = d.byMethod.length ? barRows(d.byMethod.map((x) => ({ label: x.method === 'cartao_parcelado' ? `Parcelado ${x.installments}x` : pay[x.method] || x.method, n: x.n, sub: money(x.t) }))) : '<div class="empty">Sem vendas.</div>';
  const orig = d.origins.length ? d.origins.map((o) => { const [nm, cor] = ORIGINS[o.origin] || ORIGINS['']; return { label: nm, n: o.n, color: cor, sub: `${o.sold} compraram (${o.n ? Math.round((o.sold / o.n) * 100) : 0}%)` }; }) : [];
  const origHtml = orig.length ? barRows(orig) : '<div class="empty">Sem leads no período.</div>';
  const demand = d.interests.length ? barRows(d.interests.map((x) => ({ label: x.label, n: x.n, sub: `${x.sold} vendido${x.sold === 1 ? '' : 's'}`, val: x.n }))) : '<div class="empty">Ninguém adicionou aparelhos de interesse no período.</div>';

  const hrs = Array.from({ length: 24 }, (_, h) => (d.hours.find((x) => x.h === h) || { n: 0 }).n);
  const mxH = Math.max(...hrs, 1);
  const peak = hrs.indexOf(Math.max(...hrs));
  const hoursHtml = Math.max(...hrs) ? `<div class="bars hbars">${hrs.map((n, h) => `<div class="bar ${h === peak ? 'today' : ''}" title="${h}h: ${n} mensagens"><i style="height:${Math.max(2, (n / mxH) * 56)}px"></i><span>${h % 3 === 0 ? h : ''}</span></div>`).join('')}</div><div class="meta-line" style="margin:8px 0 0">Pico de mensagens dos clientes: ${peak}h às ${peak + 1}h.</div>` : '<div class="empty">Sem mensagens no período.</div>';

  const waiting = d.waiting.length ? d.waiting.map((w) => `<button class="setting" data-open="${w.phone}" style="width:100%;text-align:left"><div class="t"><b>${esc(w.name || fmtPhone(w.phone))}</b><small>${esc(w.item || 'Sem aparelho definido')}</small></div><span class="mono warn">${fmtAgo(w.t)} sem resposta</span></button>`).join('') : '<div class="empty">Ninguém esperando resposta.</div>';
  const stalled = d.stalled.length ? d.stalled.map((w) => `<button class="setting" data-open="${w.phone}" style="width:100%;text-align:left"><div class="t"><b>${esc(w.name || fmtPhone(w.phone))}</b><small>${esc(w.item || 'Sem aparelho definido')}${w.value ? ' · ' + money(w.value) : ''}</small></div><span class="mono warn">parado há ${fmtAgo(w.since)}</span></button>`).join('') : '<div class="empty">Nenhum orçamento parado há mais de 2 dias.</div>';

  const stages = stagesList().filter((st) => st.funnel === 'vendas');
  const flowTotal = Math.max(cs.length, 1);
  const funil = `<div class="funnel" style="margin:4px 0 10px">${stages.map((st) => `<i title="${esc(st.name)}" style="flex:${Math.max(cs.filter((c) => c.stage === st.key).length, 0.25)};background:${st.color}"></i>`).join('')}</div>` +
    stages.map((st) => { const n = cs.filter((c) => c.stage === st.key).length; return `<div class="drow"><div class="dl"><span>${esc(st.name)}</span></div><div class="brand-bar"><i style="width:${(n / flowTotal) * 100}%;background:${st.color}"></i></div><b class="mono">${n}</b></div>`; }).join('');

  const alerts = [];
  if (d.overdueTasks) alerts.push(`<a class="alert" href="#/tarefas"><b>${d.overdueTasks}</b> tarefa${d.overdueTasks === 1 ? '' : 's'} atrasada${d.overdueTasks === 1 ? '' : 's'}</a>`);
  if (d.waiting.length) alerts.push(`<a class="alert" href="#/conversas"><b>${d.waiting.length}</b> cliente${d.waiting.length === 1 ? '' : 's'} esperando resposta</a>`);
  if (d.stalled.length) alerts.push(`<a class="alert" href="#/funil"><b>${d.stalled.length}</b> orçamento${d.stalled.length === 1 ? '' : 's'} parado${d.stalled.length === 1 ? '' : 's'} há mais de 2 dias</a>`);
  if (d.lost) alerts.push(`<a class="alert" href="#/funil"><b>${d.lost}</b> lead${d.lost === 1 ? '' : 's'} perdido${d.lost === 1 ? '' : 's'} no período</a>`);

  $('#view').innerHTML = head + kpis +
    (alerts.length ? `<div class="alerts">${alerts.join('')}</div>` : '') + chart + `
    <div class="dgrid">
      <div class="section"><div class="section-title"><h2>Aparelhos mais vendidos</h2></div><div class="card dcard">${items}</div></div>
      <div class="section"><div class="section-title"><h2>Procura x venda</h2></div><div class="card dcard">${demand}</div></div>
      <div class="section"><div class="section-title"><h2>De onde vêm os leads</h2></div><div class="card dcard">${origHtml}</div></div>
      <div class="section"><div class="section-title"><h2>Forma de pagamento</h2><span class="meta-line" style="margin:0">${parcPct}% parcelado</span></div><div class="card dcard">${payRows}</div></div>
      <div class="section"><div class="section-title"><h2>Horário das mensagens</h2></div><div class="card dcard">${hoursHtml}</div></div>
      <div class="section"><div class="section-title"><h2>Funil agora</h2><a href="#/funil">Ver funil</a></div><div class="card dcard">${funil}</div></div>
      <div class="section"><div class="section-title"><h2>Esperando resposta</h2></div><div class="card">${waiting}</div></div>
      <div class="section"><div class="section-title"><h2>Orçamentos parados</h2></div><div class="card">${stalled}</div></div>
    </div>` + attention;
}

function rowChat(c) {
  const l = last(c);
  const pre = (l.from === 'me' ? 'Você: ' : l.from === 'bot' ? 'IA: ' : '') + (l.text || 'Sem mensagens');
  return `<button class="row ${isDesk() && openId() === c.id ? 'sel' : ''}" data-open="${c.id}">
    <div class="avatar">${esc(initials(c.name))}</div>
    <div class="body">
      <div class="l1"><span class="name">${esc(c.name)}</span><span class="time mono ${c.unread ? 'unread' : ''}">${fmtList(l.t)}</span></div>
      <div class="l2"><span class="preview ${c.unread ? 'unread' : ''}">${esc(pre)}</span>${c.unread ? `<span class="badge-n">${c.unread}</span>` : modeTag(c.mode)}</div>
    </div></button>`;
}

function viewConversas() {
  const q = ui.chatQuery.toLowerCase();
  const f = ui.chatFilter;
  const open = state.contacts.filter((c) => (f === 'resolvidas' ? c.status === 'resolvido' : c.status !== 'resolvido'));
  const list = open
    .filter((c) => !ui.chatStage || c.stage === ui.chatStage)
    .filter((c) => (f === 'todas' || f === 'resolvidas' ? true : f === 'naolidas' ? c.unread > 0 : f === 'auto' ? c.mode === 'auto' : c.mode === 'human'))
    .filter((c) => !q || c.name.toLowerCase().includes(q) || c.phone.includes(q) || c.item.toLowerCase().includes(q))
    .sort((a, b) => b.last_at - a.last_at);
  const count = (fn) => state.contacts.filter((c) => c.status !== 'resolvido' && fn(c)).length;
  const chips = [['todas', 'Todas', count(() => true)], ['naolidas', 'Não lidas', count((c) => c.unread > 0)], ['auto', 'Automático', count((c) => c.mode === 'auto')], ['human', 'Humano', count((c) => c.mode === 'human')], ['resolvidas', 'Resolvidas', state.contacts.filter((c) => c.status === 'resolvido').length]];
  $('#view').innerHTML = `
    ${atTabs('conversas')}
    <div class="top"><h1>Conversas</h1><p class="sub">Atendimento ao vivo</p></div>
    <label class="search">${ICON.search}<input id="q" type="search" placeholder="Buscar nome, telefone ou aparelho" value="${esc(ui.chatQuery)}" autocomplete="off" /></label>
    <div class="chips">${chips.map(([id, l, n]) => `<button class="chip ${f === id ? 'on' : ''}" data-chatf="${id}">${l}<span class="c">${n}</span></button>`).join('')}</div>
    <div class="filters"><select class="inp" id="cstage">${opt('', 'Todas as etapas', ui.chatStage)}${stagesList().map((s) => opt(s.key, s.name, ui.chatStage)).join('')}</select></div>
    <div class="list">${list.length ? list.map(rowChat).join('') : (state.contacts.length ? '<div class="empty">Nenhuma conversa encontrada.</div>' : '<div class="empty">Nenhuma conversa ainda.<br>Mande uma mensagem para o WhatsApp da loja e ela aparece aqui.</div>')}</div>`;
}

const UNDECR = 'Mensagem não chegou (o WhatsApp não conseguiu abrir). Peça para o cliente reenviar.';
function undecr(t) { return /^\[Undecryptable\]/i.test(t || '') ? UNDECR : t; }
function msgHtml(m) {
  if (m.from === 'sys') return m.type === 'etapa' ? `<div class="sys etapa" data-mid="${m.id}">${esc(m.text)}<span class="mono"> · ${fmtDiaMes(m.t)} ${fmtTime(m.t)}</span></div>` : `<div class="sys">${esc(m.text)}</div>`;
  const by = m.from === 'bot' ? '<div class="by">Atendimento automático</div>' : '';
  const mark = m.type && m.type !== 'texto' ? '' : (m.text === UNDECR ? UNDECR : markerLabel(m.text));
  const content = m.type && m.type !== 'texto' ? mediaHtml(m) : mark ? `<span class="m-marker">${esc(mark)}</span>` : esc(m.text);
  return `<div class="msg ${m.from}" data-mid="${m.id}">${by}${content}<div class="meta">${fmtDiaMes(m.t)} · ${fmtTime(m.t)}</div></div>`;
}
function typingHtml(c) {
  if (!ui.typing || ui.typing.id !== c.id) return '';
  return `<div class="typing ${ui.typing.who === 'bot' ? 'right' : ''}"><i></i><i></i><i></i></div>`;
}

function viewChat(id) {
  const c = byId(id);
  if (!c) { location.hash = '#/conversas'; return; }
  if (c.unread > 0) markRead(c);
  const v = isDesk() ? $('#detail') : $('#view');
  v.className = isDesk() ? 'detail chat' : 'view chat';
  const desk = isDesk();
  v.innerHTML = (desk ? '<div class="chat-main">' : '') + `
    <header class="chat-head">
      <button class="icon-btn" data-back aria-label="Voltar">${ICON.back}</button>
      <div class="avatar sm">${esc(initials(c.name))}</div>
      <div class="who"><b>${esc(c.name)}</b><small id="status">${esc(c.phone)}${c.item ? ' · ' + esc(c.item) : ''}</small></div>
      <button class="head-btn" data-task-new="${c.id}">Tarefa</button>
      <button class="head-btn" data-resolve="${c.id}">${c.status === 'resolvido' ? 'Reabrir' : 'Resolver'}</button>
      <button class="icon-btn" data-client="${c.id}" aria-label="Dados do lead">${ICON.more}</button>
    </header>
    <div class="modebar" id="modebar">${Object.entries(MODES).map(([k, l]) => `<button data-mode="${k}" class="${c.mode === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="msgs" id="msgs"></div>
    <div class="picker" id="picker" hidden></div>
    ${mediaBars()}
    <form class="composer" id="composer">
      <button class="bolt" type="button" data-bolt aria-label="Respostas rápidas"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" width="20" height="20"><path d="M13 3L5 14h6l-1 7 8-11h-6z"/></svg></button>
      ${mediaButtons()}
      <textarea id="input" rows="1" placeholder="Digite uma mensagem" enterkeyhint="send"></textarea>
      <button class="send" type="submit" id="sendbtn" aria-label="Enviar" disabled>${ICON.send}</button>
    </form>` + (desk ? '</div><aside class="lead-card" id="leadcard"></aside>' : '');
  paintChat(c, true);
  loadReplies().catch(() => {});
  loadMessages(c, true).catch(() => {});
}

function paintChat(c, force) {
  const box = $('#msgs');
  if (!box) return;
  syncLeadCard(c);
  const near = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  syncMessages(box, c);
  if (force || near) box.scrollTop = box.scrollHeight;
  $('#modebar').innerHTML = Object.entries(MODES).map(([k, l]) => `<button data-mode="${k}" class="${c.mode === k ? 'on' : ''}">${l}</button>`).join('');
  const st = $('#status');
  if (ui.typing && ui.typing.id === c.id) { st.textContent = ui.typing.who === 'bot' ? 'IA digitando...' : 'digitando...'; st.className = 'live'; }
  else { st.textContent = c.phone + (c.item ? ' · ' + c.item : ''); st.className = ''; }
}

function viewClientes() {
  const q = ui.cliQuery.toLowerCase();
  const s = ui.cliStage;
  const list = state.contacts.filter((c) => (s === 'todos' || c.stage === s) && (!q || c.name.toLowerCase().includes(q) || c.phone.includes(q)));
  const n = (id) => state.contacts.filter((c) => c.stage === id).length;
  $('#view').innerHTML = `
    <div class="top"><h1>Clientes</h1><p class="sub">Funil de atendimento</p></div>
    <div class="pbtns" style="padding-left:0;padding-right:0"><a class="btn primary" href="#/cadastro" style="text-decoration:none">Cadastrar cliente</a><a class="btn" href="#/venda-nova" style="text-decoration:none">Nova venda</a></div>
    <label class="search">${ICON.search}<input id="q" type="search" placeholder="Buscar cliente" value="${esc(ui.cliQuery)}" autocomplete="off" /></label>
    <div class="chips">
      <button class="chip ${s === 'todos' ? 'on' : ''}" data-clis="todos">Todos<span class="c">${state.contacts.length}</span></button>
      ${stagesList().map((st) => `<button class="chip ${s === st.key ? 'on' : ''}" data-clis="${st.key}">${esc(st.name)}<span class="c">${n(st.key)}</span></button>`).join('')}
    </div>
    <div class="list">${list.length ? list.map((c) => `
      <button class="row" data-profile="${c.id}">
        <div class="avatar">${esc(initials(c.name))}</div>
        <div class="body">
          <div class="l1"><span class="name">${esc(c.name)}</span><span class="tag stage s-${c.stage}">${stageLabel(c.stage)}</span></div>
          <div class="l2"><span class="preview">${esc(c.item || 'Aparelho não definido')}</span>${modeTag(c.mode)}</div>
        </div></button>`).join('') : '<div class="empty">Nenhum cliente neste filtro.</div>'}</div>`;
}

function iaSmall(ia) {
  if (ia && !ia.key) return 'A chave da Anthropic ainda não foi colocada no Cloudflare. Sem ela a IA não funciona.';
  return 'A IA lê as conversas e move o cliente de etapa sozinha (orçamento enviado, negociação, perdido). Ela não responde ao cliente e nunca marca venda ganha.';
}

function viewGestao() {
  const s = state.settings;
  const sw = (k, on) => `<button class="switch ${on ? 'on' : ''}" data-toggle="${k}" role="switch" aria-checked="${on}" aria-label="Alternar"></button>`;
  $('#view').innerHTML = `
    <div class="top"><h1>Gestão</h1><p class="sub">${esc(STORE)}</p></div>
    <div class="section"><div class="section-title"><h2>Atendimento automático</h2></div></div>
    <div class="group card">
      <div class="setting"><div class="t"><b>IA responde novos contatos</b><small>Desligado: um contato novo fica sem resposta automática até você ligar o modo Automático na conversa. Recomendado durante os testes.</small></div>${sw('default_mode', s.default_mode === 'auto')}</div>
      <div class="setting"><div class="t"><b>Promoções ativas</b><small>A IA divulga as ofertas da semana</small></div>${sw('promo', s.promo)}</div>
      <div class="setting"><div class="t"><b>IA organiza as etapas</b><small>${iaSmall(s.ia_etapas)}</small></div>${sw('ia_etapas', !!(s.ia_etapas && s.ia_etapas.on))}</div>
      ${s.ia_etapas && s.ia_etapas.on && s.ia_etapas.key ? '<div class="setting"><div class="t"><b>Organizar conversas existentes</b><small id="ia-res">A IA lê as conversas que ainda não passaram por ela, 8 por vez.</small></div><button class="btn" data-iarun="1">Organizar agora</button></div>' : ''}
      <div class="setting"><div class="t"><b>Avisos de mensagem</b><small>Mostrar aviso quando chegar cliente (neste aparelho)</small></div>${sw('notify', prefs.notify)}</div>
    </div>
    <div class="section"><div class="section-title"><h2>Saudação de anúncio</h2></div></div>
    <div class="group card">
      <div class="setting" style="display:block"><div class="t"><b>Frases que ativam a saudação</b><small>Só quem vier do anúncio recebe a saudação automática. Uma frase por linha: se a primeira mensagem do cliente tiver uma delas (sem diferenciar maiúscula ou acento), o robô saúda. Quem escrever outra coisa fica para a equipe.</small></div>
      <textarea id="ad-triggers" rows="7" style="width:100%;margin-top:10px;background:transparent;color:inherit;border:1px solid var(--border,#333);border-radius:8px;padding:10px;font:inherit">${esc(s.ad_triggers || '')}</textarea>
      <button class="btn primary" data-adsave="1" style="margin-top:10px">Salvar frases</button></div>
    </div>
    <div class="section"><div class="section-title"><h2>Loja e horário</h2></div></div>
    <div class="group card">
      <div class="setting"><div class="t"><b>${esc(STORE)}</b><small>Horário de atendimento</small></div><span class="hours">${esc(s.hours)}</span></div>
    </div>
    <div class="section"><div class="section-title"><h2>Conexão</h2></div></div>
    <div class="group card">
      <div class="setting"><div class="t"><b>WhatsApp via Orkesio</b><small>As mensagens chegam pelo n8n e aparecem aqui sozinhas</small></div><span class="status-dot on" style="margin:0"></span></div>
    </div>
    <div class="section" style="margin-top:12px"><button class="btn danger block" data-logout>Sair</button></div>`;
}


/* ============ Preços ============ */
const COLORS = ['preto', 'branco', 'azul', 'roxo', 'verde', 'cinza', 'laranja', 'amarelo', 'rosa', 'dourado', 'prata', 'vermelho', 'titanio', 'titânio'];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const numOrNull = (v) => { const s = String(v).trim().replace(/\./g, '').replace(',', '.'); if (!s) return null; const n = Number(s); return isNaN(n) ? NaN : n; };
const fmtIn = (n) => (n == null ? '' : Number(n).toFixed(2).replace('.', ','));
const catOf = (name) => (/tablet|\bpad\b/i.test(name) ? 'tablet' : 'celular');
const brandOf = (name) => (/hotwav|hoteav/i.test(name) ? 'Hotwav' : /samsung/i.test(name) ? 'Samsung' : /black\s*shark/i.test(name) ? 'Black Shark' : /iphone/i.test(name) ? 'iPhone' : /poco/i.test(name) ? 'Poco' : /realme/i.test(name) ? 'Realme' : /infinix/i.test(name) ? 'Infinix' : /redmi|xiaomi|\bmi\b/i.test(name) ? 'Xiaomi' : '');

async function loadProducts() {
  const d = await api('/products');
  ui.products = d.products;
}

function filteredProducts() {
  const q = ui.prodQuery.trim().toLowerCase();
  return ui.products.filter((p) => (ui.prodCat === 'todos' || p.category === ui.prodCat || (ui.prodCat === 'off' && !p.active))
    && (!q || (p.name + ' ' + p.spec + ' ' + p.brand + ' ' + p.colors).toLowerCase().includes(q)));
}

function viewPrecos() {
  $('#view').innerHTML = '<div class="top"><h1>Preços</h1><p class="sub">Carregando...</p></div>';
  loadProducts().then(() => { if (location.hash.startsWith('#/precos')) paintPrecos(true); }).catch((e) => flash('Erro', e.message));
}

function paintPrecos(full) {
  const list = filteredProducts();
  const n = ui.products.length;
  const row = (p) => `<button class="row prod ${p.active ? '' : 'inactive'}" data-prod="${p.id}"><div class="body"><div class="l1"><span class="name">${esc(p.name)} <span class="spec mono">${esc(p.spec)}</span></span><span class="time mono" style="color:${p.price > 0 ? 'var(--text)' : 'var(--amber)'};font-size:13px">${p.price > 0 ? money(p.price) : 'Definir preço'}</span></div><div class="l2"><span class="preview">${esc(p.colors || 'Sem cores')}</span><span class="time mono">${p.calc && p.calc.i10 ? '10x ' + money(p.calc.i10) : ''}</span></div></div></button>`;
  const rows = list.length ? `<div class="group card">${list.map(row).join('')}</div>` : `<div class="empty"><b>${n ? 'Nada encontrado' : 'Tabela vazia'}</b><p>${n ? 'Tente outro termo.' : 'Toque em Importar lista e cole a lista de preços do WhatsApp.'}</p></div>`;
  const cats = [['todos', 'Todos'], ['celular', 'Celulares'], ['tablet', 'Tablets'], ['off', 'Inativos']];
  const html = `
    <div class="top"><h1>Preços</h1><p class="sub">${n} aparelhos. A IA só cita preços desta tabela.</p></div>
    <div class="toolbar"><button class="btn primary" data-pnew>Novo</button><button class="btn" data-pimport>Importar lista</button><button class="btn" data-padjust>Reajustar %</button><button class="btn" data-pfees>Parcelas</button></div>
    <div class="search"><span class="ic">${ICON.search}</span><input id="q" placeholder="Buscar modelo, marca ou cor" value="${esc(ui.prodQuery)}" autocomplete="off"></div>
    <div class="chips">${cats.map(([id, l]) => `<button class="chip ${ui.prodCat === id ? 'on' : ''}" data-pcat="${id}">${l}</button>`).join('')}</div>
    <div id="plist" class="section">${rows}</div>`;
  if (full || !$('#plist')) { $('#view').innerHTML = html; const q = $('#q'); if (q && ui.prodQuery) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
  else { $('#plist').innerHTML = rows; document.querySelectorAll('[data-pcat]').forEach((b) => b.classList.toggle('on', b.dataset.pcat === ui.prodCat)); }
}


/* ============ Catálogo (foto + memórias + preço por modelo) ============ */
const pkey = (n) => String(n).toLowerCase().replace(/\s+/g, ' ').trim();
function repaintProducts() { if (location.hash.startsWith('#/catalogo')) paintCatalogo(true); else if (location.hash.startsWith('#/aparelho')) paintAparelho(); else paintPrecos(true); }
const slugOf = (n) => pkey(n).replace(/ /g, '-');
function repaintCat() { if (location.hash.startsWith('#/aparelho')) paintAparelho(); else paintCatalogo(true); }
async function loadPhotos() { const d = await api('/catalog/photos'); ui.photos = {}; d.photos.forEach((p) => { ui.photos[p.key] = p; }); }
function viewCatalogo() {
  $('#view').innerHTML = '<div class="top"><h1>Catálogo</h1><p class="sub">Carregando...</p></div>';
  Promise.all([loadProducts(), loadPhotos()]).then(() => { if (location.hash.startsWith('#/catalogo')) paintCatalogo(true); }).catch((e) => flash('Erro', e.message));
}
function catalogGroups() {
  const q = ui.prodQuery.trim().toLowerCase(); const map = new Map();
  ui.products.filter((p) => p.active || ui.catAll).forEach((p) => {
    if (ui.catBrand && p.brand !== ui.catBrand) return;
    if (q && !(p.name + ' ' + p.spec + ' ' + p.brand + ' ' + p.colors).toLowerCase().includes(q)) return;
    const k = pkey(p.name); if (!map.has(k)) map.set(k, { key: k, name: p.name, brand: p.brand, items: [] }); map.get(k).items.push(p);
  });
  return [...map.values()];
}
function paintCatalogo(full) {
  const groups = catalogGroups();
  const brands = [...new Set(ui.products.map((p) => p.brand).filter(Boolean))];
  const card = (g) => {
    const ph = ui.photos[g.key];
    const prices = g.items.filter((i) => i.price > 0).map((i) => i.price);
    const from = prices.length ? 'a partir de ' + money(Math.min(...prices)) : 'Sem preço';
    return `<div class="ccard"><button class="cimg ${ph ? '' : 'vazio'}" data-apar="${esc(slugOf(g.name))}">${ph ? `<img loading="lazy" alt="${esc(g.name)}" src="/api/foto/${ph.id}?v=${ph.v}">` : '<span>Sem foto</span>'}</button>
      <div class="cbody"><b class="cname"><a class="alink" href="#/aparelho/${encodeURIComponent(slugOf(g.name))}">${esc(g.name)}</a></b><small class="mono cfrom">${from}</small>
      <div class="cvars">${g.items.map((i) => `<button class="cvar ${i.active ? '' : 'off'}" data-prod="${i.id}"><span class="mono">${esc(i.spec || 'Padrão')}</span><span class="mono">${i.price > 0 ? money(i.price) : 'Definir'}</span></button>`).join('')}</div>
      ${g.items.some((i) => i.colors) ? `<small class="ccolors">${esc([...new Set(g.items.flatMap((i) => (i.colors || '').split(',').map((c) => c.trim()).filter(Boolean)))].join(', '))}</small>` : ''}</div></div>`;
  };
  const grid = groups.length ? `<div class="cgrid">${groups.map(card).join('')}</div>` : '<div class="empty"><b>Nada encontrado</b><p>Tente outro termo ou marca.</p></div>';
  const withPhoto = groups.filter((g) => ui.photos[g.key]).length;
  const html = `<div class="top"><h1>Catálogo</h1><p class="sub">${groups.length} modelos, ${withPhoto} com foto. Toque no aparelho para ver as especificações e o link de venda.</p></div>
    <div class="search"><span class="ic">${ICON.search}</span><input id="q" placeholder="Buscar modelo, marca ou cor" value="${esc(ui.prodQuery)}" autocomplete="off"></div>
    <div class="chips"><button class="chip ${ui.catBrand ? '' : 'on'}" data-ccat="_todas">Todas</button>${brands.map((b) => `<button class="chip ${ui.catBrand === b ? 'on' : ''}" data-ccat="${esc(b)}">${esc(b)}</button>`).join('')}</div>
    <div id="plist" class="section">${grid}</div>`;
  if (full || !$('#plist')) { $('#view').innerHTML = html; const q = $('#q'); if (q && ui.prodQuery) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
  else { $('#plist').innerHTML = grid; document.querySelectorAll('[data-ccat]').forEach((b) => b.classList.toggle('on', (b.dataset.ccat === '_todas' && !ui.catBrand) || b.dataset.ccat === ui.catBrand)); }
}
/* ============ Perfil do aparelho ============ */
async function loadSpecs() { const d = await api('/catalog/specs'); ui.specs = {}; d.specs.forEach((x) => { ui.specs[x.key] = x; }); }
function curSlug() { return decodeURIComponent((location.hash.split('/')[2] || '')).toLowerCase(); }
function viewAparelho() {
  $('#view').innerHTML = '<div class="top"><h1>Aparelho</h1><p class="sub">Carregando...</p></div>';
  Promise.all([loadProducts(), loadPhotos(), loadSpecs()]).then(() => { if (location.hash.startsWith('#/aparelho')) paintAparelho(); }).catch((e) => flash('Erro', e.message));
}
function specGroups(text) {
  const out = []; let cur = { t: 'Especificações', rows: [] };
  String(text || '').split(/\r?\n/).forEach((raw) => {
    const l = raw.trim(); if (!l) return;
    if (l.startsWith('##')) { if (cur.rows.length) out.push(cur); cur = { t: l.replace(/^#+\s*/, ''), rows: [] }; return; }
    const i = l.indexOf(':'); cur.rows.push(i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : ['', l]);
  });
  if (cur.rows.length) out.push(cur); return out;
}
function paintAparelho() {
  const slug = curSlug(); const items = ui.products.filter((p) => slugOf(p.name) === slug);
  if (!items.length) { $('#view').innerHTML = '<div class="top"><a class="backlink" href="#/catalogo">Voltar ao catálogo</a><h1>Aparelho não encontrado</h1></div>'; return; }
  const name = items[0].name, key = pkey(name), ph = ui.photos[key], sp = (ui.specs || {})[key] || { text: '', source: '' };
  const wa = (state.settings.store_whatsapp || '').replace(/\D/g, '');
  const link = location.origin + '/p/' + slugOf(name);
  const colors = [...new Set(items.flatMap((i) => (i.colors || '').split(',').map((c) => c.trim()).filter(Boolean)))];
  const groups = specGroups(sp.text);
  const vars = items.map((i) => `<button class="cvar ${i.active ? '' : 'off'}" data-prod="${i.id}"><span class="mono">${esc(i.spec || 'Padrão')}</span><span class="mono">${i.price > 0 ? money(i.price) : 'Definir preço'}</span></button>`).join('');
  $('#view').innerHTML = `<div class="top"><a class="backlink" href="#/catalogo">Voltar ao catálogo</a><h1>${esc(name)}</h1><p class="sub">${esc(items[0].brand || '')}${colors.length ? ' · ' + esc(colors.join(', ')) : ''}</p></div>
  <div class="aparelho">
    <div class="ap-left"><div class="ap-pic ${ph ? '' : 'vazio'}">${ph ? `<img alt="${esc(name)}" src="/api/foto/${ph.id}?v=${ph.v}">` : '<span>Sem foto</span>'}</div>
      <button class="btn block" data-cphoto="${esc(name)}">${ph ? 'Trocar foto' : 'Adicionar foto'}</button></div>
    <div class="ap-right">
      <div class="section ap-card"><h3 class="ap-h">Preços</h3><div class="cvars">${vars}</div><p class="meta-line">Toque em uma memória para editar o preço.</p></div>
      <div class="section ap-card ap-sell"><h3 class="ap-h">Link de venda online</h3>
        <p class="meta-line">Página pública do aparelho, sem login: foto, especificações, preço, parcelas e botão Comprar pelo WhatsApp. Cole no Instagram, bio ou anúncio.</p>
        <input class="inp mono" readonly value="${esc(link)}" onfocus="this.select()">
        <div class="actions"><button class="btn" data-acopy="${esc(link)}">Copiar link</button><a class="btn primary" style="text-align:center" target="_blank" rel="noopener" href="${esc(link)}">Abrir página</a></div>
        <p class="meta-line">${wa ? 'Pedidos chegam no WhatsApp ' + esc(wa) + '.' : 'Falta o WhatsApp da loja: sem ele o botão de compra não aparece.'} <button class="linkbtn" data-awa="1">${wa ? 'Alterar número' : 'Definir número'}</button></p></div>
      <div class="section ap-card"><div class="ap-hrow"><h3 class="ap-h">Especificações</h3><button class="btn" data-aspec="1">Editar</button></div>
        ${groups.length ? groups.map((g) => `<div class="spec-g"><b>${esc(g.t)}</b>${g.rows.map(([l, v]) => `<div class="spec-r">${l ? `<span>${esc(l)}</span>` : ''}<span class="mono">${esc(v)}</span></div>`).join('')}</div>`).join('') : '<p class="meta-line">Ainda sem especificações. Toque em Editar para preencher.</p>'}
        ${sp.source ? `<p class="meta-line">Fonte: <a href="${esc(sp.source)}" target="_blank" rel="noopener">${esc((() => { try { return new URL(sp.source).hostname; } catch { return sp.source; } })())}</a></p>` : ''}</div>
    </div></div>`;
}
function specSheet() {
  const slug = curSlug(); const it = ui.products.find((p) => slugOf(p.name) === slug); if (!it) return;
  const sp = (ui.specs || {})[pkey(it.name)] || { text: '', source: '' };
  openSheet(`<h3>Especificações de ${esc(it.name)}</h3>
    <p class="meta-line">Uma linha por item, no formato "Item: valor". Para criar um grupo, escreva uma linha começando com ## (ex.: ## Tela).</p>
    <textarea class="inp" id="sp-text" rows="14" style="font-size:14px" placeholder="## Tela&#10;Tamanho: 6,59 pol.&#10;Painel: AMOLED 120 Hz">${esc(sp.text)}</textarea>
    <label class="lbl">Fonte (link da página oficial)</label><input class="inp" id="sp-src" value="${esc(sp.source)}" placeholder="https://...">
    <div class="actions"><button class="btn" data-sheet-close>Cancelar</button><button class="btn primary" data-aspecsave="${esc(it.name)}">Salvar</button></div>`);
}
function waSheet() {
  openSheet(`<h3>WhatsApp da loja</h3><p class="meta-line">Número que recebe os pedidos da página de venda, com DDD (ex.: 85999998888).</p>
    <input class="inp mono" id="wa-num" inputmode="tel" value="${esc(state.settings.store_whatsapp || '')}" placeholder="85999998888">
    <div class="actions"><button class="btn" data-sheet-close>Cancelar</button><button class="btn primary" data-awasave="1">Salvar</button></div>`);
}
function photoSheet(name) {
  const ph = ui.photos[pkey(name)];
  openSheet(`<h3>Foto de ${esc(name)}</h3>
    ${ph ? `<div class="cprev"><img alt="" src="/api/foto/${ph.id}?v=${ph.v}"></div>` : '<p class="meta-line">Este modelo ainda não tem foto.</p>'}
    <input type="file" id="c-file" accept="image/*" data-cname="${esc(name)}" hidden>
    <div class="actions"><button class="btn" data-sheet-close>Fechar</button><label class="btn primary" for="c-file" style="cursor:pointer;text-align:center">${ph ? 'Trocar foto' : 'Escolher foto'}</label></div>
    ${ph ? `<button class="btn danger block" style="margin-top:8px" data-cdel="${esc(name)}">Remover foto</button>` : ''}`);
}
async function photoDelete(name) {
  try { await api('/catalog/photo?name=' + encodeURIComponent(name), { method: 'DELETE' }); await loadPhotos(); closeSheet(); repaintCat(); } catch (e) { flash('Erro', e.message); }
}
function shrinkImage(file) {
  return new Promise((ok, fail) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const m = 640, k = Math.min(1, m / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.82).split(',')[1]);
    };
    img.onerror = () => fail(new Error('Não consegui abrir essa imagem'));
    img.src = url;
  });
}
document.addEventListener('change', async (e) => {
  const f = e.target; if (!f || f.id !== 'c-file' || !f.files[0]) return;
  try { flash('Enviando foto', 'Aguarde um instante...'); const data = await shrinkImage(f.files[0]); await api('/catalog/photo', { method: 'POST', body: { name: f.dataset.cname, data } }); await loadPhotos(); closeSheet(); repaintCat(); } catch (err) { flash('Erro', err.message); }
});

function prodSheet(id) {
  const p = id ? ui.products.find((x) => String(x.id) === String(id)) : { name: '', spec: '', colors: '', price: '', inst10: null, inst12: null, active: 1, brand: '', category: 'celular' };
  const f = state.settings;
  const hint = f.fee10_pct || f.fee12_pct ? 'Em branco: calculado pelas taxas em Parcelas.' : 'Em branco: o cartão sai sem parcelas. Defina as taxas em Parcelas.';
  openSheet(`
    <h3>${id ? 'Editar aparelho' : 'Novo aparelho'}</h3>
    <label class="lbl">Modelo</label><input class="inp" id="p-name" value="${esc(p.name)}" placeholder="Poco X8 Pro 5G">
    <div class="two"><div><label class="lbl">Memória</label><input class="inp" id="p-spec" value="${esc(p.spec)}" placeholder="8GB/256GB"></div><div><label class="lbl">Marca</label><input class="inp" id="p-brand" value="${esc(p.brand)}" placeholder="Poco"></div></div>
    <label class="lbl">Cores (separadas por vírgula)</label><input class="inp" id="p-colors" value="${esc(p.colors)}" placeholder="Preto, Branco, Verde">
    <label class="lbl">À vista (PIX/espécie)</label><input class="inp mono" id="p-price" inputmode="decimal" value="${esc(fmtIn(p.price))}" placeholder="2599,90">
    <div class="two"><div><label class="lbl">Parcela 10x</label><input class="inp mono" id="p-i10" inputmode="decimal" value="${esc(fmtIn(p.inst10))}" placeholder="auto"></div><div><label class="lbl">Parcela 12x</label><input class="inp mono" id="p-i12" inputmode="decimal" value="${esc(fmtIn(p.inst12))}" placeholder="auto"></div></div>
    <p class="meta-line">${hint}</p>
    <div class="two"><div><label class="lbl">Tipo</label><select class="inp" id="p-cat"><option value="celular" ${p.category === 'celular' ? 'selected' : ''}>Celular</option><option value="tablet" ${p.category === 'tablet' ? 'selected' : ''}>Tablet</option></select></div><div><label class="lbl">Na tabela da IA</label><select class="inp" id="p-active"><option value="1" ${p.active ? 'selected' : ''}>Disponível</option><option value="0" ${p.active ? '' : 'selected'}>Esgotado / oculto</option></select></div></div>
    <div class="actions"><button class="btn" data-sheet-close>Cancelar</button><button class="btn primary" data-psave="${id || 'new'}">Salvar</button></div>
    ${id ? `<button class="btn danger block" style="margin-top:8px" data-pdel="${id}">Excluir</button>` : ''}`);
}

async function prodSave(id) {
  const price = numOrNull($('#p-price').value), i10 = numOrNull($('#p-i10').value), i12 = numOrNull($('#p-i12').value);
  const name = $('#p-name').value.trim();
  if (!name) return flash('Falta o modelo', 'Escreva o nome do aparelho.');
  if (price == null || isNaN(price) || price < 0) return flash('Preço inválido', 'Digite o valor à vista, ex: 2599,90 (ou 0 para deixar sem preço)');
  if (isNaN(i10) || isNaN(i12)) return flash('Parcela inválida', 'Use só números, ex: 292,27');
  const body = { name, spec: $('#p-spec').value.trim(), brand: $('#p-brand').value.trim() || brandOf(name), colors: $('#p-colors').value.trim(), price, inst10: i10, inst12: i12, category: $('#p-cat').value, active: $('#p-active').value === '1' ? 1 : 0 };
  try {
    if (id === 'new') await api('/products', { method: 'POST', body }); else await api('/products/' + id, { method: 'PUT', body });
    closeSheet(); await loadProducts(); repaintProducts();
  } catch (e) { flash('Erro', e.message); }
}

async function prodDelete(id) {
  if (!confirm('Excluir este aparelho da tabela?')) return;
  try { await api('/products/' + id, { method: 'DELETE' }); closeSheet(); await loadProducts(); repaintProducts(); } catch (e) { flash('Erro', e.message); }
}

function adjustSheet() {
  openSheet(`
    <h3>Reajustar preços</h3><p class="meta-line">Soma ou subtrai uma porcentagem de todos os aparelhos. As parcelas fixas também são reajustadas.</p>
    <label class="lbl">Porcentagem (use negativo para baixar)</label><input class="inp mono" id="a-pct" inputmode="decimal" placeholder="3 ou -2,5">
    <label class="lbl">Aplicar em</label><select class="inp" id="a-cat"><option value="">Todos</option><option value="celular">Só celulares</option><option value="tablet">Só tablets</option></select>
    <div class="actions"><button class="btn" data-sheet-close>Cancelar</button><button class="btn primary" data-pdoadjust>Aplicar</button></div>`);
}
async function doAdjust() {
  const pct = numOrNull($('#a-pct').value);
  if (pct == null || isNaN(pct) || pct === 0 || Math.abs(pct) > 50) return flash('Porcentagem inválida', 'Digite um valor entre -50 e 50.');
  try { await api('/products/adjust', { method: 'POST', body: { percent: pct, category: $('#a-cat').value || undefined } }); closeSheet(); await loadProducts(); paintPrecos(true); flash('Preços reajustados', (pct > 0 ? '+' : '') + String(pct).replace('.', ',') + '%'); } catch (e) { flash('Erro', e.message); }
}

function feesSheet() {
  const f = state.settings.fees || {};
  openSheet(`
    <h3>Parcelas no cartão</h3><p class="meta-line">Pix e cartão à vista não têm taxa. No parcelado de 2x a 18x a taxa é sempre do cliente: o valor à vista é somado a ela e dividido pelas parcelas. Deixe em branco a parcela que você não trabalha. Parcelas digitadas no aparelho (10x e 12x) têm prioridade.</p>
    <div class="fees">${Array.from({ length: 17 }, (_, i) => i + 2).map((n) => `<div><label class="lbl">${n}x (%)</label><input class="inp mono fee-in" data-n="${n}" inputmode="decimal" value="${esc(String(f[n] || '').replace('.', ','))}" placeholder="0"></div>`).join('')}</div>
    <div class="actions"><button class="btn" data-sheet-close>Cancelar</button><button class="btn primary" data-psavefees>Salvar</button></div>`);
}
async function saveFees() {
  const fees = {};
  for (const el of document.querySelectorAll('.fee-in')) {
    const v = numOrNull(el.value);
    if (isNaN(v)) return flash('Taxa inválida', `Confira a taxa de ${el.dataset.n}x. Use só números, ex: 12,5`);
    fees[el.dataset.n] = v == null ? '' : v;
  }
  try { await api('/settings', { method: 'POST', body: { fees } }); closeSheet(); await loadList(); await loadProducts(); paintPrecos(true); } catch (e) { flash('Erro', e.message); }
}

/* Leitor da lista colada do WhatsApp */
function parseList(text) {
  const out = [];
  let pending = null;
  const noEmoji = (s) => s.replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '');
  for (let raw of text.split(/\r?\n/)) {
    let line = raw.replace(/^\s*\[[^\]]*\]\s*[^:]{1,40}:\s*/, '').trim();
    if (!line) continue;
    const pm = line.match(/(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})/);
    const price = pm ? Number(pm[1].replace(/\./g, '').replace(',', '.')) : null;
    if (price && price >= 100) {
      let head = pm.index > 0 ? line.slice(0, pm.index) : '';
      const tail = line.slice(pm.index + pm[0].length);
      if (!noEmoji(head).replace(/[=:\-–\s]/g, '') && pending) { head = pending; }
      pending = null;
      const colorsIn = (noEmoji(head + ' ' + tail).match(/\(([^)]*)\)/g) || []).join(' ') + ' ' + noEmoji(tail);
      const found = [];
      for (const c of COLORS) if (new RegExp('(^|[^a-zà-ú])' + c + '([^a-zà-ú]|$)', 'i').test(colorsIn)) found.push(cap(c === 'titanio' ? 'titânio' : c));
      let name = noEmoji(head).replace(/\([^)]*\)/g, (m) => (COLORS.some((c) => new RegExp(c, 'i').test(m)) ? '' : m)).replace(/[=:\-–]+\s*$/g, '').replace(/\s+/g, ' ').trim();
      let spec = '';
      const sm = name.match(/(\d{1,2})\s*(?:gb)?\s*\/\s*(\d{2,4})\s*(?:gb)?/i);
      if (sm) { spec = sm[1] + 'GB/' + sm[2] + 'GB'; name = name.replace(sm[0], ' ').replace(/\s+/g, ' ').trim(); }
      name = name.replace(/^(tablet)\s+/i, 'Tablet ').trim();
      if (name.length < 3) continue;
      out.push({ name, spec, colors: [...new Set(found)].join(', '), price, brand: brandOf(name), category: catOf(name) });
    } else {
      const t = noEmoji(line).trim();
      if (t.length >= 3 && t.length < 80) pending = t;
    }
  }
  const seen = new Set();
  return out.filter((p) => { const k = (p.name + '|' + p.spec).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
}

function importSheet() {
  ui.parsed = [];
  openSheet(`
    <h3>Importar lista de preços</h3><p class="meta-line">Cole a lista do WhatsApp. Aparelhos que já existem (mesmo modelo e memória) têm o preço atualizado, os novos são adicionados. Você confere antes de salvar.</p>
    <textarea class="inp" id="i-text" rows="9" placeholder="Redmi 15 8/256 4G global = 1.499,90 (preto, roxo)"></textarea>
    <div id="i-prev"></div>
    <div class="actions"><button class="btn" data-sheet-close>Cancelar</button><button class="btn primary" data-pparse>Ler lista</button></div>`);
}
function doParse() {
  ui.parsed = parseList($('#i-text').value);
  if (!ui.parsed.length) { $('#i-prev').innerHTML = '<p class="meta-line" style="color:var(--red)">Não achei nenhum preço. Cada aparelho precisa de um valor como 1.499,90.</p>'; return; }
  $('#i-prev').innerHTML = `<div class="lbl">${ui.parsed.length} aparelhos encontrados</div><div class="group card" style="max-height:220px;overflow:auto">${ui.parsed.map((p) => `<div class="setting"><div class="t"><b>${esc(p.name)} ${esc(p.spec)}</b><small>${esc(p.colors || 'sem cores')}</small></div><span class="mono">${money(p.price)}</span></div>`).join('')}</div>`;
  $('.actions').innerHTML = '<button class="btn" data-sheet-close>Cancelar</button><button class="btn primary" data-pdoimport>Salvar tudo</button>';
}
async function doImport() {
  try {
    const r = await api('/products/import', { method: 'POST', body: { items: ui.parsed } });
    closeSheet(); await loadProducts(); paintPrecos(true); flash('Lista importada', `${r.added} novos, ${r.updated} atualizados`);
  } catch (e) { flash('Erro', e.message); }
}

/* ============ Roteador ============ */
function emptyDetail() {
  const d = $('#detail');
  d.className = 'detail empty-detail';
  d.innerHTML = '<div><img class="logo-img" src="logo-full.png" alt="Connect Cell"><b>Selecione uma conversa</b><p>Escolha um cliente na lista para atender ao vivo.</p></div>';
}

function route() {
  if (!auth.ok) { showLogin(); return; }
  const h = location.hash || '#/painel';
  const v = $('#view');
  const desk = isDesk();
  const id = openId();
  const page = id ? 'conversas' : h.replace('#/', '').split('/')[0];
  const split = desk && page === 'conversas';
  const keep = split && $('#app').classList.contains('split') ? v.scrollTop : 0;
  v.className = 'view has-tabs';
  v.scrollTop = 0;
  closeSheet();
  $('#app').classList.remove('locked');
  $('#app').classList.toggle('split', split);
  $('#detail').hidden = !split;
  if (id && !desk) { $('#tabbar').classList.add('off'); viewChat(id); return; }
  $('#tabbar').classList.remove('off');
  const fn = { painel: viewPainel, conversas: viewConversas, clientes: viewClientes, cliente: viewPerfil, cadastro: viewCadastro, vendas: viewVendas, 'venda-nova': viewVendaNova, catalogo: viewCatalogo, aparelho: viewAparelho, precos: viewPrecos, gestao: viewGestao, funil: viewFunil, tarefas: viewTarefas, respostas: viewRespostas, relatorio: viewRelatorio }[page];
  if (!fn) { location.hash = '#/painel'; return; }
  if (split) { if (id && byId(id)) viewChat(id); else emptyDetail(); }
  tabbar(page === 'cliente' || page === 'cadastro' ? 'clientes' : page === 'venda-nova' ? 'vendas' : page === 'aparelho' ? 'catalogo' : page);
  fn();
  v.scrollTop = keep;
}

/* Atualiza sem perder foco/scroll */
function refresh() {
  const id = openId();
  const desk = isDesk();
  if (id && !desk) { const c = byId(id); if (c) { paintChat(c, false); } return; }
  const page = (location.hash || '#/painel').replace('#/', '').split('/')[0];
  if (id && desk) { const c = byId(id); if (c) { paintChat(c, false); } }
  const searching = document.activeElement && document.activeElement.id === 'q';
  const top = $('#view').scrollTop;
  tabbar(page === 'cliente' || page === 'cadastro' ? 'clientes' : page === 'venda-nova' ? 'vendas' : page);
  if (searching) return updateListOnly(page);
  if (page === 'precos' || page === 'catalogo' || page === 'aparelho' || page === 'tarefas' || page === 'respostas' || page === 'relatorio') return;
  if (page === 'funil') return paintFunil();
  ({ painel: viewPainel, conversas: viewConversas, clientes: viewClientes, gestao: viewGestao }[page] || (() => {}))();
  $('#view').scrollTop = top;
}
function updateListOnly(page) {
  const sel = $('#q'); const pos = sel.selectionStart;
  ({ conversas: viewConversas, clientes: viewClientes, precos: paintPrecos, catalogo: paintCatalogo }[page] || (() => {}))();
  const q = $('#q'); if (q) { q.focus(); q.setSelectionRange(pos, pos); }
}

/* ============ Login ============ */
function showLogin(msg) {
  stopPolling();
  $('#app').classList.add('locked');
  $('#app').classList.remove('split');
  $('#detail').hidden = true;
  $('#tabbar').classList.add('off');
  const v = $('#view');
  v.className = 'view login';
  v.innerHTML = `<form id="login" class="login-box">
    <img class="logo-img" src="logo-full.png" alt="Connect Cell">
    <p class="sub">Entre com a senha para ver os atendimentos.</p>
    <input id="pw" type="password" autocomplete="current-password" placeholder="Senha" required />
    <button class="btn primary block" type="submit">Entrar</button>
    <p class="err" id="loginerr">${esc(msg || '')}</p>
  </form>`;
  setTimeout(() => { const i = $('#pw'); if (i) i.focus(); }, 50);
}

async function doLogin(pw) {
  localStorage.setItem(PW_KEY, pw);
  try {
    await api('/login', { method: 'POST', body: { password: pw } });
    auth.ok = true;
    firstLoad = true;
    await loadList();
    startPolling();
    route();
  } catch (e) {
    localStorage.removeItem(PW_KEY);
    auth.ok = false;
    const el = $('#loginerr');
    if (el) el.textContent = e.message === 'Senha incorreta' ? 'Senha incorreta.' : 'Não consegui entrar: ' + e.message;
  }
}

/* ============ Eventos ============ */
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-menupin],[data-adsave],[data-open],[data-back],[data-mode],[data-quick],[data-chatf],[data-clis],[data-client],[data-stage],[data-toggle],[data-logout],[data-sheet-close],[data-pcat],[data-ccat],[data-cphoto],[data-cdel],[data-prod],[data-pnew],[data-padjust],[data-pimport],[data-pfees],[data-psave],[data-pdel],[data-pdoadjust],[data-pparse],[data-pdoimport],[data-psavefees],[data-dper],[data-iarun],[data-apar],[data-acopy],[data-awa],[data-awasave],[data-aspec],[data-aspecsave]');
  if (!t) return;
  const d = t.dataset;
  if ('iarun' in d) {
    const el = $('#ia-res'); t.disabled = true; if (el) el.textContent = 'Lendo as conversas...';
    api('/ia/organizar', { method: 'POST' }).then((r) => { if (el) el.textContent = `${r.checked} lida${r.checked === 1 ? '' : 's'}, ${r.moved} mudou de etapa${r.failed ? ', ' + r.failed + ' deram erro' : ''}. ${r.left ? 'Faltam ' + r.left + ': clique de novo.' : 'Todas organizadas.'}`; t.disabled = false; return loadList(); }).then(() => { ui.sig = ''; }).catch((err) => { t.disabled = false; if (el) el.textContent = ''; flash('Erro', err.message); });
  }
  else if (d.apar) { location.hash = '#/aparelho/' + encodeURIComponent(d.apar); }
  else if (d.acopy) { (navigator.clipboard ? navigator.clipboard.writeText(d.acopy) : Promise.reject()).then(() => flash('Link copiado', d.acopy), () => { const i = document.querySelector('.ap-sell input'); if (i) { i.select(); flash('Copie manualmente', 'Selecionei o link, use Ctrl+C.'); } }); }
  else if ('awa' in d) waSheet();
  else if ('awasave' in d) { api('/settings', { method: 'POST', body: { store_whatsapp: $('#wa-num').value } }).then(loadList).then(() => { closeSheet(); paintAparelho(); flash('Salvo', 'WhatsApp da loja atualizado'); }).catch((err) => flash('Erro', err.message)); }
  else if ('aspec' in d) specSheet();
  else if (d.aspecsave) { api('/catalog/spec', { method: 'POST', body: { name: d.aspecsave, text: $('#sp-text').value, source: $('#sp-src').value.trim() } }).then(loadSpecs).then(() => { closeSheet(); paintAparelho(); flash('Salvo', 'Especificações atualizadas'); }).catch((err) => flash('Erro', err.message)); }
  else if (d.dper) { dash.per = d.dper; dash.data = null; dash.key = ''; viewPainel(); }
  else if (d.open) { closeSheet(); location.hash = `#/conversas/${d.open}`; }
  else if ('back' in d) { location.hash = '#/conversas'; }
  else if (d.mode) { const c = byId(openId()); if (c) setMode(c, d.mode); }
  else if (d.quick) { const i = $('#input'); i.value = d.quick; i.dispatchEvent(new Event('input')); i.focus(); }
  else if (d.chatf) { ui.chatFilter = d.chatf; viewConversas(); }
  else if (d.clis) { ui.cliStage = d.clis; viewClientes(); }
  else if (d.client) clientSheet(d.client);
  else if (d.stage) { const c = byId(d.cid); api(`/conversations/${c.id}/stage`, { method: 'POST', body: { stage: d.stage } }).then(() => { c.stage = d.stage; clientSheet(c.id); ui.sig = ''; refresh(); }).catch((err) => flash('Erro', err.message)); }
  else if ('menupin' in d) { localStorage.setItem('connectcell.menu', localStorage.getItem('connectcell.menu') === '1' ? '0' : '1'); tabbar(location.hash.split('/')[1] || 'painel'); }
  else if (d.toggle) {
    const k = d.toggle;
    if (k === 'notify') { prefs.notify = !prefs.notify; localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); viewGestao(); }
    else if (k === 'default_mode') api('/settings', { method: 'POST', body: { default_mode: state.settings.default_mode === 'auto' ? 'off' : 'auto' } }).then(loadList).then(viewGestao).catch((err) => flash('Erro', err.message));
    else if (k === 'ia_etapas') { const ia = state.settings.ia_etapas || {}; api('/settings', { method: 'POST', body: { ia_etapas: !ia.on } }).then(loadList).then(viewGestao).catch((err) => flash('Erro', err.message)); }
    else if (k === 'promo') api('/settings', { method: 'POST', body: { promo: !state.settings.promo } }).then(loadList).then(viewGestao).catch((err) => flash('Erro', err.message));
  }
  else if ('adsave' in d) { const v = $('#ad-triggers').value; api('/settings', { method: 'POST', body: { ad_triggers: v } }).then(loadList).then(() => { viewGestao(); flash('Salvo', 'Frases do anúncio atualizadas'); }).catch((err) => flash('Erro', err.message)); }
  else if ('logout' in d) { localStorage.removeItem(PW_KEY); auth.ok = false; state.contacts = []; ui.sig = ''; showLogin(); }
  else if ('sheetClose' in d) closeSheet();
  else if (d.pcat) { ui.prodCat = d.pcat; paintPrecos(); }
  else if (d.ccat) { ui.catBrand = d.ccat === '_todas' ? '' : d.ccat; paintCatalogo(); }
  else if (d.cphoto) photoSheet(d.cphoto);
  else if (d.cdel) photoDelete(d.cdel);
  else if (d.prod || 'pnew' in d) prodSheet(d.prod || null);
  else if ('padjust' in d) adjustSheet();
  else if ('pimport' in d) importSheet();
  else if ('pfees' in d) feesSheet();
  else if ('psave' in d) prodSave(d.psave);
  else if ('pdel' in d) prodDelete(d.pdel);
  else if ('pdoadjust' in d) doAdjust();
  else if ('pparse' in d) doParse();
  else if ('pdoimport' in d) doImport();
  else if ('psavefees' in d) saveFees();
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'q') {
    const page = location.hash.replace('#/', '').split('/')[0];
    if (page === 'conversas') ui.chatQuery = e.target.value; else if (page === 'precos' || page === 'catalogo') ui.prodQuery = e.target.value; else ui.cliQuery = e.target.value;
    updateListOnly(page);
  } else if (e.target.id === 'input') {
    const i = e.target; i.style.height = 'auto'; i.style.height = Math.min(i.scrollHeight, 120) + 'px';
    $('#sendbtn').disabled = !i.value.trim();
  }
});

document.addEventListener('submit', async (e) => {
  if (e.target.id === 'login') { e.preventDefault(); doLogin($('#pw').value); return; }
  if (e.target.id !== 'composer') return;
  e.preventDefault();
  const i = $('#input'), c = byId(openId());
  if (!c || !i.value.trim()) return;
  const text = i.value;
  i.value = ''; i.style.height = 'auto'; $('#sendbtn').disabled = true;
  const ok = await sendHuman(c, text);
  if (!ok) { i.value = text; $('#sendbtn').disabled = false; }
  i.focus();
});

document.addEventListener('keydown', (e) => {
  if (e.target.id === 'input' && e.key === 'Enter' && !e.shiftKey && window.matchMedia('(min-width: 520px)').matches) {
    e.preventDefault(); $('#composer').requestSubmit();
  }
});

window.addEventListener('hashchange', route);
window.matchMedia('(min-width: 960px)').addEventListener('change', route);

(async function init() {
  if (!auth.ok) { showLogin(); return; }
  try { await loadList(); } catch { return; }
  startPolling();
  route();
})();
