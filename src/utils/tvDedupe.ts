/** حذف تکراری‌های MediathekViewWeb: یک قسمت با چند نسخه (زیرنویس، Gebärdensprache، چند شبکه، دو املای نام برنامه) فقط یک بار. */
import type { VideoHit } from './videoSearch';

const VARIANT = /\s*(?:[([][^)\]]*(?:audiodeskription|gebärden|hörfassung|klare[rn]? sprache|untertitel|\bDGS\b|\bAD\b)[^)\]]*[)\]]|(?:[-–|:]\s*)?(?:(?:mit |in )?gebärdensprache|(?:mit )?audiodeskription|hörfassung)\s*$)/gi;

export const cleanName = (s = '') => s.replace(VARIANT, ' ').replace(/\s+/g, ' ').trim() || s;
const compact = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
export const topicKey = (topic?: string) => compact(cleanName(topic));

const titleKey = (h: VideoHit) => {
  const t = compact(cleanName(h.title)), p = topicKey(h.topic);
  return p && t.length > p.length && t.startsWith(p) ? t.slice(p.length) : t;
};
/** زیرنویس‌دار مهم‌تر است؛ بعد نسخهٔ عادی */
const rank = (h: VideoHit) => (h.subs ? 2 : 0) + (cleanName(h.title) === h.title && cleanName(h.topic) === (h.topic || '') ? 1 : 0);
const secs = (h: VideoHit) => h.secs || (h.mins || 0) * 60;

const same = (a: VideoHit, b: VideoHit) => {
  if (a.id === b.id) return true;
  const x = topicKey(a.topic), y = topicKey(b.topic);
  if (!x.includes(y) && !y.includes(x)) return false;
  // عنوان‌هایی مثل «Folge 1» یا خبر روزانه تکرار می‌شوند؛ پس طول ویدیو هم باید بخواند
  const d = Math.abs(secs(a) - secs(b));
  return d <= 3 || (d <= 60 && Math.abs((a.ts || 0) - (b.ts || 0)) <= 36 * 3600);
};

/** ترتیب فهرست حفظ می‌شود؛ نسخهٔ بهتر جای نسخهٔ ضعیف‌تر را می‌گیرد. یوتیوب دست‌نخورده می‌ماند. */
export function dedupeHits(hits: VideoHit[]): VideoHit[] {
  const out: VideoHit[] = [];
  const byTitle = new Map<string, number[]>();
  for (const h of hits) {
    if (h.src !== 'mediathek') { out.push(h); continue; }
    const k = titleKey(h);
    const at = byTitle.get(k);
    const i = at?.find(n => same(out[n], h));
    if (i === undefined) {
      byTitle.set(k, [...(at || []), out.length]);
      out.push(h);
    } else if (rank(h) > rank(out[i])) out[i] = h;
  }
  return out;
}
