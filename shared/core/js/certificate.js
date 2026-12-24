/* FILE COPIATO DA LOGICA LAB (shared/js/certificate.js) con tools/aggiorna-da-logica-lab.js: non modificarlo qui. */
/* Logica Lab – resoconto di allenamento (nel codice «certificate») e Traguardi, visualizzabile ed esportabile in PNG o PDF.
   Uso:  LogicaLab.certificate.open();                // attestato della sessione in corso
         LogicaLab.certificate.open({ id });           // ... di una sessione qualsiasi (anche conclusa)
   Legge i dati da LogicaLab.session (shared/js/session.js).
   Il resoconto premia l'impegno (sfide esaminate), non la perfezione.
   Nessuna libreria esterna: il disegno è su <canvas>, il PDF è scritto a mano. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.certificate = (function () {
  const W = 1754, H = 1240;          // A4 orizzontale a ~150 dpi

  function dateText(ts) {
    return new Date(ts).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  /* Singolare o plurale: per una coppia («Giulia e Marco») i verbi vanno al plurale. */
  const verbo = (pair, uno, molti) => (pair ? molti : uno);

  /* Le righe centrali: più specifiche se la sessione ha riguardato una sola app. */
  function bodyLines(sum, pair) {
    if (!sum || sum.total === 0) return [verbo(pair, 'ha iniziato il suo', 'hanno iniziato il loro') + ' allenamento di logica'];
    const n = sum.total;
    const sfide = n === 1 ? '1 prova esaminata' : n + ' prove esaminate';
    const out = [];
    if (sum.single) {
      const levels = Object.keys(sum.single.levels);
      out.push(verbo(pair, 'ha lavorato', 'hanno lavorato') + ' su «' + sum.single.title + '»');
      out.push('con ' + sfide + (levels.length === 1 ? ', grado di difficoltà ' + levels[0]
        : ' (' + levels.map(k => k + ' ' + sum.single.levels[k]).join(', ') + ')'));
    } else {
      out.push(verbo(pair, 'ha svolto', 'hanno svolto') + ' un allenamento di logica con ' + sum.apps.length + ' attività diverse');
      sum.apps.slice(0, 3).forEach((a, i) => {
        if (i === 2 && sum.apps.length > 3) out.push('e altre ' + (sum.apps.length - 2) + ' attività');
        else out.push('«' + a.title + '»: ' + a.tried + (a.tried === 1 ? ' prova' : ' prove'));
      });
    }
    if (sum.activeMs >= 5 * 60000) {
      out.push('per ' + LogicaLab.session.approxText(sum.activeMs));   // tempo approssimato, in parole
    }
    return out;
  }

  /* Disegna una riga centrata, riducendo il corpo del testo se è troppo larga. */
  function centered(ctx, text, y, size, weight, color, maxWidth) {
    let s = size;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    do {
      ctx.font = weight + ' ' + s + 'px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
      s -= 2;
    } while (ctx.measureText(text).width > maxWidth && s > 16);
    ctx.fillText(text, W / 2, y);
  }

  function draw(canvas, data) {
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // cornice
    ctx.strokeStyle = '#3b5bdb'; ctx.lineWidth = 14;
    ctx.strokeRect(50, 50, W - 100, H - 100);
    ctx.strokeStyle = '#c5d0ff'; ctx.lineWidth = 4;
    ctx.strokeRect(80, 80, W - 160, H - 160);

    centered(ctx, '◆  LABIRINTI  ◆', 250, 46, '700', '#3b5bdb', 1200);
    centered(ctx, 'Resoconto di allenamento', 380, 100, '700', '#1f2430', 1400);
    centered(ctx, 'con questo resoconto si ricorda che', 490, 44, '400', '#5a6275', 1200);

    const name = (data.name || '').trim() || '………………………………';
    centered(ctx, name, 640, 110, '700', '#2c46b0', 1300);
    ctx.strokeStyle = '#d9dde8'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(400, 680); ctx.lineTo(W - 400, 680); ctx.stroke();

    const sum = data.summary;
    const title = sum && sum.title ? sum.title.trim() : '';
    if (title) centered(ctx, '«' + title + '»', 735, 38, '400', '#5a6275', 1200);
    const dy = title ? 30 : 0;
    bodyLines(sum, data.pair !== undefined ? data.pair : !!(sum && sum.pair)).forEach((line, i) => centered(ctx, line, 780 + dy + i * 62, 46, '400', '#1f2430', 1350));

    centered(ctx, '★  ★  ★', 1085, 50, '400', '#b26a00', 600);
    centered(ctx, (sum ? 'Sessione del ' + dateText(sum.startedAt) : dateText(Date.now())), 1140, 36, '400', '#5a6275', 900);
  }

  /* Il foglio del Traguardo: stessa misura del resoconto, ma dorato. data = { name, pair, traguardo }. */
  function drawTraguardo(canvas, data) {
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    const t = data.traguardo || {};
    const maestro = t.fascia === 'maestro';
    const C = maestro
      ? { sfondo: '#faf7ff', cornice: '#5b2fa0', filetto: '#d9c3ff', marchio: '#5b2fa0', stelle: '#b26a00', nome: '#5b2fa0', riga: '#d9c3ff' }
      : { sfondo: '#fffdf5', cornice: '#b26a00', filetto: '#f2d27a', marchio: '#8a5200', stelle: '#b26a00', nome: '#8a5200', riga: '#ead9a8' };
    ctx.fillStyle = C.sfondo;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = C.cornice; ctx.lineWidth = maestro ? 22 : 14;
    ctx.strokeRect(50, 50, W - 100, H - 100);
    ctx.strokeStyle = C.filetto; ctx.lineWidth = 4;
    ctx.strokeRect(80, 80, W - 160, H - 160);
    if (maestro) { ctx.strokeStyle = C.stelle; ctx.lineWidth = 3; ctx.strokeRect(104, 104, W - 208, H - 208); }

    centered(ctx, '◆  LABIRINTI  ◆', 250, 46, '700', C.marchio, 1200);
    centered(ctx, 'Traguardo ' + (t.fasciaNome || ''), 390, 120, '700', '#1f2430', 1400);
    centered(ctx, maestro ? '★  ★  ★  ★  ★' : '★  ★  ★', 490, 56, '400', C.stelle, 800);

    const name = (data.name || '').trim() || '………………………………';
    centered(ctx, name, 640, 110, '700', C.nome, 1300);
    ctx.strokeStyle = C.riga; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(400, 680); ctx.lineTo(W - 400, 680); ctx.stroke();

    centered(ctx, verbo(data.pair, 'ha raggiunto', 'hanno raggiunto') + ' il Traguardo ' + (t.fasciaNome || ''), 780, 50, '400', '#1f2430', 1350);
    centered(ctx, 'in «' + (t.appTitle || '') + '»', 850, 50, '400', '#1f2430', 1350);
    centered(ctx, 'risolvendo con sicurezza e senza aiuti la maggior parte delle ultime prove', 940, 38, '400', '#5a6275', 1350);
    centered(ctx, dateText(t.at || Date.now()), 1140, 36, '400', '#5a6275', 900);
  }

  /* ---------- PDF minimale: una pagina A4 orizzontale con l'immagine JPEG ---------- */
  function canvasToPdfBlob(canvas) {
    const b64 = canvas.toDataURL('image/jpeg', 0.92).split(',')[1];
    const bin = atob(b64);
    const jpeg = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) jpeg[i] = bin.charCodeAt(i);

    const pw = 841.89, ph = 595.28;          // punti PDF (A4 orizzontale)
    const enc = new TextEncoder();
    const parts = [];
    const offsets = [];
    let len = 0;
    function push(x) {
      const u = typeof x === 'string' ? enc.encode(x) : x;
      parts.push(u); len += u.length;
    }

    push('%PDF-1.4\n');
    offsets[1] = len; push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    offsets[2] = len; push('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
    offsets[3] = len; push('3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] ' +
      '/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n');
    offsets[4] = len;
    push('4 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + canvas.width + ' /Height ' + canvas.height +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n');
    push(jpeg);
    push('\nendstream\nendobj\n');
    const content = 'q ' + pw + ' 0 0 ' + ph + ' 0 0 cm /Im0 Do Q';
    offsets[5] = len;
    push('5 0 obj\n<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream\nendobj\n');

    const xref = len;
    let table = 'xref\n0 6\n0000000000 65535 f \n';
    for (let i = 1; i <= 5; i++) table += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    push(table);
    push('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');

    return new Blob(parts, { type: 'application/pdf' });
  }

  function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  /* ---------- Finestra con anteprima ed esportazione ----------
     data = { id? }: id = la sessione (default: quella di questa scheda).
     Il resoconto è staccato dalla conclusione: si apre e si scarica quando si vuole; per concludere c'è sessionUI.concludeDialog().
     Concludere non cancella: la sessione resta 4 ore. */
  /* Nome o nomi da scrivere: il blocco «Chi si allena» della suite (uno studente o una coppia);
     se la suite non lo ha, un solo campo. onChange(w) con w = { pair, names: [primo, secondo] }. */
  function nomiBlocco(idp, legend, value, onChange) {
    const ui = LogicaLab.sessionUI;
    if (ui && ui.whoBlock) return ui.whoBlock({ idp: idp, legend: legend, value: value, onChange: onChange });
    const field = document.createElement('div');
    field.className = 'field';
    const label = document.createElement('label');
    label.htmlFor = idp + '-name';
    label.textContent = legend;
    const input = document.createElement('input');
    input.type = 'text'; input.id = idp + '-name'; input.className = 'text-input';
    input.maxLength = 40; input.value = (value && value.names && value.names[0]) || '';
    input.addEventListener('input', () => onChange({ pair: false, names: [input.value, ''] }));
    field.append(label, input);
    return { el: field };
  }

  function open(data) {
    const opts = data || {};
    const S = LogicaLab.session;
    const cur = S.summary();
    const id = opts.id || (cur ? cur.id : null);
    const sum = () => (id ? S.summary(id) : S.summary());
    const quem = () => (id ? S.summary(id) : S.getWho()) || {};
    const info = { name: quem().name || '', pair: !!(quem().pair || quem().plural), summary: sum() };

    const wrap = document.createElement('div');
    wrap.className = 'stack';

    const who = nomiBlocco('cert', 'Nome da scrivere sul resoconto', id ? S.summary(id).who : S.getWho(), w => {
      S.setWho(w, id || undefined);
      const q = quem(); info.name = q.name || ''; info.pair = !!(q.pair || q.plural); info.summary = sum();
      redraw();
    });

    const canvas = document.createElement('canvas');
    canvas.className = 'cert-preview';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Anteprima del resoconto');

    const row = document.createElement('div');
    row.className = 'row';
    const bPng = document.createElement('button');
    bPng.type = 'button'; bPng.className = 'btn btn--primary'; bPng.textContent = 'Scarica PNG';
    const bPdf = document.createElement('button');
    bPdf.type = 'button'; bPdf.className = 'btn btn--primary'; bPdf.textContent = 'Scarica PDF';
    row.append(bPng, bPdf);

    wrap.append(who.el, canvas, row);

    const s0 = sum();
    if (s0 && s0.status === 'conclusa') {
      const note = document.createElement('p');
      note.className = 'field__help';
      note.textContent = 'Sessione conclusa: il resoconto resta disponibile ' +
        (s0.activity ? 'finché l\u2019attività non è conclusa.' : 'fino alle ' + S.clockText(s0.expiresAt) + '.');
      wrap.append(note);
    }

    function redraw() { info.summary = sum(); draw(canvas, info); }
    function scaricato() { if (id) S.markCertDownloaded(id); }
    bPng.addEventListener('click', () => { canvas.toBlob(b => download(b, 'resoconto-labirinti.png'), 'image/png'); scaricato(); });
    bPdf.addEventListener('click', () => { download(canvasToPdfBlob(canvas), 'resoconto-labirinti.pdf'); scaricato(); });

    LogicaLab.ui.dialog('Il tuo resoconto', wrap, { wide: true });
    redraw();
  }

  /* Finestra con anteprima ed esportazione del Traguardo. opts = { id?, app, fascia } */
  function openTraguardo(opts) {
    const S = LogicaLab.session;
    const sid = opts.id || ((S.summary() || {}).id);
    const t = S.traguardi(sid).filter(x => x.app === opts.app && x.fascia === opts.fascia)[0];
    if (!t) return;
    const sum = sid ? S.summary(sid) : null;
    const quem = () => (sid ? S.summary(sid) : S.getWho()) || {};
    const info = { name: quem().name || '', pair: !!(quem().pair || quem().plural), traguardo: t };

    const wrap = document.createElement('div');
    wrap.className = 'stack';
    const who = nomiBlocco('trag', 'Nome da scrivere sul Traguardo', sum ? sum.who : S.getWho(), w => {
      S.setWho(w, sid || undefined);
      const q = quem(); info.name = q.name || ''; info.pair = !!(q.pair || q.plural);
      redraw();
    });
    const canvas = document.createElement('canvas');
    canvas.className = 'cert-preview';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Anteprima del Traguardo');
    const row = document.createElement('div');
    row.className = 'row';
    const bPng = document.createElement('button');
    bPng.type = 'button'; bPng.className = 'btn btn--primary'; bPng.textContent = 'Scarica PNG';
    const bPdf = document.createElement('button');
    bPdf.type = 'button'; bPdf.className = 'btn btn--primary'; bPdf.textContent = 'Scarica PDF';
    row.append(bPng, bPdf);
    wrap.append(who.el, canvas, row);

    function redraw() { drawTraguardo(canvas, info); }
    const base = 'traguardo-' + t.fascia + '-' + t.app;
    bPng.addEventListener('click', () => canvas.toBlob(b => download(b, base + '.png'), 'image/png'));
    bPdf.addEventListener('click', () => download(canvasToPdfBlob(canvas), base + '.pdf'));
    LogicaLab.ui.dialog('Il tuo Traguardo', wrap, { wide: true });
    redraw();
  }

  return { open, openTraguardo, draw, drawTraguardo, canvasToPdfBlob, download };
})();
