// Funil, tarefas, respostas rápidas e relatório
import { autoMessages, saveAutoMessages } from './funis';
type Env = { DB: D1Database };
const json = (d: unknown, s = 200) => Response.json(d, { status: s });
const body = async (req: Request): Promise<Record<string, any>> => { try { return (await req.json()) as Record<string, any>; } catch { return {}; } };
const str = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n);
const color = (v: unknown) => (/^#[0-9a-fA-F]{6}$/.test(String(v)) ? String(v) : '#94a3b8');
const FIXED = ['novo', 'atendimento', 'orcamento', 'reservado', 'fechado', 'perdido', 'fu1', 'fu24', 'fu48', 'fu72', 'fusem', 're24', 're48', 're72', 're96', 'resem'];
export const ORIGINS = ['', 'anuncio', 'indicacao', 'organico', 'outro'];

export async function stageExists(env: Env, key: unknown) {
  return !!(await env.DB.prepare('SELECT 1 AS x FROM stages WHERE key = ?').bind(String(key)).first());
}
export async function listStages(env: Env) {
  return (await env.DB.prepare('SELECT key, name, color, pos, funnel, wait_hours, auto_send FROM stages ORDER BY pos, name').all()).results;
}

export async function handleCrm(req: Request, env: Env, url: URL): Promise<Response | null> {
  const p = url.pathname;
  const method = req.method;
  const now = Date.now();

  let m = p.match(/^\/api\/conversations\/(\d+)$/);
  if (m && method === 'PATCH') {
    const b = await body(req);
    const set: string[] = [];
    const val: unknown[] = [];
    const add = (col: string, v: unknown) => { set.push(col + ' = ?'); val.push(v); };
    if ('name' in b) add('name', str(b.name, 120));
    if ('item' in b) add('item', str(b.item, 120));
    if ('brand' in b) add('brand', str(b.brand, 40));
    if ('notes' in b) add('notes', str(b.notes, 2000));
    if ('cpf' in b) add('cpf', str(b.cpf, 20));
    if ('address' in b) add('address', str(b.address, 300));
    if ('instagram' in b) add('instagram', str(b.instagram, 60));
    if ('tags' in b) add('tags', str(b.tags, 200));
    if ('value' in b) add('value', Math.max(0, Number(b.value) || 0));
    if ('priority' in b && ['baixa', 'normal', 'alta'].includes(b.priority)) add('priority', b.priority);
    if ('origin' in b && ORIGINS.includes(b.origin)) add('origin', b.origin);
    if ('status' in b && ['aberto', 'resolvido'].includes(b.status)) add('status', b.status);
    if ('ia_lock' in b) add('ia_lock', b.ia_lock ? 1 : 0);
    if (!set.length) return json({ error: 'nada para alterar' }, 400);
    await env.DB.prepare(`UPDATE contacts SET ${set.join(', ')} WHERE phone = ?`).bind(...val, m[1]).run();
    return json({ ok: true });
  }

  if (p === '/api/stages' && method === 'POST') {
    const b = await body(req);
    const name = str(b.name, 40);
    if (!name) return json({ error: 'Informe o nome da etapa' }, 400);
    await env.DB.prepare('INSERT INTO stages (key, name, color, pos) VALUES (?, ?, ?, (SELECT COALESCE(MAX(pos), 0) + 1 FROM stages WHERE pos < 90 AND funnel = \'vendas\'))').bind('e' + now.toString(36), name, color(b.color)).run();
    return json({ ok: true });
  }
  m = p.match(/^\/api\/stages\/([a-z0-9]+)$/);
  if (m && method === 'PUT') {
    const b = await body(req);
    const name = str(b.name, 40);
    if (!name) return json({ error: 'Informe o nome da etapa' }, 400);
    await env.DB.prepare('UPDATE stages SET name = ?, color = ? WHERE key = ?').bind(name, color(b.color), m[1]).run();
    const hours = Math.round(Number(b.wait_hours));
    if (hours >= 1 && hours <= 720) await env.DB.prepare('UPDATE stages SET wait_hours = ? WHERE key = ? AND wait_hours IS NOT NULL').bind(hours, m[1]).run();
    return json({ ok: true });
  }
  if (m && method === 'DELETE') {
    if (FIXED.includes(m[1])) return json({ error: 'Esta etapa é usada pelo atendimento automático e não pode ser excluída' }, 400);
    await env.DB.batch([
      env.DB.prepare("UPDATE contacts SET stage = 'atendimento', stage_since = ? WHERE stage = ?").bind(now, m[1]),
      env.DB.prepare('DELETE FROM stages WHERE key = ?').bind(m[1]),
    ]);
    return json({ ok: true });
  }

  const auto = p.match(/^\/api\/(reactivation|flowup)$/);
  if (auto) {
    const kind = auto[1] === 'flowup' ? 'followup' : 'reativacao';
    if (method === 'GET') return json({ messages: await autoMessages(env, kind) });
    if (method === 'PUT') {
      await saveAutoMessages(env, kind, (await body(req)).messages);
      return json({ ok: true });
    }
  }

  if (p === '/api/tasks' && method === 'GET') {
    const r = await env.DB.prepare('SELECT t.*, c.name, c.stage, c.item FROM tasks t JOIN contacts c ON c.phone = t.phone ORDER BY t.done, t.date, t.time LIMIT 500').all();
    return json({ tasks: r.results });
  }
  if ((p === '/api/tasks' && method === 'POST') || (/^\/api\/tasks\/\d+$/.test(p) && method === 'PUT')) {
    const b = await body(req);
    const date = str(b.date, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: 'Informe a data' }, 400);
    const time = /^\d{2}:\d{2}$/.test(String(b.time)) ? String(b.time) : '';
    if (method === 'POST') {
      const phone = str(b.phone, 20).replace(/\D/g, '');
      if (!phone) return json({ error: 'Escolha o cliente' }, 400);
      await env.DB.prepare('INSERT INTO tasks (phone, date, time, note, created_at) VALUES (?, ?, ?, ?, ?)').bind(phone, date, time, str(b.note, 500), now).run();
    } else {
      await env.DB.prepare('UPDATE tasks SET date = ?, time = ?, note = ? WHERE id = ?').bind(date, time, str(b.note, 500), Number(p.split('/').pop())).run();
    }
    return json({ ok: true });
  }
  m = p.match(/^\/api\/tasks\/(\d+)\/done$/);
  if (m && method === 'POST') {
    const b = await body(req);
    await env.DB.prepare('UPDATE tasks SET done = ? WHERE id = ?').bind(b.done ? 1 : 0, Number(m[1])).run();
    return json({ ok: true });
  }
  m = p.match(/^\/api\/tasks\/(\d+)$/);
  if (m && method === 'DELETE') {
    await env.DB.prepare('DELETE FROM tasks WHERE id = ?').bind(Number(m[1])).run();
    return json({ ok: true });
  }

  if (p === '/api/replies' && method === 'GET') return json({ replies: (await env.DB.prepare('SELECT * FROM quick_replies ORDER BY title').all()).results });
  m = p.match(/^\/api\/replies(?:\/(\d+))?$/);
  if (m && (method === 'POST' || method === 'PUT')) {
    const b = await body(req);
    const title = str(b.title, 60), text = str(b.body, 2000), shortcut = str(b.shortcut, 30).replace(/[^\wÀ-ú-]/g, '').toLowerCase();
    if (!title || !text) return json({ error: 'Informe título e mensagem' }, 400);
    if (m[1]) await env.DB.prepare('UPDATE quick_replies SET title = ?, shortcut = ?, body = ? WHERE id = ?').bind(title, shortcut, text, Number(m[1])).run();
    else await env.DB.prepare('INSERT INTO quick_replies (title, shortcut, body) VALUES (?, ?, ?)').bind(title, shortcut, text).run();
    return json({ ok: true });
  }
  if (m && m[1] && method === 'DELETE') {
    await env.DB.prepare('DELETE FROM quick_replies WHERE id = ?').bind(Number(m[1])).run();
    return json({ ok: true });
  }

  /* Painel: números do período para decidir (vendas, leads, origem, procura x venda, horários, pendências). */
  if (p === '/api/dashboard' && method === 'GET') {
    const to = Number(url.searchParams.get('to')) || now;
    const from = Number(url.searchParams.get('from')) || to - 30 * 864e5;
    const span = Math.max(to - from, 1);
    const pFrom = from - span, pTo = from - 1;
    const q = (sql: string, ...a: unknown[]) => env.DB.prepare(sql).bind(...a);
    const DAY = "strftime('%Y-%m-%d', created_at/1000, 'unixepoch', '-3 hours')";
    const salesSql = 'SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS t, COALESCE(SUM(price),0) AS base, COUNT(DISTINCT phone) AS buyers, COALESCE(SUM(CASE WHEN method = \'cartao_parcelado\' THEN 1 ELSE 0 END),0) AS parc FROM sales WHERE created_at BETWEEN ? AND ?';
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date(now));
    const stale = now - 2 * 864e5;
    const [sCur, sPrev, lCur, lPrev, salesDay, leadsDay, topItems, byMethod, origins, interests, hours, resp, waiting, stalled, pipe, lost, tasks] = await Promise.all([
      q(salesSql, from, to).first<any>(),
      q(salesSql, pFrom, pTo).first<any>(),
      q('SELECT COUNT(*) AS n FROM contacts WHERE created_at BETWEEN ? AND ?', from, to).first<any>(),
      q('SELECT COUNT(*) AS n FROM contacts WHERE created_at BETWEEN ? AND ?', pFrom, pTo).first<any>(),
      q(`SELECT ${DAY} AS d, COUNT(*) AS n, COALESCE(SUM(total),0) AS t FROM sales WHERE created_at BETWEEN ? AND ? GROUP BY d`, from, to).all(),
      q(`SELECT ${DAY} AS d, COUNT(*) AS n FROM contacts WHERE created_at BETWEEN ? AND ? GROUP BY d`, from, to).all(),
      q('SELECT MIN(item) AS item, COUNT(*) AS n, COALESCE(SUM(total),0) AS t FROM sales WHERE created_at BETWEEN ? AND ? GROUP BY lower(item) ORDER BY n DESC, t DESC LIMIT 6', from, to).all(),
      q('SELECT method, installments, COUNT(*) AS n, COALESCE(SUM(total),0) AS t FROM sales WHERE created_at BETWEEN ? AND ? GROUP BY method, installments ORDER BY n DESC', from, to).all(),
      q("SELECT origin, COUNT(*) AS n, SUM(CASE WHEN EXISTS (SELECT 1 FROM sales s WHERE s.phone = contacts.phone) THEN 1 ELSE 0 END) AS sold FROM contacts WHERE created_at BETWEEN ? AND ? GROUP BY origin ORDER BY n DESC", from, to).all(),
      q('SELECT MIN(label) AS label, COUNT(*) AS n, (SELECT COUNT(*) FROM sales s WHERE lower(s.item) = lower(MIN(i.label)) AND s.created_at BETWEEN ? AND ?) AS sold FROM interests i WHERE created_at BETWEEN ? AND ? GROUP BY lower(label) ORDER BY n DESC LIMIT 6', from, to, from, to).all(),
      q("SELECT CAST(strftime('%H', created_at/1000, 'unixepoch', '-3 hours') AS INTEGER) AS h, COUNT(*) AS n FROM messages WHERE sender = 'c' AND created_at BETWEEN ? AND ? GROUP BY h", from, to).all(),
      q(`SELECT AVG(r - q) AS ms FROM (SELECT MIN(CASE WHEN sender = 'c' THEN created_at END) AS q, MIN(CASE WHEN sender IN ('bot','me') THEN created_at END) AS r FROM messages WHERE phone IN (SELECT phone FROM contacts WHERE created_at BETWEEN ? AND ?) GROUP BY phone) WHERE r > q`, from, to).first<any>(),
      q("SELECT c.phone, c.name, c.item, m.created_at AS t FROM contacts c JOIN messages m ON m.id = (SELECT MAX(id) FROM messages WHERE phone = c.phone AND sender != 'sys') WHERE m.sender = 'c' AND c.status != 'resolvido' AND c.stage NOT IN ('fechado','perdido') AND m.created_at < ? ORDER BY m.created_at LIMIT 8", now - 10 * 60000).all(),
      q("SELECT phone, name, item, value, COALESCE(stage_since, created_at) AS since FROM contacts WHERE stage IN ('orcamento','reservado') AND COALESCE(stage_since, created_at) < ? ORDER BY value DESC, since LIMIT 8", stale).all(),
      q("SELECT COUNT(*) AS n, COALESCE(SUM(value),0) AS v FROM contacts WHERE stage IN ('orcamento','reservado')").first<any>(),
      q("SELECT COUNT(*) AS n FROM contacts WHERE stage = 'perdido' AND COALESCE(stage_since, created_at) BETWEEN ? AND ?", from, to).first<any>(),
      q('SELECT COUNT(*) AS n FROM tasks WHERE done = 0 AND date < ?', today).first<any>(),
    ]);
    return json({
      from, to,
      sales: sCur, prevSales: sPrev,
      leads: lCur?.n ?? 0, prevLeads: lPrev?.n ?? 0,
      salesByDay: salesDay.results, leadsByDay: leadsDay.results,
      topItems: topItems.results, byMethod: byMethod.results, origins: origins.results,
      interests: interests.results, hours: hours.results,
      firstResponseMs: resp?.ms ?? null,
      waiting: waiting.results, stalled: stalled.results,
      pipeline: pipe, lost: lost?.n ?? 0, overdueTasks: tasks?.n ?? 0,
    });
  }

  /* Relatório: leads criados no período, com por onde passaram, mais vendas, mensagens e quem entrou no Flow up / Reativação */
  if (p === '/api/relatorio' && method === 'GET') {
    const to = Number(url.searchParams.get('to')) || now;
    const from = Number(url.searchParams.get('from')) || to - 30 * 864e5;
    const q = (sql: string, ...a: unknown[]) => env.DB.prepare(sql).bind(...a);
    const [leads, sales, msgs, hours, cycles, stages] = await Promise.all([
      q(`SELECT c.phone, c.name, c.item, c.brand, c.stage, c.prev_stage, c.origin, c.value, c.created_at, c.mode, c.quote_at,
          (SELECT group_concat(DISTINCT e.to_key) FROM stage_events e WHERE e.phone = c.phone) AS passed,
          (SELECT MIN(created_at) FROM messages m WHERE m.phone = c.phone AND m.sender = 'c') AS q,
          (SELECT MIN(created_at) FROM messages m WHERE m.phone = c.phone AND m.sender IN ('bot', 'me')) AS r,
          (SELECT COALESCE(SUM(total), 0) FROM sales s WHERE s.phone = c.phone) AS bought
        FROM contacts c WHERE c.created_at BETWEEN ? AND ? ORDER BY c.created_at DESC LIMIT 3000`, from, to).all<any>(),
      q('SELECT s.id, s.phone, c.name, c.origin, s.item, s.total, s.method, s.installments, s.created_at FROM sales s LEFT JOIN contacts c ON c.phone = s.phone WHERE s.created_at BETWEEN ? AND ? ORDER BY s.created_at DESC LIMIT 2000', from, to).all(),
      q('SELECT sender, COUNT(*) AS n FROM messages WHERE sender != \'sys\' AND created_at BETWEEN ? AND ? GROUP BY sender', from, to).all(),
      q("SELECT CAST(strftime('%H', created_at/1000, 'unixepoch', '-3 hours') AS INTEGER) AS h, COUNT(*) AS n FROM messages WHERE sender = 'c' AND created_at BETWEEN ? AND ? GROUP BY h", from, to).all(),
      q(`SELECT t.phone, t.funnel, t.entered, t.steps, c.name, c.item, c.origin, c.stage,
          (SELECT COUNT(*) FROM messages m WHERE m.phone = t.phone AND m.sender = 'c' AND m.created_at > t.entered) AS replies,
          (SELECT COALESCE(SUM(x.total), 0) FROM sales x WHERE x.phone = t.phone AND x.created_at > t.entered) AS bought
        FROM (SELECT e.phone, s.funnel, MIN(e.at) AS entered, group_concat(DISTINCT e.to_key) AS steps
              FROM stage_events e JOIN stages s ON s.key = e.to_key
              WHERE s.funnel IN ('followup', 'reativacao') AND e.at BETWEEN ? AND ? GROUP BY e.phone, s.funnel) t
        JOIN contacts c ON c.phone = t.phone ORDER BY t.entered DESC LIMIT 3000`, from, to).all<any>(),
      listStages(env),
    ]);
    return json({
      from, to, stages,
      leads: leads.results.map((l: any) => ({ phone: l.phone, name: l.name, item: l.item, brand: l.brand, stage: l.stage, prev_stage: l.prev_stage, origin: l.origin, value: l.value, created_at: l.created_at, mode: l.mode, quote_at: l.quote_at,
        passed: l.passed ? String(l.passed).split(',') : [], answered: l.r != null, firstReplyMs: l.q != null && l.r != null && l.r > l.q ? l.r - l.q : null, bought: l.bought })),
      sales: sales.results, msgs: msgs.results, hours: hours.results,
      cycles: cycles.results.map((c: any) => ({ phone: c.phone, funnel: c.funnel, entered: c.entered, steps: c.steps ? String(c.steps).split(',') : [], name: c.name, item: c.item, origin: c.origin, stage: c.stage, replied: c.replies > 0, bought: c.bought })),
    });
  }

  if (p === '/api/report' && method === 'GET') {
    const from = Number(url.searchParams.get('from')) || now - 30 * 864e5;
    const to = Number(url.searchParams.get('to')) || now;
    const origin = url.searchParams.get('origin');
    const filt = origin === null ? '' : ' AND origin = ?';
    const args = origin === null ? [] : [origin];
    const leads = (await env.DB.prepare(`SELECT phone, name, item, stage, prev_stage, mode, origin, value, created_at, stage_since, quote_at FROM contacts WHERE created_at BETWEEN ? AND ?${filt} ORDER BY created_at DESC LIMIT 2000`).bind(from, to, ...args).all()).results;
    const won = await env.DB.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(value), 0) AS total FROM contacts WHERE stage = 'fechado' AND COALESCE(stage_since, created_at) BETWEEN ? AND ?${filt}`).bind(from, to, ...args).first<{ n: number; total: number }>();
    const msgs = (await env.DB.prepare('SELECT sender, COUNT(*) AS n FROM messages WHERE created_at BETWEEN ? AND ? GROUP BY sender').bind(from, to).all()).results;
    const resp = await env.DB.prepare(
      `SELECT AVG(r - q) AS ms FROM (SELECT MIN(CASE WHEN sender = 'c' THEN created_at END) AS q,
        MIN(CASE WHEN sender IN ('bot','me') THEN created_at END) AS r FROM messages
        WHERE phone IN (SELECT phone FROM contacts WHERE created_at BETWEEN ? AND ?) GROUP BY phone) WHERE r > q`,
    ).bind(from, to).first<{ ms: number | null }>();
    return json({ leads, won, msgs, firstResponseMs: resp?.ms ?? null, stages: await listStages(env) });
  }
  return null;
}
