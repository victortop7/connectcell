'use strict';

/* ============ Utilidades ============ */
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6M18 14.8c2 .7 3.2 2.4 3.5 5.2"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12l16-8-6 16-3-6.5z"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="19" r="1.7"/></svg>',
};

/* ============ Dados de exemplo ============ */
const STORE = 'Cell Exemplo';
const BRANDS = ['iPhone', 'Xiaomi', 'Poco', 'Realme', 'Infinix'];
const STAGES = [
  { id: 'novo', label: 'Novo' },
  { id: 'atendimento', label: 'Em atendimento' },
  { id: 'orcamento', label: 'Orçamento' },
  { id: 'reservado', label: 'Reservado (sinal)' },
  { id: 'fechado', label: 'Vendido' },
];
const MODES = { auto: 'Automático', human: 'Humano', off: 'Desligado' };
const QUICK = ['Olá! Como posso ajudar?', 'Qual modelo você procura?', 'Temos pronta entrega, quer ver?', 'Aceitamos seu aparelho na troca', 'Funcionamos das 9h às 19h', 'Vou separar para você'];
const CUSTOMER_LINES = [
  'Quanto está o iPhone 13 de 128GB?',
  'Tem o Poco X6 Pro em estoque?',
  'Vocês aceitam meu aparelho na troca?',
  'Quanto fica a troca de tela do Redmi Note?',
  'Parcela em quantas vezes?',
  'Tem garantia?',
  'Vocês têm Infinix Note 40 e Realme C67?',
  'Que horas vocês fecham hoje?',
  'Obrigado, passo aí hoje',
];

const mk = (id, name, phone, brand, item, stage, mode, unread, msgs) => ({ id, name, phone, brand, item, stage, mode, unread, msgs });
function seed() {
  const n = Date.now(), m = 60000;
  const c = (from, text, ago) => ({ from, text, t: n - ago * m });
  return {
    contacts: [
      mk('c1', 'Mariana Teixeira', '(85) 98812-4471', 'iPhone', 'iPhone 13 128GB', 'orcamento', 'human', 2, [
        c('c', 'Boa tarde! Vi o iPhone 13 no anúncio', 48), c('me', 'Boa tarde, Mariana! Temos sim, lacrado e com 1 ano de garantia. Qual cor você prefere?', 46),
        c('c', 'Azul. Aceita meu iPhone 11 na troca?', 41), c('me', 'Aceitamos! Me manda a bateria (%) e se tem algum detalhe na tela que eu avalio', 38),
        c('c', 'Bateria 84%, tela perfeita', 4), c('c', 'Parcela em quantas vezes?', 3)]),
      mk('c2', 'Carlos Henrique', '(85) 99731-0022', 'Poco', 'Poco X6 Pro 256GB', 'atendimento', 'auto', 1, [
        c('c', 'Tem o Poco X6 Pro?', 22), c('bot', 'Olá, Carlos! Temos o Poco X6 Pro sim. Você prefere 256GB ou 512GB?', 22),
        c('c', '256 mesmo', 9), c('bot', 'Ótima escolha! Quer que eu separe uma unidade e passe as formas de pagamento?', 9),
        c('c', 'Vou ver com minha esposa e já falo', 2)]),
      mk('c3', 'Fernanda Lima', '(85) 98644-9103', 'Xiaomi', 'Redmi Note 13', 'reservado', 'auto', 0, [
        c('c', 'Quero o Redmi Note 13 de 256GB', 130), c('bot', 'Perfeito, Fernanda! Posso reservar com um sinal. Em instantes uma atendente confirma tudo.', 129),
        c('me', 'Fernanda, reservei o seu aparelho até amanhã às 18h. Pode vir buscar?', 100), c('c', 'Passo aí amanhã cedo', 95)]),
      mk('c4', 'João Paulo Ribeiro', '(85) 99120-7788', 'Realme', 'Realme C67', 'fechado', 'human', 0, [
        c('c', 'Meu Realme já chegou?', 300), c('me', 'Chegou sim, João! Pode retirar hoje até as 19h', 290), c('c', 'Passo aí agora, obrigado', 285)]),
      mk('c5', 'Patrícia Gomes', '(85) 98505-3319', 'Infinix', 'Infinix Note 40', 'novo', 'auto', 1, [
        c('c', 'Que horas vocês fecham hoje?', 6), c('bot', 'Hoje funcionamos até as 19h. Posso ajudar com algo mais?', 6), c('c', 'Vocês têm Infinix Note 40?', 1)]),
      mk('c6', 'Roberto Alves', '(85) 99977-6540', 'iPhone', 'Troca de tela iPhone 12', 'atendimento', 'off', 0, [
        c('c', 'Quanto fica a troca de tela do iPhone 12?', 1500), c('me', 'Faço por R$ 690, com garantia de 90 dias', 1490)]),
      mk('c7', 'Luciana Mota', '(85) 98233-1180', 'Xiaomi', 'Xiaomi 13T', 'orcamento', 'human', 0, [
        c('me', 'Luciana, o Xiaomi 13T ficou em R$ 2.890,00 em até 10x', 2900), c('c', 'Vou conversar com meu marido e te falo', 2880)]),
      mk('c8', 'Ana Beatriz Souza', '(85) 98411-2096', 'Poco', 'Poco C65', 'novo', 'auto', 0, [
        c('c', 'Olá', 4300), c('bot', 'Olá, Ana! Bem-vinda à Cell Exemplo. Qual aparelho você procura?', 4300)]),
    ],
    team: [
      { id: 't1', name: 'Jéssica Rocha', role: 'Vendedora', online: true, hoje: 14, tempo: '2 min' },
      { id: 't2', name: 'Natália Pinto', role: 'Vendedora', online: true, hoje: 11, tempo: '3 min' },
      { id: 't3', name: 'Rafael Costa', role: 'Técnico', online: false, hoje: 3, tempo: '6 min' },
    ],
    settings: { promo: true, aiDefault: true, notify: true, store: 'Loja Centro', hours: '09:00 às 19:00' },
    week: [18, 24, 21, 30, 27, 16, 0],
  };
}

/* ============ Estado ============ */
const KEY = 'connect-mobile.v2';
let state;
try { state = JSON.parse(localStorage.getItem(KEY)); } catch { state = null; }
if (!state || !state.contacts) state = seed();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* sem storage */ } };

const ui = { chatFilter: 'todas', chatQuery: '', cliStage: 'todos', cliQuery: '', typing: null, timers: [] };
const byId = (id) => state.contacts.find((c) => c.id === id);
const last = (c) => c.msgs[c.msgs.length - 1];
const totalUnread = () => state.contacts.reduce((s, c) => s + c.unread, 0);
const isDesk = () => window.matchMedia('(min-width: 960px)').matches;
const openId = () => (location.hash.match(/^#\/conversas\/(\w+)/) || [])[1] || null;

/* ============ Motor de conversa (simulado) ============ */
function botReply(text) {
  const t = text.toLowerCase();
  const brand = BRANDS.find((b) => t.includes(b.toLowerCase()));
  if (/hor[aá]rio|fecha|abre|funciona/.test(t)) return `Funcionamos todos os dias das ${state.settings.hours}. Será um prazer te receber!`;
  if (/troca de tela|bateria|conserto|assist[eê]ncia|quebr/.test(t)) return 'Fazemos assistência técnica na hora, com garantia. Me diga o modelo do aparelho que já passo o valor.';
  if (/troca|meu aparelho|usado|entrada/.test(t)) return 'Aceitamos seu aparelho como parte do pagamento. Me envie o modelo, a bateria e fotos para avaliarmos.';
  if (/garantia/.test(t)) return 'Aparelhos novos têm 1 ano de garantia. Seminovos têm 90 dias. Assistência também tem garantia.';
  if (/parcel|cart[aã]o|pix|pag/.test(t)) return 'Parcelamos em até 12x no cartão. No Pix temos desconto.';
  if (/valor|pre[cç]o|quanto|custa/.test(t)) return brand ? `Os valores do ${brand} variam por modelo e armazenamento. Me diga qual modelo e já te passo o valor atualizado.` : 'Qual modelo e armazenamento você procura? Já te passo o valor atualizado.';
  if (/estoque|tem |dispon|pronta/.test(t)) return brand ? `Temos ${brand} com pronta entrega. Qual modelo você quer? Vou conferir o estoque agora.` : 'Qual modelo você procura? Vou conferir o estoque agora.';
  if (/promo|ofert|desconto/.test(t)) return state.settings.promo ? 'Estamos com ofertas da semana em iPhone, Xiaomi e Poco. Quer ver as opções?' : 'Temos várias opções de aparelhos. Quer ver algumas?';
  if (brand) return `Trabalhamos com ${brand}! Qual modelo e armazenamento você procura?`;
  return 'Certo! Já anotei aqui. Um vendedor vai continuar o atendimento com você em breve.';
}

function after(ms, fn) { const id = setTimeout(fn, ms); ui.timers.push(id); return id; }

function pushMsg(c, from, text) {
  c.msgs.push({ from, text, t: Date.now() });
  save();
}

function incoming(c, text) {
  const viewing = openId() === c.id && !document.hidden;
  pushMsg(c, 'c', text);
  if (!viewing) {
    c.unread++;
    if (state.settings.notify) showToast(c);
  }
  if (c.stage === 'novo' && c.mode !== 'off') c.stage = 'atendimento';
  save();
  refresh();
  if (c.mode === 'auto') {
    after(700, () => { ui.typing = { id: c.id, who: 'bot' }; refresh(); });
    after(2600, () => {
      ui.typing = null;
      pushMsg(c, 'bot', botReply(text));
      if (openId() === c.id) c.unread = 0;
      refresh();
    });
  }
}

function customerTypesAndReplies(c) {
  after(2500, () => { ui.typing = { id: c.id, who: 'c' }; refresh(); });
  after(5200, () => { ui.typing = null; incoming(c, rand(CUSTOMER_LINES)); });
}

function sendHuman(c, text) {
  text = text.trim();
  if (!text) return;
  if (c.mode === 'auto') {
    c.mode = 'human';
    c.msgs.push({ from: 'sys', text: 'Atendente assumiu a conversa', t: Date.now() });
  }
  pushMsg(c, 'me', text);
  if (c.stage === 'novo') c.stage = 'atendimento';
  save();
  refresh();
  customerTypesAndReplies(c);
}

function setMode(c, mode) {
  if (c.mode === mode) return;
  c.mode = mode;
  const txt = { auto: 'Atendimento automático ligado', human: 'Atendente assumiu a conversa', off: 'Atendimento desligado nesta conversa' }[mode];
  c.msgs.push({ from: 'sys', text: txt, t: Date.now() });
  save();
  refresh();
}

/* Simula chegada de cliente ao vivo */
function simulateIncoming() {
  const pool = state.contacts.filter((c) => c.mode !== 'off');
  if (!pool.length) return;
  incoming(rand(pool), rand(CUSTOMER_LINES));
}
setInterval(() => { if (!document.hidden && Math.random() < 0.6) simulateIncoming(); }, 28000);

/* ============ Toast e sheet ============ */
let toastT;
function showToast(c) {
  const el = $('#toast');
  el.innerHTML = `<b>${esc(c.name)}</b><span>${esc(last(c).text)}</span>`;
  el.onclick = () => { location.hash = `#/conversas/${c.id}`; el.classList.remove('show'); };
  el.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('show'), 4000);
}
function openSheet(html) { const s = $('#sheet'); s.innerHTML = `<div class="panel">${html}</div>`; s.hidden = false; }
function closeSheet() { $('#sheet').hidden = true; }
$('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') closeSheet(); });

/* ============ Telas ============ */
const modeTag = (m) => `<span class="tag ${m}">${MODES[m]}</span>`;
const stageLabel = (id) => STAGES.find((s) => s.id === id).label;

function tabbar(active) {
  const u = totalUnread();
  const items = [['painel', 'Painel', ICON.home], ['conversas', 'Conversas', ICON.chat], ['clientes', 'Clientes', ICON.users], ['gestao', 'Gestão', ICON.gear]];
  $('#tabbar').innerHTML = `<div class="brand"><span class="logo">${ICON.chat}</span><div><b>Connect</b><small>${esc(STORE)}</small></div></div>` + items.map(([id, label, icon]) =>
    `<a class="tab ${active === id ? 'on' : ''}" href="#/${id}" style="text-decoration:none">${icon}<span>${label}</span>${id === 'conversas' && u ? `<b class="dot">${u}</b>` : ''}</a>`).join('') + `<div class="foot"><span class="pulse"></span>${esc(state.settings.store)}</div>`;
}

function viewPainel() {
  const cs = state.contacts;
  const novos = cs.filter((c) => c.stage === 'novo').length;
  const fechados = cs.filter((c) => c.stage === 'fechado').length;
  const orc = cs.filter((c) => c.stage === 'orcamento').length;
  const pend = cs.filter((c) => c.unread > 0 || (last(c).from === 'c' && c.mode === 'human'));
  const week = state.week.slice(0, 6).concat([cs.length + 8]);
  const mx = Math.max(...week, 1);
  const days = ['Qui', 'Sex', 'Sáb', 'Dom', 'Seg', 'Ter', 'Hoje'];
  const funnelTotal = cs.length || 1;
  $('#view').innerHTML = `
    <div class="top fade-up">
      <span class="store-badge"><span class="pulse"></span>${esc(STORE)} · ${esc(state.settings.store)}</span>
      <h1>Painel</h1>
      <p class="sub">Resumo do atendimento de hoje</p>
    </div>
    <div class="kpis">
      <div class="kpi accent fade-up" style="animation-delay:.04s"><div class="l">Conversas</div><div class="v">${cs.length}</div><div class="d">${cs.filter((c) => c.mode === 'auto').length} no automático</div></div>
      <div class="kpi amber fade-up" style="animation-delay:.08s"><div class="l">Não lidas</div><div class="v">${totalUnread()}</div><div class="d">${pend.length} esperando resposta</div></div>
      <div class="kpi blue fade-up" style="animation-delay:.12s"><div class="l">Orçamentos</div><div class="v">${orc}</div><div class="d">em negociação</div></div>
      <div class="kpi fade-up" style="animation-delay:.16s"><div class="l">Vendidos</div><div class="v">${fechados}</div><div class="d">${novos} leads novos</div></div>
    </div>
    <div class="section">
      <div class="section-title"><h2>Leads por dia</h2></div>
      <div class="card chart fade-up" style="animation-delay:.2s">
        <div class="bars">${week.map((v, i) => `<div class="bar ${i === 6 ? 'today' : ''}"><b>${v}</b><i style="height:${Math.max(4, (v / mx) * 78)}px"></i><span>${days[i]}</span></div>`).join('')}</div>
      </div>
    </div>
    <div class="section">
      <div class="section-title"><h2>Interesse por marca</h2></div>
      <div class="card" style="padding:6px 14px">
        ${BRANDS.map((b) => { const n = cs.filter((c) => c.brand === b).length; return `<div class="brand-row"><span>${b}</span><div class="brand-bar"><i style="width:${(n / Math.max(cs.length, 1)) * 100}%"></i></div><b class="mono">${n}</b></div>`; }).join('')}
      </div>
    </div>
    <div class="section">
      <div class="section-title"><h2>Funil</h2><a href="#/clientes">Ver clientes</a></div>
      <div class="funnel">${STAGES.map((s) => `<i style="flex:${Math.max(cs.filter((c) => c.stage === s.id).length, 0.25) / funnelTotal}"></i>`).join('')}</div>
    </div>
    <div class="section">
      <div class="section-title"><h2>Precisam de atenção</h2><a href="#/conversas">Abrir conversas</a></div>
      <div class="card">
        ${pend.length ? pend.slice(0, 4).map((c) => rowChat(c)).join('') : '<div class="empty">Tudo respondido por aqui.</div>'}
      </div>
    </div>`;
}

function rowChat(c) {
  const l = last(c);
  const pre = (l.from === 'me' ? 'Você: ' : l.from === 'bot' ? 'IA: ' : '') + l.text;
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
  const list = state.contacts
    .filter((c) => (f === 'todas' ? true : f === 'naolidas' ? c.unread > 0 : f === 'auto' ? c.mode === 'auto' : c.mode === 'human'))
    .filter((c) => !q || c.name.toLowerCase().includes(q) || c.phone.includes(q) || c.item.toLowerCase().includes(q))
    .sort((a, b) => last(b).t - last(a).t);
  const count = (fn) => state.contacts.filter(fn).length;
  const chips = [['todas', 'Todas', state.contacts.length], ['naolidas', 'Não lidas', count((c) => c.unread > 0)], ['auto', 'Automático', count((c) => c.mode === 'auto')], ['human', 'Humano', count((c) => c.mode === 'human')]];
  $('#view').innerHTML = `
    <div class="top"><h1>Conversas</h1><p class="sub">Atendimento ao vivo</p></div>
    <label class="search">${ICON.search}<input id="q" type="search" placeholder="Buscar nome, telefone ou aparelho" value="${esc(ui.chatQuery)}" autocomplete="off" /></label>
    <div class="chips">${chips.map(([id, l, n]) => `<button class="chip ${f === id ? 'on' : ''}" data-chatf="${id}">${l}<span class="c">${n}</span></button>`).join('')}</div>
    <div class="list">${list.length ? list.map(rowChat).join('') : '<div class="empty">Nenhuma conversa encontrada.</div>'}</div>`;
}

function msgHtml(m) {
  if (m.from === 'sys') return `<div class="sys">${esc(m.text)}</div>`;
  const by = m.from === 'bot' ? '<div class="by">Atendimento automático</div>' : '';
  return `<div class="msg ${m.from}">${by}${esc(m.text)}<div class="meta">${fmtTime(m.t)}</div></div>`;
}
function typingHtml(c) {
  if (!ui.typing || ui.typing.id !== c.id) return '';
  return `<div class="typing ${ui.typing.who === 'bot' ? 'right' : ''}"><i></i><i></i><i></i></div>`;
}

function viewChat(id) {
  const c = byId(id);
  if (!c) { location.hash = '#/conversas'; return; }
  c.unread = 0; save();
  const v = isDesk() ? $('#detail') : $('#view');
  v.className = isDesk() ? 'detail chat' : 'view chat';
  v.innerHTML = `
    <header class="chat-head">
      <button class="icon-btn" data-back aria-label="Voltar">${ICON.back}</button>
      <div class="avatar sm">${esc(initials(c.name))}</div>
      <div class="who"><b>${esc(c.name)}</b><small id="status">${esc(c.phone)} · ${esc(c.item)}</small></div>
      <button class="icon-btn" data-client="${c.id}" aria-label="Detalhes do cliente">${ICON.more}</button>
    </header>
    <div class="modebar" id="modebar">${Object.entries(MODES).map(([k, l]) => `<button data-mode="${k}" class="${c.mode === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="msgs" id="msgs"></div>
    <div class="quick">${QUICK.map((q) => `<button data-quick="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <form class="composer" id="composer">
      <textarea id="input" rows="1" placeholder="Digite uma mensagem" enterkeyhint="send"></textarea>
      <button class="send" type="submit" id="sendbtn" aria-label="Enviar" disabled>${ICON.send}</button>
    </form>`;
  paintChat(c, true);
}

function paintChat(c, force) {
  const box = $('#msgs');
  if (!box) return;
  const near = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  box.innerHTML = c.msgs.map(msgHtml).join('') + typingHtml(c);
  if (force || near) box.scrollTop = box.scrollHeight;
  $('#modebar').innerHTML = Object.entries(MODES).map(([k, l]) => `<button data-mode="${k}" class="${c.mode === k ? 'on' : ''}">${l}</button>`).join('');
  const st = $('#status');
  if (ui.typing && ui.typing.id === c.id) { st.textContent = ui.typing.who === 'bot' ? 'IA digitando...' : 'digitando...'; st.className = 'live'; }
  else { st.textContent = c.phone + ' · ' + c.item; st.className = ''; }
}

function viewClientes() {
  const q = ui.cliQuery.toLowerCase();
  const s = ui.cliStage;
  const list = state.contacts.filter((c) => (s === 'todos' || c.stage === s) && (!q || c.name.toLowerCase().includes(q) || c.phone.includes(q)));
  const n = (id) => state.contacts.filter((c) => c.stage === id).length;
  $('#view').innerHTML = `
    <div class="top"><h1>Clientes</h1><p class="sub">Funil de atendimento</p></div>
    <label class="search">${ICON.search}<input id="q" type="search" placeholder="Buscar cliente" value="${esc(ui.cliQuery)}" autocomplete="off" /></label>
    <div class="chips">
      <button class="chip ${s === 'todos' ? 'on' : ''}" data-clis="todos">Todos<span class="c">${state.contacts.length}</span></button>
      ${STAGES.map((st) => `<button class="chip ${s === st.id ? 'on' : ''}" data-clis="${st.id}">${st.label}<span class="c">${n(st.id)}</span></button>`).join('')}
    </div>
    <div class="list">${list.length ? list.map((c) => `
      <button class="row" data-client="${c.id}">
        <div class="avatar">${esc(initials(c.name))}</div>
        <div class="body">
          <div class="l1"><span class="name">${esc(c.name)}</span><span class="tag stage s-${c.stage}">${stageLabel(c.stage)}</span></div>
          <div class="l2"><span class="preview">${esc(c.item)}</span>${modeTag(c.mode)}</div>
        </div></button>`).join('') : '<div class="empty">Nenhum cliente neste filtro.</div>'}</div>`;
}

function clientSheet(id) {
  const c = byId(id);
  openSheet(`
    <h3>${esc(c.name)}</h3>
    <div class="meta-line"><span class="mono">${esc(c.phone)}</span> · ${esc(c.item)}</div>
    <div class="lbl">Etapa do funil</div>
    <div class="stages">${STAGES.map((s) => `<button data-stage="${s.id}" data-cid="${c.id}" class="${c.stage === s.id ? 'on' : ''}">${s.label}${c.stage === s.id ? '<span class="mono" style="font-size:11px;color:var(--accent)">atual</span>' : ''}</button>`).join('')}</div>
    <div class="actions">
      <button class="btn" data-sheet-close>Fechar</button>
      <button class="btn primary" data-open="${c.id}">Abrir conversa</button>
    </div>`);
}

function viewGestao() {
  const s = state.settings;
  const sw = (k) => `<button class="switch ${s[k] ? 'on' : ''}" data-toggle="${k}" role="switch" aria-checked="${s[k]}" aria-label="Alternar"></button>`;
  $('#view').innerHTML = `
    <div class="top"><h1>Gestão</h1><p class="sub">${esc(STORE)}</p></div>
    <div class="section"><div class="section-title"><h2>Atendimento automático</h2></div></div>
    <div class="group card">
      <div class="setting"><div class="t"><b>IA responde novos contatos</b><small>Novas conversas entram no modo Automático</small></div>${sw('aiDefault')}</div>
      <div class="setting"><div class="t"><b>Promoções ativas</b><small>A IA divulga as ofertas da semana</small></div>${sw('promo')}</div>
      <div class="setting"><div class="t"><b>Avisos de mensagem</b><small>Mostrar aviso quando chegar cliente</small></div>${sw('notify')}</div>
    </div>
    <div class="section"><div class="section-title"><h2>Loja e horário</h2></div></div>
    <div class="group card">
      <div class="setting"><div class="t"><b>${esc(s.store)}</b><small>Horário de atendimento</small></div><span class="hours">${esc(s.hours)}</span></div>
    </div>
    <div class="section"><div class="section-title"><h2>Equipe</h2></div></div>
    <div class="group card">
      ${state.team.map((m) => `
        <div class="setting member">
          <div class="avatar sm">${esc(initials(m.name))}</div>
          <div class="t"><b>${esc(m.name)}</b><small><span class="status-dot ${m.online ? 'on' : ''}"></span>${m.online ? 'Online' : 'Offline'} · ${esc(m.role)}</small></div>
          <div class="stats">${m.hoje} hoje<br>${esc(m.tempo)} resp.</div>
        </div>`).join('')}
    </div>
    <div class="section" style="margin-top:12px">
      <div class="section-title"><h2>Demonstração</h2></div>
      <div style="display:grid;gap:8px">
        <button class="btn primary block" data-sim>Simular cliente chamando agora</button>
        <button class="btn danger block" data-reset>Restaurar dados de exemplo</button>
      </div>
    </div>`;
}

/* ============ Roteador ============ */
function emptyDetail() {
  const d = $('#detail');
  d.className = 'detail empty-detail';
  d.innerHTML = '<div><div class="logo big">' + ICON.chat + '</div><b>Selecione uma conversa</b><p>Escolha um cliente na lista para atender ao vivo.</p></div>';
}

function route() {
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
  $('#app').classList.toggle('split', split);
  $('#detail').hidden = !split;
  if (id && !desk) { $('#tabbar').classList.add('off'); viewChat(id); return; }
  $('#tabbar').classList.remove('off');
  const fn = { painel: viewPainel, conversas: viewConversas, clientes: viewClientes, gestao: viewGestao }[page];
  if (!fn) { location.hash = '#/painel'; return; }
  if (split) { if (id && byId(id)) viewChat(id); else emptyDetail(); }
  tabbar(page);
  fn();
  v.scrollTop = keep;
}

/* Atualiza sem perder foco/scroll */
function refresh() {
  const id = openId();
  const desk = isDesk();
  if (id && !desk) { const c = byId(id); if (c) { c.unread = 0; paintChat(c, false); } return; }
  const page = (location.hash || '#/painel').replace('#/', '').split('/')[0];
  if (id && desk) { const c = byId(id); if (c) { c.unread = 0; paintChat(c, false); } }
  const searching = document.activeElement && document.activeElement.id === 'q';
  const top = $('#view').scrollTop;
  tabbar(page);
  if (searching) return updateListOnly(page);
  ({ painel: viewPainel, conversas: viewConversas, clientes: viewClientes, gestao: viewGestao }[page] || (() => {}))();
  $('#view').scrollTop = top;
}
function updateListOnly(page) {
  const sel = $('#q'); const pos = sel.selectionStart;
  ({ conversas: viewConversas, clientes: viewClientes }[page] || (() => {}))();
  const q = $('#q'); if (q) { q.focus(); q.setSelectionRange(pos, pos); }
}

/* ============ Eventos ============ */
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-open],[data-back],[data-mode],[data-quick],[data-chatf],[data-clis],[data-client],[data-stage],[data-toggle],[data-sim],[data-reset],[data-sheet-close]');
  if (!t) return;
  const d = t.dataset;
  if (d.open) { closeSheet(); location.hash = `#/conversas/${d.open}`; }
  else if ('back' in d) { location.hash = '#/conversas'; }
  else if (d.mode) { const c = byId(openId()); if (c) setMode(c, d.mode); }
  else if (d.quick) { const i = $('#input'); i.value = d.quick; i.dispatchEvent(new Event('input')); i.focus(); }
  else if (d.chatf) { ui.chatFilter = d.chatf; viewConversas(); }
  else if (d.clis) { ui.cliStage = d.clis; viewClientes(); }
  else if (d.client) clientSheet(d.client);
  else if (d.stage) { const c = byId(d.cid); c.stage = d.stage; save(); clientSheet(c.id); if (!openId()) refresh(); }
  else if (d.toggle) { state.settings[d.toggle] = !state.settings[d.toggle]; save(); viewGestao(); }
  else if ('sim' in d) { simulateIncoming(); location.hash = '#/conversas'; }
  else if ('reset' in d) { if (confirm('Restaurar os dados de exemplo?')) { ui.timers.forEach(clearTimeout); ui.typing = null; state = seed(); save(); route(); } }
  else if ('sheetClose' in d) closeSheet();
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'q') {
    const page = location.hash.replace('#/', '').split('/')[0];
    if (page === 'conversas') ui.chatQuery = e.target.value; else ui.cliQuery = e.target.value;
    updateListOnly(page);
  } else if (e.target.id === 'input') {
    const i = e.target; i.style.height = 'auto'; i.style.height = Math.min(i.scrollHeight, 120) + 'px';
    $('#sendbtn').disabled = !i.value.trim();
  }
});

document.addEventListener('submit', (e) => {
  if (e.target.id !== 'composer') return;
  e.preventDefault();
  const i = $('#input'), c = byId(openId());
  if (!c || !i.value.trim()) return;
  sendHuman(c, i.value);
  i.value = ''; i.style.height = 'auto'; $('#sendbtn').disabled = true; i.focus();
});

document.addEventListener('keydown', (e) => {
  if (e.target.id === 'input' && e.key === 'Enter' && !e.shiftKey && window.matchMedia('(min-width: 520px)').matches) {
    e.preventDefault(); $('#composer').requestSubmit();
  }
});

window.addEventListener('hashchange', route);
window.matchMedia('(min-width: 960px)').addEventListener('change', route);
route();
