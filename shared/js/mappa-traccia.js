/* Labirinti – mappa su cui si traccia una strada con il dito, il mouse o le frecce. Comune a «Trova la strada» e «La strada più corta».
   Qui ci sono il disegno e i gesti; che cosa succede a ogni passo lo decide l'app. Gli stili sono in shared/css/traccia.css. */
window.MappaTraccia = (function () {
'use strict';

function nome(n, c) { return 'riga ' + (Math.floor(c / n) + 1) + ', colonna ' + (c % n + 1); }

/* La mappa dentro `mappa`; `voce` è l'elemento nascosto che la racconta a parole. `app` contiene:
   lab() e percorso()   schema e strada tracciata adesso
   fermo()              vero se adesso non si può tracciare
   ricorda()            salva lo stato per «Annulla», prima di un gesto
   accorcia(c)          la strada riparte dalla sua casella c
   passo(c)             un passo verso c: vero se è riuscito, 'stop' se il gesto finisce lì
   tocca(c)             tocco su una casella, senza trascinare
   lontano()            si è provato a tracciare senza partire dalla strada
   disegna()            ridisegna e salva
   dopo(utile)          gesto finito; utile = si è tracciato qualcosa
   nota(c)              parole da aggiungere sulla casella c, per chi usa un lettore di schermo */
function crea(mappa, voce, app) {
  /* Durante il gesto i messaggi aspettano: sul telefono la pagina scorre per mostrarli e sposterebbe lo schema sotto il dito. */
  let gesto = null, inAttesa = null;
  function quando(f) { if (gesto) inAttesa = f; else f(); }
  function libera() { if (inAttesa) { const f = inAttesa; inAttesa = null; f(); } }

  function racconta() {
    const lab = app.lab(), n = lab.n, c = app.percorso().at(-1);
    const d = lab.aperte[c].map(x => x === c - n ? 'su' : x === c + n ? 'giù' : x === c + 1 ? 'destra' : 'sinistra');
    voce.textContent = 'Sei in ' + nome(n, c) + app.nota(c) + (c === lab.uscita ? ', uscita.' : '. Aperto verso: ' + d.join(', ') + '.');
  }

  /* ---------- Disegno ----------
     v: percorso, segni (caselle segnate), faro (cerchio tratteggiato), meta (casella colorata), puntini (caselle provate),
     soluzione (linea tratteggiata), cambio (cerchio pieno); null = niente. `sotto` e `sopra`, facoltative, aggiungono
     disegni dell'app sotto la strada e sopra i muri. */
  function disegna(v) {
    const lab = app.lab(), n = lab.n, x = c => c % n + .5, y = c => Math.floor(c / n) + .5;
    const linea = s => s.map((c, i) => (i ? 'L' : 'M') + x(c) + ' ' + y(c)).join('');
    const { percorso, faro, meta, cambio } = v;
    let muri = '';
    for (let c = 0; c < n * n; c++) {
      const k = c % n, r = Math.floor(c / n);
      if (k < n - 1 && !lab.aperte[c].includes(c + 1)) muri += `M${k + 1} ${r}v1`;
      if (r < n - 1 && !lab.aperte[c].includes(c + n)) muri += `M${k} ${r + 1}h1`;
    }
    const e = lab.entrata, u = lab.uscita % n, f = Math.max(.34, n * .042), q = f / .34;   // f = grandezza delle scritte: cresce con la griglia, così si leggono anche sul telefono
    muri += `M${e} 0H0V${n}H${u}M${u + 1} ${n}H${n}V0H${e + 1}`;
    const testo = (k, yy, t) => k > n - 2 ? `<text x="${k + .5 - .4 * q}" y="${yy}" font-size="${f}" text-anchor="end">${t}</text>` : `<text x="${k + .5 + .4 * q}" y="${yy}" font-size="${f}">${t}</text>`;
    const freccia = (k, yy) => `<path d="M${k + .5} ${yy}v${.34 * q}m${-.15 * q} ${-.15 * q}l${.15 * q} ${.15 * q}l${.15 * q} ${-.15 * q}" fill="none" stroke="var(--text-soft)" stroke-width=".07" stroke-linecap="round" stroke-linejoin="round"/>`;
    const testa = percorso.at(-1), inStrada = new Set(percorso);
    let s = `<rect width="${n}" height="${n}" fill="var(--surface)"/>`;
    s += `<rect x="${u}" y="${n - 1}" width="1" height="1" fill="var(--ok-soft)"/>`;
    if (v.sotto) s += v.sotto(x, y, linea);
    if (faro !== null) s += `<circle cx="${x(faro)}" cy="${y(faro)}" r=".44" fill="var(--hint-soft)" stroke="var(--hint)" stroke-width=".06" stroke-dasharray=".14 .1"/>`;
    if (meta !== null) s += `<rect x="${x(meta) - .4}" y="${y(meta) - .4}" width=".8" height=".8" rx=".15" fill="var(--hint-soft)" stroke="var(--hint)" stroke-width=".06"/>`;
    if (v.puntini) v.puntini.forEach(c => { if (!inStrada.has(c)) s += `<circle cx="${x(c)}" cy="${y(c)}" r=".09" fill="var(--brand)" opacity=".55"/>`; });
    s += `<path d="${linea(percorso)}" fill="none" stroke="var(--brand)" stroke-width=".3" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (v.soluzione) s += `<path d="${linea(v.soluzione)}" fill="none" stroke="var(--hint)" stroke-width=".1" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray=".18 .2"/>`;
    s += `<path d="${muri}" fill="none" stroke="var(--text)" stroke-width="${n > 6 ? .11 : .09}" stroke-linecap="round"/>`;
    lab.tappe.forEach(c => {
      const fatta = inStrada.has(c);
      s += `<circle cx="${x(c)}" cy="${y(c)}" r=".33" fill="var(${fatta ? '--ok-text' : '--ok-soft'})" stroke="var(--ok-text)" stroke-width=".08"/>`;
      s += fatta ? `<path d="M${x(c) - .15} ${y(c)}l.1 .12l.2 -.24" fill="none" stroke="var(--surface)" stroke-width=".09" stroke-linecap="round" stroke-linejoin="round"/>`
                 : `<path d="M${x(c) - .09} ${y(c) + .2}v-.4l.24 .12l-.24 .12" fill="none" stroke="var(--ok-text)" stroke-width=".07" stroke-linecap="round" stroke-linejoin="round"/>`;
    });
    if (v.sopra) s += v.sopra(x, y, linea);
    v.segni.forEach(c => { s += `<rect x="${x(c) - .15}" y="${y(c) - .15}" width=".3" height=".3" rx=".04" transform="rotate(45 ${x(c)} ${y(c)})" fill="var(--hint)" stroke="var(--surface)" stroke-width=".05"/>`; });
    if (cambio !== null) s += `<circle cx="${x(cambio)}" cy="${y(cambio)}" r=".38" fill="none" stroke="var(--hint)" stroke-width=".09"/>`;
    s += `<circle cx="${x(testa)}" cy="${y(testa)}" r="${lab.tappe.includes(testa) ? .4 : .27}" fill="${lab.tappe.includes(testa) ? 'none' : 'var(--brand)'}" stroke="var(${lab.tappe.includes(testa) ? '--brand' : '--surface'})" stroke-width="${lab.tappe.includes(testa) ? .1 : .07}"/>`;
    s += freccia(e, -.12 - .34 * q) + testo(e, -.17 * q, 'Entrata') + freccia(u, n + .14) + testo(u, n + .08 + .34 * q, 'Uscita');
    mappa.setAttribute('viewBox', `-.15 ${-.2 - .4 * q} ${n + .3} ${n + .4 + .8 * q}`);
    mappa.innerHTML = s;
  }

  /* ---------- Dito e mouse ---------- */
  /* Il dito può tagliare un angolo: se la casella è in diagonale si passa da quella in mezzo. */
  function verso(c) {
    const lab = app.lab(), r = app.passo(c);
    if (r) return r;
    const testa = app.percorso().at(-1), via = lab.aperte[testa].find(x => lab.aperte[x].includes(c));
    if (via === undefined || c === testa || app.fermo()) return false;
    const primo = app.passo(via);
    return primo === true && !app.fermo() ? app.passo(c) : primo;
  }
  function punto(ev) {
    const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(mappa.getScreenCTM().inverse());
    return { x: p.x, y: p.y };
  }
  function casella(p) { const n = app.lab().n, k = Math.floor(p.x), r = Math.floor(p.y); return k < 0 || r < 0 || k >= n || r >= n ? null : r * n + k; }
  mappa.addEventListener('pointerdown', ev => {
    if (!ev.isPrimary || ev.button) return;
    const p = punto(ev), c = casella(p);
    if (c === null) return;
    mappa.setPointerCapture(ev.pointerId);
    gesto = { da: c, p, mosso: false, attivo: app.percorso().includes(c), arrivato: false, tracciato: false };
  });
  mappa.addEventListener('pointermove', ev => {
    if (!gesto) return;
    const p = punto(ev), c = casella(p);
    if (!gesto.mosso) {
      if (c === gesto.da) return;
      gesto.mosso = true;
      if (app.fermo()) return;
      if (!gesto.attivo) { app.lontano(); return; }
      app.ricorda();
      app.accorcia(gesto.da);
    }
    if (!gesto.attivo || gesto.arrivato || app.fermo()) return;
    // tra un evento e l'altro il dito può saltare delle caselle: si controllano i punti in mezzo
    const q = gesto.p, k = Math.ceil(Math.hypot(p.x - q.x, p.y - q.y) / .2) || 1;
    for (let i = 1; i <= k && !gesto.arrivato; i++) {
      const m = casella({ x: q.x + (p.x - q.x) * i / k, y: q.y + (p.y - q.y) * i / k }), r = m !== null && verso(m);
      if (r) gesto.tracciato = true;
      if (r === 'stop') gesto.arrivato = true;
    }
    gesto.p = p;
    app.disegna();
  });
  mappa.addEventListener('pointerup', () => {
    if (!gesto) return;
    const g = gesto; gesto = null;
    libera();
    app.dopo(g.mosso && g.attivo);
    if (!g.mosso) app.tocca(g.da);
    else if (g.tracciato) racconta();
  });
  mappa.addEventListener('pointercancel', () => { gesto = null; libera(); });

  /* ---------- Tastiera ---------- */
  mappa.addEventListener('keydown', ev => {
    const lab = app.lab(), testa = app.percorso().at(-1), d = { ArrowUp: -lab.n, ArrowDown: lab.n, ArrowLeft: -1, ArrowRight: 1 }[ev.key];
    if (ev.key === ' ') { ev.preventDefault(); app.tocca(testa); return; }
    if (!d || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    ev.preventDefault();
    if (app.fermo()) return;
    if (!lab.aperte[testa].includes(testa + d)) { voce.textContent = 'Qui c\'è un muro.'; return; }
    app.ricorda(); app.passo(testa + d); app.disegna(); racconta();
  });

  return { disegna, quando };
}

return { crea, nome };
})();
