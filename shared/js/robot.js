/* Labirinti – motore di «Guida il robot»: genera gli schemi, esegue i programmi e prepara gli aiuti.
   Solo logica, nessuna interfaccia: funziona nel browser (window.Robot) e in Node (require). Usa labirinto.js.

   Una casella è un numero: riga * n + colonna. Una direzione è 0 su, 1 destra, 2 giù, 3 sinistra.
   Un programma è una lista di istruzioni: 'A' avanti di una casella, 'S' gira a sinistra, 'D' gira a destra
   (sul posto), oppure un gruppo { volte, corpo } che si ripete. Dentro un gruppo non ci sono altri gruppi. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./labirinto.js'));
  else root.Robot = factory(root.Labirinto);
})(typeof self !== 'undefined' ? self : this, function (Lab) {
  'use strict';

  /* Che cosa deve avere uno schema in ogni grado:
     passi = caselle da percorrere; curve = quante volte si gira; ripeti = si possono usare i gruppi.
     Nei gradi con `margine` il programma ha poco spazio: posti = istruzioni del programma più corto trovato
     (un gruppo conta uno, più le istruzioni che contiene); lo spazio dato è quello più `margine`.
     risparmio = quante istruzioni si risparmiano almeno usando i gruppi; gruppi = quanti se ne preparano. */
  const GRADI = {
    passeggiata: { nome: 'Passeggiata', n: 5, passi: [5, 8], curve: [2, 4] },
    sfida:       { nome: 'Sfida',       n: 6, passi: [9, 13], curve: [4, 8], ripeti: true },
    impresa:     { nome: 'Impresa',     n: 7, ripeti: true, passi: [9, 20], gruppi: 1, posti: [5, 9], risparmio: 6, margine: 2 },
    leggenda:    { nome: 'Leggenda',    n: 8, ripeti: true, passi: [16, 34], gruppi: 2, posti: [10, 16], risparmio: 7, margine: 3, batteria: true }
  };
  const MAX_NUMERO = Lab.MAX_NUMERO, MAX_VOLTE = 9, MAX_POSTI = 40;

  /* La casella davanti, muri a parte; null = fuori dalla griglia. */
  function davanti(n, c, dir) {
    const r = Math.floor(c / n) + [-1, 0, 1, 0][dir], k = c % n + [0, 1, 0, -1][dir];
    return r < 0 || k < 0 || r >= n || k >= n ? null : r * n + k;
  }
  function direzioneVerso(n, da, a) { return [0, 1, 2, 3].find(d => davanti(n, da, d) === a); }
  function gira(dir, op) { return (dir + (op === 'D' ? 1 : 3)) % 4; }
  function posti(programma) { return programma.reduce((t, x) => t + (x.corpo ? 1 + x.corpo.length : 1), 0); }

  /* Il programma istruzione per istruzione: { op, dove: [posto] } oppure { op, dove: [gruppo, posto], giro }. */
  function srotola(programma) {
    const v = [];
    programma.forEach(function (x, i) {
      if (!x.corpo) { v.push({ op: x, dove: [i] }); return; }
      for (let g = 1; g <= x.volte; g++) x.corpo.forEach((op, j) => v.push({ op, dove: [i, j], giro: g }));
    });
    return v;
  }

  /* ---------- Esecuzione ---------- */
  function partenza(l) { return { casella: l.partenza, dir: l.dir, batteria: false }; }
  /* Esegue un'istruzione. esito: '' si continua, 'muro', 'uscita', 'senza-batteria' (è all'uscita ma manca la batteria). */
  function passo(l, s, op) {
    if (op !== 'A') return { stato: { casella: s.casella, dir: gira(s.dir, op), batteria: s.batteria }, esito: '' };
    const c = davanti(l.n, s.casella, s.dir);
    if (c === null || !l.aperte[s.casella].includes(c)) return { stato: s, esito: 'muro' };
    const stato = { casella: c, dir: s.dir, batteria: s.batteria || c === l.batteria };
    return { stato, esito: c !== l.uscita ? '' : l.batteria === null || stato.batteria ? 'uscita' : 'senza-batteria' };
  }
  /* Tutto il programma. esito come sopra, oppure 'finito' = istruzioni finite prima dell'uscita. */
  function esegui(l, programma) {
    let s = partenza(l);
    const v = srotola(programma);
    for (let i = 0; i < v.length; i++) {
      const r = passo(l, s, v[i].op);
      s = r.stato;
      if (r.esito) return { esito: r.esito, stato: s, passi: i + 1 };
    }
    return { esito: 'finito', stato: s, passi: v.length };
  }

  /* ---------- Dal percorso alle istruzioni ---------- */
  /* Le istruzioni per seguire le caselle di `via`; `inversione` = come si torna indietro ('DD' o 'SS'). */
  function istruzioni(n, via, dir, inversione) {
    let s = '';
    for (let i = 1; i < via.length; i++) {
      const d = direzioneVerso(n, via[i - 1], via[i]);
      s += ['', 'D', inversione, 'S'][(d - dir + 4) % 4] + 'A';
      dir = d;
    }
    return s;
  }
  /* Il programma più corto che esegue la serie `s`, con gruppi non annidati. L'ultimo gruppo può avanzare:
     arrivato all'uscita il robot si ferma. A parità di istruzioni si preferisce il programma con meno gruppi. */
  function accorcia(s) {
    const m = s.length, f = [{ costo: 0 }];
    const GRUPPO = 1.001;   // un posto, più un'inezia che a parità sfavorisce i gruppi
    const prova = (i, costo, da, x) => { if (!f[i] || costo < f[i].costo) f[i] = { costo, da, x }; };
    for (let i = 0; i < m; i++) {
      prova(i + 1, f[i].costo + 1, i, s[i]);
      for (let b = 1; b <= m - i; b++) {
        const corpo = s.slice(i, i + b);
        let uguali = b;
        while (i + uguali < m && s[i + uguali] === corpo[uguali % b]) uguali++;
        for (let k = 2; k <= MAX_VOLTE && b * k <= uguali; k++) prova(i + b * k, f[i].costo + GRUPPO + b, i, { volte: k, corpo: corpo.split('') });
        const k = Math.ceil((m - i) / b);
        if (uguali === m - i && k >= 2 && k <= MAX_VOLTE) prova(m, f[i].costo + GRUPPO + b, i, { volte: k, corpo: corpo.split('') });
      }
    }
    const p = [];
    for (let i = m; i > 0; i = f[i].da) p.unshift(f[i].x);
    return p;
  }

  /* ---------- Generazione ---------- */
  function tra(v, lim) { return v >= lim[0] && v <= lim[1]; }
  function sulBordo(n, c) { const r = Math.floor(c / n), k = c % n; return r === 0 || k === 0 || r === n - 1 || k === n - 1; }
  /* Da che parte si apre l'uscita: un lato del bordo, se possibile quello verso cui il robot sta già andando. */
  function latoUscita(n, via) {
    const u = via[via.length - 1], d = direzioneVerso(n, via[via.length - 2], u);
    return davanti(n, u, d) === null ? d : [0, 1, 2, 3].find(x => davanti(n, u, x) === null);
  }

  /* Un pezzo di programma a caso: mai due curve di fila. */
  function pezzo(rnd, quante) {
    const v = [];
    while (v.length < quante) v.push(v.length && v[v.length - 1] !== 'A' || rnd() < 0.55 ? 'A' : rnd() < 0.5 ? 'S' : 'D');
    return v;
  }
  /* Una strada che nasce da un programma con gruppi; null se esce dalla griglia o ripassa sulla stessa casella. */
  function stradaConGruppi(g, rnd) {
    const n = g.n, prog = pezzo(rnd, Math.floor(rnd() * 3));
    for (let i = 0; i < g.gruppi; i++) {
      prog.push({ volte: 3 + Math.floor(rnd() * 2), corpo: pezzo(rnd, 2 + Math.floor(rnd() * 4)) });
      prog.push(...pezzo(rnd, Math.floor(rnd() * 3)));
    }
    let c = Math.floor(rnd() * n * n), dir = Math.floor(rnd() * 4);
    const via = [c], inizio = dir;
    for (const x of srotola(prog)) {
      if (x.op !== 'A') { dir = gira(dir, x.op); continue; }
      c = davanti(n, c, dir);
      if (c === null || via.includes(c)) return null;
      via.push(c);
    }
    return via.length > 3 && sulBordo(n, c) ? { via, dir: inizio } : null;
  }

  function creaSemplice(g, rnd) {
    const n = g.n, aperte = Lab.scava(n, rnd);
    const partenza = Math.floor(rnd() * n * n), uscita = Math.floor(rnd() * n * n), dir = Math.floor(rnd() * 4);
    if (!sulBordo(n, uscita) || partenza === uscita) return null;
    const via = Lab.strada(aperte, partenza, uscita), s = istruzioni(n, via, dir, 'DD');
    if (!tra(via.length - 1, g.passi) || !tra(s.replace(/A/g, '').length, g.curve)) return null;
    return { aperte, partenza, dir, uscita, batteria: null, via, programma: g.ripeti ? accorcia(s) : s.split(''), spazio: null };
  }
  function creaConGruppi(g, rnd) {
    const n = g.n, p = stradaConGruppi(g, rnd);
    if (!p) return null;
    const aperte = Lab.scava(n, rnd, p.via), partenza = p.via[0], uscita = p.via[p.via.length - 1];
    let via = p.via, batteria = null;
    if (g.batteria) {   // la batteria sta fuori strada, al massimo a tre passi: si va a prenderla e si torna
      const posti = aperte.map((_, c) => c).filter(c => !p.via.includes(c)).map(c => Lab.strada(aperte, partenza, c))
        .filter(s => !s.includes(uscita) && tra(s.filter(c => !p.via.includes(c)).length, [1, 3]));
      if (!posti.length) return null;
      const andata = posti[Math.floor(rnd() * posti.length)];
      batteria = andata[andata.length - 1];
      via = andata.concat(Lab.strada(aperte, batteria, uscita).slice(1));
    }
    const [a, b] = ['DD', 'SS'].map(x => istruzioni(n, via, p.dir, x)), pa = accorcia(a), pb = accorcia(b);
    const programma = posti(pb) < posti(pa) ? pb : pa, quanti = posti(programma);
    if (!tra(via.length - 1, g.passi) || !tra(quanti, g.posti) || a.length - quanti < g.risparmio) return null;
    if (programma.filter(x => x.corpo && x.corpo.length > 1 && x.corpo.some(o => o !== 'A')).length < g.gruppi) return null;
    return { aperte, partenza, dir: p.dir, uscita, batteria, via, programma, spazio: quanti + g.margine };
  }

  /* Lo schema numero `numero` di un grado: sempre lo stesso, su ogni dispositivo.
     via = la strada da seguire (compresa la deviazione per la batteria); programma = una soluzione;
     spazio = quante istruzioni si possono scrivere, null = quante se ne vogliono. */
  function crea(grado, numero) {
    const g = GRADI[grado], rnd = Lab.casuale(numero * 7919 + g.n * 15485863);
    for (let i = 0; i < 200000; i++) {
      const l = (g.gruppi ? creaConGruppi : creaSemplice)(g, rnd);
      if (l) return Object.assign(l, { grado, numero, n: g.n, lato: latoUscita(g.n, l.via) });
    }
    throw new Error('Nessuno schema adatto: ' + grado + ' ' + numero);
  }

  /* ---------- Aiuti ---------- */
  /* Segue il programma finché resta sulla strada giusta (girare sul posto non è mai un errore).
     bene = nessuna istruzione porta fuori strada; dove = la prima che porta fuori (o contro un muro);
     casella = fin dove si arriva bene; prossima = l'istruzione che serve in quel punto;
     curva = la prossima casella in cui bisogna girare, o l'uscita. */
  function analizza(l, programma) {
    let s = partenza(l), i = 0, dove = null;
    for (const x of srotola(programma)) {
      const dopo = passo(l, s, x.op);
      if (x.op === 'A') {
        if (dopo.esito === 'muro' || dopo.stato.casella !== l.via[i + 1]) { dove = x.dove; break; }
        i++;
      }
      s = dopo.stato;
      if (dopo.esito) break;
    }
    const arrivato = i === l.via.length - 1, d = arrivato ? null : direzioneVerso(l.n, l.via[i], l.via[i + 1]);
    let k = i + 1;
    while (k < l.via.length - 1 && direzioneVerso(l.n, l.via[k - 1], l.via[k]) === direzioneVerso(l.n, l.via[k], l.via[k + 1])) k++;
    return {
      bene: !dove, arrivato, dove, casella: l.via[i],
      prossima: arrivato ? null : ['A', 'D', 'D', 'S'][(d - s.dir + 4) % 4],
      curva: arrivato ? null : l.via[k]
    };
  }

  return { GRADI, MAX_NUMERO, MAX_VOLTE, MAX_POSTI, crea, posti, srotola, partenza, passo, esegui, accorcia, analizza, davanti };
});
