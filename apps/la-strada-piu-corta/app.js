/* La strada più corta – interfaccia: strade trovate, scelta della più corta, domanda finale, aiuti. La logica è in shared/js/corta.js,
   disegno e gesti sulla mappa in shared/js/mappa-traccia.js.
   Sessione, gradi suggeriti, tessere, zona dei pulsanti e Resoconto sono nel codice comune (shared/core): qui si chiamano solo
   session.record(), progress.saveGame() e actions.solution(). */
(function () {
'use strict';

const L = window.Labirinto, C = window.Corta, $ = id => document.getElementById(id), mappa = $('mappa');
const LL = window.LogicaLab, APP_ID = document.body.dataset.app;
const APP = LL.apps.filter(a => a.id === APP_ID)[0];
const fb = $('feedback'), vuoto = $('side-empty'), stato = $('stato'), riquadro = $('domanda');

/* trovate = strade arrivate all'uscita, nell'ordine; restano anche dopo «Annulla».
   quesito = la domanda finale (vedi corta.js), null finché non si è scelta la strada più corta.
   mosse = stati precedenti, per «Annulla»; passoAiuto = quanti aiuti (0-3) dall'ultima mossa;
   aiutato = almeno un aiuto in questo schema; registrato = già contato nella sessione */
let lab, percorso, trovate, quesito, segni, mosse, finito, svelato, passoAiuto, aiutato, registrato, faro, meta;

function lunga(s) { return C.passi(lab, s); }
function quanti(n) { return n + (n === 1 ? ' passo' : ' passi'); }
function indice(s) { const k = s.join(); return trovate.findIndex(t => t.join() === k); }
function completa() { return percorso.at(-1) === lab.uscita; }
function invito() {
  return 'All\'uscita si arriva per più strade. Provane almeno due e confronta i passi: qual è la più corta?' +
    (lab.fango.length ? ' Attenzione al fango: entrarci vale ' + C.FANGO + ' passi.' : '');
}

/* ---------- Schema e salvataggio ---------- */
function apri(grado, numero, salvato) {
  lab = salvato ? salvato.lab : C.crea(grado, numero);
  percorso = [lab.entrata]; trovate = []; quesito = null; segni = new Set(); mosse = [];
  finito = svelato = aiutato = registrato = false; passoAiuto = 0; faro = meta = null;
  if (salvato) {
    percorso = salvato.percorso; trovate = salvato.trovate; segni = new Set(salvato.segni); mosse = salvato.history;
    svelato = !!salvato.svelato; aiutato = !!salvato.helped; registrato = !!salvato.recorded; passoAiuto = salvato.hintStep || 0;
    finito = !!salvato.finished;
    if (salvato.motiva) quesito = C.domanda(lab, trovate);
  }
  $('level').value = grado; $('numero').value = numero;
  vuoto.textContent = invito();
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
    level: lab.grado, numero: lab.numero, percorso, trovate, motiva: !!quesito, segni: [...segni], svelato,
    history: mosse, finished: finito, hintStep: passoAiuto, helped: aiutato, recorded: registrato
  });
}
function leggi() {
  try {
    const s = LL.progress.loadGame(APP_ID);
    if (!s || !C.GRADI[s.level] || !numeroValido(s.numero)) return null;
    const l = C.crea(s.level, s.numero), caselle = v => Array.isArray(v) && v.every(c => Number.isInteger(c) && c >= 0 && c < l.n * l.n);
    const buono = C.valida(l, s.percorso) && caselle(s.segni) &&
      s.trovate.every(t => C.valida(l, t) && t.at(-1) === l.uscita) &&
      s.history.every(m => C.valida(l, m.percorso) && caselle(m.segni));
    return buono ? Object.assign({}, s, { lab: l }) : null;
  } catch (e) { return null; }
}
/* Lo schema è concluso: si conta nella sessione, una volta sola. */
function concludi(risolto) {
  finito = true; faro = meta = null;
  if (!registrato) {
    registrato = true;
    LL.progress.record(APP_ID, risolto);
    LL.session.record({ app: APP_ID, appTitle: APP.title, level: C.GRADI[lab.grado].nome, solved: risolto, helped: aiutato });
  }
  fine();
}
function numeroValido(n) { return Number.isInteger(n) && n >= 1 && n <= C.MAX_NUMERO; }
function aCaso() { return 1 + Math.floor(Math.random() * C.MAX_NUMERO); }

/* ---------- Messaggi ----------
   Quello che succede mentre si traccia si legge sotto la mappa (#stato), così sul telefono la pagina non scorre via dal labirinto.
   Aiuti e conclusione vanno nel riquadro comune (#feedback). I messaggi aspettano la fine del gesto (vedi mappa-traccia.js). */
function dici(testo) { stato.textContent = testo; }
function di(tipo, html) { traccia.quando(() => { fb.className = 'feedback feedback--' + tipo; fb.innerHTML = html; fb.hidden = false; vuoto.hidden = true; }); }
function zitto() { traccia.quando(() => { if (!fb.hidden) { fb.hidden = true; fb.innerHTML = ''; } vuoto.hidden = false; }); }
function fine() {
  const p = lunga(lab.soluzione);
  if (svelato) {
    const m = Math.min(...trovate.map(lunga));
    di('info feedback--fine', '<strong>Ecco la strada più corta</strong>: è la linea tratteggiata, ' + quanti(p) + '. ' +
      (m === p ? 'L\'avevi già trovata.' : trovate.length ? 'La più corta che hai trovato ne fa ' + m + ': dove si separano?' : 'Confrontala con la tua linea: dove si separano?'));
    return;
  }
  di('ok', '<strong>È la strada più corta: ' + quanti(p) + '!</strong> Tra i due cerchi il tuo tratto ne fa ' + quesito.mia + ', quello tratteggiato ' + quesito.sua +
    ': da lì si allunga di ' + quanti(quesito.giusta) + '. Anche tutte le altre strade sono più lunghe. Se ti va, spiega a un compagno come hai scelto quali confrontare.');
}

/* ---------- Disegno ---------- */
function disegnaMappa() {
  traccia.disegna({
    percorso, segni, faro, meta, cambio: null, puntini: null, soluzione: svelato ? lab.soluzione : null,
    sotto: (x, y) => lab.fango.map(c => {
      const X = x(c) - .5, Y = y(c) - .5;
      return `<rect x="${X}" y="${Y}" width="1" height="1" fill="var(--line)"/>` +
        [.62, .84].map(d => `<path d="M${X + .12} ${Y + d}q.095 -.13 .19 0t.19 0t.19 0t.19 0" fill="none" stroke="var(--text-soft)" stroke-width=".05" stroke-linecap="round"/>`).join('');
    }).join(''),
    sopra: (x, y, linea) => lab.fango.map(c => `<text x="${x(c) - .4}" y="${y(c) - .13}" font-size=".32" style="fill:var(--text)">${C.FANGO}</text>`).join('') +
      (!quesito || svelato ? '' : `<path d="${linea(quesito.tratto)}" fill="none" stroke="var(--hint)" stroke-width=".18" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray=".2 .28"/>` +
        [quesito.da, quesito.al].map(c => `<circle cx="${x(c)}" cy="${y(c)}" r=".38" fill="var(--surface)" stroke="var(--hint)" stroke-width=".11"/>`).join(''))
  });
  mappa.setAttribute('data-finito', finito);
  $('passi').textContent = 'Passi: ' + lunga(percorso);
}
function disegnaStrade() {
  const box = $('strade'), qui = completa() ? indice(percorso) : -1, a = document.activeElement, fuoco = a && box.contains(a) ? a.dataset.k : null;
  box.innerHTML = trovate.map((s, k) => `<button type="button" class="btn" data-k="${k}" aria-pressed="${k === qui}">Strada ${k + 1}: ${quanti(lunga(s))}</button>`).join('') ||
    '<p>Ancora nessuna: porta la linea fino all\'uscita.</p>';
  if (fuoco) box.querySelector(`[data-k="${fuoco}"]`).focus({ preventScroll: true });
  $('scelta').hidden = !!quesito && !finito;
  $('btn-corta').hidden = finito;
  $('btn-altra').hidden = finito || !!quesito;
}
function disegnaDomanda(avviso) {
  riquadro.hidden = !quesito || finito;
  if (riquadro.hidden) { riquadro.innerHTML = ''; return; }
  const inizio = quesito.da === lab.entrata ? 'dall\'entrata' : 'dal primo cerchio', arrivo = quesito.al === lab.uscita ? 'all\'uscita' : 'al secondo';
  riquadro.innerHTML = '<h2 id="titolo-domanda">Sì, è la più corta. Perché?</h2>' +
    '<p>Un compagno propone di passare per il tratto tratteggiato, ' + inizio + ' ' + arrivo + '. Quanti passi in più farebbe rispetto a te?</p>' +
    '<div class="row">' + quesito.scelte.map(n => `<button type="button" class="btn" data-n="${n}">${n}</button>`).join('') + '</div>' +
    '<p role="status">' + (avviso || '') + '</p>';
}
function tutto() { disegnaMappa(); disegnaStrade(); disegnaDomanda(); salva(); }

/* ---------- Mosse ---------- */
function ricorda() { mosse.push({ percorso: percorso.slice(), segni: [...segni] }); if (mosse.length > 60) mosse.shift(); }
/* Dopo ogni mossa gli aiuti ripartono dal primo. */
function mossa() { passoAiuto = 0; zitto(); }
/* Un passo verso la casella c: allunga la linea, oppure la accorcia se si ripassa. All'uscita la strada si salva e il gesto finisce. */
function passo(c) {
  const testa = percorso.at(-1);
  if (finito || quesito || c === testa || !lab.aperte[testa].includes(c)) return false;
  if (percorso.at(-2) === c) percorso.pop();
  else if (testa === lab.uscita) return false;
  else if (percorso.includes(c)) { dici('Di lì sei già passato: tornare sui propri passi allunga la strada. Per cambiare, torna indietro sulla linea.'); return false; }
  else percorso.push(c);
  if (c === faro) faro = null;
  if (c === meta) meta = null;
  mossa(); dici('');
  if (c !== lab.uscita) return true;
  const k = indice(percorso);
  faro = meta = null;
  if (k >= 0) dici('Questa strada l\'avevi già trovata: è la ' + (k + 1) + '.');
  else {
    trovate.push(percorso.slice());
    dici('Strada ' + trovate.length + ' trovata: ' + quanti(lunga(percorso)) + '. ' + (trovate.length === 1 ? 'Ce n\'è una più corta? Provane un\'altra.' : 'È la più corta?'));
  }
  return 'stop';
}
function mostraStrada(s) {
  if (s.join() === percorso.join()) return;
  ricorda(); percorso = s.slice(); faro = meta = null;
  mossa(); dici(''); tutto();
}
function segna(c) {
  if (finito) return;
  if (quesito) { dici('Prima rispondi alla domanda. Se vuoi tornare a tracciare, premi «Annulla».'); return; }
  ricorda();
  if (!segni.delete(c)) segni.add(c);
  tutto();
}

const traccia = window.MappaTraccia.crea(mappa, $('voce'), {
  lab: () => lab, percorso: () => percorso, fermo: () => finito || !!quesito, ricorda, passo, disegna: tutto, tocca: segna,
  accorcia: c => { percorso.length = percorso.indexOf(c) + 1; },
  lontano: () => dici('Per tracciare, parti dal punto blu o da un punto della tua strada.'),
  dopo: function (utile) {
    const prima = mosse.at(-1);
    if (utile && prima && prima.percorso.join() === percorso.join() && prima.segni.join() === [...segni].join()) { mosse.pop(); salva(); }   // gesto senza effetto
  },
  nota: c => (lab.fango.includes(c) ? ', nel fango' : '') + '. Passi: ' + lunga(percorso)
});

/* ---------- Scegliere e motivare ---------- */
function dichiara() {
  if (finito || quesito) return;
  if (!completa()) { dici(trovate.length ? 'Quale? Tocca una delle strade che hai trovato, oppure porta la linea fino all\'uscita.' : 'Prima porta la linea fino all\'uscita.'); return; }
  if (trovate.length < 2) { dici('Hai trovato una strada sola: per dire che è la più corta serve un confronto. Provane almeno un\'altra.'); return; }
  const p = lunga(percorso), k = trovate.findIndex(s => lunga(s) < p);
  if (k >= 0) { dici('Questa fa ' + quanti(p) + '. Guarda la strada ' + (k + 1) + ': quanti ne fa?'); return; }
  if (indice(percorso) !== indice(lab.soluzione)) { dici('È la più corta che hai trovato finora, ma ce n\'è un\'altra ancora più corta. Quale tratto potresti accorciare?'); return; }
  ricorda();
  quesito = C.domanda(lab, trovate); faro = meta = null;
  mossa(); dici(''); tutto();
  riquadro.querySelector('button').focus({ preventScroll: true });
  riquadro.scrollIntoView({ block: 'nearest' });
}
function rispondi(n) {
  if (finito || !quesito) return;
  if (n !== quesito.giusta) {
    disegnaDomanda('Con ' + n + ' i conti non tornano. Conta i passi dei due tratti, da un cerchio all\'altro, e fai la differenza.');
    riquadro.querySelector(`[data-n="${n}"]`).focus({ preventScroll: true });
    return;
  }
  concludi(true); tutto();
}

$('btn-corta').addEventListener('click', dichiara);
$('btn-altra').addEventListener('click', () => { mostraStrada([lab.entrata]); mappa.focus({ preventScroll: true }); });
$('strade').addEventListener('click', function (ev) {
  const b = ev.target.closest('[data-k]');
  if (b) mostraFinito(trovate[b.dataset.k]);
});
riquadro.addEventListener('click', function (ev) {
  const b = ev.target.closest('[data-n]');
  if (b) rispondi(Number(b.dataset.n));
});
/* A schema concluso le strade trovate si possono ancora riguardare, ma non è una mossa. */
function mostraFinito(s) {
  if (!finito) { mostraStrada(s); return; }
  percorso = s.slice(); tutto();
}

/* ---------- Pulsanti ----------
   Quando un pulsante delle zone comuni non si può usare lo decide e lo spiega actions-zone.js: il clic non arriva qui. */
function annulla() {
  const m = mosse.pop();
  if (!m || finito) return;
  percorso = m.percorso; segni = new Set(m.segni); quesito = null; faro = meta = null;
  mossa(); dici(''); tutto();
}
/* Tre aiuti, ognuno più esplicito del precedente. Durante la domanda finale riguardano i due tratti da contare. */
function aiuto() {
  if (finito) return;
  aiutato = true; passoAiuto = Math.min(passoAiuto + 1, 3); faro = meta = null;
  const k = indice(lab.soluzione), uno = passoAiuto === 1, due = passoAiuto === 2;
  let testo;
  if (quesito) {
    testo = uno ? 'fuori dai due cerchi le due strade sono uguali. Conta solo i passi da un cerchio all\'altro.' + (lab.fango.length ? ' Entrare nel fango vale ' + C.FANGO + '.' : '')
      : due ? 'da un cerchio all\'altro il tuo tratto fa ' + quanti(quesito.mia) + '. E quello tratteggiato?'
      : 'il tuo tratto fa ' + quanti(quesito.mia) + ', quello tratteggiato ' + quesito.sua + '. Quanti in più?';
  } else if (k >= 0 && trovate.length > 1) {
    testo = uno ? 'la strada più corta è già tra quelle che hai trovato. Confronta i passi.'
      : due ? 'è la strada ' + (k + 1) + '. Controlla: quanti passi fa rispetto alle altre?'
      : 'tocca la strada ' + (k + 1) + ' e premi «Questa è la più corta».';
  } else if (k >= 0) {
    const d = C.domanda(lab, trovate);
    if (!uno) faro = d.da;
    if (!uno && !due) meta = d.tratto[1];
    testo = uno ? 'hai trovato una strada sola. Per dire che è la più corta serve un confronto: cercane un\'altra.'
      : due ? 'il cerchio tratteggiato è un punto in cui puoi prendere un\'altra strada. Quale?'
      : 'dal punto cerchiato, vai verso la casella colorata e continua fino all\'uscita.';
  } else {
    const bene = L.vaBene(lab, percorso), d = L.direzione(lab, percorso);
    if (!uno) faro = d.bivio;
    if (!uno && !due) meta = d.casella;
    testo = uno ? 'la strada più corta fa ' + quanti(lunga(lab.soluzione)) + '.' + (percorso.length < 2 ? '' : bene ? ' La linea che stai tracciando va bene fin qui.' : ' La linea che hai tracciato a un certo punto la lascia. Dove?')
      : due ? (faro === null ? 'non ci sono altri bivi importanti: segui il corridoio.'
        : bene ? 'il cerchio tratteggiato è il prossimo bivio importante. Da che parte la strada è più corta?'
               : 'il cerchio tratteggiato è il punto in cui la tua linea lascia la strada più corta. Quale altro ramo puoi provare?')
      : faro === null ? 'la prossima casella è quella colorata.' : 'dal bivio cerchiato, vai verso la casella colorata.';
  }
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
  si.addEventListener('click', () => { d.close(); dici(''); svelato = aiutato = true; LL.actions.solution(true); concludi(false); tutto(); });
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
  else di('info', 'Scrivi un numero intero da 1 a ' + C.MAX_NUMERO + '.');
});

/* ---------- Avvio ---------- */
$('level').innerHTML = Object.keys(C.GRADI).map(g => `<option value="${g}">${C.GRADI[g].nome}</option>`).join('');
$('level').addEventListener('change', () => apri($('level').value, aCaso()));
function riga() { LL.sessionUI.renderLine($('progress')); }
LL.session.mountPanel($('pane-ses'));
document.addEventListener('logicalab:session', riga);
riga();

const salvato = leggi();
if (salvato) apri(salvato.level, salvato.numero, salvato); else apri('passeggiata', aCaso());
})();
