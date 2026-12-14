import React from 'react';
import { VP, verbPrepOf, bareCaseVerb, hasHeadAnnotation, vpFromNotes, isAdjLabel } from '../data/verbPrep';
import { prepVPFor } from '../data/prepCases';
import { isVerbPos } from '../utils/storage';

/** رنگ حالت دستوری (کلاس‌ها در index.css): اکوزاتیو نارنجی، داتیو سبز پررنگ، گنتیو آبی بین فیروزه‌ای و آسمانی */
const CASE_CLASS: Record<string, string> = { A: 'vp-case-a', D: 'vp-case-d', G: 'vp-case-g' };

const CASE_LABEL: Record<string, string> = { A: 'Akk', D: 'Dat', G: 'Gen' };

/** پسوند حالت دستوری: +A / +D / +A/D / +G — ۸۰٪ اندازهٔ خود واژه (۲۰٪ کوچکتر)، حروف رنگی با زیرخط هم‌رنگ */
const CaseSuffix: React.FC<{ kase: string }> = ({ kase }) => (
  <span className="font-bold" style={{ fontSize: '0.8em' }}>
    +{String(kase)
      .toUpperCase()
      .split('/')
      .map((k, i) => (
        <React.Fragment key={k}>
          {i > 0 && '/'}
          <span className={CASE_CLASS[k]}>{CASE_LABEL[k] || k}</span>
        </React.Fragment>
      ))}
  </span>
);

/**
 * درخواست فاز ۴ — نمایش فعل با حرف اضافه و حالت دستوری در جای اصلی واژه:
 * sich entscheiden für +A — sich و حرف اضافه/حالت یک شماره کوچکتر و غیرbold، خود فعل bold.
 * درخواست کاربر: حالت دستوری همیشه در انتها به شکل +A/+D/+A/D/+G می‌آید — اکوزاتیو زیرخط نارنجی،
 * داتیو سبز پررنگ، گنتیو آبی فیروزه‌ای-آسمانی (فلش‌کارت و صرف هم همین نمایش را استفاده می‌کنند).
 */
export const VerbPhrase: React.FC<{ vp: VP; className?: string }> = ({ vp, className }) => {
  const raw = vp.verb.trim();
  const reflexive = /^sich\s+/i.test(raw);
  const base = reflexive ? raw.replace(/^sich\s+/i, '') : raw;
  return (
    <span dir="ltr" className={`inline-flex items-baseline gap-x-1 font-sans whitespace-nowrap ${className || ''}`}>
      {reflexive && (
        <span className="font-medium opacity-80" style={{ fontSize: '0.55em' }}>sich</span>
      )}
      <span className="font-extrabold">{base}</span>
      {vp.prep && (
        <span className="font-extrabold" style={{ fontSize: '0.8em' }}>{vp.prep}</span>
      )}
      {vp.kase && <CaseSuffix kase={String(vp.kase)} />}
    </span>
  );
};

/**
 * فعل+حرف اضافهٔ این واژه را می‌دهد؛ برای واژهٔ غیرفعل یا بی‌حرف اضافه = null.
 * درخواست کاربر: فعلی که حرف اضافه ندارد ولی حالت مشخصی می‌گیرد (essen +A، helfen +D) هم
 * یک VP با prep خالی و kase مشخص می‌دهد تا پسوند حالت در نمایش/فلش‌کارت دیده شود.
 */
export const verbPrepFor = (de: string): VP | null => {
  const hit = verbPrepOf(de);
  if (hit) return hit;
  // فعل بدون حرف اضافه که در فهرست متعدی/داتیو رایج هست
  const t = (de || '').trim();
  if (!t) return null;
  const base = t.replace(/^sich\s+/i, '').trim().toLowerCase();
  if (!base) return null;
  const k = bareCaseVerb(base);
  if (!k) return null;
  return { id: `${base}|`, verb: t, prep: '', kase: k, fa: '', ex: '' };
};

/**
 * مرجع واحد نمایش سرِ واژه با علامت حالت: همهٔ جاهایی که فعل‌ها نمایش می‌گیرند از همین تابع استفاده می‌کنند.
 *  - فعل (یا سرِ پسونددار «warten auf +A») → فعل + حرف اضافه + حالت (verbPrepFor)
 *  - فعلی که دیتاست جوابش را ندارد → از خط «ساختار:» در notes خوانده می‌شود (sich + حرف اضافه + حالت)
 *  - صفتِ دارای حرف اضافه (angewiesen auf +A، stolz auf +A) → از خط «ساختار:» در notes
 *  - حرف اضافه (mit، für، während، an …) → خودِ واژه + حالت از جدول داخلی حروف اضافه (data/prepCases.ts)
 * علامت هنگام نمایش ساخته می‌شود؛ واژه‌های قدیمی کتابخانه هم بدون ویرایش دستی علامت می‌گیرند.
 * واژهٔ بی‌علامت = null (نمایش معمولی).
 */
export const headVPFor = (w: { de: string; pos?: string; conj?: string; notes?: string }): VP | null => {
  const pv = prepVPFor(w);
  if (pv) return pv;
  if (isVerbPos(w.pos) || hasHeadAnnotation(w.de)) {
    return verbPrepFor(w.de) || vpFromNotes(w);
  }
  if (isAdjLabel(w.pos)) return vpFromNotes(w);
  return null;
};

export default VerbPhrase;
