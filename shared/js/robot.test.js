/* Controlli sul motore di «Guida il robot»: node robot.test.js */
'use strict';
const R = require('./robot.js');
let prove = 0, errori = 0;
function ok(c, m) { prove++; if (!c) { errori++; console.log('✗ ' + m); } }
const testo = p => p.map(x => x.corpo ? x.volte + '(' + x.corpo.join('') + ')' : x).join('');

ok(testo(R.accorcia('ADADAD')) === '3(AD)', 'accorcia: gruppo esatto');
ok(testo(R.accorcia('SADASADASA')) === '3(SADA)', 'accorcia: l\'ultimo gruppo può avanzare');
ok(testo(R.accorcia('AAD')) === 'AAD', 'accorcia: niente gruppi inutili');

for (const g of Object.keys(R.GRADI)) {
  const d = R.GRADI[g], N = 600, tempi = [], diversi = new Set();
  let passi = 0, posti = 0, lunghi = 0;
  for (let k = 1; k <= N; k++) {
    const t = process.hrtime.bigint(), l = R.crea(g, k), nome = g + ' ' + k;
    tempi.push(Number(process.hrtime.bigint() - t) / 1e6);
    const v = R.srotola(l.programma), quanti = R.posti(l.programma);
    ok(l.aperte.reduce((a, x) => a + x.length, 0) / 2 === d.n * d.n - 1, nome + ': una sola strada tra due caselle');
    ok(l.aperte.every((x, c) => x.every(y => l.aperte[y].includes(c))), nome + ': passaggi aperti nei due versi');
    ok(l.via[0] === l.partenza && l.via[l.via.length - 1] === l.uscita && l.via.every((c, i) => !i || l.aperte[l.via[i - 1]].includes(c)), nome + ': la strada non attraversa muri');
    ok(l.via.indexOf(l.uscita) === l.via.length - 1, nome + ': l\'uscita si incontra solo alla fine');
    ok(R.davanti(l.n, l.uscita, l.lato) === null, nome + ': l\'uscita si apre sul bordo');
    ok(R.esegui(l, l.programma).esito === 'uscita', nome + ': la soluzione porta all\'uscita');
    ok(l.via.length - 1 >= d.passi[0] && l.via.length - 1 <= d.passi[1], nome + ': passi ' + (l.via.length - 1));
    ok(l.programma.every(x => !x.corpo || (x.volte >= 2 && x.volte <= R.MAX_VOLTE)), nome + ': ripetizioni ammesse');
    ok(d.ripeti || l.programma.every(x => !x.corpo), nome + ': gruppi solo dove si possono usare');
    if (d.margine) {
      ok(l.spazio === quanti + d.margine && l.spazio <= R.MAX_POSTI, nome + ': la soluzione entra nello spazio');
      ok(R.esegui(l, v.slice(0, l.spazio).map(x => x.op)).esito !== 'uscita', nome + ': senza gruppi lo spazio non basta');
    } else ok(l.spazio === null && v.length <= R.MAX_POSTI, nome + ': spazio libero');
    if (d.batteria) {
      ok(l.via.includes(l.batteria), nome + ': la strada passa dalla batteria');
      ok(l.via.length > new Set(l.via).size, nome + ': per la batteria si devia');
    } else ok(l.batteria === null, nome + ': niente batteria');

    // aiuti: seguendo sempre «prossima» si arriva all'uscita; un'istruzione che porta fuori strada viene trovata
    const p = [];
    let a = R.analizza(l, p);
    while (!a.arrivato && p.length < 90) { ok(a.bene, nome + ': va bene'); p.push(a.prossima); a = R.analizza(l, p); }
    ok(R.esegui(l, p).esito === 'uscita', nome + ': gli aiuti portano all\'uscita');
    ok(R.analizza(l, l.programma).arrivato, nome + ': riconosce la soluzione');
    const giri = p.map((x, i) => i).filter(i => p[i] !== 'A'), i = giri[Math.floor(giri.length / 2)];
    if (i !== undefined && p[i + 1] === 'A' && p[i - 1] === 'A') {
      const q = p.slice(); q[i] = q[i] === 'S' ? 'D' : 'S';
      const e = R.analizza(l, q);
      ok(!e.bene && e.dove[0] === i + 1, nome + ': trova l\'istruzione che porta fuori strada');
    }
    passi += l.via.length - 1; posti += quanti; lunghi += v.length;
    diversi.add(JSON.stringify([l.aperte, l.partenza, l.dir, l.uscita, l.batteria]));
  }
  ok(diversi.size > N * .98, g + ': schemi diversi ' + diversi.size);
  ok(JSON.stringify(R.crea(g, 42)) === JSON.stringify(R.crea(g, 42)), g + ': stesso numero, stesso schema');
  tempi.sort((a, b) => a - b);
  console.log(g, 'medie: passi', (passi / N).toFixed(1), 'istruzioni', (lunghi / N).toFixed(1), 'con i gruppi', (posti / N).toFixed(1),
    'tempo tipico', tempi[N / 2].toFixed(0) + ' ms, più lento', tempi[N - 1].toFixed(0) + ' ms; esempio 1:', testo(R.crea(g, 1).programma));
}
console.log(errori ? errori + ' errori su ' + prove : 'OK: ' + prove + ' controlli');
process.exit(errori ? 1 : 0);
