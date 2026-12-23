/* Guida il robot – interfaccia: disegno, scrittura del programma, esecuzione, aiuti. La logica è in shared/js/robot.js.
   Sessione, gradi suggeriti, tessere, zona dei pulsanti e Resoconto sono nel codice comune (shared/core): qui si chiamano solo
   session.record(), progress.saveGame() e actions.solution(). */
(function () {
'use strict';

const R = window.Robot, $ = id => document.getElementById(id), mappa = $('mappa');
const LL = window.LogicaLab, APP_ID = document.body.dataset.app;
const APP = LL.apps.filter(a => a.id === APP_ID)[0];
const fb = $('feedback'), vuoto = $('side-empty'), stato = $('stato');
const NOMI = { A: 'avanti', S: 'gira a sinistra', D: 'gira a destra' };
const DIREZIONI = ['in alto', 'a destra', 'in basso', 'a sinistra'];
const RITMO = 420;   // millisecondi tra un'istruzione e la successiva

const TRATTI = {
  A: 'M12 20V5M6 11l6-6 6 6',
  S: 'M18 20v-7a4 4 0 0 0-4-4H5M10 4L5 9l5 5',
  D: 'M6 20v-7a4 4 0 0 1 4-4h9M14 4l5 5-5 5',
  R: 'M4 11V9a3 3 0 0 1 3-3h12M16 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H5M8 15l-3 3 3 3',
  F: 'M5 12l5 5 9-10'
};
function icona(k) { return `<svg class="icona" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${TRATTI[k]}"/></svg>`; }

/* cursore = dove si scrive: { g: gruppo o null, p: posto }. mosse = stati precedenti del programma, per «Annulla».
   corsa = esecuzione in corso o appena finita (null = robot alla partenza).
   passoAiuto = quanti aiuti (0-3) dall'ultima modifica; aiutato = almeno un aiuto in questo schema;
   registrato = già contato nella sessione; faro = istruzione da guardare; meta e cerchio = caselle indicate dagli aiuti */
let lab, programma, cursore, mosse, corsa, finito, svelato, passoAiuto, aiutato, registrato, faro, meta, cerchio;

function copia(p) { return p.map(x => x.corpo ? { volte: x.volte, corpo: x.corpo.slice() } : x); }
function grado() { return R.GRADI[lab.grado]; }
function limite() { return lab.spazio || R.MAX_POSTI; }

function invito() {
  if (lab.batteria !== null) return 'Il robot deve prendere la batteria e poi uscire. Lo spazio è poco: cerca i pezzi che si ripetono.';
  if (lab.spazio) return 'Lo spazio per il programma è poco: cerca il pezzo di strada che si ripete e usa «Ripeti».';
  return 'Guarda da che parte è girato il robot e immagina la strada. Puoi provare il programma quando vuoi, anche se non è finito.';
}

/* ---------- Schema e salvataggio ---------- */
function apri(g, numero, salvato) {
  fermaTimer();
  lab = R.crea(g, numero);
  programma = []; cursore = { g: null, p: 0 }; mosse = []; corsa = null;
  finito = svelato = aiutato = registrato = false; passoAiuto = 0; faro = meta = cerchio = null;
  if (salvato) {
    programma = salvato.programma; mosse = salvato.history; cursore = salvato.cursore;
    svelato = !!salvato.svelato; aiutato = !!salvato.helped; registrato = !!salvato.recorded; passoAiuto = salvato.hintStep || 0;
    finito = !!salvato.finished;
  }
  $('level').value = g; $('numero').value = numero;
  vuoto.textContent = invito();
  disegnaTavolozza();
  if (finito) fine(); else zitto();
  dici('');
  tutto();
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
    level: lab.grado, numero: lab.numero, programma, cursore, svelato,
    history: mosse, finished: finito, hintStep: passoAiuto, helped: aiutato, recorded: registrato
  });
}
function programmaValido(p, g) {
  const op = x => typeof x === 'string' && x in NOMI;
  return Array.isArray(p) && p.every(x => op(x) || (R.GRADI[g].ripeti && x && Array.isArray(x.corpo) && x.corpo.every(op) &&
    Number.isInteger(x.volte) && x.volte >= 2 && x.volte <= R.MAX_VOLTE));
}
function cursoreValido(c, p) {
  const v = c && (c.g === null ? p : p[c.g] && p[c.g].corpo);
  return !!v && Number.isInteger(c.p) && c.p >= 0 && c.p <= v.length;
}
function leggi() {
  try {
    const s = LL.progress.loadGame(APP_ID);
    if (!s || !R.GRADI[s.level] || !numeroValido(s.numero) || !programmaValido(s.programma, s.level) || !cursoreValido(s.cursore, s.programma)) return null;
    return Array.isArray(s.history) && s.history.every(m => programmaValido(m.programma, s.level) && cursoreValido(m.cursore, m.programma)) ? s : null;
  } catch (e) { return null; }
}
/* Lo schema è concluso: si conta nella sessione, una volta sola. */
function concludi(risolto) {
  finito = true; faro = meta = cerchio = null;
  if (!registrato) {
    registrato = true;
    LL.progress.record(APP_ID, risolto);
    LL.session.record({ app: APP_ID, appTitle: APP.title, level: grado().nome, solved: risolto, helped: aiutato });
  }
  fine();
}
function numeroValido(n) { return Number.isInteger(n) && n >= 1 && n <= R.MAX_NUMERO; }
function aCaso() { return 1 + Math.floor(Math.random() * R.MAX_NUMERO); }

/* ---------- Messaggi ----------
   Quello che succede al robot si legge sotto la mappa (#stato), così sul telefono la pagina non scorre via dal labirinto.
   Aiuti e conclusione vanno nel riquadro comune (#feedback). */
function dici(testo) { stato.textContent = testo; }
function di(tipo, html) { fb.className = 'feedback feedback--' + tipo; fb.innerHTML = html; fb.hidden = false; vuoto.hidden = true; }
function zitto() { if (!fb.hidden) { fb.hidden = true; fb.innerHTML = ''; } vuoto.hidden = false; }
function fine() {
  if (svelato) { di('info feedback--fine', '<strong>Ecco una soluzione</strong>: è scritta sotto il tuo programma. Premi «Avvia» per guardare il robot che la esegue: dove si separa dalla tua?'); return; }
  const n = R.posti(programma), meno = R.posti(lab.programma);
  di('ok', '<strong>Il robot è uscito!</strong> Il tuo programma ha ' + n + (n === 1 ? ' istruzione. ' : ' istruzioni. ') + (grado().ripeti && meno < n
    ? 'Se ti va, cerca con un compagno se qualche pezzo si può scrivere in modo più breve.'
    : 'Se ti va, leggilo a un compagno: riesce a immaginare la strada senza guardare il labirinto?'));
}
function nomeCasella(c) { return 'riga ' + (Math.floor(c / lab.n) + 1) + ', colonna ' + (c % lab.n + 1); }
/* La posizione a parole, per chi usa un lettore di schermo. */
function racconta() {
  const s = adesso(), v = [[0, 'davanti'], [1, 'a destra'], [3, 'a sinistra'], [2, 'dietro']]
    .filter(([k]) => { const c = R.davanti(lab.n, s.casella, (s.dir + k) % 4); return c !== null && lab.aperte[s.casella].includes(c); }).map(x => x[1]);
  $('voce').textContent = 'Il robot è in ' + nomeCasella(s.casella) + ', girato ' + DIREZIONI[s.dir] + '. Strada libera: ' + v.join(', ') + '. Uscita in ' + nomeCasella(lab.uscita) + '.' +
    (lab.batteria === null ? '' : s.batteria ? ' Batteria presa.' : ' Batteria in ' + nomeCasella(lab.batteria) + '.');
}

/* ---------- Disegno della mappa ---------- */
function adesso() { return corsa ? corsa.stato : R.partenza(lab); }
const X = c => c % lab.n + .5, Y = c => Math.floor(c / lab.n) + .5;
function linea(v) { return v.map((c, i) => (i ? 'L' : 'M') + X(c) + ' ' + Y(c)).join(''); }

function disegnaMappa() {
  const n = lab.n, s = adesso(), u = lab.uscita;
  let muri = '';
  for (let c = 0; c < n * n; c++) {
    const k = c % n, r = Math.floor(c / n);
    if (k < n - 1 && !lab.aperte[c].includes(c + 1)) muri += `M${k + 1} ${r}v1`;
    if (r < n - 1 && !lab.aperte[c].includes(c + n)) muri += `M${k} ${r + 1}h1`;
    [[r === 0, 0, `M${k} 0h1`], [k === n - 1, 1, `M${n} ${r}v1`], [r === n - 1, 2, `M${k} ${n}h1`], [k === 0, 3, `M0 ${r}v1`]]
      .forEach(([bordo, lato, d]) => { if (bordo && !(c === u && lato === lab.lato)) muri += d; });
  }
  let h = `<rect width="${n}" height="${n}" fill="var(--surface)"/>`;
  h += `<rect x="${u % n}" y="${Math.floor(u / n)}" width="1" height="1" fill="var(--ok-soft)"/>`;
  h += `<path transform="translate(${X(u)} ${Y(u)}) rotate(${lab.lato * 90})" d="M0 -.22V-.72M-.17 -.55L0 -.72L.17 -.55" fill="none" stroke="var(--ok-text)" stroke-width=".09" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (meta !== null) h += `<rect x="${X(meta) - .43}" y="${Y(meta) - .43}" width=".86" height=".86" rx=".14" fill="var(--hint-soft)" stroke="var(--hint)" stroke-width=".05"/>`;
  if (cerchio !== null) h += `<circle cx="${X(cerchio)}" cy="${Y(cerchio)}" r=".4" fill="var(--hint-soft)" stroke="var(--hint)" stroke-width=".06" stroke-dasharray=".14 .1"/>`;
  h += `<circle cx="${X(lab.partenza)}" cy="${Y(lab.partenza)}" r=".42" fill="none" stroke="var(--control-line)" stroke-width=".035" stroke-dasharray=".08 .08"/>`;
  if (svelato) h += `<path d="${linea(lab.via)}" fill="none" stroke="var(--hint)" stroke-width=".08" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray=".16 .18"/>`;
  h += `<path id="traccia" fill="none" stroke="var(--brand)" stroke-width=".14" stroke-linecap="round" stroke-linejoin="round" opacity=".45"/>`;
  h += `<path d="${muri}" fill="none" stroke="var(--text)" stroke-width=".08" stroke-linecap="round"/>`;
  if (lab.batteria !== null) h += `<g id="batteria" transform="translate(${X(lab.batteria)} ${Y(lab.batteria)})"><rect x="-.16" y="-.2" width=".32" height=".46" rx=".06" fill="var(--hint-soft)" stroke="var(--hint)" stroke-width=".06"/><path d="M-.07 -.27h.14" stroke="var(--hint)" stroke-width=".09" stroke-linecap="round"/><path d="M.04 -.1l-.1 .15h.12l-.08 .14" fill="none" stroke="var(--hint)" stroke-width=".05" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  /* Il robot guarda verso l'alto; occhi e freccia dicono dov'è il davanti. */
  h += `<g id="robot" class="subito"><rect x="-.33" y="-.2" width=".1" height=".42" rx=".04" fill="var(--text)"/><rect x=".23" y="-.2" width=".1" height=".42" rx=".04" fill="var(--text)"/>` +
    `<rect x="-.26" y="-.26" width=".52" height=".54" rx=".12" fill="var(--brand)" stroke="var(--surface)" stroke-width=".04"/>` +
    `<path d="M-.1 -.31L0 -.42L.1 -.31Z" fill="var(--brand)" stroke="var(--brand)" stroke-width=".05" stroke-linejoin="round"/>` +
    `<circle cx="-.11" cy="-.11" r=".07" fill="var(--on-brand)"/><circle cx=".11" cy="-.11" r=".07" fill="var(--on-brand)"/>` +
    `<path d="M-.11 .13h.22" stroke="var(--on-brand)" stroke-width=".05" stroke-linecap="round"/></g>`;
  const m = [0, 1, 2, 3].map(d => d === lab.lato ? .36 : .1);
  mappa.setAttribute('viewBox', `${-m[3]} ${-m[0]} ${n + m[1] + m[3]} ${n + m[0] + m[2]}`);
  mappa.setAttribute('aria-label', 'Labirinto ' + n + ' per ' + n + '. Freccia in su: avanti. Frecce a sinistra e a destra: gira.' + (grado().ripeti ? ' R: ripeti o chiudi il gruppo.' : '') + ' Backspace: togli. Invio: avvia.');
  mappa.innerHTML = h;
  muovi(s, true);
}
/* Sposta il robot senza ridisegnare il resto. angolo cresce o cala di 90 gradi, così non fa mai il giro lungo. */
let angolo = 0;
function muovi(s, subito) {
  const r = $('robot'), diff = ((s.dir * 90 - angolo) % 360 + 540) % 360 - 180;
  angolo = subito ? s.dir * 90 : angolo + diff;
  r.classList.toggle('subito', !!subito);
  r.style.transform = `translate(${X(s.casella)}px,${Y(s.casella)}px) rotate(${angolo}deg)`;
  $('traccia').setAttribute('d', corsa ? linea(corsa.traccia) : '');
  if ($('batteria')) $('batteria').setAttribute('visibility', s.batteria ? 'hidden' : 'visible');
  mappa.setAttribute('data-casella', s.casella);
  racconta();
}

/* ---------- Disegno del programma ---------- */
function disegnaTavolozza() {
  const v = [['A', 'Avanti'], ['S', 'Gira a sinistra'], ['D', 'Gira a destra']];
  if (grado().ripeti) v.push(['R', 'Ripeti']);
  $('tavolozza').innerHTML = v.map(([k, t]) => `<button type="button" class="btn" data-op="${k}">${icona(k)}<span>${t}</span></button>`).join('');
}
function elencoIstruzioni(p, conCursore) {
  let num = 0;
  const qui = (g, k) => conCursore && cursore.g === g && cursore.p === k ? '<span class="cursore" aria-hidden="true"></span>' : '';
  const istr = (x, k, dove) => `<button type="button" class="istr" data-dove="${dove}" aria-label="${++num}: ${NOMI[x]}"><small aria-hidden="true">${num}</small>${icona(x)}</button>`;
  return p.map(function (x, i) {
    if (!x.corpo) return qui(null, i) + istr(x, i, i);
    const v = conCursore;
    return qui(null, i) + `<span class="gruppo" role="group" aria-label="Ripeti ${x.volte} volte">` +
      `<button type="button" class="istr istr--testo" data-dove="${i}" aria-label="${++num}: ripeti ${x.volte} volte">Ripeti</button>` +
      (v ? `<button type="button" class="istr" data-volte="${i},-1" aria-label="Una volta in meno">−</button>` : '') + `<span class="gruppo__volte">${x.volte}</span>` + (v ? `<button type="button" class="istr" data-volte="${i},1" aria-label="Una volta in più">+</button>` : '') +
      x.corpo.map((y, j) => qui(i, j) + istr(y, j, i + ',' + j)).join('') + qui(i, x.corpo.length) +
      (v ? `<button type="button" class="istr" data-fine="${i}" aria-label="Fine del gruppo: scrivi dopo">${icona('F')}</button>` : '') + '</span>';
  }).join('') + qui(null, p.length);
}
function disegnaProgramma() {
  const box = $('programma'), a = document.activeElement, chiave = a && box.contains(a) ? ['data-dove', 'data-volte', 'data-fine'].filter(k => a.hasAttribute(k)).map(k => `[${k}="${a.getAttribute(k)}"]`)[0] : null;
  box.innerHTML = elencoIstruzioni(programma, !finito);
  box.classList.toggle('chiuso', finito);
  if (chiave) (box.querySelector(chiave) || mappa).focus({ preventScroll: true });
  $('riquadro-soluzione').hidden = !svelato;
  $('soluzione').innerHTML = svelato ? elencoIstruzioni(lab.programma, false) : '';
  $('spazio').textContent = lab.spazio ? 'Spazio usato: ' + R.posti(programma) + ' su ' + lab.spazio : 'Istruzioni: ' + R.posti(programma);
  const r = $('tavolozza').querySelector('[data-op="R"]');
  if (r) r.innerHTML = cursore.g === null ? icona('R') + '<span>Ripeti</span>' : icona('F') + '<span>Chiudi gruppo</span>';
  const auto = !!(corsa && corsa.timer);
  $('btn-run').innerHTML = auto ? '<span aria-hidden="true">■</span> Ferma' : '<span aria-hidden="true">▶</span> Avvia';
  $('btn-run').classList.toggle('btn--primary', !finito || svelato);
  $('tavolozza').querySelectorAll('button').forEach(b => { b.disabled = finito; });
  $('btn-del').disabled = finito || !primaDelCursore();
  evidenzia();
}
function evidenzia() {
  document.querySelectorAll('.istr').forEach(b => b.classList.remove('in-corso', 'da-vedere'));
  const box = $(svelato ? 'soluzione' : 'programma'), segna = (dove, classe) => { const b = box.querySelector(`[data-dove="${dove.join()}"]`); if (b) b.classList.add(classe); };
  if (faro) segna(faro, 'da-vedere');
  if (corsa && corsa.i > 0) segna(corsa.v[corsa.i - 1].dove, corsa.esito === 'muro' ? 'da-vedere' : 'in-corso');
}
function tutto() { disegnaMappa(); disegnaProgramma(); salva(); }

/* ---------- Scrivere il programma ---------- */
/* Ogni modifica riporta il robot alla partenza. */
function modifica(cambia) {
  if (finito) return;
  fermaTimer(); corsa = null;
  mosse.push({ programma: copia(programma), cursore: Object.assign({}, cursore) });
  if (mosse.length > 60) mosse.shift();
  cambia();
  passoAiuto = 0; faro = meta = cerchio = null;
  zitto(); dici('');
  tutto();
}
function sposta(g, p) { if (!finito) { cursore = { g, p }; disegnaProgramma(); salva(); } }
function lista() { return cursore.g === null ? programma : programma[cursore.g].corpo; }
function aggiungi(op) {
  if (finito) return;
  if (op === 'R' && !grado().ripeti) return;
  if (op === 'R' && cursore.g !== null) { sposta(null, cursore.g + 1); return; }
  if (R.posti(programma) >= limite()) {
    dici(lab.spazio ? 'Lo spazio per il programma è finito. C\'è un pezzo che si ripete? Con «Ripeti» lo scrivi una volta sola.' : 'Il programma è già molto lungo: prova a togliere qualcosa o a ricominciare.');
    return;
  }
  modifica(function () {
    if (op === 'R') { programma.splice(cursore.p, 0, { volte: 2, corpo: [] }); cursore = { g: cursore.p, p: 0 }; }
    else { lista().splice(cursore.p, 0, op); cursore.p++; }
  });
}
/* Che cosa toglierebbe «Togli»: l'istruzione prima del cursore; all'inizio di un gruppo, il gruppo (le istruzioni dentro restano). */
function primaDelCursore() { return cursore.g !== null || cursore.p > 0; }
function togli() {
  if (finito || !primaDelCursore()) return;
  modifica(function () {
    if (cursore.p > 0) { lista().splice(cursore.p - 1, 1); cursore.p--; return; }
    const g = cursore.g;
    programma.splice(g, 1, ...programma[g].corpo);
    cursore = { g: null, p: g };
  });
}
function cambiaVolte(g, di) {
  const v = programma[g].volte + di;
  if (v < 2 || v > R.MAX_VOLTE) { dici('Un gruppo si può ripetere da 2 a ' + R.MAX_VOLTE + ' volte.'); return; }
  modifica(() => { programma[g].volte = v; });
}
$('tavolozza').addEventListener('click', ev => { const b = ev.target.closest('[data-op]'); if (b) aggiungi(b.dataset.op); });
$('programma').addEventListener('click', function (ev) {
  const b = ev.target.closest('button');
  if (!b || finito) return;
  if (b.dataset.volte) { const [g, d] = b.dataset.volte.split(',').map(Number); cambiaVolte(g, d); return; }
  if (b.dataset.fine) { sposta(null, Number(b.dataset.fine) + 1); return; }
  const [i, j] = b.dataset.dove.split(',').map(Number);
  if (j !== undefined) sposta(i, j + 1); else if (programma[i].corpo) sposta(i, 0); else sposta(null, i + 1);
});

/* ---------- Esecuzione ---------- */
function fermaTimer() { if (corsa && corsa.timer) { clearTimeout(corsa.timer); corsa.timer = null; } }
/* Un programma lungo può spingere il labirinto fuori dallo schermo: quando il robot parte, lo si riporta in vista. */
function mostraMappa() {
  const fermo = document.documentElement.dataset.reduceMotion === 'true' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  mappa.scrollIntoView({ block: 'nearest', behavior: fermo ? 'auto' : 'smooth' });
}
/* Prepara il robot alla partenza, se non è già a metà del programma. Falso se non c'è niente da eseguire. */
function prepara() {
  if (corsa && !corsa.esito) return true;
  const v = R.srotola(svelato ? lab.programma : programma);
  if (!v.length) { dici('Il programma è vuoto: tocca un\'istruzione per cominciare.'); return false; }
  const s = R.partenza(lab);
  corsa = { v, i: 0, stato: s, traccia: [s.casella], esito: '', timer: null };
  muovi(s, true);
  $('robot').getBoundingClientRect();   // la posizione di partenza vale subito, prima del primo movimento
  dici('');
  return true;
}
function nomeIstruzione(k) {
  const q = corsa.v[k], p = svelato ? lab.programma : programma;
  let num = q.dove[0] + 1;
  p.slice(0, q.dove[0]).forEach(x => { if (x.corpo) num += x.corpo.length; });
  if (q.dove.length > 1) num += q.dove[1] + 1;
  return num + ', «' + NOMI[q.op] + '»' + (q.giro ? ', ripetizione ' + q.giro : '');
}
function unPasso() {
  const prima = corsa.stato, r = R.passo(lab, prima, corsa.v[corsa.i].op);
  corsa.i++;
  corsa.stato = r.stato; corsa.esito = r.esito || (corsa.i >= corsa.v.length ? 'finito' : '');
  if (r.stato.casella !== prima.casella) corsa.traccia.push(r.stato.casella);
  muovi(r.stato);
  if (corsa.esito) arrivo(); else dici('Istruzione ' + nomeIstruzione(corsa.i - 1) + (r.stato.batteria && !prima.batteria ? '. Batteria presa!' : '.'));
}
function arrivo() {
  fermaTimer();
  const e = corsa.esito;
  if (e === 'uscita') { dici('Il robot è arrivato all\'uscita.'); if (!finito) concludi(true); }
  else if (e === 'muro') dici('Il robot si è fermato davanti a un muro, all\'istruzione ' + nomeIstruzione(corsa.i - 1) + '. Che cosa cambieresti?');
  else if (e === 'senza-batteria') dici('Il robot è all\'uscita, ma gli manca la batteria. Come può passare a prenderla?');
  else dici('Le istruzioni sono finite e il robot aspetta qui. Che cosa deve fare adesso?');
  disegnaProgramma(); salva();
}
function avvia() {
  if (corsa && corsa.timer) { fermaTimer(); dici('Robot in pausa. «Avvia» riparte da qui.'); disegnaProgramma(); return; }
  if (!prepara()) return;
  mostraMappa();
  const batti = function () {
    corsa.timer = null;
    unPasso();
    if (!corsa.esito) { corsa.timer = setTimeout(batti, RITMO); evidenzia(); }
  };
  corsa.timer = setTimeout(batti, 150);
  disegnaProgramma();
}
function passoSingolo() {
  fermaTimer();
  if (!prepara()) return;
  mostraMappa();
  unPasso();
  disegnaProgramma();
}

/* ---------- Tastiera ---------- */
document.querySelector('.game-col').addEventListener('keydown', function (ev) {
  if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.target.closest('input, select')) return;
  const op = { ArrowUp: 'A', ArrowLeft: 'S', ArrowRight: 'D', r: 'R', R: 'R' }[ev.key];
  if (op) aggiungi(op);
  else if (ev.key === 'Backspace') togli();
  else if (ev.key === 'Enter' && ev.target === mappa) avvia();
  else return;
  ev.preventDefault();
});

/* ---------- Pulsanti ----------
   Quando un pulsante delle zone comuni non si può usare lo decide e lo spiega actions-zone.js: il clic non arriva qui. */
function annulla() {
  const m = mosse.pop();
  if (!m || finito) return;
  fermaTimer(); corsa = null;
  programma = m.programma; cursore = m.cursore; passoAiuto = 0; faro = meta = cerchio = null;
  zitto(); dici('');
  tutto();
}
/* Il gruppo più utile della soluzione, a parole. */
function pezzoCheSiRipete() {
  const g = lab.programma.filter(x => x.corpo && x.corpo.length > 1).sort((a, b) => b.volte * b.corpo.length - a.volte * a.corpo.length)[0];
  return g ? g.volte + ' volte «' + g.corpo.map(x => NOMI[x]).join(', ') + '»' : '';
}
/* Tre aiuti, ognuno più esplicito del precedente. */
function aiuto() {
  if (finito) return;
  fermaTimer(); corsa = null; dici('');
  const a = R.analizza(lab, programma), nulla = !R.srotola(programma).length;
  aiutato = true; passoAiuto = Math.min(passoAiuto + 1, 3);
  let testo;
  if (a.arrivato) testo = 'questo programma porta il robot all\'uscita: premi «Avvia».';
  else if (passoAiuto === 1) {
    testo = nulla ? 'il programma è ancora vuoto. Mettiti al posto del robot: per prendere la strada giusta va avanti o prima deve girarsi?'
      : a.bene ? 'fin qui va bene: il robot è sulla strada giusta, ma le istruzioni non bastano ancora.'
               : 'a un certo punto il robot esce dalla strada giusta. Con «Un passo» puoi scoprire dove.';
  } else if (passoAiuto === 2) {
    if (a.bene) { cerchio = a.curva; testo = a.curva === lab.uscita ? 'il robot può andare dritto fino all\'uscita, nel cerchio tratteggiato.' : 'il robot deve arrivare fino al cerchio tratteggiato: lì cambia direzione. Da che parte?'; }
    else { faro = a.dove; testo = 'guarda l\'istruzione evidenziata: è quella che porta il robot fuori strada. Che cosa serve al suo posto, o prima?'; }
  } else {
    meta = a.casella; faro = a.dove; cerchio = null;
    testo = 'quando il robot è nella casella colorata, l\'istruzione che serve è «' + NOMI[a.prossima] + '».';
    const p = lab.spazio && pezzoCheSiRipete();
    if (p) testo += ' Per stare nello spazio, questo pezzo si può ripetere: ' + p + '.';
  }
  di('info', 'Aiuto ' + passoAiuto + ': ' + testo + (passoAiuto < 3 && !a.arrivato ? ' Se ti serve di più, premi di nuovo «Fornisci aiuto».' : ''));
  tutto();
}
function chiediSoluzione() {
  if (finito) return;
  const box = document.createElement('div');
  box.className = 'stack';
  box.innerHTML = '<p>Vuoi vedere una soluzione? Questo schema finisce qui e non conta come risolto. Con «Ricomincia» potrai riprovarlo; se preferisci, continua a provare.</p>' +
    '<div class="row"><button type="button" class="btn btn--primary">Continuo a provare</button><button type="button" class="btn">Sì, mostra la soluzione</button></div>';
  const d = LL.ui.dialog('Mostra la soluzione', box), [no, si] = box.querySelectorAll('button');
  no.addEventListener('click', () => d.close());
  si.addEventListener('click', function () {
    d.close(); fermaTimer(); corsa = null; dici('');
    svelato = aiutato = true; LL.actions.solution(true); concludi(false); tutto();
  });
}

$('btn-run').addEventListener('click', avvia);
$('btn-step').addEventListener('click', passoSingolo);
$('btn-del').addEventListener('click', togli);
$('btn-undo').addEventListener('click', annulla);
$('btn-restart').addEventListener('click', ricomincia);
$('btn-hint').addEventListener('click', aiuto);
$('btn-reveal').addEventListener('click', chiediSoluzione);
$('btn-new').addEventListener('click', () => apri(lab.grado, aCaso()));
$('modulo').addEventListener('submit', ev => {
  ev.preventDefault();
  const n = Number($('numero').value.trim());
  if (numeroValido(n)) apri(lab.grado, n);
  else di('info', 'Scrivi un numero intero da 1 a ' + R.MAX_NUMERO + '.');
});

/* ---------- Avvio ---------- */
$('level').innerHTML = Object.keys(R.GRADI).map(g => `<option value="${g}">${R.GRADI[g].nome}</option>`).join('');
$('level').addEventListener('change', () => apri($('level').value, aCaso()));
function riga() { LL.sessionUI.renderLine($('progress')); }
LL.session.mountPanel($('pane-ses'));
document.addEventListener('logicalab:session', riga);
riga();

const salvato = leggi();
if (salvato) apri(salvato.level, salvato.numero, salvato); else apri('passeggiata', aCaso());
})();
