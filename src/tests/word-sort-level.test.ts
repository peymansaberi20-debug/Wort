import test from 'node:test';
import assert from 'node:assert/strict';
import { Word } from '../types';
import { norm } from '../utils/storage';
import { SORT_LABELS, sortWords } from '../utils/wordSort';

const mk = (de: string, lvl: string): Word => norm({ de, fa: 'x', cat: 'تست', lvl } as any) as Word;

test('sort by level: A1→C2, same level alphabetical, no/unknown level last', () => {
  assert.ok(SORT_LABELS.lvl);
  const list = [mk('Zebra', 'C1'), mk('Apfel', 'B2'), mk('Baum', ''), mk('Auto', 'A1'), mk('Brot', 'B2'), mk('Hund', 'xx'), mk('Dach', 'a2')];
  assert.deepEqual(sortWords(list, 'lvl').map(w => w.de), ['Auto', 'Dach', 'Apfel', 'Brot', 'Zebra', 'Baum', 'Hund']);
  assert.equal(list[0].de, 'Zebra'); // ورودی دست‌نخورده می‌ماند
});
