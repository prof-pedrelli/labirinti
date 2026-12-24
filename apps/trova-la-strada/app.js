/* Trova la strada – interfaccia: disegno, tracciamento, segni, aiuti. La logica è in shared/js/labirinto.js,
   disegno e gesti sulla mappa in shared/js/mappa-traccia.js.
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
/* I messaggi aspettano la fine del gesto (vedi mappa-traccia.js). */
function di(tipo, html) { traccia.quando(() => { fb.className = 'feedback feedback--' + tipo; fb.innerHTML = html; fb.hidden = false; vuoto.hidden = true; }); }
function zitto() { traccia.quando(() => { if (!fb.hidden) { fb.hidden = true; fb.innerHTML = ''; } vuoto.hidden = false; }); }
function fine() {
  if (svelato) { di('info feedback--fine', '<strong>Ecco la soluzione</strong>: è la linea tratteggiata. Confrontala con la tua strada: dove si separano?'); return; }
  const diretta = [...provate].every(c => lab.soluzione.includes(c));
  di('ok', '<strong>Hai trovato la strada!</strong> <span id="riflessione">' + (diretta
    ? 'Se ti va, racconta a un compagno come hai scelto ai bivi.'
    : 'Se ti va, tocca il bivio in cui hai cambiato idea: i puntini mostrano i rami che hai provato.') + '</span>');
}
/* Cambia solo la frase, senza togliere l'invito a cambiare grado o il Traguardo che il codice comune aggiunge sotto. */
function rifletti(testo) { const r = $('riflessione'); if (r) r.textContent = testo; }
function nome(c) { return window.MappaTraccia.nome(lab.n, c); }

/* ---------- Disegno ---------- */
function disegna() {
  traccia.disegna({ percorso, segni, faro, meta, cambio, puntini: finito ? provate : null, soluzione: svelato ? lab.soluzione : null });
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
function segna(c) {
  if (finito) {
    if (svelato) return;
    if (!L.bivio(lab, c)) { rifletti('Quella casella non è un bivio: un bivio ha almeno tre direzioni aperte.'); return; }
    cambio = c; rifletti('Hai scelto il bivio in ' + nome(c) + '. Che cosa ti ha fatto cambiare idea? Puoi raccontarlo a un compagno o in classe.');
  } else { ricorda(); if (!segni.delete(c)) segni.add(c); }
  disegna();
}

const traccia = window.MappaTraccia.crea(mappa, $('voce'), {
  lab: () => lab, percorso: () => percorso, fermo: () => finito, ricorda, passo, disegna, tocca: segna,
  accorcia: c => { percorso.length = percorso.indexOf(c) + 1; },
  lontano: () => di('info', 'Per tracciare, parti dal punto blu o da un punto della tua strada.'),
  dopo: function (utile) {
    const prima = mosse.at(-1);
    if (utile && prima && prima.percorso.join() === percorso.join() && prima.segni.join() === [...segni].join()) { mosse.pop(); salva(); }   // gesto senza effetto
  },
  nota: c => lab.tappe.includes(c) ? ', una tappa' : ''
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
