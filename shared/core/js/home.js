/* FILE COPIATO DA LOGICA LAB (shared/js/home.js) con tools/aggiorna-da-logica-lab.js: non modificarlo qui. */
/* Logica Lab – Home: costruisce la pagina dai gruppi e dalle app di apps.js.
   Per ogni app mostra, con tono calmo (niente punteggi, percentuali o barre da riempire):
   - quanti schemi sono stati risolti (da progress.js);
   - «Da riprendere» se c'è una partita salvata non conclusa;
   - «Nuova» se la voce in apps.js ha `nuova: true`.
   Le sessioni si aprono dal pulsante «Tutte le sessioni» in testata (header.js). */
(function () {
  const root = document.getElementById('gruppi');
  if (!root) return;
  const apps = LogicaLab.apps || [];
  const gruppi = (LogicaLab.gruppi || []).slice().sort((a, b) => a.ordine - b.ordine);

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  /* Logo da shared/loghi/: decorativo, il nome è sempre scritto accanto. */
  function logo(file, cls) {
    if (!file) return document.createDocumentFragment();
    const img = el('img', 'll-logo ' + cls);
    img.src = 'shared/loghi/' + file;
    img.alt = '';
    return img;
  }

  /* «Hai risolto 3 sfide», «Hai provato 2 sfide», «Non l'hai ancora provata» */
  function testoProgressi(id) {
    const p = LogicaLab.progress ? LogicaLab.progress.get(id) : { tried: 0, solved: 0 };
    if (p.solved > 0) return 'Hai risolto ' + p.solved + (p.solved === 1 ? ' prova' : ' prove');
    if (p.tried > 0) return 'Hai fatto ' + p.tried + (p.tried === 1 ? ' prova' : ' prove');
    return 'Non l\u2019hai ancora provata';
  }
  function daRiprendere(id) {
    const g = LogicaLab.progress && LogicaLab.progress.loadGame(id);
    return !!(g && !g.finished);
  }

  function scheda(app) {
    const soon = app.status === 'soon';
    const card = el(soon ? 'div' : 'a', 'card app-card' + (soon ? ' app-card--soon' : ''));
    if (!soon) card.href = app.path;
    card.appendChild(logo(app.logo, 'app-card__logo'));
    card.appendChild(el('h3', '', app.title));
    card.appendChild(el('p', '', soon ? 'Sta arrivando: ci stiamo lavorando.' : app.description));

    const meta = el('div', 'app-card__meta');
    if (soon) {
      meta.appendChild(el('span', 'tag', 'In arrivo'));
    } else {
      meta.appendChild(el('span', 'app-card__progress', testoProgressi(app.id)));
      if (app.nuova) meta.appendChild(el('span', 'tag', 'Nuova'));
      if (daRiprendere(app.id)) meta.appendChild(el('span', 'tag tag--ok', 'Da riprendere'));
    }
    card.appendChild(meta);
    return card;
  }

  gruppi.forEach(function (g) {
    const lista = apps.filter(a => a.gruppo === g.id).sort((a, b) => (a.livello || 0) - (b.livello || 0));
    if (!lista.length) return;
    const sec = el('section', 'group');
    sec.setAttribute('aria-labelledby', 'gr-' + g.id);
    const head = el('div', 'group__head');
    const h = el('h2', '', g.titolo);
    h.id = 'gr-' + g.id;
    h.prepend(logo(g.logo, 'group__logo'));
    head.appendChild(h);
    head.appendChild(el('p', 'group__desc', g.descrizione));
    sec.appendChild(head);
    const grid = el('div', 'app-grid');
    lista.forEach(a => grid.appendChild(scheda(a)));
    sec.appendChild(grid);
    root.appendChild(sec);
  });
})();
