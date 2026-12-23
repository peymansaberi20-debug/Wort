import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { pressBack } from '../utils/swipeBack';

test('pressBack closes only the topmost layer', () => {
  const { window } = new JSDOM('<div id="page"><button data-back id="a"></button></div>', { url: 'http://x/' });
  Object.assign(globalThis, { window, document: window.document, getComputedStyle: window.getComputedStyle.bind(window) });
  const hits: string[] = [];
  const add = (html: string) => window.document.body.insertAdjacentHTML('beforeend', html);
  window.document.addEventListener('click', e => hits.push((e.target as Element).id));
  add('<div role="dialog" id="d1" style="z-index:1000"><button title="بستن" id="b"></button></div>');
  add('<div role="dialog" class="hidden" style="z-index:9000"><button title="بستن" id="h"></button></div>');
  assert.equal(pressBack(), true);
  window.document.getElementById('d1')!.remove();
  assert.equal(pressBack(), true);
  assert.deepEqual(hits, ['b', 'a']);
  window.document.getElementById('a')!.remove();
  assert.equal(pressBack(), false);
});
