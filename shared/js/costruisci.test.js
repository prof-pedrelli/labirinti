/* Controlli sul motore di «Costruisci il labirinto»: node costruisci.test.js */
'use strict';
const L = require('./labirinto.js'), C = require('./costruisci.js');
let prove = 0, errori = 0;
function ok(c, m) { prove++; if (!c) { errori++; console.log('✗ ' + m); } }
/* Uno studente che segue sempre il terzo aiuto: deve arrivare a un labirinto riuscito. */
function segui(l, muri) {
  let meta = null, passi = 0;
  while (!C.riuscito(l, muri) && passi++ < 80) {
    meta = C.meta(l, muri, meta);
    const c = C.consiglio(l, muri, meta);
    if (!c || c.togli === undefined || c.metti === undefined || c.caselle.length < 1 || l.dati.includes(c.togli) || muri.includes(c.metti)) return null;
    if (c.togli !== null) muri = muri.filter(m => m !== c.togli);
    if (c.metti !== null) muri = muri.concat(c.metti);
  }
  return C.riuscito(l, muri) ? passi : null;
}
/* Senza argomenti controlla tutti i gradi; «node costruisci.test.js leggenda» uno solo. */
for (const g of process.argv[2] ? [process.argv[2]] : Object.keys(C.GRADI)) {
  const d = C.GRADI[g], N = 150, crea = [], meta = [], diversi = new Set(), strade = {}, vicoli = {};
  let cambi = 0;
  const cronometra = (dove, f) => { const t = process.hrtime.bigint(), x = f(); dove.push(Number(process.hrtime.bigint() - t) / 1e6); return x; };
  for (let k = 1; k <= N; k++) {
    const l = cronometra(crea, () => C.crea(g, k)), nome = g + ' ' + k, e = C.esamina(l, l.soluzione);
    ok(C.riuscito(l, l.soluzione), nome + ': il labirinto di partenza rispetta le richieste');
    ok(l.dati.length === d.dati && !C.riuscito(l, l.dati), nome + ': muri già messi, e non bastano');
    ok(l.soluzione.length === C.muriGiusti(l.n, l.giri), nome + ': numero di muri');
    ok(L.tutteLeStrade(C.aperteDa(l.n, l.soluzione), l.entrata, l.uscita, 50).length === l.giri + 1, nome + ': quante strade');
    ok(C.inGiro(l, l.soluzione).length === 0 === !l.giri, nome + ': caselle in un giro');
    // muri a caso: gli aiuti devono portare comunque a un labirinto riuscito
    const rnd = L.casuale(k), liberi = C.posti(l.n).filter(m => !l.dati.includes(m)), caso = l.dati.concat(liberi.filter(() => rnd() < .45));
    const x = C.esamina(l, caso);
    ok(x.chiuse.length === 0 === (new Set([...Array(l.n * l.n).keys()].filter(c => c === l.entrata || L.strada(x.aperte, l.entrata, c)[0] === l.entrata)).size === l.n * l.n), nome + ': caselle chiuse');
    const vicina = cronometra(meta, () => C.meta(l, caso, null));
    ok(C.riuscito(l, vicina), nome + ': la meta degli aiuti è un labirinto riuscito');
    const v = C.differenze(caso, vicina), s = C.differenze(caso, l.soluzione);
    ok(v.togli.length + v.metti.length <= s.togli.length + s.metti.length, nome + ': la meta non è più lontana della soluzione');
    if (k <= 40) { ok(segui(l, caso) !== null, nome + ': aiuti da muri a caso'); ok(segui(l, l.dati) !== null, nome + ': aiuti dall\'inizio'); }
    cambi += v.togli.length + v.metti.length;
    if (l.strade) strade[l.strade] = (strade[l.strade] || 0) + 1;
    if (l.vicoli) vicoli[e.vicoli.length] = (vicoli[e.vicoli.length] || 0) + 1;
    diversi.add(JSON.stringify([l.dati, l.entrata, l.uscita, l.strade, l.vicoli]));
  }
  ok(JSON.stringify(C.crea(g, 42)) === JSON.stringify(C.crea(g, 42)), g + ': stesso numero, stesso schema');
  const t = v => { v.sort((a, b) => a - b); return v[N / 2].toFixed(0) + '/' + v[N - 1].toFixed(0) + ' ms'; };
  console.log(g, 'schemi diversi', diversi.size + '/' + N, 'muri da mettere', C.muriGiusti(d.n, d.giri || 0) - d.dati, 'strade', Object.keys(strade).length, 'vicoli', JSON.stringify(vicoli),
    'crea', t(crea), 'aiuto', t(meta));
}
console.log(errori ? errori + ' errori su ' + prove : 'OK: ' + prove + ' controlli');
process.exit(errori ? 1 : 0);
