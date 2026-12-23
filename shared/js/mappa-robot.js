/* Labirinti – parti dell'interfaccia comuni a «Guida il robot» e «Trova gli errori»: mappa con il robot, icone, posizione a parole.
   Usa robot.js; gli stili sono in shared/css/robot.css. */
window.MappaRobot = (function () {
'use strict';

const R = window.Robot;
const NOMI = { A: 'avanti', S: 'gira a sinistra', D: 'gira a destra' };
const DIREZIONI = ['in alto', 'a destra', 'in basso', 'a sinistra'];
const TRATTI = {
  A: 'M12 20V5M6 11l6-6 6 6',
  S: 'M18 20v-7a4 4 0 0 0-4-4H5M10 4L5 9l5 5',
  D: 'M6 20v-7a4 4 0 0 1 4-4h9M14 4l5 5-5 5',
  R: 'M4 11V9a3 3 0 0 1 3-3h12M16 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H5M8 15l-3 3 3 3',
  F: 'M5 12l5 5 9-10',
  X: 'M6 6l12 12M18 6L6 18'
};
function icona(k) { return `<svg class="icona" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${TRATTI[k]}"/></svg>`; }

function nomeCasella(l, c) { return 'riga ' + (Math.floor(c / l.n) + 1) + ', colonna ' + (c % l.n + 1); }
/* La posizione a parole, per chi usa un lettore di schermo. */
function racconta(l, s) {
  const v = [[0, 'davanti'], [1, 'a destra'], [3, 'a sinistra'], [2, 'dietro']]
    .filter(([k]) => { const c = R.davanti(l.n, s.casella, (s.dir + k) % 4); return c !== null && l.aperte[s.casella].includes(c); }).map(x => x[1]);
  return 'Il robot è in ' + nomeCasella(l, s.casella) + ', girato ' + DIREZIONI[s.dir] + '. Strada libera: ' + v.join(', ') + '. Uscita in ' + nomeCasella(l, l.uscita) + '.' +
    (l.batteria === null ? '' : s.batteria ? ' Batteria presa.' : ' Batteria in ' + nomeCasella(l, l.batteria) + '.');
}

/* La mappa dentro `svg`; `voce` è l'elemento nascosto che la racconta a parole. */
function crea(svg, voce) {
  let lab, angolo = 0;
  const X = c => c % lab.n + .5, Y = c => Math.floor(c / lab.n) + .5;
  const linea = v => v.map((c, i) => (i ? 'L' : 'M') + X(c) + ' ' + Y(c)).join('');

  /* segni: meta (casella colorata), cerchio (casella con il cerchio tratteggiato), via (strada della soluzione); null = niente. */
  function disegna(l, segni, stato, traccia) {
    lab = l;
    const n = lab.n, u = lab.uscita, { meta, cerchio, via } = segni;
    let muri = '';
    for (let c = 0; c < n * n; c++) {
      const k = c % n, r = Math.floor(c / n);
      if (k < n - 1 && !lab.aperte[c].includes(c + 1)) muri += `M${k + 1} ${r}v1`;
      if (r < n - 1 && !lab.aperte[c].includes(c + n)) muri += `M${k} ${r + 1}h1`;
      [[r === 0, 0, `M${k} 0h1`], [k === n - 1, 1, `M${n} ${r}v1`], [r === n - 1, 2, `M${k} ${n}h1`], [k === 0, 3, `M0 ${r}v1`]]
        .forEach(([bordo, lato, d]) => { if (bordo && !(c === u && lato === lab.lato)) muri += d; });
    }
    let h = `<rect width="${n}" height="${n}" fill="var(--surface)"/>`;
    h += `<rect x="${u % n}" y="${Math.floor(u / n)}" width="1" height="1" fill="var(--ok-soft)"/>`;
    h += `<path transform="translate(${X(u)} ${Y(u)}) rotate(${lab.lato * 90})" d="M0 -.22V-.72M-.17 -.55L0 -.72L.17 -.55" fill="none" stroke="var(--ok-text)" stroke-width=".09" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (meta !== null) h += `<rect x="${X(meta) - .43}" y="${Y(meta) - .43}" width=".86" height=".86" rx=".14" fill="var(--hint-soft)" stroke="var(--hint)" stroke-width=".05"/>`;
    if (cerchio !== null) h += `<circle cx="${X(cerchio)}" cy="${Y(cerchio)}" r=".4" fill="var(--hint-soft)" stroke="var(--hint)" stroke-width=".06" stroke-dasharray=".14 .1"/>`;
    h += `<circle cx="${X(lab.partenza)}" cy="${Y(lab.partenza)}" r=".42" fill="none" stroke="var(--control-line)" stroke-width=".035" stroke-dasharray=".08 .08"/>`;
    if (via) h += `<path d="${linea(via)}" fill="none" stroke="var(--hint)" stroke-width=".08" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray=".16 .18"/>`;
    h += `<path id="traccia" fill="none" stroke="var(--brand)" stroke-width=".14" stroke-linecap="round" stroke-linejoin="round" opacity=".45"/>`;
    h += `<path d="${muri}" fill="none" stroke="var(--text)" stroke-width=".08" stroke-linecap="round"/>`;
    if (lab.batteria !== null) h += `<g id="batteria" transform="translate(${X(lab.batteria)} ${Y(lab.batteria)})"><rect x="-.16" y="-.2" width=".32" height=".46" rx=".06" fill="var(--hint-soft)" stroke="var(--hint)" stroke-width=".06"/><path d="M-.07 -.27h.14" stroke="var(--hint)" stroke-width=".09" stroke-linecap="round"/><path d="M.04 -.1l-.1 .15h.12l-.08 .14" fill="none" stroke="var(--hint)" stroke-width=".05" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    /* Il robot guarda verso l'alto; occhi e freccia dicono dov'è il davanti. */
    h += `<g id="robot" class="subito"><rect x="-.33" y="-.2" width=".1" height=".42" rx=".04" fill="var(--text)"/><rect x=".23" y="-.2" width=".1" height=".42" rx=".04" fill="var(--text)"/>` +
      `<rect x="-.26" y="-.26" width=".52" height=".54" rx=".12" fill="var(--brand)" stroke="var(--surface)" stroke-width=".04"/>` +
      `<path d="M-.1 -.31L0 -.42L.1 -.31Z" fill="var(--brand)" stroke="var(--brand)" stroke-width=".05" stroke-linejoin="round"/>` +
      `<circle cx="-.11" cy="-.11" r=".07" fill="var(--on-brand)"/><circle cx=".11" cy="-.11" r=".07" fill="var(--on-brand)"/>` +
      `<path d="M-.11 .13h.22" stroke="var(--on-brand)" stroke-width=".05" stroke-linecap="round"/></g>`;
    const m = [0, 1, 2, 3].map(d => d === lab.lato ? .36 : .1);
    svg.setAttribute('viewBox', `${-m[3]} ${-m[0]} ${n + m[1] + m[3]} ${n + m[0] + m[2]}`);
    svg.innerHTML = h;
    muovi(stato, traccia, true);
  }
  /* Sposta il robot senza ridisegnare il resto; traccia = caselle percorse, null = nessuna.
     angolo cresce o cala di 90 gradi, così il robot non fa mai il giro lungo. */
  function muovi(s, traccia, subito) {
    const r = svg.querySelector('#robot'), b = svg.querySelector('#batteria'), diff = ((s.dir * 90 - angolo) % 360 + 540) % 360 - 180;
    angolo = subito ? s.dir * 90 : angolo + diff;
    r.classList.toggle('subito', !!subito);
    r.style.transform = `translate(${X(s.casella)}px,${Y(s.casella)}px) rotate(${angolo}deg)`;
    if (subito) r.getBoundingClientRect();   // la posizione vale subito, prima del movimento seguente
    svg.querySelector('#traccia').setAttribute('d', traccia ? linea(traccia) : '');
    if (b) b.setAttribute('visibility', s.batteria ? 'hidden' : 'visible');
    svg.setAttribute('data-casella', s.casella);
    voce.textContent = racconta(lab, s);
  }
  /* Un programma lungo può spingere il labirinto fuori dallo schermo: quando il robot parte, lo si riporta in vista. */
  function mostra() {
    const fermo = document.documentElement.dataset.reduceMotion === 'true' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    svg.scrollIntoView({ block: 'nearest', behavior: fermo ? 'auto' : 'smooth' });
  }
  return { disegna, muovi, mostra };
}

return { NOMI, icona, crea };
})();
