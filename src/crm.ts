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
