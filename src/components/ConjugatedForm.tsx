import React from 'react';
import { segmentConjugation, SegKind } from '../utils/conjugation';

interface ConjugatedFormProps {
  /** Infinitive of the verb (word.de) */
  verb: string;
  /** One conjugated form, e.g. "fährst" or "rufe an" */
  form: string;
  /** 0 = ich, 1 = du, 2 = er/sie/es, 3 = wir, 4 = ihr, 5 = sie/Sie */
  pronounIndex: number;
  /** Separable prefix (word.sep), optional */
  sep?: string;
}

// Endings stay BLUE in every palette (grammar colour, like der/die/das) – deliberately not a theme token.
// Colour is never the only signal: changes are also underlined, endings are bold.
const SEG_CLASS: Record<SegKind, string> = {
  stem: 'text-slate-900 dark:text-slate-100',
  change:
    'text-red-600 dark:text-red-400 font-black underline decoration-red-500/60 decoration-2 underline-offset-4',
  ending: 'text-blue-700 dark:text-blue-400 font-extrabold',
  extra: 'text-slate-600 dark:text-slate-300 font-normal'
};

export const ConjugatedForm: React.FC<ConjugatedFormProps> = ({ verb, form, pronounIndex, sep }) => {
  const segments = segmentConjugation(verb, form, pronounIndex, sep);
  if (segments.length === 0) return null;

  return (
    <span className="font-semibold font-sans whitespace-pre-wrap" dir="ltr">
      {segments.map((seg, i) => (
        <span key={i} className={SEG_CLASS[seg.kind]}>
          {seg.text}
        </span>
      ))}
    </span>
  );
};

/** Small legend explaining the colours (used under conjugation tables). */
export const ConjugationLegend: React.FC = () => (
  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-2xs text-muted pt-2" dir="rtl">
    <span>
      <b className="text-blue-700 dark:text-blue-400 font-extrabold" dir="ltr">st</b>
      {' '}آبی: پایانهٔ منظم
    </span>
    <span>
      <b className="text-red-700 dark:text-red-400 font-extrabold underline decoration-red-500 decoration-2 underline-offset-2" dir="ltr">ä / e / ß</b>
      {' '}قرمز (زیرخط‌دار): تغییر ریشه، «e» واسط (du leistest / er arbeitet) یا صوت اشتراکی با پایانهٔ کوتاه du (du heißt)
    </span>
  </div>
);

/** دکمهٔ راهنمای رنگ‌ها (ⓘ) کنار عنوان جدول؛ توضیح‌ها داخل پنل بازشونده‌اند تا زیر هر جدول شلوغی نیاید */
export const ConjLegendButton: React.FC = () => {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-label="راهنمای رنگ‌ها"
        className={`inline-flex items-center justify-center w-6 h-6 rounded-full border text-xs font-bold transition ${open ? 'bg-primary text-white border-primary' : 'border-line text-muted hover:text-primary'}`}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><circle cx="12" cy="7.8" r="0.6" fill="currentColor" /></svg>
      </button>
      {open && (
        <div className="basis-full order-last mt-2 p-3 rounded-xl bg-card border border-line text-2xs leading-6 text-right space-y-1.5 font-normal text-slate-700 dark:text-slate-300" dir="rtl">
          <div className="font-bold text-xs">راهنمای رنگ‌ها</div>
          <div><b className="text-blue-700 dark:text-blue-400 font-extrabold" dir="ltr">st · en · t · e</b> آبی: پایانهٔ شخصیِ منظم (همیشه طبق قاعده)</div>
          <div><b className="text-red-700 dark:text-red-400 font-extrabold underline decoration-red-500 decoration-2 underline-offset-2" dir="ltr">ä · ie · e · ß</b> قرمز (زیرخط‌دار): بخش بی‌قاعده — تغییر ریشه، «e» واسط (du leistest / er arbeitet) یا صوت اشتراکی با پایانهٔ کوتاه du (du heißt)</div>
          <div><b className="text-amber-600 dark:text-amber-400 font-black" dir="ltr">hab-</b> نارنجی: Hilfsverb haben در Perfekt &nbsp;·&nbsp; <b className="text-sky-600 dark:text-sky-400 font-black underline decoration-sky-500/70 decoration-2 underline-offset-4" dir="ltr">bin / ist</b> آبی‌آسمانی: Hilfsverb sein</div>
          <div className="text-muted">روی موبایل در Präteritum و Perfekt اول فقط سوم‌شخص (er/sie/es) دیده می‌شود؛ با دکمهٔ «همهٔ ۶ شخص» بقیه باز می‌شود.</div>
        </div>
      )}
    </>
  );
};
