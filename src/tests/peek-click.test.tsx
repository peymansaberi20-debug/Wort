import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { PeekWords } from '../components/PeekWords';
import { wordPool } from '../components/QuickAddPopup';
import { matchVocab } from '../utils/vocabFind';

const w = (de: string, art: string, fa: string, x: object = {}) => ({ id: art + de, de, art, fa, ...x }) as any;
const verbs = [
  w('Stelle', 'die', 'جا'), w('stellen', '', 'گذاشتن', { conj: 'stelle|stellst|stellt' }),
  w('herstellen', '', 'تولید کردن', { conj: 'stelle her|stellst her' }), w('bestellen', '', 'سفارش دادن', { conj: 'stelle' }),
  w('rufen', '', 'صدا زدن', { conj: 'rufe|rufst' }), w('anrufen', '', 'زنگ زدن', { conj: 'rufe an' }), w('geben', '', 'دادن', { conj: 'gebe|gibst|gibt' }),
];
const names = (t: string, particles: string[] = []) => matchVocab(t, verbs, false, particles).sure.map(x => x.de);
after(() => { setTimeout(() => process.exit(), 100); });

test('prefixed verbs need their prefix', () => {
  assert.deepEqual(names('stelle'), ['stellen']);
  assert.deepEqual(names('stelle', ['her']), ['herstellen', 'stellen']);
  assert.deepEqual(names('rufe'), ['rufen']);
  assert.deepEqual(names('rufe', ['an']), ['anrufen', 'rufen']);
  assert.deepEqual(names('gibt'), ['geben']);
  assert.deepEqual(names('Stelle'), ['Stelle']);
});

async function click(text: string, token: string, pool: any[]) {
  const dom = new JSDOM('<div id="r"></div>');
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, CustomEvent: dom.window.CustomEvent, IS_REACT_ACT_ENVIRONMENT: true });
  wordPool.current = pool;
  const got: any[] = [];
  const el = document.getElementById('r')!;
  const root = createRoot(el);
  await act(async () => root.render(<PeekWords text={text} onProfile={x => got.push(['profile', x.de, x.art])} onAdd={(d, _k, _w, art) => got.push(['add', d, art])} />));
  await act(async () => { el.querySelector(`[aria-label="${token}"]`)!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); });
  await act(async () => root.unmount());
  return got;
}

test('click opens what the bubble shows', async () => {
  assert.deepEqual(await click('Dann stelle ich ihr ein Schälchen.', 'stelle', verbs), [['profile', 'stellen', '']]);
  assert.deepEqual(await click('Wollen Sie das Steuer übernehmen?', 'Steuer', [w('Steuer', 'die', 'مالیات')]), [['add', 'Steuer', 'das']]);
  assert.deepEqual(await click('Die Steuer ist hoch.', 'Steuer', [w('Steuer', 'die', 'مالیات')]), [['profile', 'Steuer', 'die']]);
});
