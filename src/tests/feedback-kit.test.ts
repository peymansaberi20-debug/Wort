import { fbSummaryFrom, fbVerdict, fbScore, fbBand, fbTagStats, fbWordDiff, fbMake, fbFill, fbWhyPrompt, fbChatContext, type FbItem } from '../utils/feedbackKit';

let fails = 0;
const eq = (name: string, a: unknown, b: unknown) => {
  if (JSON.stringify(a) !== JSON.stringify(b)) { fails++; console.error('FAIL', name, JSON.stringify(a), '!==', JSON.stringify(b)); }
};

eq('verdict ok', fbVerdict(' Mit. ', ['mit']), 'ok');
eq('verdict bad', fbVerdict('mir', ['mit']), 'bad');
eq('verdict empty', fbVerdict('  ', ['mit']), 'empty');
eq('verdict alt', fbVerdict('zum', ['zu dem', 'zum']), 'ok');

const mk = (v: FbItem['verdict'], tag?: string): FbItem => fbMake({ id: Math.random(), prompt: 'Ich fahre ___ dem Bus.', given: 'x', correct: ['mit'], verdict: v, tag });
const items = [mk('ok', 'A'), mk('ok', 'A'), mk('close', 'B'), mk('bad', 'B'), mk('empty', 'B')];
const s = fbScore(items);
eq('score counts', [s.ok, s.close, s.bad, s.empty, s.total], [2, 1, 1, 1, 5]);
eq('score pct', s.pct, 50);
eq('band', [fbBand(95).label, fbBand(80).label, fbBand(65).label, fbBand(50).label, fbBand(10).label], ['عالی', 'خیلی خوب', 'خوب', 'قابل‌قبول', 'نیاز به تمرین']);
eq('tag stats weakest first', fbTagStats(items).map(t => t.tag), ['B', 'A']);
eq('fill', fbFill('Ich fahre ___ dem Bus.', 'mit'), 'Ich fahre mit dem Bus.');

const d = fbWordDiff('Das Auto wird repariert vom Mechaniker', 'Das Auto wird vom Mechaniker repariert');
eq('diff has bad word', d.given.some(t => t.bad), true);
eq('diff identical', fbWordDiff('a b c', 'a b c').given.every(t => !t.bad), true);

const it = mk('bad', 'T');
eq('why prompt has answer', fbWhyPrompt(it).includes('«mit»'), true);
eq('chat ctx has why', fbChatContext(it, 'دلیل').includes('دلیل'), true);

const sm = fbSummaryFrom(7, 10);
eq('summaryFrom', [sm.ok, sm.bad, sm.pct, sm.band.label], [7, 3, 70, 'خوب']);

if (fails) { console.error(fails + ' failed'); process.exit(1); }
console.log('feedback-kit: all passed');
