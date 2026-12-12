/**
 * irrDiff.ts — تشخیص «بخش تغییر یافته» در شکل‌های فعل بی‌قاعده + نرمال‌سازی پاسخ
 *
 * ▌منطق هایلایت قرمز:
 *   شکل مشتق (Präteritum / Partizip II) را با مصدر مقایسه می‌کنیم؛ هرچه در ابتدای
 *   مشترک و انتهای مشترک نماند، همان بخشِ تغییر یافته است (قرمز می‌شود):
 *     gehen → g**ing**  (senior g و g پایانی ثابت‌اند، وسط قرمز)
 *     schreiben → schr**ieb**  /  geschrieben → gesch**rieb**en؟ — نه: gesch+**rieb**…
 *   نکته‌های مهم الگوریتم:
 *   - Partizip II با پیشوند ge- : اول ge- کنار گذاشته می‌شود (پیشوند انتظاریِ قاعده‌مند
 *     است، قرمز نمی‌شود) و هسته با مصدر مقایسه می‌شود.
 *   - فعل‌های جداشدنی: در Präteritum هستهٔ اصلی («kam») با مصدرِ بدون پیشوند
 *     («kommen») مقایسه می‌شود؛ ذرهٔ جداشدنی («an») ثابت می‌ماند.
 *   - شکل ضعیف‌مانند (ریشه + te یا ge + ریشه + t بدون تغییر) قرمز نمی‌شود؛
 *     مثل backte یا gehabt که تغییر بی‌قاعده ندارند.
 *   - فعل کمکی Perfekt (ist/hat) همیشه قرمز است — باید همراه فعل حفظ شود.
 */

export interface MarkedSeg {
  text: string;
  changed: boolean;
}

/** طول پیشوند مشترک دو رشته */
const commonPrefix = (a: string, b: string): number => {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
};

/** طول پسوند مشترک (حداکثر cap — تا با پیشوند هم‌پوشان نشود) */
const commonSuffix = (a: string, b: string, cap: number): number => {
  let i = 0;
  while (i < cap && i < a.length && i < b.length && a[a.length - 1 - i] === b[b.length - 1 - i]) i++;
  return i;
};

/** بازهٔ [شروع، پایان) بخش تغییر یافتهٔ form نسبت به مرجع — null یعنی تغییر مشخصی ندارد */
const changedRegion = (form: string, ref: string): [number, number] | null => {
  if (form === ref) return null;
  const p = commonPrefix(form, ref);
  const s = commonSuffix(form, ref, form.length - p);
  if (p + s >= form.length) return null;
  return [p, form.length - s];
};

/** ریشهٔ مصدر (حذف پایانهٔ -en یا -n؛ فعل‌های -ieren فقط n حذف می‌شود: studieren → studier) */
export const stemOf = (inf: string): string => {
  if (inf.endsWith('ieren') && inf.length > 6) return inf.slice(0, -1);
  if (inf.length >= 5 && inf.endsWith('en')) return inf.slice(0, -2);
  if (inf.endsWith('n') && inf.length > 3) return inf.slice(0, -1);
  return inf;
};

/**
 * آیا شکل، ضعیفِ قاعده‌مند است (بدون هیچ تغییر ریشه)؟
 *  - ریشهٔ ختم به t/d: پیوند -ete / -et (arbeiten → arbeitete / gearbeitet)
 *  - فعل‌های پیشونددارِ ناجداشدنی بدون ge-: besuchen → besucht
 *  - بقیه: stem + te  /  ge + stem + t
 */
const isWeakLike = (form: string, stem: string, kind: 'prt' | 'pp'): boolean => {
  const f = form.trim();
  if (kind === 'prt') return f === `${stem}te` || f === `${stem}ete`;
  return f === `ge${stem}t` || f === `ge${stem}et` || f === `${stem}t` || f === `${stem}et`;
};

/** ریشهٔ مصدر برای Präteritum: بدون پایانهٔ -en (یا -n)؛ studieren → studier، wandern → wander */
const prtStemOf = (inf: string): string =>
  inf.length >= 5 && inf.endsWith('en') ? inf.slice(0, -2) : inf.endsWith('n') && inf.length >= 3 ? inf.slice(0, -1) : inf;

/**
 * Präteritum: شکل را با ریشه حرف‌به‌حرف مقایسه می‌کند و فقط حرف‌های «تغییرکرده» را علامت می‌زند.
 *  geb → gab : فقط a      neh(m) → nahm : فقط a      wiss → wusste : u و te      geh → ging : ing
 * ابتدا بخش مشترک اول و آخر کنار می‌رود؛ داخل بخش میانی، حرفی که هم‌جایگاه با ریشه و برابر باشد قرمز نمی‌شود.
 */
const prtMask = (form: string, stem: string): boolean[] => {
  const p = commonPrefix(form, stem);
  const s = commonSuffix(form, stem, Math.min(form.length, stem.length) - p);
  const mask = new Array<boolean>(form.length).fill(false);
  const end = form.length - s;
  const stemEnd = stem.length - s;
  for (let k = p; k < end; k++) mask[k] = !(k < stemEnd && form[k] === stem[k]);
  return mask;
};

/** ماسک حرف‌ها → قطعه‌های [متن، قرمز؟] */
const maskSegs = (form: string, mask: boolean[]): MarkedSeg[] => {
  const out: MarkedSeg[] = [];
  for (let i = 0; i < form.length; i++) {
    const ch = mask[i] === true;
    const last = out[out.length - 1];
    if (last && last.changed === ch) last.text += form[i]; else out.push({ text: form[i], changed: ch });
  }
  return out;
};

interface MarkOpts {
  inf: string;
  kind: 'prt' | 'pp';
  sep?: string;       // پیشوند جداشدنی مصدر
  override?: string;  // هایلایت دستی (برای فعل‌های مُدال و امثالهم)
}

/** تبدیل یک شکل فعل به قطعه‌های [متن، آیا قرمز است] */
export function markForm(form: string, opts: MarkOpts): MarkedSeg[] {
  const { inf, kind, sep, override } = opts;

  // ۱) هایلایت دستی (فعل‌های مُدال: تغییر وسط کلمه است و مقایسهٔ ساده پیدایش نمی‌کند)
  if (override && form.includes(override)) {
    const at = form.indexOf(override);
    return [
      { text: form.slice(0, at), changed: false },
      { text: override, changed: true },
      { text: form.slice(at + override.length), changed: false },
    ].filter(s => s.text.length > 0);
  }

  const stem = stemOf(inf);

  // ۲) Präteritum فعل جداشدنی («kam an») — هسته با مصدرِ بدون ذره مقایسه می‌شود
  if (kind === 'prt' && form.includes(' ')) {
    const sp = form.indexOf(' ');
    const core = form.slice(0, sp);
    const rest = form.slice(sp + 1);
    // حتی بدون متادیتای sep: اگر ذره در انتهای شکل، ابتدای مصدر هم باشد
    // («ging weiter» ↔ «weitergehen») مقایسه فقط روی هسته انجام می‌شود تا
    // حروف مشترک هسته («g») سیاه بمانند و فقط تغییر واقعی قرمز شود.
    const infCore = rest && inf.startsWith(rest)
      ? inf.slice(rest.length)
      : sep && inf.startsWith(sep)
        ? inf.slice(sep.length)
        : inf;
    const pm = isWeakLike(core, prtStemOf(infCore), 'prt') ? null : prtMask(core, prtStemOf(infCore));
    return [
      ...(pm && pm.some(Boolean) ? maskSegs(core, pm) : [{ text: core, changed: false }]),
      { text: ' ' + rest, changed: false },
    ];
  }

  // ۳) Partizip II فعل جداشدنی («angekommen») — ذره + ge کنار گذاشته می‌شود
  if (kind === 'pp' && sep && form.startsWith(sep)) {
    const infCore = inf.slice(sep.length);
    const rest = form.slice(sep.length);
    const hasGe = rest.startsWith('ge') && !infCore.startsWith('ge');
    const core = hasGe ? rest.slice(2) : rest;
    const off = sep.length + (hasGe ? 2 : 0);
    const reg = isWeakLike(hasGe ? `ge${core}` : core, stemOf(infCore), 'pp')
      ? null
      : changedRegion(core, infCore);
    return reg ? splitByRegion(form, reg, off) : [{ text: form, changed: false }];
  }

  // ۴) Partizip II با ge- معمولی («gegangen») — ge کنار گذاشته می‌شود
  if (kind === 'pp' && form.startsWith('ge') && !inf.startsWith('ge')) {
    const reg = isWeakLike(form, stem, 'pp') ? null : changedRegion(form.slice(2), inf);
    if (!reg) return [{ text: form, changed: false }];
    return splitByRegion(form, reg, 2);
  }

  // ۴.۵) Präteritum: ریشهٔ مصدر (بدون -en) با شکل مقایسه می‌شود؛ فقط حرف‌های تغییرکرده قرمز می‌شوند
  if (kind === 'prt') {
    const pstem = prtStemOf(inf);
    if (isWeakLike(form, pstem, 'prt')) return [{ text: form, changed: false }];
    const mask = prtMask(form, pstem);
    return mask.some(Boolean) ? maskSegs(form, mask) : [{ text: form, changed: false }];
  }

  // ۵) مقایسهٔ مستقیم («ging»، «verstanden»، «kam»)
  const reg = isWeakLike(form, stem, kind) ? null : changedRegion(form, inf);
  return reg ? splitByRegion(form, reg) : [{ text: form, changed: false }];
}

/** برش form بر اساس بازهٔ محلی (off = جابه‌جایی وقتی قسمتی از ابتدا حذف شده) */
function splitByRegion(form: string, [a, b]: [number, number], off = 0): MarkedSeg[] {
  const sa = a + off;
  const sb = b + off;
  return [
    { text: form.slice(0, sa), changed: false },
    { text: form.slice(sa, sb), changed: true },
    { text: form.slice(sb), changed: false },
  ].filter(s => s.text.length > 0);
}

/** نرمال‌سازی پاسخ آلمانی (بی‌حساس به بزرگی/کوچکی، ß/ss، اُم‌لاوت و فاصله) */
export function normDe(s: string): string {
  return s.trim().toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
    .replace(/\s+/g, ' ');
}

/** آیا Präteritumِ یک فعل بی‌قاعده است؟ (تغییر ریشه؛ شکل ضعیفِ قاعده‌مند مثل «machte/backte» بی‌قاعده نیست) */
export function isIrregularPrt(inf: string, prt: string, sep?: string): boolean {
  if (!prt.trim()) return false;
  return markForm(prt.trim(), { inf: inf.trim(), kind: 'prt', sep }).some(s => s.changed);
}

/** آیا Partizip II یک فعل بی‌قاعده است؟ (تغییر ریشه یا پایان قوی -en به‌جای -t قاعده‌مند) */
export function isIrregularPp(inf: string, pp: string, sep?: string): boolean {
  const p = pp.trim();
  if (!p) return false;
  const red = markForm(p, { inf: inf.trim(), kind: 'pp', sep }).some(s => s.changed);
  return red || p.endsWith('en');
}

/* ───────────── مقایسهٔ حرف‌به‌حرف پاسخ کاربر با پاسخ درست ───────────── */

/** یک قطعه از متن مقایسه: same = یکسان، bad = غلط کاربر، fix = چیزی که باید می‌نوشت */
export interface AnsSeg {
  text: string;
  state: 'same' | 'bad' | 'fix';
}

/** جدول LCS (طولانی‌ترین زیردنبالهٔ مشترک) بین دو رشته */
const lcsTable = (a: string, b: string): number[][] => {
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  return dp;
};

/** حرف‌های هم‌پشت با وضعیت یکسان در یک قطعه */
const toSegs = (t: string, ok: boolean[], wrong: 'bad' | 'fix'): AnsSeg[] => {
  const out: AnsSeg[] = [];
  for (let i = 0; i < t.length; i++) {
    const state: AnsSeg['state'] = ok[i] ? 'same' : wrong;
    const last = out[out.length - 1];
    if (last && last.state === state) last.text += t[i]; else out.push({ text: t[i], state });
  }
  return out;
};

/** مقایسهٔ دو کلمه حرف‌به‌حرف؛ بزرگی/کوچکی غلط حساب نمی‌شود: [پاسخ کاربر، پاسخ درست] */
const charPairDiff = (a: string, b: string): [AnsSeg[], AnsSeg[]] => {
  // ae/ä و ss/ß مثل تصحیح اصلی پذیرفته‌اند
  if (normDe(a) === normDe(b)) return [[{ text: a, state: 'same' }], [{ text: b, state: 'same' }]];
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  const dp = lcsTable(x, y);
  const okA = new Array<boolean>(a.length).fill(false);
  const okB = new Array<boolean>(b.length).fill(false);
  let i = 0, j = 0;
  while (i < x.length && j < y.length) {
    if (x[i] === y[j]) { okA[i++] = true; okB[j++] = true; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return [toSegs(a, okA, 'bad'), toSegs(b, okB, 'fix')];
};

/** شباهت دو کلمه بین ۰ و ۱ */
const similarity = (a: string, b: string): number => {
  const x = normDe(a);
  const y = normDe(b);
  return (2 * lcsTable(x, y)[0][0]) / (x.length + y.length);
};

/**
 * مقایسهٔ پاسخ کاربر با پاسخ درست: اول کلمه‌ها بر اساس «شباهت» جفت می‌شوند
 * (نه فقط برابری کامل)، بعد داخل هر جفت فقط حرف‌های غلط علامت می‌خورند.
 * کلمهٔ جاافتاده یا اضافه کامل رنگی می‌شود.
 */
export function answerDiff(given: string, expected: string): { g: AnsSeg[]; e: AnsSeg[] } {
  const gt = given.trim().split(/\s+/).filter(Boolean);
  const et = expected.trim().split(/\s+/).filter(Boolean);
  const n = gt.length, m = et.length;
  const score = (i: number, j: number): number => {
    const v = similarity(gt[i], et[j]);
    return v >= 0.5 ? v : -Infinity;
  };
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1], score(i, j) + dp[i + 1][j + 1]);
    }
  }
  const g: AnsSeg[] = [];
  const e: AnsSeg[] = [];
  const push = (arr: AnsSeg[], segs: AnsSeg[]): void => {
    if (arr.length) arr.push({ text: ' ', state: 'same' });
    arr.push(...segs);
  };
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && dp[i][j] === score(i, j) + dp[i + 1][j + 1]) {
      const [gs, es] = charPairDiff(gt[i++], et[j++]);
      push(g, gs);
      push(e, es);
    } else if (i < n && (j >= m || dp[i][j] === dp[i + 1][j])) {
      push(g, [{ text: gt[i++], state: 'bad' }]);
    } else {
      push(e, [{ text: et[j++], state: 'fix' }]);
    }
  }
  return { g, e };
}

/** تطبیق دو شکل آلمانی — فاصله‌ها هم بی‌اثرند («kam an» ≈ «kaman») */
export function eqDe(a: string, b: string): boolean {
  const x = normDe(a);
  const y = normDe(b);
  return x === y || x.replace(/\s+/g, '') === y.replace(/\s+/g, '');
}
