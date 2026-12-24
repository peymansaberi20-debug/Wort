/** زیرنویس صفحهٔ تماشا: جمله‌بندی، توقف پایان جمله و انتخاب بازه (منطق خالص، بدون DOM) */
import { cleanCueText, mergeCues, type Seg } from './shadowSubtitles';
import { endsHere } from './shadowChunk';
import type { Cue } from './videoSearch';
import type { ShadowClip, ShadowSource } from './shadowStore';

/** تکه‌های زیرنویس: مرتب و بدون متن خالی؛ متن و زمان فقط از خود زیرنویس */
export const cleanCues = (cues: Cue[]): Seg[] => cues
  .map(c => ({ start: c.start, end: c.end, de: cleanCueText(c.text) }))
  .filter(c => c.de)
  .sort((a, b) => a.start - b.start);

/** جمله‌های کامل برای تماشا؛ پایان هیچ جمله‌ای از شروع جملهٔ بعد جلو نمی‌زند */
export const toSentences = (cues: Seg[]): Seg[] => mergeCues(cues)
  .map((s, i, all) => ({ ...s, end: Math.max(s.start + 0.2, Math.min(s.end, all[i + 1]?.start ?? s.end)) }));

/** سقف نویسهٔ هر خط زیرنویس تا روی گوشی هم در یک خط خوانا بماند */
export const LINE_CHARS = 42;

/** eos = این خط آخرِ جمله است («توقف بعد از هر جمله» فقط اینجا می‌ایستد) */
export type Line = Seg & { eos: boolean };

const BEFORE = new Set(['und', 'oder', 'aber', 'sondern', 'denn', 'weil', 'dass', 'obwohl', 'wenn', 'falls', 'sodass', 'als', 'damit', 'während', 'mit', 'für', 'von', 'bei', 'nach', 'in', 'im', 'an', 'am', 'auf', 'aus', 'über', 'unter', 'vor', 'zu', 'zum', 'zur', 'ohne', 'gegen', 'um', 'durch', 'seit', 'bis']);
const GLUE = new Set(['der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einen', 'einem', 'einer', 'eines', 'kein', 'keine', 'mein', 'dein', 'sein', 'ihr', 'unser', 'mit', 'für', 'von', 'bei', 'in', 'im', 'an', 'am', 'auf', 'aus', 'zu', 'zum', 'zur', 'und', 'oder', 'sehr']);
const bare = (w: string) => w.toLowerCase().replace(/[^a-zäöüß]/g, '');

/** شکستن یک جمله به کمترین تعداد خط؛ ترجیحاً بعد از ویرگول یا پیش از حرف ربط/اضافه */
function wrap(words: string[]): number[] {
  const n = words.length;
  const cost = new Array<number>(n + 1).fill(Infinity);
  const next = new Array<number>(n).fill(n);
  cost[n] = 0;
  for (let i = n - 1; i >= 0; i--) {
    let len = -1;
    for (let j = i + 1; j <= n; j++) {
      len += words[j - 1].length + 1;
      if (len > LINE_CHARS && j > i + 1) break;
      const brk = j === n ? 0 : /[,;:–—]$/.test(words[j - 1]) ? 0 : GLUE.has(bare(words[j - 1])) ? 60 : BEFORE.has(bare(words[j])) ? 10 : 30;
      const slack = Math.max(0, LINE_CHARS - len) / LINE_CHARS;
      const c = 100 + slack * slack * 60 + (j - i === 1 && n > 1 ? 40 : 0) + brk + cost[j];
      if (c < cost[i]) { cost[i] = c; next[i] = j; }
    }
  }
  const ends: number[] = [];
  for (let i = 0; i < n; i = next[i]) ends.push(next[i]);
  return ends;
}

/** خط‌های نمایشی: هر جمله جدا و هر خط حداکثر LINE_CHARS نویسه؛ زمان هر واژه از cue خودش */
export function toLines(cues: Seg[]): Line[] {
  const toks: { w: string; start: number; end: number; gap: boolean }[] = [];
  cues.forEach((c, k) => {
    const words = c.de.split(/\s+/).filter(Boolean);
    const stop = Math.max(c.start + 0.2, Math.min(c.end, cues[k + 1]?.start ?? c.end));
    const total = words.reduce((a, w) => a + w.length + 1, 0);
    let t = c.start;
    words.forEach((w, i) => {
      const end = i === words.length - 1 ? stop : t + ((stop - c.start) * (w.length + 1)) / total;
      toks.push({ w, start: t, end, gap: i === 0 && k > 0 && c.start - cues[k - 1].end > 1.5 });
      t = end;
    });
  });
  const out: Line[] = [];
  let from = 0;
  toks.forEach((t, i) => {
    const next = toks[i + 1];
    // زیرنویس خودکارِ بی‌نقطه: بعد از ۳۰ واژه جمله را می‌بندیم
    if (next && !next.gap && !endsHere(t.w, next.w) && i - from < 29) return;
    const sentence = toks.slice(from, i + 1);
    from = i + 1;
    let at = 0;
    for (const end of wrap(sentence.map(x => x.w))) {
      const part = sentence.slice(at, end);
      at = end;
      out.push({ start: part[0].start, end: Math.max(part[0].start + 0.2, part[part.length - 1].end), de: part.map(x => x.w).join(' '), eos: end === sentence.length });
    }
  });
  return out;
}

/** تکه‌های زیرنویسِ خط from تا to: هر cue که دست‌کم نیمی از خودش یا از بازه همپوشانی دارد */
export const cuesInRange = (cues: Seg[], lines: Seg[], from: number, to: number): Seg[] => {
  const a = lines[from]?.start ?? Infinity;
  const b = lines[to]?.end ?? -Infinity;
  return cues.filter(c => Math.min(c.end, b) - Math.max(c.start, a) >= Math.min(c.end - c.start, b - a) / 2 - 0.001 && c.end > a && c.start < b);
};

/** کمی زودتر از پایان می‌ایستیم تا اول واژهٔ بعدی شنیده نشود */
const LEAD = 0.06;

/**
 * جمله‌ای که پایانش بین دو خوانش پشت‌سرهمِ زمان رد شده، وگرنه -1.
 * پرش (جلو/عقب بردن) حساب نمی‌شود. floor = جمله‌ای که خودمان به آن رفته‌ایم: اگر پخش‌کننده
 * کمی قبل از شروعش بنشیند، پایان جملهٔ قبلی نباید دوباره توقف بدهد.
 */
export function crossedEnd(sentences: Seg[], prev: number, now: number, floor = 0): number {
  if (now <= prev || now - prev > 1) return -1;
  const nearFloor = !!sentences[floor] && now > sentences[floor].start - 0.5;
  for (let k = nearFloor ? floor : 0; k < sentences.length; k++) {
    const at = sentences[k].end - LEAD;
    if (prev < at && now >= at) return k;
  }
  return -1;
}

/** تمرین ساخته‌شدهٔ قبلی از همین ویدیو و همین بازه (تا تکراری ساخته نشود) */
export function findSameClip(clips: ShadowClip[], source: ShadowSource, title: string, segs: Seg[]): ShadowClip | undefined {
  const near = (a?: number, b?: number) => a != null && b != null && Math.abs(a - b) < 0.5;
  const same = (s?: ShadowSource) => !!s && s.type === source.type
    && (s.type === 'youtube' ? s.id === (source as typeof s).id : s.url === source.url);
  return clips.find(c => same(c.source) && (c.title === title
    || (near(c.segs[0]?.start, segs[0]?.start) && near(c.segs[c.segs.length - 1]?.end, segs[segs.length - 1]?.end))));
}
