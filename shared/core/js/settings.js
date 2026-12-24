/* FILE COPIATO DA LOGICA LAB (shared/js/settings.js) con tools/aggiorna-da-logica-lab.js: non modificarlo qui. */
/* LogicaLab – impostazioni.
   - Pannello GLOBALE: vale per tutte le app (colori, carattere, testo, animazioni, tempo).
   - Questo file va caricato nel <head> (prima del disegno della pagina): così il tema scelto
     è già applicato al primo disegno e non c'è il lampo bianco.
   - Pannello LOCALE: ogni app registra le proprie impostazioni con registerLocal().
   Tutto è salvato in localStorage, solo su questo dispositivo. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.settings = (function () {
  const KEY = 'labirinti.settings.v1';

  /* Impostazioni globali: id, etichetta, tipo e valore iniziale.
     section = titoletto sopra il gruppo di campi;  when() = il campo compare solo se serve.
     I temi, le tavolozze e i caratteri veri sono in shared/css/themes.css. */
  const supportaColorMix = function () {
    return !!(window.CSS && CSS.supports && CSS.supports('color', 'color-mix(in srgb, red 50%, blue)'));
  };
  const GLOBAL_FIELDS = [
    { id: 'contrasto', section: 'Aspetto', label: 'Alto contrasto (nero e giallo)', type: 'checkbox', default: false,
      help: 'Aiuta chi vede poco. Finché è acceso prevale sul tema scelto in «Personalizza».' },
    { id: 'stati', label: 'Colori di «giusto» e «da controllare»', type: 'select', default: 'standard', when: supportaColorMix,
      options: [['standard', 'Standard (verde e rosa)'], ['daltonici', 'Per il daltonismo (blu e viola)']],
      help: 'Accanto al colore c\u2019è sempre anche un segno (✓, 🚩) o una parola: il colore da solo non basta mai.' },
    { id: 'cornice', label: 'Cornice colorata durante la sessione', type: 'checkbox', default: true,
      help: 'Una sottile cornice attorno alla pagina ricorda che sei dentro una sessione. Il colore si sceglie nella sessione.' },
    { id: 'font', section: 'Lettura', label: 'Carattere', type: 'select', default: 'sistema',
      options: [['sistema', 'Standard'], ['atkinson', 'Molto leggibile (Atkinson Hyperlegible)'], ['dislessia', 'Per la dislessia (OpenDyslexic)']],
      help: 'Prova quello che ti fa leggere meglio: non c\u2019è una scelta giusta per tutti.' },
    { id: 'fontScale', label: 'Dimensione del testo', type: 'select', default: '1',
      options: [['1', 'Normale'], ['1.15', 'Grande'], ['1.3', 'Molto grande'], ['1.5', 'Enorme']] },
    { id: 'spazi', label: 'Spazio tra righe e lettere', type: 'select', default: 'normale',
      options: [['normale', 'Normale'], ['ampia', 'Più ampio']] },
    { id: 'reduceMotion', section: 'Movimento e tempo', label: 'Riduci le animazioni', type: 'checkbox', default: false,
      help: 'Ferma i movimenti e i lampeggi. Si attiva da solo se il dispositivo lo chiede.' },
    { id: 'showTimer', label: 'Mostra il tempo', type: 'checkbox', default: false,
      help: 'Il tempo è solo per te: si confronta con il tuo record, mai con quello degli altri.' },
    { id: 'suoniSessione', section: 'Suoni', label: 'Suoni leggeri della sessione', type: 'checkbox', default: false,
      help: 'Un breve suono dolce quando inizi, metti in pausa, riprendi o concludi una sessione. Mai per gli errori. Quando lo accendi ne senti uno.' }
    // Il nome non è più qui: appartiene alla sessione (vedi session.js).
  ];

  const localDefs = {};   // appId -> elenco dei campi locali

  function readAll() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function writeAll(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignora */ }
  }

  function defaultOf(fields, id) {
    const f = fields.find(x => x.id === id);
    return f ? f.default : undefined;
  }

  function getGlobal(id) {
    const v = (readAll().global || {})[id];
    // finché non si sceglie, l'alto contrasto segue la vecchia scelta «colori della pagina» o la richiesta del dispositivo
    if (id === 'contrasto' && v === undefined) return (readAll().global || {}).tema === 'contrasto' || mq('(prefers-contrast: more)');
    const f = GLOBAL_FIELDS.find(x => x.id === id);
    // un valore salvato che non esiste più tra le opzioni (vecchia versione) torna al predefinito
    if (v === undefined || (f && f.type === 'select' && !f.options.some(o => o[0] === String(v)))) return defaultOf(GLOBAL_FIELDS, id);
    return v;
  }
  function getLocal(appId, id) {
    const v = ((readAll().local || {})[appId] || {})[id];
    return v === undefined ? defaultOf(localDefs[appId] || [], id) : v;
  }

  function set(scope, appId, id, value) {
    const all = readAll();
    if (scope === 'global') {
      all.global = all.global || {};
      all.global[id] = value;
    } else {
      all.local = all.local || {};
      all.local[appId] = all.local[appId] || {};
      all.local[appId][id] = value;
    }
    writeAll(all);
    applyGlobal();
    document.dispatchEvent(new CustomEvent('logicalab:settings', { detail: { scope, appId, id, value } }));
  }

  function mq(q) { return !!(window.matchMedia && window.matchMedia(q).matches); }

  /* ---------- Il tema di «Personalizza» ----------
     Sta in una chiave a parte, { id, at, activity }. I computer sono condivisi: fuori dalla lezione torna Chiaro
     dopo 4 ore senza usare le app; durante una lezione appartiene all'attività (un'altra attività parte da Chiaro). */
  const TEMA_KEY = 'labirinti.tema.v1';
  const ATTIVITA_KEY = 'labirinti.activity.v1';      // lo scrive activity.js, che qui nel <head> non c'è ancora
  const TEMI = [['chiaro', 'Chiaro'], ['scuro', 'Scuro'], ['caldo', 'Caldo']];
  const TEMA_MS = 4 * 60 * 60 * 1000;

  function attivita() {
    try { return (JSON.parse(localStorage.getItem(ATTIVITA_KEY)) || {}).current || null; } catch (e) { return null; }
  }
  function temaSalvato() {
    let t = null;
    try { t = JSON.parse(localStorage.getItem(TEMA_KEY)); } catch (e) { /* ignora */ }
    if (!t || !TEMI.some(x => x[0] === t.id)) return null;
    const a = attivita();
    return (t.activity || null) === a && (a || Date.now() - t.at <= TEMA_MS) ? t : null;
  }
  function getTema() { const t = temaSalvato(); return t ? t.id : 'chiaro'; }
  function scriviTema(id) {
    try { localStorage.setItem(TEMA_KEY, JSON.stringify({ id: id, at: Date.now(), activity: attivita() })); } catch (e) { /* ignora */ }
  }
  function setTema(id) {
    if (!TEMI.some(x => x[0] === id)) return;
    scriviTema(id);
    applyGlobal();
  }
  /* Finché si usa l'app il tema resta; se è scaduto si toglie e la pagina torna Chiaro. */
  let ultimoUso = 0;
  function uso() {
    if (Date.now() - ultimoUso < 60000) return;
    ultimoUso = Date.now();
    const t = temaSalvato();
    if (t) scriviTema(t.id);
    else {
      try { localStorage.removeItem(TEMA_KEY); } catch (e) { /* ignora */ }
      applyGlobal();
    }
  }

  /* Applica le impostazioni globali alla pagina: variabili e attributi su <html>
     (themes.css fa il resto). Viene chiamata subito, prima che la pagina sia disegnata. */
  function applyGlobal() {
    const root = document.documentElement;
    root.style.setProperty('--font-scale', getGlobal('fontScale'));
    root.dataset.reduceMotion = getGlobal('reduceMotion') ? 'true' : 'false';
    root.dataset.tema = getGlobal('contrasto') ? 'contrasto' : getTema();
    root.dataset.cornice = getGlobal('cornice') ? 'on' : 'off';
    root.dataset.stati = supportaColorMix() ? getGlobal('stati') : 'standard';
    root.dataset.font = getGlobal('font');
    root.dataset.spazi = getGlobal('spazi');
  }

  // se il dispositivo chiede più contrasto, o un'altra scheda cambia tema, la pagina si aggiorna
  const contrastoMq = window.matchMedia && window.matchMedia('(prefers-contrast: more)');
  if (contrastoMq && contrastoMq.addEventListener) contrastoMq.addEventListener('change', applyGlobal);
  if (window.addEventListener) window.addEventListener('storage', e => { if (e.key === TEMA_KEY || e.key === ATTIVITA_KEY) applyGlobal(); });
  if (document.addEventListener) ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, uso, { passive: true }));

  /* Ripristina solo le impostazioni globali (non tocca nome, progressi, impostazioni delle app). */
  function resetGlobal() {
    const all = readAll();
    delete all.global;
    writeAll(all);
    applyGlobal();
    document.dispatchEvent(new CustomEvent('logicalab:settings', { detail: { scope: 'global', reset: true } }));
  }

  function registerLocal(appId, fields) { localDefs[appId] = fields; }

  /* ---------- Pannello ---------- */

  function buildField(f, current, onChange) {
    const wrap = document.createElement('div');
    wrap.className = 'field';
    const id = 'set-' + Math.random().toString(36).slice(2, 8);
    let input;

    if (f.type === 'select') {
      input = document.createElement('select');
      input.className = 'btn';
      f.options.forEach(([value, text]) => {
        const o = document.createElement('option');
        o.value = value; o.textContent = text;
        input.appendChild(o);
      });
      input.value = String(current);
      input.addEventListener('change', () => onChange(input.value));
    } else if (f.type === 'checkbox') {
      input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = !!current;
      input.addEventListener('change', () => onChange(input.checked));
    } else {
      input = document.createElement('input');
      input.type = 'text';
      input.className = 'text-input';
      input.maxLength = 40;
      input.value = current || '';
      input.addEventListener('input', () => onChange(input.value));
    }
    input.id = id;

    const label = document.createElement('label');
    label.htmlFor = id;
    label.textContent = f.label;

    if (f.type === 'checkbox') { wrap.classList.add('field--check'); wrap.append(input, label); }
    else { wrap.append(label, input); }

    if (f.help) {
      const p = document.createElement('p');
      p.className = 'field__help';
      p.textContent = f.help;
      wrap.appendChild(p);
    }
    return wrap;
  }

  function buildPane(fields, scope, appId) {
    const pane = document.createElement('div');
    pane.className = 'settings-pane stack';
    fields.forEach(f => {
      if (f.when && !f.when()) return;
      if (f.section) {
        const h = document.createElement('h3');
        h.className = 'settings-section';
        h.textContent = f.section;
        pane.appendChild(h);
      }
      const current = scope === 'global' ? getGlobal(f.id) : getLocal(appId, f.id);
      pane.appendChild(buildField(f, current, value => set(scope, appId, f.id, value)));
    });
    return pane;
  }

  /* «Codice lezione»: apre l'attività (activity.js) e ricarica la pagina, che riparte con i dati della lezione. */
  function buildLezione() {
    const box = document.createElement('form');
    box.className = 'stack';
    box.noValidate = true;
    const h = document.createElement('h3');
    h.className = 'settings-section';
    h.textContent = 'Modalità lezione';
    const field = document.createElement('div');
    field.className = 'field';
    const label = document.createElement('label');
    label.htmlFor = 'set-lezione';
    label.textContent = 'Codice lezione';
    const input = document.createElement('input');
    input.id = 'set-lezione'; input.type = 'text'; input.className = 'text-input'; input.maxLength = 60; input.autocomplete = 'off'; input.spellcheck = false;
    const help = document.createElement('p');
    help.className = 'field__help';
    const att = LogicaLab.activity.current();
    help.textContent = att
      ? 'È attiva la lezione della classe ' + att.classe + '. Per finirla usa «Concludi attività», in alto. Un codice diverso ne inizia un\u2019altra.'
      : 'Incolla il codice che trovi su Classroom. Senza codice non cambia nulla.';
    field.append(label, input, help);
    const esito = document.createElement('p');
    esito.className = 'field__help';
    esito.setAttribute('role', 'status');
    const ok = document.createElement('button');
    ok.type = 'submit';
    ok.className = 'btn';
    ok.textContent = 'Attiva la modalità lezione';
    box.append(h, field, ok, esito);
    box.addEventListener('submit', function (e) {
      e.preventDefault();
      const r = LogicaLab.activity.start(input.value);
      if (!r.ok) { esito.textContent = r.messaggio; return; }
      if (att && r.activity.id === att.id) { esito.textContent = 'Questo codice è già attivo.'; return; }
      try { sessionStorage.setItem('labirinti.activity.started', '1'); } catch (err) { /* ignora */ }
      location.reload();
    });
    return box;
  }

  /* Apre il pannello. appId è l'app corrente (assente nella home). */
  function open(appId) {
    let dlg;
    const wrap = document.createElement('div');
    const panes = [];
    const tabs = document.createElement('div');
    tabs.className = 'tabs';
    tabs.setAttribute('role', 'tablist');

    function addTab(label, pane) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tab';
      b.setAttribute('role', 'tab');
      b.textContent = label;
      b.addEventListener('click', () => select(b, pane));
      tabs.appendChild(b);
      panes.push({ b, pane });
      return b;
    }
    function select(btn, pane) {
      panes.forEach(p => {
        const on = p.b === btn;
        p.b.setAttribute('aria-selected', on ? 'true' : 'false');
        p.pane.hidden = !on;
      });
    }

    const globalPane = buildPane(GLOBAL_FIELDS, 'global');
    /* «Chi si allena»: uno studente o una coppia. I nomi stanno nella sessione (session.js), qui si modificano soltanto;
       il blocco è della suite (session-ui.js): se la pagina non lo ha, la scheda non compare. */
    const ui = window.LogicaLab && LogicaLab.sessionUI;
    if (ui && ui.whoBlock && LogicaLab.session && LogicaLab.session.getWho) {
      const quem = ui.whoBlock({
        idp: 'set', legend: 'Chi si allena', section: true, value: LogicaLab.session.getWho(),
        help: 'Serve solo per scrivere il nome sul resoconto e sui Traguardi. Vale per la sessione in corso (scrivere un nome ne inizia una) e resta su questo dispositivo.',
        onChange: w => LogicaLab.session.setWho(w)
      });
      globalPane.insertBefore(quem.el, globalPane.firstChild);
    }
    if (window.LogicaLab && LogicaLab.activity && LogicaLab.lessonCode) globalPane.insertBefore(buildLezione(), globalPane.firstChild);     // in cima: si usa a inizio lezione
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'btn btn--link';
    reset.textContent = 'Ripristina le impostazioni di base';
    reset.addEventListener('click', function () {
      resetGlobal();
      dlg.close();
      open(appId);          // riapre il pannello con i valori di base
    });
    globalPane.appendChild(reset);
    const firstTab = addTab('Per tutte le app', globalPane);
    wrap.appendChild(tabs);
    wrap.appendChild(globalPane);

    const localFields = appId && localDefs[appId];
    if (localFields && localFields.length) {
      const localPane = buildPane(localFields, 'local', appId);
      addTab('Solo per questa app', localPane);
      wrap.appendChild(localPane);
    } else {
      tabs.hidden = true;     // un solo pannello: niente schede
    }
    select(firstTab, globalPane);

    dlg = LogicaLab.ui.dialog('Impostazioni', wrap);
  }

  uso();
  applyGlobal();

  return { TEMI, getTema, setTema, applyGlobal, getGlobal, getLocal, set, registerLocal, open, resetGlobal, GLOBAL_FIELDS };
})();
