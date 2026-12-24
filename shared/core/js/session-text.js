/* FILE COPIATO DA LOGICA LAB (shared/js/session-text.js) con tools/aggiorna-da-logica-lab.js: non modificarlo qui. */
/* Logica Lab – i testi della scheda «Il mio allenamento di oggi» (shared/js/session-ui.js).
   Tutti i testi stanno qui, in due voci: `uno` (si dà del «tu», un solo studente) e `coppia` (si dà del «voi»).
   Per cambiare una frase basta cambiarla qui: non serve toccare il resto del codice.
   Voce di fondo: il «bot gentile» della suite. Niente voti, niente giudizi, niente tempo che corre.
   La voce al plurale vale appena si sceglie «Una coppia» (anche prima di aver scritto i nomi). */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.sessionText = (function () {
  /* Bottoni rapidi dei due modi con un numero. Il campo «oppure scrivi tu» copre ogni altro valore. */
  const PRESET_SFIDE = [10, 20, 30, 40, 50];
  const PRESET_MINUTI = [10, 20, 30, 40];

  /* Che cosa voglio allenare. L'id è quello che la sessione ricorda (intent.id); 'mia' è la frase libera.
     Sono infiniti: dopo «Voglio» / «Vogliamo» si leggono di seguito. */
  const INTENTI = [
    { id: 'i1', uno: 'Ragionare con calma prima di toccare.', coppia: 'Ragionare con calma prima di toccare.' },
    { id: 'i2', uno: 'Provare un grado di difficoltà nuovo.', coppia: 'Provare un grado di difficoltà nuovo.' },
    { id: 'i3', uno: 'Consolidare ciò che so già fare.', coppia: 'Consolidare ciò che sappiamo già fare.' },
    { id: 'i4', uno: 'Usare bene l\u2019aiuto, quando serve.', coppia: 'Usare bene l\u2019aiuto, quando serve.' },
    { id: 'i5', uno: 'Capire dai miei errori.', coppia: 'Capire dai nostri errori.' },
    { id: 'i6', uno: 'Non arrendermi davanti a una prova difficile.', coppia: 'Non arrenderci davanti a una prova difficile.' },
    { id: 'strada', uno: 'Decidere strada facendo.', coppia: 'Decidere strada facendo.' }
  ];

  const uno = {
    cardTitle: 'Il mio allenamento di oggi',
    cardSub: 'Fermati un momento: qui decidi tu come ti alleni.',
    tabs: ['Come ci alleniamo', 'Chi si allena', 'Cosa voglio allenare', 'Come mi voglio allenare', 'Il mio allenamento'],
    tabsLabel: 'Passi della scheda',
    visited: ' (già vista)',

    senso: {
      title: 'Qui ti alleni tu.',
      lead: 'Prima di cominciare, quattro idee su come funziona questo posto.',
      idee: [
        { t: 'Decidi tu.', d: 'Scegli che cosa allenare e per quanto. Troverai dei suggerimenti, ma l\u2019ultima parola è tua.' },
        { t: 'Sbagliare fa parte dell\u2019allenamento.', d: 'Un errore ti mostra dove guardare. Non ci sono voti, punteggi o vite da perdere.' },
        { t: 'Il tempo non corre.', d: 'Prenditi quello che ti serve. Se ti blocchi puoi chiedere un aiuto: saperlo usare bene è parte dell\u2019allenamento.' },
        { t: 'Alla fine c\u2019è il tuo Resoconto.', d: 'Dice che cosa hai fatto, senza voti. Lo porti via tu.' }
      ]
    },

    chi: {
      title: 'Chi si allena oggi?',
      leads: ['Scrivi il tuo nome, così il Resoconto sarà tuo.', 'Se preferisci, puoi lasciare vuoto.'],
      help: 'I nomi restano solo su questo computer e si cancellano da soli dopo circa quattro ore dall\u2019ultima attività.'
    },

    cosa: {
      title: 'Che cosa voglio allenare oggi?',
      leads: ['Scegli la frase che ti assomiglia di più, oppure scrivine una tua. Ti resterà accanto mentre ti alleni.',
              'Non devi scegliere per forza: puoi anche decidere strada facendo.'],
      miaTitolo: 'Oppure scrivi tu',
      miaPrefisso: 'Oggi voglio',
      miaAria: 'Oggi voglio\u2026',
      miaEsempio: 'per esempio: guardare tutto lo schema prima di decidere'
    },

    come: {
      title: 'Come mi voglio allenare oggi?',
      leads: ['Scegli il modo che preferisci: sono tutti allenamento, nessuno vale più degli altri.', 'Lo puoi cambiare quando vuoi.'],
      libera: { t: 'Allenamento libero', d: 'Faccio le prove che voglio, finché voglio.' },
      sfide: { t: 'Allenamento per numero di prove', d: 'Scelgo quante prove fare.', gruppo: 'Quante prove', aria: n => n + ' prove' },
      tempo: { t: 'Allenamento a tempo', d: 'Scelgo per quanto tempo allenarmi. È solo una guida: non c\u2019è nessun conto alla rovescia.',
               gruppo: 'Quanti minuti', unita: 'minuti', aria: n => n + ' minuti' },
      punti: { t: 'Allenamento a punti', tag: 'In preparazione', d: 'Sarà disponibile più avanti.' },
      altro: 'oppure scrivi tu'
    },

    riepilogo: {
      title: 'Ecco il mio allenamento di oggi.',
      lead: 'Rileggilo con calma. Se qualcosa non ti convince, cambialo: è tuo.',
      big: 'Oggi mi alleno.',
      chi: 'Chi', voglio: 'Voglio', alleno: 'Mi alleno', cambia: 'Cambia',
      chiVuoto: 'senza nome (lo puoi scrivere quando vuoi)',
      daScegliere: '(ancora da scegliere)',
      libera: 'liberamente.',
      sfide: n => 'per ' + n + (n === 1 ? ' prova.' : ' prove.'),
      tempo: n => 'per circa ' + n + ' minuti.',
      chiusura: 'Quando avrai finito, ti aiuterò a raccontare come è andata.',
      pausaAvviso: t => '«' + t + '» va in pausa: la ritrovi in «Tutte le sessioni» e la riprendi quando vuoi.',
      tua: 'Rendila tua',
      tuaHelp: 'Un titolo e un colore, se ti va.',
      titolo: 'Titolo',
      titoloAiuto: 'Se non ne scrivi uno, resta questo.',
      colore: 'Colore del mio allenamento'
    },

    piede: {
      annulla: 'Annulla', indietro: 'Indietro', avanti: 'Avanti', comincia: 'Comincio', salva: 'Salva',
      manca: 'Manca ancora una scelta: come ti vuoi allenare.',
      hint: 'Per cominciare manca una scelta: come ti vuoi allenare.'
    },

    fascia: { oggiVoglio: 'Oggi voglio: ' },

    /* La tessera colorata a sinistra e le due zone sotto: «l'allenamento» (modifica, concludi) e il «mondo reale» (resoconto, tutte le sessioni). */
    tessera: {
      iniziata: ora => 'Iniziata alle ' + ora,
      libero: 'Le prove che voglio, finché voglio.',
      guidaTempo: n => n + (n === 1 ? ' minuto' : ' minuti') + ', come guida',
      modifica: 'Modifica sessione',
      pausa: 'Metti in pausa',
      concludi: 'Concludi sessione',
      fuori: 'Fuori dall\u2019allenamento',
      resoconto: 'Resoconto',
      tutte: n => n > 0 ? 'Tutte le sessioni (' + n + ')' : 'Tutte le sessioni'
    },

    /* «Concludi sessione»: una domanda breve; il resoconto non è obbligatorio e si può avere dopo. */
    concludi: {
      titolo: 'Concludere la sessione?',
      domanda: ora => 'Hai finito per oggi? Concludendola, la sessione si chiude e non si può più riprendere. Il resoconto resta disponibile fino alle ' + ora + ', poi la sessione si cancella.',
      si: 'Concludi la sessione',
      no: 'Non ancora',
      domandaLezione: 'Hai finito questa sessione? Concludendola, si chiude e non si può più riprendere. L\u2019attività della lezione continua.',
      fattoLezione: 'Bel lavoro. Il resoconto resta disponibile finché l\u2019attività non è conclusa.',
      fattoTitolo: 'Sessione conclusa.',
      fatto: ora => 'Bel lavoro. Il resoconto resta disponibile fino alle ' + ora + '.',
      vedi: 'Vedi il resoconto',
      chiudi: 'Chiudi'
    },

    /* Il pulsante «Tutte le sessioni» apre questo elenco. */
    tutte: {
      titolo: 'Tutte le sessioni',
      nessuna: 'Non ci sono sessioni su questo dispositivo.',
      scambio: t => 'Riprendendo un\u2019altra sessione, «' + t + '» va in pausa.',
      pausaDalle: ora => 'in pausa dalle ' + ora,
      nuova: 'Nuova sessione',
      notaLezione: 'Sono le sessioni di questa lezione: prima di lasciare il posto usa \u00abConcludi attività\u00bb, in alto.',
      nota: 'Le sessioni si cancellano da sole 4 ore dopo l\u2019ultima attività. Se più persone usano questo computer, scarica il resoconto e concludi la sessione prima di lasciare il posto.'
    }
  };

  const coppia = {
    cardTitle: 'Il nostro allenamento di oggi',
    cardSub: 'Fermatevi un momento: qui decidete voi come vi allenate.',
    tabs: ['Come ci alleniamo', 'Chi si allena', 'Cosa vogliamo allenare', 'Come ci vogliamo allenare', 'Il nostro allenamento'],
    tabsLabel: 'Passi della scheda',
    visited: ' (già vista)',

    senso: {
      title: 'Qui vi allenate voi.',
      lead: 'Prima di cominciare, quattro idee su come funziona questo posto.',
      idee: [
        { t: 'Decidete voi.', d: 'Scegliete che cosa allenare e per quanto. Troverete dei suggerimenti, ma l\u2019ultima parola è vostra.' },
        { t: 'Sbagliare fa parte dell\u2019allenamento.', d: 'Un errore vi mostra dove guardare. Non ci sono voti, punteggi o vite da perdere.' },
        { t: 'Il tempo non corre.', d: 'Prendetevi quello che vi serve. Se vi bloccate potete chiedere un aiuto: saperlo usare bene è parte dell\u2019allenamento.' },
        { t: 'Alla fine c\u2019è il vostro Resoconto.', d: 'Dice che cosa avete fatto, senza voti. Lo portate via voi.' }
      ]
    },

    chi: {
      title: 'Chi si allena oggi?',
      leads: ['Scrivete i vostri nomi, così il Resoconto sarà vostro.', 'Se preferite, potete lasciare vuoto.'],
      help: uno.chi.help
    },

    cosa: {
      title: 'Che cosa vogliamo allenare oggi?',
      leads: ['Scegliete la frase che vi assomiglia di più, oppure scrivetene una vostra. Vi resterà accanto mentre vi allenate.',
              'Non dovete scegliere per forza: potete anche decidere strada facendo.'],
      miaTitolo: 'Oppure scrivete voi',
      miaPrefisso: 'Oggi vogliamo',
      miaAria: 'Oggi vogliamo\u2026',
      miaEsempio: uno.cosa.miaEsempio
    },

    come: {
      title: 'Come ci vogliamo allenare oggi?',
      leads: ['Scegliete il modo che preferite: sono tutti allenamento, nessuno vale più degli altri.', 'Lo potete cambiare quando volete.'],
      libera: { t: 'Allenamento libero', d: 'Facciamo le prove che vogliamo, finché vogliamo.' },
      sfide: { t: 'Allenamento per numero di prove', d: 'Scegliamo quante prove fare.', gruppo: 'Quante prove', aria: n => n + ' prove' },
      tempo: { t: 'Allenamento a tempo', d: 'Scegliamo per quanto tempo allenarci. È solo una guida: non c\u2019è nessun conto alla rovescia.',
               gruppo: 'Quanti minuti', unita: 'minuti', aria: n => n + ' minuti' },
      punti: { t: 'Allenamento a punti', tag: 'In preparazione', d: 'Sarà disponibile più avanti.' },
      altro: 'oppure scrivete voi'
    },

    riepilogo: {
      title: 'Ecco il nostro allenamento di oggi.',
      lead: 'Rileggetelo con calma. Se qualcosa non vi convince, cambiatelo: è vostro.',
      big: 'Oggi ci alleniamo.',
      chi: 'Chi', voglio: 'Vogliamo', alleno: 'Ci alleniamo', cambia: 'Cambia',
      chiVuoto: 'senza nomi (potete scriverli quando volete)',
      daScegliere: '(ancora da scegliere)',
      libera: 'liberamente.',
      sfide: uno.riepilogo.sfide,
      tempo: uno.riepilogo.tempo,
      chiusura: 'Quando avrete finito, vi aiuterò a raccontare come è andata.',
      pausaAvviso: t => '«' + t + '» va in pausa: la ritrovate in «Tutte le sessioni» e la riprendete quando volete.',
      tua: 'Rendetela vostra',
      tuaHelp: 'Un titolo e un colore, se vi va.',
      titolo: 'Titolo',
      titoloAiuto: 'Se non ne scrivete uno, resta questo.',
      colore: 'Colore del nostro allenamento'
    },

    piede: {
      annulla: 'Annulla', indietro: 'Indietro', avanti: 'Avanti', comincia: 'Cominciamo', salva: 'Salva',
      manca: 'Manca ancora una scelta: come vi volete allenare.',
      hint: 'Per cominciare manca una scelta: come vi volete allenare.'
    },

    fascia: { oggiVoglio: 'Oggi vogliamo: ' },

    /* La tessera colorata a sinistra e le due zone sotto: «l'allenamento» (modifica, concludi) e il «mondo reale» (resoconto, tutte le sessioni). */
    tessera: {
      iniziata: ora => 'Iniziata alle ' + ora,
      libero: 'Le prove che vogliamo, finché vogliamo.',
      guidaTempo: n => n + (n === 1 ? ' minuto' : ' minuti') + ', come guida',
      modifica: 'Modifica sessione',
      pausa: 'Metti in pausa',
      concludi: 'Concludi sessione',
      fuori: 'Fuori dall\u2019allenamento',
      resoconto: 'Resoconto',
      tutte: n => n > 0 ? 'Tutte le sessioni (' + n + ')' : 'Tutte le sessioni'
    },

    /* «Concludi sessione»: una domanda breve; il resoconto non è obbligatorio e si può avere dopo. */
    concludi: {
      titolo: 'Concludere la sessione?',
      domanda: ora => 'Avete finito per oggi? Concludendola, la sessione si chiude e non si può più riprendere. Il resoconto resta disponibile fino alle ' + ora + ', poi la sessione si cancella.',
      si: 'Concludi la sessione',
      no: 'Non ancora',
      domandaLezione: 'Avete finito questa sessione? Concludendola, si chiude e non si può più riprendere. L\u2019attività della lezione continua.',
      fattoLezione: 'Bel lavoro, a tutti e due. Il resoconto resta disponibile finché l\u2019attività non è conclusa.',
      fattoTitolo: 'Sessione conclusa.',
      fatto: ora => 'Bel lavoro, a tutti e due. Il resoconto resta disponibile fino alle ' + ora + '.',
      vedi: 'Vedi il resoconto',
      chiudi: 'Chiudi'
    },

    /* Il pulsante «Tutte le sessioni» apre questo elenco. */
    tutte: {
      titolo: 'Tutte le sessioni',
      nessuna: 'Non ci sono sessioni su questo dispositivo.',
      scambio: t => 'Riprendendo un\u2019altra sessione, «' + t + '» va in pausa.',
      pausaDalle: ora => 'in pausa dalle ' + ora,
      nuova: 'Nuova sessione',
      notaLezione: 'Sono le sessioni di questa lezione: prima di lasciare il posto usate \u00abConcludi attività\u00bb, in alto.',
      nota: 'Le sessioni si cancellano da sole 4 ore dopo l\u2019ultima attività. Se più persone usano questo computer, scarica il resoconto e concludi la sessione prima di lasciare il posto.'
    }
  };

  /* I testi nella voce giusta. `pair` = true quando si è scelto «Una coppia». */
  function t(pair) { return pair ? coppia : uno; }

  /* La frase dell'intenzione, per la scheda e per la fascia a sinistra.
     intent = { id, free } come lo conserva la sessione. Con { minuscola: true } e/o { senzaPunto: true } si adatta alla riga
     in cui viene letta di seguito a «Voglio» o a «Oggi voglio:». Senza intenzione: ''. */
  function intentText(intent, pair, opt) {
    opt = opt || {};
    if (!intent || !intent.id) return '';
    let s;
    if (intent.id === 'mia') s = String(intent.free || '').trim();
    else { const f = INTENTI.filter(x => x.id === intent.id)[0]; s = f ? (pair ? f.coppia : f.uno) : ''; }
    if (!s) return '';
    if (opt.minuscola && intent.id !== 'mia') s = s.charAt(0).toLowerCase() + s.slice(1);
    if (opt.senzaPunto) s = s.replace(/[.\s]+$/, '');
    return s;
  }
  /* «Oggi voglio: ragionare con calma prima di toccare» (o ''): la riga nella fascia a sinistra. */
  function intentLine(intent, pair) {
    const s = intentText(intent, pair, { minuscola: true, senzaPunto: true });
    return s ? t(pair).fascia.oggiVoglio + s : '';
  }

  /* Come si chiama la sessione nei testi: «Sessione Chiaro di Luna». Il titolo automatico («Allenamento 1 di oggi 21/12») si legge
     già da solo, quindi resta com'è. sum = riepilogo della sessione (title, titleAuto). Senza titolo: ''. */
  function titleLabel(sum) {
    const tt = String((sum && sum.title) || '').trim();
    if (!tt) return '';
    return sum.titleAuto ? tt : 'Sessione ' + tt;
  }

  /* Le parole che il nucleo comune (session.js, tiles-core.js, messages.js) legge da qui: in Logica Lab ciò che si conta è la «sfida»
     (un esercizio da fare); lo «schema» resta il disegno che si ha davanti. Senza questo oggetto (come in Circuiti) il nucleo dice «schema/schemi». */
  LogicaLab.lessico = {
    conta: n => n + (n === 1 ? ' prova' : ' prove'),
    fatte: n => n + (n === 1 ? ' prova fatta' : ' prove fatte'),
    messaggi: {
      'suggerisci-su': {
        guidata: 'Le ultime prove di {fascia} ti sono andate bene. Ti va di provare {prossima}?',
        libera:  'Le ultime prove di {fascia} sono andate bene. Se vuoi, c\u2019è anche {prossima}.'
      },
      'maestro-benvenuto': {
        guidata: 'Benvenuto nella Leggenda! Qui ti aspettano prove più grandi e più impegnative: prenditi tutto il tempo che ti serve.',
        libera:  'Benvenuto nella Leggenda: prove più grandi e impegnative. Nessuna fretta.'
      }
    },
    elementi: { 'schemi-avanzato': 'risolvere qualche prova in più al grado di difficoltà Impresa' }
  };

  return { PRESET_SFIDE, PRESET_MINUTI, INTENTI, t, intentText, intentLine, titleLabel };
})();
