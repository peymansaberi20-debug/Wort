import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { PeekWords } from '../components/PeekWords';
import { wordPool } from '../components/QuickAddPopup';
import { matchVocab } from '../utils/vocabFind';

const w = (de: string, art: string, fa: string, x: object = {}) => ({ id: art + de + fa, de, art, fa, ...x }) as any;
const lib = [w('stellen', '', 'گذاشتن'), w('Bank', 'die', 'بانک'), w('Bank', 'die', 'نیمکت'), w('essen', '', 'خوردن'), w('Essen', 'das', 'غذا'), w('anrufen', '', 'زنگ زدن', { prat: 'rief an' })];
const names = (t: string, start = false) => { const m = matchVocab(t, lib, start); return [m.sure.map(x => x.fa), m.guess.map(x => x.de)]; };
after(() => { setTimeout(() => process.exit(), 100); });

test('all meanings; wrong stem guesses are dropped', () => {
  assert.deepEqual(names('Bank'), [['بانک', 'نیمکت'], []]);
  assert.deepEqual(names('Stelle'), [[], []]);
  assert.deepEqual(names('stellt'), [[], ['stellen']]);
  assert.deepEqual(names('essen'), [['خوردن'], []]);
  assert.deepEqual(names('Essen'), [['غذا'], []]);
  assert.equal(names('Essen', true)[0].length, 2);
  assert.deepEqual(names('rief'), [[], []]);
  assert.deepEqual(matchVocab('rief', lib, false, ['an']).sure.map(x => x.de), ['anrufen']);
});

test('hover: own words need no network; a new word waits before the request', async () => {
  const dom = new JSDOM('<div id="r"></div>');
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  let calls = 0;
  globalThis.fetch = (async () => { calls++; return { ok: true, json: async () => [[['جا']]] }; }) as any;
  wordPool.current = lib;
  const el = document.getElementById('r')!;
  const root = createRoot(el);
  await act(async () => root.render(<PeekWords text="Die Bank hat eine Stelle" />));
  const token = (t: string) => el.querySelector(`[aria-label="${t}"]`) as HTMLElement;
  const enter = () => new dom.window.MouseEvent('pointerover', { bubbles: true });
  const hover = async (t: string) => {
    const e = enter();
    Object.defineProperty(e, 'pointerType', { value: 'mouse' });
    await act(async () => { token(t).dispatchEvent(e); });
  };
  await hover('Bank');
  assert.equal(el.querySelectorAll('[data-own]').length, 2);
  await act(async () => { await new Promise(r => setTimeout(r, 350)); });
  assert.equal(calls, 0);
  await hover('Stelle');
  assert.equal(calls, 0);
  await act(async () => { await new Promise(r => setTimeout(r, 350)); });
  assert.equal(calls, 1);
  assert.match(el.querySelector('[role="tooltip"]')!.textContent!, /جا/);
  await act(async () => root.unmount());
});

test('das Steuer is not shown as «مالیات»', async () => {
  const dom = new JSDOM('<div id="r"></div>');
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  wordPool.current = [w('Steuer', 'die', 'مالیات')];
  const el = document.getElementById('r')!;
  const root = createRoot(el);
  await act(async () => root.render(<PeekWords text="Wollen Sie das Steuer übernehmen?" />));
  const e = new dom.window.MouseEvent('pointerover', { bubbles: true });
  Object.defineProperty(e, 'pointerType', { value: 'mouse' });
  await act(async () => { el.querySelector('[aria-label="Steuer"]')!.dispatchEvent(e); });
  const tip = el.querySelector('[role="tooltip"]')!.textContent!;
  assert.match(tip, /فرمان/);
  assert.doesNotMatch(tip, /مالیات/);
  await act(async () => root.unmount());
});

test('pronouns and articles get no bubble', async () => {
  const dom = new JSDOM('<div id="r"></div>');
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  wordPool.current = [];
  const el = document.getElementById('r')!;
  const root = createRoot(el);
  await act(async () => root.render(<PeekWords text="Sie sieht die Bank" />));
  assert.equal(el.querySelector('[aria-label="Sie"]'), null);
  assert.equal(el.querySelector('[aria-label="die"]'), null);
  assert.ok(el.querySelector('[aria-label="sieht"]'));
  assert.equal(el.textContent, 'Sie sieht die Bank');
  await act(async () => root.unmount());
});
