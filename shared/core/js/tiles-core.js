/* FILE COPIATO DA LOGICA LAB (shared/js/tiles-core.js) con tools/aggiorna-da-logica-lab.js: non modificarlo qui. */
/* Logica Lab – percorso a tessere: LOGICA PURA (nessuna pagina, nessun salvataggio).
   Dal riepilogo di una sessione ({ goal, path:[{solved,helped,level,fascia,app,appTitle}] }) calcola le tessere
   e il loro stato. Fa parte del nucleo comune: `tools/sync-core.js` lo copia anche in circuiti. Il disegno sta in tiles.js. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.tilesCore = (function () {
  const AHEAD = 3;          // tessere «da fare» davanti, quando l'obiettivo è a minuti
  const MAX = 40;           // tessere mostrate al massimo (le più vecchie si riassumono)

  function kindOf(e) { return !e.solved ? 'esaminato' : (e.helped ? 'aiutato' : 'risolto'); }

  /* sum: { goal, path:[{solved,helped,level,fascia,app,appTitle}] }. opts: { defaultCount } (app con fila fissa, es. 20). */
  function build(sum, opts) {
    opts = opts || {};
    const path = (sum && sum.path) || [];
    const goal = (sum && sum.goal) || { type: 'libera', n: 0 };
    const done = path.length;
    const tiles = path.map(function (e, i) {
      return { n: i + 1, kind: kindOf(e), level: e.level, fascia: e.fascia || '', app: e.app || '', appTitle: e.appTitle || '' };
    });
    let plus = false;
    const total = goal.type === 'schemi' && goal.n > 0 ? goal.n
      : (goal.type === 'libera' || !goal.n) && opts.defaultCount > 0 ? opts.defaultCount : 0;
    if (total > 0) {
      for (let i = done + 1; i <= Math.max(total, done + 1); i++) tiles.push({ n: i, kind: i === done + 1 ? 'corso' : 'fare' });
    } else if (goal.type === 'minuti' && goal.n > 0) {
      tiles.push({ n: done + 1, kind: 'corso' });
      for (let k = 1; k <= AHEAD; k++) tiles.push({ n: done + 1 + k, kind: 'fare' });
    } else {
      tiles.push({ n: done + 1, kind: 'corso' });
      plus = true;
    }
    const hidden = Math.max(0, tiles.length - MAX);
    const shown = hidden ? tiles.slice(hidden) : tiles;
    return { tiles: shown, hidden: hidden, plus: plus, done: done, total: total || 0 };
  }

  /* Frase per chi usa un lettore di schermo (e come titolo della striscia). */
  function frase(r) {
    const d = r.done;
    /* come sopra: LogicaLab.lessico.fatte(d) → «3 sfide fatte»; senza, «3 schemi fatti» */
    const base = LogicaLab.lessico && LogicaLab.lessico.fatte ? LogicaLab.lessico.fatte(d) : d + (d === 1 ? ' schema fatto' : ' schemi fatti');
    return r.total > 0 ? base + ' su ' + r.total : base;
  }

  return { build: build, frase: frase };
})();
