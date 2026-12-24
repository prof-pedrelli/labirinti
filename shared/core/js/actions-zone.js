/* FILE COPIATO DA LOGICA LAB (shared/js/actions-zone.js) con tools/aggiorna-da-logica-lab.js: non modificarlo qui. */
/* Logica Lab – fascia destra delle pagine di gioco: zona operativa (Annulla, Ricomincia, Fornisci aiuto) e zona di
   uscita (le risposte: «Zero errori», «N errori», «Cambia schema»; «Controlla lo schema» nelle app senza errori da
   segnare). Come layout.js e level-hints.js: nessun codice nelle singole app.

   1) «N errori» (#btn-check con l'attributo data-segni):
        - nessun segno sullo schema: grigio e «? errori» (si può toccare: l'app risponde con un messaggio gentile);
        - altrimenti «1 errore», «2 errori»…, in base ai segni che l'utente ha messo.
      I segni si leggono dallo schema (#board): ogni elemento segnabile ha aria-pressed="true" quando è segnato; in Hashi
      conta anche «Isole non collegate» (#btn-split). Nota: il numero conta i segni, non gli errori veri (per esempio in
      Sudoku due numeri scambiati sono due segni per un solo errore).

   2) Pulsanti «non disponibili» (regola unica per tutta la suite, suite 1.34.0):
        - ogni pulsante delle zone è disponibile oppure non disponibile; quello non disponibile è grigio con il bordo
          tratteggiato (.btn--unavailable) e ha aria-disabled="true" (NON l'attributo disabled: resta toccabile e spiega);
        - premuto, non fa mai un clic muto: sotto i pulsanti compare una riga (.zone-note) che dice «"X" adesso non è
          disponibile», l'eventuale motivo e «Puoi usare: …» con i pulsanti disponibili in quel momento;
        - le regole si ricavano dal salvataggio della partita (LogicaLab.progress.saveGame, che ogni app chiama a ogni
          cambiamento, con history, finished, hintStep, fix): schema concluso → Annulla, Fornisci aiuto, Zero errori, N errori
          e Mostra la soluzione; Annulla senza mosse; correzione in corso (Sudoku errori); aiuti: dopo il terzo aiuto
          «Fornisci aiuto» resta non disponibile finché lo schema non cambia (una mossa, un segno, un annulla) o si ricomincia.
        - un'app può aggiungere una regola sua con LogicaLab.actions.set(id, disponibile, sorgente, motivo).
      «Ricomincia» e «Cambia schema» non si bloccano mai.

   3) «Mostra la soluzione» (#btn-reveal, nella zona di uscita sopra «Cambia schema», suite 1.35.0): è una rinuncia, un'uscita
      dall'allenamento, non un altro aiuto. Resta non disponibile finché in quello schema non si è visto il 3° aiuto; poi resta
      disponibile fino alla fine dello schema (si riazzera con «Ricomincia» e con «Cambia schema»). Lo stato «sbloccata» viene
      salvato insieme alla partita (campo sbloccata). Le app chiedono conferma e poi chiamano LogicaLab.actions.solution(true):
      lo schema prende la cornice «Soluzione» (.board-wrap.is-solution con l'etichetta .solution-tag, campo salvato soluzione)
      che dura finché lo schema non ricomincia; la sessione registra lo schema come «esaminato» (○), non come risolto. */
(function () {
  const L = (window.LogicaLab = window.LogicaLab || {});
  const ID = ['btn-undo', 'btn-restart', 'btn-hint', 'btn-none', 'btn-check', 'btn-new', 'btn-reveal'];
  const board = document.getElementById('board');

  /* ---------- 1) «N errori» ---------- */
  const check = document.querySelector('#btn-check[data-segni]');
  if (check && board) {
    const split = document.getElementById('btn-split');
    const segni = function () {
      return board.querySelectorAll('[aria-pressed="true"]').length +
        (split && split.getAttribute('aria-pressed') === 'true' ? 1 : 0);
    };
    const aggiorna = function () {
      const n = segni();
      check.textContent = n === 0 ? '? errori' : n === 1 ? '1 errore' : n + ' errori';
      check.classList.toggle('btn--waiting', n === 0);
    };
    if ('MutationObserver' in window) {
      new MutationObserver(aggiorna).observe(board, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed'] });
      if (split) new MutationObserver(aggiorna).observe(split, { attributes: true, attributeFilter: ['aria-pressed'] });
    }
    document.addEventListener('DOMContentLoaded', aggiorna);
    window.addEventListener('pageshow', aggiorna);
    aggiorna();
  }

  /* ---------- 2) Pulsanti non disponibili ---------- */
  const blocchi = {};          // id → { sorgente: motivo (stringa, anche vuota) }
  let nota = null, timer = null;

  function bottone(id) { return document.getElementById(id); }

  function nome(b) {           // il testo del pulsante senza l'icona davanti
    return (b.textContent || '').replace(/^[^\p{L}\d?]+/u, '').replace(/\s+/g, ' ').trim();
  }
  function nascondiNota() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (nota) nota.hidden = true;
  }
  function applica(id) {
    const b = bottone(id);
    if (!b) return;
    const bloccato = Object.keys(blocchi[id] || {}).length > 0;
    const era = b.getAttribute('aria-disabled') === 'true';
    if (bloccato === era) return;
    if (bloccato) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
    b.classList.toggle('btn--unavailable', bloccato);
    nascondiNota();            // la situazione è cambiata: la frase di prima non vale più
  }
  function set(id, disponibile, sorgente, motivo) {
    sorgente = sorgente || 'app';
    const m = blocchi[id] || (blocchi[id] = {});
    if (disponibile) delete m[sorgente]; else m[sorgente] = motivo || '';
    applica(id);
  }
  function disponibile(id) { return !Object.keys(blocchi[id] || {}).length; }

  function elenco(escludi) {   // i pulsanti usabili adesso, nell'ordine in cui stanno sullo schermo (al massimo 5)
    const tutti = document.querySelectorAll(ID.map(function (i) { return '#' + i; }).join(','));
    const nomi = [];
    tutti.forEach(function (b) {
      if (b === escludi || b.hidden || b.getAttribute('aria-disabled') === 'true' || b.classList.contains('btn--waiting')) return;
      if (b.closest('[hidden]')) return;
      nomi.push(nome(b));
    });
    return nomi.slice(0, 5);
  }
  function unisci(v) { return v.length < 2 ? v.join('') : v.slice(0, -1).join(', ') + ' e ' + v[v.length - 1]; }

  function messaggio(b) {
    const m = blocchi[b.id] || {};
    const motivo = Object.keys(m).map(function (k) { return m[k]; }).filter(Boolean)[0] || '';
    const altri = elenco(b);
    let t = '«' + nome(b) + '» adesso non è disponibile.';
    if (motivo) t += ' ' + motivo;
    if (altri.length) t += ' Puoi usare: ' + unisci(altri) + '.';
    if (!nota) return;
    nota.textContent = t;
    nota.hidden = false;
    if (timer) clearTimeout(timer);
    timer = setTimeout(nascondiNota, 9000);
  }

  const uscita = document.querySelector('.side-panel .zone-exit');
  if (uscita) {
    nota = document.createElement('p');
    nota.className = 'zone-note';
    nota.setAttribute('role', 'status');
    nota.setAttribute('aria-live', 'polite');
    nota.hidden = true;
    uscita.parentNode.insertBefore(nota, uscita.nextSibling);
  }

  let inAiuto = false;         // vero solo durante il clic su «Fornisci aiuto» (l'app salva subito, nello stesso clic)
  document.addEventListener('click', function (e) {
    const b = e.target && e.target.closest ? e.target.closest('button') : null;
    if (!b || ID.indexOf(b.id) < 0) return;
    if (b.getAttribute('aria-disabled') === 'true') {      // pulsante non disponibile: l'app non vede il clic
      e.preventDefault();
      e.stopImmediatePropagation();
      messaggio(b);
      return;
    }
    nascondiNota();
    if (b.id === 'btn-hint') { inAiuto = true; setTimeout(function () { inAiuto = false; }, 0); }
  }, true);

  /* Le regole, dal salvataggio della partita (ogni app salva a ogni mossa, segno, annulla, aiuto, conclusione) */
  let firmaTre = null;         // «dove eravamo» quando l'aiuto 3 è stato dato
  let sbloccata = false;       // il 3° aiuto è già stato visto in questo schema: la soluzione si può chiedere
  let soluzione = false;       // lo schema mostrato è la soluzione dell'app

  function disegnaSoluzione() {
    const w = document.getElementById('board-wrap');
    document.documentElement.setAttribute('data-soluzione', soluzione ? 'true' : 'false');
    if (!w) return;
    w.classList.toggle('is-solution', soluzione);
    let t = w.querySelector('.solution-tag');
    if (soluzione && !t) {
      t = document.createElement('span');
      t.className = 'solution-tag';
      t.setAttribute('aria-hidden', 'true');
      t.textContent = 'Soluzione';
      w.appendChild(t);
    }
    if (!soluzione && t) t.remove();
  }
  function firma(h) { return h.length + ':' + (h.length ? JSON.stringify(h[h.length - 1]) : ''); }

  function daStato(s, caricato) {
    s = s || {};
    const hist = Array.isArray(s.history) ? s.history : [];
    const finito = !!s.finished;
    const correzione = !!s.fix && !finito;

    ['btn-undo', 'btn-hint', 'btn-none', 'btn-check', 'btn-reveal'].forEach(function (id) { set(id, !finito, 'concluso'); });
    set('btn-undo', finito || hist.length > 0, 'vuoto', 'Non c\u2019è niente da annullare.');
    ['btn-undo', 'btn-none', 'btn-check'].forEach(function (id) {
      set(id, !correzione, 'correzione', 'Prima scegli il numero giusto.');
    });

    const f = firma(hist);
    if (!finito && (s.hintStep || 0) >= 3 && (inAiuto || (caricato && firmaTre === null))) firmaTre = f;
    if (finito || (s.hintStep || 0) < 3) firmaTre = null;
    set('btn-hint', firmaTre === null || f !== firmaTre, 'aiuti', 'Hai già visto tutti gli aiuti per questo passo: prova a fare la mossa.');

    /* Soluzione: si sblocca al 3° aiuto e resta; si riazzera quando lo schema ricomincia (nessuna mossa, nessun aiuto) */
    if (!finito && hist.length === 0 && !(s.hintStep > 0)) sbloccata = false;
    if (!finito && (s.hintStep || 0) >= 3) sbloccata = true;
    if (caricato && s.sbloccata && !finito) sbloccata = true;
    set('btn-reveal', sbloccata || finito, 'aiuti', 'Prima usa gli aiuti: la soluzione si sblocca dopo l\u2019ultimo.');
    if (caricato) soluzione = !!s.soluzione && finito; else if (!finito) soluzione = false;
    disegnaSoluzione();
  }

  const P = L.progress;
  const app = document.body && document.body.getAttribute('data-app');
  if (P && typeof P.saveGame === 'function' && app) {
    const salva = P.saveGame;
    P.saveGame = function (appId, state) {
      let st = state;
      try {
        if (appId === app) {
          daStato(state, false);
          st = Object.assign({}, state, { sbloccata: sbloccata, soluzione: soluzione });
        }
      } catch (err) { /* le regole non devono mai rompere il gioco */ }
      return salva.call(this, appId, st);
    };
    try { daStato(P.loadGame ? P.loadGame(app) : null, true); } catch (err) { /* ignora */ }
  }

  L.actions = {
    set: set,
    disponibile: disponibile,
    solution: function (on) { soluzione = !!on; disegnaSoluzione(); },    // da chiamare in reveal(), prima di finish()
    /* Rilegge la partita salvata: si usa tornando da «Rifai questa prova» (replay.js). */
    reload: function () { sbloccata = false; soluzione = false; if (P && P.loadGame && app) daStato(P.loadGame(app), true); }
  };
})();
