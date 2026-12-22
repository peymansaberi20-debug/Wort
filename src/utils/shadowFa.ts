/** ترجمهٔ فارسی همهٔ جمله‌ها یک‌جا: اول زیرنویس فارسی خود ویدیو، وگرنه یک درخواست گروهی به هوش مصنوعی */
import { generateText, unwrapChatText } from './aiProvider';
import { fetchSubs, getSubKey } from './shadowFetchSubs';
import { parseTranscript, type Seg } from './shadowSubtitles';

export async function fillFa(segs: Seg[], ytId?: string): Promise<Map<string, string>> {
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
  const rest = segs.filter(s => s.de.trim() && !s.fa && !out.has(s.de));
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
