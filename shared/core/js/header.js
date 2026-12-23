/* FILE COPIATO DA LOGICA LAB (shared/js/header.js) con tools/aggiorna-da-logica-lab.js: non modificarlo qui. */
/* Logica Lab – header e footer condivisi.
   Uso: nel <body> si mette data-root (percorso relativo alla radice del sito)
   e, nelle pagine delle app, data-app con l'id dell'app.
       <body data-root="../../" data-app="star-battle-errori">
   Poi si caricano apps.js e header.js. Il resto lo fa questo script. */
(function () {
  const body = document.body;
  const root = body.dataset.root || './';
  const appId = body.dataset.app;
  const apps = (window.LogicaLab && LogicaLab.apps) || [];
  const current = apps.find(a => a.id === appId);

  const header = document.createElement('header');
  header.className = 'll-header';
  header.innerHTML =
    '<div class="ll-header__inner">' +
      '<a class="ll-brand" href="' + root + 'index.html">' +
        '<span class="ll-brand__logo" aria-hidden="true">◆</span>Labirinti' +
      '</a>' +
      (current ? '<span class="ll-header__app">' + current.title + '</span>' : '') +
      '<nav class="ll-header__nav">' +
        (current ? '<a href="' + root + 'index.html">Tutte le app</a>' : '') +
        '<button type="button" class="btn ll-settings-btn" id="ll-open-settings" aria-haspopup="dialog">⚙ Impostazioni</button>' +
      '</nav>' +
    '</div>';
  body.insertBefore(header, body.firstChild);

  // «Vai al contenuto»: primo elemento raggiungibile con Tab
  const main = document.querySelector('main');
  if (main) {
    main.id = main.id || 'contenuto';
    main.tabIndex = -1;
    const skip = document.createElement('a');
    skip.className = 'skip-link';
    skip.href = '#' + main.id;
    skip.textContent = 'Vai al contenuto';
    body.insertBefore(skip, body.firstChild);
  }

  header.querySelector('#ll-open-settings').addEventListener('click', function () {
    if (window.LogicaLab && LogicaLab.settings) LogicaLab.settings.open(appId);
  });

  const footer = document.createElement('footer');
  footer.className = 'll-footer';
  footer.append('Labirinti · trovare, spiegare e costruire percorsi');
  if (window.LogicaLab && LogicaLab.version) {
    // link «Versione …»: apre la scheda con le informazioni sulla versione (version.js)
    const ver = document.createElement('button');
    ver.type = 'button';
    ver.className = 'btn--link ll-version-btn';
    ver.textContent = LogicaLab.version.testoBreve(appId);
    ver.setAttribute('aria-haspopup', 'dialog');
    ver.addEventListener('click', function () { LogicaLab.version.open(appId); });
    footer.append(' · ', ver);
  }
  body.appendChild(footer);
})();
