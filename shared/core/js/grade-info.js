/* FILE COPIATO DA LOGICA LAB (shared/js/grade-info.js) con tools/aggiorna-da-logica-lab.js: non modificarlo qui. */
/* Logica Lab – scheda del grado di difficoltà, uguale per tutte le app (come layout.js e level-hints.js:
   nessun codice nelle singole app).
   Convenzioni: <body data-app="id-dell-app">, selettore del grado #level (nelle voci solo il nome del grado:
   «Passeggiata», «Sfida», «Impresa», «Leggenda», senza dettagli sul gioco).
   Sotto il selettore compare una scheda richiudibile che descrive il grado scelto per QUELLA app:
     - titolo: nome del grado e frase breve (`significato`);
     - corpo: le righe `dettagli` e, se c'è, la frase `passi` dell'app (tutto in apps.js, campo `fasce`);
     - Leggenda ancora chiusa: la scheda la descrive e dice che si apre con un patto, che cosa manca e
       con il pulsante per scegliere un obiettivo (level-hints.js la chiama quando si prova a sceglierla).
   Aperta o chiusa: la scelta dell'utente resta (logicalab.gradeinfo.v1); finché non ha scelto, la scheda è aperta
   sugli schermi larghi e alti (almeno 861 × 900 px) e chiusa sugli altri. */
(function () {
  const sel = document.getElementById('level');
  const appId = document.body.dataset.app;
  const LL = window.LogicaLab;
  if (!sel || !appId || !LL || !LL.apps || !LL.levels) return;
  const app = LL.apps.filter(a => a.id === appId)[0];
  if (!app || !app.fasce) return;
  const L = LL.levels, S = LL.session, M = LL.messages;

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  /* ---------- Aperta o chiusa: si ricorda la scelta dell'utente ---------- */
  const KEY = 'labirinti.gradeinfo.v1';
  function leggiScelta() {
    try { const v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v.aperta === 'boolean' ? v.aperta : null; }
    catch (e) { return null; }
  }
  function salvaScelta(aperta) { try { localStorage.setItem(KEY, JSON.stringify({ aperta: aperta })); } catch (e) { /* modalità privata */ } }

  /* ---------- La scheda ---------- */
  const det = el('details', 'grade-info');
  det.id = 'grade-info';
  const sum = el('summary');
  const titolo = el('span', 'grade-info__titolo');
  const nome = el('strong', 'grade-info__nome');
  const sintesi = el('span', 'grade-info__sintesi');
  titolo.appendChild(nome); titolo.appendChild(sintesi);
  sum.appendChild(titolo);
  const corpo = el('div', 'grade-info__corpo');
  det.appendChild(sum); det.appendChild(corpo);

  const scelta = leggiScelta();
  det.open = scelta === null ? window.matchMedia('(min-width: 861px) and (min-height: 900px)').matches : scelta;
  let atteso = null;                                   // apertura fatta dal programma: non è una scelta dell'utente
  det.addEventListener('toggle', function () {
    if (atteso !== null) { const t = atteso; atteso = null; if (det.open === t) return; }
    salvaScelta(det.open);
  });
  function imposta(aperta) { if (det.open !== aperta) { atteso = aperta; det.open = aperta; } }

  const riga = sel.closest('.topbar') || sel.parentNode;
  riga.parentNode.insertBefore(det, riga.nextSibling);

  /* ---------- Contenuto ---------- */
  let anteprima = false;            // true: si sta mostrando la Leggenda ancora chiusa

  function fasciaScelta() { return L.fasciaDiLivello(app, sel.value) || 'base'; }

  function righe(info) {
    const ul = el('ul', 'grade-info__lista');
    (info.dettagli || []).forEach(function (t) { ul.appendChild(el('li', '', t)); });
    return ul;
  }

  function pattoBox() {
    const mancano = S ? S.maestroMancano(appId) : [];
    const box = el('div', 'grade-info__patto');
    box.setAttribute('role', 'status');
    if (!mancano.length) {
      box.appendChild(el('p', '', 'Il patto è completo: ora puoi scegliere la Leggenda dal selettore.'));
    } else {
      box.appendChild(el('p', '', M.say('maestro-manca', S.tone(), { mancano: mancano })));
      if (mancano.indexOf('obiettivo') >= 0) {
        const b = el('button', 'btn', 'Scegli un obiettivo');
        b.type = 'button';
        b.addEventListener('click', function () {
          const s = S.summary();
          if (LL.sessionUI) LL.sessionUI.startDialog(s ? { edit: s.id, tab: 3 } : { tab: 3 });
        });
        box.appendChild(b);
      }
    }
    const f = L.fascia(fasciaScelta());
    const t = el('button', 'btn btn--ghost', 'Torna a ' + (f ? f.nome : 'prima'));
    t.type = 'button';
    t.addEventListener('click', function () { anteprima = false; disegna(); });
    box.appendChild(t);
    return box;
  }

  function disegna() {
    const id = anteprima ? 'maestro' : fasciaScelta();
    const f = L.fascia(id), info = app.fasce[id];
    if (!f || !info) { det.hidden = true; return; }
    det.hidden = false;
    det.classList.toggle('grade-info--chiuso', anteprima);
    nome.textContent = f.nome;
    sintesi.textContent = anteprima ? 'si apre con un patto' : info.significato;
    corpo.textContent = '';
    corpo.appendChild(righe(info));
    if (app.passi) corpo.appendChild(el('p', 'grade-info__passi', app.passi));
    if (anteprima) corpo.appendChild(pattoBox());
  }

  /* Chiamata da level-hints.js quando si prova a scegliere la Leggenda e il patto non è completo. */
  LL.gradeInfo = {
    mostraChiuso: function () {
      anteprima = true;
      disegna();
      imposta(true);
    }
  };

  sel.addEventListener('change', function () { anteprima = false; disegna(); });
  /* Le voci del selettore e l'eventuale partita salvata arrivano dopo questo script: si ridisegna a pagina pronta. */
  if ('MutationObserver' in window) new MutationObserver(function () { if (!anteprima) disegna(); }).observe(sel, { childList: true });
  document.addEventListener('DOMContentLoaded', function () { if (!anteprima) disegna(); });
  window.addEventListener('load', function () { if (!anteprima) disegna(); });
  document.addEventListener('logicalab:session', function () { if (anteprima) disegna(); });
  window.addEventListener('pageshow', function () { if (!anteprima) disegna(); });
  disegna();
})();
