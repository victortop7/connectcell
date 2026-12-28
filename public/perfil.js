/* Perfil do cliente: dados, produtos de interesse e compras. Cadastro de cliente novo. */
const PAY = { pix: 'Pix', cartao_vista: 'Cartão à vista', cartao_parcelado: 'Cartão parcelado' };
const perf = { phone: '', data: null, tab: 'compras', error: '' };
const fmtDay = (t) => new Date(t).toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza' });
const prodLabel = (p) => `${p.name}${p.spec ? ' ' + p.spec : ''}`;

async function viewPerfil() {
  const phone = (location.hash.match(/^#\/cliente\/(\d+)/) || [])[1];
  if (!phone) { location.hash = '#/clientes'; return; }
  const same = perf.phone === phone;
  perf.phone = phone;
  if (!same) { perf.data = null; perf.tab = 'compras'; }
  $('#view').innerHTML = `<div class="top"><h1>Cliente</h1><p class="sub">Carregando...</p></div>`;
  try {
    const [d] = await Promise.all([api('/clients/' + phone), ui.products.length ? null : loadProducts()]);
    if (perf.phone !== phone) return;
    perf.data = d;
    paintPerfil();
  } catch (e) {
    $('#view').innerHTML = `<div class="top"><h1>Cliente</h1><p class="sub">${esc(e.message)}</p></div><div class="actions"><a class="btn" href="#/clientes" style="text-decoration:none">Voltar</a></div>`;
  }
}

function paintPerfil() {
  const { contact: c, interests, sales } = perf.data;
  const total = sales.reduce((s, x) => s + x.total, 0);
  const tabBtn = (k, l, n) => `<button class="chip ${perf.tab === k ? 'on' : ''}" data-ptab="${k}">${l}${n === undefined ? '' : `<span class="c">${n}</span>`}</button>`;
  const name = c.name || fmtPhone(c.phone);
  let body = '';
  if (perf.tab === 'compras') body = comprasHtml(sales);
  else if (perf.tab === 'interesses') body = interessesHtml(interests);
  else body = dadosHtml(c);
  $('#view').innerHTML = `
    <div class="top"><a class="head-btn back-link" href="#/clientes">Clientes</a></div>
    <div class="profile-head">
      <div class="avatar">${esc(initials(name))}</div>
      <div class="who"><h1 style="margin:0">${esc(name)}</h1><p class="sub mono">${esc(fmtPhone(c.phone))}</p></div>
    </div>
    <div class="pbtns">
      <button class="btn primary" data-open="${c.phone}">Abrir conversa</button>
      <span class="tag stage s-${c.stage}">${stageLabel(c.stage)}</span>${ORIGINS[c.origin || ''] ? `<span class="tag">${esc(ORIGINS[c.origin || ''][0])}</span>` : ''}
    </div>
    <div class="kpis">
      <div class="card kpi"><small>Total comprado</small><b class="mono">${money(total)}</b></div>
      <div class="card kpi"><small>Compras</small><b class="mono">${sales.length}</b></div>
      <div class="card kpi"><small>Última compra</small><b class="mono">${sales.length ? fmtDay(sales[0].created_at) : '-'}</b></div>
      <div class="card kpi"><small>Cliente desde</small><b class="mono">${fmtDay(c.created_at)}</b></div>
    </div>
    <div class="chips">${tabBtn('compras', 'Compras', sales.length)}${tabBtn('interesses', 'Interesses', interests.length)}${tabBtn('dados', 'Dados')}</div>
    <datalist id="dl-prod">${ui.products.map((p) => `<option value="${esc(prodLabel(p))}"></option>`).join('')}</datalist>
    ${body}`;
}

/* ---------- Compras ---------- */
function comprasHtml(sales) {
  const row = (s) => {
    const how = s.method === 'cartao_parcelado' ? `${s.installments}x de ${money(s.total / s.installments)} (taxa ${String(s.fee_pct).replace('.', ',')}% do cliente)` : PAY[s.method];
    return `<div class="setting"><div class="t"><b>${esc(s.item)}</b><small>${fmtDay(s.created_at)} · ${how}${s.notes ? ' · ' + esc(s.notes) : ''}</small></div><span class="mono">${money(s.total)}</span><button class="btn" data-sale-del="${s.id}">Excluir</button></div>`;
  };
  return `<div class="pbtns"><a class="btn primary" href="#/venda-nova/${perf.phone}" style="text-decoration:none">Registrar venda</a></div>
    <div class="group card">${sales.length ? sales.map(row).join('') : '<div class="empty">Nenhuma compra registrada.</div>'}</div>`;
}

/* ---------- Página: nova venda ---------- */
const hojeISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date());
const clientLabel = (c) => `${c.rawName || 'Sem nome'} · ${fmtPhone(c.raw)}`;
const clientByLabel = (label) => state.contacts.find((c) => clientLabel(c).toLowerCase() === String(label).trim().toLowerCase());

async function viewVendaNova() {
  const phone = (location.hash.match(/^#\/venda-nova\/(\d+)/) || [])[1] || '';
  $('#view').innerHTML = '<div class="top"><h1>Nova venda</h1><p class="sub">Carregando...</p></div>';
  try { if (!ui.products.length) await loadProducts(); } catch (e) { flash('Erro', e.message); }
  const c = phone ? state.contacts.find((x) => x.raw === phone) : null;
  $('#view').innerHTML = `
    <div class="top"><a class="head-btn back-link" href="#/vendas">Vendas</a><h1 style="margin-top:10px">Nova venda</h1><p class="sub">Registre o aparelho, o valor e a forma de pagamento</p></div>
    <datalist id="dl-prod">${ui.products.map((p) => `<option value="${esc(prodLabel(p))}"></option>`).join('')}</datalist>
    <datalist id="dl-cli">${state.contacts.map((x) => `<option value="${esc(clientLabel(x))}"></option>`).join('')}</datalist>
    <div class="card pform">
      <label class="lbl">Cliente</label><input class="inp" id="s-client" list="dl-cli" placeholder="Digite o nome ou telefone e escolha" value="${c ? esc(clientLabel(c)) : ''}" autocomplete="off">
      <p class="meta-line">Cliente novo? <a href="#/cadastro" style="color:var(--accent)">Cadastrar cliente</a></p>
      <label class="lbl">Aparelho</label><input class="inp" id="s-item" list="dl-prod" placeholder="Digite ou escolha da lista" autocomplete="off">
      <label class="lbl">Valor à vista (R$)</label><input class="inp mono" id="s-price" inputmode="decimal" placeholder="0,00">
      <label class="lbl">Forma de pagamento</label>
      <select class="inp" id="s-method">${Object.entries(PAY).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
      <div id="s-instwrap" hidden><label class="lbl">Parcelas</label><select class="inp" id="s-inst">${Array.from({ length: 17 }, (_, i) => i + 2).map((n) => `<option value="${n}">${n}x</option>`).join('')}</select></div>
      <div class="meta-line" id="s-preview"></div>
      <label class="lbl">Data da venda</label><input class="inp mono" id="s-date" type="date" value="${hojeISO()}" max="${hojeISO()}">
      <label class="lbl">Observação</label><input class="inp" id="s-notes" placeholder="Opcional">
      <div class="actions"><a class="btn" href="#/vendas" style="text-decoration:none">Cancelar</a><button class="btn primary" data-sale-save>Salvar venda</button></div>
    </div>`;
  if (c) clientPicked();
  salePreview();
}

// ao escolher o cliente, o primeiro aparelho da lista de interesse dele já vem no campo
async function clientPicked() {
  const c = clientByLabel($('#s-client').value);
  if (!c || $('#s-item').value) return;
  try {
    const d = await api('/clients/' + c.raw);
    if (d.interests[0] && !$('#s-item').value) { $('#s-item').value = d.interests[0].label; salePrefill(); }
  } catch { /* segue sem sugestão */ }
}

function productByLabel(label) { return ui.products.find((p) => prodLabel(p).toLowerCase() === String(label).trim().toLowerCase()); }

function salePrefill() {
  const p = productByLabel($('#s-item').value);
  if (p && p.price > 0 && !$('#s-price').value) $('#s-price').value = p.price.toFixed(2).replace('.', ',');
  salePreview();
}

function salePreview() {
  const method = $('#s-method').value;
  $('#s-instwrap').hidden = method !== 'cartao_parcelado';
  const price = numOrNull($('#s-price').value);
  const box = $('#s-preview');
  if (!price || isNaN(price)) { box.textContent = 'Taxa de parcelamento sempre por conta do cliente.'; return; }
  if (method !== 'cartao_parcelado') { box.textContent = `Cliente paga ${money(price)} (${PAY[method]}, sem taxa).`; return; }
  const n = Number($('#s-inst').value);
  const fee = (state.settings.fees || {})[n];
  if (!fee) { box.textContent = `Falta a taxa de ${n}x. Defina em Preços > Parcelas.`; return; }
  const total = Math.round(price * (1 + fee / 100) * 100) / 100;
  box.textContent = `Cliente paga ${n}x de ${money(total / n)} (total ${money(total)}, taxa de ${String(fee).replace('.', ',')}%).`;
}

async function saleSave() {
  const c = clientByLabel($('#s-client').value);
  if (!c) return flash('Falta o cliente', 'Escolha o cliente na lista. Se for novo, cadastre antes.');
  const price = numOrNull($('#s-price').value);
  if (!price || isNaN(price) || price <= 0) return flash('Valor inválido', 'Digite o valor à vista, ex: 2599,90');
  const item = $('#s-item').value.trim();
  if (!item) return flash('Falta o aparelho', 'Escolha ou escreva o aparelho vendido.');
  const method = $('#s-method').value;
  try {
    await api(`/clients/${c.raw}/sales`, { method: 'POST', body: { item, product_id: (productByLabel(item) || {}).id, price, method, installments: method === 'cartao_parcelado' ? Number($('#s-inst').value) : 1, date: $('#s-date').value || hojeISO(), notes: $('#s-notes').value } });
    await loadList(); location.hash = '#/vendas';
  } catch (e) { flash('Não salvou', e.message); }
}

/* ---------- Página: lista de vendas ---------- */
const vend = { period: 'mes', list: null };
async function viewVendas() {
  $('#view').innerHTML = '<div class="top"><h1>Vendas</h1><p class="sub">Carregando...</p></div>';
  try { vend.list = (await api('/sales')).sales; paintVendas(); } catch (e) { flash('Erro', e.message); }
}
function paintVendas() {
  const now = new Date();
  const ym = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit' }).format(new Date(t));
  const cur = ym(now), prev = ym(new Date(now.getFullYear(), now.getMonth() - 1, 15));
  const list = vend.list.filter((x) => vend.period === 'tudo' || (vend.period === 'mes' ? ym(x.created_at) === cur : ym(x.created_at) === prev));
  const total = list.reduce((s, x) => s + x.total, 0);
  const chip = (k, l) => `<button class="chip ${vend.period === k ? 'on' : ''}" data-vperiod="${k}">${l}</button>`;
  $('#view').innerHTML = `
    <div class="top"><h1>Vendas</h1><p class="sub">Aparelhos vendidos</p></div>
    <div class="pbtns"><a class="btn primary" href="#/venda-nova" style="text-decoration:none">Nova venda</a><a class="btn" href="#/cadastro" style="text-decoration:none">Cadastrar cliente</a></div>
    <div class="chips">${chip('mes', 'Este mês')}${chip('passado', 'Mês passado')}${chip('tudo', 'Tudo')}</div>
    <div class="kpis"><div class="card kpi"><small>Total vendido</small><b class="mono">${money(total)}</b></div><div class="card kpi"><small>Vendas</small><b class="mono">${list.length}</b></div></div>
    <div class="group card">${list.length ? list.map((s) => `<button class="setting" data-profile="${s.phone}" style="width:100%;text-align:left"><div class="t"><b>${esc(s.item)}</b><small>${esc(s.name || fmtPhone(s.phone))} · ${fmtDay(s.created_at)} · ${s.method === 'cartao_parcelado' ? s.installments + 'x no cartão' : PAY[s.method]}</small></div><span class="mono">${money(s.total)}</span></button>`).join('') : '<div class="empty">Nenhuma venda neste período.</div>'}</div>`;
}

/* ---------- Interesses ---------- */
function interessesHtml(list) {
  return `<div class="group card"><div class="setting" style="gap:8px"><input class="inp" id="i-label" list="dl-prod" placeholder="Adicionar aparelho de interesse" autocomplete="off" style="flex:1"><button class="btn primary" data-int-add>Adicionar</button></div></div>
    <div class="group card" style="margin-top:8px">${list.length ? list.map((i) => `<div class="setting"><div class="t"><b>${esc(i.label)}</b><small>${fmtDay(i.created_at)}</small></div><button class="btn" data-int-del="${i.id}">Remover</button></div>`).join('') : '<div class="empty">Nenhum aparelho na lista de interesse.</div>'}</div>`;
}

async function interestAdd() {
  const label = $('#i-label').value.trim();
  if (!label) return flash('Falta o aparelho', 'Escolha da lista ou escreva o modelo.');
  try {
    await api(`/clients/${perf.phone}/interests`, { method: 'POST', body: { label, product_id: (productByLabel(label) || {}).id } });
    perf.data = await api('/clients/' + perf.phone); paintPerfil();
  } catch (e) { flash('Não adicionou', e.message); }
}

/* ---------- Dados ---------- */
function dadosHtml(c) {
  return `<div class="card pform">
    <label class="lbl">Etapa do funil</label><select class="inp" id="d-stage">${stagesList().map((s) => opt(s.key, stageName(s), c.stage)).join('')}</select>
    <div class="two"><div><label class="lbl">Nome</label><input class="inp" id="d-name" value="${esc(c.name)}"></div><div><label class="lbl">CPF</label><input class="inp mono" id="d-cpf" inputmode="numeric" value="${esc(c.cpf)}" placeholder="000.000.000-00"></div></div>
    <div class="two"><div><label class="lbl">Instagram</label><input class="inp" id="d-insta" value="${esc(c.instagram)}" placeholder="@usuario"></div><div><label class="lbl">Origem</label><select class="inp" id="d-origin">${Object.entries(ORIGINS).map(([k, v]) => opt(k, v[0], c.origin)).join('')}</select></div></div>
    <label class="lbl">Endereço de entrega</label><input class="inp" id="d-addr" value="${esc(c.address)}" placeholder="Rua, número, bairro">
    <label class="lbl">Etiquetas</label><input class="inp" id="d-tags" value="${esc(c.tags)}" placeholder="separe por vírgula">
    <label class="lbl">Anotações</label><textarea class="inp" id="d-notes" rows="3">${esc(c.notes)}</textarea>
    <div class="actions"><button class="btn primary" data-dados-save>Salvar dados</button></div></div>`;
}

async function dadosSave() {
  const c = perf.data.contact;
  try {
    const stage = $('#d-stage').value;
    if (stage !== c.stage) await api(`/conversations/${c.phone}/stage`, { method: 'POST', body: { stage } });
    await api('/conversations/' + c.phone, { method: 'PATCH', body: { name: $('#d-name').value, cpf: $('#d-cpf').value, instagram: $('#d-insta').value, origin: $('#d-origin').value, address: $('#d-addr').value, tags: $('#d-tags').value, notes: $('#d-notes').value } });
    await loadList(); perf.data = await api('/clients/' + perf.phone); paintPerfil(); flash('Salvo', 'Dados do cliente atualizados');
    $('#toast').style.borderLeftColor = '';
  } catch (e) { flash('Não salvou', e.message); }
}

/* ---------- Página: cadastrar cliente ---------- */
function viewCadastro() {
  $('#view').innerHTML = `
    <div class="top"><a class="head-btn back-link" href="#/clientes">Clientes</a><h1 style="margin-top:10px">Cadastrar cliente</h1><p class="sub">Dados para o perfil do cliente</p></div>
    <div class="card pform">
      <div class="two"><div><label class="lbl">Nome</label><input class="inp" id="n-name" placeholder="Nome completo"></div><div><label class="lbl">WhatsApp</label><input class="inp mono" id="n-phone" inputmode="tel" placeholder="85 99999-8888"></div></div>
      <div class="two"><div><label class="lbl">CPF</label><input class="inp mono" id="n-cpf" inputmode="numeric" placeholder="000.000.000-00"></div><div><label class="lbl">Instagram</label><input class="inp" id="n-insta" placeholder="@usuario"></div></div>
      <label class="lbl">Origem</label><select class="inp" id="n-origin">${Object.entries(ORIGINS).map(([k, v]) => opt(k, v[0], '')).join('')}</select>
      <label class="lbl">Endereço de entrega</label><input class="inp" id="n-addr" placeholder="Rua, número, bairro">
      <label class="lbl">Anotações</label><textarea class="inp" id="n-notes" rows="3"></textarea>
      <div class="actions"><a class="btn" href="#/clientes" style="text-decoration:none">Cancelar</a><button class="btn primary" data-client-save>Cadastrar</button></div>
    </div>`;
}

async function newClientSave() {
  try {
    const r = await api('/clients', { method: 'POST', body: { name: $('#n-name').value, phone: $('#n-phone').value, cpf: $('#n-cpf').value, instagram: $('#n-insta').value, origin: $('#n-origin').value, address: $('#n-addr').value, notes: $('#n-notes').value } });
    await loadList(); location.hash = '#/cliente/' + r.phone;
  } catch (e) { flash('Não cadastrou', e.message); }
}

async function saleDelete(id) {
  if (!confirm('Excluir esta venda? O total do cliente será recalculado.')) return;
  try { await api('/sales/' + id, { method: 'DELETE' }); await loadList(); viewPerfil(); } catch (e) { flash('Erro', e.message); }
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-profile],[data-ptab],[data-vperiod],[data-sale-save],[data-sale-del],[data-int-add],[data-int-del],[data-dados-save],[data-client-save]');
  if (!t) return;
  const d = t.dataset;
  if (d.profile) { closeSheet(); location.hash = '#/cliente/' + d.profile; }
  else if (d.ptab) { perf.tab = d.ptab; paintPerfil(); }
  else if (d.vperiod) { vend.period = d.vperiod; paintVendas(); }
  else if ('saleSave' in d) saleSave();
  else if (d.saleDel) saleDelete(d.saleDel);
  else if ('intAdd' in d) interestAdd();
  else if (d.intDel) api('/interests/' + d.intDel, { method: 'DELETE' }).then(() => api('/clients/' + perf.phone)).then((r) => { perf.data = r; paintPerfil(); }).catch((err) => flash('Erro', err.message));
  else if ('dadosSave' in d) dadosSave();
  else if ('clientSave' in d) newClientSave();
});
document.addEventListener('input', (e) => {
  if (e.target.id === 's-item') salePrefill();
  else if (e.target.id === 's-client') clientPicked();
  else if (e.target.id === 's-price') salePreview();
});
document.addEventListener('change', (e) => { if (e.target.id === 's-client') clientPicked(); if (e.target.id === 's-method' || e.target.id === 's-inst') salePreview(); });
