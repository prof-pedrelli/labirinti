/* FILE COPIATO DA LOGICA LAB (shared/js/personalizza.js) con tools/aggiorna-da-logica-lab.js: non modificarlo qui. */
/* Logica Lab – finestra «Personalizza» (solo stile: niente accessibilità né difficoltà).
   È fatta a schede: per aggiungerne una si chiama
     LogicaLab.personalizza.aggiungiScheda({ id, titolo, crea })      // crea() restituisce il contenuto (un nodo)
   Per ora c'è solo «Aspetto». I colori dei temi stanno in shared/css/temi-suite.css;
   la scelta la salva settings.js (getTema / setTema). Va caricato dopo ui.js e prima di header.js. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.personalizza = (function () {
  const schede = [];
  const COLORI = [['sfondo', 'Sfondo'], ['riquadri', 'Riquadri'], ['testo', 'Testo'], ['pulsanti', 'Pulsanti'], ['accento', 'Accento']];

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function aggiungiScheda(s) { schede.push(s); }

  /* La schermata di esempio: titolo, griglia, pulsante e avanzamento. È solo un disegno. */
  function esempio() {
    const box = el('div', 'pers-esempio tema-campione');
    box.setAttribute('role', 'img');
    const testa = el('div', 'pers-esempio__testa');
    const logo = el('span', 'pers-esempio__logo', '◆');
    logo.setAttribute('aria-hidden', 'true');
    
    testa.append(logo, el('span', '', 'Labirinti'));
    const card = el('div', 'pers-esempio__riquadro');
    const griglia = el('div', 'pers-esempio__griglia');
    ['1', '', '', '4', '', '4', '1', '', '', '1', '4', '', '4', '', '', '1'].forEach(x => griglia.appendChild(el('span', '', x)));
    const avanti = el('div', 'pers-esempio__avanzamento');
    [['fatta', '✓'], ['fatta', '✓'], ['ora', '▶'], ['', ''], ['', '']].forEach(x => avanti.appendChild(el('span', x[0], x[1])));
    card.append(el('p', 'pers-esempio__titolo', 'Guida il robot'), griglia, el('span', 'pers-esempio__bottone', 'Avvia'), avanti);
    box.append(testa, card);
    return box;
  }

  function aspetto() {
    const S = LogicaLab.settings;
    const wrap = el('div', 'stack');
    wrap.appendChild(el('p', 'field__help', 'Scegli un tema: cambia subito. In ogni fila i colori sono, in ordine: ' +
      COLORI.map(c => c[1].toLowerCase()).join(', ') + '.'));
    if (S.getGlobal('contrasto')) {
      wrap.appendChild(el('p', 'field__help', 'È acceso «Alto contrasto» (in Impostazioni): il tema scelto si vedrà sulla pagina quando lo spegni.'));
    }
    const riga = el('div', 'pers-aspetto');
    const temi = el('fieldset', 'pers-temi');
    temi.appendChild(el('legend', 'visually-hidden', 'Tema'));
    const prova = esempio();
    function mostra(id, nome) {
      prova.dataset.tema = id;
      prova.setAttribute('aria-label', 'Schermata di esempio con il tema ' + nome);
    }
    S.TEMI.forEach(function (t) {
      const id = t[0], nome = t[1];
      const lab = el('label', 'pers-tema');
      const r = el('input');
      r.type = 'radio'; r.name = 'pers-tema'; r.value = id; r.checked = S.getTema() === id;
      r.addEventListener('change', () => { S.setTema(id); mostra(id, nome); });
      const fila = el('span', 'pers-tessere tema-campione');
      fila.dataset.tema = id;
      fila.setAttribute('aria-hidden', 'true');
      COLORI.forEach(function (c) {
        const q = el('span', 'pers-tessera');
        q.style.background = 'var(--tema-' + c[0] + ')';
        q.title = c[1];
        fila.appendChild(q);
      });
      lab.append(r, el('span', 'pers-tema__nome', nome), fila);
      temi.appendChild(lab);
      if (r.checked) mostra(id, nome);
    });
    riga.append(temi, prova);
    wrap.appendChild(riga);
    return wrap;
  }

  aggiungiScheda({ id: 'aspetto', titolo: 'Aspetto', crea: aspetto });

  function open() {
    const wrap = el('div');
    const tabs = el('div', 'tabs');
    tabs.setAttribute('role', 'tablist');
    wrap.appendChild(tabs);
    const pannelli = schede.map(function (s) {
      const b = el('button', 'tab', s.titolo);
      b.type = 'button'; b.id = 'pers-tab-' + s.id;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-controls', 'pers-pane-' + s.id);
      const pane = el('div');
      pane.id = 'pers-pane-' + s.id;
      pane.setAttribute('role', 'tabpanel');
      pane.setAttribute('aria-labelledby', b.id);
      pane.appendChild(s.crea());
      b.addEventListener('click', () => scegli(b));
      tabs.appendChild(b);
      wrap.appendChild(pane);
      return { b: b, pane: pane };
    });
    function scegli(b) {
      pannelli.forEach(p => {
        p.b.setAttribute('aria-selected', p.b === b ? 'true' : 'false');
        p.pane.hidden = p.b !== b;
      });
    }
    scegli(pannelli[0].b);
    const piede = el('div', 'pers-piede');
    const chiudi = el('button', 'btn btn--primary', 'Chiudi');
    chiudi.type = 'button';
    piede.appendChild(chiudi);
    wrap.appendChild(piede);
    const dlg = LogicaLab.ui.dialog('Personalizza', wrap, { wide: true });
    chiudi.addEventListener('click', () => dlg.close());
    return dlg;
  }

  return { aggiungiScheda, open };
})();
