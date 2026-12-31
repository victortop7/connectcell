/* Mídias no chat: ouvir áudio, ver foto e vídeo, abrir documento, gravar áudio e enviar arquivos.
   Mesmo mecanismo do Connect Óticas: o link é pedido na hora e o arquivo sobe em pedaços. */
const MEDIA_LABEL = { imagem: 'Foto', video: 'Vídeo', audio: 'Áudio', documento: 'Documento' };
const MEDIA_OPEN = { imagem: 'Ver foto', video: 'Ver vídeo', audio: 'Ouvir áudio', documento: 'Abrir documento' };
const mediaUrls = new Map(); // id da mensagem -> link já pedido
/* mensagens do WhatsApp que não são arquivo (catálogo, pedido...): mostra um nome claro em vez de [ProductMessage] */
const MARKERS = { ProductMessage: 'Produto do catálogo', OrderMessage: 'Pedido', ListMessage: 'Lista de opções', ListResponseMessage: 'Resposta da lista', ButtonsMessage: 'Mensagem com botões', ButtonsResponseMessage: 'Resposta de botão', TemplateButtonReplyMessage: 'Resposta de botão', TemplateMessage: 'Mensagem modelo', LocationMessage: 'Localização', LiveLocationMessage: 'Localização ao vivo', ContactMessage: 'Contato', ContactsArrayMessage: 'Contatos', PollCreationMessage: 'Enquete', ReactionMessage: 'Reação', InteractiveMessage: 'Mensagem interativa', ProtocolMessage: 'Mensagem do sistema' };
function markerLabel(text) { const m = /^\[(\w+)\]$/.exec(text || ''); return m ? (MARKERS[m[1]] || (/Message$/.test(m[1]) ? 'Mensagem sem texto (' + m[1].replace(/Message$/, '') + ')' : '')) : ''; }
const loadQueue = []; let loading = 0;
function pumpQueue() { while (loading < 2 && loadQueue.length) { const b = loadQueue.shift(); if (!b.isConnected || b.disabled) continue; loading++; loadMedia(b, true).finally(() => { loading--; pumpQueue(); }); } }
const photoObserver = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { photoObserver.unobserve(e.target); loadQueue.push(e.target); } pumpQueue(); }, { root: null, rootMargin: '200px' }) : null;

const mic = { rec: null, chunks: [], cancel: false, secs: 0, timer: null, chat: null };
const attach = { file: null, chat: null, preview: '' };

const mediaIcon = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><path d="${d}"/></svg>`;

function mediaButtons() {
  return `<button class="tool" type="button" data-attach aria-label="Enviar arquivo">${mediaIcon('M21 11.5l-8.6 8.6a5 5 0 0 1-7-7l9-9a3.3 3.3 0 0 1 4.7 4.7l-9 9a1.7 1.7 0 0 1-2.4-2.4L15.5 8')}</button>
    <button class="tool" type="button" data-mic aria-label="Gravar áudio">${mediaIcon('M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3')}</button>`;
}

function mediaBars() {
  return `<input type="file" id="filein" hidden accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip" />
    <div class="mbar" id="recbar" hidden><span class="recdot"></span><b id="rectime">0:00</b><span class="grow">Gravando</span>
      <button type="button" class="head-btn" data-rec-cancel>Cancelar</button><button type="button" class="head-btn primary" data-rec-send>Enviar</button></div>
    <div class="mbar file" id="filebar" hidden><div id="fileprev"></div>
      <input class="inp" id="filecaption" placeholder="Legenda (opcional)" autocomplete="off" />
      <div class="row"><span class="grow" id="fileinfo"></span><button type="button" class="head-btn" data-file-cancel>Cancelar</button><button type="button" class="head-btn primary" data-file-send>Enviar</button></div></div>`;
}

/* ---------- Mensagens: só cria o que é novo, para o áudio/vídeo não reiniciar a cada atualização ---------- */
function syncMessages(box, c) {
  box.querySelector('.typing')?.remove();
  const have = new Set([...box.children].map((el) => el.dataset.mid));
  const tpl = document.createElement('template');
  for (const m of c.msgs) {
    if (have.has(String(m.id))) continue;
    tpl.innerHTML = msgHtml(m).trim();
    const el = tpl.content.firstElementChild;
    el.dataset.mid = m.id;
    box.appendChild(el);
    // fotos abrem sozinhas quando aparecem na tela (no máximo 2 pedidos ao mesmo tempo)
    const ph = el.querySelector('.m-load[data-mtype="imagem"]');
    if (ph && photoObserver) photoObserver.observe(ph);
  }
  box.insertAdjacentHTML('beforeend', typingHtml(c));
}

function playerHtml(type, url, name, autoplay) {
  const u = esc(url);
  if (type === 'imagem') return `<img class="m-img" src="${u}" alt="Foto" data-zoom="${u}" />`;
  if (type === 'audio') return `<audio class="m-audio" controls preload="metadata" src="${u}" ${autoplay ? 'autoplay' : ''}></audio>`;
  if (type === 'video') return `<video class="m-video" controls preload="metadata" playsinline src="${u}"></video>`;
  return `<a class="m-doc" href="${u}" target="_blank" rel="noopener">Abrir ${esc(name || 'documento')}</a>`;
}

function mediaHtml(m) {
  const url = mediaUrls.get(m.id);
  let inner;
  if (url) inner = playerHtml(m.type, url, m.name, false);
  else if (m.available) inner = `<button type="button" class="m-load" data-media="${m.id}" data-mtype="${m.type}" data-mname="${esc(m.name || '')}">${MEDIA_OPEN[m.type]}${m.type === 'documento' && m.name ? `<small>${esc(m.name)}</small>` : ''}</button>`;
  else inner = `<span class="m-off">${MEDIA_LABEL[m.type]} (abra no celular da loja)</span>`;
  // texto: legenda ou transcrição do áudio. O marcador [Áudio] não precisa aparecer
  const marker = m.text === `[${MEDIA_LABEL[m.type]}]` || /^\[\w+Message\]$/.test(m.text);
  const text = marker ? '' : m.text.replace(/^\[Áudio transcrito\]\s*/, 'Transcrição: ');
  return `<div class="m-media">${inner}</div>${text ? `<div>${esc(text)}</div>` : ''}`;
}

async function loadMedia(btn, quiet) {
  const id = Number(btn.dataset.media);
  btn.disabled = true;
  const label = btn.innerHTML;
  btn.textContent = 'Carregando...';
  try {
    const d = await api('/media/' + id);
    mediaUrls.set(id, d.url);
    const box = $('#msgs');
    btn.parentElement.innerHTML = playerHtml(btn.dataset.mtype, d.url, btn.dataset.mname, true);
    if (box && box.scrollHeight - box.scrollTop - box.clientHeight < 400) box.scrollTop = box.scrollHeight;
  } catch (e) {
    btn.disabled = false;
    btn.innerHTML = quiet ? 'Foto indisponível. Toque para tentar de novo' : label;
    if (!quiet) flash('Não abriu', e.message);
  }
}

/* ---------- Envio: o arquivo sobe em pedaços e depois vai para o WhatsApp ---------- */
async function uploadFile(blob, name, mime, onProgress) {
  const r = await api('/files', { method: 'POST', body: { name, mime, size: blob.size } });
  for (let n = 0; n < r.parts; n++) {
    const piece = blob.slice(n * r.chunk, (n + 1) * r.chunk);
    for (let tryNo = 1; ; tryNo++) {
      try {
        const res = await fetch(`/api/files/${r.id}?n=${n}`, { method: 'PUT', headers: { authorization: 'Bearer ' + (localStorage.getItem(PW_KEY) || '') }, body: piece });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Falha ao subir o arquivo');
        break;
      } catch (e) {
        if (tryNo >= 3) throw e;
        await new Promise((ok) => setTimeout(ok, 1500 * tryNo));
      }
    }
    onProgress?.(Math.round(((n + 1) / r.parts) * 100));
  }
  return r.id;
}

let mediaSending = false;
async function sendMedia(chat, blob, name, mime, { caption = '', voice = false, onProgress } = {}) {
  const c = byId(chat);
  if (!c || mediaSending) return false;
  mediaSending = true;
  try {
    const fileId = await uploadFile(blob, name, mime, onProgress);
    await api(`/conversations/${c.id}/send-media`, { method: 'POST', body: { file_id: fileId, caption, voice } });
    await loadList();
    await loadMessages(c, true);
    return true;
  } catch (e) {
    flash('Não enviou', e.message);
    return false;
  } finally { mediaSending = false; }
}

/* ---------- Gravar áudio ---------- */
async function startRec() {
  if (mic.rec || mediaSending) return;
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return flash('Sem gravação', 'Este navegador não grava áudio. Use o Chrome ou o Edge.');
  const chat = openId();
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch { return flash('Microfone bloqueado', 'Permita o microfone no cadeado ao lado do endereço e tente de novo.'); }
  if (openId() !== chat) { stream.getTracks().forEach((t) => t.stop()); return; }
  const mime = ['audio/ogg;codecs=opus', 'audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  Object.assign(mic, { rec, chunks: [], cancel: false, secs: 0, chat });
  rec.ondataavailable = (e) => { if (e.data.size) mic.chunks.push(e.data); };
  rec.onstop = async () => {
    stream.getTracks().forEach((t) => t.stop());
    clearInterval(mic.timer);
    mic.rec = null;
    const bar = $('#recbar');
    if (bar) bar.hidden = true;
    if (mic.cancel) return;
    const type = (rec.mimeType || mime || 'audio/webm').split(';')[0];
    const blob = new Blob(mic.chunks, { type });
    if (blob.size < 1500) return flash('Áudio curto', 'Grave um pouco mais e tente de novo.');
    flash('Enviando áudio', 'Aguarde um instante');
    $('#toast').style.borderLeftColor = '';
    await sendMedia(mic.chat, blob, `audio.${type.split('/')[1]}`, type, { voice: true });
  };
  rec.start();
  $('#recbar').hidden = false;
  $('#rectime').textContent = '0:00';
  mic.timer = setInterval(() => {
    mic.secs++;
    const t = $('#rectime');
    if (t) t.textContent = `${Math.floor(mic.secs / 60)}:${String(mic.secs % 60).padStart(2, '0')}`;
    if (mic.secs >= 300) stopRec(false);
  }, 1000);
}
function stopRec(cancel) {
  if (!mic.rec) return;
  mic.cancel = cancel;
  mic.rec.stop();
}

/* ---------- Anexar foto, vídeo ou documento ---------- */
function clearAttach() {
  if (attach.preview) URL.revokeObjectURL(attach.preview);
  Object.assign(attach, { file: null, chat: null, preview: '' });
  const bar = $('#filebar');
  if (!bar) return;
  bar.hidden = true;
  $('#fileprev').innerHTML = '';
  $('#filecaption').value = '';
  $('#filein').value = '';
}

function pickFile(file) {
  if (!file) return;
  clearAttach();
  if (file.size > 100 * 1024 * 1024) return flash('Arquivo grande', 'O limite é 100 MB.');
  Object.assign(attach, { file, chat: openId(), preview: URL.createObjectURL(file) });
  const kind = file.type.startsWith('image/') ? 'imagem' : file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'audio' : 'documento';
  $('#fileprev').innerHTML = kind === 'documento' ? '' : playerHtml(kind, attach.preview, file.name, false);
  const mb = file.size / 1024 / 1024;
  $('#fileinfo').textContent = `${file.name} · ${mb < 1 ? Math.ceil(file.size / 1024) + ' KB' : mb.toFixed(1).replace('.', ',') + ' MB'}${mb > 16 ? ' · vai como documento' : ''}`;
  $('#filebar').hidden = false;
}

async function sendAttach(btn) {
  const { file, chat } = attach;
  if (!file || mediaSending) return;
  btn.disabled = true;
  const info = $('#fileinfo');
  const ok = await sendMedia(chat, file, file.name, file.type, {
    caption: $('#filecaption').value.trim(),
    onProgress: (p) => { if (info) info.textContent = p < 100 ? `Subindo ${p}%` : 'Enviando ao WhatsApp...'; },
  });
  btn.disabled = false;
  if (ok) clearAttach();
  else if (info) info.textContent = file.name;
}

document.addEventListener('click', (e) => {
  const z = e.target.closest('[data-zoom]');
  if (z) { openZoom(z.dataset.zoom); return; }
  const t = e.target.closest('[data-media],[data-attach],[data-mic],[data-rec-cancel],[data-rec-send],[data-file-cancel],[data-file-send]');
  if (!t) return;
  const d = t.dataset;
  if ('media' in d) loadMedia(t);
  else if ('attach' in d) $('#filein').click();
  else if ('mic' in d) startRec();
  else if ('recCancel' in d) stopRec(true);
  else if ('recSend' in d) stopRec(false);
  else if ('fileCancel' in d) clearAttach();
  else if ('fileSend' in d) sendAttach(t);
});
/* foto em tela cheia */
function openZoom(url) {
  const o = document.createElement('div');
  o.className = 'zoom';
  o.innerHTML = `<img src="${esc(url)}" alt="Foto" /><a class="zoom-open" href="${esc(url)}" target="_blank" rel="noopener">Abrir em outra aba</a><button type="button" class="zoom-x" aria-label="Fechar">Fechar</button>`;
  const close = () => { o.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (ev) => { if (ev.key === 'Escape') close(); };
  o.addEventListener('click', (ev) => { if (!ev.target.closest('.zoom-open')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(o);
}
document.addEventListener('change', (e) => { if (e.target.id === 'filein') pickFile(e.target.files[0]); });
// trocar de conversa ou de tela descarta a gravação e solta o microfone
window.addEventListener('hashchange', () => { stopRec(true); clearAttach(); });
