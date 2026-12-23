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
  'header', 'layout', 'level-hints', 'grade-info', 'actions-zone', 'tiles-core', 'tiles', 'home'].map(n => 'js/' + n + '.js');
const CSS = ['base', 'themes', 'home'].map(n => 'css/' + n + '.css');
const FONT = ['atkinson-hyperlegible-latin-400-normal.woff2', 'atkinson-hyperlegible-latin-700-normal.woff2', 'opendyslexic-latin-400-normal.woff2',
  'opendyslexic-latin-700-normal.woff2', 'LICENSE-atkinson-hyperlegible.txt', 'LICENSE-opendyslexic.txt'].map(n => 'fonts/' + n);

/* [file, testo originale, testo in Labirinti, quante volte compare] */
const NOMI = [
  ['js/header.js', "</span>Logica Lab'", "</span>Labirinti'", 1],
  ['js/header.js', 'Logica Lab · esercizi di ragionamento logico', 'Labirinti · trovare, spiegare e costruire percorsi', 1],
  ['js/certificate.js', '◆  LOGICA LAB  ◆', '◆  LABIRINTI  ◆', 2],
  ['js/certificate.js', 'resoconto-logica-lab.', 'resoconto-labirinti.', 2]
];
/* Chiavi di salvataggio proprie: così le sessioni delle due suite non si mescolano nemmeno allo stesso indirizzo. */
const CHIAVI = [/'logicalab\./g, "'labirinti."];

const args = process.argv.slice(2), check = args.includes('--check');
const src = path.join(path.resolve(args.filter(a => a !== '--check')[0] || path.join(__dirname, '..', '..', 'logica-lab')), 'shared');
const out = path.join(__dirname, '..', 'shared', 'core');
if (!fs.existsSync(src)) { console.error('Cartella non trovata: ' + src); process.exit(2); }

function prepara(f) {
  if (f.startsWith('fonts/')) return fs.readFileSync(path.join(src, f));
  let s = fs.readFileSync(path.join(src, f), 'utf8');
  if (f.startsWith('js/')) s = s.replace(CHIAVI[0], CHIAVI[1]);
  NOMI.filter(n => n[0] === f).forEach(function (n) {
    const parti = s.split(n[1]);
    if (parti.length - 1 !== n[3]) throw new Error(f + ': «' + n[1] + '» compare ' + (parti.length - 1) + ' volte invece di ' + n[3] + '. Logica Lab è cambiato: aggiorna NOMI in questo script.');
    s = parti.join(n[2]);
  });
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
