/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef } from 'react';

/**
 * ناوبری با کشیدن انگشت:
 *  - کشیدن به راست = برگشت (هر بار فقط یک صفحه)
 *  - کشیدن به چپ  = جلو (فقط به صفحه‌ای که تازه از آن برگشته‌ای؛ مثل مرورگر و iOS)
 * تب‌ها دیگر با سوایپ به‌ترتیب جابه‌جا نمی‌شوند. منطق «برگشت» در swipeBack.ts است.
 */

export type SwipeDir = 'back' | 'forward';

const MIN_DX = 70;        // حداقل مسافت افقی (px)
const MAX_DY_RATIO = 0.6; // نسبت حداکثر حرکت عمودی به افقی (اسکرول عمودی نباید تب عوض کند)
const MAX_MS = 700;       // حداکثر مدت حرکت
const EDGE = 24;          // لبه‌های صفحه برای ژست «برگشت» سیستم/مرورگر نادیده گرفته می‌شود

const BLOCK_SELECTOR = [
  'input', 'textarea', 'select', '[contenteditable="true"]', '[contenteditable=""]',
  '[data-no-swipe]', '[role="slider"]',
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
 * @param onSwipe  برگشت یا جلو
 * @param enabled  false → هیچ سوایپی کار نکند
 */
export function useSwipeNav(onSwipe: (dir: SwipeDir) => void, enabled: boolean) {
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

      cbRef.current(dx > 0 ? 'back' : 'forward');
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
  }, []);
}
