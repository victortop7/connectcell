/* Relatório: funil do período com taxas de passagem, comparação com o período anterior, origem, aparelhos,
   séries por semana ou dia, atendimento, e os ciclos Flow up e Reativação. Clique em qualquer número para ver as pessoas. */
const rel = { per: '30', cf: '', ct: '', group: 'auto', origin: 'todas', funnel: 'vendas', cur: null, prev: null, lists: {}, busy: false };
const RPERIODS = [['hoje', 'Hoje'], ['7', '7 dias'], ['30', '30 dias'], ['mes', 'Este mês'], ['passado', 'Mês passado'], ['custom', 'Datas']];
const RFUNNELS = [['vendas', 'Vendas'], ['followup', 'Flow up'], ['reativacao', 'Reativação']];

function relRange() {
  if (rel.per === 'custom' && rel.cf && rel.ct && rel.cf <= rel.ct) return [Date.parse(rel.cf + 'T00:00:00-03:00'), Date.parse(rel.ct + 'T23:59:59-03:00')];
  return periodRange(rel.per === 'custom' ? '30' : rel.per);
}
const relPrevRange = ([f, t]) => { const span = t - f + 1; return [f - span, f - 1]; };
const rpct = (n, d) => (d ? Math.round((n / d) * 1000) / 10 : 0);
const rfmt = (v) => (Math.round(v * 10) / 10).toLocaleString('pt-BR') + '%';
const rdur = (ms) => (ms == null ? '-' : ms < 90000 ? Math.round(ms / 1000) + ' s' : ms < 5400000 ? Math.round(ms / 60000) + ' min' : ms < 172800000 ? (Math.round(ms / 360000) / 10).toLocaleString('pt-BR') + ' h' : Math.round(ms / 864e5) + ' dias');

function viewRelatorio() {
  const keep = $('#view').scrollTop;
  if (!rel.cur) $('#view').innerHTML = `${atTabs('relatorio')}<div class="top"><h1>Relatório</h1><p class="sub">Carregando...</p></div>`;
  const r = relRange(), p = relPrevRange(r);
  const key = [r[0], r[1]].join('-');
  rel.busy = true;
  Promise.all([api(`/relatorio?from=${r[0]}&to=${r[1]}`), api(`/relatorio?from=${p[0]}&to=${p[1]}`)])
    .then(([cur, prev]) => { rel.cur = cur; rel.prev = prev; rel.key = key; rel.busy = false; if (location.hash.startsWith('#/relatorio')) { paintRelatorio(); $('#view').scrollTop = keep; } })
    .catch((e) => { rel.busy = false; flash('Erro', e.message); });
}

/* ---------- Cálculos ---------- */
function relBrand(l) {
  const t = ((l.brand || '') + ' ' + (l.item || '')).toLowerCase().trim();
  if (/iphone|apple|ipad/.test(t)) return 'Apple';
  if (/samsung|galaxy/.test(t)) return 'Samsung';
  if (/poco/.test(t)) return 'Poco';
  if (/redmi|xiaomi|\bmi\b/.test(t)) return 'Xiaomi';
  if (/realme/.test(t)) return 'Realme';
  if (/infinix/.test(t)) return 'Infinix';
  if (/moto/.test(t)) return 'Motorola';
  if (/black ?shark/.test(t)) return 'Black Shark';
  return l.brand || (t ? 'Outras' : 'Sem aparelho');
}

function relCalc(d) {
  const flow = d.stages.filter((s) => s.funnel === 'vendas' && s.key !== 'perdido').sort((a, b) => a.pos - b.pos);
  const ix = (k) => flow.findIndex((s) => s.key === k);
  const iOrc = ix('orcamento'), iFech = ix('fechado'), iAt = ix('atendimento');
  const okOrigin = (o) => rel.origin === 'todas' || (o || '') === rel.origin;
  const leads = d.leads.filter((l) => okOrigin(l.origin)).map((l) => {
    // passou por uma etapa se o histórico mostra ou se está nela agora; estar adiante conta como ter passado pelas anteriores
    let m = Math.max(0, ...l.passed.map(ix));
    if (l.stage === 'perdido') m = Math.max(m, l.quote_at ? iOrc : iAt);
    else if (ix(l.stage) >= 0) m = Math.max(m, ix(l.stage));
    else m = Math.max(m, ix(l.prev_stage) >= 0 ? ix(l.prev_stage) : iAt);
    const sold = l.bought > 0;
    if (sold) m = Math.max(m, iFech);
    return { ...l, reach: m, sold, quoted: m >= iOrc, lost: l.stage === 'perdido', brand2: relBrand(l) };
  });
  const sales = d.sales.filter((s) => okOrigin(s.origin));
  const reached = flow.map((_, i) => leads.filter((l) => l.reach >= i).length);
  const faturamento = sales.reduce((s, x) => s + x.total, 0);
  const ans = leads.filter((l) => l.firstReplyMs != null);
  const msg = (s) => (d.msgs.find((m) => m.sender === s) || { n: 0 }).n;
  return {
    d, flow, leads, sales, reached, ix, iOrc, iFech,
    total: leads.length, quoted: leads.filter((l) => l.quoted).length, bought: leads.filter((l) => l.sold).length, lost: leads.filter((l) => l.lost).length,
    faturamento, nSales: sales.length, ticket: sales.length ? faturamento / sales.length : 0,
    avgReply: ans.length ? ans.reduce((s, l) => s + l.firstReplyMs, 0) / ans.length : null,
    noReply: leads.filter((l) => !l.answered).length,
    msgC: msg('c'), msgBot: msg('bot'), msgMe: msg('me'),
  };
}

function relCycles(d, funnel) {
  const stages = d.stages.filter((s) => s.funnel === funnel).sort((a, b) => a.pos - b.pos);
  const finals = stages.filter((s) => s.wait_hours == null).map((s) => s.key);
  const rows = d.cycles.filter((c) => c.funnel === funnel && (rel.origin === 'todas' || (c.origin || '') === rel.origin)).map((c) => {
    const inFunnel = stages.some((s) => s.key === c.stage);
    return { ...c, sold: c.bought > 0, waiting: inFunnel && !finals.includes(c.stage) && !c.replied && !(c.bought > 0), noReply: !c.replied && (finals.includes(c.stage) || !inFunnel) && !(c.bought > 0) };
  });
  return { stages, rows, n: rows.length, replied: rows.filter((r) => r.replied).length, sold: rows.filter((r) => r.sold).length, value: rows.reduce((s, r) => s + r.bought, 0), waiting: rows.filter((r) => r.waiting).length, noReply: rows.filter((r) => r.noReply).length };
}

/* ---------- Peças de tela ---------- */
let relPrevEmpty = false; // sem leads no período anterior: não mostra comparação
function relDelta(cur, prev, kind) { // kind 'pp' = pontos percentuais; senão variação %
  if (relPrevEmpty) return '';
  if (kind === 'pp') { const dd = Math.round((cur - prev) * 10) / 10; if (!dd) return ''; return `<span class="rd ${dd > 0 ? 'up' : 'down'}">${dd > 0 ? '+' : ''}${dd.toLocaleString('pt-BR')} pts</span>`; }
  if (!prev) return cur ? '<span class="rd up">novo</span>' : '';
  const p = Math.round(((cur - prev) / prev) * 100);
  return p ? `<span class="rd ${p > 0 ? 'up' : 'down'}">${p > 0 ? '+' : ''}${p}%</span>` : '';
}
function relKpi(label, value, sub, delta, list) {
  const tag = list ? `<button class="kpi card rkpi click" data-rlist="${list}">` : '<div class="kpi card rkpi">';
  return `${tag}<small>${label}</small><b class="mono">${value}</b><span>${sub || ''} ${delta || ''}</span>${list ? '</button>' : '</div>'}`;
}
function relBuckets(cur, group) {
  const [from, to] = [cur.d.from, cur.d.to];
  const days = [];
  for (let t = from; t <= to + 864e5 - 1 && days.length < 400; t += 864e5) { const k = spDate(t); if (days[days.length - 1] !== k) days.push(k); }
  const monday = (s) => { const dt = new Date(s + 'T12:00:00Z'); const w = (dt.getUTCDay() + 6) % 7; return new Date(dt.getTime() - w * 864e5).toISOString().slice(0, 10); };
  const key = group === 'semana' ? monday : (s) => s;
  const map = new Map();
  for (const day of days) { const k = key(day); if (!map.has(k)) map.set(k, { k, from: day, to: day, leads: [], sales: [] }); map.get(k).to = day; }
  for (const l of cur.leads) { const b = map.get(key(spDate(l.created_at))); if (b) b.leads.push(l); }
  for (const s of cur.sales) { const b = map.get(key(spDate(s.created_at))); if (b) b.sales.push(s); }
  return [...map.values()];
}
function relCols(title, sub, items, fmt) { // colunas simples
  const mx = Math.max(1, ...items.map((i) => i.v));
  const few = items.length <= 12;
  return `<div class="card rcols"><h3>${title}</h3><p>${sub}</p><div class="rc-bars">${items.map((i) => `<div title="${esc(i.tip || '')}"><b class="mono">${i.v ? fmt(i.v) : ''}</b><i style="height:${(i.v / mx) * 90}px"></i>${few || i.show ? `<small class="mono">${esc(i.label)}</small>` : '<small></small>'}</div>`).join('')}</div></div>`;
}

/* ---------- Tela ---------- */
function relHead() {
  const r = relRange();
  const custom = rel.per === 'custom' ? `<div class="filters rdates"><input class="inp" type="date" id="r-from" value="${rel.cf || spDate(r[0])}"><span>até</span><input class="inp" type="date" id="r-to" value="${rel.ct || spDate(r[1])}"><button class="btn" data-rdates>Aplicar</button></div>` : '';
  const grp = rel.funnel === 'vendas' ? `<select class="inp" id="r-group"><option value="auto" ${rel.group === 'auto' ? 'selected' : ''}>Agrupar: automático</option><option value="dia" ${rel.group === 'dia' ? 'selected' : ''}>Agrupar: por dia</option><option value="semana" ${rel.group === 'semana' ? 'selected' : ''}>Agrupar: por semana</option></select>` : '';
  return `${atTabs('relatorio')}
    <div class="top"><h1>Relatório</h1><p class="sub">${brDate(spDate(r[0]))} a ${brDate(spDate(r[1]))}, comparado com o período anterior de mesma duração</p></div>
    <nav class="subtabs rfun">${RFUNNELS.map(([k, l]) => `<a href="#/relatorio" data-rfun="${k}" class="${rel.funnel === k ? 'on' : ''}">${l}</a>`).join('')}</nav>
    <div class="chips">${RPERIODS.map(([k, l]) => `<button class="chip ${rel.per === k ? 'on' : ''}" data-rper="${k}">${l}</button>`).join('')}</div>
    ${custom}
    <div class="filters"><select class="inp" id="r-origin">${opt('todas', 'Todas as origens', rel.origin)}${Object.entries(ORIGINS).map(([k, v]) => opt(k, v[0], rel.origin)).join('')}</select>${grp}<button class="btn" data-rcsv>Baixar planilha</button></div>`;
}

function paintRelatorio() {
  if (!rel.cur) return;
  $('#view').innerHTML = relHead() + (rel.funnel === 'vendas' ? relVendas() : relCiclo());
}

function relVendas() {
  const A = relCalc(rel.cur), B = relCalc(rel.prev);
  relPrevEmpty = B.total === 0;
  rel.lists = {};
  const L = (key, title, arr) => { rel.lists[key] = { title, rows: arr }; return key; };
  const flow = A.flow;
  const n = A.total;
  const group = rel.group === 'auto' ? ((rel.cur.to - rel.cur.from) / 864e5 > 14 ? 'semana' : 'dia') : rel.group;

  // 1) números do período
  const kpis = `<div class="rep rep3">
    ${relKpi('Leads', n, `${A.leads.filter((l) => l.mode === 'auto').length} com a IA`, relDelta(n, B.total), L('leads', 'Leads do período', A.leads))}
    ${relKpi('Orçamentos', A.quoted, rfmt(rpct(A.quoted, n)) + ' dos leads', relDelta(rpct(A.quoted, n), rpct(B.quoted, B.total), 'pp'), L('quoted', 'Chegaram em orçamento', A.leads.filter((l) => l.quoted)))}
    ${relKpi('Compraram', A.bought, rfmt(rpct(A.bought, n)) + ' de conversão', relDelta(rpct(A.bought, n), rpct(B.bought, B.total), 'pp'), L('bought', 'Leads que compraram', A.leads.filter((l) => l.sold)))}
    ${relKpi('Faturamento', money(A.faturamento), `${A.nSales} venda${A.nSales === 1 ? '' : 's'} no período`, relDelta(A.faturamento, B.faturamento))}
    ${relKpi('Ticket médio', money(A.ticket), 'por venda', relDelta(A.ticket, B.ticket))}
    ${relKpi('Perdidos', A.lost, rfmt(rpct(A.lost, n)) + ' dos leads', relDelta(A.lost, B.lost), L('lost', 'Leads perdidos', A.leads.filter((l) => l.lost)))}
  </div>`;

  // 2) funil e vazamento
  const rows = flow.map((s, i) => ({ s, v: A.reached[i], pv: B.reached[i], pass: i ? rpct(A.reached[i], A.reached[i - 1]) : 100, passB: i ? rpct(B.reached[i], B.reached[i - 1]) : 100 }));
  const funil = `<div class="card rfunnel">${rows.map((r, i) => `<button class="frow click" data-rlist="${L('st' + i, r.s.name + ' (chegaram ou passaram)', A.leads.filter((l) => l.reach >= i))}" ${r.v ? '' : 'disabled'}><span>${esc(r.s.name)}</span><div class="fbar"><i style="width:${n ? (r.v / n) * 100 : 0}%;background:${r.s.color}"></i></div><b class="mono">${r.v}</b><small class="mono">${rfmt(rpct(r.v, n))}</small></button>`).join('')}</div>`;
  const vaza = `<div class="card rtable"><table><thead><tr><th>Passagem</th><th>Taxa</th><th>Ficaram pelo caminho</th><th>${relPrevEmpty ? '' : 'Período anterior'}</th></tr></thead><tbody>${rows.slice(1).map((r, i) => {
    const lost = A.reached[i] - A.reached[i + 1];
    const stuck = A.leads.filter((l) => l.reach === i);
    return `<tr><td>${esc(flow[i].name)} <span class="arrow">para</span> ${esc(r.s.name)}</td><td class="mono"><b>${rfmt(r.pass)}</b> ${relDelta(r.pass, r.passB, 'pp')}</td><td class="mono">${lost > 0 ? `<button class="link" data-rlist="${L('stuck' + i, 'Pararam em ' + flow[i].name, stuck)}">${lost} lead${lost === 1 ? '' : 's'}</button>` : '0'}</td><td class="mono dim">${relPrevEmpty ? '-' : rfmt(r.passB)}</td></tr>`;
  }).join('')}</tbody></table></div>`;
  let worst = null;
  for (let i = 1; i < flow.length; i++) { const lost = A.reached[i - 1] - A.reached[i]; if (lost > 0 && (!worst || lost > worst.lost)) worst = { lost, from: flow[i - 1].name, to: flow[i].name }; }
  const leak = worst ? `<p class="rnote">Onde o funil mais vaza: de <b>${esc(worst.from)}</b> para <b>${esc(worst.to)}</b>, ${worst.lost} lead${worst.lost === 1 ? '' : 's'} pararam aí. Perdidos marcados: <b class="mono">${A.lost}</b>.</p>` : '';

  // 3) origem
  const originRows = Object.keys(ORIGINS).map((k) => { const ls = A.leads.filter((l) => (l.origin || '') === k); const ps = B.leads.filter((l) => (l.origin || '') === k); return { k, ls, ps }; }).filter((o) => o.ls.length || o.ps.length);
  const byOrigin = `<div class="card rtable"><table><thead><tr><th>Origem</th><th>Leads</th><th>Orçamentos</th><th>Compraram</th><th>Conversão</th><th>Valor vendido</th></tr></thead><tbody>${originRows.map(({ k, ls, ps }) => {
    const q = ls.filter((l) => l.quoted), b = ls.filter((l) => l.sold);
    const v = b.reduce((s, l) => s + l.bought, 0);
    return `<tr><td><i class="dot" style="background:${ORIGINS[k][1]}"></i>${esc(ORIGINS[k][0])}</td><td class="mono">${ls.length ? `<button class="link" data-rlist="${L('o' + k, 'Origem: ' + ORIGINS[k][0], ls)}">${ls.length}</button>` : 0}</td><td class="mono">${q.length ? `<button class="link" data-rlist="${L('oq' + k, ORIGINS[k][0] + ': orçamentos', q)}">${q.length}</button>` : 0}</td><td class="mono">${b.length ? `<button class="link" data-rlist="${L('ob' + k, ORIGINS[k][0] + ': compraram', b)}">${b.length}</button>` : 0}</td><td class="mono"><b>${rfmt(rpct(b.length, ls.length))}</b> ${relDelta(rpct(b.length, ls.length), rpct(ps.filter((l) => l.sold).length, ps.length), 'pp')}</td><td class="mono">${money(v)}</td></tr>`;
  }).join('') || '<tr><td colspan="6" class="empty">Sem leads no período.</td></tr>'}</tbody></table></div>`;

  // 4) aparelhos
  const brands = [...new Set(A.leads.map((l) => l.brand2))].map((b) => { const ls = A.leads.filter((l) => l.brand2 === b); return { b, ls, q: ls.filter((l) => l.quoted), s: ls.filter((l) => l.sold) }; }).sort((x, y) => y.ls.length - x.ls.length);
  const byBrand = `<div class="card rtable"><table><thead><tr><th>Marca</th><th>Leads</th><th>Orçamentos</th><th>Compraram</th><th>Conversão</th></tr></thead><tbody>${brands.map((r) => `<tr><td>${esc(r.b)}</td><td class="mono"><button class="link" data-rlist="${L('b' + r.b, 'Marca: ' + r.b, r.ls)}">${r.ls.length}</button></td><td class="mono">${r.q.length}</td><td class="mono">${r.s.length}</td><td class="mono"><b>${rfmt(rpct(r.s.length, r.ls.length))}</b></td></tr>`).join('') || '<tr><td colspan="5" class="empty">Sem leads no período.</td></tr>'}</tbody></table></div>`;
  const askMap = new Map();
  for (const l of A.leads) { if (!l.item) continue; const k = l.item.toLowerCase().replace(/\s+/g, ' ').trim(); if (!askMap.has(k)) askMap.set(k, { name: l.item, ls: [], sold: 0, value: 0 }); askMap.get(k).ls.push(l); }
  for (const s of A.sales) { const k = (s.item || '').toLowerCase().replace(/\s+/g, ' ').trim(); if (!askMap.has(k)) askMap.set(k, { name: s.item, ls: [], sold: 0, value: 0 }); const o = askMap.get(k); o.sold++; o.value += s.total; }
  const topItems = [...askMap.values()].sort((a, b) => b.ls.length + b.sold * 2 - (a.ls.length + a.sold * 2)).slice(0, 10);
  const byItem = `<div class="card rtable"><table><thead><tr><th>Aparelho</th><th>Pediram</th><th>Vendidos</th><th>Valor vendido</th></tr></thead><tbody>${topItems.map((r) => `<tr><td>${esc(r.name)}</td><td class="mono">${r.ls.length ? `<button class="link" data-rlist="${L('i' + r.name, 'Pediram: ' + r.name, r.ls)}">${r.ls.length}</button>` : 0}</td><td class="mono">${r.sold}</td><td class="mono">${money(r.value)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">Nenhum aparelho informado nos leads do período.</td></tr>'}</tbody></table></div>`;

  // 5) séries por período
  const bk = relBuckets(A, group), bkB = null;
  const label = (b) => (group === 'semana' ? brDate(b.from) + ' a ' + brDate(b.to) : brDate(b.k));
  const showEvery = Math.ceil(bk.length / 10);
  const serie1 = relCols(`Leads por ${group}`, 'Quantos leads começaram conversa em cada período', bk.map((b, i) => ({ v: b.leads.length, label: brDate(b.from), tip: `${label(b)}: ${b.leads.length} leads`, show: i % showEvery === 0 })), (v) => v);
  const serie2 = relCols(`Taxa de venda por ${group}`, 'Parte dos leads de cada período que comprou (os últimos ainda podem subir)', bk.map((b, i) => ({ v: rpct(b.leads.filter((l) => l.sold).length, b.leads.length), label: brDate(b.from), tip: `${label(b)}: ${b.leads.filter((l) => l.sold).length} de ${b.leads.length}`, show: i % showEvery === 0 })), (v) => rfmt(v));
  const table = `<div class="card rtable"><table><thead><tr><th>Período</th><th>Leads</th><th>Orçamentos</th><th>Compraram</th><th>Conversão</th><th>Vendas</th><th>Faturamento</th></tr></thead><tbody>${bk.slice().reverse().map((b) => `<tr><td>${label(b)}</td><td class="mono">${b.leads.length}</td><td class="mono">${b.leads.filter((l) => l.quoted).length}</td><td class="mono">${b.leads.filter((l) => l.sold).length}</td><td class="mono">${b.leads.length ? rfmt(rpct(b.leads.filter((l) => l.sold).length, b.leads.length)) : '-'}</td><td class="mono">${b.sales.length}</td><td class="mono">${money(b.sales.reduce((s, x) => s + x.total, 0))}</td></tr>`).join('')}</tbody></table></div>`;

  // 6) atendimento e horários
  const bands = [['Até 5 min', (l) => l.firstReplyMs != null && l.firstReplyMs <= 3e5], ['5 a 30 min', (l) => l.firstReplyMs > 3e5 && l.firstReplyMs <= 18e5], ['30 min a 2 h', (l) => l.firstReplyMs > 18e5 && l.firstReplyMs <= 72e5], ['Mais de 2 h', (l) => l.firstReplyMs > 72e5], ['Ainda sem resposta', (l) => !l.answered]];
  const att = `<div class="card rtable"><table><thead><tr><th>Tempo até a 1ª resposta</th><th>Leads</th><th>Parte</th><th>Compraram</th></tr></thead><tbody>${bands.map(([lb, fn], i) => { const ls = A.leads.filter(fn); return `<tr><td>${lb}</td><td class="mono">${ls.length ? `<button class="link" data-rlist="${L('a' + i, 'Resposta: ' + lb, ls)}">${ls.length}</button>` : 0}</td><td class="mono">${rfmt(rpct(ls.length, n))}</td><td class="mono">${rfmt(rpct(ls.filter((l) => l.sold).length, ls.length))}</td></tr>`; }).join('')}</tbody></table></div>
    <p class="rnote">Tempo médio da 1ª resposta: <b class="mono">${rdur(A.avgReply)}</b> ${!relPrevEmpty && A.avgReply != null && B.avgReply != null ? `<span class="rd ${A.avgReply <= B.avgReply ? 'up' : 'down'}">antes ${rdur(B.avgReply)}</span>` : ''} · Mensagens: <b class="mono">${A.msgC}</b> dos clientes, <b class="mono">${A.msgBot}</b> da IA, <b class="mono">${A.msgMe}</b> da equipe.</p>`;
  const wd = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const perWd = wd.map((_, i) => A.leads.filter((l) => new Date(spDate(l.created_at) + 'T12:00:00Z').getUTCDay() === i).length);
  const hrs = Array.from({ length: 24 }, (_, h) => (A.d.hours.find((x) => x.h === h) || { n: 0 }).n);
  const serie3 = relCols('Leads por dia da semana', 'Em que dia chega mais gente', wd.map((w, i) => ({ v: perWd[i], label: w, tip: `${w}: ${perWd[i]} leads` })), (v) => v);
  const serie4 = relCols('Mensagens dos clientes por hora', 'Quando os clientes mais chamam (horário de Fortaleza)', hrs.map((v, h) => ({ v, label: String(h), tip: `${h}h: ${v} mensagens`, show: h % 3 === 0 })), (v) => v);

  const sec = (t, s) => `<div class="section"><div class="section-title"><h2>${t}</h2></div>${s ? `<p class="rsub">${s}</p>` : ''}</div>`;
  return kpis + sec('Funil do período', 'Quantos leads chegaram a cada etapa. Clique para ver as pessoas.') + funil +
    sec('Onde o funil vaza', 'Taxa de cada passagem, comparada com o período anterior.') + vaza + leak +
    sec('Por origem do lead') + byOrigin +
    sec('Aparelhos', 'O que os clientes pedem e o que foi vendido.') + `<div class="rgrid">${byBrand}${byItem}</div>` +
    sec('Evolução') + `<div class="rgrid">${serie1}${serie2}</div>` + table +
    sec('Atendimento') + att +
    sec('Quando chegam') + `<div class="rgrid">${serie3}${serie4}</div>`;
}

function relCiclo() {
  const f = rel.funnel;
  const A = relCycles(rel.cur, f), B = relCycles(rel.prev, f);
  relPrevEmpty = B.n === 0;
  rel.lists = {};
  const nome = f === 'followup' ? 'Flow up' : 'Reativação';
  const L = (key, title, arr) => { rel.lists[key] = { title, rows: arr, cycle: true }; return key; };
  const kpis = `<div class="rep rep3">
    ${relKpi('Entraram', A.n, 'no ' + nome + ' no período', relDelta(A.n, B.n), L('all', nome + ': entraram', A.rows))}
    ${relKpi('Responderam', A.replied, rfmt(rpct(A.replied, A.n)) + ' dos que entraram', relDelta(rpct(A.replied, A.n), rpct(B.replied, B.n), 'pp'), L('rep', nome + ': responderam', A.rows.filter((r) => r.replied)))}
    ${relKpi('Compraram depois', A.sold, money(A.value), relDelta(A.sold, B.sold), L('sold', nome + ': compraram depois', A.rows.filter((r) => r.sold)))}
    ${relKpi('Ainda no funil', A.waiting, 'aguardando resposta', '', L('wait', nome + ': ainda no funil', A.rows.filter((r) => r.waiting)))}
    ${relKpi('Sem resposta', A.noReply, rfmt(rpct(A.noReply, A.n)) + ' dos que entraram', relDelta(A.noReply, B.noReply), L('none', nome + ': sem resposta', A.rows.filter((r) => r.noReply)))}
  </div>`;
  const stepRows = A.stages.map((s, i) => { const ls = A.rows.filter((r) => r.steps.includes(s.key)); return { s, ls, i }; });
  const steps = `<div class="card rfunnel">${stepRows.map((r) => `<button class="frow click" data-rlist="${L('s' + r.s.key, 'Passaram por ' + r.s.name, r.ls)}" ${r.ls.length ? '' : 'disabled'}><span>Passou por ${esc(r.s.name)}</span><div class="fbar"><i style="width:${A.n ? (r.ls.length / A.n) * 100 : 0}%;background:${r.s.color}"></i></div><b class="mono">${r.ls.length}</b><small class="mono">${rfmt(rpct(r.ls.length, A.n))}</small></button>`).join('') || '<div class="empty">Sem etapas.</div>'}</div>`;
  // em que etapa responderam (primeira resposta depois de entrar não tem hora aqui; mostra por etapa em que estão)
  const where = `<div class="card rtable"><table><thead><tr><th>Etapa atual</th><th>Leads</th><th>Responderam</th><th>Compraram</th></tr></thead><tbody>${A.stages.map((s) => { const ls = A.rows.filter((r) => r.stage === s.key); return `<tr><td>${esc(s.name)}</td><td class="mono">${ls.length}</td><td class="mono">${ls.filter((r) => r.replied).length}</td><td class="mono">${ls.filter((r) => r.sold).length}</td></tr>`; }).join('')}<tr><td>Voltaram para o funil de vendas</td><td class="mono">${A.rows.filter((r) => !A.stages.some((s) => s.key === r.stage)).length}</td><td class="mono">${A.rows.filter((r) => !A.stages.some((s) => s.key === r.stage) && r.replied).length}</td><td class="mono">${A.rows.filter((r) => !A.stages.some((s) => s.key === r.stage) && r.sold).length}</td></tr></tbody></table></div>`;
  const sec = (t, s) => `<div class="section"><div class="section-title"><h2>${t}</h2></div>${s ? `<p class="rsub">${s}</p>` : ''}</div>`;
  const aviso = !rel.cur.cycles.length && rel.cur.stages.length ? '<p class="rnote">O histórico de etapas começou em 27/12/2026. Períodos anteriores a essa data aparecem vazios.</p>' : '';
  return kpis + aviso + sec('Até onde os leads foram', 'Quem entrou no ' + nome + ' no período e por quais mensagens passou.') + steps + sec('Onde estão agora') + where;
}

/* ---------- Lista de pessoas e planilha ---------- */
function relOpenList(key) {
  const li = rel.lists[key];
  if (!li) return;
  const rows = li.rows.slice(0, 300);
  openSheet(`<h3>${esc(li.title)}</h3><div class="meta-line">${li.rows.length} pessoa${li.rows.length === 1 ? '' : 's'}${li.rows.length > 300 ? ' (mostrando 300)' : ''}. Toque para abrir a conversa.</div>
    <div class="group card" style="margin-top:10px;max-height:60vh;overflow:auto">${rows.map((l) => {
      const st = stageInfo(l.stage);
      return `<button class="setting" data-open="${l.phone}" style="width:100%;text-align:left"><div class="t"><b>${esc(l.name || fmtPhone(l.phone))}</b><small>${esc(l.item || 'Aparelho não definido')} · ${esc(st.name)}${l.origin ? ' · ' + esc((ORIGINS[l.origin] || ORIGINS[''])[0]) : ''}</small></div><span class="mono">${l.bought ? money(l.bought) : brDate(spDate(l.created_at || l.entered))}</span></button>`;
    }).join('') || '<div class="empty">Ninguém.</div>'}</div>
    <div class="actions"><button class="btn" data-sheet-close>Fechar</button></div>`);
}
function relCsv() {
  const cur = rel.funnel === 'vendas' ? relCalc(rel.cur).leads : relCycles(rel.cur, rel.funnel).rows;
  const q = (v) => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const rows = [['Nome', 'Telefone', 'Aparelho', 'Marca', 'Etapa', 'Origem', 'Chegou em', 'Primeira resposta', 'Comprou (R$)']].concat(cur.map((l) => [l.name, l.phone, l.item, l.brand2 || relBrand(l), stageInfo(l.stage).name, (ORIGINS[l.origin] || ORIGINS[''])[0], spDate(l.created_at || l.entered).split('-').reverse().join('/'), rdur(l.firstReplyMs), String(l.bought || 0).replace('.', ',')]));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(q).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  a.download = `relatorio-${rel.funnel}-${spDate()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ---------- Eventos ---------- */
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-rper],[data-rfun],[data-rlist],[data-rcsv],[data-rdates]');
  if (!t) return;
  const d = t.dataset;
  if (d.rper) { rel.per = d.rper; if (d.rper === 'custom') { const r = relRange(); rel.cf = rel.cf || spDate(r[0]); rel.ct = rel.ct || spDate(r[1]); paintRelatorio(); } else viewRelatorio(); }
  else if (d.rfun) { e.preventDefault(); rel.funnel = d.rfun; paintRelatorio(); }
  else if (d.rlist) relOpenList(d.rlist);
  else if ('rcsv' in d) relCsv();
  else if ('rdates' in d) { rel.cf = $('#r-from').value; rel.ct = $('#r-to').value; if (!rel.cf || !rel.ct || rel.cf > rel.ct) return flash('Datas inválidas', 'A data inicial precisa ser antes da final.'); viewRelatorio(); }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'r-origin') { rel.origin = e.target.value; paintRelatorio(); }
  else if (e.target.id === 'r-group') { rel.group = e.target.value; paintRelatorio(); }
});
