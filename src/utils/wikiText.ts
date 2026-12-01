/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * wikiText.ts — کمک‌های خالص برای متن ویکی‌پدیا (جست‌وجو، پاک‌سازی، تکه‌کردن به بخش‌های Lesen)
 * بدون وابستگی به React/شبکه؛ قابل تست مستقل.
 */

/** نتیجهٔ جست‌وجو */
export interface WikiHit { title: string; snippet: string }

/** HTML ساده‌شدهٔ snippet ویکی‌پدیا → متن */
export const stripHtml = (s: string): string =>
  String(s || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const digitRatio = (p: string): number => {
  const d = (p.match(/\d/g) || []).length;
  return p.length ? d / p.length : 0;
};

/** بخش‌هایی که به درد متن خواندنی نمی‌خورند (فهرست، منابع، پیوندها …) */
const SKIP_START = /^(siehe auch|literatur|weblinks|einzelnachweise|anmerkungen|quellen|belege|fußnoten)\b/i;

/** خروجی `prop=extracts&explaintext` → پاراگراف‌های خواندنی (≥ ۱۰۰ نویسه، جمله‌دار، بدون جدول/فهرست) */
export const extractParagraphs = (extract: string): string[] =>
  String(extract || '')
    .replace(/\r/g, '')
    .replace(/\[\d+\]/g, '')
    .split(/\n+/)
    .map(p => p.replace(/\s+/g, ' ').trim())
    .filter(p =>
      p.length >= 100 &&
      !/^=+/.test(p) &&
      !/^[*•\-–]\s/.test(p) &&
      !SKIP_START.test(p) &&
      /[.!?]/.test(p) &&
      digitRatio(p) < 0.15
    );

/**
 * پاراگراف‌ها را از ابتدای مقاله به nParts بخش تقریباً هم‌اندازه (حدود perPart نویسه) تقسیم می‌کند.
 * اگر مقاله کوتاه‌تر از نیاز باشد، تعداد بخش‌ها کم می‌شود. هیچ‌وقت وسط پاراگراف نمی‌برد.
 */
export const splitIntoParts = (paras: string[], nParts: number, perPart: number): string[] => {
  const parts: string[] = [];
  let cur: string[] = [];
  let len = 0;
  for (const p of paras) {
    if (parts.length >= nParts) break;
    // پاراگراف خیلی بلند → فقط تا مرز جمله‌ای که از سقف نگذرد
    const piece = p.length > perPart * 1.6 ? cutAtSentence(p, Math.round(perPart * 1.3)) : p;
    cur.push(piece);
    len += piece.length;
    if (len >= perPart) {
      parts.push(cur.join('\n\n'));
      cur = [];
      len = 0;
    }
  }
  if (cur.length && parts.length < nParts && len >= perPart * 0.5) parts.push(cur.join('\n\n'));
  return parts;
};

/** قطع در مرز جملهٔ کامل (حداکثر max نویسه) */
export const cutAtSentence = (t: string, max: number): string => {
  if (t.length <= max) return t;
  const slice = t.slice(0, max);
  const m = slice.match(/^[\s\S]*[.!?](?=\s|$)/);
  return (m ? m[0] : slice).trim();
};

/** نشانی صفحهٔ مقاله برای ذکر منبع */
export const wikiUrl = (title: string): string =>
  `https://de.wikipedia.org/wiki/${encodeURIComponent(String(title).replace(/ /g, '_'))}`;
