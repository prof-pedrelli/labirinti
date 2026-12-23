/* Controlli sul motore di «Trova gli errori»: node errori.test.js */
'use strict';
const E = require('./errori.js'), R = require('./robot.js');
let prove = 0, errori = 0;
function ok(c, m) { prove++; if (!c) { errori++; console.log('✗ ' + m); } }
const testo = p => p.map(x => x.corpo ? x.volte + '(' + x.corpo.join('') + ')' : x).join('');

for (const g of Object.keys(E.GRADI)) {
  const d = E.GRADI[g], N = 300, tempi = [], tipi = {}, diversi = new Set();
  let lunghi = 0, piuLungo = 0, aiutoLento = 0;
  for (let k = 1; k <= N; k++) {
    const t = process.hrtime.bigint(), l = E.crea(g, k), nome = g + ' ' + k;
    tempi.push(Number(process.hrtime.bigint() - t) / 1e6);
    const posti = E.elenco(l.sbagliato), dove = Object.keys(l.errori);
    ok(dove.length === d.errori && dove.every(x => posti.some(p => p.dove === x)), nome + ': errori dichiarati');
    ok(dove.every(x => d.tipi.includes(l.errori[x].t)), nome + ': tipi ammessi');
    ok(E.prova(l, {}).esito !== 'uscita', nome + ': il programma dato non funziona');
    ok(E.prova(l, l.errori).esito === 'uscita', nome + ': le correzioni funzionano');
    ok(R.esegui(l, l.programma).esito === 'uscita', nome + ': il programma giusto funziona');
    ok(l.sbagliato.every(x => !x.corpo || (x.corpo.length && x.volte >= 2 && x.volte <= R.MAX_VOLTE)), nome + ': gruppi ammessi');
    if (d.errori < 3) ok(dove.every(x => E.prova(l, { [x]: l.errori[x] }).esito !== 'uscita') || d.errori === 1, nome + ': ogni correzione serve');
    dove.forEach(x => { const c = l.errori[x].t; tipi[c] = (tipi[c] || 0) + 1; });

    // seguendo gli aiuti si arriva sempre in fondo, anche partendo da una correzione a caso
    const p = posti[k % posti.length], cambi = {};
    cambi[p.dove] = p.volte ? { t: 'volte', n: p.volte === 9 ? 2 : p.volte + 1 } : { t: 'cambia', op: p.op === 'A' ? 'S' : 'A' };
    let a, giri = 0;
    const t1 = process.hrtime.bigint();
    while (!(a = E.analizza(l, cambi)).risolto && giri++ < 12) { if (a.bene) cambi[a.dove] = a.cosa; else delete cambi[a.dove]; }
    aiutoLento = Math.max(aiutoLento, Number(process.hrtime.bigint() - t1) / 1e6);
    ok(a.risolto && Object.keys(cambi).length === d.errori, nome + ': gli aiuti portano alla soluzione');
    lunghi += posti.length; piuLungo = Math.max(piuLungo, posti.length);
    diversi.add(JSON.stringify([l.aperte, l.sbagliato]));
  }
  ok(diversi.size > N * .98, g + ': schemi diversi ' + diversi.size);
  ok(JSON.stringify(E.crea(g, 42)) === JSON.stringify(E.crea(g, 42)), g + ': stesso numero, stesso schema');
  tempi.sort((a, b) => a - b);
  const l = E.crea(g, 1);
  console.log(g, 'posti', (lunghi / N).toFixed(1), 'max', piuLungo, JSON.stringify(tipi), 'tempo tipico', tempi[N / 2].toFixed(0) + ' ms, più lento',
    tempi[N - 1].toFixed(0) + ' ms, aiuti fino a', aiutoLento.toFixed(0) + ' ms; esempio:', testo(l.sbagliato), JSON.stringify(l.errori));
}
console.log(errori ? errori + ' errori su ' + prove : 'OK: ' + prove + ' controlli');
process.exit(errori ? 1 : 0);
