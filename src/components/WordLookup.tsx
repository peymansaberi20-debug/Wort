import React, { useEffect, useMemo, useState } from 'react';
import { PauseCircle, PlusCircle } from 'lucide-react';
import { speak } from '../utils/audio';
import { askJson, S } from '../utils/trainerKit';
import { describeAiError } from '../utils/aiProvider';
import { findDuplicateWord } from '../utils/duplicates';
import { useVocabGate } from './VocabDecisionDialog';
import type { Word } from '../types';

export const cleanToken = (t: string) => t.replace(/[.,!?;:"„“”()[\]—–\-«»]/g, '').trim();

/** Renders text as clickable words (one tap = lookup). */
export const ClickableText: React.FC<{ text: string; onWord: (w: string) => void; disabled?: boolean }> = ({ text, onWord, disabled }) => (
  <>
    {text.split('\n').map((para, pi) => (
      <p key={pi} className="mb-3 last:mb-0 leading-8">
        {para.split(/(\s+)/).map((tok, ti) => {
          if (/^\s+$/.test(tok) || disabled) return <span key={ti}>{tok}</span>;
          return (
            <span key={ti} onClick={() => { const w = cleanToken(tok); if (w.length >= 2) onWord(w); }}
              className="cursor-pointer rounded px-0.5 hover:bg-amber-200/80 dark:hover:bg-amber-700/50 transition">{tok}</span>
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
export const ClickableWords: React.FC<{ text: string; onWord: (w: string) => void; disabled?: boolean; className?: string }> = ({ text, onWord, disabled, className }) => {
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
            onClick={e => { e.stopPropagation(); const w = cleanToken(tok); if (w.length >= 2) onWord(w); }}
            className={`cursor-pointer rounded px-0.5 hover:bg-amber-200/80 dark:hover:bg-amber-700/50 transition ${className || ''}`}
          >{tok}</span>
        );
      })}
    </>
  );
};

const infoCheck = S.obj({ lemma: S.req, art: S.str(), fa: S.req, ex: S.str() });

/** رویدادی که پنجرهٔ «افزودن واژه» (AddWordHost در App) به آن گوش می‌دهد */
export const OPEN_ADD_WORD_EVENT = 'wb-open-add-word';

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

export const WordLookupModal: React.FC<Props> = ({ word, level, cat, paused, onQuickAddWord, words, onViewWord, onClose }) => {
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [f, setF] = useState({ de: word, art: '', fa: '', ex: '' });

  // واژهٔ لمس‌شده ممکن است خودش از قبل در کتابخانه باشد → بدون تماس AI، اطلاعات کتابخانه نمایش داده می‌شود
  const libHit = useMemo(() => (words && words.length ? findDuplicateWord(word, '', words) : null), [word, words]);

  // گیت مرکزی افزودن: تکراری / Partizip II فعل موجود / مترادف → دیالوگ تصمیم
  // تغییر جدید: اگر گیت اجازه داد، واژه مستقیم ذخیره نمی‌شود؛ پنجرهٔ کامل «افزودن واژه»
  // (پیش‌پر با اطلاعات همین پاپ‌آپ) روی همان صفحه باز می‌شود. بعد از ذخیره پروفایل واژه می‌آید
  // و با بستن پروفایل کاربر دقیقاً به همین صفحه برمی‌گردد (هیچ تبی عوض نمی‌شود).
  const gate = useVocabGate({
    words: words || [],
    onAdd: data => {
      window.dispatchEvent(new CustomEvent(OPEN_ADD_WORD_EVENT, { detail: data }));
      return true;
    },
    onView: onViewWord,
    onDone: (_data, ok) => { if (ok) onClose(); }
  });

  useEffect(() => {
    if (libHit) { setLoading(false); setErr(''); return; }
    let live = true;
    setLoading(true); setErr('');
    askJson<{ lemma: string; art: string; fa: string; ex: string }>(
      `German word "${word}" as it appears in a text (CEFR ${level}). Return ONLY JSON: {"lemma":"dictionary form (nouns without article, verbs infinitive, lowercase unless noun)","art":"der|die|das or empty","fa":"short natural Persian meaning","ex":"one short German example sentence"}`,
      infoCheck, { timeoutMs: 15000, retries: 0, cacheKey: 'wl:' + word.toLowerCase() }
    ).then(r => {
      if (!live) return;
      setF({ de: r.lemma, art: ['der', 'die', 'das'].includes(r.art) ? r.art : '', fa: r.fa, ex: r.ex });
    }).catch(e => { if (live) setErr(describeAiError(e)); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [word, libHit]);

  const openAddForm = () => {
    if (!onQuickAddWord) return;
    // اگر دریافت معنی با خطا مواجه شده، فرم با خودِ واژه باز می‌شود و کاربر دستی/با تکمیل خودکار ادامه می‌دهد
    gate.attempt({ de: (f.de || word).trim(), art: f.art, fa: f.fa.trim(), ex: f.ex.trim(), cat, lvl: level });
  };

  const viewLib = () => {
    if (libHit && onViewWord) {
      onViewWord(libHit);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-md bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a] rounded-3xl p-5 space-y-4 shadow-xl text-right" dir="rtl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <span className="text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
            {paused && <><PauseCircle size={14} /> زمان آزمون متوقف شد</>}
            {!paused && libHit && <span className="text-amber-600 dark:text-amber-400">★ در کتابخانهٔ تو</span>}
          </span>
          <button onClick={onClose} className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-bold">✕</button>
        </div>

        <div className="text-center space-y-2 py-2">
          <div className="flex items-center justify-center gap-2" dir="ltr">
            <span className="text-2xl font-extrabold font-sans">{word}</span>
            <button onClick={() => speak(word)} className="w-8 h-8 rounded-full bg-blue-50 dark:bg-slate-800 text-sm">🔊</button>
          </div>
          <div className="text-sm font-semibold text-[#1f5fbf] dark:text-[#7fb0ff]">
            {loading ? 'در حال دریافت معنی...' : err ? err : libHit
              ? `${libHit.art ? libHit.art + ' ' : ''}${libHit.de} — ${libHit.fa}`
              : `${f.art ? f.art + ' ' : ''}${f.de} — ${f.fa}`}
          </div>
          {!loading && !err && (libHit ? libHit.ex : f.ex) && <div dir="ltr" className="text-xs text-slate-500 font-sans">{libHit ? libHit.ex : f.ex}</div>}
        </div>

        <div className="flex gap-2">
          {onQuickAddWord && (libHit && onViewWord ? (
            <button onClick={viewLib} className="flex-1 bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5">
              این واژه در کتابخانه است — مشاهده
            </button>
          ) : (
            <button onClick={openAddForm} disabled={loading} className="flex-1 bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] disabled:opacity-50 text-white py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5">
              <PlusCircle size={15} /> افزودن به واژه‌نامه
            </button>
          ))}
          <button onClick={onClose} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">{paused ? 'ادامه آزمون' : 'بستن'}</button>
        </div>

        {/* دیالوگ تصمیم (تکراری / Partizip II / مترادف) — روی همین پاپ‌آپ باز می‌شود */}
        {gate.node}
      </div>
    </div>
  );
};
