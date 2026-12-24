/* FILE COPIATO DA LOGICA LAB (shared/js/session-ui.js) con tools/aggiorna-da-logica-lab.js: non modificarlo qui. */
/* Logica Lab – interfaccia delle sessioni di allenamento (condivisa da tutte le app).
   - Avviso nella scheda della sessione (a sinistra): propone di riprendere la sessione in pausa e annuncia
     l'obiettivo raggiunto (da lì si conclude). Senza sessione nessun avviso: l'invito a iniziarne una è nella scheda stessa.
   - Dettagli della sessione (mountPanel), nella riga che si apre sotto la tessera: le sfide per app e i Traguardi.
   - pauseSession(id): mette in pausa (senza domande). concludeDialog(id): la domanda «Concludere la sessione?», staccata dal resoconto. openAll(): la finestra «Tutte le sessioni»
     del dispositivo (riprendi, resoconto, cancella, nuova sessione). Li apre la tessera a sinistra (tiles.js).
   - La scheda «Il mio allenamento di oggi» (startDialog): cinque linguette per iniziare una sessione o rivederla.
     I suoi testi stanno in session-text.js.
   - Riga di riepilogo (renderLine) nella riga che apre il pannello.
   Tutto ciò che scrive l'utente (nome, titolo) entra nella pagina solo come testo. Il modello è in session.js. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.sessionUI = (function () {
  /* Suono leggero (spento di default, solo dopo un clic): vedi session-sound.js. */
  function suono(motivo) { if (LogicaLab.sessionSound) LogicaLab.sessionSound.play(motivo); }

  function S() { return LogicaLab.session; }
  /* Modalità lezione: le sessioni si cancellano con l'attività, non ognuna alla sua ora. */
  function inAttivita() { return !!(LogicaLab.activity && LogicaLab.activity.currentId()); }
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function btn(text, cls, onClick) {
    const b = el('button', cls || 'btn', text);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }
  function nomeTraguardo(t) { return 'Traguardo ' + t.fasciaNome + ': ' + t.appTitle.replace(/:.*$/, ''); }
  function bottoniTraguardi(sid, lista, cls) {
    const row = el('div', 'row ses-trag');
    lista.forEach(function (t) {
      row.appendChild(btn('★ ' + nomeTraguardo(t), cls || 'btn', () => LogicaLab.certificate.openTraguardo({ id: sid, app: t.app, fascia: t.fascia })));
    });
    return row;
  }
  function plural(n, uno, molti) { return n + ' ' + (n === 1 ? uno : molti); }
  function T(pair) { return LogicaLab.sessionText.t(!!pair); }
  /* Come si chiama una sessione nei testi: «Sessione Chiaro di Luna · Giulia e Marco» (il titolo automatico non vuole «Sessione») */
  function etichetta(x) {
    const nome = (x.name || '').trim();
    const titolo = LogicaLab.sessionText.titleLabel(x);
    if (titolo) return nome ? titolo + ' · ' + nome : titolo;
    return nome || 'Senza nome';
  }

  /* ---------- Chi si allena: uno studente o una coppia ----------
     Blocco riusabile (finestra della sessione, pannello, resoconti, impostazioni).
     opts = { idp (prefisso degli id, diverso per ogni blocco nella pagina), value: { pair, names: [primo, secondo] },
              onChange(w) (a ogni modifica), legend, help, section (true: titolo come una sezione delle impostazioni) }
     Restituisce { el, get(), set(w), focus() }. set() non cambia ciò che si sta scrivendo in questo momento. */
  function whoBlock(opts) {
    const idp = opts.idp || 'who';
    const box = el('fieldset', 'who' + (opts.section ? ' who--section' : ''));
    box.append(el('legend', '', opts.legend || 'Chi si allena'));

    const modes = el('div', 'who__modes');
    function radio(value, text) {
      const lab = el('label');
      const r = el('input');
      r.type = 'radio'; r.name = idp + '-mode'; r.value = value;
      lab.append(r, document.createTextNode(text));
      modes.appendChild(lab);
      return r;
    }
    const rUno = radio('uno', 'Uno studente');
    const rCoppia = radio('coppia', 'Una coppia (due studenti)');

    function campo(id) {
      const f = el('div', 'field');
      const lab = el('label');
      lab.htmlFor = id;
      const inp = el('input', 'text-input');
      inp.type = 'text'; inp.id = id; inp.maxLength = 30; inp.autocomplete = 'off';
      f.append(lab, inp);
      return { f: f, lab: lab, inp: inp };
    }
    const c1 = campo(idp + '-nome1'), c2 = campo(idp + '-nome2');
    const help = el('p', 'field__help', opts.help ||
      'Serve solo per scrivere il nome sul resoconto e sui Traguardi. Resta su questo dispositivo, dentro la sessione.');
    box.append(modes, c1.f, c2.f, help);

    function sync() {
      const coppia = rCoppia.checked;
      c1.lab.textContent = coppia ? 'Nome del primo studente' : 'Il tuo nome';
      c2.lab.textContent = 'Nome del secondo studente';
      c2.f.hidden = !coppia;
    }
    function get() { return { pair: rCoppia.checked, names: [c1.inp.value, c2.inp.value] }; }
    function changed() { sync(); if (opts.onChange) opts.onChange(get()); }
    function set(w) {
      const n = (w && w.names) || [];
      if (!box.contains(document.activeElement)) { rCoppia.checked = !!(w && w.pair); rUno.checked = !rCoppia.checked; }
      if (document.activeElement !== c1.inp) c1.inp.value = n[0] || '';
      if (document.activeElement !== c2.inp) c2.inp.value = n[1] || '';
      sync();
    }
    [rUno, rCoppia].forEach(r => r.addEventListener('change', changed));
    [c1.inp, c2.inp].forEach(i => i.addEventListener('input', changed));
    rCoppia.checked = !!(opts.value && opts.value.pair); rUno.checked = !rCoppia.checked;
    set(opts.value);
    return { el: box, get: get, set: set, focus: () => c1.inp.focus() };
  }
  /* I nomi come si salvano: senza spazi attorno. */
  function puliti(w) { return { pair: !!w.pair, names: w.names.map(x => x.trim()) }; }

  /* ---------- Colore della sessione ----------
     Scrive data-sessione su <html> finché c'è una sessione: themes.css ne ricava --sess (e la cornice, in base.css). */
  function applyColor() {
    const root = document.documentElement;
    const s = S() && S().summary();
    if (s) root.dataset.sessione = s.color || 'blu';
    else delete root.dataset.sessione;
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('logicalab:session', applyColor);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyColor);
    else applyColor();
  }

  /* ---------- Riga di riepilogo ---------- */
  function renderLine(node) {
    if (!node) return;
    const s = S().summary();
    if (!s) { node.textContent = 'Nessuna sessione in corso.'; return; }
    let t = s.total === 0
      ? 'Sessione iniziata: ancora nessuna prova.'
      : 'In questa sessione: ' + s.solved + (s.solved === 1 ? ' prova risolta' : ' prove risolte') + ' su ' + s.total +
        (s.total === 1 ? ' esaminata.' : ' esaminate.');
    node.textContent = t;      /* l'obiettivo sta già nel riquadro della tessera: qui non si ripete */
  }

  /* ---------- La scheda «Il mio allenamento di oggi» ----------
     Una grande finestra a cinque linguette (Come ci alleniamo · Chi si allena · Cosa voglio allenare · Come mi voglio allenare ·
     Il mio allenamento) per iniziare una sessione, oppure per rivederla (opts.edit = id della sessione). Tutti i testi stanno in
     session-text.js, al singolare («tu») e al plurale («voi») appena si sceglie «Una coppia».
     opts = { edit?: id, tab?: 0..4 (linguetta da aprire) }. Nessuna delle quattro modalità è già scelta: la scelta è dello studente.
     Il colore scelto tinge subito la scheda; se si annulla, torna quello di prima. */
  const SENSO_KEY = 'labirinti.ui.senso';        // localStorage: su questo dispositivo la prima linguetta è già stata mostrata
  function mk(tag, attrs) {
    const e = document.createElement(tag);
    const a = attrs || {};
    Object.keys(a).forEach(function (k) {
      const v = a[k];
      if (v == null || v === false) return;
      if (k === 'class') e.className = v;
      else if (k === 'checked' || k === 'value') e[k] = v;
      else if (k.indexOf('on') === 0) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    });
    Array.prototype.slice.call(arguments, 2).forEach(function add(c) {
      if (c == null || c === false) return;
      if (Array.isArray(c)) c.forEach(function (x) { add(x); });
      else e.append(c.nodeType ? c : document.createTextNode(c));
    });
    return e;
  }

  function startDialog(opts) {
    opts = opts || {};
    const edit = opts.edit;
    const cur = edit ? S().summary(edit) : null;
    if (edit && !cur) return;
    const X = LogicaLab.sessionText;
    const g0 = cur ? cur.goal : null;
    const st = {
      who: puliti(cur ? cur.who : S().getWho()),
      intentId: cur && cur.intent ? cur.intent.id : 'strada',
      intentFree: cur && cur.intent && cur.intent.id === 'mia' ? cur.intent.free : '',
      goal: !g0 ? null : g0.type === 'schemi' ? 'sfide' : g0.type === 'minuti' ? 'tempo' : 'libera',
      nSfide: g0 && g0.type === 'schemi' ? g0.n : null,
      nMinuti: g0 && g0.type === 'minuti' ? g0.n : null,
      title: cur && !cur.titleAuto ? cur.title : '',
      color: cur ? cur.color : 'blu',
      tab: 1, visited: new Set(), status: ''
    };
    const proposto = cur ? cur.title : S().peekTitle();       // il titolo che resta se non se ne scrive uno
    let visto = false;
    try { visto = localStorage.getItem(SENSO_KEY) === '1'; } catch (e) { /* ignora */ }
    st.tab = typeof opts.tab === 'number' ? opts.tab : (edit ? 4 : (visto ? 1 : 0));
    if (st.tab === 0) { try { localStorage.setItem(SENSO_KEY, '1'); } catch (e) { /* ignora */ } }
    st.visited.add(st.tab);
    if (edit) [0, 1, 2, 3, 4].forEach(i => st.visited.add(i));

    const V = () => X.t(st.who.pair);
    const clamp = (n, max) => Math.max(1, Math.min(max, Math.round(Number(n)) || 1));
    const goalOk = () => st.goal === 'libera' || (st.goal === 'sfide' && st.nSfide >= 1) || (st.goal === 'tempo' && st.nMinuti >= 1);
    const done = i => st.visited.has(i) && i !== st.tab && (i !== 3 || goalOk());
    function goalText() {                                     // [testo, ancora da scegliere?]
      const r = V().riepilogo;
      if (st.goal === 'libera') return [r.libera, false];
      if (st.goal === 'sfide' && st.nSfide >= 1) return [r.sfide(st.nSfide), false];
      if (st.goal === 'tempo' && st.nMinuti >= 1) return [r.tempo(st.nMinuti), false];
      return [r.daScegliere, true];
    }
    function intentValue() {
      if (st.intentId === 'mia' && !st.intentFree.trim()) return { id: 'strada' };
      return { id: st.intentId, free: st.intentFree };
    }
    function chiText() {
      const n = st.who.names.map(x => x.trim());
      if (st.who.pair) return n[0] && n[1] ? [n[0] + ' e ' + n[1], false] : (n[0] || n[1] ? [n[0] || n[1], false] : [V().riepilogo.chiVuoto, true]);
      return n[0] ? [n[0], false] : [V().riepilogo.chiVuoto, true];
    }

    const root = mk('div', { class: 'sc-card' });
    let dlg = null;
    const sr = t => mk('span', { class: 'visually-hidden' }, t);
    const rad = (name, value, checked, k, onchange) => mk('input', { type: 'radio', name: name, value: value, checked: checked, 'data-k': k, onchange: onchange });

    const who = whoBlock({
      idp: 'sc', value: st.who, legend: 'Chi si allena', help: X.t(false).chi.help,
      onChange: function (w) {
        const era = st.who.pair;
        st.who = puliti(w);
        if (st.who.pair !== era) {                            // cambia la voce («tu» / «voi»): si ridisegna tutto
          renderAll();
          const r = who.el.querySelector('input[type="radio"]:checked');
          if (r) r.focus();
        }
      }
    });

    function pane(i, title, leads, body) {
      return mk('section', { class: 'sc-pane', id: 'sc-pane-' + i, role: 'tabpanel', 'aria-labelledby': 'sc-tab-' + i, hidden: i !== st.tab },
        mk('div', { class: 'sc-pane__intro' },
          mk('p', { class: 'sc-pane__count' }, (i + 1) + ' di 5 \u00b7 ' + V().tabs[i]),
          mk('h2', { id: 'sc-h-' + i, tabindex: '-1' }, title),
          leads.map(t => mk('p', { class: 'sc-pane__lead' }, t))),
        mk('div', { class: 'sc-pane__body' }, body));
    }

    /* 1 – Come ci alleniamo */
    function pane1() {
      const T = V().senso;
      return pane(0, T.title, [T.lead], mk('div', { class: 'sc-ideas' }, T.idee.map(x => mk('div', { class: 'sc-idea' }, mk('h3', {}, x.t), mk('p', {}, x.d)))));
    }

    /* 2 – Chi si allena (il blocco «Chi si allena» è lo stesso delle impostazioni e del resoconto) */
    function pane2() {
      const T = V().chi;
      return pane(1, T.title, T.leads, who.el);
    }

    /* 3 – Cosa voglio allenare */
    function pane3() {
      const T = V().cosa;
      const scelte = X.INTENTI.map(function (f) {
        return mk('label', { class: 'sc-opt' + (f.id === 'strada' ? ' sc-opt--full' : '') },
          rad('sc-intent', f.id, st.intentId === f.id, 'int-' + f.id, () => { st.intentId = f.id; }),
          mk('span', { class: 'sc-opt__title' }, st.who.pair ? f.coppia : f.uno));
      });
      const mia = mk('label', { class: 'sc-opt sc-opt--full' },
        rad('sc-intent', 'mia', st.intentId === 'mia', 'int-mia', () => { st.intentId = 'mia'; }),
        mk('span', { class: 'sc-opt__title' }, T.miaTitolo),
        mk('span', { class: 'sc-opt__ctl sc-opt__ctl--wide' },
          mk('span', { class: 'sc-opt__prefix' }, T.miaPrefisso),
          mk('input', {
            class: 'text-input', type: 'text', maxlength: 80, value: st.intentFree, autocomplete: 'off',
            'aria-label': T.miaAria, placeholder: T.miaEsempio,
            onfocus: e => { e.target.closest('label').querySelector('input[type="radio"]').checked = true; st.intentId = 'mia'; },
            oninput: e => { st.intentFree = e.target.value; }
          })));
      return pane(2, T.title, T.leads, mk('fieldset', { class: 'sc-opts sc-opts--2' }, mk('legend', { class: 'visually-hidden' }, T.title), scelte, mia));
    }

    /* 4 – Come mi voglio allenare: quattro modi alla pari, nessuno già scelto */
    function chips(goal, key, valori, T, unita) {
      const testa = () => root.querySelector('input[name="sc-goal"][value="' + goal + '"]');
      const campo = mk('input', {
        class: 'text-input', type: 'number', min: 1, max: goal === 'sfide' ? 99 : 180, inputmode: 'numeric', id: 'sc-altro-' + goal,
        value: st[key] == null || valori.indexOf(st[key]) >= 0 ? '' : st[key],
        onfocus: () => { st.goal = goal; testa().checked = true; syncFoot(); },
        oninput: function (e) {
          const v = parseInt(e.target.value, 10);
          st[key] = v >= 1 ? v : null; st.goal = goal; testa().checked = true;
          root.querySelectorAll('input[name="sc-chip-' + goal + '"]').forEach(r => { r.checked = false; });
          syncFoot();
        }
      });
      return mk('div', { class: 'sc-chips', role: 'group', 'aria-label': T.gruppo },
        valori.map(v => mk('label', { class: 'sc-chip' },
          mk('input', {
            type: 'radio', name: 'sc-chip-' + goal, value: v, checked: st[key] === v, 'aria-label': T.aria(v),
            onchange: () => { st[key] = v; st.goal = goal; campo.value = ''; testa().checked = true; syncFoot(); }
          }),
          mk('span', {}, unita ? v + ' ' + unita : String(v)))),
        mk('span', { class: 'sc-chips__other' }, mk('label', { for: 'sc-altro-' + goal }, V().come.altro), campo));
    }
    function mode(goal, T, ctl) {
      return mk('div', { class: 'sc-mode' },
        mk('label', { class: 'sc-mode__head' },
          rad('sc-goal', goal, st.goal === goal, 'goal-' + goal, function () {
            st.goal = goal;
            if (goal === 'sfide' && st.nSfide == null) st.nSfide = X.PRESET_SFIDE[1];     // la scelta rapida parte da 20
            if (goal === 'tempo' && st.nMinuti == null) st.nMinuti = X.PRESET_MINUTI[1];
            if (goalOk()) st.status = '';
            renderAll('goal-' + goal);
          }),
          mk('span', { class: 'sc-opt__title' }, T.t),
          mk('span', { class: 'sc-opt__desc' }, T.d)),
        ctl);
    }
    function pane4() {
      const T = V().come;
      const punti = mk('div', { class: 'sc-mode sc-mode--off' },
        mk('div', { class: 'sc-mode__head' },
          mk('input', { type: 'radio', disabled: true, 'aria-label': T.punti.t + ' (' + T.punti.tag + ')' }),
          mk('span', { class: 'sc-opt__title' }, T.punti.t, mk('span', { class: 'sc-tag' }, T.punti.tag)),
          mk('span', { class: 'sc-opt__desc' }, T.punti.d)));
      return pane(3, T.title, T.leads, mk('fieldset', { class: 'sc-modes' },
        mk('legend', { class: 'visually-hidden' }, T.title),
        mode('libera', T.libera, null),
        mode('sfide', T.sfide, chips('sfide', 'nSfide', X.PRESET_SFIDE, T.sfide, '')),
        mode('tempo', T.tempo, chips('tempo', 'nMinuti', X.PRESET_MINUTI, T.tempo, T.tempo.unita)),
        punti));
    }

    /* 5 – Il mio allenamento di oggi (+ titolo e colore) */
    function pane5() {
      const R = V().riepilogo;
      const [chi, chiVuoto] = chiText();
      const [come, comeVuoto] = goalText();
      const intento = X.intentText({ id: st.intentId, free: st.intentFree }, st.who.pair, { minuscola: true }) || X.intentText({ id: 'strada' }, st.who.pair, { minuscola: true });
      const righe = [[R.chi, chi, chiVuoto, 1], [R.voglio, intento, false, 2], [R.alleno, come, comeVuoto, 3]];
      const dl = mk('dl', {}, righe.map(r => [
        mk('dt', {}, r[0]), mk('dd', { class: r[2] ? 'is-empty' : '' }, r[1]),
        mk('button', { type: 'button', class: 'btn btn--link', 'aria-label': R.cambia + ': ' + r[0], onclick: () => goTo(r[3], true) }, R.cambia)
      ]));
      const colori = mk('fieldset', { class: 'sc-swatches' }, mk('legend', {}, R.colore),
        COLORI_SESSIONE().map(c => mk('label', { class: 'sc-swatch' },
          rad('sc-color', c.id, st.color === c.id, 'col-' + c.id, function () { st.color = c.id; document.documentElement.setAttribute('data-sessione', c.id); }),
          mk('span', { class: 'sess-sw sc-sw', 'data-sessione': c.id, 'aria-hidden': 'true' }), c.nome)));
      const inCorso = !edit && S().summary();
      return pane(4, R.title, [R.lead], [
        mk('div', { class: 'sc-promise' }, mk('p', { class: 'sc-promise__big' }, R.big), dl, mk('p', { class: 'sc-promise__close' }, R.chiusura)),
        inCorso ? mk('p', { class: 'sc-pane__small sc-pane__pausa', role: 'note' }, R.pausaAvviso(X.titleLabel(inCorso))) : null,
        mk('h3', {}, R.tua),
        mk('p', { class: 'sc-pane__small' }, R.tuaHelp),
        mk('div', { class: 'sc-fieldrow' },
          mk('label', { for: 'sc-titolo' }, R.titolo),
          mk('input', {
            class: 'text-input', id: 'sc-titolo', type: 'text', maxlength: 50, value: st.title, autocomplete: 'off',
            placeholder: proposto, 'aria-describedby': 'sc-titolo-aiuto', oninput: e => { st.title = e.target.value; }
          }),
          mk('p', { class: 'sc-pane__small', id: 'sc-titolo-aiuto' }, R.titoloAiuto)),
        colori
      ]);
    }
    function COLORI_SESSIONE() { return S().colori; }

    function syncFoot() {
      const ok = goalOk();
      if (ok) st.status = '';
      const s = root.querySelector('#sc-stato'); if (s) s.textContent = st.status || (ok ? '' : V().piede.hint);
      const b = root.querySelector('#sc-ok'); if (b) { if (ok) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true'); }
    }

    function finish() {
      if (!goalOk()) { goTo(3, true); st.status = V().piede.manca; syncFoot(); return; }
      const goal = st.goal === 'sfide' ? { type: 'schemi', n: clamp(st.nSfide, 99) }
        : st.goal === 'tempo' ? { type: 'minuti', n: clamp(st.nMinuti, 180) } : { type: 'libera' };
      const f = { who: puliti(who.get()), title: st.title.trim(), color: st.color, intent: intentValue() };
      if (edit) {
        if (!(cur.goal.type === goal.type && cur.goal.n === goal.n)) f.goal = goal;   // cambiare l'obiettivo lo rimette «da raggiungere»: solo se è cambiato davvero
        S().setDetails(edit, f);
      } else { f.goal = goal; S().start(f); suono('inizio'); }
      dlg.close();
    }

    function renderAll(focusKey) {
      const T = V();
      const tabs = mk('div', { class: 'sc-tabs', role: 'tablist', 'aria-label': T.tabsLabel, onkeydown: tabKeys },
        T.tabs.map((label, i) => mk('button', {
          type: 'button', class: 'sc-tab', role: 'tab', id: 'sc-tab-' + i, 'aria-controls': 'sc-pane-' + i,
          'aria-selected': i === st.tab ? 'true' : 'false', tabindex: i === st.tab ? '0' : '-1', 'data-done': done(i) ? 'true' : 'false',
          onclick: () => goTo(i, false)
        },
          mk('span', { class: 'sc-tab__n', 'aria-hidden': 'true' }, done(i) ? '\u2713' : String(i + 1)),
          mk('span', { class: 'sc-tab__label' }, label),
          done(i) ? sr(T.visited) : null)));
      const foot = mk('div', { class: 'sc-foot' },
        btn(T.piede.annulla, 'btn btn--link', () => dlg.close()),
        mk('p', { class: 'sc-foot__status', role: 'status', id: 'sc-stato' }, st.status || (goalOk() ? '' : T.piede.hint)),
        mk('div', { class: 'sc-foot__grp' },
          st.tab > 0 ? btn(T.piede.indietro, 'btn', () => goTo(st.tab - 1, true)) : null,
          st.tab < 4 ? btn(T.piede.avanti, 'btn btn--outline', () => goTo(st.tab + 1, true)) : null,
          mk('button', { type: 'button', id: 'sc-ok', class: 'btn btn--primary btn--big', 'aria-disabled': goalOk() ? null : 'true', onclick: finish },
            edit ? T.piede.salva : T.piede.comincia)));
      root.replaceChildren(
        mk('p', { class: 'sc-sub' }, T.cardSub), tabs,
        mk('div', { class: 'sc-panes' }, pane1(), pane2(), pane3(), pane4(), pane5()), foot);
      const h = dlg && dlg.querySelector('.ll-dialog__head h2');
      if (h) h.textContent = T.cardTitle;
      if (dlg) dlg.setAttribute('aria-label', T.cardTitle);
      if (focusKey) { const el0 = root.querySelector('[data-k="' + focusKey + '"]'); if (el0) el0.focus(); }
    }

    function goTo(i, focusHeading) {
      st.tab = i; st.visited.add(i); st.status = '';
      renderAll();
      const t = root.querySelector(focusHeading ? '#sc-h-' + i : '#sc-tab-' + i);
      if (t) t.focus();
    }
    function tabKeys(e) {
      let n = null;
      if (e.key === 'ArrowRight') n = Math.min(4, st.tab + 1);
      else if (e.key === 'ArrowLeft') n = Math.max(0, st.tab - 1);
      else if (e.key === 'Home') n = 0;
      else if (e.key === 'End') n = 4;
      if (n === null) return;
      e.preventDefault();
      if (n !== st.tab) goTo(n, false);
    }

    document.documentElement.setAttribute('data-sessione', st.color);    // il colore tinge subito la scheda
    dlg = LogicaLab.ui.dialog(V().cardTitle, root, { full: true, noBackdropClose: true, onClose: applyColor });
    renderAll();
    const h0 = root.querySelector('#sc-h-' + st.tab);
    if (h0) h0.focus();
  }

  /* ---------- Avvisi della sessione ----------
     Un riquadro che sta nella scheda della sessione, a sinistra (tiles.js lo sposta lì quando monta la scheda; se la pagina
     non ha la scheda resta in cima al gioco). Due soli casi: una sessione in pausa da riprendere, e l'obiettivo raggiunto.
     Senza sessione non c'è avviso: l'invito a iniziarne una è nella scheda stessa. */
  function initBanner() {
    const layout = document.querySelector('.play-layout');
    if (!layout) return;
    const box = el('section', 'card session-banner');
    box.setAttribute('aria-label', 'Sessione di allenamento');
    box.hidden = true;
    const txt = el('p', 'session-banner__text');
    const row = el('div', 'row');
    box.append(txt, row);
    layout.insertBefore(box, layout.firstChild);

    function segnala() {                                   // la scheda (schermi medi) sa se sopra c'è un avviso e fa posto
      const host = box.parentNode;
      if (host && host.classList && host.classList.contains('tiles')) host.classList.toggle('tiles--avviso', !box.hidden);
    }
    function show(text, buttons) {
      txt.textContent = text;
      row.textContent = '';
      buttons.forEach(b => row.appendChild(b));
      box.hidden = false;
      segnala();
    }
    function nascondi() { box.hidden = true; segnala(); }

    function update() {
      const s = S().summary();
      if (s) {
        const g = S().goalStatus(s);
        if (g.reached && !s.goalSeen) {
          show('Obiettivo raggiunto: ' + g.text + '. Bel lavoro! Puoi concludere la sessione oppure continuare ad allenarti.', [
            btn('Concludi la sessione', 'btn', () => { S().markGoalSeen(s.id); concludeDialog(s.id); }),
            btn('Continua', 'btn', () => S().markGoalSeen(s.id))
          ]);
          return;
        }
        nascondi();
        return;
      }
      const inPausa = S().list().filter(x => x.status === 'in pausa')[0];
      if (inPausa) {
        show('Hai una sessione in pausa: ' + etichetta(inPausa) + ' (' + plural(inPausa.total, 'prova', 'prove') + '). Vuoi riprenderla?', [
          btn('Riprendila', 'btn btn--primary', () => { S().switchTo(inPausa.id); suono('ripresa'); })
        ]);
      } else {
        nascondi();                                          // nessuna sessione: l'invito è già nella scheda («Inizia una sessione»)
      }
    }
    document.addEventListener('logicalab:session', update);
    setInterval(update, 30000);          // per l'obiettivo a minuti e per la pausa
    update();
  }

  /* ---------- Mettere in pausa ----------
     Un gesto semplice, senza domande: la sessione esce dalla tessera e si riprende dall'avviso nella scheda o da «Tutte le sessioni». */
  function pauseSession(id) {
    if (!S().pause(id)) return false;
    suono('pausa');
    const aggiorna = function () {
      const b = document.querySelector('.session-banner .btn--primary') || document.querySelector('.tiles__start');
      if (b) b.focus();
    };
    setTimeout(aggiorna, 0);
    return true;
  }

  /* ---------- Concludere la sessione ----------
     Una domanda breve, staccata dal resoconto: il resoconto non è obbligatorio e si può avere anche dopo (finché la sessione non si cancella).
     Dopo la conclusione si può, se si vuole, aprire il resoconto. */
  function concludeDialog(id) {
    const s = S().summary(id);
    if (!s || s.status === 'conclusa') return;
    const tx = T(s.who && s.who.pair).concludi;
    const wrap = el('div', 'stack');
    let dlg, fatto = false;
    const row = el('div', 'row');
    row.append(
      btn(tx.si, 'btn btn--primary', () => {
        S().conclude(id);
        suono('conclusione');
        fatto = true;
        const fin = S().summary(id);
        const ora = S().clockText(fin ? fin.expiresAt : Date.now() + 4 * 60 * 60 * 1000);
        dlg.querySelector('h2').textContent = tx.fattoTitolo;
        dlg.setAttribute('aria-label', tx.fattoTitolo);
        wrap.textContent = '';
        const r2 = el('div', 'row');
        const vedi = btn(tx.vedi, 'btn', () => { dlg.close(); LogicaLab.certificate.open({ id: id }); });
        r2.append(vedi, btn(tx.chiudi, 'btn btn--primary', () => dlg.close()));
        wrap.append(el('p', '', inAttivita() ? tx.fattoLezione : tx.fatto(ora)), r2);
        vedi.focus();
      }),
      btn(tx.no, 'btn', () => dlg.close())
    );
    wrap.append(el('p', '', inAttivita() ? tx.domandaLezione : tx.domanda(S().clockText(Date.now() + 4 * 60 * 60 * 1000))), row);
    dlg = LogicaLab.ui.dialog(tx.titolo, wrap, {
      onClose: () => { if (fatto) { const b = document.querySelector('.tiles__start'); if (b) b.focus(); } }
    });
  }

  /* ---------- Tutte le sessioni di questo dispositivo ----------
     Una sola finestra per la Home e per le app, aperta dal pulsante in testata.
     In ogni riquadro prima i nomi (uno studente o la coppia), poi titolo, prove, stato e obiettivo; «Passa a questa» / «Riprendi»,
     «Resoconto» (anche per le sessioni concluse), «Cancella ora» e i Traguardi; in cima «Nuova sessione».
     opts.home: siamo nella Home, quindi «Riprendi» / «Continua» aprono anche l'ultima app usata. */
  function appPath(id) {
    const a = (LogicaLab.apps || []).filter(x => x.id === id && x.status !== 'soon')[0];
    return a ? a.path : '';
  }
  function openAll(opts) {
    const home = !!(opts && opts.home);
    const corrente = S().summary();
    const tx = T(corrente && corrente.pair).tutte;
    const wrap = el('div', 'tutte');
    const top = el('div', 'tutte__testa');
    const list = el('ul', 'tutte__elenco');
    let dlg;
    top.appendChild(btn(tx.nuova, 'btn btn--primary', () => { dlg.close(); startDialog(); }));
    const scambio = el('p', 'ses-note');
    top.appendChild(scambio);
    wrap.append(top, list, el('p', 'ses-note tutte__nota', inAttivita() ? tx.notaLezione : tx.nota));

    let sig = null;
    function fill() {
      const tutte = S().list();
      const nuova = tutte.map(x => [x.id, x.status, x.total, x.title, x.name, x.certDownloaded, x.inQuestaScheda, x.status === 'attiva' ? '' : x.lastActive, S().goalStatus(x).text, S().traguardi(x.id).length].join('|')).join(';');
      if (nuova === sig) return;          // non si ridisegna (e non si perde il fuoco) se non è cambiato niente
      sig = nuova;
      const incorso = S().summary();
      scambio.textContent = incorso && tutte.some(x => !x.inQuestaScheda && x.status !== 'conclusa') ? tx.scambio(LogicaLab.sessionText.titleLabel(incorso) || etichetta(incorso)) : '';
      scambio.hidden = !scambio.textContent;
      list.textContent = '';
      if (!tutte.length) list.appendChild(el('li', 'tutte__vuota', tx.nessuna));
      tutte.forEach(function (x) {
        const qui = x.inQuestaScheda && x.status === 'attiva';
        const li = el('li', 'tutte__voce' + (qui ? ' tutte__voce--qui' : ''));
        const testa = el('div', 'tutte__riga');
        const stato = x.status === 'conclusa' ? 'Conclusa' : (x.status === 'in pausa' ? 'In pausa' : (x.inQuestaScheda ? 'In corso' : 'Aperta in un\'altra scheda'));
        testa.append(el('h3', 'tutte__chi', (x.name || '').trim() || 'Senza nome'), el('span', 'tag', stato));
        li.appendChild(testa);
        const titolo = LogicaLab.sessionText.titleLabel(x);
        if (titolo) li.appendChild(el('p', 'tutte__titolo', titolo));
        const g = S().goalStatus(x);
        let conti = plural(x.total, 'prova', 'prove');
        if (g.text) conti += ' · obiettivo: ' + g.text + (g.reached ? ' (raggiunto)' : '');
        li.appendChild(el('p', 'ses-note', conti));
        let quando = '';
        if (!inAttivita()) {
          if (x.status === 'conclusa') quando = 'Resoconto disponibile fino alle ' + S().clockText(x.expiresAt);
          else if (x.status === 'in pausa') quando = (x.pausedAt ? tx.pausaDalle(S().clockText(x.pausedAt)) + ' · ' : '') + 'si cancella alle ' + S().clockText(x.expiresAt);
        } else if (x.status === 'in pausa' && x.pausedAt) quando = tx.pausaDalle(S().clockText(x.pausedAt));
        if (quando) li.appendChild(el('p', 'ses-note', quando.charAt(0).toUpperCase() + quando.slice(1)));
        const tr = S().traguardi(x.id);
        if (tr.length) li.appendChild(bottoniTraguardi(x.id, tr, 'btn btn--ghost'));
        const r = el('div', 'tutte__azioni');
        if (x.status !== 'conclusa' && (home || !x.inQuestaScheda)) {
          const testo = x.status === 'in pausa' ? 'Riprendi' : (x.inQuestaScheda ? 'Continua' : 'Passa a questa');
          r.appendChild(btn(testo, 'btn btn--outline', () => {
            const dove = home ? appPath(x.lastApp) : '';
            dlg.close();
            S().switchTo(x.id);
            if (dove) window.location.href = dove;
            else suono('ripresa');
          }));
        }
        r.appendChild(btn('Resoconto', 'btn', () => LogicaLab.certificate.open({ id: x.id })));
        if (!inAttivita()) r.appendChild(btn('Cancella ora', 'btn btn--ghost tutte__cancella', () => {
          if (window.confirm('Cancellare questa sessione? Il resoconto non si potrà più avere.')) S().remove(x.id);
        }));
        li.appendChild(r);
        list.appendChild(li);
      });
    }
    document.addEventListener('logicalab:session', fill);
    const ogni = setInterval(fill, 30000);
    fill();
    dlg = LogicaLab.ui.dialog(tx.titolo, wrap, { wide: true, onClose: () => { clearInterval(ogni); document.removeEventListener('logicalab:session', fill); } });
  }

  /* ---------- Dettagli della sessione (nella riga che si apre, sotto la tessera) ----------
     Quello che si è fatto finora: le sfide per app e i Traguardi. Le azioni sulla sessione (modifica, concludi) stanno nella
     tessera colorata; resoconto e altre sessioni nei due pulsanti in fondo alla fascia (tiles.js). */
  function mountPanel(root) {
    root.classList.add('stack');
    const meta = el('p', 'ses-meta');
    const tragBox = el('div', 'stack');
    const empty = el('p', 'ses-note', 'Quando concludi una prova, qui vedrai il riepilogo della tua sessione.');
    const list = el('ul', 'ses-list');
    root.append(meta, empty, list, tragBox);

    function render() {
      const s = S().summary();
      root.hidden = !s;
      if (!s) return;
      const timer = !!(LogicaLab.settings && LogicaLab.settings.getGlobal('showTimer'));
      meta.hidden = !timer;
      if (timer) meta.textContent = 'Tempo di esercizio: ' + S().approxText(s.activeMs);
      empty.hidden = s.total > 0;
      const tr = S().traguardi(s.id);
      tragBox.textContent = '';
      tragBox.hidden = tr.length === 0;
      if (tr.length) {
        tragBox.appendChild(el('h3', 'ses-title', 'I tuoi Traguardi'));
        tragBox.appendChild(bottoniTraguardi(s.id, tr));
      }
      list.textContent = '';
      s.apps.forEach(function (a) {
        const li = el('li', '', a.title + ': ' + plural(a.tried, 'prova esaminata', 'prove esaminate') + ', ' + plural(a.solved, 'risolta', 'risolte'));
        const lv = el('div', 'ses-note', Object.keys(a.levels).map(k => k + ' ' + a.levels[k]).join(' · '));
        li.appendChild(lv);
        list.appendChild(li);
      });
    }

    document.addEventListener('logicalab:session', render);
    document.addEventListener('logicalab:settings', e => { if (e.detail.id === 'showTimer') render(); });
    setInterval(render, 30000);          // aggiorna il tempo di esercizio ogni tanto
    render();
  }

  /* ---------- Il pulsante «Tutte le sessioni» in testata ----------
     Lo mette header.js in tutte le pagine che hanno le sessioni; tra parentesi quante ce ne sono sul dispositivo.
     Su telefono resta «Sessioni (n)». */
  function headerButton(opts) {
    const b = btn('', 'btn ll-settings-btn', () => openAll(opts));
    b.setAttribute('aria-haspopup', 'dialog');
    const inizio = el('span', 'll-btn-testo', 'Tutte le ');
    const resto = el('span', 'll-btn-sessioni');
    b.append(inizio, resto);
    function render() {
      const n = S().list().length;
      const testo = T(false).tessera.tutte(n);
      resto.textContent = testo.replace('Tutte le ', '');
      b.setAttribute('aria-label', testo);
    }
    document.addEventListener('logicalab:session', render);
    setInterval(render, 30000);
    render();
    return b;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initBanner);
  else initBanner();

  return { mountPanel, headerButton, renderLine, startDialog, whoBlock, concludeDialog, pauseSession, openAll };
})();
