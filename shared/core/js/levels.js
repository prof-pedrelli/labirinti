/* FILE COPIATO DA LOGICA LAB (shared/js/levels.js) con tools/aggiorna-da-logica-lab.js: non modificarlo qui. */
/* Logica Lab – la scala dei gradi di difficoltà, uguale in tutte le app (e nelle altre suite).
   Passeggiata (id 'base'), Sfida ('intermedio') e Impresa ('avanzato') sono sempre libere: i gradi sono SUGGERITI, mai bloccati.
   Leggenda ('maestro') è l'unica fascia con un patto d'ingresso (vedi `maestroMancano`).
   Ogni app dice, in apps.js (campo `fasce`), quale suo livello corrisponde a ogni fascia e che cosa
   significa per lei. Qui non c'è interfaccia né salvataggio: solo il vocabolario condiviso. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.levels = (function () {
  const FASCE = [
    { id: 'base',       nome: 'Passeggiata',ordine: 1, bloccata: false },
    { id: 'intermedio', nome: 'Sfida',       ordine: 2, bloccata: false },
    { id: 'avanzato',   nome: 'Impresa',     ordine: 3, bloccata: false },
    { id: 'maestro',    nome: 'Leggenda',    ordine: 4, bloccata: true }
  ];
  // Soglie di partenza, da provare con i ragazzi (finestra degli ultimi schemi, e quanti ne servono).
  const SOGLIE = { finestra: 5, perSalire: 4, perScendere: 2, avanzatiPerMaestro: 10 };

  function elenco() { return FASCE.slice(); }
  function fascia(id) { return FASCE.filter(f => f.id === id)[0] || null; }
  function successiva(id) { const f = fascia(id); return f ? FASCE.filter(x => x.ordine === f.ordine + 1)[0] || null : null; }
  function precedente(id) { const f = fascia(id); return f ? FASCE.filter(x => x.ordine === f.ordine - 1)[0] || null : null; }

  /* L'app dichiara le sue fasce in apps.js: { base: { livello, significato }, ... } */
  function appFasce(app) { return (app && app.fasce) || {}; }
  /* Il grado di difficoltà si può dire con il nome interno dell'app (es. 'esploratore') oppure con il nome della scala
     (es. 'Passeggiata'): sono lo stesso grado. Così le sessioni salvate con i nomi vecchi continuano a funzionare. */
  function fasciaDiLivello(app, livelloId) {
    const m = appFasce(app), x = String(livelloId || '').toLowerCase();
    const k = Object.keys(m).filter(k => m[k].livello === x)[0];
    if (k) return k;
    const f = FASCE.filter(f => f.nome.toLowerCase() === x)[0];
    return f && m[f.id] ? f.id : null;
  }
  function livelloDiFascia(app, fasciaId) { const m = appFasce(app)[fasciaId]; return m ? m.livello : null; }
  function significato(app, fasciaId) { const m = appFasce(app)[fasciaId]; return m ? m.significato : ''; }

  /* Suggerimento sugli ultimi schemi di una fascia: 'su' | 'giu' | null.
     esiti = [{ risolto, senzaAiuti }, ...] in ordine di tempo. Non basta una serie breve: servono
     almeno `finestra` schemi. Un livello più alto di Avanzato non si suggerisce mai (Maestro ha il suo patto). */
  function suggerimento(fasciaId, esiti) {
    const f = fascia(fasciaId);
    if (!f || f.bloccata) return null;
    const ultimi = (esiti || []).slice(-SOGLIE.finestra);
    if (ultimi.length < SOGLIE.finestra) return null;
    const bene = ultimi.filter(e => e.risolto && e.senzaAiuti).length;
    const risolti = ultimi.filter(e => e.risolto).length;
    if (bene >= SOGLIE.perSalire) return f.id === 'avanzato' ? null : 'su';
    if (risolti < SOGLIE.perScendere) return f.ordine > 1 ? 'giu' : null;
    return null;
  }

  /* Che cosa manca per entrare in Maestro. Lista vuota = si può entrare.
     stato = { sessioneGuidataConclusa: bool, avanzatiRisolti: n, obiettivoAccettato: bool } */
  function maestroMancano(stato) {
    const s = stato || {};
    const m = [];
    if (!s.sessioneGuidataConclusa) m.push('sessione-guidata');
    if ((s.avanzatiRisolti || 0) < SOGLIE.avanzatiPerMaestro) m.push('schemi-avanzato');
    if (!s.obiettivoAccettato) m.push('obiettivo');
    return m;
  }

  return { elenco, fascia, successiva, precedente, fasciaDiLivello, livelloDiFascia, significato, suggerimento, maestroMancano, SOGLIE };
})();
