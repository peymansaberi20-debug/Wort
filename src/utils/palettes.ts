/** Colour palettes (themes). The actual colour values live in src/styles/tokens.css. */
export type PaletteId = 'paper' | 'forest' | 'anthracite' | 'nordsee' | 'sunny';

export interface PaletteInfo {
  id: PaletteId;
  /** Persian name shown in Settings */
  fa: string;
  /** German name */
  de: string;
  desc: string;
  /** browser UI colour (meta theme-color), light / dark */
  meta: { light: string; dark: string };
}

export const DEFAULT_PALETTE: PaletteId = 'paper';

export const PALETTES: PaletteInfo[] = [
  { id: 'paper', fa: 'کاغذ و جوهر', de: 'Papier & Tinte', desc: 'زمینهٔ گرم شبیه کاغذ، فیروزه‌ای تیره و آجری — حس دفترچهٔ لغت (پیش‌فرض)', meta: { light: '#1F5F5B', dark: '#15171A' } },
  { id: 'forest', fa: 'جنگل سیاه', de: 'Schwarzwald', desc: 'سبز جنگلی و کهربایی — آرام و طبیعی', meta: { light: '#2F5D3A', dark: '#131714' } },
  { id: 'anthracite', fa: 'آنتراسیت و طلا', de: 'Anthrazit & Gold', desc: 'خاکستری ذغالی و طلایی — رسمی و مینیمال', meta: { light: '#2B2F36', dark: '#121316' } },
  { id: 'nordsee', fa: 'دریای شمال', de: 'Nordsee', desc: 'آبی نفتی ملایم و مرجانی روی زمینهٔ گرم — خنک ولی نه سرد', meta: { light: '#2C5A73', dark: '#14171A' } },
  { id: 'sunny', fa: 'آفتاب شاد', de: 'Sonnenschein', desc: 'زمینهٔ روشن و گرم با آبی آسمانی و زرد آفتابی — شاد و پرنشاط', meta: { light: '#0B7FBF', dark: '#121C26' } },
];

export function isPaletteId(v: unknown): v is PaletteId {
  return PALETTES.some(p => p.id === v);
}

/** Apply palette + keep the browser chrome colour (theme-color) in sync. */
export function applyPalette(id: PaletteId | undefined, dark: boolean): void {
  const pal = PALETTES.find(p => p.id === id) || PALETTES[0];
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
