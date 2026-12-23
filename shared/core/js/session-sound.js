/* FILE COPIATO DA LOGICA LAB (shared/js/session-sound.js) con tools/aggiorna-da-logica-lab.js: non modificarlo qui. */
/* LogicaLab – suoni leggeri della sessione (inizio, pausa, ripresa, conclusione).

   Regole (decise con l'insegnante):
   - Sono SPENTI di default: si accendono con «Suoni leggeri della sessione» nelle Impostazioni (valore globale `suoniSessione`).
   - Si suonano solo subito dopo un clic dell'utente (inizio, pausa, ripresa, conclusione): mai da soli, mai per un errore.
   - Non sono mai l'unico segnale: a ogni suono corrisponde già un testo o un cambio sullo schermo.
   - Sono sintetizzati con WebAudio (nessun file audio): voce «carillon» = seno + armonica alta con coda lunga e leggera,
     note della scala pentatonica di Do, ognuno dura circa un secondo.
   API: LogicaLab.sessionSound.play('inizio' | 'pausa' | 'ripresa' | 'conclusione'), .enabled(), .MOTIVI. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.sessionSound = (function () {
  'use strict';

  const VOLUME = 0.4;
  const N = { do5: 523.25, mi5: 659.25, sol5: 783.99, do6: 1046.5 };

  /* Per ogni momento: note [frequenza, inizio in secondi, durata in secondi]. */
  const MOTIVI = {
    inizio:      { nota: 'due note che salgono',                note: [[N.sol5, 0, 0.26], [N.do6, 0.17, 0.45]] },
    pausa:       { nota: 'una nota che scende piano',           note: [[N.mi5, 0, 0.3], [N.do5, 0.2, 0.5]] },
    ripresa:     { nota: 'due note brevi che salgono',          note: [[N.do5, 0, 0.18], [N.sol5, 0.12, 0.38]] },
    conclusione: { nota: 'un arpeggio dolce che si chiude',     note: [[N.do5, 0, 0.3], [N.mi5, 0.2, 0.3], [N.sol5, 0.4, 0.7]] }
  };

  let ctx = null;

  function enabled() {
    try { return !!(window.LogicaLab.settings && LogicaLab.settings.getGlobal('suoniSessione')); } catch (e) { return false; }
  }

  /* Una nota di «carillon»: il suono di base più una armonica alta e più debole. */
  function nota(c, f, t, d) {
    [[1, 0.26], [2.76, 0.07]].forEach(function (p) {
      const o = c.createOscillator(), e = c.createGain();
      o.type = 'sine'; o.frequency.value = f * p[0];
      e.gain.setValueAtTime(0.0001, t);
      e.gain.exponentialRampToValueAtTime(p[1] * VOLUME / 0.4, t + 0.012);
      e.gain.exponentialRampToValueAtTime(0.0001, t + d * 1.35);
      o.connect(e); e.connect(c.destination);
      o.start(t); o.stop(t + d * 1.35 + 0.05);
    });
  }

  /* `forza` = true solo per l'anteprima quando si accende l'interruttore. Senza audio o se spento non succede nulla. */
  function play(motivo, forza) {
    const m = MOTIVI[motivo];
    if (!m || (!forza && !enabled())) return false;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = ctx || new AC();
      if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
      const t0 = ctx.currentTime + 0.03;
      m.note.forEach(function (n) { nota(ctx, n[0], t0 + n[1], n[2]); });
      return true;
    } catch (e) { return false; }
  }

  /* Accendendo l'interruttore si sente un'anteprima (il clic è dell'utente, quindi il browser lo permette). */
  document.addEventListener('logicalab:settings', function (e) {
    const d = e.detail || {};
    if (d.id === 'suoniSessione' && d.value === true) play('inizio', true);
  });

  return { play, enabled, MOTIVI };
})();
