import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { FsSubtitle } from '../components/FsSubtitle';
import { setKnownWords } from '../utils/knownWords';
import { markVideoAdded } from '../utils/videoSmart';

test('fullscreen subtitle: only new words are dashed; click pauses and asks to add', async () => {
  const dom = new JSDOM('<div id="r"></div>');
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  setKnownWords([{ de: 'Wohnung' } as any]);
  let pauses = 0;
  const got: unknown[][] = [];
  const el = document.getElementById('r')!;
  const root = createRoot(el);
  await act(async () => root.render(
    <FsSubtitle text="Die Wohnung ist teuer." showDe fa="" seq={0}
      player={{ pause: () => { pauses++; return true; }, resume: () => {} }}
      onAdd={(...a) => got.push(a)} />
  ));
  const dashed = () => [...el.querySelectorAll('[data-new]')].map(n => n.textContent);
  assert.deepEqual(dashed(), ['teuer']);
  await act(async () => { (el.querySelector('[data-new]') as HTMLElement).click(); });
  assert.equal(pauses, 1);
  assert.deepEqual(got, [['teuer', 'teuer', true]]);
  await act(async () => markVideoAdded(['teuer']));
  assert.deepEqual(dashed(), []);
  await act(async () => root.unmount());
});

test('fullscreen subtitle: click on a library word opens its profile', async () => {
  const dom = new JSDOM('<div id="r"></div>');
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const entry = { id: '1', de: 'Wohnung', art: 'die' } as any;
  const got: unknown[][] = [];
  let added = 0;
  const el = document.getElementById('r')!;
  const root = createRoot(el);
  await act(async () => root.render(
    <FsSubtitle text="Die Wohnung ist teuer." showDe fa="" seq={0}
      player={{ pause: () => true, resume: () => {} }}
      onAdd={() => { added++; }}
      findWord={t => (t === 'Wohnung' ? entry : null)}
      onProfile={(...a) => got.push(a)} />
  ));
  await act(async () => { (el.querySelector('[aria-label="Wohnung"]') as HTMLElement).click(); });
  assert.deepEqual(got, [[entry, true]]);
  assert.equal(added, 0);
  await act(async () => root.unmount());
});
