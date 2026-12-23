/* Trova la strada – interfaccia: disegno, tracciamento, segni, aiuti. La logica è in shared/js/labirinto.js.
   Sessione, gradi suggeriti, tessere, zona dei pulsanti e Resoconto sono nel codice comune (shared/core): qui si chiamano solo
   session.record(), progress.saveGame() e actions.solution(). */
(function () {
'use strict';

const L = window.Labirinto, $ = id => document.getElementById(id), mappa = $('mappa');
const LL = window.LogicaLab, APP_ID = document.body.dataset.app;
const APP = LL.apps.filter(a => a.id === APP_ID)[0];
const fb = $('feedback'), vuoto = $('side-empty');

/* mosse = stati precedenti, per «Annulla»; passoAiuto = quanti aiuti (0-3) da quando si è fatta l'ultima mossa;
   aiutato = almeno un aiuto in questo schema; registrato = già contato nella sessione */
let lab, percorso, segni, provate, mosse, finito, svelato, passoAiuto, aiutato, registrato, faro, meta, cambio;

function invito() {
  const t = lab.tappe.length;
  if (!t) return 'Sbagliare strada fa parte del gioco: torna indietro e prova un altro ramo.';
  return (t === 1 ? 'Passa dalla tappa' : 'Passa da tutte e ' + (t === 3 ? 'tre' : t) + ' le tappe, nell\'ordine che vuoi,') +
    ' prima di uscire. La strada non può ripassare sulla stessa casella.';
}

/* ---------- Schema e salvataggio ---------- */
function apri(grado, numero, salvato) {
  lab = L.crea(grado, numero);
  percorso = [lab.entrata]; segni = new Set(); provate = new Set(); mosse = [];
  finito = svelato = aiutato = registrato = false; passoAiuto = 0; faro = meta = cambio = null;
  if (salvato) {
    percorso = salvato.percorso; segni = new Set(salvato.segni); provate = new Set(salvato.provate); mosse = salvato.history;
    svelato = !!salvato.svelato; aiutato = !!salvato.helped; registrato = !!salvato.recorded; passoAiuto = salvato.hintStep || 0;
    finito = !!salvato.finished;
  }
  $('level').value = grado; $('numero').value = numero;
  vuoto.textContent = invito();
  if (finito) fine(); else zitto();
  disegna();
}
/* Ricomincia lo stesso schema. Se era già stato contato nella sessione non si conta due volte. */
function ricomincia() {
  const r = registrato;
  apri(lab.grado, lab.numero);
  registrato = r;
  salva();
}
/* I nomi history, finished, hintStep, helped e recorded sono quelli che il codice comune si aspetta (actions-zone.js). */
function salva() {
  LL.progress.saveGame(APP_ID, {
    level: lab.grado, numero: lab.numero, percorso, segni: [...segni], provate: [...provate], svelato,
    history: mosse, finished: finito, hintStep: passoAiuto, helped: aiutato, recorded: registrato
  });
}
function leggi() {
  try {
    const s = LL.progress.loadGame(APP_ID);
    if (!s || !L.GRADI[s.level] || !numeroValido(s.numero)) return null;
    const l = L.crea(s.level, s.numero);
    const buono = s.percorso[0] === l.entrata && s.percorso.every((c, i) => !i || l.aperte[s.percorso[i - 1]].includes(c)) &&
      new Set(s.percorso).size === s.percorso.length;
    return buono && [s.segni, s.provate, s.history].every(Array.isArray) ? s : null;
  } catch (e) { return null; }
}
/* Lo schema è concluso: si conta nella sessione, una volta sola. */
function concludi(risolto) {
  finito = true; faro = meta = null;
  if (!registrato) {
    registrato = true;
    LL.progress.record(APP_ID, risolto);
    LL.session.record({ app: APP_ID, appTitle: APP.title, level: L.GRADI[lab.grado].nome, solved: risolto, helped: aiutato });
  }
  fine();
}
function numeroValido(n) { return Number.isInteger(n) && n >= 1 && n <= L.MAX_NUMERO; }
function aCaso() { return 1 + Math.floor(Math.random() * L.MAX_NUMERO); }

/* ---------- Messaggi ---------- */
/* Durante il gesto i messaggi aspettano: sul telefono la pagina scorre per mostrarli e sposterebbe lo schema sotto il dito. */
let gesto = null, inAttesa = null;
function di(tipo, html) {
  if (gesto) { inAttesa = () => di(tipo, html); return; }
  fb.className = 'feedback feedback--' + tipo; fb.innerHTML = html; fb.hidden = false; vuoto.hidden = true;
}
function zitto() {
  if (gesto) { inAttesa = zitto; return; }
  if (!fb.hidden) { fb.hidden = true; fb.innerHTML = ''; }
  vuoto.hidden = false;
}
function fine() {
  if (svelato) { di('info feedback--fine', '<strong>Ecco la soluzione</strong>: è la linea tratteggiata. Confrontala con la tua strada: dove si separano?'); return; }
  const diretta = [...provate].every(c => lab.soluzione.includes(c));
  di('ok', '<strong>Hai trovato la strada!</strong> <span id="riflessione">' + (diretta
    ? 'Se ti va, racconta a un compagno come hai scelto ai bivi.'
    : 'Se ti va, tocca il bivio in cui hai cambiato idea: i puntini mostrano i rami che hai provato.') + '</span>');
}
/* Cambia solo la frase, senza togliere l'invito a cambiare grado o il Traguardo che il codice comune aggiunge sotto. */
function rifletti(testo) { const r = $('riflessione'); if (r) r.textContent = testo; }
function nome(c) { return 'riga ' + (Math.floor(c / lab.n) + 1) + ', colonna ' + (c % lab.n + 1); }
function racconta() {
  const c = percorso.at(-1), n = lab.n, d = lab.aperte[c].map(x => x === c - n ? 'su' : x === c + n ? 'giù' : x === c + 1 ? 'destra' : 'sinistra');
  $('voce').textContent = 'Sei in ' + nome(c) + (lab.tappe.includes(c) ? ', una tappa' : '') + (c === lab.uscita ? ', uscita.' : '. Aperto verso: ' + d.join(', ') + '.');
}

/* ---------- Disegno ---------- */
function disegna() {
  const n = lab.n, x = c => c % n + .5, y = c => Math.floor(c / n) + .5;
  const linea = s => s.map((c, i) => (i ? 'L' : 'M') + x(c) + ' ' + y(c)).join('');
  let muri = '';
  for (let c = 0; c < n * n; c++) {
    const k = c % n, r = Math.floor(c / n);
    if (k < n - 1 && !lab.aperte[c].includes(c + 1)) muri += `M${k + 1} ${r}v1`;
    if (r < n - 1 && !lab.aperte[c].includes(c + n)) muri += `M${k} ${r + 1}h1`;
  }
  const e = lab.entrata, u = lab.uscita % n, f = Math.max(.34, n * .042), q = f / .34;   // f = grandezza delle scritte: cresce con la griglia, così si leggono anche sul telefono
  muri += `M${e} 0H0V${n}H${u}M${u + 1} ${n}H${n}V0H${e + 1}`;
  const testo = (k, yy, t) => k > n - 2 ? `<text x="${k + .5 - .4 * q}" y="${yy}" font-size="${f}" text-anchor="end">${t}</text>` : `<text x="${k + .5 + .4 * q}" y="${yy}" font-size="${f}">${t}</text>`;
  const freccia = (k, yy) => `<path d="M${k + .5} ${yy}v${.34 * q}m${-.15 * q} ${-.15 * q}l${.15 * q} ${.15 * q}l${.15 * q} ${-.15 * q}" fill="none" stroke="var(--text-soft)" stroke-width=".07" stroke-linecap="round" stroke-linejoin="round"/>`;
  const testa = percorso.at(-1), inStrada = new Set(percorso);
  let s = `<rect width="${n}" height="${n}" fill="var(--surface)"/>`;
  s += `<rect x="${u}" y="${n - 1}" width="1" height="1" fill="var(--ok-soft)"/>`;
  if (faro !== null) s += `<circle cx="${x(faro)}" cy="${y(faro)}" r=".44" fill="var(--hint-soft)" stroke="var(--hint)" stroke-width=".06" stroke-dasharray=".14 .1"/>`;
  if (meta !== null) s += `<rect x="${x(meta) - .4}" y="${y(meta) - .4}" width=".8" height=".8" rx=".15" fill="var(--hint-soft)" stroke="var(--hint)" stroke-width=".06"/>`;
  if (finito) provate.forEach(c => { if (!inStrada.has(c)) s += `<circle cx="${x(c)}" cy="${y(c)}" r=".09" fill="var(--brand)" opacity=".55"/>`; });
  s += `<path d="${linea(percorso)}" fill="none" stroke="var(--brand)" stroke-width=".3" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (svelato) s += `<path d="${linea(lab.soluzione)}" fill="none" stroke="var(--hint)" stroke-width=".1" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray=".18 .2"/>`;
  s += `<path d="${muri}" fill="none" stroke="var(--text)" stroke-width="${n > 6 ? .11 : .09}" stroke-linecap="round"/>`;
  lab.tappe.forEach(c => {
    const fatta = inStrada.has(c);
    s += `<circle cx="${x(c)}" cy="${y(c)}" r=".33" fill="var(${fatta ? '--ok-text' : '--ok-soft'})" stroke="var(--ok-text)" stroke-width=".08"/>`;
    s += fatta ? `<path d="M${x(c) - .15} ${y(c)}l.1 .12l.2 -.24" fill="none" stroke="var(--surface)" stroke-width=".09" stroke-linecap="round" stroke-linejoin="round"/>`
               : `<path d="M${x(c) - .09} ${y(c) + .2}v-.4l.24 .12l-.24 .12" fill="none" stroke="var(--ok-text)" stroke-width=".07" stroke-linecap="round" stroke-linejoin="round"/>`;
  });
  segni.forEach(c => { s += `<rect x="${x(c) - .15}" y="${y(c) - .15}" width=".3" height=".3" rx=".04" transform="rotate(45 ${x(c)} ${y(c)})" fill="var(--hint)" stroke="var(--surface)" stroke-width=".05"/>`; });
  if (cambio !== null) s += `<circle cx="${x(cambio)}" cy="${y(cambio)}" r=".38" fill="none" stroke="var(--hint)" stroke-width=".09"/>`;
  s += `<circle cx="${x(testa)}" cy="${y(testa)}" r="${lab.tappe.includes(testa) ? .4 : .27}" fill="${lab.tappe.includes(testa) ? 'none' : 'var(--brand)'}" stroke="var(${lab.tappe.includes(testa) ? '--brand' : '--surface'})" stroke-width="${lab.tappe.includes(testa) ? .1 : .07}"/>`;
  s += freccia(e, -.12 - .34 * q) + testo(e, -.17 * q, 'Entrata') + freccia(u, n + .14) + testo(u, n + .08 + .34 * q, 'Uscita');
  mappa.setAttribute('viewBox', `-.15 ${-.2 - .4 * q} ${n + .3} ${n + .4 + .8 * q}`);
  mappa.innerHTML = s;
  mappa.setAttribute('data-finito', finito);
  salva();
}
/* ---------- Mosse ---------- */
function ricorda() { mosse.push({ percorso: percorso.slice(), segni: [...segni] }); if (mosse.length > 60) mosse.shift(); }
/* Un passo verso la casella c: allunga la linea, oppure la accorcia se si ripassa. */
function passo(c) {
  const testa = percorso.at(-1);
  if (finito || c === testa || !lab.aperte[testa].includes(c)) return false;
  if (percorso.at(-2) === c) percorso.pop();
  else if (testa === lab.uscita) return false;
  else if (percorso.includes(c)) { di('hint', 'Di lì sei già passato: la strada non può ripassare sulla stessa casella. Per cambiare, torna indietro.'); return false; }
  else percorso.push(c);
  provate.add(c);
  if (c === faro) faro = null;
  if (c === meta) meta = null;
  passoAiuto = 0;
  if (L.completa(lab, percorso)) concludi(true);
  else if (c === lab.uscita) {
    const m = L.mancano(lab, percorso).length;
    di('hint', 'Sei all\'uscita, ma ' + (m === 1 ? 'manca una tappa' : 'mancano ' + m + ' tappe') + '. Torna indietro e cerca una strada che passi anche di lì.');
  } else zitto();
  return true;
}
/* Il dito può tagliare un angolo: se la casella è in diagonale si passa da quella in mezzo. */
function verso(c) {
  if (passo(c)) return true;
  const testa = percorso.at(-1), via = lab.aperte[testa].find(x => lab.aperte[x].includes(c));
  if (via === undefined || c === testa || finito) return false;
  return passo(via) && (finito || passo(c));
}
function segna(c) {
  if (finito) {
    if (svelato) return;
    if (!L.bivio(lab, c)) { rifletti('Quella casella non è un bivio: un bivio ha almeno tre direzioni aperte.'); return; }
    cambio = c; rifletti('Hai scelto il bivio in ' + nome(c) + '. Che cosa ti ha fatto cambiare idea? Puoi raccontarlo a un compagno o in classe.');
  } else { ricorda(); if (!segni.delete(c)) segni.add(c); }
  disegna();
}

/* ---------- Dito e mouse ---------- */
function punto(ev) {
  const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(mappa.getScreenCTM().inverse());
  return { x: p.x, y: p.y };
}
function casella(p) { const n = lab.n, k = Math.floor(p.x), r = Math.floor(p.y); return k < 0 || r < 0 || k >= n || r >= n ? null : r * n + k; }
mappa.addEventListener('pointerdown', ev => {
  if (!ev.isPrimary || ev.button) return;
  const p = punto(ev), c = casella(p);
  if (c === null) return;
  mappa.setPointerCapture(ev.pointerId);
  gesto = { da: c, p, mosso: false, attivo: percorso.includes(c), tracciato: false };
});
mappa.addEventListener('pointermove', ev => {
  if (!gesto) return;
  const p = punto(ev), c = casella(p);
  if (!gesto.mosso) {
    if (c === gesto.da) return;
    gesto.mosso = true;
    if (finito) return;
    if (!gesto.attivo) { di('info', 'Per tracciare, parti dal punto blu o da un punto della tua strada.'); return; }
    ricorda();
    percorso.length = percorso.indexOf(gesto.da) + 1;
  }
  if (!gesto.attivo || finito) return;
  // tra un evento e l'altro il dito può saltare delle caselle: si controllano i punti in mezzo
  const q = gesto.p, k = Math.ceil(Math.hypot(p.x - q.x, p.y - q.y) / .2) || 1;
  for (let i = 1; i <= k; i++) {
    const m = casella({ x: q.x + (p.x - q.x) * i / k, y: q.y + (p.y - q.y) * i / k });
    if (m !== null && verso(m)) gesto.tracciato = true;
  }
  gesto.p = p;
  disegna();
});
mappa.addEventListener('pointerup', () => {
  if (!gesto) return;
  const g = gesto; gesto = null;
  if (inAttesa) { const f = inAttesa; inAttesa = null; f(); }
  const prima = mosse.at(-1);
  if (g.mosso && g.attivo && prima && prima.percorso.join() === percorso.join() && prima.segni.join() === [...segni].join()) { mosse.pop(); salva(); }   // gesto senza effetto
  if (!g.mosso) segna(g.da);
  else if (g.tracciato) racconta();
});
mappa.addEventListener('pointercancel', () => { gesto = null; if (inAttesa) { const f = inAttesa; inAttesa = null; f(); } });

/* ---------- Tastiera ---------- */
mappa.addEventListener('keydown', ev => {
  const n = lab.n, testa = percorso.at(-1), d = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[ev.key];
  if (ev.key === ' ') { ev.preventDefault(); segna(testa); return; }
  if (!d || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  ev.preventDefault();
  if (finito) return;
  if (!lab.aperte[testa].includes(testa + d)) { $('voce').textContent = 'Qui c\'è un muro.'; return; }
  ricorda(); passo(testa + d); disegna(); racconta();
});

/* ---------- Pulsanti ----------
   Quando un pulsante non si può usare lo decide e lo spiega actions-zone.js: il clic non arriva qui. */
function annulla() {
  const m = mosse.pop();
  if (!m || finito) return;
  percorso = m.percorso; segni = new Set(m.segni); passoAiuto = 0; faro = meta = null;
  zitto(); disegna();
}
/* Tre aiuti, ognuno più esplicito del precedente. */
function aiuto() {
  if (finito) return;
  const bene = L.vaBene(lab, percorso), d = L.direzione(lab, percorso), t = lab.tappe.length;
  const tappe = !t ? '' : t === 1 ? ' passando dalla tappa' : ' passando da tutte le tappe';
  aiutato = true; passoAiuto = Math.min(passoAiuto + 1, 3);
  let testo;
  if (passoAiuto === 1) {
    testo = bene ? 'fin qui va bene: da dove sei puoi arrivare all\'uscita' + tappe + ' senza tornare indietro.'
                 : 'da qui non si arriva all\'uscita' + tappe + ': bisogna tornare indietro a un bivio. Quale?';
  } else if (passoAiuto === 2) {
    faro = d.bivio;
    testo = faro === null ? 'non ci sono altri bivi importanti: segui il corridoio.'
      : bene ? 'il cerchio tratteggiato è il prossimo bivio importante. Da che parte andresti?'
             : 'il cerchio tratteggiato è il bivio a cui tornare. Quale ramo non hai ancora provato?';
  } else {
    faro = d.bivio; meta = d.casella;
    testo = faro === null ? 'la prossima casella è quella colorata.' : 'dal bivio cerchiato, vai verso la casella colorata.';
  }
  di('info', 'Aiuto ' + passoAiuto + ': ' + testo + (passoAiuto < 3 ? ' Se ti serve di più, premi di nuovo «Fornisci aiuto».' : ''));
  disegna();
}
function chiediSoluzione() {
  if (finito) return;
  const box = document.createElement('div');
  box.className = 'stack';
  box.innerHTML = '<p>Vuoi vedere la soluzione? Questo schema finisce qui e non conta come risolto. Con «Ricomincia» potrai riprovarlo; se preferisci, continua a provare.</p>' +
    '<div class="row"><button type="button" class="btn btn--primary">Continuo a provare</button><button type="button" class="btn">Sì, mostra la soluzione</button></div>';
  const d = LL.ui.dialog('Mostra la soluzione', box), [no, si] = box.querySelectorAll('button');
  no.addEventListener('click', () => d.close());
  si.addEventListener('click', () => { d.close(); svelato = aiutato = true; LL.actions.solution(true); concludi(false); disegna(); });
}

$('btn-undo').addEventListener('click', annulla);
$('btn-restart').addEventListener('click', ricomincia);
$('btn-hint').addEventListener('click', aiuto);
$('btn-reveal').addEventListener('click', chiediSoluzione);
$('btn-new').addEventListener('click', () => apri(lab.grado, aCaso()));
$('modulo').addEventListener('submit', ev => {
  ev.preventDefault();
  const n = Number($('numero').value.trim());
  if (numeroValido(n)) apri(lab.grado, n);
  else di('info', 'Scrivi un numero intero da 1 a ' + L.MAX_NUMERO + '.');
});

/* ---------- Avvio ---------- */
$('level').innerHTML = Object.keys(L.GRADI).map(g => `<option value="${g}">${L.GRADI[g].nome}</option>`).join('');
$('level').addEventListener('change', () => apri($('level').value, aCaso()));
function riga() { LL.sessionUI.renderLine($('progress')); }
LL.session.mountPanel($('pane-ses'));
document.addEventListener('logicalab:session', riga);
riga();

const salvato = leggi();
if (salvato) apri(salvato.level, salvato.numero, salvato); else apri('passeggiata', aCaso());
})();
