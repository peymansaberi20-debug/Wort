import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';

/**
 * سربرگ تمرین‌های گرامر (GramPanel + useGramHeader):
 *  • بدون ثبت: فقط فلش برگشت (→ لیست اصلی) و بدون پرینتر
 *  • با ثبت back/print: همان دو آیکون، کلیک → کنترل‌کنندهٔ تمرین
 *  • با پایان جلسه (ثبت null) هر دو آیکون برمی‌گردند به حالت پیش‌فرض
 * نیاز به jsdom دارد؛ اگر نصب نباشد تست رد می‌شود.
 */
let JSDOM: any = null;
try { JSDOM = (await import('jsdom')).JSDOM; } catch { /* jsdom نصب نیست */ }
const skip = !JSDOM;

async function setup() {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { pretendToBeVisual: true });
  const g = globalThis as any;
  g.window = dom.window; g.document = dom.window.document; g.HTMLElement = dom.window.HTMLElement; g.Node = dom.window.Node;
  g.MouseEvent = dom.window.MouseEvent;
  g.IS_REACT_ACT_ENVIRONMENT = true;
  const { createRoot } = await import('react-dom/client');
  const { act } = await import('react');
  const { GramPanel, useGramHeader } = await import('../components/GameTab');
  return { root: createRoot(document.getElementById('root')!), act, GramPanel, useGramHeader, window: dom.window as any };
}

const btn = (title: string) => document.querySelector(`button[title="${title}"]`) as HTMLButtonElement | null;
const click = (w: any, el: Element) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));

test('GramPanel header: back arrow replaces ✕, print icon appears only while the exercise registers it', { skip }, async () => {
  const { root, act, GramPanel, useGramHeader, window } = await setup();
  const log: string[] = [];
  const Trainer = ({ running }: { running: boolean }) => {
    useGramHeader({
      back: running ? () => log.push('back-to-setup') : null,
      print: running ? () => log.push('print-session') : null,
    });
    return <div>trainer</div>;
  };
  const App = ({ running }: { running: boolean }) => (
    <GramPanel mode="konnektoren" active onClose={() => log.push('close-list')}>
      <Trainer running={running} />
    </GramPanel>
  );

  // صفحهٔ شروع: فلش برگشت هست و ✕ نیست؛ پرینتر نیست؛ فلش → لیست اصلی
  await act(async () => { root.render(<App running={false} />); });
  assert.ok(btn('بازگشت'), 'back arrow present');
  assert.equal(btn('خروج از تمرین'), null, 'old ✕ gone');
  assert.equal(btn('چاپ'), null, 'no print on setup page');
  await act(async () => { click(window, btn('بازگشت')!); });
  assert.deepEqual(log, ['close-list']);

  // داخل تمرین: پرینتر ظاهر می‌شود؛ فلش → تنظیمات همان تمرین (نه لیست اصلی)
  log.length = 0;
  await act(async () => { root.render(<App running />); });
  assert.ok(btn('چاپ'), 'print icon while running');
  await act(async () => { click(window, btn('چاپ')!); });
  await act(async () => { click(window, btn('بازگشت')!); });
  assert.deepEqual(log, ['print-session', 'back-to-setup']);

  // بازگشت به تنظیمات: پرینتر محو و فلش دوباره به لیست اصلی می‌رود
  log.length = 0;
  await act(async () => { root.render(<App running={false} />); });
  assert.equal(btn('چاپ'), null);
  await act(async () => { click(window, btn('بازگشت')!); });
  assert.deepEqual(log, ['close-list']);
  await act(async () => { root.unmount(); });
});
