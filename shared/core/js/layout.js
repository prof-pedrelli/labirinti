/* FILE COPIATO DA LOGICA LAB (shared/js/layout.js) con tools/aggiorna-da-logica-lab.js: non modificarlo qui. */
/* Logica Lab – comportamenti del layout di gioco, uguali per tutte le app.
   1. «Come funziona l'allenamento» (<details id="rules-details">): si apre alla prima visita di
      ogni app, solo su schermi larghi; dopo resta chiuso e si riapre con un tocco.
   2. «Cambia schema»: quando uno schema è concluso (il riquadro #feedback ha la classe feedback--ok
      oppure feedback--fine, quest'ultima per «Mostra la soluzione») il pulsante #btn-new diventa quello principale
      (btn--primary), così si capisce qual è il passo successivo. Decide sempre l'utente: nessun passaggio automatico.
   3. Sugli schermi stretti, quando compare un messaggio nel riquadro #feedback (dopo «N errori»,
      un aiuto, ecc.) la pagina scorre quanto basta per mostrarlo, così non va cercato in fondo.
      Parte solo dopo la prima azione dell'utente, per non scorrere quando si riapre una partita salvata. */
(function () {
  const STRETTO = '(max-width: 860px)';
  const appId = document.body.dataset.app || 'app';

  const det = document.getElementById('rules-details');
  if (det) {
    const KEY = 'labirinti.rules.v1';
    let visti = {};
    try { visti = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* ignora */ }
    det.open = !visti[appId] && !window.matchMedia(STRETTO).matches;
    visti[appId] = 1;
    try { localStorage.setItem(KEY, JSON.stringify(visti)); } catch (e) { /* modalità privata */ }
  }

  const fb = document.getElementById('feedback');
  const nuovo = document.getElementById('btn-new');

  /* Schema concluso: «Cambia schema» diventa il pulsante principale; quando il messaggio sparisce o cambia, torna normale.
     Lo stesso segnale è detto anche al resto della pagina: <html data-schema-concluso="true|false"> e l'evento «logicalab:schema»
     (lo usa tiles.js: finché lo schema concluso è sulla scacchiera, la tessera successiva non è ancora «in corso»). */
  let ultimo = null;
  function evidenziaNuovo() {
    if (!nuovo) return;
    const concluso = !!fb && !fb.hidden && (fb.classList.contains('feedback--ok') || fb.classList.contains('feedback--fine'));
    nuovo.classList.toggle('btn--primary', concluso);
    if (concluso !== ultimo) {
      ultimo = concluso;
      document.documentElement.dataset.schemaConcluso = concluso ? 'true' : 'false';
      document.dispatchEvent(new CustomEvent('logicalab:schema', { detail: { concluso: concluso } }));
    }
  }
  if (fb && nuovo && 'MutationObserver' in window) {
    new MutationObserver(evidenziaNuovo)
      .observe(fb, { attributes: true, attributeFilter: ['class', 'hidden'], childList: true });
    evidenziaNuovo();
  }

  if (fb && 'MutationObserver' in window) {
    let attivo = false;
    ['pointerdown', 'keydown'].forEach(function (ev) {
      window.addEventListener(ev, function () { attivo = true; }, { once: true, capture: true });
    });
    new MutationObserver(function () {
      if (!attivo || fb.hidden || !window.matchMedia(STRETTO).matches) return;
      const ridotto = window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
                      document.documentElement.dataset.reduceMotion === 'true';
      fb.scrollIntoView({ block: 'nearest', behavior: ridotto ? 'auto' : 'smooth' });
    }).observe(fb, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true, characterData: true });
  }
})();
