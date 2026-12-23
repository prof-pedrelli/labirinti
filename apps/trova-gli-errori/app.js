/* Trova gli errori – interfaccia: programma da correggere, esecuzione, aiuti. La logica è in shared/js/errori.js e robot.js,
   il disegno della mappa in shared/js/mappa-robot.js.
   Sessione, gradi suggeriti, tessere, zona dei pulsanti e Resoconto sono nel codice comune (shared/core): qui si chiamano solo
   session.record(), progress.saveGame() e actions.solution(). */
(function () {
'use strict';

const R = window.Robot, E = window.Errori, $ = id => document.getElementById(id), mappa = $('mappa');
const LL = window.LogicaLab, APP_ID = document.body.dataset.app;
const APP = LL.apps.filter(a => a.id === APP_ID)[0];
const fb = $('feedback'), vuoto = $('side-empty'), stato = $('stato'), pannello = $('correggi');
const { NOMI, icona } = window.MappaRobot, disegno = window.MappaRobot.crea(mappa, $('voce'));
const CORTI = { A: 'Avanti', S: 'Sinistra', D: 'Destra' };
const RITMO = 420;   // millisecondi tra un'istruzione e la successiva

/* cambi = correzioni fatte (vedi errori.js); scelto = posto da correggere, null = nessuno; mosse = stati precedenti, per «Annulla».
   corsa = esecuzione in corso o appena finita (null = robot alla partenza).
   passoAiuto = quanti aiuti (0-3) dall'ultima modifica; aiutato = almeno un aiuto in questo schema;
   registrato = già contato nella sessione; fari = posti indicati dagli aiuti */
let lab, posti, cambi, scelto, mosse, corsa, finito, svelato, passoAiuto, aiutato, registrato, fari;

function grado() { return E.GRADI[lab.grado]; }
function usate() { return Object.keys(cambi).length; }
function numero(dove) { return posti.findIndex(p => p.dove === dove) + 1; }
function quanti(n, uno, tanti) { return n + ' ' + (n === 1 ? uno : tanti); }

function invito() {
  return (grado().errori === 1 ? 'In questo programma c\'è un errore.' : 'In questo programma ci sono ' + grado().errori + ' errori.') +
    (lab.batteria !== null ? ' Il robot deve prendere la batteria e poi uscire.' : '') +
    ' Leggilo immaginando la strada, oppure guarda il robot un passo alla volta.';
}

/* ---------- Schema e salvataggio ---------- */
function apri(g, num, salvato) {
  fermaTimer();
  lab = E.crea(g, num); posti = E.elenco(lab.sbagliato);
  cambi = {}; scelto = null; mosse = []; corsa = null; fari = [];
  finito = svelato = aiutato = registrato = false; passoAiuto = 0;
  if (salvato && cambiValidi(salvato.cambi) && Array.isArray(salvato.history) && salvato.history.every(cambiValidi)) {
    cambi = salvato.cambi; mosse = salvato.history;
    svelato = !!salvato.svelato; aiutato = !!salvato.helped; registrato = !!salvato.recorded; passoAiuto = salvato.hintStep || 0;
    finito = !!salvato.finished;
  }
  $('level').value = g; $('numero').value = num;
  vuoto.textContent = invito();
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
    level: lab.grado, numero: lab.numero, cambi, svelato,
    history: mosse, finished: finito, hintStep: passoAiuto, helped: aiutato, recorded: registrato
  });
}
function cambiValidi(c) {
  return !!c && typeof c === 'object' && !Array.isArray(c) && Object.keys(c).length <= grado().errori && Object.keys(c).every(d => E.ammessa(lab, d, c[d]));
}
function leggi() {
  try {
    const s = LL.progress.loadGame(APP_ID);
    return s && E.GRADI[s.level] && numeroValido(s.numero) ? s : null;
  } catch (e) { return null; }
}
/* Lo schema è concluso: si conta nella sessione, una volta sola. */
function concludi(risolto) {
  finito = true; scelto = null; fari = [];
  if (!registrato) {
    registrato = true;
    LL.progress.record(APP_ID, risolto);
    LL.session.record({ app: APP_ID, appTitle: APP.title, level: grado().nome, solved: risolto, helped: aiutato });
  }
  fine();
}
function numeroValido(n) { return Number.isInteger(n) && n >= 1 && n <= E.MAX_NUMERO; }
function aCaso() { return 1 + Math.floor(Math.random() * E.MAX_NUMERO); }

/* ---------- Messaggi ----------
   Quello che succede al robot si legge sotto la mappa (#stato), così sul telefono la pagina non scorre via dal labirinto.
   Aiuti e conclusione vanno nel riquadro comune (#feedback). */
function dici(testo) { stato.textContent = testo; }
function di(tipo, html) { fb.className = 'feedback feedback--' + tipo; fb.innerHTML = html; fb.hidden = false; vuoto.hidden = true; }
function zitto() { if (!fb.hidden) { fb.hidden = true; fb.innerHTML = ''; } vuoto.hidden = false; }
function fine() {
  if (svelato) { di('info feedback--fine', '<strong>Ecco una soluzione</strong>: è scritta sotto il programma, con le correzioni tratteggiate. Premi «Avvia» per guardare il robot che la esegue.'); return; }
  di('ok', '<strong>Il robot è uscito!</strong> ' + (grado().errori === 1 ? 'Hai trovato e corretto l\'errore.' : 'Hai trovato e corretto tutti gli errori.') +
    ' Se ti va, racconta a un compagno come te ne sei accorto: leggendo il programma o guardando il robot?');
}

/* ---------- Disegno ---------- */
function disegnaMappa() {
  mappa.setAttribute('aria-label', 'Labirinto ' + lab.n + ' per ' + lab.n + '. Invio: avvia il programma.');
  disegno.disegna(lab, { meta: null, cerchio: null, via: svelato ? lab.via : null }, corsa ? corsa.stato : R.partenza(lab), corsa && corsa.traccia);
}
/* Il programma con le correzioni `c`. I numeri restano quelli del programma dato: un'istruzione aggiunta ha un «+». */
function scrivi(c) {
  const bottone = (dove, classe, voce, dentro, extra) => `<button type="button" class="istr ${classe}" data-dove="${dove}"${extra || ''} aria-label="${voce}">${dentro}</button>`;
  const num = n => `<small aria-hidden="true">${n}</small>`;
  const aggiunta = (dove, x) => x && x.t === 'dopo' ? bottone(dove, 'corretta', 'Aggiunta: ' + NOMI[x.op], num('+') + icona(x.op), ' data-aggiunta') : '';
  const istr = function (op, dove) {
    const x = c[dove], n = numero(dove);
    if (x && x.t === 'togli') return bottone(dove, 'corretta tolta', n + ': ' + NOMI[op] + ', tolta', num(n) + icona(op));
    const nuova = x && x.t === 'cambia' ? x.op : op;
    return bottone(dove, nuova === op ? '' : 'corretta', n + ': ' + NOMI[nuova] + (nuova === op ? '' : ', corretta'), num(n) + icona(nuova)) + aggiunta(dove, x);
  };
  return lab.sbagliato.map(function (y, i) {
    if (!y.corpo) return istr(y, '' + i);
    const x = c[i], volte = x && x.t === 'volte' ? x.n : y.volte, n = numero('' + i);
    return `<span class="gruppo" role="group" aria-label="Ripeti ${volte} volte">` +
      bottone(i, 'istr--testo' + (volte === y.volte ? '' : ' corretta'), n + ': ripeti ' + volte + ' volte' + (volte === y.volte ? '' : ', corretta'), num(n) + 'Ripeti <span class="volte">' + volte + ' ×</span>') +
      aggiunta(i, x) + y.corpo.map((op, j) => istr(op, i + ',' + j)).join('') + '</span>';
  }).join('');
}
function disegnaProgramma() {
  const box = $('programma'), a = document.activeElement, chiave = a && box.contains(a) ? a.dataset.dove : null;
  box.innerHTML = scrivi(cambi);
  box.classList.toggle('chiuso', finito);
  if (chiave) box.querySelector(`[data-dove="${chiave}"]`).focus({ preventScroll: true });
  $('riquadro-soluzione').hidden = !svelato;
  $('soluzione').innerHTML = svelato ? scrivi(lab.errori) : '';
  $('conto').textContent = 'Correzioni usate: ' + usate() + ' su ' + grado().errori;
  const auto = !!(corsa && corsa.timer);
  $('btn-run').innerHTML = auto ? '<span aria-hidden="true">■</span> Ferma' : '<span aria-hidden="true">▶</span> Avvia';
  $('btn-run').classList.toggle('btn--primary', !finito || svelato);
  evidenzia();
}
function evidenzia() {
  document.querySelectorAll('.istr').forEach(b => { b.classList.remove('in-corso', 'da-vedere', 'vicino', 'scelta'); b.removeAttribute('aria-pressed'); });
  const segna = function (box, dove, aggiunta, classe) {
    const v = [...box.querySelectorAll(`[data-dove="${dove}"]`)], b = v.find(x => ('aggiunta' in x.dataset) === aggiunta) || v[0];
    if (b) b.classList.add(classe);
    return b;
  };
  fari.forEach(d => segna($('programma'), d, false, fari.length > 1 ? 'vicino' : 'da-vedere'));
  if (scelto) segna($('programma'), scelto, false, 'scelta').setAttribute('aria-pressed', 'true');
  if (corsa && corsa.i > 0) { const q = corsa.v[corsa.i - 1]; segna($(svelato ? 'soluzione' : 'programma'), q.dove, q.aggiunta, corsa.esito === 'muro' ? 'da-vedere' : 'in-corso'); }
}
/* Che cosa si può fare con l'istruzione scelta. */
function disegnaPannello(avviso) {
  pannello.hidden = finito;
  if (finito) { pannello.innerHTML = ''; return; }
  const a = document.activeElement, fuoco = a && pannello.contains(a) ? a.dataset.fai : null;
  const nota = `<p role="status">${avviso || ''}</p>`;
  if (!scelto) { pannello.innerHTML = '<p>Tocca un\'istruzione del programma per correggerla.</p>' + nota; return; }
  const p = posti.find(x => x.dove === scelto), c = cambi[scelto], tipi = grado().tipi;
  const btn = (fai, testo, premuto) => `<button type="button" class="btn" data-fai="${fai}"${premuto === undefined ? '' : ` aria-pressed="${premuto}"`}>${testo}</button>`;
  const ops = (t, attuale) => E.OP.map(op => btn(t + op, icona(op) + CORTI[op], op === attuale)).join('');
  const riga = (nome, dentro) => `<div class="correggi__riga" role="group" aria-label="${nome}"><span>${nome}</span>${dentro}</div>`;
  let h = `<p class="correggi__titolo">Istruzione ${numero(scelto)}: ${p.volte ? 'ripeti ' + p.volte + ' volte' : '«' + NOMI[p.op] + '»'}</p>`;
  if (p.volte) h += riga('Quante volte', btn('meno', '−<span class="solo-voce">Una volta in meno</span>') + `<output>${c && c.t === 'volte' ? c.n : p.volte}</output>` + btn('piu', '+<span class="solo-voce">Una volta in più</span>'));
  else h += riga('Cambia in', ops('cambia', c ? (c.t === 'cambia' ? c.op : '') : p.op));
  if (tipi.includes('dopo')) h += riga(p.volte ? 'Aggiungi all\'inizio' : 'Aggiungi dopo', ops('dopo', c && c.t === 'dopo' ? c.op : ''));
  h += '<div class="row">' + (tipi.includes('togli') && !p.volte ? btn('togli', 'Togli l\'istruzione', !!c && c.t === 'togli') : '') + (c ? btn('comera', 'Com\'era prima') : '') + '</div>';
  pannello.innerHTML = h + nota;
  if (fuoco) (pannello.querySelector(`[data-fai="${fuoco}"]`) || pannello.querySelector('button')).focus({ preventScroll: true });
}
function tutto() { disegnaMappa(); disegnaProgramma(); disegnaPannello(); salva(); }

/* ---------- Correggere ---------- */
/* Ogni modifica riporta il robot alla partenza. */
function rimetti(nuovi) {
  fermaTimer(); corsa = null; cambi = nuovi;
  passoAiuto = 0; fari = [];
  zitto(); dici('');
  tutto();
}
/* Mette la correzione c nel posto scelto; null = com'era prima. */
function correggi(c) {
  const vecchia = cambi[scelto];
  if (!c && !vecchia) return;
  if (c && !vecchia && usate() >= grado().errori) {
    disegnaPannello((grado().errori === 1 ? 'Hai già usato la tua correzione.' : 'Hai già usato tutte e ' + grado().errori + ' le correzioni.') +
      ' Per farne un\'altra, tocca un\'istruzione con il bordo tratteggiato e premi «Com\'era prima».');
    return;
  }
  if (c && vecchia && JSON.stringify(c) === JSON.stringify(vecchia)) return;
  mosse.push(cambi);
  if (mosse.length > 60) mosse.shift();
  const nuovi = Object.assign({}, cambi);
  if (c) nuovi[scelto] = c; else delete nuovi[scelto];
  rimetti(nuovi);
}
function scegliPosto(dove) { scelto = scelto === dove ? null : dove; evidenzia(); disegnaPannello(); }

$('programma').addEventListener('click', function (ev) {
  const b = ev.target.closest('[data-dove]');
  if (b && !finito) scegliPosto(b.dataset.dove);
});
pannello.addEventListener('click', function (ev) {
  const b = ev.target.closest('[data-fai]');
  if (!b || finito || !scelto) return;
  const fai = b.dataset.fai, p = posti.find(x => x.dove === scelto), c = cambi[scelto];
  if (fai === 'comera') correggi(null);
  else if (fai === 'togli') correggi({ t: 'togli' });
  else if (fai === 'meno' || fai === 'piu') {
    const n = (c && c.t === 'volte' ? c.n : p.volte) + (fai === 'piu' ? 1 : -1);
    if (n < 2 || n > R.MAX_VOLTE) disegnaPannello('Un gruppo si può ripetere da 2 a ' + R.MAX_VOLTE + ' volte.');
    else correggi(n === p.volte ? null : { t: 'volte', n });
  } else {
    const op = fai.slice(-1), t = fai.slice(0, -1);
    correggi(t === 'cambia' && op === p.op ? null : { t, op });
  }
});

/* ---------- Esecuzione ---------- */
function fermaTimer() { if (corsa && corsa.timer) { clearTimeout(corsa.timer); corsa.timer = null; } }
/* Prepara il robot alla partenza, se non è già a metà del programma. */
function prepara() {
  if (corsa && !corsa.esito) return;
  const s = R.partenza(lab);
  corsa = { v: E.sequenza(lab.sbagliato, svelato ? lab.errori : cambi), i: 0, stato: s, traccia: [s.casella], esito: '', timer: null };
  disegno.muovi(s, corsa.traccia, true);
  dici('');
}
function nomeIstruzione(q) {
  return (q.aggiunta ? 'aggiunta dopo la ' : '') + numero(q.dove) + ', «' + NOMI[q.op] + '»' + (q.giro ? ', ripetizione ' + q.giro : '');
}
function unPasso() {
  const prima = corsa.stato, q = corsa.v[corsa.i], r = R.passo(lab, prima, q.op);
  corsa.i++;
  corsa.stato = r.stato; corsa.esito = r.esito || (corsa.i >= corsa.v.length ? 'finito' : '');
  if (r.stato.casella !== prima.casella) corsa.traccia.push(r.stato.casella);
  disegno.muovi(r.stato, corsa.traccia);
  if (corsa.esito) arrivo(); else dici('Istruzione ' + nomeIstruzione(q) + (r.stato.batteria && !prima.batteria ? '. Batteria presa!' : '.'));
}
function arrivo() {
  fermaTimer();
  const e = corsa.esito, q = corsa.v[corsa.i - 1];
  if (e === 'uscita') { dici('Il robot è arrivato all\'uscita.'); if (!finito) { concludi(true); disegnaPannello(); } }
  else if (e === 'muro') dici('Il robot si è fermato davanti a un muro, all\'istruzione ' + nomeIstruzione(q) + '. L\'errore è qui o viene prima?');
  else if (e === 'senza-batteria') dici('Il robot è all\'uscita, ma gli manca la batteria. Dove ha lasciato la strada giusta?');
  else dici('Le istruzioni sono finite e il robot non è all\'uscita. Dove ha lasciato la strada giusta?');
  disegnaProgramma(); salva();
}
function avvia() {
  if (corsa && corsa.timer) { fermaTimer(); dici('Robot in pausa. «Avvia» riparte da qui.'); disegnaProgramma(); return; }
  prepara();
  disegno.mostra();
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
  prepara();
  disegno.mostra();
  unPasso();
  disegnaProgramma();
}
mappa.addEventListener('keydown', function (ev) {
  if (ev.key !== 'Enter' || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  ev.preventDefault(); avvia();
});

/* ---------- Pulsanti ----------
   Quando un pulsante delle zone comuni non si può usare lo decide e lo spiega actions-zone.js: il clic non arriva qui. */
function annulla() {
  if (finito || !mosse.length) return;
  rimetti(mosse.pop());
}
/* Tre aiuti, ognuno più esplicito del precedente: a che punto sei, in quale zona guardare, quale istruzione e che tipo di errore. */
function aiuto() {
  if (finito) return;
  fermaTimer(); corsa = null; dici('');
  const a = E.analizza(lab, cambi), n = numero(a.dove);
  aiutato = true; passoAiuto = Math.min(passoAiuto + 1, 3); fari = [];
  let testo;
  if (a.risolto) testo = 'questo programma porta il robot all\'uscita: premi «Avvia».';
  else if (passoAiuto === 1) {
    testo = !a.bene ? (usate() === 1 ? 'la correzione fatta non porta alla soluzione. Riguardala con «Un passo»: dove va il robot?' : 'una delle correzioni fatte non porta alla soluzione. Riguardale una per una con «Un passo»: quale non ti convince?')
      : !usate() ? 'usa «Un passo» e, prima di ogni passo, prova a dire dove andrà il robot. In quale punto lascia la strada verso ' + (lab.batteria === null ? 'l\'uscita?' : 'la batteria o l\'uscita?')
      : (usate() === 1 ? 'la correzione fatta va bene. ' : 'le correzioni fatte vanno bene. ') + (a.restano === 1 ? 'Manca ancora un errore.' : 'Mancano ancora ' + a.restano + ' errori.');
  } else if (!a.bene) {
    fari = [a.dove];
    testo = passoAiuto === 2 ? 'riguarda la correzione evidenziata, la numero ' + n + '.' : 'la correzione evidenziata, la numero ' + n + ', non aiuta: toccala e premi «Com\'era prima», così puoi usarla altrove.';
  } else if (passoAiuto === 2) {
    fari = posti.slice(Math.max(0, n - 2), n + 1).map(p => p.dove);
    testo = 'c\'è un errore vicino alle istruzioni evidenziate. Leggile piano, mettendoti al posto del robot.';
  } else {
    fari = [a.dove];
    const p = posti[n - 1];
    testo = {
      cambia: 'l\'istruzione evidenziata, la ' + n + ', è sbagliata. Quale serve al suo posto?',
      togli: 'l\'istruzione evidenziata, la ' + n + ', è di troppo.',
      dopo: p.volte ? 'all\'inizio del gruppo evidenziato, subito dopo «Ripeti», manca un\'istruzione. Quale?' : 'subito dopo l\'istruzione evidenziata, la ' + n + ', ne manca una. Quale?',
      volte: 'il gruppo evidenziato si ripete ' + (a.cosa.n > p.volte ? 'troppo poche' : 'troppe') + ' volte. Quante ne servono?'
    }[a.cosa.t];
  }
  di('info', 'Aiuto ' + passoAiuto + ': ' + testo + (passoAiuto < 3 && !a.risolto ? ' Se ti serve di più, premi di nuovo «Fornisci aiuto».' : ''));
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
$('btn-undo').addEventListener('click', annulla);
$('btn-restart').addEventListener('click', ricomincia);
$('btn-hint').addEventListener('click', aiuto);
$('btn-reveal').addEventListener('click', chiediSoluzione);
$('btn-new').addEventListener('click', () => apri(lab.grado, aCaso()));
$('modulo').addEventListener('submit', ev => {
  ev.preventDefault();
  const n = Number($('numero').value.trim());
  if (numeroValido(n)) apri(lab.grado, n);
  else di('info', 'Scrivi un numero intero da 1 a ' + E.MAX_NUMERO + '.');
});

/* ---------- Avvio ---------- */
$('level').innerHTML = Object.keys(E.GRADI).map(g => `<option value="${g}">${E.GRADI[g].nome}</option>`).join('');
$('level').addEventListener('change', () => apri($('level').value, aCaso()));
function riga() { LL.sessionUI.renderLine($('progress')); }
LL.session.mountPanel($('pane-ses'));
document.addEventListener('logicalab:session', riga);
riga();

const salvato = leggi();
if (salvato) apri(salvato.level, salvato.numero, salvato); else apri('passeggiata', aCaso());
})();
