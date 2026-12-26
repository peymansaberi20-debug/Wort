import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchSubs } from '../utils/shadowFetchSubs';

const reply = (lang: string, availableLangs: string[]) => ({ ok: true, status: 200, json: async () => ({ lang, availableLangs, content: [{ text: lang, offset: 0, duration: 1000 }] }) });

test('German under another code is fetched; English is never returned as German', async () => {
  const asked: string[] = [];
  globalThis.fetch = (async (u: string) => {
    const lang = new URL(u).searchParams.get('lang')!;
    asked.push(lang);
    return lang === 'de-DE' ? reply('de-DE', []) : reply('en', ['en', 'de-DE']);
  }) as any;
  assert.equal((await fetchSubs('a')).lang, 'de-DE');
  assert.deepEqual(asked, ['de', 'de-DE']);
  globalThis.fetch = (async () => reply('en', ['en'])) as any;
  await assert.rejects(fetchSubs('b'), /زیرنویس آلمانی/);
  assert.equal((await fetchSubs('c', 'fa')).lang, 'en');
});
