import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { translateByEngine } from '../utils/exampleBank';
import { setTrEngine, GOOGLE_FAIL } from '../utils/faTranslate';

let calls = 0;
const google = (fa: string | null) => {
  calls = 0;
  globalThis.fetch = (async (url: string) => {
    if (String(url).includes('translate.googleapis')) calls++;
    return fa === null ? { ok: false } : { ok: true, json: async () => [[[fa]]] };
  }) as any;
};
after(() => { setTimeout(() => process.exit(), 100); }); // اتصال Firestore باز نماند

test('google mode: no AI key needed, result reused', async () => {
  setTrEngine('google'); google('سلام');
  assert.equal(await translateByEngine('Hallo zusammen'), 'سلام');
  assert.equal(await translateByEngine('Hallo zusammen'), 'سلام');
  assert.equal(calls, 1);
});
test('google mode: reports the Google error', async () => {
  setTrEngine('google'); google(null);
  await assert.rejects(translateByEngine('Guten Morgen'), { message: GOOGLE_FAIL });
});
test('auto mode: Google first', async () => {
  setTrEngine('auto'); google('خداحافظ');
  assert.equal(await translateByEngine('Auf Wiedersehen'), 'خداحافظ');
});
test('ai mode: never calls Google', async () => {
  setTrEngine('ai'); google('x');
  await assert.rejects(translateByEngine('Bis bald'));
  assert.equal(calls, 0);
});
