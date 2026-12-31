'use strict';
/* Atendimento: Funil, Tarefas, Respostas rápidas, Relatório e dados do lead.
   Carregado antes do app.js; só usa as funções dele na hora da chamada. */

const ORIGINS = { '': ['Sem origem', '#5b6a68'], anuncio: ['Anúncio', '#ef5350'], indicacao: ['Indicação', '#2dd4a0'], organico: ['Orgânico', '#4c9ffe'], outro: ['Outro', '#94a3b8'] };
const PRIOS = { baixa: 'Baixa', normal: 'Normal', alta: 'Alta' };
const AT_TABS = [['conversas', 'Conversas'], ['funil', 'Funil'], ['tarefas', 'Tarefas'], ['respostas', 'Respostas'], ['relatorio', 'Relatório']];
const AT_PAGES = AT_TABS.map((t) => t[0]);
const FUNNELS = [['vendas', 'Vendas'], ['followup', 'Flow up'], ['reativacao', 'Reativação']];
const FUNNEL_HELP = {
  followup: 'O lead entra no Flow up 1h quando não responde a saudação em 30 minutos. Cada etapa (1h, 24h, 48h e 72h) manda a própria mensagem sozinha, das 8h às 21h, e o tempo conta depois que ela sai. Sem resposta na quarta, vai para Lead sem resposta (pronto para o disparo). Se responder, volta para o funil de vendas.',
  reativacao: 'Traga para cá os clientes que sumiram. Cada etapa (24h, 48h, 72h e 96h) manda a própria mensagem sozinha, das 8h às 21h. Se responder, volta para Em atendimento.',
};
const crm = { funnel: localStorage.getItem('connectcell.funnel') || 'vendas', view: localStorage.getItem('connectcell.funil') || 'quadro', set: 'andamento', q: '', origin: 'todas', tasks: [], replies: [], month: null, day: null, period: '7', rorigin: 'todas', report: null, drag: null };

const spDate = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date(t));
const brDate = (s) => s.split('-').reverse().slice(0, 2).join('/');
const stagesList = () => state.stages || [];
const stageName = (s) => (s.funnel === 'followup' && s.key === 'fusem' ? 'Lead sem resposta' : s.funnel === 'reativacao' && s.key === 'resem' ? 'Reativação: sem resposta' : s.name);
const stageInfo = (k) => stagesList().find((s) => s.key === k) || { key: k, name: k, color: '#94a3b8' };
const originTag = (o) => `<span class="otag" style="--c:${(ORIGINS[o] || ORIGINS[''])[1]}">${(ORIGINS[o] || ORIGINS[''])[0]}</span>`;
const opt = (v, label, sel) => `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(label)}</option>`;

async function reloadAll() { ui.sig = ''; await loadList(); }
async function moveLead(id, stage) {
  try { await api(`/conversations/${id}/stage`, { method: 'POST', body: { stage } }); await reloadAll(); paintFunil(); } catch (e) { flash('Erro', e.message); }
}

function atTabs(on) {
  const due = state.tasksDue || 0;
  return `<nav class="subtabs" aria-label="Seções do atendimento">${AT_TABS.map(([id, l]) => `<a href="#/${id}" class="${on === id ? 'on' : ''}">${l}${id === 'tarefas' && due ? `<b>${due}</b>` : ''}</a>`).join('')}</nav>`;
}

/* ---------- Funil ---------- */
function leadsOfSet() {
  const q = crm.q.trim().toLowerCase();
  return state.contacts.filter((c) => {
    if (crm.origin !== 'todas' && c.origin !== crm.origin) return false;
    if (q && !(c.name + ' ' + c.phone + ' ' + c.raw + ' ' + c.item + ' ' + c.tags).toLowerCase().includes(q)) return false;
    const funnel = stageInfo(c.stage).funnel || 'vendas';
    if (crm.funnel !== 'vendas') return c.status !== 'resolvido' && funnel === crm.funnel;
    if (crm.set === 'ganhas') return c.stage === 'fechado'; // venda ganha aparece sempre, mesmo se a conversa foi resolvida
    if (crm.set === 'resolvidos') return c.status === 'resolvido';
    if (c.status === 'resolvido') return false;
    if (crm.set === 'perdidos') return c.stage === 'perdido';
    return funnel === 'vendas' && c.stage !== 'fechado' && c.stage !== 'perdido';
  });
}

function leadCard(c) {
  const next = (state.nextTasks || {})[c.id];
  return `<article class="lead" draggable="true" data-lead="${c.id}">
    <div class="lead-top"><b>${esc(c.name)}</b>${c.unread ? `<span class="badge-n">${c.unread}</span>` : ''}</div>
    <div class="lead-item">${esc(c.item || 'Aparelho não definido')}</div>
    <div class="lead-tags">${originTag(c.origin)}${c.priority === 'alta' ? '<span class="otag" style="--c:#ef5350">Prioridade alta</span>' : ''}${next ? `<span class="otag" style="--c:${next <= spDate() ? '#f0b429' : '#8a9a98'}">Tarefa ${brDate(next)}</span>` : ''}</div>
    ${clockLine(c)}
    <div class="lead-foot"><span class="mono">${c.value ? money(c.value) : ''}</span><span class="mono">${fmtList(c.last_at)}</span></div>
  </article>`;
}

function clockLine(c) {
  const s = stageInfo(c.stage);
  if (!s.funnel || s.funnel === 'vendas' || s.wait_hours == null) return '';
  if (c.fuAuto) return '<div class="clock">Envio automático na fila</div>';
  if (!c.fuSent) return '<div class="clock wait">Falta enviar a mensagem</div>';
  const left = Math.max(0, Math.ceil((c.fuSent + s.wait_hours * 3600000 - Date.now()) / 3600000));
  return `<div class="clock">Enviada ${fmtList(c.fuSent)} · próxima etapa em ${left}h</div>`;
}

function viewFunil() {
  const sets = [['andamento', 'Em andamento'], ['ganhas', 'Vendas ganhas'], ['perdidos', 'Leads perdidos'], ['resolvidos', 'Resolvidos']];
  $('#view').innerHTML = `${atTabs('funil')}
    <div class="top"><h1>Funil de atendimento</h1></div>
    <div class="segment">${FUNNELS.map(([k, l]) => `<button class="${crm.funnel === k ? 'on' : ''}" data-funnel="${k}">${l}<b class="mono">${state.contacts.filter((c) => c.status !== 'resolvido' && (stageInfo(c.stage).funnel || 'vendas') === k && c.stage !== 'fechado' && c.stage !== 'perdido').length}</b></button>`).join('')}</div>
    ${crm.funnel === 'vendas' ? `<div class="chips">${sets.map(([k, l]) => `<button class="chip ${crm.set === k ? 'on' : ''}" data-fset="${k}">${l}</button>`).join('')}</div>` : `<p class="help">${FUNNEL_HELP[crm.funnel]}</p>`}
    <div class="filters">
      <input class="inp" id="fq" type="search" placeholder="Buscar por nome ou telefone" value="${esc(crm.q)}" autocomplete="off">
      <select class="inp" id="forigin">${opt('todas', 'Todas as origens', crm.origin)}${Object.entries(ORIGINS).map(([k, v]) => opt(k, v[0], crm.origin)).join('')}</select>
      <button class="btn" data-fview>${crm.view === 'quadro' ? 'Ver em lista' : 'Ver em quadro'}</button>
      ${crm.funnel === 'vendas' ? '<button class="btn" data-stagenew>Nova etapa</button>' : ''}${crm.funnel !== 'vendas' ? '<button class="btn" data-remsgs>Mensagens automáticas</button>' : ''}
    </div>
    <div id="board"></div>`;
  paintFunil();
}

function paintFunil() {
  const box = $('#board');
  if (!box || crm.drag) return;
  const leads = leadsOfSet().sort((a, b) => b.last_at - a.last_at);
  if (crm.view === 'lista' || (crm.funnel === 'vendas' && crm.set !== 'andamento')) {
    box.className = 'lead-list';
    box.innerHTML = leads.length ? leads.map((c) => `<button class="row" data-client="${c.id}"><div class="avatar">${esc(initials(c.name))}</div><div class="body">
      <div class="l1"><span class="name">${esc(c.name)}</span><span class="otag" style="--c:${stageInfo(c.stage).color}">${esc(stageInfo(c.stage).name)}</span></div>
      <div class="l2"><span class="preview">${esc(c.item || 'Aparelho não definido')}${c.value ? ' · ' + money(c.value) : ''}</span>${originTag(c.origin)}</div></div></button>`).join('') : '<div class="empty">Nenhum lead com esses filtros.</div>';
    return;
  }
  const scroll = box.scrollLeft;
  const isEnd = (s) => s.key === 'fechado' || s.key === 'perdido';
  box.className = 'board';
  const cols = stagesList().filter((s) => (s.funnel || 'vendas') === crm.funnel);
  box.innerHTML = cols.filter((s) => !isEnd(s)).concat(cols.filter(isEnd)).map((s) => {
    const end = isEnd(s);
    const items = end ? [] : leads.filter((c) => c.stage === s.key);
    const total = items.reduce((t, c) => t + c.value, 0);
    return `<section class="col" data-col="${s.key}" style="--c:${s.color}">
      <header><b>${esc(s.name)}</b><span class="mono">${end ? '' : items.length}</span><button class="icon-btn" data-stageedit="${s.key}" aria-label="Editar etapa">${ICON.more}</button></header>
      ${total ? `<div class="col-total mono">Total: ${money(total)}</div>` : ''}
      <div class="col-body">${items.map(leadCard).join('') || `<div class="col-empty">${end ? 'Arraste aqui para marcar' : 'Arraste contatos para cá'}</div>`}</div>
    </section>`;
  }).join('');
  box.scrollLeft = scroll;
}

function stageSheet(key) {
  const s = key ? stageInfo(key) : { name: '', color: '#4c9ffe' };
  const fixed = ['novo', 'atendimento', 'orcamento', 'reservado', 'fechado', 'perdido'].includes(key) || (s.funnel && s.funnel !== 'vendas');
  openSheet(`<h3>${key ? 'Editar etapa' : 'Nova etapa'}</h3>
    <label class="lbl">Nome</label><input class="inp" id="st-name" value="${esc(s.name)}" placeholder="Ex.: Aguardando endereço">
    <label class="lbl">Cor</label><input class="inp color" id="st-color" type="color" value="${s.color}">
    ${s.wait_hours != null ? `<label class="lbl">Horas de espera antes de passar para a próxima</label><input class="inp mono" id="st-wait" type="number" min="1" max="720" value="${s.wait_hours}">` : ''}
    <div class="actions"><button class="btn" data-sheet-close>Cancelar</button><button class="btn primary" data-stagesave="${key}">Salvar</button></div>
    ${key && !fixed ? `<button class="btn danger block" style="margin-top:8px" data-stagedel="${key}">Excluir etapa</button>` : ''}`);
}
async function stageSave(key) {
  try {
    await api(key ? '/stages/' + key : '/stages', { method: key ? 'PUT' : 'POST', body: { name: $('#st-name').value, color: $('#st-color').value, wait_hours: $('#st-wait') ? $('#st-wait').value : undefined } });
    closeSheet(); await reloadAll(); viewFunil();
  } catch (e) { flash('Erro', e.message); }
}
async function stageDel(key) {
  if (!confirm('Excluir esta etapa? Os leads dela voltam para Em atendimento.')) return;
  try { await api('/stages/' + key, { method: 'DELETE' }); closeSheet(); await reloadAll(); viewFunil(); } catch (e) { flash('Erro', e.message); }
}

async function reactivationSheet() {
  const fu = crm.funnel === 'followup';
  try {
    const { messages } = await api(fu ? '/flowup' : '/reactivation');
    openSheet(`<h3>Mensagens automáticas do ${fu ? 'Flow up' : 'Reativação'}</h3>
      <p class="meta-line">Cada tentativa tem a sua mensagem, enviada 24 horas depois da anterior se o cliente não responder. Use {nome}, {saudacao}${fu ? ' e {modelo} (o aparelho do lead)' : ''} se quiser. Caixa vazia volta para o texto padrão.</p>
      <div id="re-list">${messages.map((m, i) => `<label class="lbl">${fu ? 'Flow up ' + ['1h', '24h', '48h', '72h'][i] : 'Reativação ' + (i + 1) * 24 + 'h'}</label><textarea class="inp re-msg" rows="3">${esc(m)}</textarea>`).join('')}</div>
      <div class="actions"><button class="btn" data-sheet-close>Cancelar</button><button class="btn primary" data-resave>Salvar</button></div>`);
  } catch (e) { flash('Erro', e.message); }
}
async function reactivationSave() {
  try {
    await api(crm.funnel === 'followup' ? '/flowup' : '/reactivation', { method: 'PUT', body: { messages: [...document.querySelectorAll('.re-msg')].map((t) => t.value) } });
    closeSheet();
  } catch (e) { flash('Erro', e.message); }
}


/* ---------- Cartão do lead: "Dados do contato" fixo ao lado da conversa (computador) ---------- */
const lcBuys = {};
const leadSig = (c) => JSON.stringify([c.stage, c.status, c.iaLock, c.priority, c.origin, c.value, c.rawName, c.item, c.tags, c.notes, c.stageSince, state.settings.ia_etapas]);
function leadCardHtml(c) {
  const ia = state.settings.ia_etapas || {};
  const since = c.stageSince ? 'Há ' + fmtDur(Date.now() - c.stageSince) + ' nesta etapa' : '';
  const iaBox = ia.on && ia.key && c.stage !== 'fechado' ? `<div class="lc-ia"><p>${c.iaLock ? 'Movido pela equipe. A IA não muda mais a etapa desta conversa.' : 'A IA organiza a etapa desta conversa.'}</p><div class="lc-btns"><button class="btn" data-lc-classify>Classificar agora</button>${c.iaLock ? '<button class="btn" data-lc-unlock>Devolver para a IA</button>' : ''}</div></div>` : '';
  return `
    <div class="lc-head"><h3>Dados do contato</h3><span class="lc-saved" id="lc-saved"></span></div>
    <label class="lbl">Nome no atendimento</label><input class="inp" data-lcf="name" value="${esc(c.rawName)}" placeholder="Como o cliente se chama">
    <div class="meta-line mono" style="margin:4px 0 0">${esc(c.phone)}</div>
    <label class="lbl">Aparelho de interesse</label><input class="inp" data-lcf="item" value="${esc(c.item)}" placeholder="Ex: Redmi Note 17 256GB">
    <label class="lbl">Etapa do funil</label><select class="inp" data-lcf="stage">${stagesList().map((s) => opt(s.key, stageName(s), c.stage)).join('')}</select>
    ${since ? `<div class="meta-line" style="margin:4px 0 0">${since}</div>` : ''}
    ${iaBox}
    <div class="two"><div><label class="lbl">Situação</label><select class="inp" data-lcf="status">${opt('aberto', 'Aberto', c.status)}${opt('resolvido', 'Resolvido', c.status)}</select></div><div><label class="lbl">Origem do lead</label><select class="inp" data-lcf="origin">${Object.entries(ORIGINS).map(([k, v]) => opt(k, v[0], c.origin)).join('')}</select></div></div>
    <div class="two"><div><label class="lbl">Prioridade</label><select class="inp" data-lcf="priority">${Object.entries(PRIOS).map(([k, v]) => opt(k, v, c.priority)).join('')}</select></div><div><label class="lbl">Valor (R$)</label><input class="inp mono" data-lcf="value" inputmode="decimal" value="${c.value ? c.value.toFixed(2).replace('.', ',') : ''}" placeholder="0,00"></div></div>
    <label class="lbl">Compras e interesses</label><div class="meta-line lc-buys" id="lc-buys" style="margin:2px 0 0">Carregando...</div>
    <label class="lbl">Etiquetas (separe por vírgula)</label><input class="inp" data-lcf="tags" value="${esc(c.tags)}" placeholder="retorno, indicação">
    <label class="lbl">Anotações da equipe</label><textarea class="inp" data-lcf="notes" rows="4" placeholder="O que o cliente procura, objeções, próximos passos">${esc(c.notes)}</textarea>
    <div class="lc-btns" style="margin-top:12px"><button class="btn" data-task-new="${c.id}">Criar tarefa</button><button class="btn" data-profile="${c.id}">Ver perfil</button><a class="btn primary" href="#/venda-nova/${c.id}" style="text-decoration:none">Registrar venda</a></div>`;
}
function loadLeadBuys(c) {
  const put = (t) => { const el = $('#lc-buys'); if (el && $('#leadcard').dataset.id === c.id) el.innerHTML = t; };
  const show = (d) => {
    const n = d.sales.length, tot = d.sales.reduce((s, x) => s + x.total, 0);
    put((n ? `<b>${n} compra${n === 1 ? '' : 's'}</b> · ${money(tot)} (última em ${fmtDiaMes(d.sales[0].created_at)})` : 'Nenhuma compra ainda.') + (d.interests.length ? '<br>Interesse: ' + d.interests.slice(0, 4).map((i) => esc(i.label)).join(', ') : ''));
  };
  const hit = lcBuys[c.id];
  if (hit && Date.now() - hit.at < 30000) return show(hit.d);
  api('/clients/' + c.id).then((d) => { lcBuys[c.id] = { at: Date.now(), d }; show(d); }).catch(() => put('Não foi possível carregar.'));
}
function syncLeadCard(c) {
  const box = $('#leadcard');
  if (!box) return;
  const sig = leadSig(c);
  if (box.dataset.sig === sig && box.dataset.id === c.id) return;
  if (box.dataset.id === c.id && box.contains(document.activeElement)) return; // não atrapalha quem está digitando
  box.dataset.sig = sig; box.dataset.id = c.id;
  box.innerHTML = leadCardHtml(c);
  loadLeadBuys(c);
}
function lcSaved(t) { const el = $('#lc-saved'); if (el) { el.textContent = t; clearTimeout(lcSaved.t); lcSaved.t = setTimeout(() => { const e2 = $('#lc-saved'); if (e2) e2.textContent = ''; }, 1800); } }
async function leadCardSave(el) {
  const c = byId($('#leadcard').dataset.id);
  if (!c) return;
  const f = el.dataset.lcf, raw = el.value;
  try {
    if (f === 'stage') {
      if (raw === c.stage) return;
      await api(`/conversations/${c.id}/stage`, { method: 'POST', body: { stage: raw } });
      c.stage = raw; c.iaLock = 1; c.stageSince = Date.now();
    } else {
      let v = raw;
      if (f === 'value') { v = numOrNull(raw); if (Number.isNaN(v)) return flash('Valor inválido', 'Use só números, ex: 2599,90'); v = v || 0; }
      await api(`/conversations/${c.id}`, { method: 'PATCH', body: { [f]: v } });
      c[f === 'name' ? 'rawName' : f] = v;
      if (f === 'name') c.name = v || c.phone;
    }
    lcSaved('Salvo');
    el.blur(); ui.sig = ''; syncLeadCard(c);
    if (location.hash.startsWith('#/funil')) paintFunil();
    loadList().catch(() => {});
  } catch (e) { flash('Não salvou', e.message); }
}
document.addEventListener('change', (e) => { if (e.target.dataset && e.target.dataset.lcf !== undefined && e.target.closest('#leadcard')) leadCardSave(e.target); });
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-lc-classify],[data-lc-unlock]');
  if (!b || !b.closest('#leadcard')) return;
  const c = byId($('#leadcard').dataset.id);
  if (!c) return;
  try {
    if ('lcUnlock' in b.dataset) {
      await api(`/conversations/${c.id}`, { method: 'PATCH', body: { ia_lock: 0 } });
      c.iaLock = 0; lcSaved('A IA voltou a organizar'); syncLeadCard(c); loadList().catch(() => {});
    } else {
      b.disabled = true; b.textContent = 'Lendo a conversa...';
      const r = await api(`/ia/classificar/${c.id}`, { method: 'POST' });
      await loadList();
      const n = byId(c.id); if (n) { $('#leadcard').dataset.sig = ''; syncLeadCard(n); }
      lcSaved(r.moved ? 'Etapa atualizada pela IA' : 'A IA manteve a etapa');
    }
  } catch (err) { flash('Erro', err.message); if (b.isConnected) { b.disabled = false; b.textContent = 'Classificar agora'; } }
});

/* ---------- Dados do lead ---------- */
function clientSheet(id) {
  const c = byId(id);
  openSheet(`
    <h3>${esc(c.name)}</h3>
    <div class="meta-line"><span class="mono">${esc(c.phone)}</span> · ${MODES[c.mode]}</div>
    <label class="lbl">Etapa do funil</label><select class="inp" id="l-stage">${stagesList().map((s) => opt(s.key, stageName(s), c.stage)).join('')}</select>
    <div class="two"><div><label class="lbl">Nome</label><input class="inp" id="l-name" value="${esc(c.rawName)}" placeholder="Como o cliente se chama"></div><div><label class="lbl">Aparelho</label><input class="inp" id="l-item" value="${esc(c.item)}"></div></div>
    <div class="two"><div><label class="lbl">Origem do lead</label><select class="inp" id="l-origin">${Object.entries(ORIGINS).map(([k, v]) => opt(k, v[0], c.origin)).join('')}</select></div><div><label class="lbl">Prioridade</label><select class="inp" id="l-prio">${Object.entries(PRIOS).map(([k, v]) => opt(k, v, c.priority)).join('')}</select></div></div>
    <div class="two"><div><label class="lbl">Valor da venda</label><input class="inp mono" id="l-value" inputmode="decimal" value="${c.value ? c.value.toFixed(2).replace('.', ',') : ''}" placeholder="0,00"></div><div><label class="lbl">Etiquetas</label><input class="inp" id="l-tags" value="${esc(c.tags)}" placeholder="retorno, indicação"></div></div>
    <label class="lbl">Anotações</label><textarea class="inp" id="l-notes" rows="3" placeholder="O que o cliente procura, objeções, próximos passos">${esc(c.notes)}</textarea>
    <div class="actions"><button class="btn" data-task-new="${c.id}">Criar tarefa</button><button class="btn" data-open="${c.id}">Abrir conversa</button><button class="btn" data-profile="${c.id}">Ver perfil</button></div>
    <div class="actions"><button class="btn" data-sheet-close>Fechar</button><button class="btn primary" data-leadsave="${c.id}">Salvar</button></div>
    <button class="btn danger block" style="margin-top:8px" data-leaddel="${c.id}">Apagar conversa e contato</button>`);
}
async function leadSave(id) {
  const c = byId(id);
  const value = numOrNull($('#l-value').value);
  if (Number.isNaN(value)) return flash('Valor inválido', 'Use só números, ex: 2599,90');
  const stage = $('#l-stage').value;
  const data = { name: $('#l-name').value, item: $('#l-item').value, origin: $('#l-origin').value, priority: $('#l-prio').value, value: value || 0, tags: $('#l-tags').value, notes: $('#l-notes').value };
  try {
    if (stage !== c.stage) await api(`/conversations/${id}/stage`, { method: 'POST', body: { stage } });
    await api(`/conversations/${id}`, { method: 'PATCH', body: data });
    closeSheet(); await reloadAll();
    if (location.hash.startsWith('#/funil')) paintFunil();
  } catch (e) { flash('Erro', e.message); }
}
async function leadDel(id) {
  if (!confirm('Apagar esta conversa, o contato e as tarefas dele? Não dá para desfazer.')) return;
  try {
    await api('/conversations/' + id, { method: 'DELETE' });
    closeSheet(); await reloadAll();
    if (openId()) location.hash = '#/conversas'; else route();
  } catch (e) { flash('Erro', e.message); }
}
async function toggleResolve(id) {
  const c = byId(id);
  try {
    await api(`/conversations/${id}`, { method: 'PATCH', body: { status: c.status === 'resolvido' ? 'aberto' : 'resolvido' } });
    await reloadAll(); route();
  } catch (e) { flash('Erro', e.message); }
}

/* ---------- Tarefas ---------- */
async function loadTasks() { crm.tasks = (await api('/tasks')).tasks; }
function viewTarefas() {
  $('#view').innerHTML = `${atTabs('tarefas')}<div class="top"><h1>Tarefas</h1><p class="sub">Carregando...</p></div>`;
  loadTasks().then(() => { if (location.hash.startsWith('#/tarefas')) paintTarefas(); }).catch((e) => flash('Erro', e.message));
}
function paintTarefas() {
  const today = spDate();
  if (!crm.month) crm.month = today.slice(0, 7);
  const [y, m] = crm.month.split('-').map(Number);
  const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const title = new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  let cells = '<span></span>'.repeat(firstDow);
  for (let d = 1; d <= days; d++) {
    const key = `${crm.month}-${String(d).padStart(2, '0')}`;
    const n = crm.tasks.filter((t) => !t.done && t.date === key).length;
    cells += `<button data-day="${key}" class="${key === today ? 'today' : ''} ${crm.day === key ? 'on' : ''}">${d}${n ? `<b class="${key < today ? 'late' : ''}">${n}</b>` : ''}</button>`;
  }
  const item = (t) => `<div class="task ${t.done ? 'done' : ''}">
    <button class="check" data-taskdone="${t.id}" aria-label="Concluir tarefa">${t.done ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 12l5 5 9-10"/></svg>' : ''}</button>
    <button class="t" data-taskedit="${t.id}"><b>${esc(t.name || fmtPhone(t.phone))}</b><small>${esc(t.note || 'Sem observação')}</small></button>
    <div class="when"><span class="mono ${!t.done && t.date < today ? 'late' : ''}">${brDate(t.date)}${t.time ? ' ' + t.time : ''}</span><br><button class="link" data-open="${t.phone}">Conversa</button></div></div>`;
  const group = (label, list) => (list.length ? `<div class="section"><div class="section-title"><h2>${label}</h2><span class="mono">${list.length}</span></div></div><div class="group card">${list.map(item).join('')}</div>` : '');
  const open = crm.tasks.filter((t) => !t.done);
  const list = crm.day
    ? group(brDate(crm.day), crm.tasks.filter((t) => t.date === crm.day)) || '<div class="empty">Nada neste dia.</div>'
    : group('Atrasadas', open.filter((t) => t.date < today)) + group('Hoje', open.filter((t) => t.date === today)) + group('Próximas', open.filter((t) => t.date > today)) + group('Concluídas', crm.tasks.filter((t) => t.done).slice(-20).reverse()) || '<div class="empty">Nenhuma tarefa. Crie uma pela conversa ou em Nova tarefa.</div>';
  $('#view').innerHTML = `${atTabs('tarefas')}
    <div class="top"><h1>Tarefas</h1><p class="sub">Acompanhamento dos leads</p></div>
    <div class="toolbar"><button class="btn primary" data-task-new="">Nova tarefa</button>${crm.day ? '<button class="btn" data-day="">Ver todas</button>' : ''}</div>
    <div class="tasks-wrap"><div class="cal card">
      <div class="cal-head"><button class="icon-btn" data-month="-1" aria-label="Mês anterior">${ICON.back}</button><b>${title}</b><button class="icon-btn flip" data-month="1" aria-label="Próximo mês">${ICON.back}</button></div>
      <div class="cal-grid">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d) => `<i>${d}</i>`).join('')}${cells}</div>
    </div><div>${list}</div></div>`;
}
function taskSheet(phone, id) {
  const t = id ? crm.tasks.find((x) => String(x.id) === String(id)) : { phone, date: crm.day || spDate(Date.now() + 864e5), time: '', note: '' };
  openSheet(`<h3>${id ? 'Editar tarefa' : 'Nova tarefa'}</h3>
    <label class="lbl">Cliente</label><select class="inp" id="tk-phone" ${id ? 'disabled' : ''}>${opt('', 'Escolha o cliente', t.phone)}${state.contacts.map((c) => opt(c.id, c.name, t.phone)).join('')}</select>
    <div class="two"><div><label class="lbl">Data</label><input class="inp" type="date" id="tk-date" value="${t.date}"></div><div><label class="lbl">Hora (opcional)</label><input class="inp" type="time" id="tk-time" value="${t.time}"></div></div>
    <label class="lbl">O que fazer</label><textarea class="inp" id="tk-note" rows="3" placeholder="Ex.: ligar para confirmar a entrega">${esc(t.note)}</textarea>
    <div class="actions"><button class="btn" data-sheet-close>Cancelar</button><button class="btn primary" data-tasksave="${id || ''}">Salvar</button></div>
    ${id ? `<button class="btn danger block" style="margin-top:8px" data-taskdel="${id}">Excluir tarefa</button>` : ''}`);
}
async function taskSave(id) {
  const data = { phone: $('#tk-phone').value, date: $('#tk-date').value, time: $('#tk-time').value, note: $('#tk-note').value };
  try {
    await api(id ? '/tasks/' + id : '/tasks', { method: id ? 'PUT' : 'POST', body: data });
    closeSheet(); await reloadAll();
    if (location.hash.startsWith('#/tarefas')) viewTarefas(); else { flash('Tarefa salva', 'Para ' + brDate(data.date)); $('#toast').style.borderLeftColor = 'var(--accent)'; }
  } catch (e) { flash('Erro', e.message); }
}
async function taskApi(path, options) {
  try { await api(path, options); closeSheet(); await loadTasks(); await reloadAll(); paintTarefas(); } catch (e) { flash('Erro', e.message); }
}

/* ---------- Respostas rápidas ---------- */
async function loadReplies() { crm.replies = (await api('/replies')).replies; }
function fillReply(text, c) {
  const h = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Fortaleza' }).format(new Date())) % 24;
  const first = c && c.rawName ? c.rawName.split(' ')[0] : '';
  const nome = /^[A-Za-zÀ-ú]{2,15}$/.test(first) ? first : '';
  return text.replace(/\{saudacao\}/g, h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite').replace(/,?\s*\{nome\}/g, (m) => (nome ? m.replace('{nome}', nome) : ''));
}
function viewRespostas() {
  $('#view').innerHTML = `${atTabs('respostas')}<div class="top"><h1>Respostas rápidas</h1><p class="sub">Carregando...</p></div>`;
  loadReplies().then(() => { if (location.hash.startsWith('#/respostas')) paintRespostas(); }).catch((e) => flash('Erro', e.message));
}
function paintRespostas() {
  $('#view').innerHTML = `${atTabs('respostas')}
    <div class="top"><h1>Respostas rápidas</h1><p class="sub">No chat, use o botão de raio ou digite /atalho</p></div>
    <div class="toolbar"><button class="btn primary" data-reply-edit="">Nova resposta</button></div>
    <div class="replies">${crm.replies.map((r) => `<button class="reply card" data-reply-edit="${r.id}"><div class="l1"><b>${esc(r.title)}</b>${r.shortcut ? `<span class="mono">/${esc(r.shortcut)}</span>` : ''}</div><p>${esc(r.body)}</p></button>`).join('') || '<div class="empty">Nenhuma resposta cadastrada.</div>'}</div>`;
}
function replySheet(id) {
  const r = id ? crm.replies.find((x) => String(x.id) === String(id)) : { title: '', shortcut: '', body: '' };
  openSheet(`<h3>${id ? 'Editar resposta' : 'Nova resposta'}</h3>
    <div class="two"><div><label class="lbl">Título</label><input class="inp" id="rp-title" value="${esc(r.title)}" placeholder="Endereço da loja"></div><div><label class="lbl">Atalho</label><input class="inp mono" id="rp-short" value="${esc(r.shortcut)}" placeholder="endereco"></div></div>
    <label class="lbl">Mensagem</label><textarea class="inp" id="rp-body" rows="6">${esc(r.body)}</textarea>
    <div class="inserts">Inserir: <button class="chip" data-insert="{nome}">Nome do cliente</button><button class="chip" data-insert="{saudacao}">Bom dia / Boa tarde</button></div>
    <div class="actions"><button class="btn" data-sheet-close>Cancelar</button><button class="btn primary" data-replysave="${id || ''}">Salvar</button></div>
    ${id ? `<button class="btn danger block" style="margin-top:8px" data-replydel="${id}">Excluir</button>` : ''}`);
}
async function replyApi(path, options) {
  try { await api(path, options); closeSheet(); await loadReplies(); paintRespostas(); } catch (e) { flash('Erro', e.message); }
}
function replyPicker(filter) {
  const box = $('#picker');
  if (!box) return;
  const f = (filter || '').toLowerCase();
  const list = crm.replies.filter((r) => !f || r.shortcut.startsWith(f) || r.title.toLowerCase().includes(f));
  box.hidden = false;
  box.innerHTML = list.length ? list.map((r) => `<button type="button" data-use="${r.id}"><b>${esc(r.title)}</b><span>${esc(r.body)}</span></button>`).join('') : '<div class="empty">Nenhuma resposta. Cadastre na aba Respostas.</div>';
}
const closePicker = () => { const b = $('#picker'); if (b) b.hidden = true; };

/* ---------- Relatório ---------- */
const PERIODS = [['hoje', 'Hoje'], ['7', '7 dias'], ['30', '30 dias'], ['mes', 'Este mês'], ['passado', 'Mês passado']];
function periodRange(p) {
  const start = (s) => Date.parse(s + 'T00:00:00-03:00');
  const today = spDate(), now = Date.now();
  if (p === 'hoje') return [start(today), now];
  if (p === 'mes') return [start(today.slice(0, 7) + '-01'), now];
  if (p === 'passado') {
    const end = start(today.slice(0, 7) + '-01') - 1;
    return [start(spDate(end).slice(0, 7) + '-01'), end];
  }
  return [start(spDate(now - (Number(p) - 1) * 864e5)), now];
}
function viewRelatorio() {
  $('#view').innerHTML = `${atTabs('relatorio')}<div class="top"><h1>Relatório</h1><p class="sub">Carregando...</p></div>`;
  const [from, to] = periodRange(crm.period);
  const q = `?from=${from}&to=${to}${crm.rorigin === 'todas' ? '' : '&origin=' + crm.rorigin}`;
  api('/report' + q).then((r) => { crm.report = r; if (location.hash.startsWith('#/relatorio')) paintRelatorio(); }).catch((e) => flash('Erro', e.message));
}
function paintRelatorio() {
  const r = crm.report, leads = r.leads, total = leads.length;
  const msg = (s) => (r.msgs.find((m) => m.sender === s) || { n: 0 }).n;
  const pct = (n, d) => (d ? Math.round((n / d) * 100) + '%' : '0%');
  const flow = r.stages.filter((s) => s.funnel === 'vendas' && s.key !== 'perdido');
  const idx = (k) => flow.findIndex((s) => s.key === k);
  const posOf = (k) => idx(k);
  leads.forEach((l) => { if (l.stage !== 'perdido' && idx(l.stage) < 0) l.shown = l.prev_stage || 'atendimento'; });
  const at = (l) => l.shown || l.stage;
  // quem está numa etapa adiante conta como tendo passado pelas anteriores
  const reached = flow.map((s, i) => leads.filter((l) => (l.stage === 'perdido' ? i <= posOf(l.quote_at ? 'orcamento' : 'atendimento') : posOf(at(l)) >= i)).length);
  let worst = null;
  for (let i = 1; i < flow.length; i++) {
    const lost = reached[i - 1] - reached[i];
    if (lost > 0 && (!worst || lost > worst.lost)) worst = { lost, from: flow[i - 1].name, to: flow[i].name };
  }
  const quoted = leads.filter((l) => l.quote_at || posOf(at(l)) >= posOf('orcamento')).length;
  const kpi = (l, v, sub) => `<div class="kpi card"><small>${l}</small><b class="mono">${v}</b><span>${sub || ''}</span></div>`;
  const first = r.firstResponseMs == null ? '-' : r.firstResponseMs < 90000 ? Math.round(r.firstResponseMs / 1000) + ' s' : Math.round(r.firstResponseMs / 60000) + ' min';
  const [from, to] = periodRange(crm.period);
  const days = [];
  for (let t = from; t <= to && days.length < 62; t += 864e5) days.push(spDate(t));
  const perDay = days.map((d) => leads.filter((l) => spDate(l.created_at) === d).length);
  const max = Math.max(1, ...perDay);
  const byOrigin = Object.keys(ORIGINS).map((k) => ({ k, n: leads.filter((l) => l.origin === k).length, v: leads.filter((l) => l.origin === k && l.stage === 'fechado').length })).filter((o) => o.n);
  $('#view').innerHTML = `${atTabs('relatorio')}
    <div class="top"><h1>Relatório</h1><p class="sub">Leads que chegaram no período</p></div>
    <div class="chips">${PERIODS.map(([k, l]) => `<button class="chip ${crm.period === k ? 'on' : ''}" data-period="${k}">${l}</button>`).join('')}</div>
    <div class="filters"><select class="inp" id="rorigin">${opt('todas', 'Todas as origens', crm.rorigin)}${Object.entries(ORIGINS).map(([k, v]) => opt(k, v[0], crm.rorigin)).join('')}</select><button class="btn" data-csv>Baixar planilha</button></div>
    <div class="rep">
      ${kpi('Leads', total, leads.filter((l) => l.mode === 'auto').length + ' com a IA')}
      ${kpi('Orçamentos', quoted, pct(quoted, total) + ' dos leads')}
      ${kpi('Vendas ganhas', r.won.n, pct(leads.filter((l) => l.stage === 'fechado').length, total) + ' de conversão')}
      ${kpi('Valor vendido', money(r.won.total), r.won.n ? 'Ticket ' + money(r.won.total / r.won.n) : '')}
      ${kpi('1ª resposta', first, 'tempo médio')}
      ${kpi('Mensagens', msg('c') + msg('bot') + msg('me'), `${msg('c')} clientes · ${msg('bot')} IA · ${msg('me')} equipe`)}
    </div>
    <div class="section"><div class="section-title"><h2>Funil do período</h2></div></div>
    <div class="card rfunnel">${flow.map((s, i) => `<div class="frow"><span>${esc(s.name)}</span><div class="fbar"><i style="width:${total ? (reached[i] / total) * 100 : 0}%;background:${s.color}"></i></div><b class="mono">${reached[i]}</b><small class="mono">${i ? pct(reached[i], reached[i - 1]) : '100%'}</small></div>`).join('')}
      <div class="leak">${worst ? `Onde o funil mais vaza: de <b>${esc(worst.from)}</b> para <b>${esc(worst.to)}</b> (${worst.lost} ${worst.lost === 1 ? 'lead' : 'leads'}). ` : ''}Perdidos: <b class="mono">${leads.filter((l) => l.stage === 'perdido').length}</b></div></div>
    <div class="section"><div class="section-title"><h2>Leads por dia</h2></div></div>
    <div class="card daybars">${days.map((d, i) => `<div title="${brDate(d)}: ${perDay[i]}"><b class="mono">${perDay[i] || ''}</b><i style="height:${(perDay[i] / max) * 90}px"></i>${days.length <= 10 ? `<small class="mono">${brDate(d)}</small>` : ''}</div>`).join('')}</div>
    <div class="section"><div class="section-title"><h2>Por origem do lead</h2></div></div>
    <div class="card rfunnel">${byOrigin.map((o) => `<div class="frow"><span>${ORIGINS[o.k][0]}</span><div class="fbar"><i style="width:${(o.n / total) * 100}%;background:${ORIGINS[o.k][1]}"></i></div><b class="mono">${o.n}</b><small class="mono">${o.v} vend.</small></div>`).join('') || '<div class="empty">Sem leads no período.</div>'}</div>`;
}
function downloadCsv() {
  const q = (v) => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const rows = [['Nome', 'Telefone', 'Aparelho', 'Etapa', 'Origem', 'Valor', 'Chegou em']].concat(crm.report.leads.map((l) => [l.name, l.phone, l.item, stageInfo(l.stage).name, (ORIGINS[l.origin] || ORIGINS[''])[0], String(l.value).replace('.', ','), spDate(l.created_at).split('-').reverse().join('/')]));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(q).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  a.download = `relatorio-${spDate()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ---------- Eventos ---------- */
document.addEventListener('click', (e) => {
  const lead = e.target.closest('[data-lead]');
  if (lead) return clientSheet(lead.dataset.lead);
  if (!e.target.closest('#picker,[data-bolt]')) closePicker();
  const t = e.target.closest('[data-funnel],[data-remsgs],[data-reinsert],[data-resave],[data-fset],[data-fview],[data-stagenew],[data-stageedit],[data-stagesave],[data-stagedel],[data-leadsave],[data-leaddel],[data-task-new],[data-taskedit],[data-taskdone],[data-tasksave],[data-taskdel],[data-day],[data-month],[data-reply-edit],[data-replysave],[data-replydel],[data-insert],[data-bolt],[data-use],[data-period],[data-csv],[data-resolve]');
  if (!t) return;
  const d = t.dataset;
  if (d.funnel) { crm.funnel = d.funnel; localStorage.setItem('connectcell.funnel', crm.funnel); viewFunil(); }
  else if ('remsgs' in d) reactivationSheet();
  else if ('reinsert' in d) $('#re-list').insertAdjacentHTML('beforeend', '<textarea class="inp re-msg" rows="3"></textarea>');
  else if ('resave' in d) reactivationSave();
  else if (d.fset) { crm.set = d.fset; viewFunil(); }
  else if ('fview' in d) { crm.view = crm.view === 'quadro' ? 'lista' : 'quadro'; localStorage.setItem('connectcell.funil', crm.view); viewFunil(); }
  else if ('stagenew' in d) stageSheet('');
  else if (d.stageedit) stageSheet(d.stageedit);
  else if ('stagesave' in d) stageSave(d.stagesave);
  else if (d.stagedel) stageDel(d.stagedel);
  else if (d.leadsave) leadSave(d.leadsave);
  else if (d.leaddel) leadDel(d.leaddel);
  else if ('taskNew' in d) taskSheet(d.taskNew);
  else if (d.taskedit) taskSheet('', d.taskedit);
  else if (d.taskdone) { const k = crm.tasks.find((x) => String(x.id) === d.taskdone); taskApi(`/tasks/${d.taskdone}/done`, { method: 'POST', body: { done: !k.done } }); }
  else if ('tasksave' in d) taskSave(d.tasksave);
  else if (d.taskdel) { if (confirm('Excluir esta tarefa?')) taskApi('/tasks/' + d.taskdel, { method: 'DELETE' }); }
  else if ('day' in d) { crm.day = d.day || null; paintTarefas(); }
  else if (d.month) { const [y, m] = crm.month.split('-').map(Number); crm.month = new Date(Date.UTC(y, m - 1 + Number(d.month), 15)).toISOString().slice(0, 7); paintTarefas(); }
  else if ('replyEdit' in d) replySheet(d.replyEdit);
  else if ('replysave' in d) replyApi(d.replysave ? '/replies/' + d.replysave : '/replies', { method: d.replysave ? 'PUT' : 'POST', body: { title: $('#rp-title').value, shortcut: $('#rp-short').value, body: $('#rp-body').value } });
  else if (d.replydel) { if (confirm('Excluir esta resposta?')) replyApi('/replies/' + d.replydel, { method: 'DELETE' }); }
  else if (d.insert) { const a = $('#rp-body'); a.setRangeText(d.insert, a.selectionStart, a.selectionEnd, 'end'); a.focus(); }
  else if ('bolt' in d) { const b = $('#picker'); if (b.hidden) replyPicker(''); else closePicker(); }
  else if (d.use) { const r = crm.replies.find((x) => String(x.id) === d.use); const i = $('#input'); i.value = fillReply(r.body, byId(openId())); closePicker(); i.dispatchEvent(new Event('input', { bubbles: true })); i.focus(); }
  else if (d.period) { crm.period = d.period; viewRelatorio(); }
  else if ('csv' in d) downloadCsv();
  else if (d.resolve) toggleResolve(d.resolve);
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'fq') { crm.q = e.target.value; paintFunil(); }
  else if (e.target.id === 'input') { const v = e.target.value; if (/^\/[^\s]*$/.test(v)) replyPicker(v.slice(1)); else closePicker(); }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'forigin') { crm.origin = e.target.value; paintFunil(); }
  else if (e.target.id === 'rorigin') { crm.rorigin = e.target.value; viewRelatorio(); }
  else if (e.target.id === 'cstage') { ui.chatStage = e.target.value; viewConversas(); }
});

/* Arrastar e soltar no quadro (PC) */
document.addEventListener('dragstart', (e) => { const l = e.target.closest && e.target.closest('[data-lead]'); if (l) { crm.drag = l.dataset.lead; e.dataTransfer.setData('text/plain', crm.drag); } });
document.addEventListener('dragover', (e) => { const col = e.target.closest && e.target.closest('[data-col]'); if (col && crm.drag) { e.preventDefault(); col.classList.add('over'); } });
document.addEventListener('dragleave', (e) => { const col = e.target.closest && e.target.closest('[data-col]'); if (col && !col.contains(e.relatedTarget)) col.classList.remove('over'); });
document.addEventListener('drop', (e) => {
  const col = e.target.closest && e.target.closest('[data-col]');
  if (!col || !crm.drag) return;
  e.preventDefault();
  const id = crm.drag;
  crm.drag = null;
  if (byId(id).stage !== col.dataset.col) moveLead(id, col.dataset.col); else col.classList.remove('over');
});
document.addEventListener('dragend', () => { crm.drag = null; });

/* Clicar, segurar e puxar o quadro para o lado (PC). Arrastar um cartão perto da borda também rola. */
let pan = null;
document.addEventListener('mousedown', (e) => {
  const board = e.target.closest && e.target.closest('.board');
  if (!board || e.button !== 0 || e.target.closest('[data-lead],button,input,select,textarea,a')) return;
  pan = { board, x: e.clientX, left: board.scrollLeft };
  board.classList.add('panning');
  e.preventDefault();
});
document.addEventListener('mousemove', (e) => { if (pan) pan.board.scrollLeft = pan.left - (e.clientX - pan.x); });
document.addEventListener('mouseup', () => { if (pan) { pan.board.classList.remove('panning'); pan = null; } });
document.addEventListener('dragover', (e) => {
  const board = crm.drag && $('.board');
  if (!board) return;
  const r = board.getBoundingClientRect();
  if (e.clientX > r.right - 90) board.scrollLeft += 18;
  else if (e.clientX < r.left + 90) board.scrollLeft -= 18;
});
