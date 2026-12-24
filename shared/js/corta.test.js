/* Controlli sul motore di «La strada più corta»: node corta.test.js */
'use strict';
const L = require('./labirinto.js'), C = require('./corta.js');
let prove = 0, errori = 0;
function ok(c, m) { prove++; if (!c) { errori++; console.log('✗ ' + m); } }
/* Lunghezza minima calcolata in un altro modo: si migliorano le distanze finché non cambia più niente. */
function minima(l) {
  const d = Array(l.n * l.n).fill(Infinity);
  d[l.entrata] = 0;
  for (let cambia = true; cambia;) {
    cambia = false;
    l.aperte.forEach((v, c) => v.forEach(x => { const p = d[c] + (l.fango.includes(x) ? C.FANGO : 1); if (p < d[x]) { d[x] = p; cambia = true; } }));
  }
  return d[l.uscita];
}
/* Senza argomenti controlla tutti i gradi; «node corta.test.js leggenda» uno solo. */
for (const g of process.argv[2] ? [process.argv[2]] : Object.keys(C.GRADI)) {
  const d = C.GRADI[g], N = 250, tempi = [], diversi = new Set();
  let vie = 0, lung = 0, inPiu = 0;
  for (let k = 1; k <= N; k++) {
    const t = process.hrtime.bigint(), l = C.crea(g, k), nome = g + ' ' + k;
    tempi.push(Number(process.hrtime.bigint() - t) / 1e6);
    const tutte = L.tutteLeStrade(l.aperte, l.entrata, l.uscita, 1e6), p = tutte.map(s => C.passi(l, s)), sol = C.passi(l, l.soluzione);
    ok(tutte.every(s => C.valida(l, s)), nome + ': strade valide');
    ok(sol === minima(l), nome + ': la soluzione è la più corta');
    ok(p.filter(x => x === sol).length === 1, nome + ': una sola strada più corta');
    ok(tutte.length >= d.strade[0] && tutte.length <= d.strade[1], nome + ': numero di strade');
    ok(l.aperte.every((v, c) => v.every(x => l.aperte[x].includes(c))), nome + ': passaggi aperti nei due versi');
    ok(l.fango.length === (d.fango || 0), nome + ': fango');
    if (d.fango) ok(tutte.some(s => s.length < l.soluzione.length), nome + ': meno caselle non vuol dire meno passi');
    for (const trovate of [[], [l.soluzione, C.alternative(l)[0]], tutte]) {
      const q = C.domanda(l, trovate);
      ok(q.giusta === C.passi(l, q.altra) - sol && q.giusta > 0, nome + ': differenza giusta');
      ok(q.scelte.includes(q.giusta) && new Set(q.scelte).size === 3, nome + ': la risposta è tra le scelte');
      ok(q.tratto[0] === q.da && q.tratto.at(-1) === q.al && l.soluzione.includes(q.da) && l.soluzione.includes(q.al), nome + ': il tratto unisce due punti della soluzione');
    }
    vie += tutte.length; lung += sol; inPiu += C.domanda(l, []).giusta;
    diversi.add(JSON.stringify([l.aperte, l.entrata, l.uscita]));
  }
  ok(JSON.stringify(C.crea(g, 42)) === JSON.stringify(C.crea(g, 42)), g + ': stesso numero, stesso schema');
  tempi.sort((a, b) => a - b);
  console.log(g, 'schemi diversi', diversi.size + '/' + N, 'strade', (vie / N).toFixed(1), 'passi', (lung / N).toFixed(1), 'passi in più', (inPiu / N).toFixed(1),
    'tempo tipico', tempi[N / 2].toFixed(0) + ' ms, più lento', tempi[N - 1].toFixed(0) + ' ms');
}
console.log(errori ? errori + ' errori su ' + prove : 'OK: ' + prove + ' controlli');
process.exit(errori ? 1 : 0);
