/** ترجمهٔ فارسی همهٔ جمله‌ها یک‌جا: اول زیرنویس فارسی خود ویدیو، وگرنه (با تأیید کاربر) هوش مصنوعی */
import { generateText, unwrapChatText } from './aiProvider';
import { fetchSubs, getSubKey } from './shadowFetchSubs';
import { parseTranscript, type Seg } from './shadowSubtitles';

/** فقط زیرنویس فارسی خود ویدیو (Supadata) */
export async function subsFa(segs: Seg[], ytId?: string): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (ytId && getSubKey()) {
    try {
      const r = await fetchSubs(ytId, 'fa');
      const p = r.lang.startsWith('fa') ? parseTranscript(r.srt) : null;
      if (p?.kind === 'timed') for (const s of segs) {
        const fa = p.segs.filter(x => { const mid = (x.start + x.end) / 2; return mid >= s.start && mid < s.end; }).map(x => x.de).join(' ');
        if (fa) out.set(s.de, fa);
      }
    } catch { /* زیرنویس فارسی ندارد */ }
  }
  return out;
}

/** ترجمهٔ گروهی با هوش مصنوعی؛ فقط بعد از تأیید کاربر صدا زده می‌شود */
export async function aiFa(rest: Seg[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let i = 0; i < rest.length; i += 40) {
    const part = rest.slice(i, i + 40);
    const prompt = `Translate each numbered German line into natural Persian. Reply only with the same numbered lines as "number| translation".\n${part.map((s, n) => `${n + 1}| ${s.de}`).join('\n')}`;
    const raw = await generateText(prompt, { json: false, timeoutMs: 45000, retries: 1, lean: true });
    for (const line of unwrapChatText(raw).split('\n')) {
      const m = line.match(/^\s*(\d+)\s*\|\s*(.+)$/);
      if (m && part[+m[1] - 1]) out.set(part[+m[1] - 1].de, m[2].trim());
    }
  }
  return out;
}

/** ترجمهٔ سریع و رایگان گوگل (بدون کلید)؛ جمله‌ها دسته‌دسته فرستاده می‌شوند */
export async function gtxFa(list: Seg[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const ask = async (q: string): Promise<string> => {
    const res = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=de&tl=fa&dt=t&q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error('ترجمهٔ گوگل در دسترس نیست؛ کمی بعد دوباره امتحان کن.');
    const data = await res.json();
    return (data?.[0] || []).map((x: any) => x?.[0] || '').join('');
  };
  const lines = [...new Set(list.map(s => s.de).filter(d => d.trim()))];
  for (let i = 0; i < lines.length;) {
    const part = [lines[i++]];
    let size = part[0].length;
    while (i < lines.length && size + lines[i].length < 1200) { size += lines[i].length; part.push(lines[i++]); }
    let fa = (await ask(part.join('\n'))).split('\n');
    // اگر تعداد خط‌ها نخواند، تک‌تک ترجمه می‌شود تا جابه‌جا نشوند
    if (fa.length !== part.length) { fa = []; for (const l of part) fa.push(await ask(l)); }
    part.forEach((de, k) => { if (fa[k]?.trim()) out.set(de, fa[k].trim()); });
  }
  return out;
}

/** ترجمهٔ دستی کاربر: زمان‌دار بر اساس زمان، ساده بر اساس شمارهٔ خط */
export function withFa(segs: Seg[], text: string): Seg[] {
  if (!text.trim()) return segs;
  const p = parseTranscript(text);
  return segs.map((s, i) => {
    const fa = p.kind === 'timed' ? p.segs.filter(x => { const m = (x.start + x.end) / 2; return m >= s.start && m < s.end; }).map(x => x.de).join(' ') : p.kind === 'plain' ? p.lines[i] : '';
    return fa ? { ...s, fa } : s;
  });
}
