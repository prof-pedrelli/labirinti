/* Costruisci il labirinto – interfaccia: mettere e togliere i muri, controllare le richieste, aiuti.
   La logica è in shared/js/costruisci.js. Sessione, gradi suggeriti, tessere, zona dei pulsanti e Resoconto sono nel nucleo comune:
   qui si chiamano solo session.record(), progress.saveGame() e actions.solution(). */
(function () {
'use strict';

const C = window.Costruisci, $ = id => document.getElementById(id), svg = $('griglia');
const LL = window.LogicaLab, APP_ID = document.body.dataset.app;
const APP = LL.apps.filter(a => a.id === APP_ID)[0];
const fb = $('feedback'), vuoto = $('side-empty'), stato = $('stato'), voce = $('voce');

/* muri = muri messi dallo studente, senza quelli dati; mosse = stati precedenti, per «Annulla»;
   meta = labirinto riuscito a cui puntano gli aiuti; guida = ciò che l'aiuto fa vedere nella griglia;
   controllato = le richieste mostrano se vanno bene (sempre, nei gradi `vivo`); cursore = casella per la tastiera;
   passoAiuto = quanti aiuti (0-3) dall'ultima mossa; aiutato = almeno un aiuto in questo schema;
   registrato = già contato nella sessione */
let lab, muri, mosse, meta, guida, controllato, cursore, finito, svelato, passoAiuto, aiutato, registrato;

function grado() { return C.GRADI[lab.grado]; }
function tutti() { return lab.dati.concat(muri); }
function quanti(n, uno, tanti) { return n + ' ' + (n === 1 ? uno : tanti); }
function caselle(n) { return quanti(n, 'casella', 'caselle'); }
function vicoli(n) { return n === 0 ? 'nessun vicolo cieco' : quanti(n, 'vicolo cieco', 'vicoli ciechi'); }

/* ---------- Schema e salvataggio ---------- */
function apri(g, numero, salvato) {
  lab = salvato ? salvato.lab : C.crea(g, numero);
  muri = salvato ? salvato.muri : [];
  mosse = salvato ? salvato.history : [];
  meta = salvato ? salvato.meta : null;
  finito = !!(salvato && salvato.finished); svelato = !!(salvato && salvato.svelato);
  aiutato = !!(salvato && salvato.helped); registrato = !!(salvato && salvato.recorded);
  passoAiuto = salvato && salvato.hintStep || 0;
  guida = null; controllato = false; cursore = lab.entrata;
  $('level').value = g; $('numero').value = numero;
  vuoto.textContent = 'Finora hai percorso labirinti fatti da altri. Da dove cominceresti a costruirne uno?';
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
    level: lab.grado, numero: lab.numero, muri, meta, svelato,
    history: mosse, finished: finito, hintStep: passoAiuto, helped: aiutato, recorded: registrato
  });
}
function leggi() {
  try {
    const v = LL.progress.loadGame(APP_ID);
    if (!v || !C.GRADI[v.level] || !numeroValido(v.numero)) return null;
    const l = C.crea(v.level, v.numero), liberi = C.posti(l.n).filter(m => !l.dati.includes(m));
    const buoni = x => Array.isArray(x) && new Set(x).size === x.length && x.every(m => liberi.includes(m));
    if (!buoni(v.muri) || !v.history.every(buoni)) return null;
    if (v.finished && !C.riuscito(l, l.dati.concat(v.muri))) return null;
    const m = Array.isArray(v.meta) && C.riuscito(l, v.meta) ? v.meta : null;
    return Object.assign({}, v, { lab: l, meta: m });
  } catch (e) { return null; }
}
/* Lo schema è concluso: si conta nella sessione, una volta sola. */
function concludi(risolto) {
  finito = true; guida = null;
  if (!registrato) {
    registrato = true;
    LL.progress.record(APP_ID, risolto);
    LL.session.record({ app: APP_ID, appTitle: APP.title, level: grado().nome, solved: risolto, helped: aiutato });
  }
  fine();
}
function numeroValido(n) { return Number.isInteger(n) && n >= 1 && n <= C.MAX_NUMERO; }
function aCaso() { return 1 + Math.floor(Math.random() * C.MAX_NUMERO); }

/* ---------- Messaggi ----------
   Quello che succede mentre si lavora si legge sotto la griglia (#stato), così sul telefono la pagina non scorre via.
   Aiuti e conclusione vanno nel riquadro comune (#feedback). */
function dici(testo) { stato.textContent = testo; }
function di(tipo, html) { fb.className = 'feedback feedback--' + tipo; fb.innerHTML = html; fb.hidden = false; vuoto.hidden = true; }
function zitto() { if (!fb.hidden) { fb.hidden = true; fb.innerHTML = ''; } vuoto.hidden = false; }
function griglia() { return 'griglia ' + lab.n + ' × ' + lab.n; }
function fine() {
  if (svelato) {
    di('info feedback--fine', '<strong>Ecco un labirinto possibile</strong>, simile a quello che stavi costruendo. Non è l\'unico: riesci a spostare un muro e a rispettare ancora tutte le richieste?');
    return;
  }
  di('ok', '<strong>Il tuo labirinto funziona!</strong> Hai messo ' + quanti(muri.length, 'muro', 'muri') + ': con i muri già dati sono ' + tutti().length +
    '. In una ' + griglia() + (lab.giri ? ' con un solo giro chiuso' : ' senza giri chiusi') + ' e senza caselle chiuse sono sempre ' + tutti().length +
    ', comunque li metti. Secondo te perché? Se ti va, confronta il tuo labirinto con quello di un compagno che ha lo stesso numero.');
}

/* ---------- Disegno ---------- */
function tratto(m) {
  const n = lab.n, c = m >> 1, k = c % n, r = Math.floor(c / n);
  return m % 2 ? `M${k} ${r + 1}h1` : `M${k + 1} ${r}v1`;
}
function disegna(e) {
  const n = lab.n, X = c => c % n + .5, Y = c => Math.floor(c / n) + .5;
  const riquadri = (v, colore) => v.map(c => `<rect x="${c % n}" y="${Math.floor(c / n)}" width="1" height="1" fill="${colore}"/>`).join('');
  const linee = (v, colore, spessore, altro) => v.length ? `<path d="${v.map(tratto).join('')}" fill="none" stroke="var(${colore})" stroke-width="${spessore}" stroke-linecap="round"${altro || ''}/>` : '';
  let d = '<defs><pattern id="righe" width=".16" height=".16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width=".16" height=".16" fill="var(--surface-2)"/><rect width=".035" height=".16" fill="var(--control-line)"/></pattern></defs>' +
    `<rect width="${n}" height="${n}" fill="var(--surface)"/>`;
  if (grado().vivo && !finito) d += riquadri(C.inGiro(lab, tutti()), 'var(--brand-soft)') + riquadri(e.chiuse, 'url(#righe)');
  if (guida) d += riquadri(guida.caselle, 'var(--hint-line)');
  if (finito) e.vie.forEach(s => { d += `<path d="${s.map((c, i) => (i ? 'L' : 'M') + X(c) + ' ' + Y(c)).join('')}" fill="none" stroke="var(--brand-line)" stroke-width=".24" stroke-linecap="round" stroke-linejoin="round"/>`; });
  // le linee sottili fanno vedere dove si può mettere un muro
  d += linee(C.posti(n), '--control-line', .02, ' stroke-dasharray=".06 .08"');
  for (let r = 1; r < n; r++) for (let k = 1; k < n; k++) d += `<circle cx="${k}" cy="${r}" r=".05" fill="var(--control-line)"/>`;
  const u = lab.uscita % n, en = lab.entrata;
  d += linee(muri, '--brand', .12) + linee(lab.dati, '--text', .12);
  d += `<path d="M${en} 0H0V${n}H${u}M${u + 1} ${n}H${n}V0H${en + 1}" fill="none" stroke="var(--text)" stroke-width=".12" stroke-linecap="round"/>`;
  if (guida && guida.metti !== null) d += linee([guida.metti], '--surface', .2) + linee([guida.metti], '--hint', .13, ' stroke-dasharray=".12 .2"');
  if (guida && guida.togli !== null) {
    const [a, b] = C.estremi(n, guida.togli), x = (X(a) + X(b)) / 2, y = (Y(a) + Y(b)) / 2;
    d += `<circle cx="${x}" cy="${y}" r=".22" fill="var(--hint-soft)" stroke="var(--hint)" stroke-width=".05"/><path d="M${x - .09} ${y - .09}l.18 .18m0 -.18l-.18 .18" stroke="var(--hint)" stroke-width=".06" stroke-linecap="round"/>`;
  }
  d += `<rect class="cursore" x="${X(cursore) - .36}" y="${Y(cursore) - .36}" width=".72" height=".72" rx=".12" fill="none" stroke="var(--focus)" stroke-width=".07"/>`;
  const testo = (k, y, t) => k > n - 2 ? `<text x="${k + .1}" y="${y}" font-size=".32" text-anchor="end">${t}</text>` : `<text x="${k + .9}" y="${y}" font-size=".32">${t}</text>`;
  const freccia = (k, y) => `<path d="M${k + .5} ${y}v.32m-.14 -.14l.14 .14l.14 -.14" fill="none" stroke="var(--text-soft)" stroke-width=".06" stroke-linecap="round" stroke-linejoin="round"/>`;
  d += freccia(en, -.46) + testo(en, -.17, 'Entrata') + freccia(u, n + .14) + testo(u, n + .4, 'Uscita');
  svg.setAttribute('viewBox', `-.15 -.55 ${n + .3} ${n + 1.1}`);
  svg.innerHTML = d;
}
function testoRichiesta(id) {
  return id === 'chiuse' ? 'Si può arrivare a ogni casella.'
    : id === 'giri' ? (lab.giri ? 'C\'è un solo giro chiuso.' : 'Non ci sono giri chiusi: tra due caselle c\'è una sola strada.')
    : id === 'vicoli' ? 'Ci sono ' + vicoli(lab.vicoli) + '.'
    : lab.giri ? 'Dall\'entrata all\'uscita ci sono due strade: una di ' + lab.strade[0] + ' caselle e una di ' + lab.strade[1] + '.'
    : 'La strada dall\'entrata all\'uscita è di ' + lab.strade[0] + ' caselle.';
}
function disegnaRichieste(e) {
  const mostra = grado().vivo || controllato || finito;
  $('richieste').innerHTML = C.richieste(lab, e).map(function (r) {
    const va = !mostra ? '' : r.va ? 'si' : r.va === null ? 'poi' : 'no';
    const [segno, detto] = { '': ['•', ''], si: ['✓', 'Rispettata: '], no: ['○', 'Non ancora: '], poi: ['–', 'Si vede dopo avere sistemato le altre: '] }[va];
    return `<li data-va="${va}"><span class="segno" aria-hidden="true">${segno}</span><span><span class="solo-voce">${detto}</span>${testoRichiesta(r.id)}</span></li>`;
  }).join('');
  $('legenda').hidden = !grado().vivo || finito;
  $('fase').hidden = finito;
  $('conta').textContent = 'Muri messi: ' + muri.length;
}
function tutto() { const e = C.esamina(lab, tutti()); disegna(e); disegnaRichieste(e); salva(); }

/* ---------- Mettere e togliere i muri ---------- */
function ricorda() { mosse.push(muri.slice()); if (mosse.length > 80) mosse.shift(); }
/* Dopo ogni mossa gli aiuti ripartono dal primo e le richieste vanno controllate di nuovo. */
function mossa() { passoAiuto = 0; guida = null; controllato = false; zitto(); }
/* Cambia un muro; vero se ora c'è, null se era già dato. */
function cambia(m) {
  if (lab.dati.includes(m)) { dici('Questo muro c\'era già e non si può togliere.'); return null; }
  ricorda();
  const messo = !muri.includes(m);
  muri = messo ? muri.concat(m) : muri.filter(x => x !== m);
  mossa(); dici(''); tutto();
  return messo;
}

/* ---------- Controllare ---------- */
function perche(id, e) {
  if (id === 'chiuse') return 'C\'è almeno una casella a cui non si può arrivare: i muri la chiudono fuori.';
  if (id === 'giri') return !e.giri ? 'Non c\'è nessun giro chiuso, quindi c\'è una strada sola: un muro è di troppo.'
    : lab.giri ? 'I giri chiusi sono più di uno: manca almeno un muro.'
    : 'C\'è ancora almeno un giro chiuso: manca almeno un muro.';
  if (id === 'vicoli') return 'I vicoli ciechi sono ' + (e.vicoli.length < lab.vicoli ? 'troppo pochi' : 'troppi') + '. Contali: sono le caselle con un solo passaggio.';
  if (e.strade.length < lab.strade.length) return 'Il giro chiuso c\'è, ma resta di lato: dall\'entrata all\'uscita c\'è ancora una strada sola.';
  if (lab.giri) return 'Le due strade ci sono, ma le lunghezze non tornano. Contale tutte e due.';
  return 'La strada dall\'entrata all\'uscita è troppo ' + (e.strade[0] < lab.strade[0] ? 'corta' : 'lunga') + ': conta le sue caselle.';
}
function pronto() {
  if (finito) return;
  const e = C.esamina(lab, tutti()), manca = C.richieste(lab, e).find(r => r.va === false);
  controllato = true;
  if (manca) dici(perche(manca.id, e)); else { dici(''); concludi(true); }
  tutto();
}

/* ---------- Dito e mouse ----------
   Un tocco cambia il muro più vicino. Trascinando si va da un incrocio della griglia all'altro: il primo tratto decide
   se il gesto mette o toglie muri. */
let gesto = null;
function punto(ev) { return new DOMPoint(ev.clientX, ev.clientY).matrixTransform(svg.getScreenCTM().inverse()); }
function tocca(p) {
  const n = lab.n, k = Math.floor(p.x), r = Math.floor(p.y);
  if (k < 0 || r < 0 || k >= n || r >= n) return;
  const c = r * n + k, x = p.x - k, y = p.y - r;
  const lati = [[x, k > 0 && c - 1], [1 - x, k < n - 1 && c + 1], [y, r > 0 && c - n], [1 - y, r < n - 1 && c + n]].filter(l => l[1] !== false).sort((a, b) => a[0] - b[0]);
  cursore = c;
  if (lati[0][0] > .42) { dici('Tocca più vicino alla linea tra due caselle.'); return; }
  cambia(C.muro(n, c, lati[0][1]));
}
/* Il muro sul tratto tra due incroci vicini della griglia; null sul bordo. */
function muroTra(a, b) {
  const n = lab.n, x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]);
  if (a[0] === b[0]) return x > 0 && x < n && y >= 0 && y < n ? (y * n + x - 1) * 2 : null;
  return y > 0 && y < n && x >= 0 && x < n ? ((y - 1) * n + x) * 2 + 1 : null;
}
function partenza(da, a) {
  const primo = (v, w) => { const f = v - Math.floor(v); return w > v ? Math.floor(v) + (f > .75 ? 1 : 0) : Math.floor(v) + (f < .25 ? 0 : 1); };
  return Math.abs(a.x - da.x) > Math.abs(a.y - da.y) ? [primo(da.x, a.x), Math.round(da.y)] : [Math.round(da.x), primo(da.y, a.y)];
}
function traccia(m) {
  if (m === null || lab.dati.includes(m)) return;
  const c = muri.includes(m);
  if (gesto.mette === null) { ricorda(); gesto.mette = !c; mossa(); dici(''); }
  if (gesto.mette === c) return;
  muri = c ? muri.filter(x => x !== m) : muri.concat(m);
}
svg.addEventListener('pointerdown', ev => {
  if (!ev.isPrimary || ev.button || finito) return;
  const p = punto(ev);
  svg.setPointerCapture(ev.pointerId);
  gesto = { da: p, p, qui: null, mette: null };
});
svg.addEventListener('pointermove', ev => {
  if (!gesto) return;
  const p = punto(ev);
  if (!gesto.qui) {
    if (Math.hypot(p.x - gesto.da.x, p.y - gesto.da.y) < .25) return;
    gesto.qui = partenza(gesto.da, p);
  }
  // tra un evento e l'altro il dito può saltare degli incroci: si controllano i punti in mezzo
  const q = gesto.p, k = Math.ceil(Math.hypot(p.x - q.x, p.y - q.y) / .15) || 1, prima = muri;
  for (let i = 1; i <= k; i++) {
    const x = q.x + (p.x - q.x) * i / k, y = q.y + (p.y - q.y) * i / k, v = [Math.round(x), Math.round(y)];
    if (Math.hypot(x - v[0], y - v[1]) > .35 || Math.abs(v[0] - gesto.qui[0]) + Math.abs(v[1] - gesto.qui[1]) === 0) continue;
    if (Math.abs(v[0] - gesto.qui[0]) + Math.abs(v[1] - gesto.qui[1]) === 1) traccia(muroTra(gesto.qui, v));
    gesto.qui = v;
  }
  gesto.p = p;
  if (muri !== prima) tutto();
});
svg.addEventListener('pointerup', () => {
  const g = gesto; gesto = null;
  if (g && !g.qui) tocca(g.da);
});
svg.addEventListener('pointercancel', () => { gesto = null; });

/* ---------- Tastiera ---------- */
function racconta(prima) {
  const n = lab.n, c = cursore, t = tutti(), nomi = [[c - n, 'su'], [c + 1, 'destra'], [c + n, 'giù'], [c - 1, 'sinistra']];
  const aperte = C.aperteDa(n, t)[c], versi = nomi.filter(v => aperte.includes(v[0])).map(v => v[1]);
  voce.textContent = (prima || '') + 'Riga ' + (Math.floor(c / n) + 1) + ', colonna ' + (c % n + 1) + (c === lab.entrata ? ', entrata' : c === lab.uscita ? ', uscita' : '') +
    '. ' + (versi.length ? 'Aperto verso: ' + versi.join(', ') : 'Chiusa da tutti i lati') + '.';
}
svg.addEventListener('keydown', ev => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const n = lab.n, k = cursore % n, r = Math.floor(cursore / n);
  const d = { ArrowUp: r > 0 && -n, ArrowDown: r < n - 1 && n, ArrowLeft: k > 0 && -1, ArrowRight: k < n - 1 && 1 }[ev.key];
  if (d === undefined) return;
  ev.preventDefault();
  if (!d) { voce.textContent = 'Qui c\'è il bordo.'; return; }
  if (!ev.shiftKey) { cursore += d; disegna(C.esamina(lab, tutti())); racconta(); return; }
  if (finito) return;
  const messo = cambia(C.muro(n, cursore, cursore + d));
  if (messo !== null) racconta(messo ? 'Muro messo. ' : 'Muro tolto. ');
});

/* ---------- Pulsanti ----------
   Quando un pulsante delle zone comuni non si può usare lo decide e lo spiega actions-zone.js: il clic non arriva qui. */
function annulla() {
  if (!mosse.length || finito) return;
  muri = mosse.pop();
  mossa(); dici(''); tutto();
}
/* I tre aiuti: che cosa non torna, dove guardare, quale muro cambiare. */
function testoAiuto(passo, c, e) {
  if (passo === 1) return {
    chiuse: 'dall\'entrata non si arriva a ' + caselle(e.chiuse.length) + '. Bisogna aprire un passaggio.',
    giri: 'in una ' + griglia() + ' un labirinto come quello richiesto ha sempre ' + C.muriGiusti(lab.n, lab.giri) + ' muri interni, contando quelli già dati. Adesso sono ' + tutti().length + '.',
    manca: 'serve un giro chiuso e non ce n\'è nessuno: c\'è un muro di troppo.',
    strada: !e.strade || e.strade.length < lab.strade.length ? 'il giro chiuso deve stare lungo la strada, altrimenti dall\'entrata all\'uscita la strada resta una sola.'
      : lab.giri ? 'adesso le due strade sono di ' + e.strade.join(' e di ') + ' caselle. Devono essere di ' + lab.strade.join(' e di ') + '.'
      : 'adesso la strada è di ' + e.strade[0] + ' caselle e deve essere di ' + lab.strade[0] + '.',
    vicoli: 'adesso nel labirinto ' + (e.vicoli.length === 1 ? 'c\'è ' : e.vicoli.length ? 'ci sono ' : 'non c\'è ') + vicoli(e.vicoli.length) + ', ma ne ' + (lab.vicoli === 1 ? 'serve 1' : 'servono ' + lab.vicoli) + '.'
  }[c.tipo];
  if (passo === 2) return {
    chiuse: 'le caselle colorate sono isolate dalle altre. Quale muro toglieresti?',
    giri: 'le caselle colorate formano un giro chiuso: un muro basta a interromperlo.',
    manca: 'guarda le due caselle colorate: che cosa succede se le unisci?'
  }[c.tipo] || 'guarda le caselle colorate. Se togli un muro si crea un giro: per chiuderlo ne serve un altro, in un posto diverso.';
  return c.metti === null ? 'togli il muro segnato con la croce.' : c.togli === null ? 'metti un muro sul tratto tratteggiato.'
    : 'togli il muro segnato con la croce e metti quello tratteggiato. Può non bastare, ma ti avvicina.';
}
function aiuto() {
  if (finito) return;
  aiutato = true; guida = null;
  const e = C.esamina(lab, tutti());
  if (C.riuscito(lab, tutti())) di('info', 'Le richieste sono tutte rispettate: premi «Controlla il labirinto».');
  else {
    passoAiuto = Math.min(passoAiuto + 1, 3);
    meta = C.meta(lab, tutti(), meta);
    const c = C.consiglio(lab, tutti(), meta);
    if (passoAiuto === 2) guida = { caselle: c.caselle, togli: null, metti: null };
    if (passoAiuto === 3) guida = c;
    di('info', 'Aiuto ' + passoAiuto + ': ' + testoAiuto(passoAiuto, c, e) + (passoAiuto < 3 ? ' Se ti serve di più, premi di nuovo «Fornisci aiuto».' : ''));
  }
  tutto();
}
function chiediSoluzione() {
  if (finito) return;
  const box = document.createElement('div');
  box.className = 'stack';
  box.innerHTML = '<p>Vuoi vedere un labirinto possibile? Questo schema finisce qui e non conta come risolto. Con «Ricomincia» potrai riprovarlo; se preferisci, continua a provare.</p>' +
    '<div class="row"><button type="button" class="btn btn--primary">Continuo a provare</button><button type="button" class="btn">Sì, mostra la soluzione</button></div>';
  const d = LL.ui.dialog('Mostra la soluzione', box), [no, si] = box.querySelectorAll('button');
  no.addEventListener('click', () => d.close());
  si.addEventListener('click', () => {
    d.close(); dici('');
    svelato = aiutato = true;
    meta = C.meta(lab, tutti(), meta);
    muri = meta.filter(m => !lab.dati.includes(m));
    LL.actions.solution(true); concludi(false); tutto();
  });
}

$('btn-pronto').addEventListener('click', pronto);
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
