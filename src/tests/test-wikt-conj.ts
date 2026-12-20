/** تست Präsens از ویکی‌واژه: npx tsx scripts/test-wikt-conj.ts */
import { wiktParsePage, wiktConjFor, conjDiffers, applyWiktFacts, keepAuxFromWikt } from '../src/utils/wiktionary';

let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const page = (title: string, tpl: string) =>
  `== ${title} ({{Sprache|Deutsch}}) ==\n=== {{Wortart|Verb|Deutsch}} ===\n{{Deutsch Verb Übersicht\n${tpl}\n}}\n{{Bedeutungen}}\n:[1] etwas tun und mehr\n`;
const parse = (t: string, tpl: string) => wiktParsePage(t, page(t, tpl))[0];

eq('gehen', parse('gehen', '|Präsens_ich=gehe\n|Präsens_du=gehst\n|Präsens_er, sie, es=geht\n|Imperativ Plural=geht').conj, 'gehe|gehst|geht|gehen|geht|gehen');
eq('fahren (Umlaut, ihr aus Imperativ)', parse('fahren', '|Präsens_ich=fahre\n|Präsens_du=fährst\n|Präsens_er, sie, es=fährt\n|Imperativ Plural=fahrt').conj, 'fahre|fährst|fährt|fahren|fahrt|fahren');
eq('geben (ihr gebt ≠ er gibt)', parse('geben', '|Präsens_ich=gebe\n|Präsens_du=gibst\n|Präsens_er, sie, es=gibt\n|Imperativ Plural=gebt').conj, 'gebe|gibst|gibt|geben|gebt|geben');
eq('sein', parse('sein', '|Präsens_ich=bin\n|Präsens_du=bist\n|Präsens_er, sie, es=ist').conj, 'bin|bist|ist|sind|seid|sind');
eq('können (ohne Imperativ)', parse('können', '|Präsens_ich=kann\n|Präsens_du=kannst\n|Präsens_er, sie, es=kann').conj, 'kann|kannst|kann|können|könnt|können');
eq('arbeiten (e-Einschub)', parse('arbeiten', '|Präsens_ich=arbeite\n|Präsens_du=arbeitest\n|Präsens_er, sie, es=arbeitet').conj, 'arbeite|arbeitest|arbeitet|arbeiten|arbeitet|arbeiten');
eq('wohnen / regnen', [parse('wohnen', '|Präsens_ich=wohne\n|Präsens_du=wohnst\n|Präsens_er, sie, es=wohnt').conj, parse('regnen', '|Präsens_ich=regne\n|Präsens_du=regnest\n|Präsens_er, sie, es=regnet').conj],
  ['wohne|wohnst|wohnt|wohnen|wohnt|wohnen', 'regne|regnest|regnet|regnen|regnet|regnen']);
const anr = parse('anrufen', '|Präsens_ich=rufe an\n|Präsens_du=rufst an\n|Präsens_er, sie, es=ruft an\n|Imperativ Plural=ruft an');
eq('anrufen (trennbar)', [anr.conj, anr.sep], ['rufe an|rufst an|ruft an|rufen an|ruft an|rufen an', 'an']);
eq('unvollständig → kein conj', parse('x', '|Präsens_ich=—\n|Präsens_du=—').conj, undefined);
eq('nur ich/du ohne er → kein conj', parse('machen', '|Präsens_ich=mache\n|Präsens_du=machst').conj, undefined);
const amb = wiktParsePage('umfahren', page('umfahren', '|Präsens_ich=umfahre\n|Präsens_du=umfährst\n|Präsens_er, sie, es=umfährt') + page('umfahren', '|Präsens_ich=fahre um\n|Präsens_du=fährst um\n|Präsens_er, sie, es=fährt um').split('\n').slice(1).join('\n'));
eq('Homograph (2 Verbblöcke, verschieden) → kein conj', amb.map(x => x.conj), amb.map(() => undefined));

const fahren = parse('fahren', '|Präsens_ich=fahre\n|Präsens_du=fährst\n|Präsens_er, sie, es=fährt\n|Imperativ Plural=fahrt');
const freuen = parse('freuen', '|Präsens_ich=freue\n|Präsens_du=freust\n|Präsens_er, sie, es=freut\n|Imperativ Plural=freut');
let r: any = { conj: 'fahre|fahrst|fahrt|fahren|fahrt|fahren' };
applyWiktFacts(r, fahren, 'fahren');
eq('applyWiktFacts korrigiert falsches conj', r.conj, 'fahre|fährst|fährt|fahren|fahrt|fahren');
r = { conj: '' }; applyWiktFacts(r, fahren, 'fahren');
eq('applyWiktFacts füllt leeres conj', r.conj, 'fahre|fährst|fährt|fahren|fahrt|fahren');
r = { conj: 'rufe ab|a|b|c|d|e', sep: 'ab' }; applyWiktFacts(r, anr, 'anrufen');
eq('trennbar, anderes Präfix → unverändert', r.conj, 'rufe ab|a|b|c|d|e');
r = { conj: 'rufe an|rufst an|ruft an|rufen an|rufen an|rufen an', sep: '' }; applyWiktFacts(r, anr, 'anrufen');
eq('trennbar, Modell ohne sep, conj vorhanden → unverändert', r.conj, 'rufe an|rufst an|ruft an|rufen an|rufen an|rufen an');
r = { conj: '', sep: '' }; applyWiktFacts(r, anr, 'anrufen');
eq('trennbar, leeres conj → füllt conj und sep', [r.conj, r.sep], ['rufe an|rufst an|ruft an|rufen an|ruft an|rufen an', 'an']);
r = { conj: '' }; applyWiktFacts(r, freuen, 'sich freuen');
eq('reflexiv leer → mit Reflexivpronomen', r.conj, 'freue mich|freust dich|freut sich|freuen uns|freut euch|freuen sich');
r = { conj: 'freue|freust|freut|freuen|freut|freuen' }; applyWiktFacts(r, freuen, 'sich freuen');
eq('reflexiv, gleiche Verbformen → unverändert', r.conj, 'freue|freust|freut|freuen|freut|freuen');
eq('wiktConjFor: sep-Konflikt → leer', wiktConjFor(anr, 'anrufen', 'ab'), '');
eq('conjDiffers: gleich / anders / unvollständig / leer',
  [conjDiffers('Gehe|gehst|geht|gehen|geht|gehen', 'gehe|gehst|geht|gehen|geht|gehen'), conjDiffers('gehe|gehest|geht|gehen|geht|gehen', 'gehe|gehst|geht|gehen|geht|gehen'), conjDiffers('gehe|gehst|geht', 'gehe|gehst|geht|gehen|geht|gehen'), conjDiffers('', 'x|y')],
  [false, true, true, false]);
const kept = keepAuxFromWikt({ conj: 'alt|x|y|z|u|v', perf: '', sep: '' } as any, { conj: r.conj, perf: '', sep: '' } as any);
eq('keepAuxFromWikt übernimmt nur Wikt-geprüftes conj', [kept.conj === r.conj, keepAuxFromWikt({ conj: 'alt', perf: '', sep: '' } as any, { conj: 'unbekannt|a|b|c|d|e', perf: '', sep: '' } as any).conj], [true, 'alt']);

console.log(fail ? `\n${fail} FAILED` : '\nall passed');
process.exit(fail ? 1 : 0);
