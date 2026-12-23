/* Controlli sul motore: node labirinto.test.js */
'use strict';
const L = require('./labirinto.js');
let prove = 0, errori = 0;
function ok(c, m) { prove++; if (!c) { errori++; console.log('✗ ' + m); } }
for (const g of Object.keys(L.GRADI).filter(x => !L.GRADI[x].tappe)) {
  const d = L.GRADI[g], somma = { strada: 0, bivi: 0, vicolo: 0 }, N = 1500, diversi = new Set();
  let peggio = 0;
  for (let k = 1; k <= N; k++) {
    const t = process.hrtime.bigint(), l = L.crea(g, k);
    peggio = Math.max(peggio, Number(process.hrtime.bigint() - t) / 1e6);
    const m = L.misura(l), nome = g + ' ' + k;
    ok(l.aperte.reduce((a, x) => a + x.length, 0) / 2 === d.n * d.n - 1, nome + ': una sola strada possibile');
    ok(l.aperte.every((_, c) => L.strada(l.aperte, l.entrata, c)[0] === l.entrata), nome + ': tutte le caselle raggiungibili');
    ok(l.soluzione.every((c, i, s) => !i || l.aperte[s[i - 1]].includes(c)), nome + ': la soluzione non attraversa muri');
    for (const x of ['strada', 'bivi', 'vicolo']) { ok(m[x] >= d[x][0] && m[x] <= d[x][1], nome + ': ' + x + ' = ' + m[x]); somma[x] += m[x]; }
    ok(L.vaBene(l, l.soluzione.slice(0, 5)), nome + ': vaBene sulla strada giusta');
    const b = l.soluzione.findIndex((c, i) => l.aperte[c].some(x => x !== l.soluzione[i - 1] && x !== l.soluzione[i + 1]));
    const ramo = l.aperte[l.soluzione[b]].find(x => !l.soluzione.includes(x));
    const sbagliata = l.soluzione.slice(0, b + 1).concat(ramo);
    ok(!L.vaBene(l, sbagliata) && L.prossimoBivio(l, sbagliata) === l.soluzione[b] && L.direzione(l, sbagliata).casella === l.soluzione[b + 1], nome + ': riconosce il ramo sbagliato e il bivio a cui tornare');
    diversi.add(JSON.stringify([l.aperte, l.entrata, l.uscita]));
  }
  ok(JSON.stringify(L.crea(g, 42)) === JSON.stringify(L.crea(g, 42)), g + ': stesso numero, stesso schema');
  console.log(g, 'schemi diversi', diversi.size + '/' + N, 'medie', Object.keys(somma).map(x => x + ' ' + (somma[x] / N).toFixed(1)).join(', '), 'più lento', peggio.toFixed(0) + ' ms');
}
for (const g of Object.keys(L.GRADI).filter(x => L.GRADI[x].tappe)) {
  const d = L.GRADI[g], N = 300, tempi = [];
  let lung = 0, vie = 0;
  for (let k = 1; k <= N; k++) {
    const t = process.hrtime.bigint(), l = L.crea(g, k), nome = g + ' ' + k;
    tempi.push(Number(process.hrtime.bigint() - t) / 1e6);
    const tutte = L.tutteLeStrade(l.aperte, l.entrata, l.uscita, 1e6), buone = tutte.filter(s => L.completa(l, s));
    ok(l.tappe.length === d.tappe, nome + ': numero di tappe');
    ok(buone.length === 1 && String(buone[0]) === String(l.soluzione), nome + ': una sola strada tocca tutte le tappe');
    ok(l.soluzione.every((c, i, s) => !i || l.aperte[s[i - 1]].includes(c)), nome + ': la soluzione non attraversa muri');
    ok(tutte.some(s => s.length < l.soluzione.length), nome + ': la via più breve non basta');
    ok(l.aperte.every((v, c) => v.every(x => l.aperte[x].includes(c))), nome + ': passaggi aperti nei due versi');
    ok(l.aperte.every((_, c) => L.strada(l.aperte, l.entrata, c)[0] === l.entrata), nome + ': tutte le caselle raggiungibili');
    lung += l.soluzione.length; vie += tutte.length;
  }
  ok(JSON.stringify(L.crea(g, 42)) === JSON.stringify(L.crea(g, 42)), g + ': stesso numero, stesso schema');
  tempi.sort((a, b) => a - b);
  console.log(g, 'media strada', (lung / N).toFixed(1), 'strade verso l\'uscita', (vie / N).toFixed(1), 'tempo tipico', tempi[N / 2].toFixed(0) + ' ms, più lento', tempi[N - 1].toFixed(0) + ' ms');
}
console.log(errori ? errori + ' errori su ' + prove : 'OK: ' + prove + ' controlli');
process.exit(errori ? 1 : 0);
