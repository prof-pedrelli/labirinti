/* FILE COPIATO DA LOGICA LAB (shared/js/level-hints.js) con tools/aggiorna-da-logica-lab.js: non modificarlo qui. */
/* Logica Lab – livello suggerito, uguale per tutte le app (come layout.js: nessun codice nelle singole app).
   Convenzioni: <body data-app="id-dell-app">, selettore di livello #level, messaggi #feedback.
   1. Avviso gentile: se si sceglie un livello più alto di quello suggerito compare una nota accanto al
      selettore. Una sola volta per sessione e per fascia. Il livello scelto parte comunque.
   2. Suggerimento a fine schema: se gli ultimi schemi sono andati bene (o male) compare, sotto il messaggio,
      l'invito a provare un livello più alto (o più facile), con un pulsante. Decide sempre lo studente.
   3. Leggenda (internamente «maestro»): è l'unico grado che si apre con un patto (vedi levels.js). Se mancano i
      requisiti il grado non parte: resta quello di prima e la scheda sotto il selettore (grade-info.js) descrive la
      Leggenda e dice che cosa manca, con il pulsante per scegliere un obiettivo. Nelle voci del selettore c'è solo il nome.
   I testi sono in messages.js (tono guidata o libera, secondo la sessione); fasce e soglie in levels.js. */
(function () {
  const sel = document.getElementById('level');
  const fb = document.getElementById('feedback');
  const appId = document.body.dataset.app;
  const S = window.LogicaLab && LogicaLab.session, L = window.LogicaLab && LogicaLab.levels, M = window.LogicaLab && LogicaLab.messages;
  if (!sel || !fb || !appId || !S || !L || !M) return;
  const app = (LogicaLab.apps || []).filter(a => a.id === appId)[0];
  if (!app || !app.fasce) return;

  /* Che cosa è già stato detto in questa scheda del browser (si azzera chiudendola). */
  const KEY = 'labirinti.hints.v1';
  let memo = { warned: {}, suggested: {}, traguardi: {} };
  try { memo = Object.assign(memo, JSON.parse(sessionStorage.getItem(KEY)) || {}); } catch (e) { /* ignora */ }
  function salva() { try { sessionStorage.setItem(KEY, JSON.stringify(memo)); } catch (e) { /* ignora */ } }
  function sessioneId() { const s = S.summary(); return s ? s.id : '-'; }

  /* Il nome del grado di difficoltà è lo stesso in tutte le app («Passeggiata», «Sfida», «Impresa», «Leggenda»). */
  function etichetta(fasciaId) {
    const f = L.fascia(fasciaId);
    return f ? f.nome : '';
  }
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  /* ---------- 1. Avviso gentile accanto al selettore ---------- */
  const riga = sel.closest('.topbar') || sel.parentNode;
  let nota = null;
  function togliNota() { if (nota && nota.parentNode) nota.parentNode.removeChild(nota); nota = null; }
  function mostraNota(testo, azione, classe) {
    togliNota();
    nota = el('div', 'level-note' + (classe ? ' ' + classe : ''));
    nota.setAttribute('role', 'status');
    nota.appendChild(el('p', '', testo));
    if (azione) {
      const a = el('button', 'btn', azione.testo);
      a.type = 'button';
      a.addEventListener('click', azione.fai);
      nota.appendChild(a);
    }
    const ok = el('button', 'btn btn--ghost', 'Ho capito');
    ok.type = 'button';
    ok.addEventListener('click', togliNota);
    nota.appendChild(ok);
    riga.parentNode.insertBefore(nota, riga.nextSibling);
  }
  /* Leggenda: il grado non parte finché il patto non è completo. */
  const maestroId = L.livelloDiFascia(app, 'maestro');
  let prev = '';
  function scegliObiettivo() {
    const s = S.summary();
    if (window.LogicaLab.sessionUI) LogicaLab.sessionUI.startDialog(s ? { edit: s.id, tab: 3 } : { tab: 3 });
  }
  if (maestroId) {
    sel.addEventListener('focusin', function () { prev = sel.value; });
    sel.addEventListener('mousedown', function () { prev = sel.value; });
  }

  sel.addEventListener('change', function (e) {
    togliNota();
    if (maestroId && sel.value === maestroId) {
      const mancano = S.maestroMancano(appId);
      if (mancano.length) {
        e.stopImmediatePropagation();                       // l'app non prepara nessuno schema
        sel.value = prev || L.livelloDiFascia(app, 'base');
        if (LogicaLab.gradeInfo) { LogicaLab.gradeInfo.mostraChiuso(); return; }   // la scheda sotto il selettore
        mostraNota(M.say('maestro-manca', S.tone(), { mancano: mancano }),
          mancano.indexOf('obiettivo') >= 0 ? { testo: 'Scegli un obiettivo', fai: scegliObiettivo } : null);
        return;
      }
      prev = sel.value;
      mostraNota(M.say('maestro-benvenuto', S.tone()), null, 'level-note--maestro');
      return;
    }
    prev = sel.value;
    const c = S.levelCheck(appId, sel.value);
    if (!c.forzato || !c.fascia || !c.suggerita) return;
    const k = sessioneId() + '|' + appId + '|' + c.fascia;
    if (memo.warned[k]) return;
    memo.warned[k] = 1; salva();
    mostraNota(M.say('livello-forzato', S.tone(), { fascia: etichetta(c.fascia), consigliata: etichetta(c.suggerita) }));
  });

  /* ---------- 2. Traguardi e suggerimento a fine schema ---------- */
  function annunciaTraguardi() {
    if (fb.querySelector('.level-trag')) return;
    const sid = sessioneId();
    const nuovo = S.traguardi().filter(t => t.app === appId && !memo.traguardi[sid + '|' + t.app + '|' + t.fascia])[0];
    if (!nuovo) return;
    memo.traguardi[sid + '|' + nuovo.app + '|' + nuovo.fascia] = 1; salva();
    const box = el('div', 'level-suggest level-trag');
    box.appendChild(el('p', '', M.say('traguardo-raggiunto', S.tone(), { traguardo: nuovo.fasciaNome + ': ' + nuovo.appTitle.replace(/:.*$/, '') })));
    const b = el('button', 'btn', 'Scarica il Traguardo');
    b.type = 'button';
    b.addEventListener('click', function () { LogicaLab.certificate.openTraguardo({ app: nuovo.app, fascia: nuovo.fascia }); });
    box.appendChild(b);
    fb.appendChild(box);
  }
  function suggerisci() {
    if (fb.hidden || fb.querySelector('.level-suggest')) return;
    if (window.LogicaLab.replay && LogicaLab.replay.active()) return;      // rifare una prova non cambia i suggerimenti
    if (!fb.classList.contains('feedback--ok') && !fb.classList.contains('feedback--fine')) return;
    annunciaTraguardi();
    const info = S.levelInfo(appId);
    if (!info.fascia || !info.suggerimento) { delete memo.suggested[appId]; salva(); return; }
    const k = sessioneId() + '|' + info.fascia + '|' + info.suggerimento;
    if (memo.suggested[appId] === k) return;            // già detto: non si ripete finché non cambia la situazione
    const su = info.suggerimento === 'su';
    const dest = su ? L.successiva(info.fascia) : L.precedente(info.fascia);
    const livello = dest && L.livelloDiFascia(app, dest.id);
    if (!livello) return;
    memo.suggested[appId] = k; salva();
    const testo = su
      ? M.say('suggerisci-su', S.tone(), { fascia: etichetta(info.fascia), prossima: etichetta(dest.id) })
      : M.say('suggerisci-giu', S.tone(), { precedente: etichetta(dest.id) });
    const box = el('div', 'level-suggest');
    box.appendChild(el('p', '', testo));
    const b = el('button', 'btn', su ? 'Provalo' : 'Passa a ' + dest.nome);
    b.type = 'button';
    b.addEventListener('click', function () {
      sel.value = livello;
      sel.dispatchEvent(new Event('change'));          // l'app prepara un nuovo schema a quel livello
    });
    box.appendChild(b);
    fb.appendChild(box);
  }
  if ('MutationObserver' in window) {
    // Dopo il messaggio dell'app: la sessione ha già registrato lo schema.
    new MutationObserver(function () { setTimeout(suggerisci, 0); })
      .observe(fb, { attributes: true, attributeFilter: ['class', 'hidden'], childList: true });
  }
})();
