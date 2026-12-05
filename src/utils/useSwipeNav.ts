/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef } from 'react';

/**
 * ناوبری با کشیدن انگشت (سوایپ چپ/راست) — برای تب‌های اصلی و زیرتب‌ها.
 *
 * طرز کار:
 *  1) useSwipeNav (یک بار، در App) سوایپ را تشخیص می‌دهد و ابتدا رویداد cancelable با نام
 *     'wb-swipe' روی window می‌فرستد.
 *  2) اگر یک زیرتب (useSwipeSubTabs) آن را مصرف کرد، فقط زیرتب عوض می‌شود.
 *  3) در غیر این صورت، تب اصلی عوض می‌شود.
 *
 * dir = +1 یعنی «تب بعدی» و dir = -1 یعنی «تب قبلی» (طبق ترتیب آرایه).
 */

export const SWIPE_EVENT = 'wb-swipe';
export type SwipeDir = 1 | -1;

const MIN_DX = 70;        // حداقل مسافت افقی (px)
const MAX_DY_RATIO = 0.6; // نسبت حداکثر حرکت عمودی به افقی (اسکرول عمودی نباید تب عوض کند)
const MAX_MS = 700;       // حداکثر مدت حرکت
const EDGE = 24;          // لبه‌های صفحه برای ژست «برگشت» سیستم/مرورگر نادیده گرفته می‌شود

const BLOCK_SELECTOR = [
  'input', 'textarea', 'select', '[contenteditable="true"]', '[contenteditable=""]',
  '[data-no-swipe]', '[role="slider"]', '[role="dialog"]', '[role="alertdialog"]',
  'audio', 'video', 'canvas'
].join(',');

/** آیا شروع لمس روی عنصری است که سوایپ نباید روی آن کار کند؟ */
function isBlockedTarget(start: Element | null): boolean {
  if (!start || !(start instanceof Element)) return false;
  if (start.closest(BLOCK_SELECTOR)) return true;
  // هر والدی که خودش افقی اسکرول می‌شود (جدول، نوار تب، کاروسل…)
  let el: Element | null = start;
  while (el && el !== document.body) {
    if (el instanceof HTMLElement && el.scrollWidth > el.clientWidth + 2) {
      const ox = getComputedStyle(el).overflowX;
      if (ox === 'auto' || ox === 'scroll') return true;
    }
    el = el.parentElement;
  }
  return false;
}

/**
 * یک بار در App صدا زده شود.
 * @param onSwipe  تغییر تب اصلی (فقط اگر هیچ زیرتبی رویداد را مصرف نکرده باشد)
 * @param enabled  false → هیچ سوایپی کار نکند (مثلاً وقتی پاپ‌آپ باز است)
 * @param rtl      رابط فارسی راست‌به‌چپ است؛ اگر جهت برعکس شد این را false کن
 */
export function useSwipeNav(onSwipe: (dir: SwipeDir) => void, enabled: boolean, rtl = true) {
  const cbRef = useRef(onSwipe);
  cbRef.current = onSwipe;
  const enRef = useRef(enabled);
  enRef.current = enabled;

  useEffect(() => {
    let sx = 0, sy = 0, st = 0;
    let armed = false;

    const onStart = (e: TouchEvent) => {
      armed = false;
      if (!enRef.current || e.touches.length !== 1) return;
      const t = e.touches[0];
      if (t.clientX < EDGE || t.clientX > window.innerWidth - EDGE) return;
      if (isBlockedTarget(e.target as Element)) return;
      sx = t.clientX; sy = t.clientY; st = Date.now();
      armed = true;
    };

    const onEnd = (e: TouchEvent) => {
      if (!armed) return;
      armed = false;
      if (!enRef.current) return;
      const t = e.changedTouches[0];
      if (!t) return;
      const dx = t.clientX - sx;
      const dy = t.clientY - sy;
      if (Math.abs(dx) < MIN_DX) return;
      if (Math.abs(dy) > Math.abs(dx) * MAX_DY_RATIO) return;
      if (Date.now() - st > MAX_MS) return;
      // اگر کاربر متنی را انتخاب کرده، سوایپ نیست
      const sel = window.getSelection?.();
      if (sel && sel.toString().length > 0) return;

      // RTL: کشیدن انگشت به راست = تب بعدی (که در نوار تب سمت چپ است)
      const dir: SwipeDir = (rtl ? dx > 0 : dx < 0) ? 1 : -1;
      const ev = new CustomEvent(SWIPE_EVENT, { detail: { dir }, cancelable: true });
      // dispatchEvent فقط وقتی true برمی‌گرداند که هیچ زیرتبی preventDefault نکرده باشد
      if (window.dispatchEvent(ev)) cbRef.current(dir);
    };

    const onCancel = () => { armed = false; };

    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchend', onEnd, { passive: true });
    document.addEventListener('touchcancel', onCancel, { passive: true });
    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchend', onEnd);
      document.removeEventListener('touchcancel', onCancel);
    };
  }, [rtl]);
}

/**
 * برای هر کامپوننتی که زیرتب دارد.
 * tabs را به همان ترتیبی بده که در UI نمایش داده می‌شوند.
 * تا وقتی enabled=true است، سوایپ بین همین زیرتب‌ها می‌چرخد و تب اصلی عوض نمی‌شود
 * (در اولین/آخرین زیرتب هم چیزی عوض نمی‌شود تا تصادفاً از صفحه خارج نشوی).
 * اگر زیرتب‌ها تو در تو هستند، عمیق‌ترین اول رویداد را می‌گیرد (effect فرزند زودتر ثبت می‌شود).
 */
export function useSwipeSubTabs<T extends string>(
  tabs: readonly T[],
  active: T,
  setActive: (t: T) => void,
  enabled = true
) {
  const ref = useRef({ tabs, active, setActive });
  ref.current = { tabs, active, setActive };

  useEffect(() => {
    if (!enabled) return;
    const handler = (e: Event) => {
      if (e.defaultPrevented) return;
      const dir = (e as CustomEvent).detail?.dir as SwipeDir | undefined;
      if (!dir) return;
      const { tabs, active, setActive } = ref.current;
      const i = tabs.indexOf(active);
      if (i < 0) return;
      e.preventDefault(); // مصرف شد
      const next = tabs[i + dir];
      if (next !== undefined) {
        setActive(next);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener(SWIPE_EVENT, handler);
    return () => window.removeEventListener(SWIPE_EVENT, handler);
  }, [enabled]);
}
