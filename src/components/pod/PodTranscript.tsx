import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Minus, Plus, Repeat, Bookmark } from 'lucide-react';
import type { Episode, Range } from '../../utils/podcasts';
import { findTranscript } from '../../utils/podcasts';
import { mergeCues, parseTranscript } from '../../utils/shadowSubtitles';
import { getFa, translateOne, useFa } from '../../utils/podFa';
import { FaBar, FaLine } from './PodFa';
import { wordAt, useWordMap } from '../../utils/podWords';
import { cachedTx, mergeWhisper, restoreOwnText, saveTx, type Tx } from '../../utils/podTx';
import { transcribe, aiRange, DECLINED } from '../../utils/whisper';
import { ClickableWords, OPEN_LOOKUP_EVENT } from '../WordLookup';
import { useKnownWords } from '../../utils/knownWords';
import { normToken } from '../../utils/shadowScore';
import { pause, play, resume, usePod, setCues, setLoop } from '../../utils/podPlayer';

import { addMark, fold, get, put, useMarks } from '../../utils/podStudy';

export { cachedTx };
export type { Tx };

const tap = (word: string, sentence: string, playing: boolean) => {
  pause();
  window.dispatchEvent(new CustomEvent(OPEN_LOOKUP_EVENT, { detail: { word, sentence, onClosed: playing ? () => void resume() : undefined } }));
};

/** متن ساده‌ای که پاراگراف خیلی بلند دارد به تکه‌های چندجمله‌ای شکسته می‌شود */
const shortParts = (line: string): string[] => {
  if (line.length <= 400) return [line];
  const out: string[] = [];
  for (const s of line.split(/(?<=[.!?…])\s+/)) {
    const last = out.length - 1;
    if (last >= 0 && out[last].length + s.length < 300) out[last] += ` ${s}`; else out.push(s);
  }
  return out;
};

/** واژه‌ای که کاربر با نگه‌داشتن (یا کشیدن موس) در متن آلمانی انتخاب کرده */
const usePickedWord = (box: React.RefObject<HTMLDivElement | null>) => {
  const [picked, setPicked] = useState<{ line: string; word: string } | null>(null);
  useEffect(() => {
    let timer = 0;
    const read = () => {
      const sel = window.getSelection();
      const text = sel && !sel.isCollapsed ? sel.toString().replace(/\s+/g, ' ').replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '') : '';
      const at = (n: Node | null | undefined) => (n instanceof Element ? n : n?.parentElement)?.closest<HTMLElement>('[data-de]');
      const line = at(sel?.anchorNode);
      const ok = text.length >= 2 && text.split(' ').length <= 6 && !!line && line === at(sel?.focusNode) && !!box.current?.contains(line);
      setPicked(p => (!ok ? null : p?.word === text && p.line === line!.dataset.de ? p : { line: line!.dataset.de!, word: text }));
    };
    const later = () => { clearTimeout(timer); timer = window.setTimeout(read, 300); };
    document.addEventListener('selectionchange', later);
    return () => { clearTimeout(timer); document.removeEventListener('selectionchange', later); };
  }, []);
  return picked;
};

export const PodTranscript: React.FC<{ ep: Episode }> = ({ ep }) => {
  const pod = usePod();
  const [tx, setTx] = useState<Tx | null>(() => cachedTx(ep.id));
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [follow, setFollow] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  const job = useRef<AbortController | null>(null);
  const faJob = useFa();
  const known = useKnownWords();
  /** زیر واژه‌هایی که در «واژگان» نیستند نقطه‌چین (همان قالب تمرین Shadowing) */
  const newWord = (raw: string) => {
    const n = normToken(raw);
    return n.length >= 2 && /\p{L}/u.test(n) && !known.has(n) ? 'underline decoration-dotted decoration-primary underline-offset-8' : '';
  };
  const picked = usePickedWord(box);
  const pickedIn = (de: string) => (picked?.line === de ? picked.word : '');
  const [showFa, setShowFa] = useState(false);
  // تکه‌های ناقص زیرنویس به جملهٔ کامل وصل می‌شوند (متن ذخیره‌شده دست نمی‌خورد)
  const segs = useMemo(() => mergeCues(tx?.segs || []), [tx?.segs]);
  const lines = useMemo(() => (tx?.lines || []).flatMap(shortParts), [tx?.lines]);
  const texts = segs.length ? segs.map(s => s.de) : lines;
  const [query, setQuery] = useState('');
  const marks = useMarks();
  const isMarked = (text: string) => marks.some(m => m.ep.id === ep.id && m.text === text);
  const q = fold(query.trim());
  const match = (de: string) => !q || fold(de).includes(q) || fold(getFa(de)).includes(q);
  const found = q ? texts.filter(match).length : 0;
  const tool = 'w-7 h-7 rounded-full border border-line flex items-center justify-center';
  const update = (t: Tx) => { setTx(t); if (!t.none) saveTx(ep.id, t); };

  // متن ناشر رایگان است و خودکار خوانده می‌شود؛ Whisper هرگز خودکار اجرا نمی‌شود
  useEffect(() => {
    let on = true;
    if (!cachedTx(ep.id)) (async () => {
      // اول متنی که خودم قبلاً ساخته‌ام (از کش)، بعد متن ناشر
      const mine = await restoreOwnText(ep);
      if (mine) { if (on) setTx(mine); return; }
      if (!on) return;
      setBusy('در حال خواندن متن ناشر…');
      try {
        const found = await findTranscript(ep);
        if (!on) return;
        const p = found ? parseTranscript(found.text) : null;
        update({ segs: p?.kind === 'timed' ? p.segs : [], lines: p?.kind === 'plain' ? p.lines : [], ai: [], offset: 0, none: !p || p.kind === 'empty' });
      } catch { if (on) setErr('خواندن متن ناشر ناموفق بود'); }
      finally { if (on) setBusy(''); }
    })();
    return () => { on = false; job.current?.abort(); };
  }, [ep.id]);

  const covered = tx?.ai.find(r => pod.time / 60 >= r.from && pod.time / 60 < r.to);
  const nextFrom = covered ? covered.to : Math.floor(pod.time / 60);
  const whisper = async () => {
    const range: Range = { from: nextFrom, to: 0 };
    const { signal } = (job.current = new AbortController());
    setErr(''); setBusy('متن‌سازی با Whisper (بعد از تأیید، چند ده ثانیه)…');
    try {
      const out = await transcribe(ep, range, signal);
      const merged = mergeWhisper(ep, out.srt, aiRange(range));
      if (!merged) throw new Error('متنی ساخته نشد');
      setTx(merged);
    } catch (e: any) { if (!signal.aborted && e?.message !== DECLINED) setErr(e?.message || 'متن‌سازی ناموفق بود'); }
    finally { if (!signal.aborted) setBusy(''); }
  };

  const off = tx?.offset || 0;
  let active = -1;
  segs.forEach((s, i) => { if (s.start + off <= pod.time + 0.2) active = i; });
  const cueList = useMemo(() => segs.map((s, i) => ({ a: s.start + off, b: Math.min(s.end, segs[i + 1]?.start ?? s.end) + off })), [segs, off]);
  useEffect(() => setCues(ep.id, cueList), [ep.id, cueList]);
  useEffect(() => {
    const c = box.current, el = c?.querySelector<HTMLElement>(`[data-i="${active}"]`);
    if (follow && !q && c && el) c.scrollTo({ top: el.offsetTop - c.clientHeight / 3, behavior: 'smooth' });
  }, [active, follow]);

  const [karaoke, setKaraoke] = useState(() => get('wb_pod_karaoke_v1', true));
  const cur = karaoke && active >= 0 ? segs[active] : undefined;
  const curFa = cur ? getFa(cur.de) : '';
  useEffect(() => { if (cur && !curFa && pod.playing) void translateOne(cur.de).catch(() => { /* بدون ترجمه */ }); }, [cur?.de, pod.playing]);
  const word = cur ? wordAt(cur.de, (pod.time - off - cur.start) / Math.max(0.5, Math.min(cur.end, segs[active + 1]?.start ?? cur.end) - cur.start)) : -1;
  const faPart = useWordMap(cur?.de || '', curFa, word);

  const isWhisperEp = !!tx && (!!tx.ai.length || (!tx.segs.length && !tx.lines.length));
  const small = 'px-3 py-1.5 rounded-full border border-line bg-card text-xs font-bold';
  return (
    <div className="flex flex-col h-full min-h-0 gap-2">
      {!!tx?.segs.length && (
        <div className="flex items-center gap-2 text-2xs font-bold text-muted">
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={follow} onChange={e => setFollow(e.target.checked)} />دنبال کردن متن</label>
          <span className="flex-1" />
          <span>هماهنگی {off > 0 ? '+' : ''}{off}s</span>
          <button data-no-ico type="button" aria-label="متن زودتر" onClick={() => update({ ...tx, offset: off - 0.5 })} className={small}><Minus size={12} /></button>
          <button data-no-ico type="button" aria-label="متن دیرتر" onClick={() => update({ ...tx, offset: off + 0.5 })} className={small}><Plus size={12} /></button>
        </div>
      )}
      {!!cueList.length && <label className="flex items-center gap-1.5 text-2xs font-bold text-muted"><input type="checkbox" checked={karaoke} onChange={e => { setKaraoke(e.target.checked); put('wb_pod_karaoke_v1', e.target.checked); }} />هایلایت هم‌زمان واژه و ترجمه</label>}
      {!!texts.length && <input dir="auto" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="جستجو در متن (آلمانی یا فارسی)…" className="w-full shrink-0 bg-card border border-line rounded-xl px-3 py-2 text-xs outline-none" />}
      {!!q && <p className="text-2xs text-muted">{found} مورد. جستجوی فارسی فقط جمله‌های ترجمه‌شده را پیدا می‌کند.</p>}
      {!!texts.length && <FaBar epId={ep.id} texts={texts} job={faJob} showAll={showFa} onShowAll={setShowFa} />}
      <div ref={box} className="relative flex-1 min-h-0 overflow-y-auto space-y-1 overscroll-contain">
        {segs.map((s, i) => match(s.de) && (
          <div key={`${s.start}-${i}`} data-i={i} dir="ltr" className={`flex gap-2 rounded-xl p-2 text-left ${i === active ? 'bg-primary-soft text-ink text-lg font-bold' : 'text-muted text-base'}`}>
            <div className="shrink-0 flex flex-col gap-1">
              <button data-no-ico type="button" aria-label="پخش از این جمله" onClick={() => play(ep, s.start + off)} className={`${tool} text-primary`}><Play size={12} /></button>
              {(() => {
                const { a, b } = cueList[i], on = pod.loop?.a === a && pod.loop?.b === b;
                return <button data-no-ico type="button" aria-label="تکرار این جمله" aria-pressed={on} onClick={() => { if (on) return setLoop(null); play(ep, a); setLoop({ a, b }); }} className={`${tool} ${on ? 'bg-primary-solid text-white' : ''}`}><Repeat size={12} /></button>;
              })()}
              <button data-no-ico type="button" aria-label="ذخیرهٔ این جمله" onClick={() => addMark(ep, s.start + off, s.de)} className={`${tool} ${isMarked(s.de) ? 'text-primary' : ''}`}><Bookmark size={12} fill={isMarked(s.de) ? 'currentColor' : 'none'} /></button>
            </div>
            <div className="min-w-0 flex-1">
              <p data-de={s.de} className="leading-8"><ClickableWords wordClass={newWord} text={s.de} active={cur && i === active ? word : -1} onWord={w => tap(w, s.de, pod.playing)} /></p>
              <FaLine de={s.de} showAll={showFa || !!q || (!!cur && i === active)} word={pickedIn(s.de)} live={cur && i === active ? faPart : ''} />
            </div>
          </div>
        ))}
        {lines.map((l, i) => match(l) && (
          <div key={`${i}-${l.length}`} className="p-2">
            <button data-no-ico type="button" aria-label="ذخیرهٔ این بند" onClick={() => addMark(ep, pod.time, l)} className={`${tool} ${isMarked(l) ? 'text-primary' : ''}`}><Bookmark size={12} /></button>
            <p data-de={l} dir="ltr" className="text-left text-base leading-8"><ClickableWords wordClass={newWord} text={l} onWord={w => tap(w, l, pod.playing)} /></p>
            <FaLine de={l} showAll={showFa || !!q} word={pickedIn(l)} />
          </div>
        ))}
        {tx?.none && !busy && <p className="text-sm text-muted text-center leading-7 py-6">ناشر برای این قسمت متنی نگذاشته است.</p>}
      </div>
      {err && <p className="text-xs font-bold text-danger">{err}</p>}
      {busy
        ? <p className="text-xs font-bold text-primary text-center">{busy}</p>
        : isWhisperEp && <button data-no-ico type="button" onClick={whisper} className={`${small} text-primary w-full !py-2`}>ساخت متن با Whisper از دقیقهٔ {nextFrom} تا {nextFrom + 5}</button>}
    </div>
  );
};
