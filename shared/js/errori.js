/* Labirinti – motore di «Trova gli errori»: prende uno schema di «Guida il robot», rovina il programma e controlla le correzioni.
   Solo logica, nessuna interfaccia: funziona nel browser (window.Errori) e in Node (require). Usa labirinto.js e robot.js.

   Il programma sbagliato non cambia mai: le correzioni si tengono a parte, al massimo una per posto.
   Un posto è 'i' (istruzione o gruppo numero i) oppure 'i,j' (istruzione j dentro il gruppo i).
   cambi = { posto: correzione }; una correzione è { t: 'cambia', op }, { t: 'togli' }, { t: 'dopo', op } (aggiunge
   un'istruzione subito dopo; dopo un gruppo vuol dire come prima istruzione del gruppo) o { t: 'volte', n }. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./labirinto.js'), require('./robot.js'));
  else root.Errori = factory(root.Labirinto, root.Robot);
})(typeof self !== 'undefined' ? self : this, function (Lab, R) {
  'use strict';

  /* errori = quanti sono, e quindi quante correzioni si possono usare; tipi = quali errori ci possono essere
     (e quali correzioni si offrono); gruppi = il programma usa «Ripeti» e almeno un errore riguarda un gruppo. */
  const GRADI = {
    passeggiata: { nome: 'Passeggiata', errori: 1, tipi: ['cambia'] },
    sfida:       { nome: 'Sfida',       errori: 2, tipi: ['cambia', 'togli', 'dopo'] },
    impresa:     { nome: 'Impresa',     errori: 2, tipi: ['cambia', 'togli', 'dopo', 'volte'], gruppi: true },
    leggenda:    { nome: 'Leggenda',    errori: 3, tipi: ['cambia', 'togli', 'dopo', 'volte'], gruppi: true }
  };
  const MAX_NUMERO = Lab.MAX_NUMERO, OP = ['A', 'S', 'D'];

  /* ---------- Programma e correzioni ---------- */
  /* I posti nell'ordine in cui si leggono: { dove, op } oppure { dove, volte } per un gruppo. */
  function elenco(programma) {
    const v = [];
    programma.forEach(function (x, i) {
      if (!x.corpo) { v.push({ dove: '' + i, op: x }); return; }
      v.push({ dove: '' + i, volte: x.volte });
      x.corpo.forEach((op, j) => v.push({ dove: i + ',' + j, op }));
    });
    return v;
  }
  /* Le istruzioni da eseguire, con le correzioni: { op, dove, aggiunta, giro }. */
  function sequenza(programma, cambi) {
    const v = [];
    const metti = function (op, dove, giro) {
      const c = cambi[dove];
      if (!c || c.t !== 'togli') v.push({ op: c && c.t === 'cambia' ? c.op : op, dove, aggiunta: false, giro });
      if (c && c.t === 'dopo') v.push({ op: c.op, dove, aggiunta: true, giro });
    };
    programma.forEach(function (x, i) {
      if (!x.corpo) { metti(x, '' + i); return; }
      const c = cambi[i], volte = c && c.t === 'volte' ? c.n : x.volte;
      for (let g = 1; g <= volte; g++) {
        if (c && c.t === 'dopo') v.push({ op: c.op, dove: '' + i, aggiunta: true, giro: g });
        x.corpo.forEach((op, j) => metti(op, i + ',' + j, g));
      }
    });
    return v;
  }
  /* Esegue il programma corretto. esito come in robot.js; passi = istruzioni eseguite. */
  function prova(l, cambi) {
    const v = sequenza(l.sbagliato, cambi);
    let s = R.partenza(l);
    for (let i = 0; i < v.length; i++) {
      const r = R.passo(l, s, v[i].op);
      s = r.stato;
      if (r.esito) return { esito: r.esito, passi: i + 1, v };
    }
    return { esito: 'finito', passi: v.length, v };
  }
  function possibili(p, tipi) {
    const v = [];
    if (p.volte) { if (tipi.includes('volte')) for (let n = 2; n <= R.MAX_VOLTE; n++) if (n !== p.volte) v.push({ t: 'volte', n }); }
    else {
      OP.filter(o => o !== p.op).forEach(op => v.push({ t: 'cambia', op }));
      if (tipi.includes('togli')) v.push({ t: 'togli' });
    }
    if (tipi.includes('dopo')) OP.forEach(op => v.push({ t: 'dopo', op }));
    return v;
  }
  /* La correzione c si può fare nel posto `dove`? */
  function ammessa(l, dove, c) {
    const p = elenco(l.sbagliato).find(x => x.dove === dove);
    return !!p && possibili(p, GRADI[l.grado].tipi).some(x => uguali(x, c));
  }
  /* Cerca al massimo `quante` correzioni da aggiungere a `cambi` per arrivare all'uscita; null se non ci sono.
     Almeno una deve riguardare un posto raggiunto prima che il robot si fermi: si provano solo quelli. */
  function cerca(l, cambi, quante) {
    const r = prova(l, cambi);
    if (r.esito === 'uscita') return {};
    if (!quante) return null;
    let ultimo = Infinity;
    const posti = elenco(l.sbagliato);
    if (r.esito !== 'finito') {
      const dove = r.v.slice(0, r.passi).map(x => x.dove);
      ultimo = Math.max(...posti.map((p, i) => dove.includes(p.dove) ? i : -1));
    }
    for (let i = 0; i < posti.length && i <= ultimo; i++) {
      const p = posti[i];
      if (cambi[p.dove]) continue;
      for (const c of possibili(p, GRADI[l.grado].tipi)) {
        const uno = { [p.dove]: c }, altri = cerca(l, Object.assign({}, cambi, uno), quante - 1);
        if (altri) return Object.assign(uno, altri);
      }
    }
    return null;
  }

  /* ---------- Generazione ---------- */
  function scegli(rnd, v) { return v[Math.floor(rnd() * v.length)]; }
  /* Rovina il programma giusto in g.errori posti non vicini. Restituisce { sbagliato, errori }, dove `errori`
     sono le correzioni che lo rimettono a posto; null se i posti scelti non vanno bene. */
  function rovina(giusto, g, rnd) {
    const posti = elenco(giusto), scelti = new Map(), tipi = new Set();
    while (scelti.size < g.errori) {
      const k = Math.floor(rnd() * posti.length), p = posti[k];
      if ([...scelti.keys()].some(x => Math.abs(x - k) < 2)) return null;
      const t = p.volte ? 'volte' : scegli(rnd, g.tipi.filter(x => x !== 'volte'));
      if (tipi.has(t)) return null;   // errori di tipo diverso
      tipi.add(t); scelti.set(k, t);
    }
    if (g.gruppi && ![...scelti.keys()].some(k => posti[k].volte || posti[k].dove.includes(','))) return null;

    const errori = {}, sbagliato = [];
    let k = 0;
    /* Copia un'istruzione in `lista`, con il suo errore; `posto(j)` = nome del posto j di quella lista. */
    const copia = function (op, lista, posto, prima) {
      const t = scelti.get(k++);
      if (t === 'dopo') {   // istruzione che manca: si rimette dopo quella precedente
        if (prima === null) return false;
        errori[prima] = { t, op };
        return true;
      }
      if (t === 'cambia') { errori[posto(lista.length)] = { t, op }; lista.push(scegli(rnd, OP.filter(o => o !== op))); return true; }
      lista.push(op);
      if (t === 'togli') { errori[posto(lista.length)] = { t }; lista.push(scegli(rnd, OP)); }   // istruzione di troppo
      return true;
    };
    for (const x of giusto) {
      const i = sbagliato.length;
      if (!x.corpo) {
        const prima = i && !sbagliato[i - 1].corpo ? '' + (i - 1) : null;
        if (!copia(x, sbagliato, j => '' + j, prima)) return null;
        continue;
      }
      const gruppo = { volte: x.volte, corpo: [] };
      if (scelti.get(k++) === 'volte') {
        gruppo.volte += scegli(rnd, [-2, -1, 1, 2]);
        if (gruppo.volte < 2 || gruppo.volte > R.MAX_VOLTE) return null;
        errori[i] = { t: 'volte', n: x.volte };
      }
      sbagliato.push(gruppo);
      for (const op of x.corpo) copia(op, gruppo.corpo, j => i + ',' + j, gruppo.corpo.length ? i + ',' + (gruppo.corpo.length - 1) : '' + i);
      if (!gruppo.corpo.length) return null;
    }
    return Object.keys(errori).length === g.errori ? { sbagliato, errori } : null;
  }

  /* Lo schema numero `numero` di un grado: sempre lo stesso, su ogni dispositivo.
     I labirinti vengono da robot.js con numeri oltre MAX_NUMERO, così non sono quelli di «Guida il robot».
     Con meno di g.errori correzioni non si arriva mai all'uscita: gli errori dichiarati ci sono tutti. */
  function crea(grado, numero) {
    const g = GRADI[grado], rnd = Lab.casuale(numero * 6007 + g.errori * 32452843);
    for (let giro = 1; giro <= 50; giro++) {
      const l = R.crea(grado, numero + giro * 10000);
      const giusto = g.gruppi ? l.programma : R.srotola(l.programma).map(x => x.op).slice(0, R.esegui(l, l.programma).passi);
      for (let i = 0; i < 60; i++) {
        const r = rovina(giusto, g, rnd);
        if (!r) continue;
        const s = Object.assign({}, l, r, { numero, programma: giusto });
        if (prova(s, r.errori).esito === 'uscita' && !cerca(s, {}, g.errori - 1)) return s;
      }
    }
    throw new Error('Nessuno schema adatto: ' + grado + ' ' + numero);
  }

  /* ---------- Aiuti ---------- */
  function uguali(a, b) { return !!a && !!b && a.t === b.t && a.op === b.op && a.n === b.n; }
  /* Le correzioni che mancano per arrivare all'uscita tenendo quelle fatte; null se qualcuna è da rivedere. */
  function mancano(l, cambi) {
    const fatti = Object.keys(cambi);
    if (fatti.every(d => uguali(cambi[d], l.errori[d]))) {
      const m = {};
      Object.keys(l.errori).filter(d => !cambi[d]).forEach(d => { m[d] = l.errori[d]; });
      return m;
    }
    return cerca(l, cambi, GRADI[l.grado].errori - fatti.length);
  }
  /* risolto = il programma funziona; bene = le correzioni fatte vanno bene; restano = quante ne mancano;
     dove = il primo posto da correggere (con `cosa` serve) oppure, se bene è falso, la correzione da rivedere. */
  function analizza(l, cambi) {
    if (prova(l, cambi).esito === 'uscita') return { risolto: true, bene: true, restano: 0, dove: null, cosa: null };
    const m = mancano(l, cambi), ordine = elenco(l.sbagliato).map(p => p.dove);
    if (m) {
      const dove = ordine.find(d => m[d]);
      return { risolto: false, bene: true, restano: Object.keys(m).length, dove, cosa: m[dove] };
    }
    const fatti = ordine.filter(d => cambi[d] && !uguali(cambi[d], l.errori[d]));
    const senza = d => { const c = Object.assign({}, cambi); delete c[d]; return c; };
    return { risolto: false, bene: false, restano: null, dove: fatti.find(d => mancano(l, senza(d))) || fatti[0], cosa: null };
  }

  return { GRADI, MAX_NUMERO, OP, crea, elenco, sequenza, prova, ammessa, cerca, analizza };
});
