# Labirinti

Suite di web app didattiche sui labirinti visti dall'alto: trovare una strada, spiegarla, costruirne una. HTML, CSS e JavaScript classici, senza build.

Fa parte dello stesso sistema di Logica Lab e Circuiti e ne segue le convenzioni: niente timer, punteggi, vite o rosso; tutto resta sul dispositivo.

## Struttura

```
index.html                 pagina iniziale con l'elenco delle app
apps/trova-la-strada/      una cartella per app: index.html, style.css, app.js (interfaccia)
shared/css/base.css        colori (gli stessi dei temi chiaro e scuro di Logica Lab), schede, pulsanti
shared/js/labirinto.js     motore: generazione degli schemi, soluzione, bivi, aiuti (nessuna interfaccia)
shared/js/labirinto.test.js
```

## Prova in locale

Basta aprire `index.html` nel browser. I controlli sul motore: `node shared/js/labirinto.test.js`.

## Trova la strada

- Ogni schema nasce da grado e numero (1–9999): gli stessi valori danno lo stesso labirinto su ogni dispositivo. **Cambiare il generatore o le soglie in `GRADI` cambia tutti gli schemi numerati.**
- Passeggiata (6 × 6) e Sfida (9 × 9): tra due caselle c'è sempre una sola strada.
- Impresa (10 × 10, una tappa) e Leggenda (12 × 12, tre tappe): ci sono più strade, ma una sola tocca tutte le tappe senza ripassare sulla stessa casella.
- La Leggenda per ora è aperta: il patto d'ingresso richiede le sessioni.

## Da fare

- Sessioni, tessere, Resoconto e Traguardi: il nucleo comune si copia da Logica Lab con `node tools/sync-core.js <cartella di labirinti>`, che scrive in `shared/core/`. Quei file non si modificano qui. Lo script non copia l'interfaccia.
- Pubblicazione: su un indirizzo separato da Logica Lab, altrimenti le due suite condividono le sessioni salvate nel browser.
