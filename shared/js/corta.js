/* Labirinti – motore di «La strada più corta»: labirinti con più strade, lunghezze, confronto tra due strade.
   Usa labirinto.js. Solo logica, nessuna interfaccia: funziona nel browser (window.Corta) e in Node (require).
   Una strada è un elenco di caselle senza ripetizioni. La lunghezza si misura in passi: entrare in una casella vale 1 passo,
   nel fango (solo Leggenda) ne vale FANGO. L'entrata è il punto di partenza e non si conta. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./labirinto.js'));
  else root.Corta = factory(root.Labirinto);
})(typeof self !== 'undefined' ? self : this, function (L) {
  'use strict';

  const FANGO = 3, MAX_NUMERO = L.MAX_NUMERO;
  /* anelli = muri tolti in più; strade = quante strade diverse portano all'uscita; passi = lunghezza della più corta;
     scarto = passi in più della seconda strada più corta (sempre pari, perché le caselle sono a scacchiera);
     lontano = almeno a un bivio la strada più corta si allontana dall'uscita, mentre un'altra strada ci si avvicina;
     fango = quante caselle di fango: la strada con meno caselle non è quella con meno passi. */
  const GRADI = {
    passeggiata: { nome: 'Passeggiata', n: 5, anelli: 2, strade: [2, 4], passi: [8, 16], scarto: [2, 6] },
    sfida:       { nome: 'Sfida',       n: 7, anelli: 4, strade: [5, 12], passi: [12, 24], scarto: [2, 4] },
    impresa:     { nome: 'Impresa',     n: 9, anelli: 5, strade: [8, 20], passi: [18, 36], scarto: [2, 4], lontano: true },
    leggenda:    { nome: 'Leggenda',    n: 10, anelli: 6, strade: [10, 30], passi: [24, 50], scarto: [2, 4], fango: 9 }
  };

  function dentro(v, lim) { return v >= lim[0] && v <= lim[1]; }
  function costo(l, c) { return l.fango.includes(c) ? FANGO : 1; }
  /* Quanti passi è lunga una strada, o un suo tratto. */
  function passi(l, s) { return s.slice(1).reduce((t, c) => t + costo(l, c), 0); }

  /* Confronta la strada `a` con la strada `b`: se si separano una volta sola, dà le caselle in cui si separano (`da`) e si
     ritrovano (`al`) e i passi dei due tratti in mezzo; altrimenti null. */
  function confronta(l, a, b) {
    let i = 0, j = 0;
    while (i < a.length && a[i] === b[i]) i++;
    if (i === a.length) return null;
    while (a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    const ta = a.slice(i - 1, a.length - j + 1), tb = b.slice(i - 1, b.length - j + 1);
    if (ta.slice(1, -1).some(c => tb.includes(c))) return null;
    return { da: a[i - 1], al: a[a.length - j], passiA: passi(l, ta), passiB: passi(l, tb), trattoB: tb };
  }

  /* A un bivio della soluzione che cosa sembra meglio? Vero se un'altra strada va verso l'uscita e la più corta no. */
  function siAllontana(l, tutte) {
    const n = l.n, dist = c => Math.abs(Math.floor(c / n) - Math.floor(l.uscita / n)) + Math.abs(c % n - l.uscita % n);
    return l.soluzione.slice(0, -1).some(function (c, i) {
      if (dist(l.soluzione[i + 1]) < dist(c)) return false;
      const prima = l.soluzione.slice(0, i + 1);
      return tutte.some(s => dist(s[i + 1]) < dist(c) && prima.every((x, k) => s[k] === x));
    });
  }

  /* Le strade che si separano dalla soluzione una volta sola, dalla più corta: servono per la domanda finale. */
  function alternative(l) {
    return L.tutteLeStrade(l.aperte, l.entrata, l.uscita, 1000)
      .filter(s => s.join() !== l.soluzione.join() && confronta(l, l.soluzione, s))
      .sort((x, y) => passi(l, x) - passi(l, y) || x.length - y.length);
  }

  function prova(grado, numero, rnd) {
    const g = GRADI[grado], n = g.n, aperte = L.scava(n, rnd);
    L.aggiungiAnelli(n, aperte, g.anelli, rnd);
    const l = { grado, numero, n, aperte, entrata: Math.floor(rnd() * n), uscita: n * (n - 1) + Math.floor(rnd() * n), tappe: [], fango: [], soluzione: null };
    while (l.fango.length < (g.fango || 0)) {
      const c = Math.floor(rnd() * n * n);
      if (c !== l.entrata && c !== l.uscita && !l.fango.includes(c)) l.fango.push(c);
    }
    const tutte = L.tutteLeStrade(aperte, l.entrata, l.uscita, g.strade[1]);
    if (!tutte || tutte.length < g.strade[0]) return null;
    const m = tutte.map(s => ({ s, p: passi(l, s) })).sort((x, y) => x.p - y.p);
    if (!dentro(m[0].p, g.passi) || !dentro(m[1].p - m[0].p, g.scarto)) return null;
    l.soluzione = m[0].s;
    if (g.fango && !tutte.some(s => s.length < l.soluzione.length)) return null;
    if (g.lontano && !siAllontana(l, tutte)) return null;
    return alternative(l).length ? l : null;
  }

  /* Lo schema numero `numero` di un grado: sempre lo stesso, su ogni dispositivo. */
  function crea(grado, numero) {
    const rnd = L.casuale(numero * 7919 + GRADI[grado].n * 104729 + 31);
    for (let i = 0; i < 5000; i++) { const l = prova(grado, numero, rnd); if (l) return l; }
    throw new Error('Nessuno schema adatto: ' + grado + ' ' + numero);
  }

  /* La domanda finale: quanti passi in più fa un'altra strada? Se possibile una che non è tra le `trovate`,
     così non basta una sottrazione tra due lunghezze già scritte. Non è sempre la seconda più corta: la differenza sarebbe quasi sempre 2. */
  function domanda(l, trovate) {
    const viste = trovate.map(s => s.join()), v = alternative(l);
    const vicine = v.filter(s => passi(l, s) - passi(l, l.soluzione) <= 10), buone = vicine.length ? vicine : v;
    const nuove = buone.filter(s => !viste.includes(s.join())), tra = (nuove.length ? nuove : buone).slice(0, 6);
    const altra = tra[l.numero % tra.length];
    const c = confronta(l, l.soluzione, altra), giusta = c.passiB - c.passiA;
    const prima = Math.max(2, giusta - 2 * (l.numero % 3));
    return { altra, da: c.da, al: c.al, mia: c.passiA, sua: c.passiB, tratto: c.trattoB, giusta, scelte: [prima, prima + 2, prima + 4] };
  }

  /* Una strada valida: caselle collegate, nessuna ripetuta, si parte dall'entrata. */
  function valida(l, s) {
    return Array.isArray(s) && s[0] === l.entrata && new Set(s).size === s.length && s.every((c, i) => !i || l.aperte[s[i - 1]].includes(c));
  }

  return { GRADI, FANGO, MAX_NUMERO, crea, passi, confronta, alternative, domanda, valida };
});
