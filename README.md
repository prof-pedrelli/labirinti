# Labirinti

Suite di web app didattiche sui labirinti visti dall'alto: trovare una strada, spiegarla, costruirne una. HTML, CSS e JavaScript classici, senza build.

Fa parte dello stesso sistema di Logica Lab e Circuiti e ne segue le convenzioni: niente timer, punteggi, vite o rosso; tutto resta sul dispositivo.

## Struttura

```
index.html                 pagina iniziale, costruita dal registro delle app
apps/trova-la-strada/      una cartella per app: index.html, style.css, app.js (interfaccia)
shared/js/apps.js          registro delle app: gruppi, descrizioni, quattro gradi di ogni app
shared/js/labirinto.js     motore: generazione degli schemi, soluzione, bivi, aiuti (nessuna interfaccia)
shared/js/labirinto.test.js
shared/core/               parti comuni alle suite, copiate da Logica Lab: NON si modificano qui
tools/aggiorna-da-logica-lab.js
```

## Parti comuni con Logica Lab

Sessioni, tessere, Resoconto, Traguardi, gradi suggeriti, zona dei pulsanti, impostazioni, stili e caratteri vengono da Logica Lab. Per aggiornarli, con i due repo uno accanto all'altro:

```
node tools/aggiorna-da-logica-lab.js            copia i file
node tools/aggiorna-da-logica-lab.js --check    dice se le copie sono aggiornate
```

Lo script cambia solo il nome della suite e le chiavi di salvataggio (`labirinti.` al posto di `logicalab.`): così le sessioni delle due suite restano separate anche se stanno allo stesso indirizzo. L'oggetto JavaScript si chiama ancora `LogicaLab`, come nell'originale.

Una nuova app segue le convenzioni di pagina di Logica Lab (`data-app`, `#level`, `#feedback`, `#btn-new`, …: vedi il suo README) e aggiunge una voce in `shared/js/apps.js`.

## Prova in locale

Basta aprire `index.html` nel browser. I controlli sul motore: `node shared/js/labirinto.test.js`.

## Trova la strada

- Ogni schema nasce da grado e numero (1–9999): gli stessi valori danno lo stesso labirinto su ogni dispositivo. **Cambiare il generatore o le soglie in `GRADI` cambia tutti gli schemi numerati.**
- Passeggiata (6 × 6) e Sfida (9 × 9): tra due caselle c'è sempre una sola strada.
- Impresa (10 × 10, una tappa) e Leggenda (12 × 12, tre tappe): ci sono più strade, ma una sola tocca tutte le tappe senza ripassare sulla stessa casella.
- La Leggenda si apre con il patto comune alle suite: una sessione con l'obiettivo raggiunto, 10 prove Impresa risolte, un obiettivo nella sessione in corso.
- Tre aiuti graduali (la strada va bene?, quale bivio, da che parte); dopo il terzo si sblocca «Mostra la soluzione».

## Da fare

- Pubblicare il sito.
- Provare con i ragazzi le misure dei gradi e il tracciamento con il dito.
