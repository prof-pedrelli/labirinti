/* Labirinti – motore di «Costruisci il labirinto»: griglia da dividere con i muri, richieste da rispettare, controllo e aiuti.
   Usa labirinto.js. Solo logica, nessuna interfaccia: funziona nel browser (window.Costruisci) e in Node (require).
   Un muro sta tra due caselle vicine ed è un numero: casella * 2 se è alla sua destra, casella * 2 + 1 se è sotto.
   Va bene qualunque labirinto che rispetti le richieste, non solo quello da cui è nato lo schema. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./labirinto.js'));
  else root.Costruisci = factory(root.Labirinto);
})(typeof self !== 'undefined' ? self : this, function (L) {
  'use strict';

  const MAX_NUMERO = L.MAX_NUMERO;
  /* dati = muri già messi, che non si possono togliere; strada = caselle dall'entrata all'uscita, contando anche loro;
     vicoli = vicoli ciechi; giri = giri chiusi richiesti (se manca, nessuno): con un giro le strade sono due;
     vivo = le richieste e le caselle da sistemare si aggiornano a ogni muro, senza premere «Controlla». */
  const GRADI = {
    passeggiata: { nome: 'Passeggiata', n: 5, dati: 7, vivo: true },
    sfida:       { nome: 'Sfida',       n: 6, dati: 11, strada: [14, 24] },
    impresa:     { nome: 'Impresa',     n: 6, dati: 8, strada: [14, 24], vicoli: [4, 8] },
    leggenda:    { nome: 'Leggenda',    n: 7, dati: 13, strada: [13, 30], vicoli: [5, 10], giri: 1 }
  };

  function dentro(v, lim) { return v >= lim[0] && v <= lim[1]; }
  function estremi(n, m) { const c = m >> 1; return [c, m % 2 ? c + n : c + 1]; }
  function muro(n, a, b) { const c = Math.min(a, b); return Math.abs(a - b) === 1 ? c * 2 : c * 2 + 1; }
  /* Tutti i posti in cui può stare un muro interno. */
  function posti(n) {
    const v = [];
    for (let c = 0; c < n * n; c++) { if (c % n < n - 1) v.push(c * 2); if (c < n * (n - 1)) v.push(c * 2 + 1); }
    return v;
  }
  function aperteDa(n, muri) {
    const chiusi = new Set(muri), aperte = Array.from({ length: n * n }, () => []);
    posti(n).forEach(function (m) { if (!chiusi.has(m)) { const [a, b] = estremi(n, m); aperte[a].push(b); aperte[b].push(a); } });
    return aperte;
  }
  function raggiunte(aperte, da) {
    const viste = new Set([da]);
    for (const c of viste) aperte[c].forEach(d => viste.add(d));
    return viste;
  }
  function mescola(v, rnd) {
    for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; }
    return v;
  }

  /* Quanti muri interni ha un labirinto con tutte le caselle raggiungibili e `giri` giri chiusi: è sempre lo stesso numero. */
  function muriGiusti(n, giri) { return posti(n).length - (n * n - 1 + giri); }

  /* Com'è fatto il labirinto con questi muri. `strade` = lunghezze delle strade dall'entrata all'uscita, dalla più corta;
     null finché ci sono caselle chiuse o giri di troppo, perché non ha ancora senso contarle. */
  function esamina(l, muri) {
    const aperte = aperteDa(l.n, muri), viste = raggiunte(aperte, l.entrata), tutte = aperte.map((_, c) => c);
    const chiuse = tutte.filter(c => !viste.has(c)), pezzi = [viste];
    chiuse.forEach(c => { if (!pezzi.some(p => p.has(c))) pezzi.push(raggiunte(aperte, c)); });
    const giri = aperte.reduce((t, v) => t + v.length, 0) / 2 - l.n * l.n + pezzi.length;
    const vie = chiuse.length || giri > l.giri ? null : L.tutteLeStrade(aperte, l.entrata, l.uscita, 4).sort((a, b) => a.length - b.length);
    return {
      aperte, chiuse, giri, vie, strade: vie && vie.map(s => s.length),
      vicoli: tutte.filter(c => c !== l.entrata && c !== l.uscita && aperte[c].length === 1)
    };
  }

  /* Le richieste dello schema, nell'ordine in cui conviene sistemarle. va: true, false o null (non si può ancora dire). */
  function richieste(l, e) {
    const v = [{ id: 'chiuse', va: !e.chiuse.length }, { id: 'giri', va: e.giri === l.giri }];
    if (l.strade) v.push({ id: 'strada', va: e.strade && e.giri === l.giri ? String(e.strade) === String(l.strade) : null });
    if (l.vicoli !== undefined) v.push({ id: 'vicoli', va: e.vicoli.length === l.vicoli });
    return v;
  }
  function riuscito(l, muri) { return l.dati.every(m => muri.includes(m)) && richieste(l, esamina(l, muri)).every(r => r.va); }

  /* Le caselle che stanno in un giro chiuso: quelle ai lati di un passaggio che si può chiudere senza isolare niente. */
  function inGiro(l, muri) {
    const aperte = aperteDa(l.n, muri), v = new Set();
    posti(l.n).forEach(function (m) {
      if (muri.includes(m)) return;
      const [a, b] = estremi(l.n, m);
      if (raggiunte(aperteDa(l.n, muri.concat(m)), a).has(b)) { v.add(a); v.add(b); }
    });
    return [...v].sort((a, b) => a - b);
  }

  function differenze(da, a) { return { togli: da.filter(m => !a.includes(m)), metti: a.filter(m => !da.includes(m)) }; }
  function distanza(da, a) { const d = differenze(da, a); return d.togli.length + d.metti.length; }

  /* Un labirinto che rispetta tutte le richieste e somiglia a quello dello studente. Prima si sistemano caselle chiuse e giri
     cambiando meno muri possibile, poi si sposta un muro alla volta avvicinandosi alle altre richieste. null se non lo trova. */
  function vicino(l, muri, rnd) {
    const n = l.n, tutti = posti(n), messi = new Set(muri), fissi = new Set(l.dati);
    const gruppo = Array.from({ length: n * n }, (_, c) => c), capo = c => { while (gruppo[c] !== c) c = gruppo[c]; return c; };
    const liberi = tutti.filter(m => !fissi.has(m)), passaggi = [], scartati = [];
    mescola(liberi.filter(m => !messi.has(m)), rnd).concat(mescola(liberi.filter(m => messi.has(m)), rnd)).forEach(function (m) {
      const [a, b] = estremi(n, m).map(capo);
      if (a === b) scartati.push(m); else { gruppo[a] = b; passaggi.push(m); }
    });
    for (let i = 0; i < l.giri; i++) passaggi.push(scartati.shift());
    let ora = l.dati.concat(scartati.sort((a, b) => a - b));
    const costo = function (v) {
      const e = esamina(l, v);
      if (e.chiuse.length) return Infinity;
      let c = 0;
      if (l.strade) c += e.strade.length === l.strade.length ? e.strade.reduce((t, s, i) => t + Math.abs(s - l.strade[i]), 0) : 12;
      if (l.vicoli !== undefined) c += 2 * Math.abs(e.vicoli.length - l.vicoli);
      return c;
    };
    let c = costo(ora);
    for (let i = 0; i < 2500 && c > 0; i++) {
      const mobili = ora.filter(m => !fissi.has(m)), via = mobili[Math.floor(rnd() * mobili.length)];
      const altri = liberi.filter(m => !ora.includes(m)), nuovo = altri[Math.floor(rnd() * altri.length)];
      const prova = ora.filter(m => m !== via).concat(nuovo), k = costo(prova);
      // si preferiscono i cambi che riportano verso i muri dello studente
      const peso = k - c + .3 * ((messi.has(via) ? 1 : -1) + (messi.has(nuovo) ? -1 : 1));
      if (k < Infinity && (peso <= 0 || rnd() < Math.exp(-peso / 1.2))) { ora = prova; c = k; }
    }
    return c > 0 ? null : ora.sort((a, b) => a - b);
  }
  /* La meta degli aiuti: il labirinto riuscito più simile a quello dello studente tra quello di prima (`vecchia`), alcuni nuovi
     e quello da cui è nato lo schema. Tenendo la vecchia, chi segue gli aiuti si avvicina sempre. */
  function meta(l, muri, vecchia) {
    const rnd = L.casuale(muri.reduce((t, m) => Math.imul(t, 31) + m | 0, l.numero)), v = [l.soluzione];
    if (vecchia) v.push(vecchia);
    for (let i = 0; i < 4; i++) { const x = vicino(l, muri, rnd); if (x) v.push(x); }
    return v.reduce((m, x) => (distanza(muri, x) < distanza(muri, m) ? x : m));
  }

  /* Il prossimo cambio verso `a`: che cosa sistemare, le caselle da guardare, i muri da togliere e da mettere. */
  function consiglio(l, muri, a) {
    const e = esamina(l, muri), { togli, metti } = differenze(muri, a);
    const giro = (aperte, x, y) => L.strada(aperte.map((v, c) => v.filter(d => !(c === x && d === y || c === y && d === x))), x, y);
    if (e.chiuse.length) {
      const chiuse = new Set(e.chiuse), m = togli.find(x => { const [p, q] = estremi(l.n, x); return chiuse.has(p) !== chiuse.has(q); });
      const [p, q] = estremi(l.n, m);
      return { tipo: 'chiuse', caselle: [...raggiunte(e.aperte, chiuse.has(p) ? p : q)], togli: m, metti: null };
    }
    if (e.giri > l.giri) {
      // tra i giri da interrompere si sceglie il più corto: è il più facile da vedere
      const g = metti.map(m => { const [p, q] = estremi(l.n, m); return { m, via: giro(e.aperte, p, q), q }; })
        .filter(x => x.via.length > 1 && x.via.at(-1) === x.q).sort((x, y) => x.via.length - y.via.length)[0];
      return { tipo: 'giri', caselle: g.via, togli: null, metti: g.m };
    }
    if (!togli.length) return null;
    const m = togli[0], [p, q] = estremi(l.n, m);
    if (e.giri < l.giri) return { tipo: 'manca', caselle: [p, q], togli: m, metti: null };
    // la struttura è giusta: si toglie un muro e se ne mette uno sul giro che si forma, così resta giusta
    const senza = aperteDa(l.n, muri.filter(x => x !== m));
    const nuovo = metti.find(x => { const [u, v] = estremi(l.n, x); return raggiunte(aperteDa(l.n, muri.filter(y => y !== m).concat(x)), u).has(v); });
    return { tipo: richieste(l, e).find(r => !r.va).id, caselle: [...new Set([p, q].concat(estremi(l.n, nuovo)))].filter(c => senza[c]), togli: m, metti: nuovo };
  }

  function prova(grado, numero, rnd) {
    const g = GRADI[grado], n = g.n, aperte = L.scava(n, rnd);
    if (g.giri) L.aggiungiAnelli(n, aperte, g.giri, rnd);
    const l = { grado, numero, n, entrata: Math.floor(rnd() * n), uscita: n * (n - 1) + Math.floor(rnd() * n), giri: g.giri || 0 };
    l.soluzione = posti(n).filter(m => { const [a, b] = estremi(n, m); return !aperte[a].includes(b); });
    const e = esamina(l, l.soluzione);
    if (e.giri !== l.giri || e.strade.length !== l.giri + 1) return null;
    if (g.strada) { if (!e.strade.every(s => dentro(s, g.strada))) return null; l.strade = e.strade; }
    if (new Set(e.strade).size !== e.strade.length) return null;
    if (g.vicoli) { if (!dentro(e.vicoli.length, g.vicoli)) return null; l.vicoli = e.vicoli.length; }
    l.dati = mescola(l.soluzione.slice(), rnd).slice(0, g.dati).sort((a, b) => a - b);
    return l;
  }
  /* Lo schema numero `numero` di un grado: sempre lo stesso, su ogni dispositivo. */
  function crea(grado, numero) {
    const rnd = L.casuale(numero * 7919 + Object.keys(GRADI).indexOf(grado) * 104729 + 91);
    for (let i = 0; i < 5000; i++) { const l = prova(grado, numero, rnd); if (l) return l; }
    throw new Error('Nessuno schema adatto: ' + grado + ' ' + numero);
  }

  return { GRADI, MAX_NUMERO, crea, posti, estremi, muro, aperteDa, muriGiusti, esamina, richieste, riuscito, inGiro, differenze, meta, consiglio };
});
