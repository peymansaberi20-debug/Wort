import { test } from 'node:test';
import assert from 'node:assert/strict';
import { translateLines, setTrEngine, GOOGLE_FAIL, type AiLines } from '../utils/faTranslate';

let calls = 0;
const ai: AiLines = async l => { calls++; return new Map(l.map(x => [x, 'هوش'])); };
const google = (f: (q: string) => string | null) => {
  calls = 0;
  globalThis.fetch = (async (url: string) => {
    const r = f(new URL(url).searchParams.get('q')!);
    return r === null ? { ok: false } : { ok: true, json: async () => [[[r]]] };
  }) as any;
};
const lines = ['Hallo Welt', 'Guten Tag'];

test('auto: Google only when it works', async () => {
  setTrEngine('auto'); google(() => 'سلام\nروز');
  assert.equal((await translateLines(lines, ai)).get('Guten Tag'), 'روز');
  assert.equal(calls, 0);
});
test('auto: full and partial failure fall back to AI', async () => {
  setTrEngine('auto'); google(() => null);
  assert.equal((await translateLines(lines, ai)).get('Hallo Welt'), 'هوش');
  google(() => 'سلام\n ');
  const m = await translateLines(lines, ai);
  assert.deepEqual([...m.values()], ['سلام', 'هوش']);
  assert.equal(calls, 1);
});
test('auto: AI failure keeps the Google part', async () => {
  setTrEngine('auto'); google(() => 'سلام\n ');
  const m = await translateLines(lines, async () => { throw new Error('x'); });
  assert.equal(m.size, 1);
});
test('google: never calls AI', async () => {
  setTrEngine('google'); google(() => null);
  await assert.rejects(translateLines(lines, ai), { message: GOOGLE_FAIL });
  google(() => 'سلام\n ');
  assert.equal((await translateLines(lines, ai)).size, 1);
  assert.equal(calls, 0);
});
test('ai: never calls Google', async () => {
  setTrEngine('ai'); google(() => { throw new Error('called'); });
  assert.equal((await translateLines(lines, ai)).get('Guten Tag'), 'هوش');
});
