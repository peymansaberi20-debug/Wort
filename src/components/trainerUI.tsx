/**
 * trainerUI.tsx — پوستهٔ بصری مشترک همهٔ تمرین‌های گرامر (درخواست یکدست‌سازی)
 *
 * همهٔ تمرین‌های زیرمجموعهٔ گرامر (متن جای‌خالی، حرف ربط انتخابی، جای‌خالی فعل+حرف اضافه،
 * تکمیل جمله، چیدن جمله، فعل+حرف اضافه، داستان زمان‌ها) از همین اجزا استفاده می‌کنند تا
 * شروع تمرین، انتخاب سطح/تعداد/موضوع، دکمهٔ ساخت و آرشیو، همه‌جا دقیقاً یک شکل باشند:
 *   - Section      : ردیف شماره‌دار پیکربندی («۱. سطح»، «۲. تعداد»، …)
 *   - LevelChips   : انتخاب سطح — گزینه‌های کوچک همیشه در یک خط
 *   - CountChips   : انتخاب تعداد
 *   - TopicInput   : موضوع اختیاری + چیپ‌های آماده
 *   - PrimaryBtn   : دکمهٔ اصلی «ساخت تمرین» (بعد از انتخاب‌ها)
 *   - ArchivePanel : آرشیو یکدست — جمع‌شونده، با ردیف‌های ArchiveRow
 *   - useConfirm   : تأییدیهٔ حذف (هیچ چیزی بدون پرسش پاک نمی‌شود)
 */

import React, { useState } from 'react';
import { createPortal } from 'react-dom';

export const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
export const toFa = (n: number | string): string => String(n).replace(/[0-9]/g, (d) => FA_DIGITS[+d]);
export const faDate = (ts: number): string => {
  try { return new Date(ts).toLocaleDateString('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' }); }
  catch { return new Date(ts).toLocaleDateString(); }
};

/* ───────────────────────── سیستم چاپ یکدست برنامه (نسخهٔ ۲) ─────────────────────────
 * همهٔ تمرین‌ها از همین یک نمای استفاده می‌کنند — هیچ تمرینی CSS چاپ خودش را ندارد،
 * پس دیگر قاعدهٔ رقیبِ «هر چیز جز برگهٔ من را پنهان کن» وجود ندارد که برگهٔ سفید می‌ساخت.
 *
 *   - اورلی تمام‌صفحه؛ نوار بالای آن فقط دو دکمهٔ آیکونی دارد: پرینتر و بستن (✕)
 *     — طبق درخواست کاربر هیچ‌جا واژهٔ «چاپ» یا مشابه آن نوشته نمی‌شود، فقط آیکون.
 *   - دکمهٔ پرینتر (PrintBar) دقیقاً در همان رویداد کلیک، runPrint از utils/printLayer را صدا می‌زند
 *     (بدون setTimeout) تا در Safari/iOS هم gesture حفظ شود و پنجرهٔ چاپ باز شود.
 *   - صفحهٔ ۱ (+حداکثر صفحهٔ ۲) = سؤال‌ها سفید و بدون پاسخ؛ صفحهٔ بعد = پاسخنامهٔ مستقل
 *     (Lösungen)؛ صفحات اختیاری بعدی (Transkript، کارنامه) هرکدام از صفحهٔ تازه شروع می‌شوند.
 *   - جمله‌های آلمانی LTR چپ‌چین (prG) و توضیح فارسی RTL راست‌چین (prFa).
 *   - <WriteLines/> فضای نوشتن را تا انتهای صفحهٔ A4 با خط‌کشی ۹ میلی‌متری پر می‌کند.
 *   - فقط یک پیش‌نمایش اجازهٔ چاپ دارد: اگر چند اورلیِ keep-alive هم‌زمان مونت باشند،
 *     جدیدترین‌شان «فعال» می‌شود و بقیه با data-wpr-suppressed از چاپ حذف می‌شوند.
 * راه چاپ: Portal به body + پنهان‌کردن هر چیز غیر از .wpr-screen در print —
 * همین باعث می‌شود نوارها و هدر برنامه داخل برگه چاپ نشوند. */

import { Cloud, Eye, Play, Printer, RefreshCw, RotateCcw, Scale, Trash2 } from 'lucide-react';
import { ensurePrintCss, runPrint, PRINT_PREVIEW_CSS, watchPrintDirections } from '../utils/printLayer';
import { PrintBar } from './PrintBar';

/** رجیستری اورلی‌های چاپ باز — فقط آخرین اورلی اجازهٔ چاپ دارد (بقیه suppressed) */
const wprStack: HTMLElement[] = [];
const wprRepick = (): void => {
  wprStack.forEach(el => el.removeAttribute('data-wpr-suppressed'));
  const active = wprStack[wprStack.length - 1] || null;
  wprStack.forEach(el => { if (el !== active) el.setAttribute('data-wpr-suppressed', ''); });
};

/* منطق و CSS چاپ فقط در utils/printLayer.ts است؛ این‌جا برای سازگاری با import‌های قدیمی دوباره export می‌شود */
export { runPrint, PRINT_PREVIEW_CSS };

/** سبک‌های متن داخل برگه — همهٔ تمرین‌ها یک شکل: آلمانی LTR چپ‌چین، فارسی RTL راست‌چین */
export const prG = (extra?: React.CSSProperties): React.CSSProperties =>
  ({ direction: 'ltr' as const, unicodeBidi: 'embed', textAlign: 'left', ...extra });
export const prFa = (extra?: React.CSSProperties): React.CSSProperties =>
  ({ direction: 'rtl' as const, unicodeBidi: 'embed', textAlign: 'right', ...extra });

/** خط‌کشی نوشتن با فاصلهٔ منطقی (پیش‌فرض ۹ میلی‌متر مثل دفتر مدرسه) — در چاپ تا انتهای صفحهٔ A4 پر می‌شود */
export const WriteLines: React.FC<{ gapMm?: number; screenHeight?: number }> = ({ gapMm = 9, screenHeight = 620 }) => (
  <div className="wpr-write" style={{ height: screenHeight, ['--wpr-gap' as never]: `${gapMm}mm` }} />
);

export const PrintPreview: React.FC<{
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  /** عنوان سند هنگام چاپ → نام پیشنهادی فایل PDF (اختیاری) */
  docTitle?: string;
  meta?: React.ReactNode;
  questions?: React.ReactNode;
  /** اگر یک فایل چند مبحث/سطح دارد (مثلاً A1…C2): هر بخش از صفحهٔ تازه با سرصفحهٔ تکرارشده شروع می‌شود؛ جایگزین questions */
  sections?: { label?: React.ReactNode; content: React.ReactNode }[];
  solutions?: React.ReactNode;
  solutionsMeta?: React.ReactNode;
  /** صفحات اختیاری بعد از پاسخنامه — هرکدام از صفحهٔ تازه شروع می‌شوند (مثل Transkript و کارنامهٔ Hören) */
  extraPages?: { title: React.ReactNode; meta?: React.ReactNode; content: React.ReactNode }[];
  /** دیگر نمایش داده نمی‌شود (نوار چاپ فقط آیکون دارد)؛ برای سازگاری با فراخوانی‌های قدیمی نگه داشته شده */
  hint?: string;
}> = ({ open, onClose, title, docTitle, meta, questions, sections, solutions, solutionsMeta, extraPages }) => {
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    if (!open) return;
    const el = rootRef.current;
    if (!el) return;
    wprStack.push(el);
    wprRepick();
    const stopDir = watchPrintDirections(el);
    return () => { stopDir(); const i = wprStack.indexOf(el); if (i >= 0) wprStack.splice(i, 1); wprRepick(); };
  }, [open]);
  if (!open) return null;
  ensurePrintCss();
  const pages: { title?: React.ReactNode; meta?: React.ReactNode; content: React.ReactNode }[] =
    sections && sections.length
      ? sections.map(sec => ({ title, meta: sec.label ?? meta, content: sec.content }))
      : [{ title, meta, content: questions }];
  if (solutions) pages.push({ title: 'Lösungen — پاسخنامه', meta: solutionsMeta ?? meta, content: solutions });
  if (extraPages) pages.push(...extraPages);
  return createPortal(
    <div className="wpr-screen" ref={rootRef} data-print-root role="dialog" aria-modal="true" dir="rtl">
      <PrintBar onPrint={() => runPrint(docTitle)} onClose={onClose} />
      <div className="wpr-pages">
        {pages.map((p, i) => (
          <div className="wpr-page" key={i}>
            <table className="wpr-sheet" role="presentation">
              {p.title !== undefined && (
                <thead>
                  <tr><td>
                    <div className="wpr-head">
                      <div className="wpr-title">{p.title}</div>
                      {p.meta && <div className="wpr-meta">{p.meta}</div>}
                    </div>
                  </td></tr>
                </thead>
              )}
              <tbody><tr><td>{p.content}</td></tr></tbody>
            </table>
          </div>
        ))}
      </div>
    </div>,
    document.body
  );
};

/* ───────────────────────── تأییدیهٔ حذف ───────────────────────── */

export const ConfirmDialog: React.FC<{
  title: string;
  message: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({ title, message, confirmLabel, onCancel, onConfirm }) => createPortal(
  <div
    className="fixed inset-0 z-[1001] bg-black/60 flex items-center justify-center p-4"
    role="presentation"
    onClick={e => { if (e.target === e.currentTarget) onCancel(); }}
  >
    <section
      role="alertdialog"
      aria-modal="true"
      className="w-full max-w-sm rounded-2xl border border-red-200 dark:border-red-900 bg-card p-5 shadow-lg text-right"
      dir="rtl"
    >
      <h2 className="text-base font-extrabold text-red-700 dark:text-red-300 mb-2">{title}</h2>
      <p className="text-sm leading-7 text-slate-700 dark:text-slate-200">{message}</p>
      <div className="mt-4 flex gap-2">
        <button onClick={onCancel} className="flex-1 rounded-xl px-4 py-2.5 text-sm font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700">انصراف</button>
        <button onClick={onConfirm} className="flex-1 rounded-xl px-4 py-2.5 text-sm font-bold bg-red-600 hover:bg-red-700 text-white">{confirmLabel || 'بله، حذف شود'}</button>
      </div>
    </section>
  </div>,
  document.body
);

/** هوک تأییدیه: const { ask, dialog } = useConfirm();  if (await ask('…','…')) … ; رندر {dialog} */
export function useConfirm(): {
  ask: (title: string, message: string, confirmLabel?: string) => Promise<boolean>;
  dialog: React.ReactElement | null;
} {
  const [state, setState] = useState<{ title: string; message: string; label?: string; resolve: (v: boolean) => void } | null>(null);
  const ask = (title: string, message: string, confirmLabel?: string): Promise<boolean> =>
    new Promise<boolean>(resolve => setState({ title, message, label: confirmLabel, resolve }));
  const dialog = state ? (
    <ConfirmDialog
      title={state.title}
      message={state.message}
      confirmLabel={state.label}
      onCancel={() => { setState(null); state.resolve(false); }}
      onConfirm={() => { setState(null); state.resolve(true); }}
    />
  ) : null;
  return { ask, dialog };
}

/* ───────────────────────── اجزای پیکربندی ───────────────────────── */

const CHIP_ON = 'bg-primary-solid text-white border-transparent shadow-sm';
const CHIP_OFF = 'bg-slate-50 dark:bg-sunken border-line text-slate-700 dark:text-slate-200 hover:border-primary/50';
export const chipCls = (active: boolean): string => `rounded-xl font-bold border transition ${active ? CHIP_ON : CHIP_OFF}`;

export const Section: React.FC<{
  n: string;
  label: string;
  hint?: string;
  disabled?: boolean;
  children: React.ReactNode;
}> = ({ n, label, hint, disabled, children }) => (
  <div className={disabled ? 'opacity-45 pointer-events-none select-none' : ''}>
    <div className="text-xs font-bold text-muted mb-1.5 flex items-center gap-1.5">
      <span className="w-5 h-5 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-2xs font-extrabold flex-shrink-0">{n}</span>
      <span>{label}</span>
      {hint && <span className="text-2xs font-medium text-amber-600 dark:text-amber-400">({hint})</span>}
    </div>
    {children}
  </div>
);

/** انتخاب سطح — گزینه‌های کوچک همیشه در یک خط (درخواست: «سطح ۶ تا گزینه کوچک بسه تو یک خط») */
export const LevelChips: React.FC<{
  value: string;
  onChange: (l: string) => void;
  levels: string[];
  disabled?: boolean;
}> = ({ value, onChange, levels, disabled }) => (
  <div className={`grid gap-1.5 ${disabled ? 'opacity-45 pointer-events-none' : ''}`} style={{ gridTemplateColumns: `repeat(${Math.min(levels.length, 7)}, minmax(0, 1fr))` }}>
    {[...levels.filter(l => /^[ABC][12]/.test(l)), ...levels.filter(l => !/^[ABC][12]/.test(l))].map(l => (
      <button key={l} onClick={() => onChange(l)} className={`${chipCls(value === l)} py-2 px-1 text-2xs text-center whitespace-nowrap`}>
        {l}
      </button>
    ))}
  </div>
);

export const CountChips: React.FC<{
  value: number;
  onChange: (n: number) => void;
  counts?: number[];
  unit?: string;
  disabled?: boolean;
}> = ({ value, onChange, counts, unit, disabled }) => (
  <div className={`flex gap-2 flex-wrap ${disabled ? 'opacity-45 pointer-events-none' : ''}`}>
    {(counts || [5, 8, 10, 12]).map(n => (
      <button key={n} onClick={() => onChange(n)} className={`${chipCls(value === n)} px-4 py-2 text-xs`}>
        {toFa(n)}{unit ? ` ${unit}` : ''}
      </button>
    ))}
  </div>
);

export const TopicInput: React.FC<{
  value: string;
  onChange: (t: string) => void;
  chips?: string[];
  placeholder?: string;
  disabled?: boolean;
}> = ({ value, onChange, chips, placeholder, disabled }) => (
  <div className={disabled ? 'opacity-45 pointer-events-none' : ''}>
    <input
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder || 'مثلاً: Umwelt, mein Job, Reisen … (خالی = موضوع آزاد)'}
      className="w-full border-2 border-line rounded-xl px-3 py-2.5 text-sm bg-card dark:bg-sunken outline-none focus:border-primary"
    />
    {chips && chips.length > 0 && (
      <div className="flex flex-wrap gap-1.5 mt-2">
        {chips.map(t => (
          <button
            key={t}
            onClick={() => onChange(t === value ? '' : t)}
            dir="ltr"
            className={`text-2xs rounded-full px-2.5 py-1 border transition ${value === t ? 'bg-primary-solid text-white border-transparent' : 'bg-slate-50 dark:bg-sunken border-line text-slate-700 dark:text-slate-200'}`}
          >
            {t}
          </button>
        ))}
      </div>
    )}
  </div>
);

/** دکمهٔ اصلی «ساخت تمرین» — بعد از انتخاب‌ها؛ همه‌جا یک شکل */
export const PrimaryBtn: React.FC<{
  onClick: () => void;
  busy?: boolean;
  busyLabel?: string;
  label?: string;
  disabled?: boolean;
}> = ({ onClick, busy, busyLabel, label, disabled }) => (
  <button
    onClick={onClick}
    disabled={busy || disabled}
    className="w-full bg-primary-solid text-white py-3 rounded-xl font-bold text-sm shadow-sm active:scale-[.99] transition disabled:opacity-60"
  >
    {busy ? (busyLabel || '⏳ هوش مصنوعی دارد تمرین را می‌سازد…') : (label || '🚀 ساخت تمرین')}
  </button>
);

/* ───────────────────────── آرشیو یکدست ───────────────────────── */

/** پوستهٔ آرشیو — جمع‌شونده؛ محتوا (ردیف‌ها) را فراخوان می‌سازد تا دکمه‌های هر تمرین آزاد بمانند */
export const ArchivePanel: React.FC<{
  title: string;
  count: number;
  emptyText?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ title, count, emptyText, children, footer }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="bg-card border border-line rounded-2xl p-4 shadow-sm">
      <button onClick={() => setOpen(o => !o)} className="w-full flex items-center justify-between text-sm font-bold">
        <span>🗂 {title.replace(/^🗂\s*/, '')} ({toFa(count)})</span>
        <span className="text-muted">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          {count === 0 && <p className="text-xs text-muted py-2">{emptyText || 'هنوز موردی ذخیره نشده است.'}</p>}
          {children}
          {footer && <div className="flex justify-end pt-1">{footer}</div>}
        </div>
      )}
    </div>
  );
};

/** نشانهٔ «ذخیره در بانک مشترک» — فقط آیکون ابر، بدون متن فارسی (tooltip برای دسترس‌پذیری) */
export const SharedMark: React.FC = () => (
  <span
    role="img"
    title="بانک مشترک"
    aria-label="بانک مشترک"
    className="w-9 h-9 inline-flex items-center justify-center flex-shrink-0 text-primary"
  >
    <Cloud size={18} strokeWidth={1.75} aria-hidden="true" />
  </span>
);

/** ردیف آرشیو — یک شکل در همهٔ تمرین‌ها: عنوان + چیپ‌های اطلاعاتی + (ابر) + دکمه‌های فقط‌ایکون */
export const ArchiveRow: React.FC<{
  title: React.ReactNode;
  chips?: React.ReactNode;
  /** تمرین در بانک مشترک ابری هم ذخیره می‌شود → آیکون ابر */
  shared?: boolean;
  /** کلیک روی خود ردیف (مثلاً شروع تمرین) */
  onRowClick?: () => void;
  children?: React.ReactNode;
}> = ({ title, chips, shared, onRowClick, children }) => (
  <div
    onClick={onRowClick}
    className={`flex items-center justify-between gap-2 rounded-xl border border-line p-2.5 ${onRowClick ? 'cursor-pointer hover:border-primary/50 transition' : ''}`}
  >
    <div className="min-w-0 flex-1">
      <div className="text-sm font-bold leading-6 text-ink">{title}</div>
      {chips && <div className="text-2xs text-muted flex flex-wrap items-center gap-1.5 mt-1">{chips}</div>}
    </div>
    <div className="flex items-center gap-0.5 flex-shrink-0">
      {shared && <SharedMark />}
      {children}
    </div>
  </div>
);

/** چیپ‌های کوچک اطلاعاتی داخل ردیف آرشیو */
export const MiniChip: React.FC<{ children: React.ReactNode; tone?: 'plain' | 'blue' | 'green' }> = ({ children, tone }) => (
  <span className={`rounded-lg px-1.5 py-0.5 font-bold whitespace-nowrap ${
    tone === 'blue' ? 'bg-primary-50 dark:bg-primary-950/40 text-primary'
      : tone === 'green' ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
        : 'bg-slate-100 dark:bg-slate-800 text-muted'
  }`}>{children}</span>
);

/** دکمه‌های آرشیو: فقط آیکون (هم‌سبک ایکون‌های اصلی برنامه)؛ توضیح فارسی فقط tooltip/aria-label است.
 *  ترتیب استاندارد در هر ردیف: اجرا/مشاهده، آزمون دوباره، چاپ، حذف. */
export type ArcIcon = 'open' | 'view' | 'retake' | 'redo' | 'print' | 'compare' | 'delete';
const ARC_ICONS = { open: Play, view: Eye, retake: RotateCcw, redo: RefreshCw, print: Printer, compare: Scale, delete: Trash2 } as const;

export const ArcBtn: React.FC<{
  icon: ArcIcon;
  title: string;
  onClick: () => void | Promise<void>;
  active?: boolean;
  disabled?: boolean;
}> = ({ icon, title, onClick, active, disabled }) => {
  const I = ARC_ICONS[icon];
  return (
    <button
      type="button"
      data-no-ico
      onClick={e => { e.stopPropagation(); void onClick(); }}
      disabled={disabled}
      title={title}
      aria-label={title}
      aria-pressed={icon === 'compare' ? !!active : undefined}
      className={`w-9 h-9 rounded-xl inline-flex items-center justify-center flex-shrink-0 transition active:scale-95 disabled:opacity-40 ${
        active ? 'text-primary bg-primary-soft'
          : icon === 'delete' ? 'text-muted hover:text-danger'
            : 'text-muted hover:text-primary'
      }`}
    >
      <I size={18} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
};

/** دکمهٔ مربعی کوچک (GrammarTopicHub از آن استفاده می‌کند) */
export const SqBtn: React.FC<{
  onClick: () => void;
  title: string;
  tone?: 'blue' | 'green' | 'red';
  children: React.ReactNode;
}> = ({ onClick, title, tone, children }) => (
  <button
    onClick={onClick}
    title={title}
    aria-label={title}
    className={`w-9 h-9 rounded-lg flex items-center justify-center text-sm flex-shrink-0 ${
      tone === 'green' ? 'bg-emerald-600 text-white'
        : tone === 'red' ? 'bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-900/60 text-red-600'
          : 'bg-primary-solid text-white'
    }`}
  >
    {children}
  </button>
);
