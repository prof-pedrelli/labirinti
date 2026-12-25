# Labirinti

Suite di web app didattiche sui labirinti visti dall'alto: trovare una strada, spiegarla, costruirne una. HTML, CSS e JavaScript classici, senza build.

Fa parte dello stesso sistema di Logica Lab e Circuiti e ne segue le convenzioni: niente timer, punteggi, vite o rosso; tutto resta sul dispositivo.

## Struttura

```
index.html                 pagina iniziale, costruita dal registro delle app
apps/trova-la-strada/      una cartella per app: index.html, style.css, app.js (interfaccia)
shared/js/apps.js          registro delle app: gruppi, descrizioni, quattro gradi di ogni app
shared/js/labirinto.js     motore: generazione degli schemi, soluzione, bivi, aiuti (nessuna interfaccia)
shared/js/robot.js          motore di «Guida il robot»: schemi, esecuzione dei programmi, aiuti (usa labirinto.js)
shared/js/errori.js         motore di «Trova gli errori»: programmi con errori, correzioni, aiuti (usa robot.js)
shared/js/corta.js          motore di «La strada più corta»: labirinti con più strade, passi, confronto (usa labirinto.js)
shared/js/grafo.js          motore di «Dal labirinto alla mappa»: punti, collegamenti, mappa ridisegnata (usa labirinto.js)
shared/js/costruisci.js     motore di «Costruisci il labirinto»: richieste, controllo dei muri, aiuti (usa labirinto.js)
shared/js/mappa-traccia.js  mappa da tracciare con dito, mouse o frecce, comune a «Trova la strada» e «La strada più corta»
shared/css/traccia.css      stili comuni alle stesse due app
shared/js/mappa-robot.js    mappa con il robot e icone, comuni a «Guida il robot» e «Trova gli errori»
shared/css/robot.css        stili comuni a queste ultime due
shared/js/*.test.js         controlli sui sei motori
```

## Parti comuni: il nucleo

Testata, sessioni, Resoconto, «Personalizza», «Come si usa», impostazioni, temi e caratteri stanno nel repo [`nucleo`](https://github.com/prof-pedrelli/nucleo)
e le pagine li caricano da `https://prof-pedrelli.github.io/nucleo/v1/`. **Si modificano solo là**, anche dove questo file dice ancora `shared/js/…` o `shared/css/…`.
L'identità della suite è in `shared/js/suite.js`.

## Prova in locale

Basta aprire `index.html` nel browser. I controlli sul motore: `node shared/js/labirinto.test.js`, `node shared/js/robot.test.js`, `node shared/js/errori.test.js`, `node shared/js/corta.test.js`, `node shared/js/grafo.test.js` e `node shared/js/costruisci.test.js` (con il nome di un grado in fondo controlla solo quello).

## Pubblicazione

GitHub Pages, come Logica Lab: Settings → Pages → Source «Deploy from a branch», ramo `main`, cartella `/ (root)`. Il sito si aggiorna da solo a ogni modifica di `main`. Il file vuoto `.nojekyll` fa pubblicare la cartella così com'è.

**Sito:** https://prof-pedrelli.github.io/labirinti/ (con un account GitHub gratuito il repository deve restare pubblico).

## Trova la strada

- Ogni schema nasce da grado e numero (1–9999): gli stessi valori danno lo stesso labirinto su ogni dispositivo. **Cambiare il generatore o le soglie in `GRADI` cambia tutti gli schemi numerati.**
- Passeggiata (6 × 6) e Sfida (9 × 9): tra due caselle c'è sempre una sola strada.
- Impresa (10 × 10, una tappa) e Leggenda (12 × 12, tre tappe): ci sono più strade, ma una sola tocca tutte le tappe senza ripassare sulla stessa casella.
- La Leggenda si apre con il patto comune alle suite: una sessione con l'obiettivo raggiunto, 10 prove Impresa risolte, un obiettivo nella sessione in corso.
- Tre aiuti graduali (la strada va bene?, quale bivio, da che parte); dopo il terzo si sblocca «Mostra la soluzione».

## La strada più corta

- Più strade portano all'uscita e una sola è la più corta. Ogni strada completa resta in elenco con i suoi passi; per dichiarare «Questa è la più corta» ne servono almeno due, così c'è sempre un confronto.
- La motivazione è una domanda: un'altra strada si separa dalla soluzione tra due cerchi, e bisogna dire quanti passi in più farebbe. Se possibile è una strada che lo studente non ha trovato. Lo schema è risolto quando la risposta è giusta; sbagliare non costa niente.
- Passeggiata (5 × 5, 2–4 strade). Sfida (7 × 7, 5–12 strade). Impresa (9 × 9, 8–20 strade): almeno a un bivio la più corta si allontana dall'uscita mentre un'altra ci si avvicina. Leggenda (10 × 10, 10–30 strade): entrare nel fango vale 3 passi, e la strada con meno caselle non è quella con meno passi. Stesso patto d'ingresso.
- **Cambiare il generatore o `GRADI` in `corta.js` cambia gli schemi numerati.** Lo stesso vale per `scava`, `aggiungiAnelli` e `tutteLeStrade` di `labirinto.js`.
- Tre aiuti graduali (quanti passi fa la più corta, quale bivio, da che parte); durante la domanda finale riguardano i due tratti da contare.

## Guida il robot

- Si scrive un programma con «Avanti», «Gira a sinistra», «Gira a destra» e, da Sfida in su, «Ripeti» (senza gruppi dentro altri gruppi). Il robot lo esegue tutto o un passo alla volta e si ferma davanti ai muri.
- Schemi numerati come in «Trova la strada»: **cambiare il generatore o le soglie in `GRADI` di `robot.js` cambia tutti gli schemi.** Anche `scava` di `labirinto.js` è in comune: se cambia, cambiano gli schemi di tutte e due le app.
- Passeggiata (5 × 5): solo le tre istruzioni di base. Sfida (6 × 6): «Ripeti» è facoltativo.
- Impresa (7 × 7): lo spazio per il programma è quello della soluzione più breve trovata, più 2. Senza «Ripeti» non basta.
- Leggenda (8 × 8): spazio della soluzione più 3 e una batteria fuori strada da prendere prima di uscire. Stesso patto d'ingresso.
- Tre aiuti graduali (fin qui va bene?, dove guardare, quale istruzione serve); dopo il terzo si sblocca «Mostra la soluzione».
- Quello che succede al robot si legge sotto la mappa (`#stato`); in `#feedback` vanno solo aiuti e conclusione, perché sul telefono il codice comune scorre la pagina fino a lì.

## Trova gli errori

- Il programma del robot è già scritto e contiene un numero dichiarato di errori. Si tocca un'istruzione e si corregge: le correzioni disponibili sono tante quanti gli errori, e una si può sempre rimettere com'era.
- Passeggiata (5 × 5): un'istruzione sbagliata. Sfida (6 × 6): due errori; un'istruzione può essere sbagliata, mancare o essere di troppo. Impresa (7 × 7): due errori con «Ripeti», anche nel numero di volte. Leggenda (8 × 8): tre errori e la batteria, con lo stesso patto d'ingresso.
- Il generatore controlla che con meno correzioni non si arrivi all'uscita. Va bene qualunque correzione che porti all'uscita, non solo quella prevista.
- I labirinti vengono da `robot.js` con numeri oltre 9999, quindi non sono quelli di «Guida il robot». **Cambiare il generatore o `GRADI` in `robot.js` o `errori.js` cambia gli schemi numerati.**
- Tre aiuti graduali (le correzioni vanno bene?, in quale zona guardare, quale istruzione e che tipo di errore); dopo il terzo si sblocca «Mostra la soluzione».

## Dal labirinto alla mappa

- Il labirinto si riduce a punti (entrata, uscita, bivi, vicoli ciechi) e collegamenti (i corridoi tra due punti). Prima si segnano i punti, poi si collegano, infine si usa la mappa per rispondere a una domanda. Le curve non sono punti.
- «Ho segnato tutti i punti» e «La mappa è completa» dicono che tipo di cosa manca o è di troppo, non dove. Si può controllare quante volte si vuole.
- Passeggiata (5 × 5, 6–9 punti): il corridoio di un collegamento giusto si colora. Sfida (6 × 6, 10–13 punti): non si colora. Impresa (7 × 7, 11–15 punti): tre giri chiusi. In questi gradi la domanda è quanti collegamenti servono, come minimo, dall'entrata all'uscita.
- Leggenda (8 × 8, 13–18 punti, quattro giri chiusi): si riconoscono tre punti nella stessa mappa disegnata in un altro modo. Il generatore sceglie solo punti che i collegamenti distinguono da tutti gli altri. Stesso patto d'ingresso.
- **Cambiare il generatore o `GRADI` in `grafo.js` cambia gli schemi numerati.** Lo stesso vale per `scava` e `aggiungiAnelli` di `labirinto.js`.
- Tre aiuti graduali in ogni fase (quanti, dove guardare, che cosa fare); dopo il terzo si sblocca «Mostra la soluzione».

## Costruisci il labirinto

- Si mettono i muri in una griglia quasi vuota. Alcuni muri ci sono già e non si tolgono. Va bene qualunque labirinto che rispetti le richieste, non solo quello da cui è nato lo schema.
- Passeggiata (5 × 5, 7 muri dati): si arriva a ogni casella e non ci sono giri chiusi; le caselle da sistemare sono colorate a ogni muro. Sfida (6 × 6, 11 dati): anche la strada di lunghezza decisa, e si controlla a richiesta. Impresa (6 × 6, 8 dati): anche il numero di vicoli ciechi. Leggenda (7 × 7, 13 dati): un solo giro chiuso, che crea due strade di lunghezze decise, e il numero di vicoli ciechi. Stesso patto d'ingresso.
- Con le stesse dimensioni e gli stessi giri il numero di muri interni è sempre lo stesso (16 in Passeggiata): il messaggio finale lo fa notare e chiede perché.
- «Controlla il labirinto» dice quali richieste mancano, non dove. Tre aiuti graduali (che cosa non torna, dove guardare, quale muro); gli aiuti puntano al labirinto riuscito più simile a quello dello studente (`meta` in `costruisci.js`). Dopo il terzo si sblocca «Mostra la soluzione», che mostra quello stesso labirinto.
- **Cambiare il generatore o `GRADI` in `costruisci.js` cambia gli schemi numerati.** Lo stesso vale per `scava` e `aggiungiAnelli` di `labirinto.js`.

## Da fare

- Provare con i ragazzi quanti muri dare già messi in «Costruisci il labirinto» e se «giro chiuso» è chiaro.

- Provare con i ragazzi le misure dei gradi di «Dal labirinto alla mappa» e se la domanda della Leggenda è chiara.

- Provare con i ragazzi le misure dei gradi e il tracciamento con il dito.
- Provare con i ragazzi lo spazio dei programmi in Impresa e Leggenda.
- Provare con i ragazzi quanti errori mettere in ogni grado di «Trova gli errori».
- Provare con i ragazzi se la domanda finale di «La strada più corta» è chiara e se le misure dei gradi sono giuste.

## Carico ed esercizi

I criteri comuni alle suite stanno in [`metaprogetto01/didattica/carico-ed-esercizi.md`](https://github.com/prof-pedrelli/metaprogetto01/blob/main/didattica/carico-ed-esercizi.md) (repo privato): leggerlo prima di progettare una prova, senza copiarlo qui.

- **App:** dichiara che cos'è una mossa e quali sono i vincoli (o perché le misure non si applicano).
- **Prova:** ha i propri valori di Volume, Coordinazione, Spunti e Catena.
