import React, { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { X, HelpCircle, ArrowRight, Printer } from 'lucide-react';
import { IconBtn } from './IconBtn';

/**
 * سربرگ یکسان همهٔ تمرین‌ها: عنوان سمت راست | ابزارها سمت چپ (✕ قرمز همیشه چپ‌ترین).
 * فقط همین یک سربرگ در هر تمرین باید باشد؛ کامپوننت‌های داخلی عنوان/ضربدر جدا نمی‌گذارند.
 *  - tools: آیکن‌های بین ✕ و راهنما   - trailing: آیکن‌های بعد از راهنما (تایمر، …)
 *  - extra: همان tools (سازگاری با کدهای قبلی)
 *  - onClose: ✕ — فقط در صفحهٔ اولِ تمرین (خروج کامل از تمرین)
 *  - onBack : فلش برگشت (به‌جای ✕؛ همان جای چپ‌ترین) — در هر صفحهٔ داخلیِ تمرین؛ با هر بار زدن فقط یک صفحه برمی‌گردد
 *  - onPrint: آیکون پرینتر کنار راهنما (همیشه داخل همین سربرگ، نه در ردیف جدا زیر آن)
 *
 * فاصلهٔ بالا ثابت است (EXERCISE_HEADER_CLS) و className فقط «اضافه» می‌شود، هرگز جایگزین نمی‌شود؛
 * سربرگ همیشه بیرون از کارت‌ها می‌آید تا فاصلهٔ بالای همهٔ صفحه‌های تمرین یکی باشد.
 */
export const EXERCISE_HEADER_CLS = 'mt-2 mb-3';

/** پوستهٔ یکسان همهٔ صفحه‌های تمرین (صفحهٔ ورود، جلسه، نتیجه، آرشیو): عرض و فاصلهٔ ثابت */
export const EXERCISE_PAGE_CLS = 'relative z-0 space-y-3 text-right max-w-none mx-auto pb-10';

/* ───────────── وضعیت سربرگ (فلش برگشت / پرینتر) که تمرین‌های داخلی اعلام می‌کنند ───────────── */
export interface HeaderSpec { back?: (() => void) | null; print?: (() => void) | null }
interface HdrCtx { set: (id: string, spec: HeaderSpec | null) => void }
export const HeaderCtx = createContext<HdrCtx | null>(null);

/**
 * تمرینی که داخل یک HeaderScope (یا GramPanel) است، حالت خودش را به سربرگ اعلام می‌کند:
 *  - back : وقتی تمرین در صفحهٔ داخلی است → فلش برگشت یک صفحه به عقب (به‌جای ✕)
 *  - print: وقتی چیزی برای چاپ هست → آیکون پرینتر در همان سربرگ
 * چند کامپوننت می‌توانند هم‌زمان ثبت کنند؛ آخرین ثبتِ فعال برنده است.
 * خروجی true یعنی سربرگ مشترک وجود دارد (کامپوننت دیگر دکمهٔ جدا نمی‌سازد).
 */
export function useHeaderSpec(spec: HeaderSpec): boolean {
  const c = useContext(HeaderCtx);
  const id = useId();
  const ref = useRef(spec);
  ref.current = spec;
  const hasBack = !!spec.back;
  const hasPrint = !!spec.print;
  useEffect(() => {
    if (!c || (!hasBack && !hasPrint)) return;
    c.set(id, {
      back: hasBack ? () => ref.current.back?.() : null,
      print: hasPrint ? () => ref.current.print?.() : null,
    });
    return () => c.set(id, null);
  }, [c, id, hasBack, hasPrint]);
  return !!c;
}

/** نگه‌دارندهٔ وضعیت سربرگ: children تابعی است که back/print فعلی را می‌گیرد و سربرگ را با آن‌ها می‌سازد */
export const HeaderScope: React.FC<{
  children: (s: { back: (() => void) | null; print: (() => void) | null }) => React.ReactNode;
}> = ({ children }) => {
  const [hdr, setHdr] = useState<[string, HeaderSpec][]>([]);
  const set = useCallback((id: string, spec: HeaderSpec | null) => {
    setHdr(prev => { const rest = prev.filter(e => e[0] !== id); return spec ? [...rest, [id, spec]] : rest; });
  }, []);
  const ctx = useMemo<HdrCtx>(() => ({ set }), [set]);
  const back = [...hdr].reverse().find(e => e[1].back)?.[1].back ?? null;
  const print = [...hdr].reverse().find(e => e[1].print)?.[1].print ?? null;
  return <HeaderCtx.Provider value={ctx}>{children({ back, print })}</HeaderCtx.Provider>;
};

export const ExerciseHeader: React.FC<{
  title: React.ReactNode; onClose?: () => void; onBack?: () => void; onPrint?: () => void; onHelp?: () => void;
  tools?: React.ReactNode; extra?: React.ReactNode; trailing?: React.ReactNode; className?: string;
}> = ({ title, onClose, onBack, onPrint, onHelp, tools, extra, trailing, className }) => (
  <div className={`flex items-center justify-between gap-2 ${EXERCISE_HEADER_CLS}${className ? ` ${className}` : ''}`} dir="rtl" data-ex-header="">
    <div className="flex items-center gap-2 min-w-0">
      {onBack && <IconBtn onClick={onBack} title="بازگشت" exit><ArrowRight size={18} /></IconBtn>}
      <h3 className="font-extrabold text-base min-w-0">{title}</h3>
    </div>
    <div className="flex items-center gap-2 max-[430px]:gap-1 flex-shrink-0" dir="ltr">
      {!onBack && onClose && <IconBtn onClick={onClose} title="خروج از تمرین"><X size={18} className="text-red-500" /></IconBtn>}
      {tools}
      {extra}
      {onPrint && <IconBtn onClick={onPrint} title="چاپ"><Printer size={18} className="text-primary" /></IconBtn>}
      {onHelp && <IconBtn onClick={onHelp} title="راهنمای این تمرین"><HelpCircle size={18} className="text-primary" /></IconBtn>}
      {trailing}
    </div>
  </div>
);
