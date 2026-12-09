import React, { useEffect, useRef, useState } from 'react';
import type { Word } from '../types';
import { QuickTranslatePopup } from './QuickTranslatePopup';

/**
 * لایهٔ سراسری «ترجمهٔ واژه با یک لمس»
 *
 * یک بار در App نصب می‌شود و برای کل برنامه کار می‌کند — تمرین یا بخش تازه نیاز به هیچ تنظیمی ندارد:
 *  • هر متن آلمانیِ غیرکلیکی (دارای dir="ltr") با یک لمس روی واژه، پاپ‌آپ ترجمه را باز می‌کند.
 *  • عناصر تعاملی (دکمه، لینک، ورودی، هر چیزی که مکان‌نمای pointer دارد)، تیترها و نوارها نادیده گرفته می‌شوند.
 *  • برای خارج‌کردن یک ناحیه (مثلاً روی کارت فلش‌کارت) کافی است data-no-lookup روی آن بگذاری.
 *  • مسیر قدیمی WordLookupModal هم همین پاپ‌آپ را از راه رویداد `wb-lookup-word` باز می‌کند.
 * اگر واژه از قبل در کتابخانه باشد هیچ پرسشی به هوش مصنوعی فرستاده نمی‌شود.
 */
export const LOOKUP_WORD_EVENT = 'wb-lookup-word';
export interface LookupDetail { word: string; cat?: string; level?: string; onClosed?: () => void }

const WORD_CH = /[A-Za-zÄÖÜäöüß]/;
const SKIP_SEL = 'button,a,input,textarea,select,label,summary,option,h1,h2,h3,header,nav,[role="button"],[role="tab"],[role="link"],[role="menuitem"],[contenteditable="true"],[data-no-lookup]';

/** واژهٔ زیر نقطهٔ لمس (فقط اگر نقطه واقعاً روی خود واژه باشد) */
function wordAtPoint(x: number, y: number): { word: string; el: Element } | null {
  const doc = document as any;
  let node: Node | null = null;
  let offset = 0;
  if (doc.caretPositionFromPoint) {
    const p = doc.caretPositionFromPoint(x, y);
    if (p) { node = p.offsetNode; offset = p.offset; }
  } else if (doc.caretRangeFromPoint) {
    const r = doc.caretRangeFromPoint(x, y);
    if (r) { node = r.startContainer; offset = r.startOffset; }
  }
  if (!node || node.nodeType !== Node.TEXT_NODE) return null;
  const text = node.textContent || '';
  let a = Math.min(offset, text.length);
  let b = a;
  while (a > 0 && /[\p{L}'’-]/u.test(text[a - 1])) a--;
  while (b < text.length && /[\p{L}'’-]/u.test(text[b])) b++;
  const raw = text.slice(a, b).replace(/^['’-]+|['’-]+$/g, '');
  if (raw.length < 2 || !WORD_CH.test(raw) || !/^[A-Za-zÄÖÜäöüß'’-]+$/.test(raw)) return null;
  // نقطه باید داخل مستطیل واژه باشد (caretRange به نزدیک‌ترین متن می‌چسبد)
  const range = document.createRange();
  range.setStart(node, a);
  range.setEnd(node, b);
  const rects = Array.from(range.getClientRects());
  const inside = rects.some(r => x >= r.left - 2 && x <= r.right + 2 && y >= r.top - 2 && y <= r.bottom + 2);
  if (!inside) return null;
  const el = node.parentElement;
  return el ? { word: raw, el } : null;
}

interface Props {
  words: Word[];
  onSaveWord: (data: Partial<Word>, isEdit: boolean) => void;
  onSelectWord: (w: Word) => void;
  onShowToast: (msg: string, isErr?: boolean) => void;
  /** با باز/بسته‌شدن پاپ‌آپ صدا زده می‌شود (App ثانیه‌شمار تمرین را متوقف می‌کند) */
  onOpenChange?: (open: boolean) => void;
}

export const GlobalWordLookup: React.FC<Props> = ({ words, onSaveWord, onSelectWord, onShowToast, onOpenChange }) => {
  const [req, setReq] = useState<(LookupDetail & { n: number }) | null>(null);
  const closedCb = useRef<(() => void) | undefined>(undefined);
  const counter = useRef(0);

  const open = (d: LookupDetail) => {
    const word = (d.word || '').trim();
    if (word.length < 2) { d.onClosed?.(); return; }
    closedCb.current?.();
    closedCb.current = d.onClosed;
    setReq({ ...d, word, n: ++counter.current });
  };
  const close = () => {
    setReq(null);
    const cb = closedCb.current;
    closedCb.current = undefined;
    cb?.();
  };

  useEffect(() => {
    const onEvt = (e: Event) => { const d = (e as CustomEvent<LookupDetail>).detail; if (d?.word) open(d); };
    window.addEventListener(LOOKUP_WORD_EVENT, onEvt);

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0) return;
      const t = e.target as Element | null;
      if (!t || !(t instanceof Element)) return;
      if (t.closest(SKIP_SEL)) return;
      if (t.closest('[role="dialog"][aria-label="ترجمه سریع"]')) return;
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed && sel.toString().trim()) return;
      // فقط متن آلمانی: نزدیک‌ترین dir صریح باید ltr باشد
      if (t.closest('[dir]')?.getAttribute('dir') !== 'ltr') return;
      // هر چیزی که خودش کلیک‌پذیر است (pointer) مسیر خودش را دارد
      if (getComputedStyle(t).cursor === 'pointer') return;
      const hit = wordAtPoint(e.clientX, e.clientY);
      if (!hit) return;
      if (getComputedStyle(hit.el).cursor === 'pointer') return;
      e.stopPropagation();
      e.preventDefault();
      open({ word: hit.word });
    };
    // capture: قبل از onClickهای بی‌pointer (مثل برگشت پشت فلش‌کارت) تا فقط ترجمه باز شود
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener(LOOKUP_WORD_EVENT, onEvt);
      document.removeEventListener('click', onClick, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { onOpenChange?.(!!req); }, [req, onOpenChange]);

  if (!req) return null;
  return (
    <QuickTranslatePopup
      key={req.n}
      query={req.word}
      words={words}
      defaultCat={req.cat}
      onClose={close}
      onSaveWord={onSaveWord}
      onSelectWord={onSelectWord}
      onShowToast={onShowToast}
    />
  );
};
