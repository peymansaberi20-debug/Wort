/** ابزار زیرنویس فارسی (بالای کادر فارسی): دریافت مستقیم، وارد کردن فایل، سایت‌های دانلود */
import React, { useRef, useState } from 'react';
import { btnPrimary } from './ui';
import { downsubUrl, fetchSubs, getSubKey, toSrt } from '../utils/shadowFetchSubs';
import { getTrEngine } from '../utils/faTranslate';
import { aiFa, autoFa } from '../utils/shadowFa';
import { parseTranscript, type Seg } from '../utils/shadowSubtitles';
import { chunkSegs, chunkText } from '../utils/shadowChunk';

type Props = { ytId: string; de: string; segs?: Seg[]; onText: (t: string) => void };

/** فایل‌های فارسی قدیمی گاهی Windows-1256 هستند، نه UTF-8 */
async function readSubFile(f: File): Promise<string> {
  const buf = await f.arrayBuffer();
  const b = new Uint8Array(buf);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
  catch { return new TextDecoder('windows-1256').decode(buf); }
}

export const PersianSubtitleTools: React.FC<Props> = ({ ytId, de, segs = [], onText }) => {
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [offerAi, setOfferAi] = useState(false);
  const current = useRef(ytId);
  current.current = ytId;
  const video = `https://www.youtube.com/watch?v=${ytId}`;

  /** جمله‌های آلمانی برای ترجمه: اول متن کادر آلمانی، وگرنه جمله‌های کلیپ */
  const source = (): { list: Seg[]; timed: boolean } => {
    const p = parseTranscript(de);
    if (p.kind === 'timed') return { list: chunkSegs(p.segs), timed: true };
    if (p.kind === 'plain') return { list: p.lines.flatMap(chunkText).map(t => ({ start: 0, end: 0, de: t })), timed: false };
    return { list: segs.filter(s => s.de.trim()), timed: true };
  };

  const getDirect = async () => {
    const id = ytId;
    setMsg(''); setOfferAi(false);
    if (!getSubKey()) { setMsg('برای دریافت مستقیم، اول کلید رایگان Supadata را در بخش زیرنویس ذخیره کن؛ یا از ترجمهٔ هوش مصنوعی / سایت‌های زیر استفاده کن.'); setOfferAi(true); return; }
    setBusy('در حال گرفتن زیرنویس فارسی…');
    try {
      const r = await fetchSubs(id, 'fa');
      if (current.current !== id) return;
      if (r.lang.startsWith('fa')) { onText(r.srt); setMsg('زیرنویس فارسی خود ویدیو وارد شد.'); }
      else { setOfferAi(true); setMsg('این ویدیو زیرنویس فارسی آماده ندارد. می‌توانی با هوش مصنوعی ترجمه کنی یا از سایت‌های زیر «ترجمهٔ خودکار» را بگیری.'); }
    } catch (e: any) {
      if (current.current === id) { setOfferAi(true); setMsg(e?.message || 'دریافت ناموفق بود.'); }
    } finally { setBusy(''); }
  };

  const translate = async (engine: typeof aiFa) => {
    const { list, timed } = source();
    if (!list.length) { setMsg('اول زیرنویس آلمانی را وارد کن.'); return; }
    setBusy('در حال ترجمه… کمی طول می‌کشد'); setMsg('');
    try {
      const map = await engine(list);
      if (!map.size) throw new Error('ترجمه‌ای برنگشت.');
      onText(timed
        ? toSrt(list.map(s => ({ text: map.get(s.de) || '', offset: s.start * 1000, duration: (s.end - s.start) * 1000 })))
        : list.map(s => map.get(s.de) || '—').join('\n'));
      setOfferAi(false);
      const miss = list.filter(s => !map.has(s.de)).length;
      setMsg(miss ? `ترجمه وارد شد؛ ${miss} جمله ترجمه نشد.` : 'ترجمهٔ فارسی وارد شد؛ بازبینی کن.');
    } catch (e: any) { setMsg(e?.message || 'ترجمه انجام نشد؛ تنظیمات هوش مصنوعی را بررسی کن.'); }
    finally { setBusy(''); }
  };

  const load = async (f?: File) => {
    if (!f) return;
    try {
      const t = await readSubFile(f);
      if (parseTranscript(t).kind === 'empty') { setMsg('فایل خالی است.'); return; }
      onText(t); setOfferAi(false);
      setMsg(/[\u0600-\u06FF]/.test(t) ? `فایل «${f.name}» وارد شد.` : `فایل «${f.name}» وارد شد، ولی متن فارسی در آن دیده نمی‌شود.`);
    } catch { setMsg('فایل خوانده نشد؛ اگر ZIP است اول آن را باز کن.'); }
  };

  // لینک ویدیو در آدرس هر سایت فرستاده می‌شود و برای اطمینان کپی هم می‌شود
  const copy = () => {
    navigator.clipboard?.writeText(video)
      .then(() => setMsg('لینک ویدیو کپی هم شد؛ اگر کادر سایت خالی بود بچسبان.'))
      .catch(() => setMsg(`اگر کادر سایت خالی بود این لینک را بچسبان: ${video}`));
  };
  const enc = encodeURIComponent(video);
  const sites = [
    { name: 'DownSub', href: downsubUrl(ytId) },
    { name: 'subtitle.to', href: `https://subtitle.to/?url=${enc}` },
    { name: 'SaveSubs', href: `https://savesubs.com/process?url=${enc}` },
    { name: 'DownloadYoutubeSubtitles', href: `https://www.downloadyoutubesubtitles.com/?u=${enc}` },
  ];

  return (
    <div
      className="space-y-2 rounded-xl border border-line p-3"
      onDragOver={e => e.preventDefault()}
      onDrop={e => { e.preventDefault(); load(e.dataTransfer.files?.[0]); }}
    >
      <div className="text-xs font-bold">زیرنویس فارسی</div>
      {ytId && <button type="button" className={`${btnPrimary} w-full`} disabled={!!busy} onClick={getDirect}>{busy || 'دریافت مستقیم زیرنویس فارسی'}</button>}
      {getTrEngine() !== 'ai' && <button type="button" className={`${btnPrimary} w-full`} disabled={!!busy} onClick={() => void translate(autoFa)}>{busy || '⚡ ترجمهٔ سریع فارسی (رایگان، بدون کلید)'}</button>}
      {getTrEngine() !== 'google' && ((offerAi || !ytId) || getTrEngine() === 'ai') && (
        <button type="button" className="w-full rounded-xl py-2 text-xs font-bold border border-primary text-primary" disabled={!!busy} onClick={() => void translate(aiFa)}>{busy || 'ترجمهٔ فارسی با هوش مصنوعی'}</button>
      )}
      <label className="block rounded-xl border-2 border-dashed border-primary/50 py-2 text-center text-xs font-bold text-primary cursor-pointer">
        وارد کردن فایل دانلودشده (.srt .vtt .txt)
        {/* بدون accept: در iOS فایل srt خاکستری نشود */}
        <input type="file" className="hidden" onChange={e => { load(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      {ytId && <>
        <div className="flex flex-wrap gap-3 text-2xs font-bold text-primary" dir="ltr">
          {sites.map(s => <a key={s.name} className="underline" href={s.href} target="_blank" rel="noreferrer" onClick={copy}>{s.name}</a>)}
        </div>
        <div className="text-2xs text-muted leading-5">در سایت، Persian را انتخاب کن (اگر در فهرست اصلی نبود، بخش Auto-translate) و فرمت SRT را بگیر.</div>
      </>}
      {msg && <div role="status" className="text-2xs text-muted leading-5 break-words">{msg}</div>}
    </div>
  );
};
