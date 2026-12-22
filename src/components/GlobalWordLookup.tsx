import React, { useEffect, useRef, useState } from 'react';
import { Languages } from 'lucide-react';
import type { Word } from '../types';
import { QuickTranslatePopup } from './QuickTranslatePopup';
import { PhraseTranslatePopup, MAX_PHRASE_CHARS } from './PhraseTranslatePopup';

/**
 * لایهٔ سراسری «ترجمهٔ واژه با یک لمس»
 *
 * یک بار در App نصب می‌شود و برای کل برنامه کار می‌کند — تمرین یا بخش تازه نیاز به هیچ تنظیمی ندارد:
 *  • هر متن آلمانیِ غیرکلیکی (دارای dir="ltr") با یک لمس روی واژه، پاپ‌آپ ترجمه را باز می‌کند.
 *  • عناصر تعاملی (دکمه، لینک، ورودی، هر چیزی که مکان‌نمای pointer دارد)، تیترها و نوارها نادیده گرفته می‌شوند.
 *  • برای خارج‌کردن یک ناحیه (مثلاً روی کارت فلش‌کارت) کافی است data-no-lookup روی آن بگذاری.
 *  • مسیر قدیمی WordLookupModal هم همین پاپ‌آپ را از راه رویداد `wb-lookup-word` باز می‌کند.
 * اگر واژه از قبل در کتابخانه باشد هیچ پرسشی به هوش مصنوعی فرستاده نمی‌شود.
 *
 * ترجمهٔ جمله و چند کلمهٔ پشت‌سرهم:
 *  • کامپیوتر: متن را با موس انتخاب کن → ایکون ترجمه (Languages) بالای انتخاب ظاهر می‌شود.
 *  • گوشی: متن را با نگه‌داشتن انگشت انتخاب کن (و با دستگیره‌ها گسترش بده) → همان دکمه ظاهر می‌شود.
 *  • گوشی (راه ساده‌تر): روی یک واژه بزن؛ در پاپ‌آپ دکمهٔ «ترجمهٔ کل جمله» هست.
 */
export const LOOKUP_WORD_EVENT = 'wb-lookup-word';
export interface LookupDetail { word: string; cat?: string; level?: string; onClosed?: () => void; sentence?: string }

const WORD_CH = /[A-Za-zÄÖÜäöüß]/;
const SKIP_SEL = 'button,a,input,textarea,select,label,summary,option,h1,h2,h3,header,nav,[role="button"],[role="tab"],[role="link"],[role="menuitem"],[contenteditable="true"],[data-no-lookup]';

/** واژهٔ زیر نقطهٔ لمس (فقط اگر نقطه واقعاً روی خود واژه باشد) */
function wordAtPoint(x: number, y: number): { word: string; el: Element; sentence: string } | null {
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
  if (!el) return null;
  let sentence = '';
  try { sentence = sentenceAround(node, a); } catch { sentence = ''; }
  return { word: raw, el, sentence };
}


const ARABIC_RE = /[\u0600-\u06FF]/;
const ARABIC_G = /[\u0600-\u06FF]/g;
const BLOCK_SEL = 'p,li,blockquote,td,dd,div,section,article';

/** جملهٔ دور واژه (از نقطه/!/? قبلی تا بعدی). اگر متن اطراف فارسی داشت، فقط خودِ گرهٔ متنی. */
function sentenceAround(node: Node, a: number): string {
  const cut = (full: string, idx: number): string => {
    let st = idx;
    while (st > 0 && !/[.!?…\n]/.test(full[st - 1])) st--;
    let en = idx;
    while (en < full.length && !/[.!?…\n]/.test(full[en])) en++;
    if (en < full.length) en++;
    return full.slice(st, en).replace(/\s+/g, ' ').trim();
  };
  const own = node.textContent || '';
  let out = '';
  const block = node.parentElement?.closest(BLOCK_SEL) || null;
  if (block && (block.textContent || '').length <= 1500) {
    const full = block.textContent || '';
    const tw = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    let pos = 0;
    let n: Node | null;
    let found = false;
    while ((n = tw.nextNode())) {
      if (n === node) { found = true; break; }
      pos += (n.textContent || '').length;
    }
    if (found) out = cut(full, pos + a);
  }
  if (!out || ARABIC_RE.test(out)) out = cut(own, a);
  if (ARABIC_RE.test(out)) return '';
  return out;
}

/** انتخاب فعلیِ کاربر (اگر قابل‌ترجمه باشد) */
interface PickedSel { text: string; context: string; rect: DOMRect }
function readSelection(): PickedSel | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
  const text = sel.toString().replace(/\s+/g, ' ').trim();
  if (text.length < 2 || text.length > MAX_PHRASE_CHARS) return null;
  if (!/[A-Za-zÄÖÜäöüß]{2}/.test(text)) return null;
  // متنِ فارسیِ زیاد = انتخاب از رابط فارسی، نه متن آلمانی
  if ((text.match(ARABIC_G) || []).length > text.length * 0.2) return null;
  const range = sel.getRangeAt(0);
  const root = range.commonAncestorContainer;
  const el = root.nodeType === Node.ELEMENT_NODE ? (root as Element) : root.parentElement;
  if (!el) return null;
  if (el.closest(SKIP_SEL)) return null;
  if (el.closest('[role="dialog"][aria-label="ترجمه سریع"],[role="dialog"][aria-label="ترجمه جمله"]')) return null;
  const rect = range.getBoundingClientRect();
  if (!rect || (rect.width === 0 && rect.height === 0)) return null;
  const blk = el.closest(BLOCK_SEL);
  let context = blk ? (blk.textContent || '').replace(/\s+/g, ' ').trim() : '';
  if (context.length > 600 || ARABIC_RE.test(context)) context = '';
  return { text, context, rect };
}

interface Props {
  words: Word[];
  onSaveWord: (data: Partial<Word>, isEdit: boolean) => void;
  onSelectWord: (w: Word) => void;
  /** با باز/بسته‌شدن پاپ‌آپ صدا زده می‌شود (App ثانیه‌شمار تمرین را متوقف می‌کند) */
  onOpenChange?: (open: boolean) => void;
}

export const GlobalWordLookup: React.FC<Props> = ({ words, onSaveWord, onSelectWord, onOpenChange }) => {
  const [req, setReq] = useState<(LookupDetail & { n: number }) | null>(null);
  const closedCb = useRef<(() => void) | undefined>(undefined);
  const counter = useRef(0);
  const [phrase, setPhrase] = useState<{ text: string; context?: string; n: number } | null>(null);
  const [chip, setChip] = useState<{ left: number; top: number; text: string; context: string } | null>(null);
  const pressed = useRef(false);
  const lastPointer = useRef<string>('mouse');

  const open = (d: LookupDetail) => {
    const word = (d.word || '').trim();
    if (word.length < 2) { d.onClosed?.(); return; }
    closedCb.current?.();
    closedCb.current = d.onClosed;
    setPhrase(null);
    setReq({ ...d, word, n: ++counter.current });
  };
  const openPhrase = (text: string, context?: string) => {
    setChip(null);
    try { window.getSelection()?.removeAllRanges(); } catch { /* ignore */ }
    setReq(null);
    setPhrase({ text, context, n: ++counter.current });
  };
  const closePhrase = () => setPhrase(null);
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
      if (t.closest('[role="dialog"][aria-label="ترجمه سریع"],[role="dialog"][aria-label="ترجمه جمله"]')) return;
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
      open({ word: hit.word, sentence: hit.sentence });
    };
    // capture: قبل از onClickهای بی‌pointer (مثل برگشت پشت فلش‌کارت) تا فقط ترجمه باز شود
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener(LOOKUP_WORD_EVENT, onEvt);
      document.removeEventListener('click', onClick, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── انتخاب جمله/چند کلمه (موس در کامپیوتر، انتخاب لمسی در گوشی) ──
  useEffect(() => {
    let timer: number | undefined;
    let raf = 0;
    const place = (p: PickedSel) => {
      const W = window.innerWidth, H = window.innerHeight;
      const BW = 36, BH = 36; // هم‌اندازهٔ جعبهٔ ایکون‌های برنامه (--ico-box)
      const left = Math.min(Math.max(p.rect.left + p.rect.width / 2 - BW / 2, 8), Math.max(8, W - BW - 8));
      // بالای متن انتخاب‌شده. روی لمس، منوی خودِ سیستم‌عامل (کپی/…) درست بالای انتخاب باز می‌شود؛
      // پس دکمه کمی بالاتر از آن می‌نشیند تا روی هم نیفتند.
      const gap = lastPointer.current === 'mouse' ? 8 : 58;
      let top = p.rect.top - BH - gap;
      if (top < 8) top = Math.min(p.rect.bottom + 12, H - BH - 8); // جای بالا نیست → زیر متن
      setChip({ left, top, text: p.text, context: p.context });
    };
    const refresh = () => {
      if (pressed.current) return; // وسط کشیدنِ موس دکمه سوسو نزند
      const p = readSelection();
      if (!p) { setChip(c => (c ? null : c)); return; }
      place(p);
    };
    const later = (ms: number) => { window.clearTimeout(timer); timer = window.setTimeout(refresh, ms); };
    const onDown = (e: PointerEvent) => {
      lastPointer.current = e.pointerType || 'mouse';
      if ((e.target as Element | null)?.closest?.('[data-phrase-chip]')) return;
      pressed.current = e.pointerType === 'mouse';
    };
    const onUp = () => { if (pressed.current) { pressed.current = false; later(30); } };
    const onSelChange = () => later(lastPointer.current === 'mouse' ? 120 : 350);
    const onKey = (e: KeyboardEvent) => { if (e.shiftKey || e.key === 'Escape') later(60); };
    const onMove = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; setChip(c => { if (!c) return c; const p = readSelection(); if (!p) return null; return c; }); refresh(); });
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointerup', onUp, true);
    document.addEventListener('pointercancel', onUp, true);
    document.addEventListener('selectionchange', onSelChange);
    document.addEventListener('keyup', onKey);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      window.clearTimeout(timer);
      if (raf) cancelAnimationFrame(raf);
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('pointerup', onUp, true);
      document.removeEventListener('pointercancel', onUp, true);
      document.removeEventListener('selectionchange', onSelChange);
      document.removeEventListener('keyup', onKey);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, []);

  useEffect(() => { onOpenChange?.(!!req || !!phrase); }, [req, phrase, onOpenChange]);

  const chipNode = chip && !req && !phrase ? (
    <button
      type="button"
      data-phrase-chip
      data-no-lookup
      aria-label="ترجمهٔ متن انتخاب‌شده"
      // نگه‌داشتن انتخاب: دکمه نباید فوکوس/انتخاب را بردارد (موس و لمس)
      onMouseDown={e => e.preventDefault()}
      onPointerDown={e => e.preventDefault()}
      onTouchStart={e => e.preventDefault()}
      onClick={e => {
        e.preventDefault();
        e.stopPropagation();
        const t = chip.text;
        if (!/\s/.test(t)) {
          const w = t.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
          setChip(null);
          try { window.getSelection()?.removeAllRanges(); } catch { /* ignore */ }
          if (w.length >= 2) open({ word: w });
          return;
        }
        openPhrase(t, chip.context);
      }}
      title="ترجمه"
      data-no-ico
      style={{
        position: 'fixed', left: chip.left, top: chip.top, zIndex: 2147483000, width: 36, height: 36, padding: 0,
        background: 'var(--c-card, #fff)', color: 'var(--c-primary, #4f46e5)',
        border: '1px solid color-mix(in srgb, var(--c-muted, #64748b) 32%, transparent)',
        borderRadius: 10, boxShadow: '0 4px 14px rgba(0,0,0,.18)',
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
      }}
      className="active:scale-95"
    >
      <Languages style={{ width: 18, height: 18, strokeWidth: 1.75 }} aria-hidden="true" />
    </button>
  ) : null;

  return (
    <>
      {chipNode}
      {phrase && <PhraseTranslatePopup key={`p${phrase.n}`} text={phrase.text} context={phrase.context} onClose={closePhrase} />}
      {req && (
        <QuickTranslatePopup
          key={req.n}
          query={req.word}
          words={words}
          defaultCat={req.cat}
          sentence={req.sentence}
          onTranslateSentence={s => openPhrase(s)}
          onClose={close}
          onSaveWord={onSaveWord}
          onSelectWord={onSelectWord}
        />
      )}
    </>
  );
};
