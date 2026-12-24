/* FILE COPIATO DA LOGICA LAB (shared/js/session.js) con tools/aggiorna-da-logica-lab.js: non modificarlo qui. */
/* Logica Lab – sessioni di allenamento (condivise da tutte le app).
   - Parole: la suite può dare un nome diverso all'unità contata con LogicaLab.lessico (vedi goalStatus); senza, «schema/schemi».
   - Una sessione parte da sola quando si conclude il primo schema (o si scrive il nome), oppure con start().
   - Attraversa più app: ogni schema concluso viene aggiunto con LogicaLab.session.record().
   - Conta il "tempo di esercizio" solo quando la pagina è visibile e si sta usando.
   - Possono esistere più sessioni insieme (elenco in localStorage). Ogni scheda del browser lavora su UNA
     sessione, ricordata in sessionStorage; se la scheda non ne ha una usa l'ultima sessione attiva.
   - Stati: «attiva»; «in pausa» dopo 40 minuti senza attività oppure con pause() (resta salvata; si riprende con switchTo(), che registra ogni pausa
     in `pauses`); «conclusa» con conclude(). Iniziare o riprendere un'altra sessione mette in pausa quella attiva.
     Ogni sessione si cancella da sola 4 ore dopo l'ultima attività: pensato per computer condivisi.
   - «Attestato scaricato»: segno per sapere se chi conclude ha già scaricato l'attestato.
   - Ogni sessione ha sempre un titolo: quello scelto dallo studente, altrimenti «Allenamento N di oggi GG/MM» (titleAuto: true).
   - Tempi: startedAt (quando si comincia), lastActive (ultima attività), activeMs (tempo di esercizio) e concludedAt
     (solo se lo studente conclude: una sessione lasciata aperta non ha una fine, la sua stima è lastActive).
   - intent: l'intenzione dell'allenamento («Oggi voglio…»), { id, free }: l'id è una frase proposta dalla scheda, free il testo libero.
   Tutto resta sul dispositivo, in localStorage. Nessun account, nessun server. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.session = (function () {
  const KEY = 'labirinti.sessions.v2';        // { sessions: [...], last: id }
  const OLD_KEY = 'labirinti.session.v1';     // formato precedente: una sola sessione (si converte da sola)
  const TAB_KEY = 'labirinti.session.tab';    // sessionStorage: la sessione di questa scheda
  const COUNT_KEY = 'labirinti.sessions.count.v1';   // { 'AAAA-MM-GG': quanti allenamenti iniziati quel giorno }
  const PAUSE_MS = 40 * 60 * 1000;            // inattività dopo cui la sessione va «in pausa»
  const KEEP_MS = 4 * 60 * 60 * 1000;         // inattività dopo cui la sessione si cancella
  const ACTIVE_WINDOW_MS = 2 * 60 * 1000;     // dopo questo silenzio non si conta più come "esercizio"
  const TICK_MS = 5000;

  // Stato solo in memoria: serve prima che la sessione esista (nome scritto, tempo già trascorso).
  const mem = { firstAt: null, activeMs: 0, name: '', pair: false, names: ['', ''], lastInteraction: 0 };

  /* ---------- Archivio ---------- */
  /* Colore della sessione: solo l'identificativo (come si disegna sta nelle suite: themes.css).
     I primi sei sono quelli proposti; il primo è il predefinito. Un id sconosciuto torna al predefinito. */
  const COLORI = [
    { id: 'blu', nome: 'Blu' }, { id: 'turchese', nome: 'Turchese' }, { id: 'verde', nome: 'Verde' },
    { id: 'viola', nome: 'Viola' }, { id: 'arancio', nome: 'Arancio' }, { id: 'ardesia', nome: 'Ardesia' }
  ];
  function coloreValido(id) { return COLORI.some(c => c.id === id) ? id : COLORI[0].id; }

  /* ---------- Titolo automatico ----------
     «Allenamento N di oggi GG/MM»: N conta gli allenamenti iniziati quel giorno su questo dispositivo.
     Il contatore sta a parte (solo giorno e numero, nessun dato personale), così non riparte da 1 quando le sessioni
     si cancellano da sole; si tiene conto anche delle sessioni già presenti (db). Senza anno: il resoconto ha la data intera. */
  function due(n) { return (n < 10 ? '0' : '') + n; }
  function giorno(ts) { const d = new Date(ts); return d.getFullYear() + '-' + due(d.getMonth() + 1) + '-' + due(d.getDate()); }
  function readCount() {
    let c = null;
    try { c = parse(localStorage.getItem(COUNT_KEY)); } catch (e) { /* ignora */ }
    return c && typeof c === 'object' && !Array.isArray(c) ? c : {};
  }
  function giaIniziati(c, g, db) {
    return Math.max(c[g] || 0, db ? db.sessions.filter(x => giorno(x.startedAt) === g).length : 0);
  }
  function titoloDi(n, ts) {
    const d = new Date(ts);
    return 'Allenamento ' + n + (giorno(ts) === giorno(Date.now()) ? ' di oggi ' : ' del ') + due(d.getDate()) + '/' + due(d.getMonth() + 1);
  }
  /* Il titolo che avrebbe la prossima sessione (non consuma il numero): la scheda lo mostra già scritto. */
  function peekTitle(ts) {
    ts = ts || Date.now();
    return titoloDi(giaIniziati(readCount(), giorno(ts), readDb()) + 1, ts);
  }
  function takeTitle(ts, db) {
    ts = ts || Date.now();
    const c = readCount(), g = giorno(ts);
    c[g] = giaIniziati(c, g, db) + 1;
    const limite = giorno(Date.now() - 3 * 24 * 60 * 60 * 1000);
    Object.keys(c).forEach(k => { if (k < limite) delete c[k]; });          // si tengono solo gli ultimi giorni
    try { localStorage.setItem(COUNT_KEY, JSON.stringify(c)); } catch (e) { /* ignora */ }
    return titoloDi(c[g], ts);
  }
  function senzaTitolo(x) { return !x.title || !String(x.title).trim(); }

  /* L'intenzione: { id, free } o null. L'id è quello di una frase proposta dalla scheda (session-text.js) oppure 'mia'
     (testo libero, in free). */
  function normIntent(i) {
    if (!i || typeof i !== 'object') return null;
    const id = String(i.id || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 16);
    if (!id) return null;
    return { id: id, free: id === 'mia' ? String(i.free || '').trim().slice(0, 80) : '' };
  }

  function newSession(fields) {
    const now = Date.now();
    return Object.assign({
      id: now + '-' + Math.random().toString(36).slice(2, 6),
      name: '', title: '', titleAuto: false, intent: null, goal: { type: 'libera' }, color: COLORI[0].id,
      startedAt: now, lastActive: now, activeMs: 0, entries: [],
      concludedAt: null, pausedAt: null, pauses: [], certDownloaded: false, goalSeen: false
    }, fields);
  }

  /* ---------- Chi si allena: uno studente o una coppia ----------
     La sessione ricorda `pair` (la modalità scelta), `names` (i due nomi: il secondo resta scritto anche se si torna a «uno»)
     e `name`, il testo da scrivere sul resoconto: il solo primo nome, oppure «A e B». Così tutto il codice che legge `name`
     (anche nelle altre suite) continua a funzionare. Il plurale ("hanno raggiunto") vale solo se la coppia ha tutti e due i nomi. */
  function normWho(w) {
    const n = (w && w.names) || [];
    return { pair: !!(w && w.pair), names: [n[0] == null ? '' : String(n[0]), n[1] == null ? '' : String(n[1])] };
  }
  function isPair(w) { return w.pair && !!w.names[0].trim() && !!w.names[1].trim(); }
  function displayOf(w) {
    if (!w.pair) return w.names[0];
    const a = w.names[0].trim(), b = w.names[1].trim();
    return a && b ? a + ' e ' + b : (a || b);
  }
  function whoOf(s) { return s.names ? normWho(s) : normWho({ pair: false, names: [s.name || ''] }); }
  function applyWho(x, w) { x.pair = w.pair; x.names = w.names.slice(); x.name = displayOf(w); }
  function whoFields(w) { return { pair: w.pair, names: w.names.slice(), name: displayOf(w) }; }
  function setMem(w) { mem.pair = w.pair; mem.names = w.names.slice(); mem.name = displayOf(w); }
  function clearMem() { mem.name = ''; mem.pair = false; mem.names = ['', '']; mem.activeMs = 0; mem.firstAt = null; }

  function parse(raw) { try { return JSON.parse(raw); } catch (e) { return null; } }

  /* ---------- Attività (modalità lezione) ----------
     Una suite può raggruppare le sessioni di una lezione: LogicaLab.activity.currentId() dà l'id dell'attività aperta.
     Le sessioni nate intanto lo portano in `activity`; si vedono e si riprendono solo quelle del gruppo in cui si è
     (dentro un'attività le sue, fuori quelle senza). Le sessioni di un'attività si cancellano tutte insieme,
     4 ore dopo l'ultima attività di una qualsiasi: così vale anche nelle suite che non conoscono le attività. */
  function attivita() {
    const a = LogicaLab.activity;
    return (a && a.currentId && a.currentId()) || null;
  }
  function delGruppo(x) { return (x.activity || null) === attivita(); }

  /* Legge l'archivio, converte il formato vecchio e toglie le sessioni scadute. */
  function readDb() {
    let db = null, changed = false;
    try { db = parse(localStorage.getItem(KEY)); } catch (e) { /* ignora */ }
    if (!db || !Array.isArray(db.sessions)) { db = { sessions: [], last: null }; }
    try {
      const old = parse(localStorage.getItem(OLD_KEY));
      if (old && old.entries) {
        db.sessions.push(newSession({
          id: String(old.id || Date.now()), name: old.name || '',
          startedAt: old.startedAt, lastActive: old.lastActive, activeMs: old.activeMs || 0, entries: old.entries
        }));
        db.last = db.sessions[db.sessions.length - 1].id;
        changed = true;
      }
      if (localStorage.getItem(OLD_KEY) !== null) { localStorage.removeItem(OLD_KEY); }
    } catch (e) { /* ignora */ }
    const now = Date.now();
    const ultimo = {};
    db.sessions.forEach(x => { if (x.activity) ultimo[x.activity] = Math.max(ultimo[x.activity] || 0, x.lastActive); });
    const kept = db.sessions.filter(x => now - (x.activity ? ultimo[x.activity] : x.lastActive) <= KEEP_MS);
    if (kept.length !== db.sessions.length) { db.sessions = kept; changed = true; }
    kept.forEach(function (x) {
      if (senzaTitolo(x)) { x.title = takeTitle(x.startedAt); x.titleAuto = true; changed = true; }   // sessioni nate prima del titolo automatico
    });
    if (db.last && !kept.some(x => x.id === db.last)) { db.last = null; changed = true; }
    if (changed) writeDb(db);
    return db;
  }
  function writeDb(db) {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* ignora */ }
  }
  function notify() { document.dispatchEvent(new CustomEvent('logicalab:session')); }
  // Un'altra scheda ha cambiato le sessioni: aggiorna anche questa.
  window.addEventListener('storage', function (e) { if (e.key === KEY) notify(); });

  function tabId() { try { return sessionStorage.getItem(TAB_KEY); } catch (e) { return null; } }
  function setTab(id) {
    try { if (id) sessionStorage.setItem(TAB_KEY, id); else sessionStorage.removeItem(TAB_KEY); } catch (e) { /* ignora */ }
  }

  function status(s) {
    if (s.concludedAt) return 'conclusa';
    if (s.pausedAt) return 'in pausa';                      // messa in pausa da chi si allena
    return Date.now() - s.lastActive > PAUSE_MS ? 'in pausa' : 'attiva';
  }
  function find(db, id) { return id ? db.sessions.find(x => x.id === id) || null : null; }

  /* Cambia una sessione (per id) rileggendo l'archivio: due schede non si sovrascrivono. */
  function update(id, fn) {
    const db = readDb();
    const s = find(db, id);
    if (!s) return null;
    fn(s, db);
    writeDb(db);
    return s;
  }

  /* La sessione attiva di questa scheda, oppure null (se non c'è, è in pausa o conclusa). */
  function current() {
    const db = readDb();
    const tid = tabId();
    const s = tid ? find(db, tid) : find(db, db.last);
    return s && delGruppo(s) && status(s) === 'attiva' ? s : null;
  }

  /* Crea una nuova sessione attiva in questa scheda. */
  function create(fields) {
    const db = readDb();
    const s = newSession(fields);
    if (attivita()) s.activity = attivita();
    if (senzaTitolo(s)) { s.title = takeTitle(s.startedAt, db); s.titleAuto = true; }
    db.sessions.push(s);
    db.last = s.id;
    writeDb(db);
    setTab(s.id);
    return s;
  }

  function ensure() {
    let s = current();
    if (!s) {
      s = create(Object.assign(whoFields(normWho(mem)), { startedAt: mem.firstAt || Date.now(), activeMs: mem.activeMs }));
      mem.activeMs = 0; mem.firstAt = null;
    }
    return s;
  }

  /* ---------- Fasce di livello (levels.js) ----------
     Servono per il livello suggerito: la fascia di ogni schema, se c'è stato un aiuto e se la fascia
     era più alta di quella suggerita («forzata»). Se levels.js non c'è, i campi restano vuoti. */
  function L() { return LogicaLab.levels || null; }
  function appDef(id) { return (LogicaLab.apps || []).filter(a => a.id === id)[0] || null; }
  function fasciaOf(appId, level) {
    const lv = L(), a = appDef(appId);
    return lv && a ? lv.fasciaDiLivello(a, String(level || '').toLowerCase()) : null;
  }
  function esitiDi(entries, appId, fascia) {
    return entries.filter(e => e.app === appId && e.fascia === fascia)
      .map(e => ({ risolto: !!e.solved, senzaAiuti: !e.helped }));
  }
  /* La fascia suggerita per un'app, in base agli schemi già fatti in questa sessione: si parte da Base,
     si sale finché gli ultimi schemi vanno bene, e si scende di una se vanno male. */
  function fasciaSuggerita(entries, appId) {
    const lv = L();
    if (!lv) return null;
    let f = 'base';
    for (let i = 0; i < 3; i++) {
      const sug = lv.suggerimento(f, esitiDi(entries, appId, f));
      if (sug === 'su' && lv.successiva(f)) f = lv.successiva(f).id;
      else { if (sug === 'giu' && lv.precedente(f)) f = lv.precedente(f).id; break; }
    }
    return f;
  }
  function isForced(entries, appId, fascia) {
    const lv = L();
    if (!lv || !fascia) return false;
    const sug = fasciaSuggerita(entries, appId);
    if (lv.fascia(fascia).bloccata) return false;           // Maestro ha il suo patto, non è un livello «forzato»
    return !!sug && lv.fascia(fascia).ordine > lv.fascia(sug).ordine;
  }

  /* I conti di una prova, solo se la suite li passa (così «mancano» resta diverso da «zero»). */
  function conti(e) {
    const c = {};
    if (e.hints !== undefined) c.hints = Number(e.hints) || 0;
    if (e.errors !== undefined) c.errors = Number(e.errors) || 0;
    if (e.solution !== undefined) c.solution = !!e.solution;
    return c;
  }

  /* Registra una prova lasciata a metà (cambiata senza concluderla). Sta in un elenco a parte, `left`:
     non entra in conteggi, tessere, obiettivi e Traguardi. Non fa partire una sessione. e = { app, appTitle, level, hints?, errors? } */
  function leave(e) {
    const s = current() || (attivita() ? ensure() : null);   // in un'attività conta anche se è la prima cosa che si fa
    if (!s) return false;
    update(s.id, function (x) {
      (x.left = x.left || []).push(Object.assign(
        { app: e.app, appTitle: e.appTitle, level: e.level, fascia: fasciaOf(e.app, e.level), at: Date.now() }, conti(e)));
      x.lastActive = Date.now();
    });
    return true;
  }

  /* Registra uno schema concluso. e = { app, appTitle, level, solved, helped?, hints?, errors?, solution?, puzzle? } */
  function record(e) {
    const s = ensure();
    update(s.id, function (x, db) {
      const fascia = fasciaOf(e.app, e.level);
      x.entries.push({
        app: e.app, appTitle: e.appTitle, level: e.level, solved: !!e.solved, at: Date.now(),
        fascia: fascia, helped: !!e.helped, forced: isForced(x.entries, e.app, fascia)
      });
      Object.assign(x.entries[x.entries.length - 1], conti(e));
      if (e.puzzle) x.entries[x.entries.length - 1].puzzle = e.puzzle;     // lo schema, per poterla rifare
      segnaPortata(x);
      x.lastActive = Date.now();
      db.last = x.id;
    });
    notify();
  }

  /* La prova numero i (da 0) di una sessione, con lo schema se è stato conservato. */
  function entry(sid, i) {
    const s = find(readDb(), sid);
    const e = s && s.entries[i];
    return e ? { app: e.app, appTitle: e.appTitle, level: e.level, puzzle: e.puzzle || null, redone: !!e.redone } : null;
  }

  /* Rifatta con successo: resta un segno; esito, conteggi e Traguardi non cambiano. */
  function replayResult(sid, i) {
    update(sid, function (x) {
      if (!x.entries[i]) return;
      x.entries[i].redone = true;
      x.lastActive = Date.now();
    });
    notify();
  }

  function getName() {
    const s = current();
    return (s && s.name) || mem.name || '';
  }
  /* Chi si allena in questa scheda: { pair, names: [primo, secondo], name (il testo da scrivere), plural }. */
  function getWho() {
    const s = current();
    const w = s ? whoOf(s) : normWho(mem);
    return { pair: w.pair, names: w.names, name: displayOf(w), plural: isPair(w) };
  }
  /* Imposta chi si allena: w = { pair, names: [primo, secondo] }. Con id, vale per quella sessione.
     Scrivere un nome fa partire la sessione (come sempre); senza nomi e senza sessione non crea nulla. */
  function setWho(w, id) {
    w = normWho(w);
    if (id) return setDetails(id, { who: w });
    setMem(w);
    const s = mem.name.trim() ? ensure() : current();
    if (s) update(s.id, x => { applyWho(x, w); x.lastActive = Date.now(); });
    notify();              // la scheda della sessione e il pannello mostrano subito i nomi (anche se la sessione è appena nata)
    return !!s;
  }
  /* Vecchia forma, per un solo studente (resta valida per le altre suite). */
  function setName(name) { setWho({ pair: false, names: [name, ''] }); }

  /* ---------- Gestione delle sessioni (per i riquadri e i menu) ---------- */

  /* Inizia una sessione nuova in questa scheda. f = { who | name, title, color, intent, goal: { type: 'libera'|'schemi'|'minuti', n } }.
     Senza titolo se ne dà uno automatico. startedAt è il momento in cui si comincia. */
  function start(f) {
    f = f || {};
    pausaDiQuestaScheda();                         // in questa scheda una sola sessione alla volta: la precedente va in pausa e si può riprendere
    const w = f.who ? normWho(f.who) : (f.name ? normWho({ pair: false, names: [f.name, ''] }) : normWho(mem));
    const s = create(Object.assign(whoFields(w), {
      title: String(f.title || '').trim(), color: coloreValido(f.color), intent: normIntent(f.intent),
      goal: f.goal && f.goal.type ? { type: f.goal.type, n: f.goal.n } : { type: 'libera' },
      activeMs: 0
    }));
    setMem(w); mem.activeMs = 0; mem.firstAt = null;
    notify();
    return s.id;
  }

  /* La sessione attiva che questa scheda ha scelto (non quella di un'altra scheda) va in pausa; `tranne` = una sessione da lasciare com'è. */
  function pausaDiQuestaScheda(tranne) {
    const tid = tabId();
    const s = tid && find(readDb(), tid);
    if (s && s.id !== tranne && status(s) === 'attiva') pause(s.id);
  }

  /* Mette in pausa una sessione (default: quella di questa scheda). Esce dalla scheda e si riprende con switchTo().
     Il limite di 4 ore dall'ultima attività resta: la pausa non lo allunga (computer condivisi). false se non c'è, è conclusa o è già in pausa voluta. */
  function pause(id) {
    id = id || (current() || {}).id;
    let fatto = false;
    const s = id && update(id, function (x) {
      if (x.concludedAt || x.pausedAt) return;
      x.pausedAt = Date.now(); x.lastActive = x.pausedAt; fatto = true;
    });
    if (!s || !fatto) return false;
    if (tabId() === id) { setTab(null); clearMem(); }
    notify();
    return true;
  }

  /* Passa a un'altra sessione di questa scheda (la sessione attiva, se diversa, va in pausa); se era in pausa riprende da ora.
     Ogni pausa viene registrata in `pauses` ({ from, to, auto }): auto = la sessione era ferma da più di 40 minuti, non messa in pausa.
     false se non esiste o è conclusa. */
  function switchTo(id) {
    pausaDiQuestaScheda(id);
    const db = readDb();
    const s = find(db, id);
    if (!s || !delGruppo(s) || s.concludedAt) return false;
    const now = Date.now();
    if (s.pausedAt) { (s.pauses = s.pauses || []).push({ from: s.pausedAt, to: now, auto: false }); s.pausedAt = null; }
    else if (now - s.lastActive > PAUSE_MS) { (s.pauses = s.pauses || []).push({ from: s.lastActive, to: now, auto: true }); }
    s.lastActive = now;
    db.last = s.id;
    writeDb(db);
    setTab(s.id);
    notify();
    return true;
  }

  /* Conclude una sessione (default: quella di questa scheda). Resta consultabile per 4 ore, attestato compreso. */
  function conclude(id) {
    id = id || (current() || {}).id;
    const s = id && update(id, function (x) { x.concludedAt = Date.now(); x.lastActive = Date.now(); });
    if (s && tabId() === id) { setTab(null); clearMem(); }
    notify();
    return !!s;
  }

  /* Cancella subito una sessione (default: quella di questa scheda). */
  function remove(id) {
    id = id || tabId();
    if (!id) return;
    const db = readDb();
    db.sessions = db.sessions.filter(x => x.id !== id);
    if (db.last === id) db.last = null;
    writeDb(db);
    if (tabId() === id) setTab(null);
    notify();
  }

  /* Vecchio nome di remove(): chiude la sessione cancellando tutto, nome compreso. */
  function end() {
    remove(tabId() || (current() || {}).id);
    clearMem();
  }

  function markCertDownloaded(id) {
    id = id || (current() || {}).id;
    if (id) update(id, x => { x.certDownloaded = true; });
    notify();
  }

  /* Cambia nome (o chi si allena: who = { pair, names }), titolo, intenzione, colore e/o obiettivo di una sessione. f = { name?, who?, title?, intent?, color?, goal? }. Cambiare l'obiettivo lo rimette «da raggiungere». */
  /* Se la sessione ha un obiettivo e lo ha raggiunto, lo ricorda per sempre (serve per Maestro). */
  function segnaPortata(x) {
    if (x.goal && x.goal.type !== 'libera' && goalStatus(summarize(x)).reached) x.guidedDone = true;
  }
  function setDetails(id, f) {
    if (!id) return false;
    const s = update(id, function (x) {
      if (f.who) applyWho(x, normWho(f.who));
      else if (typeof f.name === 'string') applyWho(x, { pair: false, names: [f.name, whoOf(x).names[1]] });
      if (typeof f.title === 'string') {
        const t = f.title.trim();
        if (t && t !== x.title) { x.title = t; x.titleAuto = false; }    // il titolo non resta mai vuoto: se lo si svuota, resta quello di prima
      }
      if (f.intent !== undefined) x.intent = normIntent(f.intent);
      if (typeof f.color === 'string') x.color = coloreValido(f.color);
      if (f.goal && f.goal.type) {
        segnaPortata(x);                       // cambiare obiettivo (anche passando a libera) non cancella una sessione già portata a termine
        x.goal = { type: f.goal.type, n: f.goal.n }; x.goalSeen = false;
      }
    });
    if (s && (f.who || typeof f.name === 'string') && tabId() === id) setMem(whoOf(s));
    notify();
    return !!s;
  }
  function rename(id, name) { return setDetails(id, { name: name }); }

  /* Segna che il messaggio «obiettivo raggiunto» è già stato mostrato. */
  function markGoalSeen(id) {
    id = id || (current() || {}).id;
    if (id) update(id, x => { x.goalSeen = true; });
    notify();
  }

  /* Com'è messo l'obiettivo: { type, n, current, reached, text } (text vuoto se l'allenamento è libero). */
  function goalStatus(sum) {
    const g = (sum && sum.goal) || { type: 'libera' };
    if (g.type === 'schemi' && g.n > 0) {
      const cur = sum.total;
      /* Il nome dell'unità lo può cambiare la suite con LogicaLab.lessico.conta(n) → «5 sfide»; senza, «5 schemi». */
      const conta = LogicaLab.lessico && LogicaLab.lessico.conta ? LogicaLab.lessico.conta : (n => n + (n === 1 ? ' schema' : ' schemi'));
      return { type: g.type, n: g.n, current: cur, reached: cur >= g.n,
               text: Math.min(cur, g.n) + ' di ' + conta(g.n) };
    }
    if (g.type === 'minuti' && g.n > 0) {
      const cur = Math.floor(sum.activeMs / 60000);
      return { type: g.type, n: g.n, current: cur, reached: cur >= g.n,
               text: 'circa ' + Math.min(cur, g.n) + ' di ' + g.n + ' minuti' };
    }
    return { type: 'libera', n: 0, current: 0, reached: false, text: '' };
  }

  /* ---------- Riepiloghi ---------- */
  function summarize(s) {
    const byApp = {};
    s.entries.forEach(e => {
      const a = byApp[e.app] = byApp[e.app] || { app: e.app, title: e.appTitle, tried: 0, solved: 0, levels: {} };
      a.tried++;
      if (e.solved) a.solved++;
      a.levels[e.level] = (a.levels[e.level] || 0) + 1;
    });
    const apps = Object.keys(byApp).map(k => byApp[k]);
    return {
      id: s.id, activity: s.activity || null, name: s.name, pair: isPair(whoOf(s)), who: whoOf(s), title: s.title, titleAuto: !!s.titleAuto, intent: normIntent(s.intent), goal: s.goal, color: coloreValido(s.color),
      status: status(s), startedAt: s.startedAt, lastActive: s.lastActive,
      concludedAt: s.concludedAt, pausedAt: s.pausedAt || null, pauses: (s.pauses || []).slice(), expiresAt: s.lastActive + KEEP_MS, certDownloaded: !!s.certDownloaded, goalSeen: !!s.goalSeen,
      activeMs: s.activeMs,
      total: s.entries.length, solved: s.entries.filter(e => e.solved).length,
      apps: apps, single: apps.length === 1 ? apps[0] : null,
      lastApp: s.entries.length ? s.entries[s.entries.length - 1].app : '',
      path: s.entries.map(e => ({ app: e.app, appTitle: e.appTitle, level: e.level, fascia: e.fascia || '', solved: !!e.solved, helped: !!e.helped, canRedo: !!e.puzzle, redone: !!e.redone }))
    };
  }

  /* Riepilogo per pannello e attestato: la sessione di questa scheda (o quella indicata), null se non c'è. */
  function summary(id) {
    if (id) { const s = find(readDb(), id); return s ? summarize(s) : null; }
    const s = current();
    return s ? summarize(s) : null;
  }

  /* Tutte le sessioni sul dispositivo (anche in pausa o concluse), la più recente per prima. */
  function list() {
    const tid = tabId();
    return readDb().sessions.filter(delGruppo).sort((a, b) => b.lastActive - a.lastActive)
      .map(s => Object.assign(summarize(s), { inQuestaScheda: s.id === tid }));
  }

  /* ---------- Tempo di esercizio in linguaggio naturale, approssimato ---------- */
  function hoursText(n) { return n === 1 ? 'un\'ora' : n + ' ore'; }

  function approxText(ms) {
    const m = Math.round(ms / 60000);
    if (m < 5) return 'pochi minuti';
    if (m < 53) {
      const r = Math.round(m / 5) * 5;
      const d = m - r;
      return (d < 0 ? 'quasi ' : d > 0 ? 'poco più di ' : 'circa ') + r + ' minuti';
    }
    const h = Math.floor(m / 60), rem = m % 60;
    if (rem >= 53) return 'quasi ' + hoursText(h + 1);
    if (rem < 5) return 'circa ' + hoursText(h);
    if (rem < 15) return 'poco più di ' + hoursText(h);
    if (rem < 25) return 'circa ' + hoursText(h) + ' e un quarto';
    if (rem < 40) return 'circa ' + hoursText(h) + ' e mezza';
    return 'circa ' + hoursText(h) + ' e tre quarti';
  }

  function clockText(ts) {
    return new Date(ts).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  }

  /* ---------- Misura del tempo di esercizio ---------- */
  function noteInteraction() {
    const now = Date.now();
    if (!mem.firstAt || now - mem.lastInteraction > PAUSE_MS) mem.firstAt = now;
    mem.lastInteraction = now;
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev =>
    document.addEventListener(ev, noteInteraction, { passive: true }));

  setInterval(function () {
    if (document.hidden) return;
    const now = Date.now();
    if (now - mem.lastInteraction > ACTIVE_WINDOW_MS) return;
    const s = current();
    if (s) {
      update(s.id, function (x) { x.activeMs += TICK_MS; x.lastActive = now; });
      mem.activeMs = 0; mem.firstAt = null;
    }
    else { mem.activeMs += TICK_MS; }
  }, TICK_MS);

  /* ---------- Pannello «La mia sessione» ---------- */
  /* L'interfaccia sta in session-ui.js (da caricare prima delle app). */
  function mountPanel(el) { return LogicaLab.sessionUI.mountPanel(el); }

  /* Traguardi di una sessione (calcolati dagli schemi, mai cancellati: gli schemi registrati restano):
     in una fascia di un'app si ottiene il Traguardo quando, su una finestra di schemi consecutivi
     (levels.SOGLIE: 5), almeno 4 sono risolti senza aiuti. [{ app, appTitle, fascia, fasciaNome, at }] in ordine di tempo. */
  function traguardiDi(entries) {
    const lv = L();
    if (!lv) return [];
    const so = lv.SOGLIE, out = [];
    const chiavi = {};
    entries.forEach(function (e) { if (e.fascia && lv.fascia(e.fascia)) chiavi[e.app + '|' + e.fascia] = [e.app, e.fascia]; });
    Object.keys(chiavi).forEach(function (k) {
      const app = chiavi[k][0], fascia = chiavi[k][1];
      const lista = entries.filter(e => e.app === app && e.fascia === fascia);
      for (let i = so.finestra - 1; i < lista.length; i++) {
        const w = lista.slice(i - so.finestra + 1, i + 1);
        if (w.filter(e => e.solved && !e.helped).length >= so.perSalire) {
          out.push({ app: app, appTitle: lista[i].appTitle, fascia: fascia, fasciaNome: lv.fascia(fascia).nome, at: lista[i].at });
          break;
        }
      }
    });
    return out.sort((a, b) => a.at - b.at);
  }
  function traguardi(id) {
    const x = id ? find(readDb(), id) : current();
    return x ? traguardiDi(x.entries) : [];
  }

  /* Che cosa manca per entrare in Maestro in un'app (lista vuota = si può entrare):
     una sessione guidata con l'obiettivo raggiunto (su questo dispositivo), abbastanza schemi Avanzato risolti
     in quell'app, e un obiettivo scelto nella sessione di questa scheda. */
  function maestroMancano(appId) {
    const lv = L();
    if (!lv) return [];
    const db = readDb();
    let guidata = false, avanzati = 0;
    db.sessions.filter(delGruppo).forEach(function (x) {
      if (x.guidedDone || (x.goal && x.goal.type !== 'libera' && goalStatus(summarize(x)).reached)) guidata = true;
      avanzati += x.entries.filter(e => e.app === appId && e.fascia === 'avanzato' && e.solved).length;
    });
    const cur = current();
    return lv.maestroMancano({
      sessioneGuidataConclusa: guidata, avanzatiRisolti: avanzati,
      obiettivoAccettato: !!(cur && cur.goal && cur.goal.type !== 'libera')
    });
  }

  /* Il tono dei messaggi: guidata se la sessione ha un obiettivo, libera se è «libera». Non si perde nulla. */
  function tone(id) {
    const x = summary(id);
    return x && x.goal && x.goal.type === 'libera' ? 'libera' : (x ? 'guidata' : 'libera');
  }

  /* Dove sei in un'app, in questa sessione (o in quella indicata):
     { fascia (dell'ultimo schema), suggerita, suggerimento ('su' | 'giu' | null), esiti, forzato (ultimo schema) } */
  function levelInfo(appId, id) {
    const lv = L();
    const db = readDb();
    const x = id ? find(db, id) : current();
    const entries = x ? x.entries.filter(e => e.app === appId) : [];
    const ultimo = entries.length ? entries[entries.length - 1] : null;
    const fascia = ultimo ? ultimo.fascia || null : null;
    const esiti = fascia ? esitiDi(entries, appId, fascia) : [];
    return {
      fascia: fascia,
      suggerita: lv ? fasciaSuggerita(entries, appId) : null,
      suggerimento: lv && fascia ? lv.suggerimento(fascia, esiti) : null,
      esiti: esiti,
      forzato: !!(ultimo && ultimo.forced)
    };
  }

  /* Prima di iniziare uno schema: scegliere questo livello sarebbe «forzare»? { fascia, suggerita, forzato } */
  function levelCheck(appId, levelName, id) {
    const db = readDb();
    const x = id ? find(db, id) : current();
    const entries = x ? x.entries.filter(e => e.app === appId) : [];
    const fascia = fasciaOf(appId, levelName);
    return { fascia: fascia, suggerita: fasciaSuggerita(entries, appId), forzato: isForced(entries, appId, fascia) };
  }

  return { colori: COLORI, maestroMancano, traguardi, levelInfo, levelCheck, tone, current, record, leave, entry, replayResult, getName, setName, getWho, setWho, end, summary, approxText, clockText, mountPanel,
           start, pause, switchTo, conclude, remove, markCertDownloaded, list,
           setDetails, rename, markGoalSeen, goalStatus, peekTitle };
})();
