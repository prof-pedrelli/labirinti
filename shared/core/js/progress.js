/* FILE COPIATO DA LOGICA LAB (shared/js/progress.js) con tools/aggiorna-da-logica-lab.js: non modificarlo qui. */
/* Logica Lab – progressi locali (localStorage), uguali per tutte le app.
   Scelta di design: si contano solo gli schemi esaminati e quelli riusciti.
   Niente timer, niente vite, niente penalità: l'obiettivo è allenarsi senza ansia. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.progress = (function () {
  const KEY = 'labirinti.progress.v1';

  /* In modalità lezione partite e progressi sono dell'attività, non del dispositivo (activity.js). */
  function chiave(base) {
    const a = LogicaLab.activity && LogicaLab.activity.currentId();
    return a ? base + ':' + a : base;
  }

  function readAll() {
    try { return JSON.parse(localStorage.getItem(chiave(KEY))) || {}; }
    catch (e) { return {}; }
  }
  function writeAll(data) {
    try { localStorage.setItem(chiave(KEY), JSON.stringify(data)); } catch (e) { /* modalità privata: ignora */ }
  }

  /* Salvataggio della partita in corso (per riprendere dopo una pausa). */
  const GAME_KEY = 'labirinti.game.v1';
  function readGames() {
    try { return JSON.parse(localStorage.getItem(chiave(GAME_KEY))) || {}; }
    catch (e) { return {}; }
  }

  return {
    /* Il conto della prova in corso (aiuti, risposte da rivedere, «Mostra la soluzione»): finisce nella sessione.
       level = nome del grado con cui lo schema è nato; saved = il conto salvato con la partita. */
    newTally(level, saved) {
      return Object.assign({ level: level, hints: 0, errors: 0, solution: false, moved: false }, saved || {});
    },
    /* Vero se sulla prova si è fatto qualcosa: serve per contare quelle lasciate con «Cambia schema». */
    touched(t) { return !!(t.moved || t.hints || t.errors); },

    get(appId) {
      const all = readAll();
      return all[appId] || { tried: 0, solved: 0, best: {} };
    },
    /* seconds e bucket (es. il livello) sono facoltativi: servono al record personale. */
    record(appId, solved, seconds, bucket) {
      const all = readAll();
      const p = all[appId] || { tried: 0, solved: 0, best: {} };
      p.best = p.best || {};
      p.tried += 1;
      if (solved) p.solved += 1;
      let newBest = false;
      if (solved && seconds != null && bucket) {
        const prev = p.best[bucket];
        if (prev == null || seconds < prev) { p.best[bucket] = seconds; newBest = prev != null; }
      }
      all[appId] = p;
      writeAll(all);
      return { progress: p, newBest: newBest };
    },
    reset(appId) {
      const all = readAll();
      delete all[appId];
      writeAll(all);
    },
    saveGame(appId, state) {
      // mentre si rifà una prova la partita in corso resta com'era (replay.js)
      if (LogicaLab.replay && LogicaLab.replay.active()) return;
      const g = readGames();
      g[appId] = state;
      try { localStorage.setItem(chiave(GAME_KEY), JSON.stringify(g)); } catch (e) { /* ignora */ }
    },
    loadGame(appId) {
      return readGames()[appId] || null;
    }
  };
})();
