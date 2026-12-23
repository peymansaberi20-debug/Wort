/** ابزار زیرنویس فارسی (بالای کادر فارسی): دریافت مستقیم، وارد کردن فایل، سایت‌های دانلود */
import React, { useEffect, useRef, useState } from 'react';
import { btnPrimary } from './ui';
import { downsubUrl, fetchSubs, getSubKey, toSrt } from '../utils/shadowFetchSubs';
import { getTrEngine, googleStream, GOOGLE_FAIL } from '../utils/faTranslate';
import { aiFa, resumeFa } from '../utils/shadowFa';
import { parseTranscript, type Seg } from '../utils/shadowSubtitles';
import { chunkSegs, chunkText } from '../utils/shadowChunk';

type Props = { ytId: string; de: string; segs?: Seg[]; onText: (t: string) => void;
  /** متن فعلی کادر فارسی */
  fa: string;
  /** ترجمهٔ خودکار با گوگل وقتی متن آلمانی وارد می‌شود */
  auto?: boolean; merge?: boolean };

/** فایل‌های فارسی قدیمی گاهی Windows-1256 هستند، نه UTF-8 */
async function readSubFile(f: File): Promise<string> {
  const buf = await f.arrayBuffer();
  const b = new Uint8Array(buf);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
  catch { return new TextDecoder('windows-1256').decode(buf); }
}

export const PersianSubtitleTools: React.FC<Props> = ({ ytId, de, segs = [], onText, fa, auto, merge = true }) => {
  const [busy, setBusy] = useState('');
  const [dl, setDl] = useState(false);
  const box = useRef(fa);
  box.current = fa;
  const run = useRef(0);
  /** آخرین متنی که خود ترجمه‌گر نوشته، و برای کدام متن آلمانی */
  const own = useRef({ text: '', key: '' });
  const [msg, setMsg] = useState('');
  const [offerAi, setOfferAi] = useState(false);
  const current = useRef(ytId);
  current.current = ytId;
  const video = `https://www.youtube.com/watch?v=${ytId}`;

  /** جمله‌های آلمانی برای ترجمه: اول متن کادر آلمانی، وگرنه جمله‌های کلیپ */
  const source = (): { list: Seg[]; timed: boolean } => {
    const p = parseTranscript(de);
    if (p.kind === 'timed') return { list: chunkSegs(p.segs), timed: true };
    if (p.kind === 'plain') return { list: (merge ? p.lines.flatMap(chunkText) : p.lines).map(t => ({ start: 0, end: 0, de: t })), timed: false };
    return { list: segs.filter(s => s.de.trim()), timed: true };
  };

  const getDirect = async () => {
    const id = ytId;
    setMsg(''); setOfferAi(false);
    if (!getSubKey()) { setMsg('برای دریافت مستقیم، اول کلید رایگان Supadata را در بخش زیرنویس ذخیره کن؛ یا از ترجمهٔ هوش مصنوعی / سایت‌های زیر استفاده کن.'); setOfferAi(true); return; }
    setDl(true);
    try {
      const r = await fetchSubs(id, 'fa');
      if (current.current !== id) return;
      if (r.lang.startsWith('fa')) { onText(r.srt); setMsg('زیرنویس فارسی خود ویدیو وارد شد.'); }
      else { setOfferAi(true); setMsg('این ویدیو زیرنویس فارسی آماده ندارد. می‌توانی با هوش مصنوعی ترجمه کنی یا از سایت‌های زیر «ترجمهٔ خودکار» را بگیری.'); }
    } catch (e: any) {
      if (current.current === id) { setOfferAi(true); setMsg(e?.message || 'دریافت ناموفق بود.'); }
    } finally { setDl(false); }
  };

  const stop = () => { run.current++; setBusy(''); };

  const translate = async (engine: 'google' | 'ai') => {
    const { list, timed } = source();
    if (!list.length) { setMsg('اول زیرنویس آلمانی را وارد کن.'); return; }
    const key = JSON.stringify(list.map(s => [s.start, s.de]));
    // اگر متن آلمانی عوض شده و کادر دست‌نخوردهٔ خودمان است، از نو ساخته می‌شود
    let current = box.current;
    let base = current === own.current.text && own.current.key !== key ? '' : current;
    let plan = resumeFa(list, timed, base);
    if (plan && !plan.todo.length && engine === 'ai') plan = resumeFa(list, timed, ''); // بازترجمه با هوش مصنوعی
    if (!plan) { setMsg('کادر فارسی زمان‌دار است ولی متن آلمانی نه؛ برای ترجمهٔ دوباره کادر را خالی کن.'); return; }
    if (!plan.todo.length) { setMsg('همهٔ جمله‌ها ترجمه دارند؛ برای ترجمهٔ دوباره کادر فارسی را خالی کن.'); return; }
    const job = ++run.current;
    const total = plan.todo.length;
    const got = new Map<string, string>();
    const { render } = plan;
    // اگر کادر در این بین دستی یا با فایل عوض شد، متوقف می‌شود و روی آن نمی‌نویسد
    const put = (m: Map<string, string>) => {
      if (job !== run.current || box.current !== current) return false;
      m.forEach((v, k) => got.set(k, v));
      current = render(got);
      box.current = current;
      own.current = { text: current, key };
      onText(current);
      setBusy(`در حال ترجمه… ${got.size} از ${total}`);
      return true;
    };
    setBusy('در حال ترجمه…'); setMsg(''); setOfferAi(false);
    try {
      if (engine === 'google') await googleStream(plan.todo, put);
      else {
        const todo = list.filter(s => plan!.todo.includes(s.de));
        for (let i = 0; i < todo.length && job === run.current; i += 20) {
          if (!put(await aiFa(todo.slice(i, i + 20)))) break;
        }
      }
      if (job !== run.current) return;
      const miss = plan.todo.filter(d => !got.has(d)).length;
      if (miss) setOfferAi(true);
      setMsg(!miss ? 'ترجمهٔ فارسی کامل شد؛ بازبینی کن.'
        : `${miss} جمله ماند؛ ترجمه‌های انجام‌شده حفظ شدند. برای ادامه دوباره دکمه را بزن. ${engine === 'google' && !got.size ? GOOGLE_FAIL : ''}`);
    } catch (e: any) { if (job === run.current) setMsg(e?.message || 'ترجمه متوقف شد؛ برای ادامه دوباره بزن.'); }
    finally { if (job === run.current) setBusy(''); }
  };

  useEffect(() => {
    if (!auto || !de.trim()) return;
    const t = setTimeout(() => {
      if (!box.current.trim() || box.current === own.current.text) void translate('google');
    }, 1500);
    return () => { clearTimeout(t); stop(); };
  }, [de, merge, auto]);
  useEffect(() => () => { run.current++; }, []);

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
      {ytId && <button type="button" className={`${btnPrimary} w-full`} disabled={dl} onClick={getDirect}>{dl ? 'در حال دانلود…' : '⬇️ دانلود زیرنویس فارسی خود ویدیو (کلید Supadata)'}</button>}
      {getTrEngine() !== 'ai' && <button type="button" className={`${btnPrimary} w-full`} disabled={!!busy} onClick={() => void translate('google')}>{busy || '⚡ ترجمهٔ متن آلمانی با گوگل (رایگان، بدون کلید)'}</button>}
      {getTrEngine() !== 'google' && ((offerAi || !ytId) || getTrEngine() === 'ai') && (
        <button type="button" className="w-full rounded-xl py-2 text-xs font-bold border border-primary text-primary" disabled={!!busy} onClick={() => void translate('ai')}>{busy || 'ترجمهٔ فارسی با هوش مصنوعی'}</button>
      )}
      {busy && <button type="button" className="w-full text-xs font-bold text-danger underline" onClick={stop}>توقف ترجمه</button>}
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
