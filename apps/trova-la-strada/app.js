/* Trova la strada – interfaccia: disegno, tracciamento, segni, aiuti. La logica è in shared/js/labirinto.js */
(function () {
'use strict';

const L = window.Labirinto, $ = id => document.getElementById(id), mappa = $('mappa');
const CHIAVE = 'labirinti.trova-la-strada.v1';
const DESCRIZIONE = {
  passeggiata: 'Labirinto 6 × 6: pochi bivi e vicoli ciechi corti.',
  sfida: 'Labirinto 9 × 9: più bivi e vicoli ciechi più lunghi.'
};
const BENVENUTO = 'Sbagliare strada fa parte del gioco: torna indietro e prova un altro ramo.';

let lab, percorso, segni, provate, passi, finito, svelato, aiuti, faro, cambio, messaggio;

/* ---------- Schema e salvataggio ---------- */
function apri(grado, numero, salvato) {
  lab = L.crea(grado, numero);
  percorso = [lab.entrata]; segni = new Set(); provate = new Set(); passi = [];
  finito = svelato = false; aiuti = 0; faro = cambio = null;
  if (salvato) {
    percorso = salvato.percorso; segni = new Set(salvato.segni); provate = new Set(salvato.provate);
    svelato = salvato.svelato; finito = svelato || percorso.at(-1) === lab.uscita;
  }
  $('grado').value = grado; $('numero').value = numero; $('descrizione').textContent = DESCRIZIONE[grado];
  if (finito) fine(); else di(BENVENUTO);
  disegna();
}
function salva() {
  try {
    localStorage.setItem(CHIAVE, JSON.stringify({ grado: lab.grado, numero: lab.numero, percorso, segni: [...segni], provate: [...provate], svelato }));
  } catch (e) { /* navigazione privata: si gioca lo stesso */ }
}
function leggi() {
  try {
    const s = JSON.parse(localStorage.getItem(CHIAVE));
    if (!s || !L.GRADI[s.grado] || !numeroValido(s.numero)) return null;
    const l = L.crea(s.grado, s.numero);
    const buono = s.percorso[0] === l.entrata && s.percorso.every((c, i) => !i || l.aperte[s.percorso[i - 1]].includes(c));
    return buono && Array.isArray(s.segni) && Array.isArray(s.provate) ? s : null;
  } catch (e) { return null; }
}
function numeroValido(n) { return Number.isInteger(n) && n >= 1 && n <= L.MAX_NUMERO; }
function aCaso() { return 1 + Math.floor(Math.random() * L.MAX_NUMERO); }

/* ---------- Messaggi ---------- */
function di(testo, tipo) { $('messaggio').textContent = messaggio = testo; $('messaggio').className = tipo || ''; }
function fine() {
  if (svelato) di('La linea tratteggiata è la strada giusta. Confrontala con la tua: dove si separano?', 'aiuto');
  else if ([...provate].every(c => lab.soluzione.includes(c))) di('Hai trovato la strada! Prova a raccontare a un compagno come hai scelto ai bivi.', 'ok');
  else di('Hai trovato la strada! Se vuoi, tocca il bivio in cui hai cambiato idea: i puntini mostrano i rami che hai provato.', 'ok');
}
function nome(c) { return 'riga ' + (Math.floor(c / lab.n) + 1) + ', colonna ' + (c % lab.n + 1); }
function racconta() {
  const c = percorso.at(-1), n = lab.n, d = lab.aperte[c].map(x => x === c - n ? 'su' : x === c + n ? 'giù' : x === c + 1 ? 'destra' : 'sinistra');
  $('voce').textContent = 'Sei in ' + nome(c) + (c === lab.uscita ? ', uscita.' : '. Aperto verso: ' + d.join(', ') + '.');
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
  const e = lab.entrata, u = lab.uscita % n;
  muri += `M${e} 0H0V${n}H${u}M${u + 1} ${n}H${n}V0H${e + 1}`;
  const testo = (k, yy, t) => k > n - 2 ? `<text x="${k + .1}" y="${yy}" text-anchor="end">${t}</text>` : `<text x="${k + .9}" y="${yy}">${t}</text>`;
  const freccia = (k, yy) => `<path d="M${k + .5} ${yy}v.34m-.15 -.15l.15 .15l.15 -.15" fill="none" stroke="var(--text-soft)" stroke-width=".07" stroke-linecap="round" stroke-linejoin="round"/>`;
  const testa = percorso.at(-1), inStrada = new Set(percorso);
  let s = `<rect width="${n}" height="${n}" fill="var(--surface)"/>`;
  s += `<rect x="${u}" y="${n - 1}" width="1" height="1" fill="var(--ok-soft)"/>`;
  if (faro !== null) s += `<circle cx="${x(faro)}" cy="${y(faro)}" r=".44" fill="var(--hint-soft)" stroke="var(--hint)" stroke-width=".06" stroke-dasharray=".14 .1"/>`;
  if (finito) provate.forEach(c => { if (!inStrada.has(c)) s += `<circle cx="${x(c)}" cy="${y(c)}" r=".09" fill="var(--brand)" opacity=".55"/>`; });
  s += `<path d="${linea(percorso)}" fill="none" stroke="var(--brand)" stroke-width=".3" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (svelato) s += `<path d="${linea(lab.soluzione)}" fill="none" stroke="var(--hint)" stroke-width=".1" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray=".18 .2"/>`;
  s += `<path d="${muri}" fill="none" stroke="var(--text)" stroke-width="${n > 6 ? .11 : .09}" stroke-linecap="round"/>`;
  segni.forEach(c => { s += `<rect x="${x(c) - .15}" y="${y(c) - .15}" width=".3" height=".3" rx=".04" transform="rotate(45 ${x(c)} ${y(c)})" fill="var(--hint)" stroke="var(--surface)" stroke-width=".05"/>`; });
  if (cambio !== null) s += `<circle cx="${x(cambio)}" cy="${y(cambio)}" r=".38" fill="none" stroke="var(--hint)" stroke-width=".09"/>`;
  s += `<circle cx="${x(testa)}" cy="${y(testa)}" r=".27" fill="var(--brand)" stroke="var(--surface)" stroke-width=".07"/>`;
  s += freccia(e, -.46) + testo(e, -.17, 'Entrata') + freccia(u, n + .14) + testo(u, n + .42, 'Uscita');
  mappa.setAttribute('viewBox', `-.15 -.6 ${n + .3} ${n + 1.2}`);
  mappa.innerHTML = s;
  stato('annulla', !finito && passi.length); stato('aiuto', !finito && aiuti < 2);
  stato('soluzione', !finito); stato('ricomincia', percorso.length > 1 || segni.size || finito);
  $('nuovo').classList.toggle('primo', finito);
  salva();
}
function stato(id, attivo) { $(id).setAttribute('aria-disabled', !attivo); }

/* ---------- Mosse ---------- */
function ricorda() { passi.push({ percorso: percorso.slice(), segni: [...segni] }); if (passi.length > 200) passi.shift(); }
/* Un passo verso la casella c: allunga la linea, oppure la accorcia se si ripassa. */
function passo(c) {
  const testa = percorso.at(-1);
  if (finito || c === testa || !lab.aperte[testa].includes(c)) return false;
  if (percorso.at(-2) === c) percorso.pop();
  else percorso.push(c);
  provate.add(c);
  if (c === faro) faro = null;
  aiuti = 0;
  if (c === lab.uscita) { finito = true; faro = null; fine(); }
  else if (messaggio !== BENVENUTO) di(BENVENUTO);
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
    if (!L.bivio(lab, c)) { di('Quella casella non è un bivio: un bivio ha almeno tre direzioni aperte.', 'ok'); return; }
    cambio = c; di('Hai scelto il bivio in ' + nome(c) + '. Che cosa ti ha fatto cambiare idea? Puoi raccontarlo a un compagno o in classe.', 'ok');
  } else { ricorda(); if (!segni.delete(c)) segni.add(c); }
  disegna();
}

/* ---------- Dito e mouse ---------- */
let gesto = null;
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
    if (!gesto.attivo) { di('Per tracciare, parti dal punto blu o da un punto della tua strada.'); return; }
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
  if (!g.mosso) segna(g.da);
  else if (g.tracciato) racconta();
});
mappa.addEventListener('pointercancel', () => { gesto = null; });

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

/* ---------- Pulsanti ---------- */
function premi(id, azione, perche) {
  $(id).addEventListener('click', () => {
    if ($(id).getAttribute('aria-disabled') !== 'true') { azione(); disegna(); return; }
    di(finito ? 'Lo schema è concluso. Puoi ricominciarlo o premere «Cambia schema».' : perche);
  });
}
premi('annulla', () => { const p = passi.pop(); percorso = p.percorso; segni = new Set(p.segni); aiuti = 0; }, 'Non c\'è niente da annullare: la strada parte da qui.');
premi('ricomincia', () => apri(lab.grado, lab.numero), 'Sei già all\'inizio.');
premi('aiuto', () => {
  const bene = L.vaBene(lab, percorso);
  if (++aiuti === 1) {
    di(bene ? 'Fin qui va bene: da dove sei puoi arrivare all\'uscita senza tornare indietro.'
            : 'Da qui non si arriva all\'uscita: bisogna tornare indietro a un bivio. Quale? Se premi ancora, te lo mostro.', 'aiuto');
    return;
  }
  faro = L.prossimoBivio(lab, percorso);
  di(faro === null ? 'Non ci sono altri bivi importanti: segui il corridoio.'
    : bene ? 'Il cerchio tratteggiato è il prossimo bivio importante. Da che parte andresti?'
           : 'Il cerchio tratteggiato è il bivio a cui tornare. Quale ramo non hai ancora provato?', 'aiuto');
}, 'Ora tocca a te: fai una mossa, poi puoi chiedere un altro aiuto.');
premi('soluzione', () => { svelato = finito = true; faro = null; fine(); });
$('nuovo').addEventListener('click', () => { apri(lab.grado, aCaso()); });
$('grado').addEventListener('change', () => { apri($('grado').value, aCaso()); });
$('modulo').addEventListener('submit', ev => {
  ev.preventDefault();
  const n = Number($('numero').value.trim());
  if (numeroValido(n)) apri(lab.grado, n);
  else di('Scrivi un numero intero da 1 a ' + L.MAX_NUMERO + '.');
});

const s = leggi();
if (s) apri(s.grado, s.numero, s); else apri('passeggiata', aCaso());
})();
