/* FILE COPIATO DA LOGICA LAB (shared/js/time-bar.js) con tools/aggiorna-da-logica-lab.js: non modificarlo qui. */
/* Barra di avanzamento dell'allenamento a minuti (parte comune delle suite).
   Uso: LogicaLab.timeBar.node(sum) restituisce la barra (sempre lo stesso elemento) da mettere nella scheda della sessione,
   oppure null se l'obiettivo non è a minuti. Serve solo LogicaLab.session (summary, goalStatus) e le regole .time-bar del CSS.
   - Riempimento = activeMs / (n minuti), al massimo 100%: non usa i minuti arrotondati (quelli servono solo al testo).
   - Il conteggio del tempo è quello di session.js: se è fermo, la barra è ferma. session.js non avvisa a ogni scatto,
     quindi la barra legge il valore una volta al secondo e scorre in modo lineare fino a quello nuovo (senza mai superarlo).
   - La scheda si ridisegna da capo, ma l'elemento e il suo movimento restano: non riparte da zero.
   - Movimento ridotto (del sistema o delle impostazioni): nessun movimento, il valore cambia e basta. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.timeBar = (function () {
  const LETTURA_MS = 1000;
  const SCORRIMENTO_MS = 5500;          // poco più di uno scatto del conteggio (5 s): tra un valore e l'altro non si ferma

  let barra = null, pieno = null, anim = null;
  let stato = null;                     // { chiave, da, a, inizio }: il tratto che si sta percorrendo (frazioni 0…1)

  function frazione(activeMs, n) {
    if (!(n > 0) || !(activeMs > 0)) return 0;
    return Math.min(1, activeMs / (n * 60000));
  }
  function aMinuti(sum) { const g = sum && sum.goal; return !!(g && g.type === 'minuti' && g.n > 0); }
  function ridotto() {
    return document.documentElement.getAttribute('data-reduce-motion') === 'true' ||
      !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  const perc = f => (f * 100) + '%';

  function crea() {
    barra = document.createElement('div');
    barra.className = 'time-bar';
    barra.setAttribute('role', 'progressbar');
    barra.setAttribute('aria-label', 'Tempo di allenamento');
    barra.setAttribute('aria-valuemin', '0');
    barra.setAttribute('aria-valuemax', '100');
    pieno = document.createElement('div');
    pieno.className = 'time-bar__fill';
    barra.appendChild(pieno);
    setInterval(function () {
      if (document.hidden || !barra.isConnected) return;
      const sum = LogicaLab.session.summary();
      if (aMinuti(sum)) aggiorna(sum);
    }, LETTURA_MS);
  }

  function aggiorna(sum) {
    const f = frazione(sum.activeMs, sum.goal.n);
    const chiave = sum.id + '|' + sum.goal.n;
    const testo = LogicaLab.session.goalStatus(sum).text;
    if (barra.getAttribute('aria-valuetext') !== testo) barra.setAttribute('aria-valuetext', testo);
    barra.setAttribute('aria-valuenow', String(Math.floor(f * 100)));
    if (stato && stato.chiave === chiave && stato.a === f) return;
    const ora = Date.now();
    /* Si scorre solo in avanti e nella stessa sessione con lo stesso obiettivo; negli altri casi si va subito al valore. */
    const scorre = !!stato && stato.chiave === chiave && f > stato.a && !ridotto() && !!pieno.animate;
    let da = f;
    if (scorre) da = stato.da + (stato.a - stato.da) * Math.min(1, (ora - stato.inizio) / SCORRIMENTO_MS);
    if (anim) { anim.cancel(); anim = null; }
    stato = { chiave: chiave, da: da, a: f, inizio: ora };
    pieno.style.width = perc(f);
    if (scorre) anim = pieno.animate([{ width: perc(da) }, { width: perc(f) }], { duration: SCORRIMENTO_MS, easing: 'linear' });
  }

  function node(sum) {
    if (!aMinuti(sum)) return null;
    if (!barra) crea();
    aggiorna(sum);
    return barra;
  }

  return { node: node, frazione: frazione };
})();
