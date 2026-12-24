/* Dal labirinto alla mappa – interfaccia: segnare i punti, collegarli, rispondere alla domanda finale, aiuti.
   La logica è in shared/js/grafo.js. Sessione, gradi suggeriti, tessere, zona dei pulsanti e Resoconto sono nel nucleo comune:
   qui si chiamano solo session.record(), progress.saveGame() e actions.solution(). */
(function () {
'use strict';

const G = window.Grafo, $ = id => document.getElementById(id), svgLab = $('labirinto'), svgMappa = $('mappa');
const LL = window.LogicaLab, APP_ID = document.body.dataset.app;
const APP = LL.apps.filter(a => a.id === APP_ID)[0];
const fb = $('feedback'), vuoto = $('side-empty'), stato = $('stato'), voce = $('voce'), riquadro = $('domanda');

/* s = ciò che «Annulla» riporta indietro: fase ('punti', 'collegamenti', 'domanda'), punti segnati dallo studente,
   collegamenti fatti, presi = quanti punti ha già riconosciuto (Leggenda).
   mosse = stati precedenti; scelto = primo punto di un collegamento; cursore = casella per la tastiera;
   faro = punto o casella con il cerchio tratteggiato (aiuti); passoAiuto = quanti aiuti (0-3) dall'ultima mossa;
   aiutato = almeno un aiuto in questo schema; registrato = già contato nella sessione */
let lab, s, mosse, scelto, cursore, faro, finito, svelato, passoAiuto, aiutato, registrato;

function grado() { return G.GRADI[lab.grado]; }
function estremo(c) { return c === lab.entrata || c === lab.uscita; }
function daSegnare() { return lab.punti.filter(c => !estremo(c)); }
function quanti(n, uno, tanti) { return n + ' ' + (n === 1 ? uno : tanti); }
function partono(n) { return (n === 1 ? 'parte ' : 'partono ') + collegamenti(n); }
function collegamenti(n) { return quanti(n, 'collegamento', 'collegamenti'); }
function confronto() { return s.fase === 'punti' ? G.confronta(s.punti, daSegnare()) : G.confronta(s.fatti, lab.collegamenti); }
/* Leggenda, domanda finale: a sinistra la mappa dello studente, a destra quella ridisegnata. */
function riconosce() { return s.fase === 'domanda' && !!lab.altra && !svelato; }
function cercato() { return lab.cercati[s.presi]; }

/* ---------- Schema e salvataggio ---------- */
function apri(g, numero, salvato) {
  lab = salvato ? salvato.lab : G.crea(g, numero);
  s = salvato ? salvato.stato : { fase: 'punti', punti: [], fatti: [], presi: 0 };
  mosse = salvato ? salvato.history : [];
  finito = !!(salvato && salvato.finished); svelato = !!(salvato && salvato.svelato);
  aiutato = !!(salvato && salvato.helped); registrato = !!(salvato && salvato.recorded);
  passoAiuto = salvato && salvato.hintStep || 0;
  scelto = faro = null; cursore = lab.entrata;
  $('level').value = g; $('numero').value = numero;
  vuoto.textContent = 'Un labirinto ha tante caselle, ma solo in poche c\'è qualcosa da decidere. Quali?';
  dici('');
  if (finito) fine(); else zitto();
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
    level: lab.grado, numero: lab.numero, stato: s, svelato,
    history: mosse, finished: finito, hintStep: passoAiuto, helped: aiutato, recorded: registrato
  });
}
function leggi() {
  try {
    const v = LL.progress.loadGame(APP_ID);
    if (!v || !G.GRADI[v.level] || !numeroValido(v.numero)) return null;
    const l = G.crea(v.level, v.numero);
    const buono = x => ['punti', 'collegamenti', 'domanda'].includes(x.fase) && Number.isInteger(x.presi) && x.presi >= 0 && x.presi <= (l.cercati || []).length &&
      x.punti.every(c => Number.isInteger(c) && c >= 0 && c < l.n * l.n) && (x.fase === 'punti' || !G.confronta(x.punti, l.punti.filter(c => c !== l.entrata && c !== l.uscita)).mancano.length) &&
      x.fatti.every(k => { const e = G.estremi(k); return e.length === 2 && e.every(c => l.punti.includes(c)) && G.chiave(e[0], e[1]) === k; });
    return buono(v.stato) && v.history.every(buono) ? Object.assign({}, v, { lab: l }) : null;
  } catch (e) { return null; }
}
/* Lo schema è concluso: si conta nella sessione, una volta sola. */
function concludi(risolto) {
  finito = true; faro = scelto = null;
  if (!registrato) {
    registrato = true;
    LL.progress.record(APP_ID, risolto);
    LL.session.record({ app: APP_ID, appTitle: APP.title, level: grado().nome, solved: risolto, helped: aiutato });
  }
  fine();
}
function numeroValido(n) { return Number.isInteger(n) && n >= 1 && n <= G.MAX_NUMERO; }
function aCaso() { return 1 + Math.floor(Math.random() * G.MAX_NUMERO); }

/* ---------- Messaggi ----------
   Quello che succede mentre si lavora si legge sotto i disegni (#stato), così sul telefono la pagina non scorre via dal labirinto.
   Aiuti e conclusione vanno nel riquadro comune (#feedback). */
function dici(testo) { stato.textContent = testo; }
function di(tipo, html) { fb.className = 'feedback feedback--' + tipo; fb.innerHTML = html; fb.hidden = false; vuoto.hidden = true; }
function zitto() { if (!fb.hidden) { fb.hidden = true; fb.innerHTML = ''; } vuoto.hidden = false; }
function fine() {
  const conta = lab.n * lab.n + ' caselle sono diventate ' + lab.punti.length + ' punti e ' + collegamenti(lab.collegamenti.length);
  if (svelato) {
    di('info feedback--fine', '<strong>Ecco la mappa completa</strong>: ' + conta + '. Scegli un punto e segui i suoi corridoi nel labirinto: dove arrivano?');
    return;
  }
  di('ok', '<strong>La mappa funziona!</strong> ' + conta + (lab.altra
    ? '. Le due mappe sembrano diverse, ma sono la stessa: i collegamenti non cambiano.'
    : ', e per andare dall\'entrata all\'uscita basta guardare quelli: ne servono ' + (lab.breve.length - 1) + '.') +
    ' Se ti va, spiega a un compagno che cosa hai tolto dal labirinto e che cosa hai tenuto.');
}

/* ---------- Disegno ---------- */
/* Una linea tra due punti: dritta se si può, curva se passerebbe sopra un altro punto. `posti` = coordinate dei punti. */
function curva(posti, a, b) {
  const [ax, ay] = posti[a], [bx, by] = posti[b], dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy);
  const altri = Object.keys(posti).map(Number).filter(p => p !== a && p !== b).map(p => posti[p]);
  let scelta = null, spazio = -1;
  for (const o of [0, .8, -.8, 1.4, -1.4, 2, -2]) {
    const cx = (ax + bx) / 2 - dy / d * o, cy = (ay + by) / 2 + dx / d * o;
    let m = Infinity;
    for (let t = .05; t < 1; t += .05) {
      const x = (1 - t) * (1 - t) * ax + 2 * t * (1 - t) * cx + t * t * bx, y = (1 - t) * (1 - t) * ay + 2 * t * (1 - t) * cy + t * t * by;
      altri.forEach(p => { m = Math.min(m, Math.hypot(p[0] - x, p[1] - y)); });
    }
    if (m > spazio + .02) { spazio = m; scelta = `M${ax} ${ay}Q${cx} ${cy} ${bx} ${by}`; }
    if (m > .45) break;
  }
  return scelta;
}
function punto(x, y, nome, o) {
  const colore = o.estremo ? '--ok-text' : '--brand';
  return (o.faro ? `<circle cx="${x}" cy="${y}" r=".47" fill="var(--hint-soft)" stroke="var(--hint)" stroke-width=".07" stroke-dasharray=".14 .1"/>` : '') +
    `<circle class="anello" cx="${x}" cy="${y}" r=".32" fill="var(${o.scelto ? colore : o.estremo ? '--ok-soft' : '--brand-soft'})" stroke="var(${colore})" stroke-width=".07"/>` +
    (nome ? `<text x="${x}" y="${y + .125}" font-size=".36" text-anchor="middle" fill="var(${o.scelto ? '--surface' : '--text'})">${nome}</text>` : '');
}
function disegnaLabirinto() {
  const n = lab.n, X = c => c % n + .5, Y = c => Math.floor(c / n) + .5;
  const linea = v => v.map((c, i) => (i ? 'L' : 'M') + X(c) + ' ' + Y(c)).join('');
  let muri = '';
  for (let c = 0; c < n * n; c++) {
    const k = c % n, r = Math.floor(c / n);
    if (k < n - 1 && !lab.aperte[c].includes(c + 1)) muri += `M${k + 1} ${r}v1`;
    if (r < n - 1 && !lab.aperte[c].includes(c + n)) muri += `M${k} ${r + 1}h1`;
  }
  const e = lab.entrata, u = lab.uscita % n;
  muri += `M${e} 0H0V${n}H${u}M${u + 1} ${n}H${n}V0H${e + 1}`;
  const nomi = s.fase !== 'punti', punti = [lab.entrata, lab.uscita].concat(s.punti);
  let d = `<rect width="${n}" height="${n}" fill="var(--surface)"/>`;
  if (grado().corridoi || finito) s.fatti.filter(k => lab.via[k]).forEach(k => {
    d += `<path d="${linea(lab.via[k])}" fill="none" stroke="var(--brand-line)" stroke-width=".26" stroke-linecap="round" stroke-linejoin="round"/>`;
  });
  if (faro !== null && !punti.includes(faro)) d += `<circle cx="${X(faro)}" cy="${Y(faro)}" r=".44" fill="var(--hint-soft)" stroke="var(--hint)" stroke-width=".07" stroke-dasharray=".14 .1"/>`;
  d += `<path d="${muri}" fill="none" stroke="var(--text)" stroke-width=".09" stroke-linecap="round"/>`;
  punti.forEach(c => { d += punto(X(c), Y(c), nomi ? lab.nomi[c] : estremo(c) ? lab.nomi[c] : '', { estremo: estremo(c), scelto: c === scelto, faro: c === faro }); });
  d += `<rect class="cursore" x="${X(cursore) - .42}" y="${Y(cursore) - .42}" width=".84" height=".84" rx=".12" fill="none" stroke="var(--focus)" stroke-width=".07"/>`;
  svgLab.setAttribute('viewBox', `-.1 -.1 ${n + .2} ${n + .2}`);
  svgLab.innerHTML = d;
}
/* La mappa: solo punti e linee. `nomi` dice quali punti hanno il nome; `tocca` se i punti sono pulsanti anche per la tastiera. */
function disegnaMappa(posti, larga, alta, linee, nomi, tocca) {
  const fila = Object.keys(posti).map(Number);
  return { viewBox: `-.1 -.1 ${larga + .2} ${alta + .2}`,
    html: linee.map(k => { const e = G.estremi(k); return `<path d="${curva(posti, e[0], e[1])}" fill="none" stroke="var(--text-soft)" stroke-width=".08" stroke-linecap="round"/>`; }).join('') +
      fila.map((p, i) => {
        const nome = nomi(p), [x, y] = posti[p];
        const detto = tocca ? ` tabindex="0" role="button" aria-label="${nome ? 'Punto ' + nome : 'Punto senza nome ' + (i + 1)}, collegato con ${G.vicini(lab, p).map(q => nomi(q) || 'il ' + (fila.indexOf(q) + 1)).join(', ')}"` : '';
        return `<g data-p="${p}"${detto}><circle cx="${x}" cy="${y}" r=".5" fill="transparent"/>${punto(x, y, nome, { estremo: estremo(p), scelto: p === scelto, faro: p === faro })}</g>`;
      }).join('') };
}
function mettiMappa(svg, m) { svg.setAttribute('viewBox', m.viewBox); svg.innerHTML = m.html; }
function disegni() {
  const n = lab.n, posti = {};
  [lab.entrata, lab.uscita].concat(s.punti).sort((a, b) => a - b).forEach(c => { posti[c] = [c % n + .5, Math.floor(c / n) + .5]; });
  const mia = disegnaMappa(posti, n, n, s.fatti, p => (s.fase === 'punti' && !estremo(p) ? '' : lab.nomi[p]), false);
  const altra = s.fase === 'domanda' && lab.altra && !svelato, sfida = riconosce() && !finito;
  if (sfida) mettiMappa(svgLab, mia); else disegnaLabirinto();
  const a = document.activeElement, fuoco = a && svgMappa.contains(a) ? a.dataset.p : null;
  if (altra) {
    const nomi = p => (finito || estremo(p) || lab.cercati.slice(0, s.presi).includes(p) ? lab.nomi[p] : '');
    mettiMappa(svgMappa, disegnaMappa(lab.altra.posti, lab.altra.larga, lab.altra.alta, lab.collegamenti, nomi, sfida));
    if (fuoco && sfida) svgMappa.querySelector(`[data-p="${fuoco}"]`).focus({ preventScroll: true });
  } else mettiMappa(svgMappa, mia);
  svgLab.dataset.fase = finito ? 'fine' : s.fase;
  $('titolo-sinistra').textContent = sfida ? 'La tua mappa' : 'Il labirinto';
  $('titolo-destra').textContent = sfida ? 'Mappa del compagno: dov\'è ' + lab.nomi[cercato()] + '?' : altra ? 'La mappa del compagno' : 'La mappa';
  $('coppia').classList.toggle('coppia--altra', altra);
}
function disegnaDomanda() {
  riquadro.hidden = s.fase !== 'domanda' || finito;
  if (riquadro.hidden) { riquadro.innerHTML = ''; return; }
  if (lab.altra) {
    riquadro.innerHTML = '<h2 id="titolo-domanda">La mappa è giusta. Dov\'è il punto ' + lab.nomi[cercato()] + '?</h2>' +
      '<p>Un compagno ha disegnato la mappa dello stesso labirinto in un altro modo. Tocca il punto ' + lab.nomi[cercato()] + ' sulla sua (' + (s.presi + 1) + ' di ' + lab.cercati.length + ').</p>';
    return;
  }
  riquadro.innerHTML = '<h2 id="titolo-domanda">La mappa è giusta. Ora usala.</h2>' +
    '<p>Guarda solo la mappa: quanti collegamenti servono, come minimo, per andare da E a U?</p>' +
    '<div class="row">' + G.domanda(lab).scelte.map(n => `<button type="button" class="btn" data-n="${n}">${n}</button>`).join('') + '</div>';
}
function disegnaFase() {
  $('fase').hidden = finito || s.fase === 'domanda';
  $('consegna').innerHTML = s.fase === 'punti'
    ? '<strong>1. Segna i punti.</strong> Tocca nel labirinto i bivi e i vicoli ciechi. Segnati: ' + s.punti.length + '.'
    : '<strong>2. Collega i punti.</strong> Tocca due punti uniti da un corridoio. Collegamenti: ' + s.fatti.length + '.';
  $('btn-pronto').textContent = s.fase === 'punti' ? 'Ho segnato tutti i punti' : 'La mappa è completa';
}
function tutto() { disegni(); disegnaDomanda(); disegnaFase(); salva(); }

/* ---------- Mosse ---------- */
function ricorda() { mosse.push(JSON.parse(JSON.stringify(s))); if (mosse.length > 80) mosse.shift(); }
/* Dopo ogni mossa gli aiuti ripartono dal primo. */
function mossa() { passoAiuto = 0; faro = null; zitto(); }
function cambia(elenco, x) { const i = elenco.indexOf(x); if (i < 0) elenco.push(x); else elenco.splice(i, 1); return i < 0; }

function segna(c) {
  if (estremo(c)) { dici('L\'entrata e l\'uscita sono già segnate.'); return; }
  ricorda();
  cambia(s.punti, c);
  mossa(); dici(''); tutto();
}
function collega(a, b) {
  const k = G.chiave(a, b), nomi = lab.nomi[a] + ' e ' + lab.nomi[b];
  ricorda();
  const messo = cambia(s.fatti, k);
  scelto = null; mossa();
  dici(!messo ? 'Tolto il collegamento tra ' + nomi + '.'
    : grado().corridoi && !lab.via[k] ? 'Hai collegato ' + nomi + ', ma nel labirinto non si è colorato niente: c\'è un corridoio che li unisce senza passare da altri punti?'
    : 'Hai collegato ' + nomi + '.');
  tutto();
}
/* Il tocco su una casella (o su un punto della mappa) secondo la fase. */
function tocca(c) {
  if (finito) return;
  if (s.fase === 'punti') { segna(c); return; }
  if (s.fase !== 'collegamenti') return;
  if (!lab.punti.includes(c)) { dici('Qui non c\'è un punto: tocca un cerchio con la lettera.'); return; }
  if (scelto === null) { scelto = c; dici('Hai scelto ' + lab.nomi[c] + '. Con quale punto lo colleghi?'); disegni(); return; }
  if (scelto === c) { scelto = null; dici(''); disegni(); return; }
  collega(scelto, c);
}
function riconosci(p) {
  if (finito || !riconosce()) return;
  const c = cercato(), nome = lab.nomi[c], qui = G.vicini(lab, p).length, la = G.vicini(lab, c).length;
  if (p !== c) {
    dici(estremo(p) ? 'Questa è già segnata: è ' + (p === lab.entrata ? 'l\'entrata' : 'l\'uscita') + '.'
      : lab.cercati.slice(0, s.presi).includes(p) ? 'Questo punto l\'hai già riconosciuto: è ' + lab.nomi[p] + '.'
      : qui !== la ? 'Da questo punto ' + partono(qui) + '. E da ' + nome + ', sulla tua mappa?'
      : 'Il numero di collegamenti torna, ma i vicini no. Con quali punti è collegato ' + nome + '?');
    return;
  }
  ricorda(); s.presi++; mossa();
  if (s.presi === lab.cercati.length) { dici(''); concludi(true); }
  else dici('Sì, è ' + nome + '. Ora cerca ' + lab.nomi[cercato()] + '.');
  tutto();
}

/* ---------- Controllare e rispondere ---------- */
function pronto() {
  if (finito || s.fase === 'domanda') return;
  const { troppi, mancano } = confronto(), v = [];
  if (s.fase === 'punti') {
    if (troppi.length) v.push('Almeno un punto è di troppo: sta in un corridoio, dove si può solo andare avanti o tornare indietro. Anche le curve sono corridoi.');
    const tipi = new Set(mancano.map(c => G.tipo(lab, c)));
    if (tipi.size) v.push('Manca ancora almeno ' + (tipi.size > 1 ? 'un bivio e un vicolo cieco' : tipi.has('bivio') ? 'un bivio: cerca le caselle da cui partono tre o più strade' : 'un vicolo cieco: cerca le caselle in cui la strada finisce') + '.');
  } else {
    if (troppi.length) v.push('Almeno un collegamento è di troppo: tra i due punti c\'è un muro, oppure si passa da un altro punto.');
    if (mancano.length) v.push('Manca almeno un collegamento: da ogni punto ne partono tanti quanti sono i suoi corridoi.');
  }
  if (v.length) { dici(v.join(' ')); return; }
  ricorda(); scelto = null; mossa();
  if (s.fase === 'punti') {
    s.fase = 'collegamenti';
    dici('Sono proprio questi: su ' + lab.n * lab.n + ' caselle ne contano ' + lab.punti.length + '. Ora ogni punto ha una lettera.');
  } else { s.fase = 'domanda'; dici(''); }
  tutto();
  if (s.fase === 'domanda') {
    const b = riquadro.querySelector('button') || svgMappa.querySelector('[data-p]');
    b.focus({ preventScroll: true });
    // in Leggenda si lavora sulle due mappe, negli altri gradi sui pulsanti della domanda
    if (lab.altra) $('board-wrap').scrollIntoView({ block: window.innerWidth > 860 ? 'nearest' : 'start' });
    else riquadro.scrollIntoView({ block: 'nearest' });
  }
}
function rispondi(n) {
  if (finito || s.fase !== 'domanda') return;
  const giusta = G.domanda(lab).giusta;
  if (n === giusta) { dici(''); concludi(true); tutto(); return; }
  dici(n < giusta ? 'Con ' + n + ' non si arriva ancora a U. Parti da E e conta una linea alla volta.'
    : !grado().anelli ? 'Sono meno di ' + n + ': conta le linee tra un punto e l\'altro, non i punti.'
    : 'Con ' + n + ' ci si può arrivare solo allungando: c\'è una via con meno collegamenti.');
}

/* ---------- Dito, mouse e tastiera ---------- */
function casella(ev) {
  const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(svgLab.getScreenCTM().inverse()), k = Math.floor(p.x), r = Math.floor(p.y);
  return k < 0 || r < 0 || k >= lab.n || r >= lab.n ? null : r * lab.n + k;
}
/* Trascinando da un punto a un altro si collegano; altrimenti conta la casella in cui il gesto è cominciato. */
let premuta = null;
svgLab.addEventListener('pointerdown', ev => {
  premuta = null;
  if (!ev.isPrimary || ev.button || finito || s.fase === 'domanda') return;
  premuta = casella(ev);
  if (s.fase === 'collegamenti') svgLab.setPointerCapture(ev.pointerId);
});
svgLab.addEventListener('pointerup', ev => {
  const a = premuta, b = casella(ev);
  premuta = null;
  if (a === null || finito) return;
  cursore = a;
  if (a === b) tocca(a);
  else if (s.fase === 'collegamenti' && b !== null && lab.punti.includes(a) && lab.punti.includes(b)) collega(a, b);
});
svgLab.addEventListener('pointercancel', () => { premuta = null; });
svgMappa.addEventListener('click', ev => {
  const g = ev.target.closest('[data-p]');
  if (!g || finito) return;
  const p = Number(g.dataset.p);
  if (s.fase === 'domanda') riconosci(p); else if (s.fase === 'collegamenti') tocca(p);
  else dici('In questa fase si lavora sul labirinto: tocca lì le caselle.');
});
svgMappa.addEventListener('keydown', ev => {
  const g = ev.target.closest('[data-p]');
  if (!g || (ev.key !== 'Enter' && ev.key !== ' ')) return;
  ev.preventDefault();
  riconosci(Number(g.dataset.p));
});
function racconta() {
  const n = lab.n, c = cursore, nome = estremo(c) || (s.fase !== 'punti' && lab.punti.includes(c)) ? lab.nomi[c] : '';
  const versi = lab.aperte[c].map(x => x === c - n ? 'su' : x === c + n ? 'giù' : x === c + 1 ? 'destra' : 'sinistra');
  voce.textContent = 'Riga ' + (Math.floor(c / n) + 1) + ', colonna ' + (c % n + 1) + (c === lab.entrata ? ', entrata' : c === lab.uscita ? ', uscita' : '') +
    (nome ? ', punto ' + nome : s.punti.includes(c) ? ', segnata' : '') + '. Aperto verso: ' + versi.join(', ') + '.';
}
svgLab.addEventListener('keydown', ev => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey || riconosce() && !finito) return;
  const n = lab.n, k = cursore % n, r = Math.floor(cursore / n);
  if (ev.key === ' ' || ev.key === 'Enter') { ev.preventDefault(); tocca(cursore); return; }
  const d = { ArrowUp: r > 0 && -n, ArrowDown: r < n - 1 && n, ArrowLeft: k > 0 && -1, ArrowRight: k < n - 1 && 1 }[ev.key];
  if (d === undefined) return;
  ev.preventDefault();
  if (d) { cursore += d; disegni(); racconta(); }
});
riquadro.addEventListener('click', ev => {
  const b = ev.target.closest('[data-n]');
  if (b) rispondi(Number(b.dataset.n));
});
$('btn-pronto').addEventListener('click', pronto);

/* ---------- Pulsanti ----------
   Quando un pulsante delle zone comuni non si può usare lo decide e lo spiega actions-zone.js: il clic non arriva qui. */
function annulla() {
  if (!mosse.length || finito) return;
  s = mosse.pop(); scelto = null;
  mossa(); dici(''); tutto();
}
/* Tre aiuti per ogni fase, ognuno più esplicito del precedente: quanti, dove guardare, che cosa fare. */
function aiutoPunti(passo) {
  const { troppi, mancano } = confronto(), tutti = daSegnare().map(c => G.tipo(lab, c));
  const bivi = tutti.filter(t => t === 'bivio').length;
  if (!troppi.length && !mancano.length) return 'i punti ci sono tutti: premi «Ho segnato tutti i punti».';
  if (passo === 1) return 'oltre a entrata e uscita, in questo labirinto ci sono ' + quanti(bivi, 'bivio', 'bivi') + ' e ' + quanti(tutti.length - bivi, 'vicolo cieco', 'vicoli ciechi') + '. Tu hai segnato ' + quanti(s.punti.length, 'casella', 'caselle') + '.';
  faro = troppi.length ? troppi[0] : mancano[0];
  if (passo === 2) return 'guarda la casella con il cerchio tratteggiato. Quante strade partono da lì?';
  return troppi.length ? 'la casella cerchiata è in un corridoio: togli il segno.' : 'la casella cerchiata è un ' + (G.tipo(lab, faro) === 'bivio' ? 'bivio' : 'vicolo cieco') + ': segnala.';
}
function aiutoCollegamenti(passo) {
  const { troppi, mancano } = confronto();
  if (!troppi.length && !mancano.length) return 'i collegamenti ci sono tutti: premi «La mappa è completa».';
  if (passo === 1) return 'la mappa completa ha ' + collegamenti(lab.collegamenti.length) + '. Tu ne hai messi ' + s.fatti.length + '.';
  const [a, b] = G.estremi(troppi.length ? troppi[0] : mancano[0]);
  faro = a;
  if (passo === 2) return 'controlla il punto ' + lab.nomi[a] + ', con il cerchio tratteggiato: segui ogni suo corridoio fino al primo punto che incontri.';
  return troppi.length ? 'tra ' + lab.nomi[a] + ' e ' + lab.nomi[b] + ' non c\'è un corridoio diretto: togli il collegamento.' : 'collega ' + lab.nomi[a] + ' con ' + lab.nomi[b] + '.';
}
function aiutoDomanda(passo) {
  if (!lab.altra) {
    const v = lab.breve;
    return passo === 1 ? 'parti da E e segui le linee fino a U. Il numero di caselle non conta, contano solo le linee.' + (grado().anelli ? ' Le vie sono più di una: confrontale.' : '')
      : passo === 2 ? 'una via con meno collegamenti possibile comincia da E e va a ' + lab.nomi[v[1]] + '.'
      : 'segui questa via e conta i passaggi: ' + v.map(p => lab.nomi[p]).join(', ') + '.';
  }
  const c = cercato(), nome = lab.nomi[c], v = G.vicini(lab, c);
  if (passo === 1) return 'non guardare la posizione. Da ' + nome + ' ' + partono(v.length) + ': quali punti senza lettera sulla mappa del compagno ne hanno altrettanti?';
  if (passo === 2) return 'per andare da E a ' + nome + ' servono come minimo ' + collegamenti(G.distanze(lab)[c]) + ', e ' + nome + ' è collegato con ' + v.map(p => lab.nomi[p]).join(', ') + '.';
  faro = c;
  return 'sulla mappa del compagno ' + nome + ' è il punto con il cerchio tratteggiato. Controlla i suoi collegamenti, poi toccalo.';
}
function aiuto() {
  if (finito) return;
  aiutato = true; passoAiuto = Math.min(passoAiuto + 1, 3); faro = null;
  const testo = (s.fase === 'punti' ? aiutoPunti : s.fase === 'collegamenti' ? aiutoCollegamenti : aiutoDomanda)(passoAiuto);
  di('info', 'Aiuto ' + passoAiuto + ': ' + testo + (passoAiuto < 3 ? ' Se ti serve di più, premi di nuovo «Fornisci aiuto».' : ''));
  tutto();
}
function chiediSoluzione() {
  if (finito) return;
  const box = document.createElement('div');
  box.className = 'stack';
  box.innerHTML = '<p>Vuoi vedere la soluzione? Questo schema finisce qui e non conta come risolto. Con «Ricomincia» potrai riprovarlo; se preferisci, continua a provare.</p>' +
    '<div class="row"><button type="button" class="btn btn--primary">Continuo a provare</button><button type="button" class="btn">Sì, mostra la soluzione</button></div>';
  const d = LL.ui.dialog('Mostra la soluzione', box), [no, si] = box.querySelectorAll('button');
  no.addEventListener('click', () => d.close());
  si.addEventListener('click', () => {
    d.close(); dici('');
    svelato = aiutato = true;
    s = { fase: 'domanda', punti: daSegnare(), fatti: lab.collegamenti.slice(), presi: 0 };
    LL.actions.solution(true); concludi(false); tutto();
  });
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
  else di('info', 'Scrivi un numero intero da 1 a ' + G.MAX_NUMERO + '.');
});

/* ---------- Avvio ---------- */
$('level').innerHTML = Object.keys(G.GRADI).map(g => `<option value="${g}">${G.GRADI[g].nome}</option>`).join('');
$('level').addEventListener('change', () => apri($('level').value, aCaso()));
function riga() { LL.sessionUI.renderLine($('progress')); }
LL.session.mountPanel($('pane-ses'));
document.addEventListener('logicalab:session', riga);
riga();

const salvato = leggi();
if (salvato) apri(salvato.level, salvato.numero, salvato); else apri('passeggiata', aCaso());
})();
