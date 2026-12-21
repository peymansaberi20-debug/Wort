import { AppSettings, AppState, CaseQuestion, DailyGoal, ExtData, ExerciseTimerCfg, Word } from '../types';
import { INITIAL_SEED, P6 } from '../data/seed';
import { dayStart, today, dstr } from './dates';
import { parseStatus, suggestStatus } from './wordStatus';
import { imgDbBroken, imgPutMany } from './imageStore';
import { stripHeadAnnotation, hasHeadAnnotation, annotatedHeadword } from '../data/verbPrep';
import { migrateState, logMigration, CURRENT_SCHEMA_VERSION } from './migrations';
import { initKv, requestPersistent } from './kvStore';
import { restoreExtras } from './extrasStore';

export const KEY = 'deutschlab_pro_fa_v1';
export const EXT_KEY = 'wb_ext';
export const GEM_KEY = 'wb_gem_key';
export const GEM_MOD = 'wb_gem_model';
export const DEF_MOD = 'gemini-3.8-flash';

export const uid = (): string => 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export const cap = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const fullWord = (w: Partial<Word>): string => (w.art ? cap(w.art) + ' ' + (w.de || '') : w.de || '');

const IMGOK = /^data:image\/(jpeg|png|webp|gif);base64,/;

export function norm(w: any): Word | null {
  if (!w || typeof w.de !== 'string' || !w.de.trim()) return null;
  const s = (k: string) => (typeof w[k] === 'string' ? w[k] : '');
  const a = s('art').toLowerCase();
  const validArt = ['der', 'die', 'das'].includes(a) ? a : '';
  // به‌سازی داده‌ها: سرِ پسونددار («warten auf +A») نشانهٔ فعل است؛ مصدرِ بی‌آرتیکل با برچسب اسم هم فعل است
  // (هوش مصنوعی گاهی فعل را «اسم» برچسب می‌زند و نمایش/تمرین صرف فعل از کار می‌افتد) — برچسب اصلاح می‌شود
  const deTrim = w.de.trim();
  const bareForPos = stripHeadAnnotation(deTrim).replace(/^sich\s+/i, '').trim();
  const posRaw = s('pos');
  const pos = hasHeadAnnotation(deTrim) ||
    (!validArt && ['اسم', 'nomen', 'substantiv', 'noun'].includes(posRaw.trim().toLowerCase()) &&
      /^[a-zäöüß]{2,}(?:eln|ern|en)$/.test(bareForPos))
    ? 'فعل'
    : posRaw;
  // درخواست کاربر: همهٔ فعل‌ها از A1 تا C2 سرِ پسونددار باشند (+A/+D/+A/D/+G) — واژه‌های قبلی هم هنگام
  // بارگذاری از دیتاست فعل+حرف اضافه (شامل فهرست سفارشی) یا خط «ساختار:» در notes کامل می‌شوند؛
  // فعلی که هیچ منبعی حالتش را نداند دست‌نخورده می‌ماند (چیزی از خود نمی‌سازیم)
  const deAnn = isVerbPos(pos)
    ? annotatedHeadword(deTrim, { pos: 'فعل', art: validArt, conj: s('conj'), notes: s('notes') })
    : deTrim;
  const deOut = deAnn || deTrim;

  return {
    id: s('id') || uid(),
    de: deOut,
    syn: s('syn'),
    synFa: s('synFa'),
    ant: s('ant'),
    antFa: s('antFa'),
    art: validArt,
    fa: s('fa'),
    pl: s('pl'),
    pos,
    lvl: s('lvl'),
    ex: s('ex'),
    exFa: s('exFa'),
    ex2: s('ex2'),
    ex2Fa: s('ex2Fa'),
    conj: s('conj'),
    prat: s('prat'),
    perf: s('perf'),
    komparativ: s('komparativ'),
    superlativ: s('superlativ'),
    imperativDu: s('imperativDu'),
    imperativIhr: s('imperativIhr'),
    imperativSie: s('imperativSie'),
    sep: s('sep'),
    cat: s('cat').trim().slice(0, 40),
    cloze: s('cloze'),
    ans: s('ans'),
    acc: Array.isArray(w.acc) ? w.acc.map(String) : [],
    tags: s('tags'),
    notes: s('notes'),
    famHidden: Array.isArray(w.famHidden) && w.famHidden.length ? w.famHidden.map(String) : undefined,
    famPin: typeof w.famPin === 'string' && w.famPin ? w.famPin : undefined,
    famPinAt: +w.famPinAt || undefined,
    def: s('def'),
    en: s('en'),
    needsFull: !!w.needsFull,
    fullAt: +w.fullAt || undefined,
    midAt: +w.midAt || undefined,
    // فاز ۱: وضعیت واژگانی — وضعیت دستی کاربر حفظ می‌شود؛ واژهٔ بی‌وضعیت پیشنهاد خودکار می‌گیرد (مهاجرت idempotent)
    status: parseStatus(w.status) || suggestStatus(w.de),
    register: s('register'),
    synCluster: s('synCluster'),
    // فاز ۲: آمار دوگانهٔ تولیدی/شناختی + زنجیرهٔ ارتقا
    pOk: Math.max(0, +w.pOk || 0),
    pBad: Math.max(0, +w.pBad || 0),
    rOk: Math.max(0, +w.rOk || 0),
    rBad: Math.max(0, +w.rBad || 0),
    rStreak: Math.max(0, +w.rStreak || 0),
    pStreak: Math.max(0, +w.pStreak || 0), // فاز ۳: زنجیرهٔ تولید پیاپی — پایهٔ ارتقای کاندید → فعال
    // فاز ۵: پنجرهٔ اخیر و زنجیرهٔ موفقیت — پایهٔ خروج از لیست واژهٔ سخت (در پشتیبان‌گیری/واردات حفظ می‌شود)
    win: Array.isArray(w.win) ? w.win.slice(-10).map((x: any) => (x ? 1 : 0)) : undefined,
    stOk: Math.max(0, +w.stOk || 0) || undefined,
    img: IMGOK.test(s('img')) && s('img').length < 1600000 ? s('img') : '',
    added: +w.added || Date.now(),
    last: +w.last || 0,
    due: +w.due || 0,
    ivl: +w.ivl || 0,
    ease: +w.ease || 2.5,
    stage: Math.max(0, Math.min(2, +w.stage || 0)),
    ok: +w.ok || 0,
    bad: +w.bad || 0,
    res: s('res'),
    vip: w.vip === undefined ? undefined : !!w.vip,
    vipDirs: s('vipDirs') || undefined,
    suggestedNewCat: w.suggestedNewCat ? String(w.suggestedNewCat) : undefined
  };
}

const FILL: (keyof Word)[] = ['syn', 'synFa', 'ant', 'antFa', 'cat', 'ex2', 'ex2Fa', 'conj', 'prat', 'perf', 'sep', 'cloze', 'ans'];

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  palette: 'paper',
  dir: 'de',
  nw: 10,
  rv: 20,
  order: 'due',
  activeCats: [],
  ivlMod: 1,
  leechN: 4,
  leechAct: 'mark',
  revealSec: 0,
  showTimer: false,
  auto: false,
  autoEx: false,
  vreg: '',
  voice: '',
  rate: 0.85,
  goal: 20,
  bkDays: 7,
  freeDir: 'de',
  freeRnd: true,
  dashLayout: 'tabs'
};

export function loadState(): AppState {
  try {
    const raw = pickRaw();
    if (raw) {
      const o = JSON.parse(raw);
      loadedT = +o?._t || 0;
      if (o && Array.isArray(o.words)) {
        // درخواست کاربر ۱۱: مهاجرت schema با نسخه‌بندی — state ذخیره‌شده از نسخهٔ قدیمی به CURRENT ارتقا می‌یابد
        const migrationResult = migrateState(o);
        logMigration(migrationResult);
        const migrated = migrationResult.state;
        const ws = (Array.isArray(migrated.words) ? migrated.words : [])
          .map(norm).filter(Boolean) as Word[];
        // فقط اگر schema قدیمی‌تر از ۴ بوده (و migration تا ۴ نرسیده)، seed را پر کن
        // در غیر این صورت، migration در sv=4+ همان کار را انجام داده
        if ((o.sv || 0) < 4) {
          INITIAL_SEED.forEach(sd => {
            const e = ws.find(x => x.id === sd.id);
            if (!e) {
              const nw = norm(sd);
              if (nw) ws.push(nw);
            } else {
              FILL.forEach(k => {
                if (!e[k] && sd[k]) (e as any)[k] = sd[k];
              });
            }
          });
        }
        return {
          v: 1,
          sv: CURRENT_SCHEMA_VERSION,
          words: ws,
          hist: Array.isArray(migrated.hist) ? migrated.hist : [],
          set: Object.assign({}, DEFAULT_SETTINGS, migrated.set || {}),
          daily: migrated.daily || { d: today(), n: 0, r: 0, sn: 0, sr: 0 }
        };
      }
    }
  } catch (e) {
    console.warn('Failed to load state from localStorage:', e);
  }

  return {
    v: 1,
    sv: CURRENT_SCHEMA_VERSION,
    words: INITIAL_SEED.map(norm).filter(Boolean) as Word[],
    hist: [],
    set: { ...DEFAULT_SETTINGS },
    daily: { d: today(), n: 0, r: 0, sn: 0, sr: 0 }
  };
}

/** نگه‌داری تاریخچه: حداقل ۱۵۰۰ ورودی آخر، ولی هیچ‌وقت ورودیِ ۸ روز اخیر را نمی‌برد (آمار ۷ روز). */
export function trimHist(h: AppState['hist']): AppState['hist'] {
  if (h.length <= 1500) return h;
  const cutoff = Date.now() - 8 * 86400000;
  let recent = 0;
  for (let i = h.length - 1; i >= 0 && h[i].t > cutoff; i--) recent++;
  return h.slice(-Math.max(1500, recent));
}

/** علت آخرین شکست saveState (برای پیام به کاربر) */
export let lastSaveError = '';
export const getLastSaveError = (): string => lastSaveError;
/** بالاتر از این حجم (کاراکتر) کپی کامل state در localStorage نوشته نمی‌شود */
const LS_STATE_MAX = 900_000;

export function saveState(st: AppState): boolean {
  if (loadUncertain) {
    lastSaveError = 'خواندن ذخیرهٔ اصلی از مرورگر کامل نشد؛ برای جلوگیری از بازنویسی داده‌های واقعی، ذخیره متوقف شد. صفحه را ببند و دوباره باز کن (چیزی از دست نرفته).';
    return false;
  }
  try {
    const imgs: Record<string, string> = {};
    st.words.forEach(w => {
      if (!w.img) { lastImgSaved.delete(w.id); return; }
      if (lastImgSaved.get(w.id) !== w.img) imgs[w.id] = w.img;
    });

    const words = st.words.map(w => (w.img ? { ...w, img: '' } : w));
    const hist = Array.isArray(st.hist) ? trimHist(st.hist) : [];
    const _t = Date.now();

    // نسخهٔ کامل → IndexedDB (ذخیره‌گاه اصلی و بدون محدودیت عملی)
    const fullJson = JSON.stringify({ ...st, words, hist, _t });
    const idbOk = typeof indexedDB !== 'undefined';
    if (idbOk) queueIdbWrite(fullJson);

    // کپی سریع → localStorage (فقط یک «آینه»؛ ذخیره‌گاه اصلی IndexedDB است).
    // تغییر ب: کپی بزرگ دیگر سهمیهٔ ۵MB را نمی‌خورد — برای state بزرگ فقط یک نشانک کوچک نوشته می‌شود
    // تا جا برای تمرین‌ها و بقیهٔ داده‌ها بماند. (با IndexedDB خراب، کپی کامل همچنان تلاش می‌شود.)
    let lsOk = false;
    const keepFullCopy = fullJson.length <= LS_STATE_MAX || !idbOk || stateIdbFailed;
    if (keepFullCopy) {
      try {
        localStorage.setItem(KEY, fullJson);
        lsOk = true;
      } catch {
        try {
          localStorage.setItem(KEY, JSON.stringify({ ...st, words, hist: hist.slice(-300), _t }));
          lsOk = true;
        } catch { /* localStorage پر است؛ IndexedDB نگه می‌دارد */ }
      }
    } else {
      try { localStorage.setItem(KEY, JSON.stringify({ _stub: 1, n: words.length, _t })); lsOk = true; } catch { /* ignore */ }
    }

    // عکس‌ها → IndexedDB (فقط موارد جدید)
    if (Object.keys(imgs).length > 0) {
      Promise.resolve(imgPutMany(imgs))
        .then(() => { for (const id in imgs) lastImgSaved.set(id, imgs[id]); })
        .catch(e => console.warn('image save failed:', e));
    }

    const ok = lsOk || (idbOk && !stateIdbFailed);
    lastSaveError = ok ? '' : 'ذخیرهٔ خودکار ناموفق بود — حافظهٔ مرورگر/دستگاه پر است یا مرورگر ذخیره را مسدود کرده. همین حالا از تنظیمات ← پشتیبان‌گیری خروجی بگیر.';
    return ok;
  } catch (e) {
    console.error('Failed to save state:', e);
    lastSaveError = 'ذخیرهٔ خودکار ناموفق بود (خطای غیرمنتظره). از تنظیمات ← پشتیبان‌گیری خروجی بگیر.';
    return false;
  }
}

export function getExtData(): ExtData {
  try {
    return JSON.parse(localStorage.getItem(EXT_KEY) || '{}') || {};
  } catch (e) {
    return {};
  }
}

export function saveExtData(ext: ExtData): void {
  try {
    localStorage.setItem(EXT_KEY, JSON.stringify(ext));
  } catch (e) {}
}

/* ============================================================
 * فاز ۵ — واژهٔ سخت (لِیچ 🩸): ورود علمی + خروج بازیابی‌محور
 *
 * ورود به لیست (دو مسیر، کافی است یکی برقرار باشد):
 *  ۱) قاعدهٔ قدیمی (حفظ‌شده): خطاهای کل ≥ آستانه (leechN) و نرخ خطای کل ≥ ۴۰٪
 *  ۲) قاعدهٔ جدید «واژهٔ فرسوده»: در ۱۰ پاسخِ آخر ≥ آستانه خطا و نرخ خطای اخیر ≥ ۴۰٪ —
 *     واژه‌ای که قبلاً مسلط بوده و همین حالا شروع به شکستنِ مداوم کرده را هم می‌گیرد
 *     (با منطق قدیمی هرگز پرچم نمی‌خورد چون نرخ کلش رقیق شده بود).
 *
 * خروج از لیست (بازیابی — دو مسیر موازی، هیچ‌کدام رفتار قبلی را سخت‌تر نمی‌کنند):
 *  ۱) قاعدهٔ قدیمی خروج (حفظ‌شده): نرخ خطای کل زیر ۴۰٪ برود
 *  ۲) بازیابی سریع علمی: زنجیرهٔ ۳ پاسخ درستِ پیاپی + دقتِ پاسخ‌های اخیر ≥ ۷۰٪
 *     + حداقل ۵ پاسخِ دیده‌شده (تا ۳ تای محضِ شانسی کافی نباشد).
 *     مبنا «عملکرد اخیر» است نه آمار کل عمر واژه — با این کار اشتباه‌های قدیمی
 *     با درست‌زدن‌های جدید بی‌اثر می‌شوند و لیست همیشه وضعیت فعلیِ واژه را نشان می‌دهد.
 * ============================================================ */

/** زنجیرهٔ درستِ پیاپی لازم برای خروج از لیست سخت — هم‌سو با PROMO_STREAK/AKT_STREAK واژه‌نامه */
export const LEECH_EXIT_STREAK = 3;

/** طول پنجرهٔ اخیر: قضاوتِ بازیابی و ورودِ اخیر فقط روی ۱۰ پاسخ آخر انجام می‌شود */
export const LEECH_WINDOW = 10;

/** حداقل تعداد پاسخِ دیده‌شده تا قضاوتِ بازیابی معتبر باشد */
export const LEECH_MIN_EVIDENCE = 5;

/** حداکثر نرخ خطای مجاز در قضاوت بازیابی برای خروج از لیست سخت (۳۰٪) */
export const LEECH_WINDOW_MAX_ERR = 0.3;

/** حداقل نرخ خطا برای ورود به لیست سخت (۴۰٪) — در هر دو مسیر ورود */
export const LEECH_ENTRY_ERR = 0.4;

/** ثبت نتیجهٔ یک پاسخ در پنجرهٔ اخیر واژه + به‌روزرسانی زنجیرهٔ موفقیت (با هر غلط صفر می‌شود) */
export function recordRecent(w: Word, ok: boolean): void {
  const win = Array.isArray(w.win) ? w.win.slice() : [];
  win.push(ok ? 1 : 0);
  while (win.length > LEECH_WINDOW) win.shift();
  w.win = win;
  w.stOk = ok ? (w.stOk || 0) + 1 : 0;
}

/** قاعدهٔ قدیمی ورود — آمار کل عمر واژه (رفتار قبلی، دست‌نخورده) */
const leechByLifetime = (w: Word, threshold: number): boolean => {
  const ok = w.ok || 0;
  const bad = w.bad || 0;
  const total = ok + bad;
  return bad >= threshold && total > 0 && bad / total >= LEECH_ENTRY_ERR;
};

/** قاعدهٔ جدید ورود — فقط عملکرد اخیر؛ واژهٔ فرسوده را می‌گیرد */
const leechByRecent = (w: Word, threshold: number): boolean => {
  const win = Array.isArray(w.win) ? w.win : null;
  if (!win || win.length < LEECH_MIN_EVIDENCE) return false;
  const bad = win.filter(x => !x).length;
  return bad >= threshold && bad / win.length >= LEECH_ENTRY_ERR;
};

/** آمار بازیابی واژهٔ سخت — برای نمایش پیشرفت خروج در پروفایل واژه */
export function leechRecoveryProgress(w: Word, threshold = 4): {
  byLifetime: boolean; // با قاعدهٔ کل عمر پرچم خورده؟
  byRecent: boolean; // با قاعدهٔ ۱۰ پاسخ اخیر پرچم خورده؟
  streak: number; // زنجیرهٔ درستِ پیاپی فعلی
  streakNeeded: number; // زنجیرهٔ لازم (۳)
  winN: number; // تعداد پاسخ‌های پنجرهٔ اخیر
  winBad: number; // خطاهای پنجرهٔ اخیر
  winErrPct: number; // نرخ خطای مبنای قضاوت (اخیر، وگرنه کل) — درصد
  lifetimeErrPct: number; // نرخ خطای کل عمر واژه — درصد
  ready: boolean; // واجد خروج از لیست سخت؟
} {
  const byLifetime = leechByLifetime(w, threshold);
  const byRecent = leechByRecent(w, threshold);
  const win = Array.isArray(w.win) ? w.win : [];
  const winBad = win.filter(x => !x).length;
  const ok = w.ok || 0;
  const bad = w.bad || 0;
  const total = ok + bad;
  const lifetimeErrPct = total ? Math.round((bad / total) * 100) : 0;
  // قضاوت روی پنجرهٔ اخیر؛ تا وقتی پنجره خالی است، نرخ کل مبناست
  const errRate = win.length ? winBad / win.length : (total ? bad / total : 1);
  const judgeN = win.length || total;
  // مسیر ۱ (حفظ‌شده): نرخ خطای کل زیر ۴۰٪ برود — همان خروجِ ضمنی قدیمی؛
  // فقط برای واژه‌ای معنا دارد که با قاعدهٔ کل عمر پرچم خورده — وگرنه واژهٔ فرسوده
  // (با نرخ کل سالم) هرگز پرچم نمی‌گرفت و قاعدهٔ اخیر بی‌اثر می‌شد
  const legacyRecovered = total > 0 && bad / total < LEECH_ENTRY_ERR;
  // مسیر ۲ (جدید): زنجیرهٔ ۳ درست پیاپی + دقت اخیر ≥ ۷۰٪ + حداقل ۵ پاسخ دیده‌شده
  const streakRecovered = (w.stOk || 0) >= LEECH_EXIT_STREAK &&
    judgeN >= LEECH_MIN_EVIDENCE && errRate <= LEECH_WINDOW_MAX_ERR;
  return {
    byLifetime,
    byRecent,
    streak: w.stOk || 0,
    streakNeeded: LEECH_EXIT_STREAK,
    winN: win.length,
    winBad,
    winErrPct: Math.round(errRate * 100),
    lifetimeErrPct,
    ready: byLifetime ? (legacyRecovered || streakRecovered) : streakRecovered,
  };
}

/** آیا واژه واجد خروج از لیست سخت است؟ */
export const leechRecoveryReady = (w: Word, threshold = 4): boolean =>
  leechRecoveryProgress(w, threshold).ready;

/**
 * واژهٔ سخت (لِیچ 🩸) — ورود با یکی از دو قاعدهٔ بالا، منهای بازیابیِ انجام‌شده.
 * واژه‌ای که زنجیرهٔ بازیابی ساخته ولی هنوز نرخ خطای کلش بالاست، با اولین غلطِ جدید
 * دوباره پرچم می‌خورد (هنوز شکننده است) — ولی با ۳ درستِ پیاپی دوباره آزاد می‌شود.
 */
export const isLeech = (w: Word, threshold = 4): boolean => {
  const rec = leechRecoveryProgress(w, threshold);
  return (rec.byLifetime || rec.byRecent) && !rec.ready;
};

export const isWeak = (w: Word, threshold = 4): boolean => {
  if (isLeech(w, threshold)) return true;
  if ((w.bad || 0) >= 2 && (w.bad || 0) >= (w.ok || 0) * 0.5) return true;
  // واژه‌ای که همین اخیراً بیش از نصف پاسخ‌هایش غلط بوده — فاصلهٔ مرورش کوتاه بماند
  const win = Array.isArray(w.win) ? w.win : null;
  if (win && win.length >= 3) {
    const bad = win.filter(x => !x).length;
    if (bad >= 2 && bad / win.length >= 0.5) return true;
  }
  return false;
};

export function clearReviewHistory(st: AppState): AppState {
  const resetWords = st.words.map(w => ({
    ...w,
    last: 0,
    due: 0,
    ivl: 0,
    ease: 2.5,
    stage: 0,
    ok: 0,
    bad: 0,
    res: '',
    // فاز ۵: پنجرهٔ اخیر و زنجیرهٔ موفقیت هم پاک شود تا قضاوت بازیابی روی دادهٔ کهنه نماند
    win: undefined,
    stOk: undefined
  }));
  return {
    ...st,
    words: resetWords,
    hist: [],
    daily: { d: today(), n: 0, r: 0, sn: 0, sr: 0 }
  };
}

export function clearAllVocabulary(st: AppState): AppState {
  return {
    ...st,
    words: [],
    hist: [],
    daily: { d: today(), n: 0, r: 0, sn: 0, sr: 0 }
  };
}

export function getDaily(st: AppState): DailyGoal {
  if (st.daily.d !== today()) {
    st.daily = { d: today(), n: 0, r: 0, sn: 0, sr: 0 };
  }
  return st.daily;
}

export function streakCount(hist: AppState['hist']): number {
  const s = new Set(hist.map(x => {
    const d = new Date(x.t);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }));
  let o = s.has(today()) ? 0 : -1;
  let n = 0;
  while (s.has(dstr(dayStart(o)))) {
    n++;
    o--;
  }
  return n;
}

/**
 * واژه‌ای که امروز پاسخ درست گرفته است. مرحله‌های یادگیری چنددقیقه‌ای (۶ و ۱۰ دقیقه) باعث می‌شد
 * همین واژه چند دقیقه بعد دوباره «سررسید» حساب شود و جلسه هیچ‌وقت تمام نشود؛ صف جلسه و داشبورد
 * از همین تعریف مشترک استفاده می‌کنند تا شمارش‌ها یکی باشد.
 */
export function doneToday(w: Word): boolean {
  return !!w.last && w.last >= dayStart(0) && w.res === 'ok';
}

export function sched(w: Word, g: number, ivlMod = 1.0, leechN = 4): boolean {
  const n = Date.now();
  const first = !w.last;
  const learning = first || w.stage > 0;
  const oldI = Math.max(0, +w.ivl || 0);
  const oldEase = Math.max(1.3, Math.min(3.5, +w.ease || 2.5));

  if (g === 0) {
    w.bad++;
    w.ease = Math.max(1.3, oldEase - 0.2);
    w.ivl = 0;
    w.stage = 1;
    w.due = n + 60000;
  } else if (learning && g === 1) {
    w.ok++;
    w.stage = 1;
    w.ivl = 0;
    w.due = n + 6 * 60000;
  } else if (learning && g === 2) {
    w.ok++;
    if (first) {
      w.stage = 1;
      w.ivl = 0;
      w.due = n + 10 * 60000;
    } else {
      w.stage = 0;
      w.ivl = Math.max(1, Math.round(1 * (ivlMod || 1.0)));
      w.due = dayStart(w.ivl);
    }
  } else if (g === 3) {
    w.ok++;
    w.ease = Math.min(3.5, oldEase + 0.15);
    w.stage = 0;
    let baseI = learning ? 4 : Math.max(4, Math.round(Math.max(1, oldI) * oldEase * 1.3));
    w.ivl = Math.max(1, Math.round(baseI * (ivlMod || 1.0)));
    w.due = dayStart(w.ivl);
  } else {
    w.ok++;
    w.stage = 0;
    const factor = g === 1 ? Math.max(1.15, oldEase * 0.55) : oldEase;
    let baseI = oldI < 1 ? 1 : Math.max(1, Math.round(oldI * factor));
    w.ivl = Math.max(1, Math.round(baseI * (ivlMod || 1.0)));
    if (g === 1) w.ease = Math.max(1.3, oldEase - 0.15);
    if (isLeech(w, leechN)) w.ivl = Math.min(w.ivl, 3);
    w.due = dayStart(w.ivl);
  }

  // Cap interval for weak words
  if (g >= 1 && isWeak(w, leechN) && w.ivl > 7) {
    w.ivl = 7;
    w.due = dayStart(7);
  }

  // واژهٔ حیاتی: موعد بعدی در نصف فاصله (خود ivl دست نمی‌خورد تا فقط دقیقاً دو برابر تکرار شود)
  if (w.vip && w.stage === 0 && w.ivl > 1) w.due = dayStart(Math.ceil(w.ivl / 2));

  w.last = n;
  w.res = g ? 'ok' : 'bad';
  return first;
}

export function intervalPreview(w: Word, g: number, ivlMod = 1.0): string {
  if (w.vip) {
    const c = { ...w };
    sched(c, g, ivlMod);
    if (c.stage === 0) return `${Math.max(1, Math.round((c.due - dayStart(0)) / 86400000))} روز`;
  }
  const first = !w.last;
  const learning = first || w.stage > 0;
  let mins = 0;
  let days = 0;
  if (g === 0) mins = 1;
  else if (learning && g === 1) mins = 6;
  else if (learning && g === 2) {
    if (first) mins = 10;
    else days = Math.max(1, Math.round(1 * (ivlMod || 1.0)));
  } else if (g === 3) {
    const base = learning ? 4 : Math.max(4, Math.round(Math.max(1, w.ivl) * w.ease * 1.3));
    days = Math.max(1, Math.round(base * (ivlMod || 1.0)));
  } else if (g === 1) {
    const base = Math.max(1, Math.round(Math.max(1, w.ivl) * 1.2));
    days = Math.max(1, Math.round(base * (ivlMod || 1.0)));
  } else {
    const base = w.ivl < 1 ? 1 : Math.max(1, Math.round(w.ivl * w.ease));
    days = Math.max(1, Math.round(base * (ivlMod || 1.0)));
  }
  return mins ? `${mins} دقیقه` : `${days} روز`;
}


export function lev(a: string, b: string): number {
  const m = [...Array(a.length + 1)].map((_, i) => [i]);
  for (let j = 1; j <= b.length; j++) m[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return m[a.length][b.length];
}

export const nz = (s: string): string => s.trim().replace(/\s+/g, ' ').toLowerCase();
export const nz2 = (s: string): string => nz(s).replace(/[.,!?;:"“”]/g, '');

const normPos = (p?: string) => (p || '').trim().toLowerCase();
/** Part-of-speech labels may be Persian (app prompts) or German (other AI prompts): accept both. */
export const isVerbPos = (p?: string) => ['فعل', 'verb'].includes(normPos(p));
export const isAdjPos = (p?: string) => ['صفت', 'adjektiv', 'adjective'].includes(normPos(p));
export const isNounPos = (p?: string) => ['اسم', 'nomen', 'substantiv', 'noun'].includes(normPos(p));

const VERB_PARTICLES = [
  'ab', 'an', 'auf', 'aus', 'bei', 'ein', 'fest', 'her', 'hin', 'los', 'mit', 'nach', 'um', 'vor', 'weg',
  'weiter', 'zu', 'zurück', 'zusammen', 'statt', 'teil', 'heraus', 'hinaus', 'herein', 'hinein', 'vorbei',
  'wieder', 'durch', 'dar', 'fern', 'frei', 'hoch', 'nieder', 'empor', 'zurecht'
];

/**
 * Accepted ways to write a verb as a headword. For separable verbs both the infinitive
 * ("abziehen") and the separated form ("ziehen ab") are accepted.
 * Reflexive verbs accept the form without "sich" and the headword's prep/case annotation
 * ("warten auf +A") is stripped — the learner types the infinitive, not the annotation.
 */
export function verbForms(w: Partial<Word>): string[] {
  const de = stripHeadAnnotation((w.de || '').trim());
  if (!de) return [];
  const out = new Set<string>([de]);
  if (/^sich\s+/i.test(de)) out.add(de.replace(/^sich\s+/i, '').trim());
  const sep = (w.sep || '').trim().toLowerCase();
  const low = de.toLowerCase();
  if (sep && low.startsWith(sep) && low.length > sep.length) {
    out.add(`${de.slice(sep.length)} ${sep}`);
  }
  const parts = de.split(/\s+/);
  if (parts.length >= 2) {
    const last = parts[parts.length - 1].toLowerCase();
    if (last === sep || VERB_PARTICLES.includes(last)) {
      out.add(last + parts.slice(0, -1).join(' ').replace(/^sich\s+/i, '').replace(/\s+/g, ''));
      out.add(parts.slice(0, -1).join(' '));
    }
  }
  return [...out];
}

const ARTICLE_WORDS = ['der', 'die', 'das'];

const DETERMINER_RE =
  /^(der|die|das|den|dem|des|ein|eine|einen|einem|einer|eines|kein|keine|keinen|keinem|keiner|keines|mein|meine|meinen|meinem|meiner|meines|dein|deine|deinen|deinem|deiner|sein|seine|seinen|seinem|seiner|ihr|ihre|ihren|ihrem|ihrer|unser|unsere|unseren|unserem|unserer|dieser|diese|dieses|diesen|diesem|jeder|jede|jedes|jeden|jedem)$/i;

/** Looks at the words around the blank (_____) of a cloze sentence. */
export function clozeContext(cloze: string): { prev: string; next: string; atStart: boolean } {
  const m = String(cloze || '').match(/^([\s\S]*?)_{3,}([\s\S]*)$/);
  if (!m) return { prev: '', next: '', atStart: false };
  const before = m[1].trim();
  const prev = (before.split(/\s+/).filter(Boolean).pop() || '').replace(/[^\p{L}]/gu, '');
  const next = (m[2].trim().split(/\s+/)[0] || '').replace(/^[^\p{L}]+/u, '').replace(/[^\p{L}]+$/u, '');
  return { prev, next, atStart: !before };
}

/** Attributive position: the blank is directly followed by a noun (capitalised word). */
export function isAttributiveBlank(cloze: string): boolean {
  const c = clozeContext(cloze);
  if (!!c.next && /^\p{Lu}/u.test(c.next)) return true;
  // After a determiner the blank can still be attributive when more adjectives follow:
  // "eine ___ neue Idee", "eine ___ und günstige Lösung"
  if (!DETERMINER_RE.test(c.prev)) return false;
  const m = String(cloze || '').match(/^[\s\S]*?_{3,}([\s\S]*)$/);
  const toks = (m ? m[1] : '').trim().split(/\s+/).filter(Boolean).slice(0, 4);
  for (const raw of toks) {
    const t = raw.replace(/^[^\p{L}]+/u, '').replace(/[^\p{L}]+$/u, '');
    if (!t) return false;
    if (/^(und|oder|sowie|aber)$/i.test(t)) continue;
    if (/^\p{Lu}/u.test(t)) return true;
    if (!/^[a-zäöüß]+(e|en|er|es|em)$/.test(t)) return false;
    if (/[.!?;:]$/.test(raw)) return false;
  }
  return false;
}

export function checkWord(
  w: Word,
  inp: string,
  kind: string = 'cloze'
): { ok: number; exp: string; cat?: string; msg?: string; cands?: string[] } {
  // "dict" and "prod" ask for the complete vocabulary item (with article for nouns);
  // the cloze exercise asks only for what the blank covers.
  const isForm = kind === 'prod' || kind === 'dict';
  const isVerb = isVerbPos(w.pos);
  const isAdj = isAdjPos(w.pos);
  const clean = (x: string) => nz2(x || '');
  const ctx = isForm ? { prev: '', next: '', atStart: false } : clozeContext(w.cloze);
  const prevIsDet = DETERMINER_RE.test(ctx.prev);
  const stripArt = (x: string) => (x || '').replace(/^(der|die|das)\s+/i, '').trim();

  let exp = isForm ? fullWord(w) : w.ans || fullWord(w);
  let accepted: string[] = [exp, ...(w.acc || [])];
  // سرِ واژه ممکن است پسوند حرف اضافه/حالت داشته باشد (warten auf +A): فرم برهنه هم قبول است
  const deBare = stripHeadAnnotation(w.de || '').trim();
  if (deBare && deBare !== (w.de || '').trim()) accepted.push(deBare);
  let articleInSentence = false;

  // Noun blank directly after an article/determiner of the sentence: the article is NOT part of the answer
  if (!isForm && w.art && !isAdj && !isVerb && prevIsDet) {
    exp = stripArt(w.ans || w.de);
    accepted = [exp, ...(w.acc || []).map(stripArt)];
    articleInSentence = true;
  }
  // Noun blank at the start of the sentence: the full noun phrase (nominative) is also valid
  if (!isForm && w.art && !isAdj && !isVerb && !prevIsDet && ctx.atStart && w.ans && !/^(der|die|das)\s/i.test(w.ans)) {
    accepted.push(`${w.art} ${w.ans}`);
  }
  if (isForm && isVerb) accepted = [...accepted, ...verbForms(w)];
  if (isForm && !w.art && w.de) accepted.push(w.de);

  // Adjectives in the cloze exercise: the expected form depends on the position of the blank
  let adjNote = '';
  if (!isForm && isAdj && w.ans) {
    const inflected = clean(w.ans) !== clean(w.de);
    if (inflected && !isAttributiveBlank(w.cloze)) {
      // no noun follows the blank: dictionary form (predicative / adverbial use)
      exp = w.de;
      accepted = [w.de, ...(w.acc || [])];
      adjNote = 'در این جمله بعد از جای خالی اسمی نیامده؛ شکل پایهٔ صفت (بدون پایانه) لازم است';
    } else {
      accepted = [w.ans];
    }
  }

  // Imperatives in the cloze exercise: the form must match the pronoun of the sentence
  const impMap: [string, string | undefined][] = [
    ['du', w.imperativDu],
    ['ihr', w.imperativIhr],
    ['Sie', w.imperativSie]
  ];
  const impHit = !isForm && isVerb && w.ans ? impMap.find(([, v]) => v && clean(v) === clean(w.ans)) : undefined;
  if (impHit) accepted = [w.ans];

  if (nz(inp) && accepted.some(a => nz2(a) === nz2(inp))) return { ok: 1, exp, cands: accepted };

  const base = { ok: 0, exp, cands: accepted };

  if (impHit) {
    const other = impMap.find(([p, v]) => p !== impHit[0] && v && clean(v) === clean(inp));
    if (other) {
      return { ...base, cat: 'imperative', msg: `این شکل امری برای ضمیر «${other[0]}» است؛ در این جمله ضمیر «${impHit[0]}» لازم است: ${exp}` };
    }
    if (clean(inp) === clean(w.de)) {
      return { ...base, cat: 'imperative', msg: `شکل امری (برای ضمیر «${impHit[0]}») لازم است، نه مصدر: ${exp}` };
    }
    return { ...base, cat: 'imperative', msg: `شکل امری درست برای ضمیر «${impHit[0]}»: ${exp}` };
  }

  if (!isForm && isAdj && w.ans) {
    if (adjNote) {
      return { ...base, cat: 'adjective', msg: `${adjNote}: ${exp}` };
    }
    if (clean(inp) === clean(w.de) && clean(w.de) !== clean(w.ans)) {
      return { ...base, cat: 'adjective', msg: `شکل پایهٔ صفت را نوشته‌اید؛ در این جمله (قبل از اسم) صفت باید صرف شود: ${exp}` };
    }
    return {
      ...base,
      cat: lev(nz(inp), nz(exp)) <= 2 ? 'spelling' : 'adjective',
      msg: `صفت باید به شکل صرف‌شدهٔ درست نوشته شود: ${exp}`
    };
  }

  if (articleInSentence && /^(der|die|das)\s/i.test(inp.trim())) {
    return { ...base, cat: 'article', msg: `آرتیکل در خود جمله آمده است؛ فقط اسم را بنویسید: ${exp}` };
  }

  const e = exp.split(' ');
  const u = inp.trim().split(/\s+/);
  let cat = 'other';
  let msg = 'پاسخ نادرست است.';

  if (e.length === 2 && ARTICLE_WORDS.includes(e[0].toLowerCase())) {
    if (u.length === 1 && nz(u[0]) === nz(e[1])) {
      cat = 'missing';
      msg = 'آرتیکل را ننوشتید؛ در این تمرین آرتیکل بخشی از پاسخ است. آرتیکل درست: ' + e[0].toLowerCase();
    } else if (u.length === 2 && nz(u[1]) === nz(e[1])) {
      cat = 'article';
      msg = 'آرتیکل اشتباه است؛ آرتیکل درست: ' + e[0].toLowerCase();
    } else if (u.length === 2 && nz(u[0]) === nz(e[0]) && lev(nz(u[1]), nz(e[1])) <= 2) {
      cat = 'spelling';
      msg = 'املای اسم اشتباه است؛ درست: ' + e[1];
    }
  } else if (u.length === 1 && lev(nz(inp), nz(exp)) <= 2) {
    cat = 'spelling';
    msg = 'املا اشتباه است؛ درست: ' + exp;
  }
  return { ...base, cat, msg };
}

const ART_SPLIT = /^(der|die|das)\s+(.+)$/;

/**
 * Validation of the synonym / antonym exercise.
 * - A stored entry WITH an article is a complete lexical item: the article is required.
 * - A stored entry WITHOUT an article is accepted bare; an article typed in front is accepted only
 *   when it is the right one (looked up in the library) or cannot be verified.
 */
export function checkSynAnt(
  cands: string[],
  input: string,
  lookupArt: (bare: string) => string = () => ''
): { ok: boolean; msg?: string } {
  const inp = nz2(input);
  const im = inp.match(ART_SPLIT);
  for (const c of cands) {
    const n = nz2(c);
    if (ART_SPLIT.test(n)) {
      if (n === inp) return { ok: true };
      continue;
    }
    if (n === inp) return { ok: true };
    if (im && im[2] === n) {
      const art = (lookupArt(c) || '').toLowerCase();
      if (!art || art === im[1]) return { ok: true };
    }
  }
  const missing = cands.find(c => {
    const m = nz2(c).match(ART_SPLIT);
    return !!m && m[2] === inp;
  });
  if (missing) return { ok: false, msg: `آرتیکل را ننوشتید؛ در این تمرین آرتیکل بخشی از پاسخ است: ${missing}` };
  const wrongArt = cands.find(c => {
    const bare = nz2(c).replace(ART_SPLIT, '$2');
    return !!im && im[2] === bare;
  });
  if (wrongArt) {
    const art = ART_SPLIT.test(nz2(wrongArt)) ? wrongArt : `${lookupArt(wrongArt) || ''} ${wrongArt}`.trim();
    return { ok: false, msg: `آرتیکل اشتباه است؛ شکل درست: ${art}` };
  }
  return { ok: false };
}

export function genCheck(q: { exp: string; acc?: string[] }, v: string): { ok: number; exp: string; msg?: string } {
  const ok = [q.exp, ...(q.acc || [])].some(a => nz2(a) === nz2(v));
  return ok
    ? { ok: 1, exp: q.exp }
    : { ok: 0, exp: q.exp, msg: lev(nz2(v), nz2(q.exp)) <= 2 ? 'نزدیک بود؛ املا را بررسی کنید.' : 'پاسخ نادرست است.' };
}

export const nzc = (s: string): string =>
  String(s || '')
    .replace(/[\u200c\s]+/g, '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .toLowerCase();

const EXTRA_CATS_KEY = 'wb_extra_cats';
export function getExtraCats(): string[] {
  try {
    const a = JSON.parse(localStorage.getItem(EXTRA_CATS_KEY) || '[]');
    return Array.isArray(a) ? a.filter((x: any) => typeof x === 'string' && x.trim()) : [];
  } catch { return []; }
}
function saveExtraCats(a: string[]) { try { localStorage.setItem(EXTRA_CATS_KEY, JSON.stringify(a)); } catch { /* ignore */ } }
export function addExtraCat(name: string) {
  const n = (name || '').trim(); if (!n) return;
  const a = getExtraCats();
  if (!a.some(x => x.toLowerCase() === n.toLowerCase())) { a.push(n); saveExtraCats(a); }
}
export function removeExtraCat(name: string) { saveExtraCats(getExtraCats().filter(x => x !== name)); }
export function renameExtraCat(oldN: string, newN: string) {
  const a = getExtraCats(); if (!a.includes(oldN)) return;
  const b = a.filter(x => x !== oldN); if (!b.includes(newN)) b.push(newN); saveExtraCats(b);
}

const CAT_COLLATOR = new Intl.Collator('fa');
export function getCategories(words: Word[]): [string, number][] {
  const m = new Map<string, number>();
  words.forEach(w => {
    if (w.cat) m.set(w.cat, (m.get(w.cat) || 0) + 1);
  });
  getExtraCats().forEach(c => { if (!m.has(c)) m.set(c, 0); });
  return [...m].sort((a, b) => CAT_COLLATOR.compare(a[0], b[0]));
}

export function matchCat(n: string, words: Word[], extra?: string[]): string {
  n = nzc(n);
  if (!n) return '';
  if (n === 'redewendungen') return 'اصطلاحات (Redewendungen)';
  const all = [...getCategories(words).map(x => x[0]), ...(extra || [])];
  return (
    all.find(c => nzc(c) === n) ||
    all.find(c => {
      const k = nzc(c);
      return Math.min(k.length, n.length) >= 4 && lev(k, n) <= 1;
    }) ||
    ''
  );
}

export function resolveCat(name: string, words: Word[]): string {
  name = (name || '').trim().slice(0, 40);
  if (!name) return '';
  const ex = matchCat(name, words);
  if (ex) return ex;
  return name;
}

/**
 * Quality control audit function for vocabulary (Request #5)
 */
const SUF: Record<string, string[]> = {
  die: ['ung', 'heit', 'keit', 'schaft', 'tion', 'sion', 'tät', 'ur', 'ei'],
  das: ['chen', 'lein', 'ment'],
  der: ['ling', 'ismus']
};

export function auditWord(w: Word): string[] {
  const o: string[] = [];
  const noun = isNounPos(w.pos) || !!w.art;
  const ex = (w.ex || '').trim();

  if (noun) {
    if (!w.art) o.push('آرتیکل ندارد');
    else {
      const l = w.de.toLowerCase();
      for (const a in SUF) {
        if (a !== w.art && SUF[a].some(s => l.endsWith(s))) {
          o.push(`آرتیکل مشکوک: پایانهٔ این واژه معمولاً ${a} است`);
        }
      }
    }
    if (!w.pl) o.push('جمع ثبت نشده');
  }

  if (isVerbPos(w.pos)) {
    if (!w.conj) o.push('صرف حال ندارد');
    if (!w.perf) o.push('Perfekt ندارد');
  }

  if (!ex) {
    o.push('جملهٔ مثال ندارد');
  } else {
    if (ex.split(/\s+/).length < 3) o.push('مثال خیلی کوتاه است (طبیعی نیست)');
    if (!w.exFa) o.push('ترجمهٔ مثال ندارد');
    if (w.ex2 && w.ex2 === ex) o.push('دو مثال یکسان است');
  }

  if (!w.fa) {
    o.push('ترجمهٔ فارسی ندارد');
  } else {
    if (/[A-Za-z]/.test(w.fa)) o.push('ترجمه حروف لاتین دارد؛ بررسی شود');
  }

  if (w.ant && (w.ant.toLowerCase() === w.de.toLowerCase() || w.ant === w.syn)) {
    o.push('متضاد مشکوک/ساختگی؛ اگر واقعی نیست پاک کنید');
  }
  if ((w.ant && !w.antFa) || (w.syn && !w.synFa)) {
    o.push('ترجمهٔ مترادف/متضاد ناقص است');
  }
  if (w.cloze && !w.ans) {
    o.push('پاسخ جای‌خالی ندارد');
  }

  // پرانتز بسته‌نشده در خط «خانواده واژگانی» ترجمه را از واژه جدا و درخت خانواده را خراب می‌کند
  {
    const famLine = String(w.notes || '').split(/\r?\n/).find(l => l.trim().startsWith('خانواده واژگانی'));
    if (famLine) {
      const open = (famLine.match(/[(（]/g) || []).length;
      const close = (famLine.match(/[)）]/g) || []).length;
      if (open !== close) o.push('خط «خانواده واژگانی» پرانتز بسته‌نشده دارد');
    }
  }

  return o;
}

/**
 * Word family parsing (for the noun ↔ verb exercises).
 * Reads the line "خانواده واژگانی: اسم: der Sieg (پیروزی) | فعل مرتبط: siegen (پیروز شدن) | ..." from the notes.
 *
 * درخواست کاربر ۴: ترجمهٔ فارسی هر عضو (داخل پرانتز) هم استخراج می‌شود تا زیر کارت‌های
 * «اعضای صوری» (ghost) در درخت خانواده نشان داده شود. ساختار جدید: list of { de, fa }.
 */
export interface WordFamily {
  nouns: string[];
  verbs: string[];
  adjs: string[];
  /** اعضا به‌همراه ترجمهٔ فارسی (درخواست کاربر ۴) */
  nounsFa: { de: string; fa: string }[];
  verbsFa: { de: string; fa: string }[];
  adjsFa: { de: string; fa: string }[];
}

/** استخراج ترجمهٔ فارسی داخل پرانتز از یک رشتهٔ عضو */
const extractFaGloss = (entry: string): { de: string; fa: string } => {
  const m = entry.match(/^(.+?)\s*[（(]\s*([^)）]+?)\s*[)）]\s*$/);
  if (m) return { de: m[1].trim(), fa: m[2].trim() };
  return { de: entry.trim(), fa: '' };
};

/** جداکردن اعضا با ویرگول/نقطه‌ویرگول/اسلش/«یا» — فقط بیرون از پرانتز؛ ترجمهٔ «(ماموریت، عملیات)» تکه‌تکه نشود */
const splitFamilyEntries = (s: string): string[] => {
  const opens = (s.match(/[(（]/g) || []).length;
  const closes = (s.match(/[)）]/g) || []).length;
  let parts: string[];
  if (opens !== closes) {
    parts = s.split(/[,،;؛/]|\s+یا\s+/); // پرانتز نامتوازن: رفتار قبلی (wordFamily خودش اصلاح می‌کند)
  } else {
    parts = [];
    let depth = 0;
    let cur = '';
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '(' || ch === '（') depth++;
      else if ((ch === ')' || ch === '）') && depth > 0) depth--;
      if (depth === 0) {
        if (/[,،;؛/]/.test(ch)) { parts.push(cur); cur = ''; continue; }
        const ya = /^\s+یا\s+/.exec(s.slice(i));
        if (ya) { parts.push(cur); cur = ''; i += ya[0].length - 1; continue; }
      }
      cur += ch;
    }
    parts.push(cur);
  }
  return parts.map(x => x.trim()).filter(x => /[A-Za-zÄÖÜäöüß]/.test(x));
};

export function parseFamily(notes: string): WordFamily {
  const fam: WordFamily = { nouns: [], verbs: [], adjs: [], nounsFa: [], verbsFa: [], adjsFa: [] };
  const line = String(notes || '')
    .split(/\r?\n/)
    .find(l => l.trim().startsWith('خانواده واژگانی'));
  if (!line) return fam;
  const body = line.replace(/^[^:：]*[:：]/, '');
  body.split(/[|｜]/).forEach(part => {
    const m = part.match(/^\s*(اسم|فعل|صفت)[^:：]*[:：]\s*(.+)$/);
    if (!m) return;
    const bucket = m[1] === 'اسم' ? fam.nouns : m[1] === 'فعل' ? fam.verbs : fam.adjs;
    const bucketFa = m[1] === 'اسم' ? fam.nounsFa : m[1] === 'فعل' ? fam.verbsFa : fam.adjsFa;
    // درخواست کاربر ۴: اول پرانتزها را حفظ کن تا بتوانیم ترجمه را استخراج کنیم
    // سپس برای buckets قدیمی (مطابق قبل) پرانتزها را حذف کن
    const rawEntries = splitFamilyEntries(m[2]);
    for (const entry of rawEntries) {
      const { de, fa } = extractFaGloss(entry);
      // bucket قدیمی (مطابق قبلی) بدون پرانتز
      const deOnly = de.replace(/^(der|die|das)\s+/i, '').trim();
      if (deOnly && !bucket.some(b => nz(b) === nz(deOnly))) bucket.push(deOnly);
      // bucket جدید با ترجمه
      if (deOnly && !bucketFa.some(b => nz(b.de) === nz(deOnly))) bucketFa.push({ de: deOnly, fa });
    }
  });
  return fam;
}

/**
 * Correct answers of the noun → verb ('n2v') and verb → noun ('v2n') exercises.
 */
export function familyCands(w: Word, mode: string): string[] {
  const fam = parseFamily(w.notes);
  const self = nz(w.de);
  if (mode === 'n2v') {
    if (!(w.art || isNounPos(w.pos))) return [];
    return fam.verbs.map(v => v.replace(/^sich\s+/i, '').trim()).filter(v => v && nz(v) !== self);
  }
  if (mode === 'v2n') {
    if (!isVerbPos(w.pos)) return [];
    return fam.nouns
      .filter(n => /^(der|die|das)\s+\S/i.test(n))
      .map(n => n.replace(/\s+/g, ' ').trim())
      .filter(n => nz(n.replace(/^(der|die|das)\s+/i, '')) !== self);
  }
  return [];
}


const FLASH_TIMER_MODES = ['flash', 'free', 'review', 'daily'];

/**
 * Timer configuration of one exercise type.
 * Older saved settings (no per-exercise timers) fall back to the former global flashcard value,
 * everything else defaults to "off, 30 seconds".
 */
export const getTimerCfg = (set: AppSettings | undefined, mode: string): ExerciseTimerCfg => {
  const clamp = (n: number) => Math.max(3, Math.min(600, Math.round(+n || 30)));
  const saved = set?.timers?.[mode];
  if (saved && typeof saved.on === 'boolean') return { on: saved.on, sec: clamp(saved.sec) };
  if (FLASH_TIMER_MODES.includes(mode) && (set?.revealSec || 0) > 0) return { on: true, sec: clamp(set!.revealSec) };
  return { on: false, sec: 30 };
};

/* ============================================================
 * ذخیره‌گاه ثانویهٔ حالت اصلی در IndexedDB
 * (localStorage سهمیهٔ ~۵MB دارد؛ IndexedDB صدها مگابایت)
 * ============================================================ */
const STATE_DB = 'deutschlab_state_db';
const STATE_STORE = 'kv';
const STATE_REC = 'main';
let stateIdbCache: string | null = null;
let stateIdbFailed = false;
let idbPending: string | null = null;
let idbBusy = false;

function openStateDb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') return rej(new Error('no indexedDB'));
    const r = indexedDB.open(STATE_DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(STATE_STORE); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function stateIdbGet(): Promise<string | null> {
  const db = await openStateDb();
  return new Promise((res, rej) => {
    const rq = db.transaction(STATE_STORE, 'readonly').objectStore(STATE_STORE).get(STATE_REC);
    rq.onsuccess = () => { db.close(); res(typeof rq.result === 'string' ? rq.result : null); };
    rq.onerror = () => { db.close(); rej(rq.error); };
  });
}

async function stateIdbPut(json: string): Promise<void> {
  return stateIdbPutKey(STATE_REC, json);
}

async function stateIdbPutKey(rec: string, json: string): Promise<void> {
  const db = await openStateDb();
  return new Promise((res, rej) => {
    const tx = db.transaction(STATE_STORE, 'readwrite');
    tx.objectStore(STATE_STORE).put(json, rec);
    tx.oncomplete = () => { db.close(); res(); };
    tx.onerror = () => { db.close(); rej(tx.error); };
    tx.onabort = () => { db.close(); rej(tx.error); };
  });
}

/** نوشتن پشت‌سرهم و بدون هم‌پوشانی؛ همیشه آخرین نسخه نوشته می‌شود */
function queueIdbWrite(json: string): void {
  idbPending = json;
  if (idbBusy) return;
  idbBusy = true;
  void (async () => {
    try {
      while (idbPending !== null) {
        const j = idbPending;
        idbPending = null;
        if (staleRisk && !conflictSaved) {
          // قبل از اولین بازنویسی: اگر IndexedDB نسخهٔ تازه‌تری از آنچه بارگذاری شد دارد، یک کپی کنار بگذار
          conflictSaved = true;
          try {
            const old = await stateIdbGet();
            if (old && tsOf(old) > loadedT) await stateIdbPutKey('main_conflict_backup', old);
          } catch { /* ignore */ }
        }
        await stateIdbPut(j);
        stateIdbCache = j;
      }
      stateIdbFailed = false;
    } catch (e) {
      stateIdbFailed = true;
      console.error('IndexedDB state save failed:', e);
    } finally {
      idbBusy = false;
    }
  })();
}

/** state بارگذاری‌شده از نسخهٔ قدیمی localStorage است و IndexedDB بعداً تازه‌تر از آن درآمد؟ (تغییر و) */
let staleRisk = false;
let loadedT = 0;
let conflictSaved = false;
/** IndexedDB خوانده نشد ولی نشانک می‌گوید داده‌ای هست → هیچ‌چیز را بازنویسی نکن */
let loadUncertain = false;

const lsRaw = (): string | null => { try { return localStorage.getItem(KEY); } catch { return null; } };
const isStub = (raw: string | null): boolean => !!raw && raw.length < 200 && raw.includes('"_stub"');

/** باید یک‌بار قبل از رندر اپ await شود (main.tsx) */
export async function initStorage(): Promise<void> {
  // ذخیره‌گاه بزرگ پشت localStorage (تغییر الف) — بدون خطا؛ در بدترین حالت رفتار قبلی
  try { await Promise.race([initKv(), new Promise<void>(r => setTimeout(r, 6000))]); } catch { /* ignore */ }

  // تغییر و: قبلاً بعد از ۳ ثانیه بی‌صدا با نسخهٔ احتمالاً قدیمی‌ترِ localStorage بالا می‌آمد.
  // حالا تا ۳ بار با مهلت‌های بلندتر تلاش می‌کند.
  stateIdbCache = null;
  let got = false;
  for (const ms of [3000, 6000, 12000]) {
    try {
      stateIdbCache = await Promise.race([
        stateIdbGet(),
        new Promise<string | null>((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))
      ]);
      got = true;
      break;
    } catch (e: any) {
      if (e?.message !== 'timeout') break; // خطای واقعی (نه کندی) → تکرار فایده ندارد
    }
  }
  const ls = lsRaw();
  if (!got) {
    if (isStub(ls)) loadUncertain = true; // فقط نشانک هست و ذخیرهٔ اصلی خوانده نشد
    else if (ls) staleRisk = true;        // نسخهٔ کامل localStorage هست ولی ممکن است قدیمی‌تر باشد
  }
  try { void requestPersistent(); } catch { /* ignore */ }
}

const tsOf = (raw: string): number => {
  // saveState همیشه `_t` را آخرین کلید می‌نویسد؛ پس از انتهای متن خوانده می‌شود و کل JSON (چند مگابایت)
  // فقط برای یک عدد پارس نمی‌شود. اگر شکل فرق داشت، همان پارس کامل قبلی.
  const m = /"_t":\s*(\d+)\s*\}\s*$/.exec(raw.slice(-80));
  if (m) return +m[1];
  try { return +JSON.parse(raw)._t || 0; } catch { return -1; }
};

/** تازه‌ترین نسخه بین localStorage و IndexedDB */
function pickRaw(): string | null {
  let ls: string | null = null;
  try { ls = localStorage.getItem(KEY); } catch { /* ignore */ }
  const ix = stateIdbCache;
  if (isStub(ls)) ls = null; // نشانک کوچک، دادهٔ واقعی نیست
  if (!ls) return ix;
  if (!ix) return ls;
  return tsOf(ix) >= tsOf(ls) ? ix : ls;
}

/** فقط عکس‌های تازه/تغییرکرده دوباره نوشته شوند */
const lastImgSaved = new Map<string, string>();

/**
 * بازیابی state از snapshot/پشتیبان — هم IndexedDB و هم localStorage را با مهر زمانی تازه می‌نویسد
 * (نوشتن مستقیم در localStorage کافی نیست: نسخهٔ IndexedDB قدیمی‌تر می‌شد ولی چون ذخیره‌گاه اصلی است،
 * pickRaw با مهر زمانی تازه‌تر تصمیم می‌گیرد؛ این تابع هر دو را هم‌زمان به‌روز می‌کند)
 */
export async function writeRestoredState(data: any): Promise<void> {
  // فهرست‌های جانبی (تمرین‌های ذخیره‌شده و …) اگر در پشتیبان بود، ادغام می‌شوند؛ چیزی حذف نمی‌شود
  if (data && data._extras) { try { restoreExtras(data._extras); } catch { /* ignore */ } data = { ...data }; delete data._extras; }
  const imgs: Record<string, string> = {};
  const words = (Array.isArray(data?.words) ? data.words : []).map((w: any) => {
    if (w && typeof w.img === 'string' && w.img) {
      if (w.id) imgs[w.id] = w.img;
      return { ...w, img: '' };
    }
    return w;
  });
  const json = JSON.stringify({ ...data, words, _t: Date.now() });
  if (Object.keys(imgs).length > 0) await imgPutMany(imgs);
  let ok = false;
  try { await stateIdbPut(json); stateIdbCache = json; ok = true; } catch { /* ignore */ }
  try { localStorage.setItem(KEY, json); ok = true; } catch { /* ignore */ }
  if (!ok) throw new Error('ذخیرهٔ داده‌های بازیابی‌شده ممکن نشد (حافظهٔ مرورگر پر است).');
}
