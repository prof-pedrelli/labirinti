/* Labirinti – motore di «Trova la strada»: genera gli schemi e risponde alle domande sul percorso.
   Solo logica, nessuna interfaccia: funziona nel browser (window.Labirinto) e in Node (require).
   Una cella è un numero: riga * n + colonna. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Labirinto = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Che cosa deve avere uno schema in ogni grado:
     strada = caselle dall'entrata all'uscita; bivi = bivi lungo la strada giusta;
     vicolo = caselle del ramo sbagliato più lungo che parte dalla strada giusta. */
  const GRADI = {
    passeggiata: { nome: 'Passeggiata', n: 6, strada: [11, 20], bivi: [2, 4], vicolo: [2, 6] },
    sfida:       { nome: 'Sfida',       n: 9, strada: [22, 42], bivi: [5, 12], vicolo: [7, 18] }
  };
  const MAX_NUMERO = 9999;

  /* Numeri casuali ripetibili: lo stesso seme dà sempre la stessa serie (mulberry32). */
  function casuale(seme) {
    let a = seme >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function vicine(n, c) {
    const r = Math.floor(c / n), k = c % n, v = [];
    if (r > 0) v.push(c - n);
    if (k < n - 1) v.push(c + 1);
    if (r < n - 1) v.push(c + n);
    if (k > 0) v.push(c - 1);
    return v;
  }

  /* Scava un labirinto in cui tra due caselle esiste una sola strada. */
  function scava(n, rnd) {
    const aperte = Array.from({ length: n * n }, () => []);
    const viste = new Set(), pila = [Math.floor(rnd() * n * n)];
    viste.add(pila[0]);
    while (pila.length) {
      // di solito si continua dall'ultima casella; ogni tanto da una a caso, così nascono più rami
      const i = rnd() < 0.8 ? pila.length - 1 : Math.floor(rnd() * pila.length);
      const c = pila[i], libere = vicine(n, c).filter(x => !viste.has(x));
      if (!libere.length) { pila.splice(i, 1); continue; }
      const d = libere[Math.floor(rnd() * libere.length)];
      aperte[c].push(d); aperte[d].push(c);
      viste.add(d); pila.push(d);
    }
    return aperte;
  }

  function strada(aperte, da, a) {
    const prima = new Map([[da, null]]), coda = [da];
    for (const c of coda) {
      if (c === a) break;
      for (const d of aperte[c]) if (!prima.has(d)) { prima.set(d, c); coda.push(d); }
    }
    const s = [];
    for (let c = a; c !== null && c !== undefined; c = prima.get(c)) s.unshift(c);
    return s;
  }

  function profondita(aperte, c, da) {
    let m = 0;
    for (const d of aperte[c]) if (d !== da) m = Math.max(m, profondita(aperte, d, c));
    return m + 1;
  }

  function misura(l) {
    const sol = new Set(l.soluzione);
    let bivi = 0, vicolo = 0;
    l.soluzione.forEach(function (c) {
      const rami = l.aperte[c].filter(d => !sol.has(d));
      if (rami.length) bivi++;
      rami.forEach(d => { vicolo = Math.max(vicolo, profondita(l.aperte, d, c)); });
    });
    return { strada: l.soluzione.length, bivi, vicolo };
  }

  function fuori(v, lim) { return v < lim[0] ? lim[0] - v : v > lim[1] ? v - lim[1] : 0; }

  /* Lo schema numero `numero` di un grado: sempre lo stesso, su ogni dispositivo. */
  function crea(grado, numero) {
    const g = GRADI[grado], n = g.n;
    const rnd = casuale(numero * 7919 + n * 104729);
    let migliore = null, scarto = Infinity;
    for (let i = 0; i < 400 && scarto > 0; i++) {
      const aperte = scava(n, rnd);
      const entrata = Math.floor(rnd() * n), uscita = n * (n - 1) + Math.floor(rnd() * n);
      const l = { grado, numero, n, aperte, entrata, uscita, soluzione: strada(aperte, entrata, uscita) };
      const m = misura(l);
      const s = fuori(m.strada, g.strada) + fuori(m.bivi, g.bivi) + fuori(m.vicolo, g.vicolo);
      if (s < scarto) { scarto = s; migliore = l; }
    }
    return migliore;
  }

  function bivio(l, c) { return l.aperte[c].length + (c === l.entrata ? 1 : 0) + (c === l.uscita ? 1 : 0) >= 3; }

  /* La strada tracciata può arrivare all'uscita senza tornare indietro? */
  function vaBene(l, percorso) { return percorso.every((c, i) => l.soluzione[i] === c); }

  /* Il prossimo bivio importante: più avanti se la strada va bene, altrimenti quello a cui tornare. null = nessuno. */
  function prossimoBivio(l, percorso) {
    if (vaBene(l, percorso)) {
      const c = l.soluzione.slice(percorso.length - 1).filter(x => x !== l.uscita && bivio(l, x))[0];
      return c === undefined ? null : c;
    }
    let i = 0;
    while (l.soluzione[i] === percorso[i]) i++;
    return l.soluzione[i - 1];
  }

  return { GRADI, MAX_NUMERO, crea, misura, strada, bivio, vaBene, prossimoBivio };
});
