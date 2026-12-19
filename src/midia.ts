/* Mídias do chat: upload em pedaços, endereço público para o Orkesio baixar, envio e reprodução.
   O token do Orkesio fica só no n8n: o Worker pede para o webhook do n8n enviar e baixar. */
import type { Env } from './worker';

const CHUNK = 1_500_000;
const MAX_MB = 100;
const WHATSAPP_MB = 16; // acima disso o WhatsApp não aceita como foto/vídeo/áudio: vai como documento
const KEEP_MS = 3 * 86400000;

export type MediaType = 'imagem' | 'video' | 'audio' | 'documento';
export const LABEL: Record<MediaType, string> = { imagem: 'Foto', video: 'Vídeo', audio: 'Áudio', documento: 'Documento' };
const ORKESIO_TYPE: Record<MediaType, string> = { imagem: 'image', video: 'video', audio: 'audio', documento: 'document' };

/* messageType do WhatsApp (ImageMessage, AudioMessage...) para o tipo do app */
export function typeOf(messageType: unknown): MediaType | 'texto' {
  const t = String(messageType ?? '').toLowerCase();
  if (t.includes('image') || t.includes('sticker')) return 'imagem';
  if (t.includes('audio') || t.includes('ptt')) return 'audio';
  if (t.includes('video') || t.includes('ptv')) return 'video';
  if (t.includes('document')) return 'documento';
  return 'texto';
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

interface FileRow { id: string; token: string; name: string; mime: string; size: number; parts: number; created_at: number }

const hex = (bytes: number) => Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (x) => x.toString(16).padStart(2, '0')).join('');

/* Só foto, vídeo, áudio e PDF abrem no navegador; o resto é baixado (evita arquivo com script rodando no app). */
const opensInline = (mime: string) => /^(image\/(jpeg|png|gif|webp)|video\/|audio\/|application\/pdf$)/.test(mime);

/* GET /api/file/:token  (sem login: quem tem o código secreto baixa; é por aqui que o Orkesio pega o arquivo) */
export async function servePublicFile(env: Env, token: string): Promise<Response> {
  if (!/^[0-9a-f]{48}$/.test(token)) return new Response('Não encontrado', { status: 404 });
  const f = await env.DB.prepare('SELECT * FROM files WHERE token = ?').bind(token).first<FileRow>();
  if (!f) return new Response('Não encontrado', { status: 404 });
  let n = 0;
  const body = new ReadableStream<Uint8Array>({
    async pull(ctrl) {
      if (n >= f.parts) { ctrl.close(); return; }
      const p = await env.DB.prepare('SELECT data FROM file_parts WHERE file_id = ? AND n = ?').bind(f.id, n).first<{ data: ArrayBuffer | number[] }>();
      if (!p) { ctrl.error(new Error('pedaço faltando')); return; }
      ctrl.enqueue(new Uint8Array(p.data));
      n++;
    },
  });
  return new Response(body, {
    headers: {
      'content-type': f.mime || 'application/octet-stream',
      'content-disposition': `${opensInline(f.mime) ? 'inline' : 'attachment'}; filename="${encodeURIComponent(f.name)}"`,
      'x-content-type-options': 'nosniff',
      'cache-control': 'private, max-age=3600',
    },
  });
}

async function cleanOld(env: Env) {
  const limit = Date.now() - KEEP_MS;
  await env.DB.batch([
    env.DB.prepare('DELETE FROM file_parts WHERE file_id IN (SELECT id FROM files WHERE created_at < ?)').bind(limit),
    env.DB.prepare('DELETE FROM files WHERE created_at < ?').bind(limit),
  ]);
}

/* POST /api/files { name, mime, size }  e  PUT /api/files/:id?n=0 (bytes do pedaço) */
export async function handleUpload(req: Request, env: Env, url: URL): Promise<Response | null> {
  if (url.pathname === '/api/files' && req.method === 'POST') {
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const size = Number(b.size);
    if (!Number.isInteger(size) || size <= 0) return json({ error: 'Arquivo vazio' }, 400);
    if (size > MAX_MB * 1024 * 1024) return json({ error: `O arquivo passa de ${MAX_MB} MB` }, 413);
    await cleanOld(env);
    const id = crypto.randomUUID();
    const parts = Math.ceil(size / CHUNK);
    await env.DB.prepare('INSERT INTO files (id, token, name, mime, size, parts, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(id, hex(24), String(b.name || 'arquivo').slice(0, 120), String(b.mime || '').split(';')[0].slice(0, 100), size, parts, Date.now()).run();
    return json({ id, chunk: CHUNK, parts });
  }
  const m = url.pathname.match(/^\/api\/files\/([0-9a-f-]{36})$/);
  if (m && req.method === 'PUT') {
    const f = await env.DB.prepare('SELECT * FROM files WHERE id = ?').bind(m[1]).first<FileRow>();
    const n = Number(url.searchParams.get('n'));
    if (!f || !Number.isInteger(n) || n < 0 || n >= f.parts) return json({ error: 'Arquivo não encontrado' }, 404);
    const data = await req.arrayBuffer();
    if (!data.byteLength || data.byteLength > CHUNK) return json({ error: 'Pedaço inválido' }, 400);
    await env.DB.prepare('INSERT INTO file_parts (file_id, n, data) VALUES (?, ?, ?) ON CONFLICT(file_id, n) DO UPDATE SET data = excluded.data').bind(f.id, n, data).run();
    return json({ ok: true });
  }
  return null;
}

/* Chama o webhook do n8n (o mesmo que envia texto). Devolve o JSON da resposta do Orkesio. */
export async function callN8n(env: Env, payload: Record<string, unknown>): Promise<Record<string, any>> {
  if (!env.N8N_SEND_URL) throw new Error('Envio ainda não configurado (N8N_SEND_URL)');
  let r: Response;
  try {
    r = await fetch(env.N8N_SEND_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': env.N8N_KEY },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(130000),
    });
  } catch {
    throw new Error('Não consegui falar com o n8n');
  }
  if (!r.ok) throw new Error(`O WhatsApp não aceitou (n8n respondeu ${r.status})`);
  const d = await r.json().catch(() => ({}));
  return (Array.isArray(d) ? d[0] : d) || {};
}

export interface SentMedia { type: MediaType; name: string; fileId: string; extId: string | null }

/* Manda para o WhatsApp um arquivo que a tela já subiu. */
export async function sendFile(env: Env, origin: string, phone: string, fileId: string, caption: string, voice: boolean): Promise<SentMedia> {
  const f = await env.DB.prepare('SELECT * FROM files WHERE id = ?').bind(fileId).first<FileRow>();
  if (!f) throw new Error('Arquivo não encontrado. Escolha de novo.');
  const got = await env.DB.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(length(data)), 0) AS bytes FROM file_parts WHERE file_id = ?').bind(f.id).first<{ n: number; bytes: number }>();
  if (got?.n !== f.parts || got.bytes !== f.size) throw new Error('O arquivo não terminou de subir. Tente de novo.');

  let type: MediaType = voice ? 'audio' : f.mime.startsWith('image/') ? 'imagem' : f.mime.startsWith('video/') ? 'video' : f.mime.startsWith('audio/') ? 'audio' : 'documento';
  if (f.size > WHATSAPP_MB * 1024 * 1024) type = 'documento';
  const payload = {
    action: 'media', phone,
    file: `${origin}/api/file/${f.token}`,
    text: caption,
    docName: type === 'documento' ? f.name : '',
    mimetype: f.mime,
  };
  // áudio gravado vai como mensagem de voz (ptt); se o Orkesio recusar, vai como áudio comum
  let r: Record<string, any>;
  if (voice && type === 'audio') {
    try { r = await callN8n(env, { ...payload, type: 'ptt' }); }
    catch { r = await callN8n(env, { ...payload, type: 'audio' }); }
  } else {
    r = await callN8n(env, { ...payload, type: ORKESIO_TYPE[type] });
  }
  const ext = r.messageid ?? r.id ?? r.message?.messageid ?? null;
  return { type, name: f.name, fileId: f.id, extId: ext ? String(ext) : null };
}

/* GET /api/media/:messageId -> endereço temporário para tocar ou abrir o arquivo */
export async function mediaLink(env: Env, origin: string, messageId: number): Promise<Response> {
  const m = await env.DB.prepare('SELECT ext_id, file_id FROM messages WHERE id = ?').bind(messageId).first<{ ext_id: string | null; file_id: string | null }>();
  if (!m) return json({ error: 'Mensagem não encontrada' }, 404);
  // enviado pela tela e ainda guardado aqui: não precisa pedir ao WhatsApp
  if (m.file_id) {
    const f = await env.DB.prepare('SELECT token FROM files WHERE id = ?').bind(m.file_id).first<{ token: string }>();
    if (f) return json({ url: `${origin}/api/file/${f.token}` });
  }
  if (!m.ext_id) return json({ error: 'Arquivo não disponível' }, 404);
  try {
    const r = await callN8n(env, { action: 'download', id: m.ext_id });
    const link = String(r.fileURL || '');
    if (!/^https:\/\//.test(link)) return json({ error: 'O WhatsApp não devolveu o arquivo. Abra no celular da loja.' }, 422);
    return json({ url: link });
  } catch {
    return json({ error: 'Este arquivo não está disponível. Abra no celular da loja.' }, 422);
  }
}
