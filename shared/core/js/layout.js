/* FILE COPIATO DA LOGICA LAB (shared/js/layout.js) con tools/aggiorna-da-logica-lab.js: non modificarlo qui. */
/* Logica Lab – comportamenti del layout di gioco, uguali per tutte le app.
   1. «Come si usa» (le istruzioni in <details id="rules-details">): diventa un pulsante accanto al nome dell'app, che apre
      una finestra; alla prima visita di ogni app si apre da sola, solo su schermi larghi.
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
    /* Le istruzioni scritte nella pagina passano in una finestra. Si spostano (non si copiano),
       così gli script delle app continuano a trovarle per id. */
    const dlg = document.createElement('dialog');
    dlg.id = 'rules-dialog';
    dlg.className = 'll-dialog ll-dialog--wide';
    dlg.setAttribute('aria-label', 'Come si usa');
    dlg.innerHTML = '<div class="ll-dialog__head"><h2>Come si usa</h2>' +
      '<button type="button" class="btn" aria-label="Chiudi">✕</button></div>' +
      '<div class="ll-dialog__body rules-panel"></div>';
    const corpo = dlg.querySelector('.ll-dialog__body');
    Array.from(det.children).forEach(function (el) { if (el.tagName !== 'SUMMARY') corpo.appendChild(el); });
    dlg.querySelector('.ll-dialog__head button').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    document.body.appendChild(dlg);
    det.remove();

    const apri = document.createElement('button');
    apri.type = 'button';
    apri.className = 'btn ll-settings-btn ll-rules-btn';
    apri.innerHTML = '<span aria-hidden="true">ⓘ</span> <span class="ll-btn-testo">Come si usa</span>';
    apri.setAttribute('aria-label', 'Come si usa');
    apri.setAttribute('aria-haspopup', 'dialog');
    apri.addEventListener('click', function () { dlg.showModal(); });
    const nome = document.querySelector('.ll-header__app');
    if (nome) nome.after(apri);
    const KEY = 'labirinti.rules.v1';
    let visti = {};
    try { visti = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* ignora */ }
    if (!visti[appId] && !window.matchMedia(STRETTO).matches) dlg.showModal();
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
