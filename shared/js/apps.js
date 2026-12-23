/* Labirinti – registro delle app: lo leggono la pagina iniziale, l'intestazione e la scheda del grado di difficoltà.
   I campi sono quelli di Logica Lab (shared/js/apps.js): `gruppo`, `livello` (ordine nel gruppo), `fasce` (i quattro gradi).
   Il nome LogicaLab è quello del codice comune alle suite: non compare nelle pagine. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.gruppi = [
  { id: 'percorrere', titolo: 'Percorrere', descrizione: 'Trova la strada giusta in un labirinto visto dall\'alto.', ordine: 1 },
  { id: 'spiegare', titolo: 'Spiegare', descrizione: 'Descrivi una strada così bene che un robot la possa seguire.', ordine: 2 }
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
  }
];

/* In Labirinti il tempo non si misura: la voce «Mostra il tempo» delle impostazioni comuni non serve. */
LogicaLab.settings.GLOBAL_FIELDS.filter(f => f.id === 'showTimer').forEach(f => { f.when = () => false; });
