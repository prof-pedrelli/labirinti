/* Labirinti – motore di «Trova la strada»: genera gli schemi e risponde alle domande sul percorso.
   «Guida il robot» (robot.js) e «La strada più corta» (corta.js) ne riusano i numeri casuali ripetibili, lo scavo e le ricerche.
   Solo logica, nessuna interfaccia: funziona nel browser (window.Labirinto) e in Node (require).
   Una cella è un numero: riga * n + colonna. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Labirinto = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Che cosa deve avere uno schema in ogni grado:
     strada = caselle dall'entrata all'uscita; bivi = bivi lungo la strada giusta;
     vicolo = caselle del ramo sbagliato più lungo che parte dalla strada giusta.
     Nei gradi con le tappe il labirinto ha anche degli anelli, quindi più strade verso l'uscita:
     anelli = muri tolti in più; tappe = caselle obbligatorie. Una sola strada tocca tutte le tappe senza ripassare. */
  const GRADI = {
    passeggiata: { nome: 'Passeggiata', n: 6, strada: [11, 20], bivi: [2, 4], vicolo: [2, 6] },
    sfida:       { nome: 'Sfida',       n: 9, strada: [22, 42], bivi: [5, 12], vicolo: [7, 18] },
    impresa:     { nome: 'Impresa',     n: 10, strada: [26, 60], bivi: [7, 24], anelli: 4, tappe: 1 },
    leggenda:    { nome: 'Leggenda',    n: 12, strada: [38, 90], bivi: [10, 36], anelli: 7, tappe: 3 }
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

  /* Scava un labirinto in cui tra due caselle esiste una sola strada.
     Con `via` (caselle in fila, facoltativa) quella strada c'è di sicuro e il resto le cresce intorno. */
  function scava(n, rnd, via) {
    const aperte = Array.from({ length: n * n }, () => []);
    const pila = via ? via.slice() : [Math.floor(rnd() * n * n)], viste = new Set(pila);
    if (via) via.forEach((c, i) => { if (i) { aperte[c].push(via[i - 1]); aperte[via[i - 1]].push(c); } });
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

  /* Toglie `quanti` muri per creare anelli. Solo tra caselle lontane: gli anelli minuscoli non sono una scelta vera. */
  function aggiungiAnelli(n, aperte, quanti, rnd) {
    for (let prove = 0; quanti > 0 && prove < 200; prove++) {
      const c = Math.floor(rnd() * n * n), v = vicine(n, c).filter(d => !aperte[c].includes(d));
      if (!v.length) continue;
      const d = v[Math.floor(rnd() * v.length)];
      if (strada(aperte, c, d).length < 10) continue;
      aperte[c].push(d); aperte[d].push(c); quanti--;
    }
  }

  /* Tutte le strade dall'entrata all'uscita che non ripassano sulla stessa casella; null se sono più di `max`. */
  function tutteLeStrade(aperte, da, a, max) {
    // prima si tolgono i vicoli ciechi: non portano mai all'uscita
    const vive = aperte.map(v => v.slice()), coda = vive.map((_, c) => c);
    for (const c of coda) {
      if (c === da || c === a || vive[c].length !== 1) continue;
      const d = vive[c][0];
      vive[c] = []; vive[d] = vive[d].filter(x => x !== c); coda.push(d);
    }
    const tutte = [], s = [da], usate = new Set(s);
    let passi = 0;
    function cerca(c) {
      if (++passi > 60000 || tutte.length > max) return;
      if (c === a) { tutte.push(s.slice()); return; }
      for (const d of vive[c]) if (!usate.has(d)) { usate.add(d); s.push(d); cerca(d); s.pop(); usate.delete(d); }
    }
    cerca(da);
    return passi > 60000 || tutte.length > max ? null : tutte;
  }

  /* Sceglie strada giusta e tappe: una sola strada le tocca tutte, ogni tappa è necessaria e non basta la via più breve. */
  function scegliTappe(l, g, rnd) {
    const tutte = tutteLeStrade(l.aperte, l.entrata, l.uscita, 400);
    if (!tutte || tutte.length < 3) return false;
    const breve = Math.min(...tutte.map(s => s.length)), insiemi = tutte.map(s => new Set(s));
    const quante = t => insiemi.filter(s => t.every(c => s.has(c))).length;
    for (let k = 0; k < 60; k++) {
      const s = tutte[Math.floor(rnd() * tutte.length)];
      if (s.length <= breve || fuori(s.length, g.strada) || fuori(s.filter(c => l.aperte[c].length > 2).length, g.bivi)) continue;
      const posti = [];
      while (posti.length < g.tappe) posti.push(3 + Math.floor(rnd() * (s.length - 6)));
      posti.sort((x, y) => x - y);
      if (posti.some((x, i) => i && x - posti[i - 1] < 5)) continue;
      const t = posti.map(i => s[i]);
      if (quante(t) !== 1 || t.some((_, i) => quante(t.filter((_, j) => j !== i)) === 1)) continue;
      l.soluzione = s; l.tappe = t;
      return true;
    }
    return false;
  }

  /* Uno schema con anelli e tappe: si riprova finché se ne trova uno adatto. */
  function creaConTappe(grado, numero, rnd) {
    const g = GRADI[grado], n = g.n;
    for (let i = 0; i < 2000; i++) {
      const aperte = scava(n, rnd);
      aggiungiAnelli(n, aperte, g.anelli, rnd);
      const l = { grado, numero, n, aperte, entrata: Math.floor(rnd() * n), uscita: n * (n - 1) + Math.floor(rnd() * n) };
      if (scegliTappe(l, g, rnd)) return l;
    }
    throw new Error('Nessuno schema adatto: ' + grado + ' ' + numero);
  }

  /* Lo schema numero `numero` di un grado: sempre lo stesso, su ogni dispositivo. */
  function crea(grado, numero) {
    const g = GRADI[grado], n = g.n;
    const rnd = casuale(numero * 7919 + n * 104729);
    if (g.tappe) return creaConTappe(grado, numero, rnd);
    let migliore = null, scarto = Infinity;
    for (let i = 0; i < 400 && scarto > 0; i++) {
      const aperte = scava(n, rnd);
      const entrata = Math.floor(rnd() * n), uscita = n * (n - 1) + Math.floor(rnd() * n);
      const l = { grado, numero, n, aperte, entrata, uscita, tappe: [], soluzione: strada(aperte, entrata, uscita) };
      const m = misura(l);
      const s = fuori(m.strada, g.strada) + fuori(m.bivi, g.bivi) + fuori(m.vicolo, g.vicolo);
      if (s < scarto) { scarto = s; migliore = l; }
    }
    return migliore;
  }

  function bivio(l, c) { return l.aperte[c].length + (c === l.entrata ? 1 : 0) + (c === l.uscita ? 1 : 0) >= 3; }

  function mancano(l, percorso) { return l.tappe.filter(c => !percorso.includes(c)); }
  function completa(l, percorso) { return percorso[percorso.length - 1] === l.uscita && !mancano(l, percorso).length; }

  /* La strada tracciata può arrivare all'uscita (toccando tutte le tappe) senza tornare indietro? */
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

  /* Il bivio importante (null = nessuno) e la casella giusta da prendere dopo. */
  function direzione(l, percorso) {
    const b = prossimoBivio(l, percorso), da = b === null ? percorso[percorso.length - 1] : b;
    return { bivio: b, casella: l.soluzione[l.soluzione.indexOf(da) + 1] };
  }

  return { GRADI, MAX_NUMERO, casuale, vicine, scava, aggiungiAnelli, crea, misura, strada, tutteLeStrade, bivio, mancano, completa, vaBene, prossimoBivio, direzione };
});
