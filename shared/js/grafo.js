/* Labirinti – motore di «Dal labirinto alla mappa»: riduce un labirinto a punti e collegamenti, controlla la mappa dello studente
   e prepara la domanda finale. Usa labirinto.js. Solo logica, nessuna interfaccia: funziona nel browser (window.Grafo) e in Node (require).
   Punti = entrata, uscita, bivi (tre o più passaggi) e vicoli ciechi (un passaggio). Un collegamento è un corridoio che unisce
   due punti senza passare da altri; si scrive «a-b» con a < b. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./labirinto.js'));
  else root.Grafo = factory(root.Labirinto);
})(typeof self !== 'undefined' ? self : this, function (L) {
  'use strict';

  const MAX_NUMERO = L.MAX_NUMERO, DA_TROVARE = 3;
  /* punti = quanti punti ha la mappa, con entrata e uscita; anelli = muri tolti in più: la mappa ha dei giri chiusi;
     distanza = collegamenti dall'entrata all'uscita per la via che ne ha meno;
     corridoi = quando un collegamento è giusto, il suo corridoio si colora nel labirinto;
     ridisegnata = la domanda finale è riconoscere dei punti nella stessa mappa disegnata in un altro modo. */
  const GRADI = {
    passeggiata: { nome: 'Passeggiata', n: 5, punti: [6, 9], distanza: [2, 5], corridoi: true },
    sfida:       { nome: 'Sfida',       n: 6, punti: [10, 13], distanza: [3, 7] },
    impresa:     { nome: 'Impresa',     n: 7, punti: [11, 15], distanza: [3, 7], anelli: 3 },
    leggenda:    { nome: 'Leggenda',    n: 8, punti: [13, 18], distanza: [3, 8], anelli: 4, ridisegnata: true }
  };
  const LETTERE = 'ABCDFGHKLMNPRSTVWXYZ';

  function dentro(v, lim) { return v >= lim[0] && v <= lim[1]; }
  function chiave(a, b) { return a < b ? a + '-' + b : b + '-' + a; }
  function estremi(k) { return k.split('-').map(Number); }

  /* Che cos'è una casella: 'entrata', 'uscita', 'bivio', 'vicolo' oppure 'corridoio' (non è un punto). */
  function tipo(l, c) {
    if (c === l.entrata) return 'entrata';
    if (c === l.uscita) return 'uscita';
    const v = l.aperte[c].length;
    return v > 2 ? 'bivio' : v === 1 ? 'vicolo' : 'corridoio';
  }

  /* I corridoi tra i punti, ognuno con le sue caselle; null se non si può disegnare una linea sola tra due punti
     (due corridoi diversi tra gli stessi punti, o un corridoio che torna al punto di partenza). */
  function riduci(l, punti) {
    const via = {};
    for (const p of punti) for (const d of l.aperte[p]) {
      const s = [p];
      let c = d;
      while (!punti.includes(c)) { const prima = s.at(-1); s.push(c); c = l.aperte[c].find(x => x !== prima); }
      s.push(c);
      if (c === p) return null;
      if (p > c) continue;
      const k = chiave(p, c);
      if (via[k]) return null;
      via[k] = s;
    }
    return via;
  }

  function vicini(l, p) { return l.collegamenti.map(estremi).filter(e => e.includes(p)).map(e => (e[0] === p ? e[1] : e[0])); }

  /* Quanti collegamenti ci vogliono dall'entrata a ogni punto. */
  function distanze(l) {
    const d = { [l.entrata]: 0 }, coda = [l.entrata];
    for (const p of coda) for (const q of vicini(l, p)) if (!(q in d)) { d[q] = d[p] + 1; coda.push(q); }
    return d;
  }
  /* Una via con meno collegamenti possibile dall'entrata all'uscita: i punti in ordine. */
  function viaBreve(l) {
    const d = distanze(l), v = [l.uscita];
    while (v[0] !== l.entrata) v.unshift(vicini(l, v[0]).find(p => d[p] === d[v[0]] - 1));
    return v;
  }

  /* I punti che si riconoscono solo da come sono collegati: si dividono i punti in gruppi (entrata, uscita, numero di
     collegamenti) e si separano finché i vicini sono di gruppi diversi. Chi resta da solo nel suo gruppo non si può confondere. */
  function riconoscibili(l) {
    let g = {}, quanti = 0;
    l.punti.forEach(p => { g[p] = p === l.entrata ? 'e' : p === l.uscita ? 'u' : String(vicini(l, p).length); });
    for (;;) {
      const nomi = [...new Set(Object.values(g))].sort();
      if (nomi.length === quanti) break;
      quanti = nomi.length;
      const nuovo = {};
      l.punti.forEach(p => { nuovo[p] = nomi.indexOf(g[p]) + ':' + vicini(l, p).map(q => nomi.indexOf(g[q])).sort((a, b) => a - b).join(','); });
      g = nuovo;
    }
    return l.punti.filter(p => p !== l.entrata && p !== l.uscita && l.punti.filter(q => g[q] === g[p]).length === 1);
  }

  /* La stessa mappa disegnata in un altro modo: in ogni colonna i punti alla stessa distanza dall'entrata, con pochi incroci. */
  function ridisegna(l, rnd) {
    const d = distanze(l), colonne = [];
    l.punti.forEach(p => { (colonne[d[p]] = colonne[d[p]] || []).push(p); });
    const alta = Math.max(...colonne.map(c => c.length)), linee = l.collegamenti.map(estremi);
    const vic = {};
    l.punti.forEach(p => { vic[p] = vicini(l, p); });
    let migliore = null, meno = Infinity;
    for (let i = 0; i < 60 && meno > 0; i++) {
      const y = {};
      colonne.forEach(function (c) {
        const peso = {};
        c.forEach(p => { const v = vic[p].filter(q => q in y); peso[p] = v.reduce((t, q) => t + y[q], 0) / (v.length || 1) + rnd() * (i % 3); });
        c.slice().sort((a, b) => peso[a] - peso[b]).forEach((p, k) => { y[p] = (k + .5) * alta / c.length; });
      });
      let brutto = 0;
      linee.forEach(function (a, j) {
        const [p, q] = a;
        if (d[p] === d[q] && colonne[d[p]].some(r => (y[r] - y[p]) * (y[r] - y[q]) < 0)) brutto++;
        linee.slice(j + 1).forEach(function (b) {
          const [s, t] = d[p] <= d[q] ? [p, q] : [q, p], [u, v] = d[b[0]] <= d[b[1]] ? b : [b[1], b[0]];
          if (d[s] === d[u] && d[t] === d[v] && d[s] !== d[t] && (y[s] - y[u]) * (y[t] - y[v]) < 0) brutto++;
        });
      });
      if (brutto < meno) { meno = brutto; migliore = y; }
    }
    const posti = {};
    l.punti.forEach(p => { posti[p] = [d[p] + .5, migliore[p]]; });
    return { larga: colonne.length, alta, posti };
  }

  function prova(grado, numero, rnd) {
    const g = GRADI[grado], n = g.n, aperte = L.scava(n, rnd);
    if (g.anelli) L.aggiungiAnelli(n, aperte, g.anelli, rnd);
    const l = { grado, numero, n, aperte, entrata: Math.floor(rnd() * n), uscita: n * (n - 1) + Math.floor(rnd() * n) };
    l.punti = aperte.map((_, c) => c).filter(c => tipo(l, c) !== 'corridoio');
    if (!dentro(l.punti.length, g.punti)) return null;
    l.via = riduci(l, l.punti);
    if (!l.via) return null;
    l.collegamenti = Object.keys(l.via);
    if (g.anelli && l.collegamenti.length - l.punti.length + 1 !== g.anelli) return null;
    l.breve = viaBreve(l);
    if (!dentro(l.breve.length - 1, g.distanza)) return null;
    l.nomi = {};
    let k = 0;
    l.punti.forEach(p => { l.nomi[p] = p === l.entrata ? 'E' : p === l.uscita ? 'U' : LETTERE[k++]; });
    if (g.ridisegnata) {
      const v = riconoscibili(l), scelti = [];
      if (v.length < DA_TROVARE + 2) return null;
      while (scelti.length < DA_TROVARE) scelti.push(v.splice(Math.floor(rnd() * v.length), 1)[0]);
      l.cercati = scelti;
      l.altra = ridisegna(l, rnd);
    }
    return l;
  }

  /* Lo schema numero `numero` di un grado: sempre lo stesso, su ogni dispositivo. */
  function crea(grado, numero) {
    const rnd = L.casuale(numero * 7919 + GRADI[grado].n * 104729 + 57);
    for (let i = 0; i < 5000; i++) { const l = prova(grado, numero, rnd); if (l) return l; }
    throw new Error('Nessuno schema adatto: ' + grado + ' ' + numero);
  }

  /* Confronta ciò che lo studente ha messo con ciò che serve: elementi di troppo e mancanti. */
  function confronta(messi, giusti) {
    return { troppi: messi.filter(x => !giusti.includes(x)), mancano: giusti.filter(x => !messi.includes(x)) };
  }

  /* La domanda finale dei primi tre gradi: quanti collegamenti, come minimo, dall'entrata all'uscita? */
  function domanda(l) {
    const giusta = l.breve.length - 1, prima = Math.max(1, giusta - l.numero % 3);
    return { giusta, scelte: [prima, prima + 1, prima + 2] };
  }

  return { GRADI, MAX_NUMERO, crea, tipo, chiave, estremi, vicini, distanze, riconoscibili, confronta, domanda };
});
