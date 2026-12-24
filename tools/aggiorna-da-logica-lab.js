/* Copia da Logica Lab le parti comuni alle suite (sessioni, gradi, tessere, Resoconto, impostazioni, stili) in shared/core/.
   Uso:
     node tools/aggiorna-da-logica-lab.js [cartella-di-logica-lab]           copia i file
     node tools/aggiorna-da-logica-lab.js [cartella-di-logica-lab] --check   non scrive: dice se le copie sono aggiornate
   Se non indichi la cartella, usa «../logica-lab» (i due repo uno accanto all'altro).
   I file in shared/core/ NON si modificano a mano: si cambia l'originale in Logica Lab e si rilancia questo script.
   Le sole differenze dall'originale sono le sostituzioni qui sotto. */
'use strict';
const fs = require('fs');
const path = require('path');

const JS = ['settings', 'ui', 'progress', 'levels', 'messages', 'session', 'certificate', 'session-text', 'session-sound', 'session-ui',
  'personalizza', 'header', 'layout', 'level-hints', 'grade-info', 'actions-zone', 'tiles-core', 'time-bar', 'tiles', 'home'].map(n => 'js/' + n + '.js');
const CSS = ['base', 'temi-suite', 'themes', 'home'].map(n => 'css/' + n + '.css');
const FONT = ['atkinson-hyperlegible-latin-400-normal.woff2', 'atkinson-hyperlegible-latin-700-normal.woff2', 'opendyslexic-latin-400-normal.woff2',
  'opendyslexic-latin-700-normal.woff2', 'LICENSE-atkinson-hyperlegible.txt', 'LICENSE-opendyslexic.txt'].map(n => 'fonts/' + n);

/* [file, testo originale, testo in Labirinti, quante volte compare] */
const NOMI = [
  ['js/header.js', `'<img class="ll-logo ll-brand__logo" src="' + root + 'shared/loghi/logo-logica-lab.svg" alt="">Logica Lab' +`, `'<span class="ll-brand__logo" aria-hidden="true" style="display:grid;place-items:center;border-radius:.45rem;background:var(--brand);color:var(--on-brand)">◆</span>Labirinti' +`, 1],
  /* Labirinti non ha ancora i loghi delle app: al loro posto «›» in testata e niente immagine in Home. */
  ['js/header.js', `<img class="ll-logo ll-header__app-logo" src="' + root + 'shared/loghi/' + current.logo + '" alt="">`, `<span aria-hidden="true" style="margin-right:.5rem">›</span>`, 1],
  ['js/home.js', "const img = el('img', 'll-logo ' + cls);", "if (!file) return document.createDocumentFragment();\n    const img = el('img', 'll-logo ' + cls);", 1],
  ['js/header.js', 'Logica Lab · esercizi di ragionamento logico', 'Labirinti · trovare, spiegare e costruire percorsi', 1],
  /* La schermata di esempio di «Personalizza». */
  ['js/personalizza.js', `const logo = el('img', 'pers-esempio__logo');`, `const logo = el('span', 'pers-esempio__logo', '◆');`, 1],
  ['js/personalizza.js', `logo.src = (document.body.dataset.root || './') + 'shared/loghi/logo-logica-lab.svg';`, `logo.setAttribute('aria-hidden', 'true');`, 1],
  ['js/personalizza.js', `logo.alt = '';`, '', 1],
  ['js/personalizza.js', "el('span', '', 'Logica Lab')", "el('span', '', 'Labirinti')", 1],
  ['js/personalizza.js', "'Sudoku: trova gli errori'", "'Guida il robot'", 1],
  ['js/personalizza.js', "'Zero errori'", "'Avvia'", 1],
  ['js/certificate.js', '◆  LOGICA LAB  ◆', '◆  LABIRINTI  ◆', 2],
  ['js/certificate.js', 'resoconto-logica-lab.', 'resoconto-labirinti.', 2]
];
/* Chiavi di salvataggio proprie: così le sessioni delle due suite non si mescolano nemmeno allo stesso indirizzo. */
const CHIAVI = [/'logicalab\./g, "'labirinti."];

const args = process.argv.slice(2), check = args.includes('--check');
const src = path.join(path.resolve(args.filter(a => a !== '--check')[0] || path.join(__dirname, '..', '..', 'logica-lab')), 'shared');
const out = path.join(__dirname, '..', 'shared', 'core');
if (!fs.existsSync(src)) { console.error('Cartella non trovata: ' + src); process.exit(2); }

/* File di Logica Lab che NON vengono copiati, con il motivo. Un file nuovo che non sta né qui né sopra ferma lo script:
   qualcuno deve decidere se è comune alle suite. */
const ESCLUSI = {
  'propri di Logica Lab': ['js/apps.js', 'js/hashi-app.js', 'js/hashi.js', 'js/sudoku.js', 'js/sudoku-ui.js', 'js/sudoku-regioni.js', 'js/coords.js',
    'js/version.js', 'css/hashi.css', 'css/sudoku.css'],
  'modalità lezione, non ancora portata in Labirinti': ['js/lesson-code.js', 'js/activity.js', 'js/activity-code.js', 'js/activity-report.js'],
  'richiedono che le app siano adattate, non ancora fatto': ['js/ladder.js', 'js/replay.js']
};
const noti = new Set([...JS, ...CSS, ...[].concat(...Object.values(ESCLUSI))]);
const nuovi = ['js', 'css'].flatMap(d => fs.readdirSync(path.join(src, d)).filter(n => !n.endsWith('.test.js')).map(n => d + '/' + n))
  .filter(f => !noti.has(f));
if (nuovi.length) {
  console.error('In Logica Lab ci sono file comuni non ancora classificati: ' + nuovi.join(', ') + '.\nAggiungili a JS/CSS (si copiano) o a ESCLUSI (con il motivo).');
  process.exit(2);
}
/* Ogni file copiato deve anche essere caricato da almeno una pagina, altrimenti la copia non serve. */
const radice = path.join(__dirname, '..');
const pagine = ['index.html', ...fs.readdirSync(path.join(radice, 'apps')).map(a => path.join('apps', a, 'index.html'))]
  .map(p => fs.readFileSync(path.join(radice, p), 'utf8')).join('\n');
const nonCaricati = [...JS, ...CSS].filter(f => !pagine.includes('shared/core/' + f));
if (nonCaricati.length) {
  console.error('File comuni che nessuna pagina carica: ' + nonCaricati.join(', ') + '.\nAggiungi il riferimento nelle pagine.');
  process.exit(2);
}

function prepara(f) {
  if (f.startsWith('fonts/')) return fs.readFileSync(path.join(src, f));
  let s = fs.readFileSync(path.join(src, f), 'utf8');
  if (f.startsWith('js/')) s = s.replace(CHIAVI[0], CHIAVI[1]);
  NOMI.filter(n => n[0] === f).forEach(function (n) {
    const parti = s.split(n[1]);
    if (parti.length - 1 !== n[3]) throw new Error(f + ': «' + n[1] + '» compare ' + (parti.length - 1) + ' volte invece di ' + n[3] + '. Logica Lab è cambiato: aggiorna NOMI in questo script.');
    s = parti.join(n[2]);
  });
  if (s.includes('loghi/logo-')) throw new Error(f + ': punta a un logo di Logica Lab che in Labirinti non c\'è. Aggiungi una riga a NOMI.');
  return Buffer.from('/* FILE COPIATO DA LOGICA LAB (shared/' + f + ') con tools/aggiorna-da-logica-lab.js: non modificarlo qui. */\n' + s);
}

let diversi = 0;
[...JS, ...CSS, ...FONT].map(f => [f, prepara(f)]).forEach(function ([f, voluto]) {
  const file = path.join(out, f);
  if (fs.existsSync(file) && fs.readFileSync(file).equals(voluto)) return;
  diversi++;
  console.log((check ? 'DIVERSO  ' : 'copiato  ') + f);
  if (check) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, voluto);
});
console.log(diversi ? (check ? diversi + ' file da aggiornare.' : 'Fatto.') : 'Tutto aggiornato.');
if (check && diversi) process.exit(1);
