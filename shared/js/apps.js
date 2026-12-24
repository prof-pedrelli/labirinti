/* Labirinti – registro delle app: lo leggono la pagina iniziale, l'intestazione e la scheda del grado di difficoltà.
   I campi sono quelli di Logica Lab (shared/js/apps.js): `gruppo`, `livello` (ordine nel gruppo), `fasce` (i quattro gradi).
   Il nome LogicaLab è quello del codice comune alle suite: non compare nelle pagine. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.gruppi = [
  { id: 'percorrere', titolo: 'Percorrere', descrizione: 'Trova la strada giusta in un labirinto visto dall\'alto.', ordine: 1 },
  { id: 'spiegare', titolo: 'Spiegare', descrizione: 'Descrivi una strada così bene che un robot la possa seguire.', ordine: 2 },
  { id: 'costruire', titolo: 'Costruire', descrizione: 'Trasforma un labirinto in una mappa di punti e linee, poi costruiscine uno tuo.', ordine: 3 }
];

LogicaLab.apps = [
  {
    id: 'trova-la-strada',
    gruppo: 'percorrere',
    livello: 1,
    title: 'Trova la strada',
    description: 'Traccia il percorso dall\'entrata all\'uscita. Se sbagli ramo, torna indietro e provane un altro.',
    icon: '🧭',
    fasce: {
      base: {
        livello: 'passeggiata', significato: 'Labirinto piccolo, 6 × 6',
        dettagli: ['C\'è una sola strada dall\'entrata all\'uscita.', 'I bivi sono pochi e i vicoli ciechi sono corti.']
      },
      intermedio: {
        livello: 'sfida', significato: 'Labirinto 9 × 9',
        dettagli: ['C\'è una sola strada dall\'entrata all\'uscita.', 'I bivi sono di più e alcuni vicoli ciechi sono lunghi: segnare i bivi aiuta.']
      },
      avanzato: {
        livello: 'impresa', significato: 'Labirinto 10 × 10 con una tappa',
        dettagli: ['Ci sono più strade verso l\'uscita, ma una sola passa dalla tappa.', 'La strada non può ripassare sulla stessa casella.']
      },
      maestro: {
        livello: 'leggenda', significato: 'Labirinto 12 × 12 con tre tappe',
        dettagli: ['Le strade verso l\'uscita sono molte, ma una sola tocca tutte e tre le tappe.', 'La strada non può ripassare sulla stessa casella.', 'Ci vogliono pazienza e metodo; puoi sempre chiedere un aiuto.']
      }
    },
    path: 'apps/trova-la-strada/index.html',
    status: 'ready'
  },
  {
    id: 'la-strada-piu-corta',
    gruppo: 'percorrere',
    livello: 2,
    title: 'La strada più corta',
    description: 'All\'uscita si arriva per più strade. Confrontale, trova la più corta e spiega perché lo è.',
    icon: '📏',
    fasce: {
      base: {
        livello: 'passeggiata', significato: 'Labirinto 5 × 5, da 2 a 4 strade',
        dettagli: ['Le strade sono poche: puoi trovarle tutte e contare i passi.']
      },
      intermedio: {
        livello: 'sfida', significato: 'Labirinto 7 × 7, da 5 a 12 strade',
        dettagli: ['Trovarle tutte è lungo: conviene confrontare solo i tratti in cui due strade si separano.']
      },
      avanzato: {
        livello: 'impresa', significato: 'Labirinto 9 × 9, l\'occhio inganna',
        dettagli: ['Le strade sono da 8 a 20.', 'Almeno a un bivio la strada più corta si allontana dall\'uscita, mentre un\'altra ci si avvicina.']
      },
      maestro: {
        livello: 'leggenda', significato: 'Labirinto 10 × 10 con il fango',
        dettagli: ['Entrare in una casella di fango vale 3 passi.', 'La strada con meno caselle non è quella con meno passi.', 'Ci vogliono pazienza e metodo; puoi sempre chiedere un aiuto.']
      }
    },
    path: 'apps/la-strada-piu-corta/index.html',
    status: 'ready'
  },
  {
    id: 'guida-il-robot',
    gruppo: 'spiegare',
    livello: 1,
    title: 'Guida il robot',
    description: 'Scrivi le istruzioni per far uscire il robot dal labirinto, poi guardalo mentre le esegue.',
    icon: '🤖',
    fasce: {
      base: {
        livello: 'passeggiata', significato: 'Labirinto 5 × 5, tre istruzioni',
        dettagli: ['Si usano «Avanti», «Gira a sinistra» e «Gira a destra».', 'La strada è corta e puoi scrivere quante istruzioni vuoi.']
      },
      intermedio: {
        livello: 'sfida', significato: 'Labirinto 6 × 6, con «Ripeti»',
        dettagli: ['La strada è più lunga e ha più curve.', 'C\'è anche «Ripeti»: puoi usarlo per scrivere meno istruzioni, ma non è obbligatorio.']
      },
      avanzato: {
        livello: 'impresa', significato: 'Labirinto 7 × 7, spazio limitato',
        dettagli: ['Il programma ha uno spazio limitato: scrivere tutte le istruzioni una per una non basta.', 'Cerca il pezzo di strada che si ripete e usa «Ripeti».']
      },
      maestro: {
        livello: 'leggenda', significato: 'Labirinto 8 × 8 con una batteria',
        dettagli: ['Prima di uscire il robot deve prendere la batteria, che sta fuori strada.', 'Lo spazio è limitato e i pezzi che si ripetono sono più di uno.', 'Ci vogliono pazienza e metodo; puoi sempre chiedere un aiuto.']
      }
    },
    path: 'apps/guida-il-robot/index.html',
    status: 'ready'
  },
  {
    id: 'trova-gli-errori',
    gruppo: 'spiegare',
    livello: 2,
    title: 'Trova gli errori',
    description: 'Il programma del robot è già scritto, ma qualcosa non va. Leggilo, provalo e correggilo.',
    icon: '🔎',
    fasce: {
      base: {
        livello: 'passeggiata', significato: 'Labirinto 5 × 5, un errore',
        dettagli: ['Una sola istruzione è sbagliata: trovala e cambiala.', 'Puoi guardare il robot un passo alla volta quante volte vuoi.']
      },
      intermedio: {
        livello: 'sfida', significato: 'Labirinto 6 × 6, due errori',
        dettagli: ['Un\'istruzione può essere sbagliata, mancare o essere di troppo.', 'Il secondo errore spesso si vede solo dopo avere corretto il primo.']
      },
      avanzato: {
        livello: 'impresa', significato: 'Labirinto 7 × 7, due errori e «Ripeti»',
        dettagli: ['Il programma usa «Ripeti»: un errore dentro il gruppo torna a ogni ripetizione.', 'Può essere sbagliato anche il numero di volte.']
      },
      maestro: {
        livello: 'leggenda', significato: 'Labirinto 8 × 8, tre errori e una batteria',
        dettagli: ['Prima di uscire il robot deve prendere la batteria, che sta fuori strada.', 'Il programma è lungo, con più gruppi, e i tre errori sono di tipo diverso.', 'Ci vogliono pazienza e metodo; puoi sempre chiedere un aiuto.']
      }
    },
    path: 'apps/trova-gli-errori/index.html',
    status: 'ready'
  },
  {
    id: 'dal-labirinto-alla-mappa',
    gruppo: 'costruire',
    livello: 1,
    title: 'Dal labirinto alla mappa',
    description: 'Tieni solo i punti che contano, collegali tra loro e usa la mappa che hai costruito.',
    icon: '🗺️',
    fasce: {
      base: {
        livello: 'passeggiata', significato: 'Labirinto 5 × 5, da 6 a 9 punti',
        dettagli: ['I punti da trovare sono pochi.', 'Quando un collegamento è giusto, il suo corridoio si colora nel labirinto.']
      },
      intermedio: {
        livello: 'sfida', significato: 'Labirinto 6 × 6, da 10 a 13 punti',
        dettagli: ['I punti sono di più e i corridoi non si colorano: segui ogni corridoio fino al punto successivo.']
      },
      avanzato: {
        livello: 'impresa', significato: 'Labirinto 7 × 7 con giri chiusi',
        dettagli: ['Sulla mappa ci sono dei giri chiusi: all\'uscita si arriva per più vie.', 'Alla fine cerchi la via con meno collegamenti.']
      },
      maestro: {
        livello: 'leggenda', significato: 'Labirinto 8 × 8, la mappa cambia forma',
        dettagli: ['I punti sono da 13 a 18, con più giri chiusi.', 'Alla fine riconosci tre punti nella stessa mappa disegnata in un altro modo.', 'Ci vogliono pazienza e metodo; puoi sempre chiedere un aiuto.']
      }
    },
    path: 'apps/dal-labirinto-alla-mappa/index.html',
    status: 'ready'
  },
  {
    id: 'costruisci-il-labirinto',
    gruppo: 'costruire',
    livello: 2,
    title: 'Costruisci il labirinto',
    description: 'Metti i muri in una griglia quasi vuota e crea un labirinto che rispetti tutte le richieste.',
    icon: '🧱',
    fasce: {
      base: {
        livello: 'passeggiata', significato: 'Griglia 5 × 5, due richieste',
        dettagli: ['Si deve arrivare a ogni casella e non ci devono essere giri chiusi.', 'Le caselle da sistemare sono colorate e si aggiornano a ogni muro.']
      },
      intermedio: {
        livello: 'sfida', significato: 'Griglia 6 × 6, strada su misura',
        dettagli: ['Anche la lunghezza della strada dall\'entrata all\'uscita è decisa.', 'Le caselle non si colorano: controlli tu quando pensi di avere finito.']
      },
      avanzato: {
        livello: 'impresa', significato: 'Griglia 6 × 6, anche i vicoli ciechi',
        dettagli: ['Sono decisi sia la lunghezza della strada sia il numero di vicoli ciechi.', 'I muri già messi sono di meno: spostarne uno può cambiare due cose insieme.']
      },
      maestro: {
        livello: 'leggenda', significato: 'Griglia 7 × 7, due strade diverse',
        dettagli: ['Ci deve essere un solo giro chiuso, che crea due strade di lunghezza decisa.', 'È deciso anche il numero di vicoli ciechi.', 'Ci vogliono pazienza e metodo; puoi sempre chiedere un aiuto.']
      }
    },
    path: 'apps/costruisci-il-labirinto/index.html',
    status: 'ready'
  }
];

/* In Labirinti il tempo non si misura: la voce «Mostra il tempo» delle impostazioni comuni non serve. */
LogicaLab.settings.GLOBAL_FIELDS.filter(f => f.id === 'showTimer').forEach(f => { f.when = () => false; });
