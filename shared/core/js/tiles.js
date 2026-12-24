/* FILE COPIATO DA LOGICA LAB (shared/js/tiles.js) con tools/aggiorna-da-logica-lab.js: non modificarlo qui. */
/* Logica Lab – percorso a tessere: la sessione vista come una fila di tappe.
   - La logica (build, frase) sta in tiles-core.js, che va caricato prima.
   - mount(): disegna la scheda della sessione: la tessera colorata (titolo «Sessione …», nomi, orario di inizio, un riquadro con
     «come ci alleniamo» e «cosa vogliamo allenare»,
     «Modifica sessione», «Metti in pausa» e «Concludi sessione»), la riga che si apre sui dettagli (.ses-details), le tessere e, in fondo e staccati,
     «Resoconto». Sempre presente: senza sessione invita a iniziarne una. Si aggiorna da sola quando la sessione cambia
     (evento «logicalab:session»). Nessun codice nelle singole app.
     Schermo largo: scheda a sinistra dello schema (colonna in più di .play-layout--3), tessere in griglia.
     Schermo stretto (≤ 860 px) o pagina senza .play-layout: striscia orizzontale sopra lo schema.
     Toccando una tessera, la sua descrizione compare in una riga piccola in cima alla colonna dello schema.
   Stati (si riconoscono dalla forma e dal segno, non solo dal colore; il NUMERO sta sempre sotto la tessera, piccolo):
     risolto   = piena con ✓          aiutato   = risolto con un aiuto: tenue con ✓
     esaminato = esaminato, non risolto: tenue con ○   corso = la prova di adesso: bordo spesso con ▶
     fare      = ancora da fare: tratteggiata e vuota  piu   = due tessere vuote che sfumano (sessione libera: la fila continua)
   Con lo schema concluso ancora sulla scacchiera (html[data-schema-concluso="true"], da layout.js) la tessera dopo non è «in corso»:
   resta «da fare» finché non si preme «Cambia schema».
   Non c'è percentuale e non c'è rosso: la fila mostra il lavoro fatto e quello che resta. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.tiles = (function () {
  const core = LogicaLab.tilesCore;
  const build = core.build, frase = core.frase;

  function nomeFascia(id) {
    const f = LogicaLab.levels && LogicaLab.levels.fascia && LogicaLab.levels.fascia(id);
    return f ? f.nome : '';
  }
  function etichetta(t) {
    const stato = { risolto: 'risolta', aiutato: 'risolta con un aiuto', esaminato: 'esaminata', corso: 'in corso', fare: 'da fare' }[t.kind] || '';
    const parti = ['Prova ' + t.n];
    const f = nomeFascia(t.fascia);
    if (f) parti.push(f);
    if (t.appTitle) parti.push(t.appTitle.replace(/:.*$/, ''));
    return parti.join(' · ') + ' · ' + stato;
  }
  /* Dentro la tessera solo il segno (il numero sta sotto, sempre visibile): ✓ fatta, ✓ su fondo tenue fatta con un aiuto,
     ○ esaminata e non risolta, ▶ la prova di adesso; la tessera «da fare» è vuota. */
  const SEGNO = { risolto: '✓', aiutato: '✓', esaminato: '○' };
  const SEGNO_ORA = '▶';

  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }

  /* Il riquadro dentro la tessera: «come ci alleniamo» (il modo scelto, in grande, con un segno a sinistra) e «cosa vogliamo allenare»
     (la frase scelta). Sono le due scelte che lo studente ha fatto con più consapevolezza: hanno il loro spazio. */
  function riquadro(sum, tx, g, ST) {
    const box = el('div', 'tiles__box');
    const goal = sum.goal || { type: 'libera' };
    const sfide = goal.type === 'schemi' && goal.n > 0, tempo = goal.type === 'minuti' && goal.n > 0;
    const modo = sfide ? tx.come.sfide : tempo ? tx.come.tempo : tx.come.libera;
    const segno = sfide ? String(goal.n) : tempo ? goal.n + ' min' : '\u221E';          /* ∞ · numero di sfide · minuti */
    const dettaglio = sfide ? g.text : tempo ? tx.tessera.guidaTempo(goal.n) : tx.tessera.libero;

    const come = el('div', 'tiles__row');
    come.appendChild(el('span', 'tiles__lab', tx.tabs[3]));
    const m = el('div', 'tiles__mode');
    const badge = el('span', 'tiles__badge', segno);
    badge.setAttribute('aria-hidden', 'true');
    const tt = el('div', 'tiles__modetxt');
    tt.appendChild(el('strong', 'tiles__modename', modo.t));
    tt.appendChild(el('span', 'tiles__modedet', dettaglio));
    m.append(badge, tt);
    come.appendChild(m);
    const barra = LogicaLab.timeBar && LogicaLab.timeBar.node(sum);   /* solo con obiettivo a minuti (time-bar.js) */
    if (barra) come.appendChild(barra);
    box.appendChild(come);

    const frase = ST.intentText(sum.intent, sum.who && sum.who.pair);
    if (frase) {
      const cosa = el('div', 'tiles__row');
      cosa.appendChild(el('span', 'tiles__lab', tx.tabs[2]));
      cosa.appendChild(el('span', 'tiles__intent', frase));
      box.appendChild(cosa);
    }
    return box;
  }

  /* ---------- Disegno ---------- */
  function render(root, caption, real) {
    const S = LogicaLab.session;
    const sum = S && S.summary();
    root.hidden = false;
    const slot = root.querySelector('.tiles__slot');        /* la sessione (riga di riepilogo) non si ridisegna: resta dov'è */
    Array.prototype.slice.call(root.children).forEach(function (c) { if (c !== slot && c !== real.el && !c.classList.contains('session-banner')) root.removeChild(c); });
    caption.textContent = '';
    const det = document.querySelector('.ses-details');
    if (det) det.hidden = !sum;                              /* senza sessione non c'è nulla da dettagliare */
    real.update(sum);
    if (!sum) {                                   /* la scheda c'è sempre: senza sessione invita a iniziarne una */
      caption.hidden = true;
      root.setAttribute('aria-label', 'Sessione di allenamento: nessuna sessione in corso');
      const head = el('div', 'tiles__head tiles__head--vuota');
      head.appendChild(el('strong', 'tiles__title', 'Nessuna sessione in corso'));
      head.appendChild(el('small', 'tiles__goal', 'Puoi scegliere un obiettivo oppure allenarti liberamente.'));
      const b = el('button', 'btn tiles__start', 'Inizia una sessione');
      b.type = 'button';
      b.addEventListener('click', function () { if (LogicaLab.sessionUI && LogicaLab.sessionUI.startDialog) LogicaLab.sessionUI.startDialog(); });
      root.insertBefore(head, slot);
      root.insertBefore(b, slot);
      return;
    }
    caption.hidden = false;
    const r = build(sum, { defaultCount: Number(root.getAttribute('data-default-count')) || 0 });
    /* Schema concluso e ancora sulla scacchiera (layout.js): la prova nuova non è iniziata, la tessera dopo resta «da fare»
       e diventa «in corso» solo con «Cambia schema». */
    if (document.documentElement.dataset.schemaConcluso === 'true' && !(LogicaLab.replay && LogicaLab.replay.active())) {
      r.tiles.forEach(function (t) { if (t.kind === 'corso') t.kind = 'fare'; });
    }
    root.setAttribute('aria-label', 'Percorso della sessione: ' + frase(r));
    const g = LogicaLab.session.goalStatus(sum);
    const ST = LogicaLab.sessionText;
    const tx = ST.t(sum.who && sum.who.pair);
    const head = el('div', 'tiles__head');
    head.appendChild(el('strong', 'tiles__title', ST.titleLabel(sum)));            /* «Sessione Chiaro di Luna» */
    if (sum.name) head.appendChild(el('span', 'tiles__who', sum.name));
    head.appendChild(el('small', 'tiles__goal', tx.tessera.iniziata(S.clockText(sum.startedAt))));
    head.appendChild(riquadro(sum, tx, g, ST));
    const azioni = el('div', 'tiles__act');
    const ui = LogicaLab.sessionUI;
    const bMod = el('button', 'tiles__btn', tx.tessera.modifica);
    bMod.type = 'button';
    bMod.addEventListener('click', function () { if (ui && ui.startDialog) ui.startDialog({ edit: sum.id, tab: 4 }); });
    const bFine = el('button', 'tiles__btn tiles__btn--line', tx.tessera.concludi);
    bFine.type = 'button';
    bFine.addEventListener('click', function () { if (ui && ui.concludeDialog) ui.concludeDialog(sum.id); });
    const bPausa = el('button', 'tiles__btn tiles__btn--line', tx.tessera.pausa);
    bPausa.type = 'button';
    bPausa.addEventListener('click', function () { if (ui && ui.pauseSession) ui.pauseSession(sum.id); });
    azioni.append(bMod, bPausa, bFine);
    head.appendChild(azioni);
    root.insertBefore(head, slot);
    const list = el('ol', 'tiles__list');
    caption.textContent = '';
    if (r.hidden) list.appendChild(el('li', 'tiles__more', '…'));
    r.tiles.forEach(function (t) {
      const li = el('li', 'tile tile--' + t.kind);
      const fatta = SEGNO[t.kind] ? sum.path[t.n - 1] : null;                /* la prova di questa tessera */
      const label = etichetta(t) + (fatta && fatta.redone ? ' · rifatta con successo' : '');
      const inner = SEGNO[t.kind] ? SEGNO[t.kind] : (t.kind === 'corso' ? SEGNO_ORA : '');
      if (SEGNO[t.kind]) {
        const b = el('button', 'tile__btn', inner);
        b.type = 'button';
        b.setAttribute('aria-label', label);
        b.addEventListener('click', function () {
          caption.textContent = label;
          const R = LogicaLab.replay;
          if (!R || !fatta || !fatta.canRedo || !R.supports(t.app)) return;
          const rifai = el('button', 'btn tiles__rifai', 'Rifai questa prova');
          rifai.type = 'button';
          rifai.addEventListener('click', function () { R.ask(sum.id, t.n - 1); });
          caption.appendChild(rifai);
        });
        li.appendChild(b);
      } else {
        li.appendChild(el('span', 'tile__txt', inner));
        li.setAttribute('aria-label', label);
        if (t.kind === 'corso') li.setAttribute('aria-current', 'step');
      }
      const num = el('small', 'tile__n', String(t.n) + (fatta && fatta.redone ? ' \u21bb' : ''));          /* il numero: fuori dalla tessera, per tutte */
      num.setAttribute('aria-hidden', 'true');
      li.appendChild(num);
      list.appendChild(li);
    });
    if (r.plus) {
      /* La fila continua finché si vuole: due tessere vuote che sfumano, senza numero e senza segno (non sono un pulsante) */
      for (let k = 0; k < 2; k++) {
        const li = el('li', 'tile tile--piu');
        li.appendChild(el('span', 'tile__txt', ''));
        li.appendChild(el('small', 'tile__n', ' '));
        if (k === 0) li.setAttribute('aria-label', 'La fila continua finché vuoi');
        else li.setAttribute('aria-hidden', 'true');
        list.appendChild(li);
      }
    }
    root.insertBefore(list, real.el.parentNode === root ? real.el : null);
    /* Fascia lunga: resta nell'altezza dello schermo e scorre da sola fino alla tappa in corso */
    const cur = list.querySelector('.tile--corso');
    if (cur && list.scrollHeight > list.clientHeight) {
      list.scrollTop = Math.max(0, cur.offsetTop - list.clientHeight / 2);
    }
  }

  /* Sotto la tessera, staccati da lei: ciò che sta fuori dall'allenamento (il resoconto).
     Le altre sessioni si aprono dalla testata («Tutte le sessioni»).
     Il resoconto non rompe l'incanto dell'allenamento: chi vuole lo apre, chi no lo ignora. */
  function buildReal() {
    const ST = LogicaLab.sessionText, tx = ST.t(false).tessera;
    const box = el('div', 'tiles__real');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', tx.fuori);
    const bRes = el('button', 'btn tiles__rbtn', tx.resoconto);
    bRes.type = 'button';
    bRes.addEventListener('click', function () {
      const cur = LogicaLab.session.summary();
      if (cur && LogicaLab.certificate) LogicaLab.certificate.open({ id: cur.id });
    });
    box.append(bRes);
    return {
      el: box,
      update: function (sum) { box.hidden = !sum; }          /* senza sessione in corso non c'è un resoconto da aprire */
    };
  }

  function mount() {
    const col = document.querySelector('.game-col');
    if (!col || document.querySelector('.tiles')) return;
    const layout = col.closest('.play-layout');
    const root = el('nav', 'tiles');
    const caption = el('p', 'tiles__caption');
    caption.setAttribute('aria-live', 'polite');
    caption.hidden = true;
    col.insertBefore(caption, col.firstChild);
    if (layout) layout.classList.add('play-layout--tiles');
    if (layout) layout.insertBefore(root, col);       /* colonna a sinistra (o striscia sopra, su schermi stretti) */
    else col.insertBefore(root, col.firstChild);
    /* La sessione (riga di riepilogo che si apre sui dettagli: nome, titolo, obiettivo, resoconto, altre sessioni)
       sta in questa scheda, sotto l'intestazione. Su schermi stretti (≤ 860 px, una colonna) torna in fondo al pannello
       delle azioni, come prima, per non spingere in basso lo schema. */
    const slot = el('div', 'tiles__slot');
    root.appendChild(slot);
    const avviso = document.querySelector('.session-banner');   /* l'avviso (pausa, obiettivo raggiunto) sta in cima a questa scheda */
    if (avviso) { root.insertBefore(avviso, root.firstChild); root.classList.toggle('tiles--avviso', !avviso.hidden); }
    const real = buildReal();
    root.appendChild(real.el);
    const det = document.querySelector('.side-panel .ses-details');
    const panel = det ? det.parentNode : null;
    if (det && panel) {
      const stretto = window.matchMedia('(max-width: 860px)');
      const sposta = function () {
        if (stretto.matches) { panel.appendChild(det); panel.appendChild(real.el); }
        else { slot.appendChild(det); root.appendChild(real.el); }
      };
      if (stretto.addEventListener) stretto.addEventListener('change', sposta); else stretto.addListener(sposta);
      sposta();
    }
    const redraw = function () { render(root, caption, real); };
    document.addEventListener('logicalab:session', redraw);
    document.addEventListener('logicalab:schema', redraw);
    redraw();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
    else mount();
  }

  return { build: build, frase: frase, mount: mount };
})();
