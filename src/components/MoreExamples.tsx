/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * MoreExamples.tsx — «مثال‌های بیشتر» (لایهٔ سراسری)
 *
 * یک بار در App نصب می‌شود (<MoreExamplesHost/>)؛ هر جا که مثال ۱ و ۲ نمایش داده می‌شود کافی است
 * <MoreExamplesBtn wordId={w.id}/> بگذاری (یا openMoreExamples(w.id) صدا بزنی) — بدون تنظیم دیگر.
 *
 * منبع: ۱) بانک آفلاین Tatoeba  ۲) de.wiktionary  ۳) هوش مصنوعی (فقط به‌درخواست).
 * ترجمه: پنهان؛ با چشم نمایش/پنهان می‌شود. اگر در حافظهٔ مشترک نبود، یک‌بار با هوش مصنوعی ساخته و
 * برای همیشه (برای همهٔ کاربران) ذخیره می‌شود.
 * «افزودن به مثال‌های من»: می‌پرسد جایگزین مثال ۱ یا ۲ شود؛ فقط روی واژهٔ همین کاربر اعمال می‌شود.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookPlus, CirclePlay, Eye, EyeOff, Plus, Sparkles, Volume2, X } from 'lucide-react';
import type { Word } from '../types';
import { ModalBackdrop } from './ModalBackdrop';
import { IconBtn } from './IconBtn';
import { speak } from '../utils/audio';
import { YouGlishModal } from './YouGlishPlayer';
import { showToast } from '../utils/feedback';
import { hasApiKey } from '../utils/aiProvider';
import {
  aiExamples, baseOf, cachedTranslation, existingKeys, tatoebaExamples, translateOnce, wiktionaryExamples,
  type ExampleItem
} from '../utils/exampleBank';

export const MORE_EXAMPLES_EVENT = 'wb-more-examples';

/** باز کردن پاپ‌آپ برای یک واژه (از هر جای برنامه) */
export const openMoreExamples = (target: string | Word): void => {
  if (typeof window === 'undefined' || !target) return;
  const detail = typeof target === 'string' ? { wordId: target } : { wordId: target.id, temp: target };
  window.dispatchEvent(new CustomEvent(MORE_EXAMPLES_EVENT, { detail }));
};

/** دکمهٔ آیکونی کنار مثال ۱ و ۲ */
export const MoreExamplesBtn: React.FC<{ wordId: string; className?: string }> = ({ wordId, className = '' }) => (
  <button
    type="button"
    title="مثال‌های بیشتر"
    aria-label="مثال‌های بیشتر"
    data-no-lookup
    onClick={e => { e.stopPropagation(); openMoreExamples(wordId); }}
    className={`w-8 h-8 inline-flex items-center justify-center rounded-lg text-primary hover:bg-primary-50 dark:hover:bg-primary-950/40 flex-shrink-0 ${className}`}
  >
    <BookPlus size={18} />
  </button>
);

/** دکمهٔ «در ویدیو بشنو» — هم‌شکل و همرنگ «مثال‌های بیشتر»؛ بدون onOpen خودش پنجره را باز می‌کند */
export const VideoBtn: React.FC<{ query: string; onOpen?: () => void }> = ({ query, onOpen }) => {
  const [open, setOpen] = useState(false);
  return (
    <span className="inline-flex flex-shrink-0" data-no-lookup onClick={e => e.stopPropagation()}>
      <button
        type="button"
        title="در ویدیو بشنو"
        aria-label="در ویدیو بشنو"
        onClick={() => (onOpen ? onOpen() : setOpen(true))}
        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-primary hover:bg-primary-50 dark:hover:bg-primary-950/40"
      >
        <CirclePlay size={18} />
      </button>
      {open && <YouGlishModal query={query} onClose={() => setOpen(false)} />}
    </span>
  );
};

const PAGE = 6;
const SRC_LABEL: Record<string, string> = { tatoeba: 'Tatoeba', wiktionary: 'Wiktionary', ai: 'AI' };

const trunc = (s: string, n = 60) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

interface PopupProps {
  word: Word;
  onClose: () => void;
  onPatchWord: (word: Word, patch: Partial<Word>) => void;
}

const MoreExamplesPopup: React.FC<PopupProps> = ({ word, onClose, onPatchWord }) => {
  const [items, setItems] = useState<ExampleItem[]>([]);
  const [shown, setShown] = useState(PAGE);
  const [loading, setLoading] = useState<'' | 'tatoeba' | 'wiktionary' | 'ai'>('tatoeba');
  const [wiktDone, setWiktDone] = useState(false);
  const [aiBatch, setAiBatch] = useState(0);
  const [fa, setFa] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [busyFa, setBusyFa] = useState<Record<string, boolean>>({});
  const [adding, setAdding] = useState<ExampleItem | null>(null);
  const [empty, setEmpty] = useState(false);
  const wordRef = useRef(word);
  wordRef.current = word;

  const append = useCallback((more: ExampleItem[]) => {
    setItems(prev => {
      const have = new Set(prev.map(i => i.de.toLowerCase().replace(/[.!?…]+$/g, '')));
      return [...prev, ...more.filter(m => !have.has(m.de.toLowerCase().replace(/[.!?…]+$/g, '')))];
    });
    setFa(prev => {
      const next = { ...prev };
      more.forEach(m => { if (m.fa && !next[m.key]) next[m.key] = m.fa; });
      return next;
    });
  }, []);

  const loadWikt = useCallback(async (auto = false) => {
    setLoading('wiktionary');
    try {
      const skip = existingKeys(wordRef.current);
      const rows = await wiktionaryExamples(wordRef.current, skip);
      setWiktDone(true);
      append(rows);
      if (!rows.length && !auto) showToast('در ویکی‌واژه مثالی برای این واژه نبود.');
      return rows.length;
    } finally { setLoading(''); }
  }, [append]);

  // ۱) آفلاین؛ اگر چیزی نبود → خودکار ویکی‌واژه
  useEffect(() => {
    let dead = false;
    (async () => {
      const skip = existingKeys(word);
      const rows = await tatoebaExamples(word, skip).catch(() => null);
      if (dead) return;
      if (rows && rows.length) { append(rows); setLoading(''); return; }
      const n = await loadWikt(true);
      if (dead) return;
      if (!n) setEmpty(true);
    })();
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word.id]);

  const toggleFa = async (it: ExampleItem) => {
    const isOpen = !!open[it.key];
    if (isOpen) { setOpen(o => ({ ...o, [it.key]: false })); return; }
    setOpen(o => ({ ...o, [it.key]: true }));
    if (fa[it.key]) return;
    setBusyFa(b => ({ ...b, [it.key]: true }));
    try {
      const t = await translateOnce(it.de);
      setFa(f => ({ ...f, [it.key]: t }));
    } catch (e: any) {
      setOpen(o => ({ ...o, [it.key]: false }));
      showToast(String(e?.message || e), true);
    } finally { setBusyFa(b => ({ ...b, [it.key]: false })); }
  };

  const moreAi = async () => {
    if (loading) return;
    setLoading('ai');
    try {
      const rows = await aiExamples(wordRef.current, aiBatch, items.map(i => i.de));
      setAiBatch(b => b + 1);
      append(rows);
      setShown(s => Math.max(s, items.length + rows.length));
    } catch (e: any) {
      showToast(String(e?.message || e), true);
    } finally { setLoading(''); }
  };

  const replaceWith = async (slot: 'ex' | 'ex2') => {
    const it = adding;
    if (!it) return;
    setAdding(null);
    let t = fa[it.key] || it.fa || (await cachedTranslation(it.de).catch(() => null)) || '';
    if (!t && hasApiKey()) { try { t = await translateOnce(it.de); } catch { /* بدون ترجمه ذخیره می‌شود */ } }
    const patch: Partial<Word> = slot === 'ex' ? { ex: it.de, exFa: t } : { ex2: it.de, ex2Fa: t };
    onPatchWord(wordRef.current, patch);
    showToast(slot === 'ex' ? 'مثال ۱ جایگزین شد.' : 'مثال ۲ جایگزین شد.');
  };

  const visible = items.slice(0, shown);
  const hasMoreLocal = items.length > shown;
  const w = word;

  return (
    <ModalBackdrop
      className="flex items-end sm:items-center justify-center bg-black/60 p-3"
      aria-label="مثال‌های بیشتر"
      onClose={onClose}
    >
      <div
        dir="rtl"
        onClick={e => e.stopPropagation()}
        className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-card border border-line rounded-2xl p-4 pt-14 shadow-lg space-y-3"
      >
        <div className="absolute top-3 left-3"><IconBtn exit danger onClick={onClose} title="بستن"><X size={18} /></IconBtn></div>
        <div className="text-right">
          <div className="text-xs text-muted">مثال‌های بیشتر</div>
          <div dir="ltr" className="text-lg font-bold text-left">{w.art ? `${w.art} ` : ''}{baseOf(w)}</div>
        </div>

        {loading === 'tatoeba' && <div className="text-sm text-muted text-center py-6"><span className="inline-block animate-spin">⏳</span></div>}

        {visible.length > 0 && (
          <ul className="space-y-2">
            {visible.map(it => {
              const isOpen = !!open[it.key];
              return (
                <li key={it.key} className="rounded-xl border border-line bg-slate-50 dark:bg-sunken p-3 space-y-1.5">
                  <div className="flex items-start gap-1" dir="ltr">
                    <p className="flex-1 text-sm md:text-base font-semibold text-slate-900 dark:text-slate-100 leading-relaxed text-left">{it.de}</p>
                    <div className="flex items-center flex-shrink-0">
                      <button type="button" title="پخش" aria-label="پخش" onClick={() => void speak(it.de)} className="w-8 h-8 inline-flex items-center justify-center text-slate-600 dark:text-slate-300"><Volume2 size={18} /></button>
                      <button type="button" title={isOpen ? 'پنهان کردن ترجمه' : 'نمایش ترجمه'} aria-label={isOpen ? 'پنهان کردن ترجمه' : 'نمایش ترجمه'} aria-expanded={isOpen} onClick={() => void toggleFa(it)} className="w-8 h-8 inline-flex items-center justify-center text-amber-500">
                        {isOpen ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                      {!w.id.startsWith('tmp:') && <button type="button" title="افزودن به مثال‌های من" aria-label="افزودن به مثال‌های من" onClick={() => setAdding(it)} className="w-8 h-8 inline-flex items-center justify-center text-primary"><Plus size={20} /></button>}
                    </div>
                  </div>
                  {isOpen && (
                    <p dir="rtl" className="text-sm text-muted leading-7 text-right">
                      {busyFa[it.key] ? <span className="inline-block animate-spin">⏳</span> : (fa[it.key] || '')}
                    </p>
                  )}
                  <div dir="ltr" className="text-credit text-muted/80 text-left">
                    {it.url ? <a href={it.url} target="_blank" rel="noopener noreferrer" className="underline">{SRC_LABEL[it.source]}{it.tid ? ` #${it.tid}` : ''}</a> : SRC_LABEL[it.source]}
                    {it.source === 'tatoeba' && ' · CC BY 2.0 FR'}
                    {it.source === 'wiktionary' && ' · CC BY-SA'}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {empty && !items.length && !loading && (
          <div className="text-sm text-muted text-center py-4">مثالی در بانک آفلاین و ویکی‌واژه پیدا نشد. می‌توانی از هوش مصنوعی مثال بخواهی.</div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {hasMoreLocal && (
            <button type="button" onClick={() => setShown(s => s + PAGE)} className="px-3 py-2 rounded-xl border border-line bg-card text-sm font-semibold">نمایش بیشتر</button>
          )}
          {!wiktDone && !loading && items.length > 0 && (
            <button type="button" onClick={() => void loadWikt()} className="px-3 py-2 rounded-xl border border-line bg-card text-sm font-semibold">از ویکی‌واژه</button>
          )}
          {!loading && (
            <button type="button" onClick={() => void moreAi()} className="px-3 py-2 rounded-xl border border-line bg-card text-sm font-semibold inline-flex items-center gap-1.5">
              <Sparkles size={16} className="text-amber-500" /> از هوش مصنوعی
            </button>
          )}
          {(loading === 'wiktionary' || loading === 'ai') && <span className="text-sm text-muted inline-block animate-spin">⏳</span>}
        </div>

        {adding && (
          <ModalBackdrop className="flex items-center justify-center bg-black/50 p-4" aria-label="جایگزینی مثال" onClose={() => setAdding(null)}>
            <div dir="rtl" onClick={e => e.stopPropagation()} className="w-full max-w-sm bg-card border border-line rounded-2xl p-4 space-y-3 shadow-lg">
              <div className="text-sm font-bold text-right">جایگزین کدام مثال شود؟</div>
              <p dir="ltr" className="text-sm font-semibold text-left text-primary">{adding.de}</p>
              {([['ex', 'مثال ۱', w.ex], ['ex2', 'مثال ۲', w.ex2]] as const).map(([slot, label, cur]) => (
                <button key={slot} type="button" onClick={() => void replaceWith(slot)} className="w-full text-right rounded-xl border border-line bg-slate-50 dark:bg-sunken p-3 hover:border-primary">
                  <div className="text-xs font-bold text-muted">{label}</div>
                  <div dir="ltr" className="text-sm text-left mt-0.5">{cur ? trunc(String(cur)) : '—'}</div>
                </button>
              ))}
              <button type="button" onClick={() => setAdding(null)} className="w-full py-2 rounded-xl text-sm text-muted">انصراف</button>
            </div>
          </ModalBackdrop>
        )}
      </div>
    </ModalBackdrop>
  );
};

interface HostProps {
  words: Word[];
  onPatchWord: (word: Word, patch: Partial<Word>) => void;
}

/** لایهٔ سراسری: به رویداد wb-more-examples گوش می‌دهد و پاپ‌آپ را باز می‌کند */
export const MoreExamplesHost: React.FC<HostProps> = ({ words, onPatchWord }) => {
  const [id, setId] = useState<string | null>(null);
  const [temp, setTemp] = useState<Word | null>(null); // واژه‌ای که هنوز در کتابخانه نیست
  useEffect(() => {
    const h = (e: Event) => { const d = (e as CustomEvent).detail; if (d?.wordId) { setId(String(d.wordId)); setTemp(d.temp || null); } };
    window.addEventListener(MORE_EXAMPLES_EVENT, h);
    return () => window.removeEventListener(MORE_EXAMPLES_EVENT, h);
  }, []);
  const word = id ? words.find(w => w.id === id) || (temp?.id === id ? temp : null) : null;
  if (!word) return null;
  return <MoreExamplesPopup key={word.id} word={word} onClose={() => setId(null)} onPatchWord={onPatchWord} />;
};

export default MoreExamplesHost;