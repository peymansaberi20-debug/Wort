import React, { useEffect, useMemo, useState } from 'react';
import { PauseCircle, PlusCircle } from 'lucide-react';
import { speak } from '../utils/audio';
import { askJson, S } from '../utils/trainerKit';
import { describeAiError } from '../utils/aiProvider';
import { rememberSentence, sentenceAt } from '../utils/separable';
import { findDuplicateWord } from '../utils/duplicates';
import { useVocabGate } from './VocabDecisionDialog';
import type { Word } from '../types';

export const cleanToken = (t: string) => t.replace(/[.,!?;:"„“”()[\]—–\-«»]/g, '').trim();

/** Renders text as clickable words (one tap = lookup). */
export const ClickableText: React.FC<{ text: string; onWord: (w: string) => void; disabled?: boolean }> = ({ text, onWord, disabled }) => (
  <>
    {text.split('\n').map((para, pi) => (
      <p key={pi} className="mb-3 last:mb-0 leading-8">
        {para.split(/(\s+)/).map((tok, ti, all) => {
          if (/^\s+$/.test(tok) || disabled) return <span key={ti}>{tok}</span>;
          return (
            <span key={ti} onClick={() => { const w = cleanToken(tok); if (w.length >= 2) { rememberSentence(w, sentenceAt(para, all.slice(0, ti).join('').length)); onWord(w); } }}
              className="cursor-pointer rounded-lg px-0.5 hover:bg-amber-200/80 dark:hover:bg-amber-700/50 transition">{tok}</span>
          );
        })}
      </p>
    ))}
  </>
);

/**
 * نسخهٔ درون‌خطی ClickableText — فقط span می‌سازد (بدون <p>) تا داخل عناصر موجود
 * (خط رنگی تفاوت‌ها، بولدها، …) هم بدون شکستن چیدمان قابل استفاده باشد.
 * ظاهر واژه‌ها عادی می‌ماند؛ فقط هنگام هاور کمی زمینه می‌گیرد (بدون خط نقطه‌چین).
 */
export const ClickableWords: React.FC<{ text: string; onWord: (w: string) => void; disabled?: boolean; className?: string; wordClass?: (w: string) => string; active?: number }> = ({ text, onWord, disabled, className, wordClass, active = -1 }) => {
  if (!text) return null;
  const toks = text.split(/(\s+)/);
  return (
    <>
      {toks.map((tok, ti) => {
        if (/^\s+$/.test(tok)) return <span key={ti}> </span>;
        if (disabled) return <span key={ti}>{tok}</span>;
        return (
          <span
            key={ti}
            onClick={e => { e.stopPropagation(); const w = cleanToken(tok); if (w.length >= 2) { rememberSentence(w, sentenceAt(text, toks.slice(0, ti).join('').length)); onWord(w); } }}
            className={`cursor-pointer rounded-lg px-0.5 hover:bg-amber-200/80 dark:hover:bg-amber-700/50 transition ${className || ''} ${wordClass?.(tok) || ''} ${ti === active * 2 ? '!bg-amber-300 !text-slate-900' : ''}`}
          >{tok}</span>
        );
      })}
    </>
  );
};

const infoCheck = S.obj({ lemma: S.req, art: S.str(), fa: S.req, ex: S.str() });

/** رویدادی که پنجرهٔ «افزودن واژه» (AddWordHost در App) به آن گوش می‌دهد */
export const OPEN_ADD_WORD_EVENT = 'wb-open-add-word';
/** رویداد باز کردن پاپ‌آپ ترجمهٔ سراسری (GlobalWordLookup در App) */
export const OPEN_LOOKUP_EVENT = 'wb-lookup-word';

interface Props {
  word: string;
  level: string;
  cat: string;
  /** shows the "timer paused" notice (the parent pauses/resumes its own timer) */
  paused?: boolean;
  /** وجود این prop یعنی در این صفحه افزودن واژه مجاز است (دکمهٔ «افزودن به واژه‌نامه» نمایش داده می‌شود) */
  onQuickAddWord?: (w: Partial<Word>) => boolean;
  /** کل کتابخانه — فعال‌کنندهٔ گیتِ تکراری/Partizip II/مترادف قبل از افزودن */
  words?: Word[];
  /** بازکردن پروفایل واژهٔ کتابخانه‌ای («مشاهدهٔ واژه») */
  onViewWord?: (w: Word) => void;
  onClose: () => void;
}

/**
 * مسیر قدیمی پاپ‌آپ ترجمه: دیگر UI جدا ندارد و همان پاپ‌آپ سراسری (GlobalWordLookup) را باز می‌کند
 * تا همهٔ جاهای برنامه یک رفتار داشته باشند. تا وقتی پاپ‌آپ باز است این کامپوننت mount می‌ماند
 * (والد برای توقف ثانیه‌شمار به همین تکیه دارد) و با بسته‌شدنش onClose صدا زده می‌شود.
 */
export const WordLookupModal: React.FC<Props> = ({ word, level, cat, onClose }) => {
  const closeRef = React.useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    window.dispatchEvent(new CustomEvent(OPEN_LOOKUP_EVENT, { detail: { word, level, cat, onClosed: () => closeRef.current() } }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word]);
  return null;
};
