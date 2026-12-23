/** Colour palettes (themes). The actual colour values live in src/styles/tokens.css and src/styles/themes-extra.css. */
export type PaletteId = 'germany' | 'paper' | 'forest' | 'anthracite' | 'nordsee' | 'sunny' | 'indigo' | 'oled' | 'contrast' | 'plum';

export interface PaletteInfo {
  id: PaletteId;
  /** Persian name shown in Settings */
  fa: string;
  /** German name */
  de: string;
  desc: string;
  /** browser UI colour (meta theme-color), light / dark */
  meta: { light: string; dark: string };
  /** تم فقط تیره است (مثل OLED): حتی اگر حالت «روشن» انتخاب شده باشد تیره نمایش داده می‌شود */
  darkOnly?: boolean;
}

/** پیش‌فرض همچنان «کاغذ و جوهر» است (تم آلمان فقط در ردیف اول لیست آمده، پیش‌فرض نیست). */
export const DEFAULT_PALETTE: PaletteId = 'paper';

export const PALETTES: PaletteInfo[] = [
  { id: 'germany', fa: 'آلمان', de: 'Deutschland', desc: 'سیاه، قرمز و طلایی پرچم آلمان — حس و حال آلمان در همهٔ برنامه', meta: { light: '#111111', dark: '#0C0C0C' } },
  { id: 'paper', fa: 'کاغذ و جوهر', de: 'Papier & Tinte', desc: 'زمینهٔ گرم شبیه کاغذ، فیروزه‌ای تیره و آجری — حس دفترچهٔ لغت (پیش‌فرض)', meta: { light: '#1F5F5B', dark: '#15171A' } },
  { id: 'forest', fa: 'جنگل سیاه', de: 'Schwarzwald', desc: 'سبز جنگلی و کهربایی — آرام و طبیعی', meta: { light: '#2F5D3A', dark: '#131714' } },
  { id: 'anthracite', fa: 'آنتراسیت و طلا', de: 'Anthrazit & Gold', desc: 'خاکستری ذغالی و طلایی — رسمی و مینیمال', meta: { light: '#2B2F36', dark: '#121316' } },
  { id: 'nordsee', fa: 'دریای شمال', de: 'Nordsee', desc: 'آبی نفتی ملایم و مرجانی روی زمینهٔ گرم — خنک ولی نه سرد', meta: { light: '#2C5A73', dark: '#14171A' } },
  { id: 'sunny', fa: 'آفتاب شاد', de: 'Sonnenschein', desc: 'زمینهٔ روشن و گرم با آبی آسمانی و زرد آفتابی — شاد و پرنشاط', meta: { light: '#0B7FBF', dark: '#121C26' } },
  { id: 'indigo', fa: 'ایندیگو', de: 'Indigo', desc: 'سفید تمیز با رنگ اصلی بنفش‌آبی — ظاهر مدرن و خنثی مثل Linear و Notion', meta: { light: '#4F46E5', dark: '#0E1015' } },
  { id: 'oled', fa: 'تاریک OLED', de: 'OLED Schwarz', desc: 'مشکی واقعی — مصرف باتری کمتر و مطالعهٔ شبانه روی گوشی‌های OLED (همیشه تیره)', meta: { light: '#000000', dark: '#000000' }, darkOnly: true },
  { id: 'contrast', fa: 'کنتراست بالا', de: 'Hoher Kontrast', desc: 'متن و حاشیه‌های پررنگ برای دسترس‌پذیری و چشم‌های خسته', meta: { light: '#0000B8', dark: '#000000' } },
  { id: 'plum', fa: 'آلوی ملایم', de: 'Sanfte Pflaume', desc: 'آلویی و خاکی گرم روی زمینهٔ یاسی — آرام و مناسب استفادهٔ طولانی', meta: { light: '#6B4E7D', dark: '#19171D' } },
];

export function isPaletteId(v: unknown): v is PaletteId {
  return PALETTES.some(p => p.id === v);
}

/** آیا این پالت فقط تیره است؟ (برای مثال OLED) */
export function isDarkOnlyPalette(id: PaletteId | undefined): boolean {
  return !!PALETTES.find(p => p.id === id)?.darkOnly;
}

/** پالت پیش‌فرض (نه اولین عضو لیست) — برای fallback وقتی id ناشناخته است */
export function getDefaultPaletteInfo(): PaletteInfo {
  return PALETTES.find(p => p.id === DEFAULT_PALETTE) || PALETTES[0];
}

/** Apply palette + keep the browser chrome colour (theme-color) in sync. */
export function applyPalette(id: PaletteId | undefined, dark: boolean): void {
  const pal = PALETTES.find(p => p.id === id) || getDefaultPaletteInfo();
  document.documentElement.setAttribute('data-palette', pal.id);
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', dark ? pal.meta.dark : pal.meta.light);
  // tiny cache read by the inline script in index.html → no flash of the wrong palette on load
  try { localStorage.setItem('wort_palette', pal.id + (dark ? '|dark' : '|light')); } catch { /* ignore */ }
}
