/** واژگانی/دریافتی: سطح تسلط مورد نظر روی یک واژه (فاز۱ طرح واژگان فعال-دریافتی) */
export type WordStatus = 'aktiv' | 'passiv' | 'kandidat';

export interface Word {
  id: string;
  de: string;
  art: string; // 'der' | 'die' | 'das' | ''
  fa: string;
  syn: string;
  synFa: string;
  ant: string;
  antFa: string;
  pl: string;
  pos: string;
  lvl: string;
  ex: string;
  exFa: string;
  ex2: string;
  ex2Fa: string;
  conj: string; // ich|du|er|wir|ihr|sie
  prat: string;
  perf: string;
  komparativ?: string;
  superlativ?: string;
  imperativDu?: string;
  imperativIhr?: string;
  imperativSie?: string;
  sep: string;
  cat: string;
  cloze: string;
  ans: string;
  acc: string[];
  tags: string;
  notes: string;
  famHidden?: string[]; // اعضایی که کاربر از خانوادهٔ واژگانی حذف کرده («سر|نقش|لِمّا»)
  famPin?: string; // خانواده‌ای که کاربر دستی برای این واژه انتخاب کرده (سر خانواده)؛ «-» = خودکار
  famPinAt?: number;
  def?: string; // German definition (B1–B2 wording), shown above examples
  fullAt?: number; // زمان آخرین «تکمیل کامل»
  midAt?: number; // زمان «تکمیل نیمه»
  needsFull?: boolean; // fast-completion word — full 28-field profile not yet generated
  en?: string; // closest English equivalent (translated FROM the German), optional
  status?: WordStatus; // aktiv = تولید/استفاده؛ passiv = فقط فهم هنگام دیدن/شنیدن؛ kandidat = بین این دو
  register?: string; // رجیستر واژه: '' | neutral | umgangssprachlich | schriftsprachlich | gehoben | veraltet | fachsprachlich
  synCluster?: string; // نام خوشهٔ مترادف (لِمّای مرجع، مثلاً geschehen برای passieren/sich ereignen)
  // فاز ۲: آمار دوگانهٔ تسلط — جدا برای تمرین تولیدی (فعال‌سازی) و شناختی (تشخیص)
  pOk?: number; // تعداد پاسخ درست در تمرین‌های تولیدی
  pBad?: number; // تعداد پاسخ غلط در تمرین‌های تولیدی
  rOk?: number; // تعداد پاسخ درست در تمرین‌های شناختی
  rBad?: number; // تعداد پاسخ غلط در تمرین‌های شناختی
  rStreak?: number; // زنجیرهٔ موفقیت پیاپی فعلی در تمرین‌های شناختی (پایهٔ ارتقای دریافتی → کاندید)
  pStreak?: number; // فاز ۳: زنجیرهٔ موفقیت پیاپی فعلی در تمرین‌های تولیدی (پایهٔ ارتقای کاندید → فعال)
  // فاز ۵: بازیابی واژهٔ سخت (لِیچ) — پایهٔ خروج علمی از لیست 🩸
  win?: number[]; // پنجرهٔ اخیر: نتایج ۱۰ پاسخ آخر (۱=درست، ۰=غلط)؛ قدیمی‌ترین پاسخ اول
  stOk?: number; // زنجیرهٔ پاسخ درستِ پیاپی فعلی روی همهٔ تمرین‌ها (با هر غلط صفر می‌شود)
  img: string;
  added: number;
  last: number;
  due: number;
  ivl: number;
  ease: number;
  stage: number;
  ok: number;
  bad: number;
  res: string;
  vip?: boolean; // واژهٔ حیاتی ⭐
  vipDirs?: string; // جهت‌های پاسخ درست واژهٔ حیاتی: 'de' | 'fa' | 'defa'
  cs?: number; // for case study items
  suggestedNewCat?: string; // AI proposed new category awaiting user confirmation
}

export interface HistItem {
  id: string;
  t: number;
  type: string;
  sub?: string;
  exp: string;
  ok: number;
  cat?: string;
}

/** Countdown timer of one exercise type (configured inside that exercise). */
export interface ExerciseTimerCfg {
  on: boolean;
  sec: number;
}

export interface IrrReviewItem {
  v: import('./data/irregularVerbs').IrrVerb;
  /** زمان آخرین مرور (یا اولین اشتباه) */
  t: number;
  /** تعداد پاسخ کاملِ درستِ پشت‌سرهم */
  ok: number;
}

export interface AppSettings {
  theme: 'light' | 'dark' | 'green'; // 'green' = night reading (dark + green tint)
  palette?: 'germany' | 'paper' | 'forest' | 'anthracite' | 'nordsee' | 'sunny' | 'indigo' | 'oled' | 'contrast' | 'plum'; // colour palette (see utils/palettes.ts); default 'paper'
  dir: 'de' | 'fa' | 'rand';
  nw: number; // new words per day 0-500
  rv: number; // reviews per day 0-500
  order: 'due' | 'new' | 'mix' | 'rand' | 'randnew';
  activeCats: string[];
  ivlMod: number; // 0.8 | 1 | 1.25
  leechN: number; // 2-20
  leechAct: 'mark' | 'suspend';
  revealSec: number; // 0-120
  showTimer: boolean;
  auto: boolean; // autoplay speech
  autoEx: boolean; // read example sentence
  vreg: string; // speech accent e.g. "de-DE", "de-AT", "de-CH"
  voice: string; // speech voice name
  rate: number; // 0.5 - 1.1
  goal: number; // daily goal 0-500
  bkDays: number; // backup reminder frequency
  freeCat?: string; // قدیمی؛ فقط برای خواندن مقدار پیشین
  freeCats?: string[]; // دسته‌های پیش‌فرض «مرور آزاد» (خالی = همه)
  freeDir?: 'de' | 'fa';
  freeRnd?: boolean;
  /** Per-exercise countdown timers, keyed by exercise type (e.g. 'cloze', 'dict', 'flash'). */
  timers?: Record<string, ExerciseTimerCfg>;
  /** جعبهٔ مرور فعل‌های بی‌قاعده (اشتباه‌ها)، با کلید مصدر — همراه تنظیمات همگام می‌شود */
  irrReview?: Record<string, IrrReviewItem>;
  /** تعداد فعل در هر دور تمرین بی‌قاعده (۰ = همه) */
  irrCount?: number;
  /** هدف آزمون: تاریخ (YYYY-MM-DD)، نوع، سطح و هدف تعداد واژه — برنامهٔ معکوس داشبورد/تب Prüfung */
  examDate?: string;
  examOrg?: 'Goethe' | 'ÖSD' | 'telc' | 'EPD';
  examLevel?: 'B2' | 'C1';
  examWordTarget?: number;
  /** اندازهٔ کلی فونت برنامه به درصد (۸۵ تا ۱۴۰، پیش‌فرض ۱۰۰) — فقط فونت‌ها، نه فاصله‌ها */
  fontScale?: number;
  /** نام کاربر — معلم در پیام اول هر چت با این نام خطاب می‌کند؛ با همگام‌سازی ابری روی همهٔ دستگاه‌ها یکسان است */
  userName?: string;
  /** نحوهٔ نمایش داشبورد: 'tabs' = هر بخش یک تب بالا (پیش‌فرض، مثل تمرین‌ها و واژگان) — 'classic' = بخش‌های زیر هم با اکاردئون */
  dashLayout?: 'tabs' | 'classic';
  /** منوی گوشی: 'tree' = با پنل درختی (پیش‌فرض) — 'simple' = فقط تب‌های پایین */
  /** چیدمان کلی: کاشی (پیش‌فرض) یا همان نمای قبلی */
  homeLayout?: 'tiles' | 'classic';
  mobileMenu?: 'simple' | 'tree';
  /** موتور ترجمهٔ متن‌ها (پیش‌فرض auto) */
  trEngine?: 'auto' | 'google' | 'ai';
  /** زمان آخرین تغییر تنظیمات توسط کاربر — در همگام‌سازی، نسخهٔ تازه‌تر برنده است */
  setAt?: number;
}

export interface DailyGoal {
  d: string;
  n: number;
  r: number;
  /** پیشرفت «فقط جلسهٔ روزانه» — مبنای هدف امروز در داشبورد؛ تمرین‌های دیگر این عددها را پر نمی‌کنند */
  sn?: number;
  sr?: number;
}

export interface AppState {
  v: number;
  sv: number;
  words: Word[];
  hist: HistItem[];
  set: AppSettings;
  daily: DailyGoal;
}

export interface ExtData {
  ok?: Record<string, number>; // ignored quality audit ids
  bk?: number; // last backup timestamp
}

export interface CaseQuestion {
  id: string;
  cs: number;
  s: string; // sentence with "___ ___"
  prepAns: string; // correct preposition e.g. "mit"
  artAns: string; // correct article e.g. "dem"
  ans: string; // combined answer e.g. "mit dem"
  n: string; // noun info e.g. "der Bus"
  c: string; // case description e.g. "Dativ (mit)"
  r: string; // rule explanation
  fa: string;
  ex: string;
  exFa: string;
}
