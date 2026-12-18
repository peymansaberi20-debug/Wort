import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';

/**
 * رفتار مشترک همهٔ پنجره‌ها (ModalBackdrop): z-index پشته‌ای، Escape فقط برای بالاترین پنجره،
 * قفل اسکرول شمارنده‌دار و کلیک بیرون. نیاز به jsdom دارد (devDependency)؛ اگر نصب نباشد تست رد می‌شود.
 */
let JSDOM: any = null;
try { JSDOM = (await import('jsdom')).JSDOM; } catch { /* jsdom نصب نیست */ }

const skip = !JSDOM;

async function setup() {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { pretendToBeVisual: true });
  const g = globalThis as any;
  g.window = dom.window; g.document = dom.window.document; g.KeyboardEvent = dom.window.KeyboardEvent;
  g.MouseEvent = dom.window.MouseEvent; g.HTMLElement = dom.window.HTMLElement; g.Node = dom.window.Node;
  g.IS_REACT_ACT_ENVIRONMENT = true;
  const { createRoot } = await import('react-dom/client');
  const { act } = await import('react');
  const { ModalBackdrop } = await import('../components/ModalBackdrop');
  const root = createRoot(document.getElementById('root')!);
  return { root, act, ModalBackdrop, window: dom.window as any };
}

const esc = (w: any) => w.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
const clickBackdrop = (w: any, el: Element) => {
  el.dispatchEvent(new w.MouseEvent('pointerdown', { bubbles: true }));
  el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
};

test('ModalBackdrop: nested modals stack, Escape closes only the top one, scroll lock is counted', { skip }, async () => {
  const { root, act, ModalBackdrop, window } = await setup();
  const closed: string[] = [];
  const App = ({ showB }: { showB: boolean }) => (
    <>
      <ModalBackdrop data-m="a" onClose={() => closed.push('a')} className="x">A</ModalBackdrop>
      {showB && <ModalBackdrop data-m="b" onClose={() => closed.push('b')} className="x">B</ModalBackdrop>}
    </>
  );
  await act(async () => { root.render(<App showB={false} />); });
  assert.equal(document.body.style.overflow, 'hidden');
  await act(async () => { root.render(<App showB />); });
  const za = Number((document.querySelector('[data-m="a"]') as HTMLElement).style.zIndex);
  const zb = Number((document.querySelector('[data-m="b"]') as HTMLElement).style.zIndex);
  assert.ok(zb > za, `later modal must sit above (a=${za}, b=${zb})`);
  assert.ok(za < 2400, 'normal modals stay below dropdown/toast layers');

  await act(async () => { esc(window); });
  assert.deepEqual(closed, ['b']);

  await act(async () => { root.render(<App showB={false} />); });
  assert.equal(document.body.style.overflow, 'hidden', 'still locked while one modal remains');
  await act(async () => { esc(window); });
  assert.deepEqual(closed, ['b', 'a']);
  await act(async () => { root.render(<></>); });
  assert.equal(document.body.style.overflow, '', 'scroll restored after the last modal closes');
});

test('ModalBackdrop: outside click closes, inner click and drag-from-inside do not', { skip }, async () => {
  const { root, act, ModalBackdrop, window } = await setup();
  let closes = 0;
  await act(async () => {
    root.render(<ModalBackdrop data-m="a" onClose={() => { closes++; }}><button data-in>inside</button></ModalBackdrop>);
  });
  const bd = document.querySelector('[data-m="a"]') as HTMLElement;
  const inner = document.querySelector('[data-in]') as HTMLElement;
  await act(async () => { clickBackdrop(window, inner); });
  assert.equal(closes, 0);
  await act(async () => { // فشردن داخل، رها کردن روی پس‌زمینه (انتخاب متن)
    inner.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true }));
    bd.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  });
  assert.equal(closes, 0);
  await act(async () => { clickBackdrop(window, bd); });
  assert.equal(closes, 1);
  await act(async () => { root.render(<></>); });
});

test('ModalBackdrop: closeOnEscape=false / active=false / embedded do not take part', { skip }, async () => {
  const { root, act, ModalBackdrop, window } = await setup();
  let n = 0;
  await act(async () => {
    root.render(<>
      <ModalBackdrop data-m="hidden" active={false} onClose={() => { n += 10; }}>h</ModalBackdrop>
      <ModalBackdrop data-m="emb" embedded embeddedClassName="emb" onClose={() => { n += 100; }}>e</ModalBackdrop>
      <ModalBackdrop data-m="busy" closeOnEscape={false} onClose={() => { n += 1; }}>b</ModalBackdrop>
    </>);
  });
  assert.equal(document.querySelector('[data-m="hidden"]')!.className, 'hidden');
  assert.equal(document.querySelector('[data-m="emb"]')!.className, 'emb');
  await act(async () => { esc(window); });
  assert.equal(n, 0, 'busy top modal swallows Escape; hidden/embedded never close');
  await act(async () => { root.render(<></>); });
  assert.equal(document.body.style.overflow, '');
});
