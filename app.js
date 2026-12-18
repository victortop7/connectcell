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
const STORE = 'Ótica Exemplo';
const STAGES = [
  { id: 'novo', label: 'Novo' },
  { id: 'atendimento', label: 'Em atendimento' },
  { id: 'receita', label: 'Receita enviada' },
  { id: 'orcamento', label: 'Orçamento' },
  { id: 'fechado', label: 'Fechado' },
];
const MODES = { auto: 'Automático', human: 'Humano', off: 'Desligado' };
const QUICK = ['Olá! Como posso ajudar?', 'Pode enviar a foto da receita?', 'Funcionamos das 9h às 18h', 'Posso agendar seu exame de vista?', 'Vou preparar seu orçamento'];
const CUSTOMER_LINES = [
  'Qual o valor da lente multifocal?',
  'Vocês parcelam no cartão?',
  'Que horas vocês fecham hoje?',
  'Tenho receita nova, posso mandar a foto?',
  'Quero ver armações femininas',
  'Meu óculos já ficou pronto?',
  'Vocês fazem exame de vista?',
  'Obrigada, vou passar aí hoje',
];

const mk = (id, name, phone, stage, mode, unread, msgs) => ({ id, name, phone, stage, mode, unread, msgs });
function seed() {
  const n = Date.now(), m = 60000;
  const c = (from, text, ago) => ({ from, text, t: n - ago * m });
  return {
    contacts: [
      mk('c1', 'Mariana Teixeira', '(85) 98812-4471', 'orcamento', 'human', 2, [
        c('c', 'Boa tarde! Vi o anúncio das lentes', 48), c('me', 'Boa tarde, Mariana! Tudo bem? Pode me mandar a receita?', 46),
        c('c', 'Mandei agora', 41), c('me', 'Recebi! Vou montar o orçamento com 2 opções de armação', 38),
        c('c', 'Perfeito, e parcela em quantas vezes?', 4), c('c', 'Pode ser no cartão', 3)]),
      mk('c2', 'Carlos Henrique', '(85) 99731-0022', 'atendimento', 'auto', 1, [
        c('c', 'Vocês trabalham com lente de contato?', 22), c('bot', 'Olá, Carlos! Sim, trabalhamos com lentes de contato. Você usa grau ou é só estética?', 22),
        c('c', 'Uso grau, miopia', 9), c('bot', 'Certo! Se tiver a receita, pode enviar a foto aqui que já consulto os valores para você.', 9),
        c('c', 'Mando mais tarde', 2)]),
      mk('c3', 'Fernanda Lima', '(85) 98644-9103', 'receita', 'auto', 0, [
        c('c', '[Foto da receita]', 130), c('bot', 'Recebi sua receita, Fernanda! Em instantes uma atendente confirma os valores.', 129),
        c('me', 'Fernanda, sua receita é de longe e perto. Indico lente multifocal. Posso explicar?', 100), c('c', 'Pode sim', 95)]),
      mk('c4', 'João Paulo Ribeiro', '(85) 99120-7788', 'fechado', 'human', 0, [
        c('c', 'Meu óculos já ficou pronto?', 300), c('me', 'Ficou sim, João! Pode retirar hoje até as 18h', 290), c('c', 'Passo aí agora, obrigado', 285)]),
      mk('c5', 'Patrícia Gomes', '(85) 98505-3319', 'novo', 'auto', 1, [
        c('c', 'Que horas vocês fecham hoje?', 6), c('bot', 'Hoje funcionamos até as 18h. Posso ajudar com algo mais?', 6), c('c', 'Vocês fazem exame de vista?', 1)]),
      mk('c6', 'Roberto Alves', '(85) 99977-6540', 'atendimento', 'off', 0, [
        c('c', 'Ainda tem a promoção de armação?', 1500), c('me', 'Tem sim, vai até sexta', 1490)]),
      mk('c7', 'Luciana Mota', '(85) 98233-1180', 'orcamento', 'human', 0, [
        c('me', 'Luciana, seu orçamento ficou em R$ 489,00 em até 6x', 2900), c('c', 'Vou conversar com meu marido e te falo', 2880)]),
      mk('c8', 'Ana Beatriz Souza', '(85) 98411-2096', 'novo', 'auto', 0, [
        c('c', 'Olá', 4300), c('bot', 'Olá, Ana! Bem-vinda à Ótica Exemplo. Como posso ajudar?', 4300)]),
    ],
    team: [
      { id: 't1', name: 'Jéssica Rocha', role: 'Atendente', online: true, hoje: 14, tempo: '2 min' },
      { id: 't2', name: 'Natália Pinto', role: 'Atendente', online: true, hoje: 11, tempo: '3 min' },
      { id: 't3', name: 'Rafael Costa', role: 'Gerente', online: false, hoje: 3, tempo: '6 min' },
    ],
    settings: { promo: true, aiDefault: true, notify: true, store: 'Loja Centro', hours: '09:00 às 18:00' },
    week: [18, 24, 21, 30, 27, 16, 0],
  };
}

/* ============ Estado ============ */
const KEY = 'connect-mobile.v1';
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
  if (/hor[aá]rio|fecha|abre|funciona/.test(t)) return `Funcionamos todos os dias das ${state.settings.hours}. Será um prazer te receber!`;
  if (/valor|pre[cç]o|quanto|custa/.test(t)) return 'Os valores variam conforme o grau e o tipo de lente. Se puder enviar a foto da receita, já consulto o valor exato para você.';
  if (/parcel|cart[aã]o|pix|pag/.test(t)) return 'Parcelamos em até 6x sem juros no cartão. No Pix temos 5% de desconto.';
  if (/receita/.test(t)) return 'Pode enviar a foto da receita por aqui. Uma atendente confirma tudo em instantes.';
  if (/exame/.test(t)) return 'Fazemos exame de vista sim! Quer que eu agende um horário para você?';
  if (/promo|armaç|armac/.test(t)) return state.settings.promo ? 'Temos promoção de armações e lentes até sexta. Quer ver as opções?' : 'Temos várias opções de armações. Quer ver algumas?';
  if (/pronto|ficou/.test(t)) return 'Vou verificar com a loja e já te retorno, ok?';
  return 'Certo! Já anotei aqui. Uma atendente vai continuar o atendimento com você em breve.';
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
      <div class="kpi fade-up" style="animation-delay:.16s"><div class="l">Fechados</div><div class="v">${fechados}</div><div class="d">${novos} leads novos</div></div>
    </div>
    <div class="section">
      <div class="section-title"><h2>Leads por dia</h2></div>
      <div class="card chart fade-up" style="animation-delay:.2s">
        <div class="bars">${week.map((v, i) => `<div class="bar ${i === 6 ? 'today' : ''}"><b>${v}</b><i style="height:${Math.max(4, (v / mx) * 78)}px"></i><span>${days[i]}</span></div>`).join('')}</div>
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
    .filter((c) => !q || c.name.toLowerCase().includes(q) || c.phone.includes(q))
    .sort((a, b) => last(b).t - last(a).t);
  const count = (fn) => state.contacts.filter(fn).length;
  const chips = [['todas', 'Todas', state.contacts.length], ['naolidas', 'Não lidas', count((c) => c.unread > 0)], ['auto', 'Automático', count((c) => c.mode === 'auto')], ['human', 'Humano', count((c) => c.mode === 'human')]];
  $('#view').innerHTML = `
    <div class="top"><h1>Conversas</h1><p class="sub">Atendimento ao vivo</p></div>
    <label class="search">${ICON.search}<input id="q" type="search" placeholder="Buscar nome ou telefone" value="${esc(ui.chatQuery)}" autocomplete="off" /></label>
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
      <div class="who"><b>${esc(c.name)}</b><small id="status">${esc(c.phone)}</small></div>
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
  else { st.textContent = c.phone; st.className = ''; }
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
          <div class="l2"><span class="preview mono" style="font-size:12px">${esc(c.phone)}</span>${modeTag(c.mode)}</div>
        </div></button>`).join('') : '<div class="empty">Nenhum cliente neste filtro.</div>'}</div>`;
}

function clientSheet(id) {
  const c = byId(id);
  openSheet(`
    <h3>${esc(c.name)}</h3>
    <div class="meta-line mono">${esc(c.phone)}</div>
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
      <div class="setting"><div class="t"><b>Promoções ativas</b><small>A IA divulga a campanha da semana</small></div>${sw('promo')}</div>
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
