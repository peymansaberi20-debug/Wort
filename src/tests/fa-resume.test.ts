import test from 'node:test';
import assert from 'node:assert/strict';
import { googleStream } from '../utils/faTranslate';
import { resumeFa, withFa } from '../utils/shadowFa';

const segs = Array.from({ length: 12 }, (_, i) => ({ start: i * 2, end: i * 2 + 2, de: `Satz ${'abcdefghijkl'[i]} hier` }));
const store = new Map<string, string>();
(globalThis as any).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) };

test('google failure keeps done chunks; retry resumes without duplicates', async () => {
  let calls = 0, limit = 1;
  const sent: string[] = [];
  globalThis.fetch = (async (u: string) => {
    if (++calls > limit) throw new Error('down');
    const q = new URL(u).searchParams.get('q')!;
    sent.push(...q.split('\n'));
    return { ok: true, json: async () => [[[q.split('\n').map((_, i) => `ترجمه ${sent.length}-${i}`).join('\n')]]] };
  }) as any;
  for (const timed of [true, false]) {
    store.clear(); calls = 0; limit = 1; sent.length = 0;
    let box = '';
    const go = async () => {
      const p = resumeFa(segs, timed, box)!;
      const got = new Map<string, string>();
      return googleStream(p.todo, m => { m.forEach((v, k) => got.set(k, v)); box = p.render(got); return true; }, 0);
    };
    assert.equal(await go(), 7);
    const first = box;
    assert.equal(withFa(segs, box).filter(s => s.fa).length, 5);
    calls = 0; limit = 99;
    assert.equal(await go(), 0);
    assert.ok(box.startsWith(first.split('\n')[0]));
    assert.equal(withFa(segs, box).filter(s => s.fa).length, 12);
    assert.equal(sent.length, 12);
    assert.equal(resumeFa(segs, timed, box)!.todo.length, 0);
  }
});

test('machine translation is not mapped by line number when sentences were merged', async () => {
  const { usableFa } = await import('../utils/shadowFa');
  store.set('wb_fa_line:Eins.', 'یک');
  const merged = [{ start: 0, end: 4, de: 'Eins. Zwei.' }];
  assert.equal(usableFa(merged, ['Eins.', 'Zwei.'], 'یک'), '');
  assert.equal(usableFa(merged, ['Eins.', 'Zwei.'], 'متن خودم'), 'متن خودم');
});
