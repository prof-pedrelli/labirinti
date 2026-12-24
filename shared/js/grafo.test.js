/* Controlli sul motore di «Dal labirinto alla mappa»: node grafo.test.js */
'use strict';
const L = require('./labirinto.js'), G = require('./grafo.js');
let prove = 0, errori = 0;
function ok(c, m) { prove++; if (!c) { errori++; console.log('✗ ' + m); } }
/* Tutti i modi di sovrapporre la mappa a sé stessa tenendo ferme entrata e uscita: per ogni punto, dove può finire. */
function sovrapposizioni(l) {
  const vic = {}, dove = {}, m = {}, usati = new Set();
  l.punti.forEach(p => { vic[p] = new Set(G.vicini(l, p)); dove[p] = new Set(); });
  const ordine = Object.keys(G.distanze(l)).map(Number).sort((a, b) => G.distanze(l)[a] - G.distanze(l)[b]);
  (function cerca(i) {
    if (i === ordine.length) { ordine.forEach(p => dove[p].add(m[p])); return; }
    const p = ordine[i];
    for (const q of l.punti) {
      if (usati.has(q) || vic[p].size !== vic[q].size || (p === l.entrata) !== (q === l.entrata) || (p === l.uscita) !== (q === l.uscita)) continue;
      if (!ordine.slice(0, i).every(r => vic[p].has(r) === vic[q].has(m[r]))) continue;
      m[p] = q; usati.add(q); cerca(i + 1); usati.delete(q);
    }
  })(0);
  return dove;
}
/* Senza argomenti controlla tutti i gradi; «node grafo.test.js leggenda» uno solo. */
for (const g of process.argv[2] ? [process.argv[2]] : Object.keys(G.GRADI)) {
  const d = G.GRADI[g], N = 250, tempi = [], diversi = new Set();
  let punti = 0, linee = 0, dist = 0;
  for (let k = 1; k <= N; k++) {
    const t = process.hrtime.bigint(), l = G.crea(g, k), nome = g + ' ' + k;
    tempi.push(Number(process.hrtime.bigint() - t) / 1e6);
    const libere = l.aperte.map((v, c) => c).filter(c => c !== l.entrata && c !== l.uscita && l.aperte[c].length === 2);
    ok(l.punti.length === l.n * l.n - libere.length, nome + ': tutti i punti e solo quelli');
    ok(l.punti.length >= d.punti[0] && l.punti.length <= d.punti[1], nome + ': quanti punti');
    ok(new Set(Object.values(l.nomi)).size === l.punti.length && !Object.values(l.nomi).includes(undefined), nome + ': un nome per punto');
    const vie = Object.values(l.via);
    ok(vie.every(s => s.every((c, i) => !i || l.aperte[s[i - 1]].includes(c)) && s.slice(1, -1).every(c => libere.includes(c))), nome + ': corridoi veri, senza altri punti in mezzo');
    ok(vie.reduce((q, s) => q + s.length - 1, 0) === l.aperte.reduce((q, v) => q + v.length, 0) / 2, nome + ': ogni passaggio sta in un collegamento');
    ok(l.collegamenti.length === l.punti.length - 1 + (d.anelli || 0), nome + ': giri chiusi');
    ok(l.punti.every(p => G.vicini(l, p).length === l.aperte[p].length), nome + ': tanti collegamenti quanti corridoi');
    const minimo = Math.min(...L.tutteLeStrade(l.aperte, l.entrata, l.uscita, 1e6).map(s => s.filter(c => l.punti.includes(c)).length - 1));
    const q = G.domanda(l);
    ok(q.giusta === minimo, nome + ': collegamenti minimi');
    ok(q.scelte.includes(q.giusta) && new Set(q.scelte).size === 3, nome + ': la risposta è tra le scelte');
    if (d.ridisegnata) {
      const s = sovrapposizioni(l);
      ok(new Set(l.cercati).size === 3 && l.cercati.every(p => s[p].size === 1), nome + ': i punti cercati non si possono confondere');
      ok(new Set(Object.values(l.altra.posti).map(String)).size === l.punti.length, nome + ': punti ridisegnati in posti diversi');
    }
    punti += l.punti.length; linee += l.collegamenti.length; dist += minimo;
    diversi.add(JSON.stringify([l.aperte, l.entrata, l.uscita]));
  }
  ok(JSON.stringify(G.crea(g, 42)) === JSON.stringify(G.crea(g, 42)), g + ': stesso numero, stesso schema');
  tempi.sort((a, b) => a - b);
  console.log(g, 'schemi diversi', diversi.size + '/' + N, 'punti', (punti / N).toFixed(1), 'collegamenti', (linee / N).toFixed(1), 'distanza', (dist / N).toFixed(1),
    'tempo tipico', tempi[N / 2].toFixed(0) + ' ms, più lento', tempi[N - 1].toFixed(0) + ' ms');
}
console.log(errori ? errori + ' errori su ' + prove : 'OK: ' + prove + ' controlli');
process.exit(errori ? 1 : 0);
