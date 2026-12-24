/**
 * تمام‌صفحهٔ پخش ویدیو: چیدمان را خود کامپوننت با CSS (fixed inset-0) می‌سازد و این هوک
 * در مرورگرهای پشتیبان (ویندوز، اندروید، iPad) نوار مرورگر را هم با Fullscreen API پنهان می‌کند.
 * آیفون این API را برای صفحه ندارد؛ آنجا همان لایهٔ fixed کل صفحه را می‌گیرد.
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

export function useVideoFullscreen(rootRef: RefObject<HTMLElement | null>) {
  const [fs, setFs] = useState(false);
  /** فقط اگر خودمان مرورگر را تمام‌صفحه کرده‌ایم، خودمان هم خارجش کنیم */
  const native = useRef(false);

  const leaveNative = useCallback(() => {
    if (!native.current) return;
    native.current = false;
    if (document.fullscreenElement) void document.exitFullscreen?.()?.catch(() => undefined);
  }, []);

  const enterFs = useCallback(() => {
    setFs(true);
    const el = document.documentElement;
    if (document.fullscreenElement || !el.requestFullscreen) return;
    native.current = true;
    void el.requestFullscreen()?.catch(() => { native.current = false; });
  }, []);

  const exitFs = useCallback(() => { setFs(false); leaveNative(); }, [leaveNative]);

  useEffect(() => {
    if (!fs) return;
    // خروج با Esc یا دکمهٔ برگشتِ خود مرورگر
    const onChange = () => {
      if (!document.fullscreenElement && native.current) { native.current = false; setFs(false); }
    };
    // capture تا Escape پیش از پنجرهٔ زیرین (که کل تمرین را می‌بندد) برسد
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      // اگر پنجرهٔ دیگری (مثلاً ترجمهٔ واژه) باز است، Escape مال همان است
      const other = Array.from(document.querySelectorAll('[role="dialog"]')).some(d => d !== rootRef.current && !d.contains(rootRef.current) && !d.closest('.hidden'));
      if (other) return;
      e.preventDefault();
      exitFs();
    };
    document.addEventListener('fullscreenchange', onChange);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [fs, exitFs, rootRef]);

  // پایان تمرین یا ترک صفحه
  useEffect(() => leaveNative, [leaveNative]);

  return { fs, enterFs, exitFs };
}
