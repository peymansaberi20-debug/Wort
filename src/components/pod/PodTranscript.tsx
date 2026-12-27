import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Minus, Plus, Repeat, Bookmark, AudioLines, Check } from 'lucide-react';
import type { Episode, Range } from '../../utils/podcasts';
import { findTranscript } from '../../utils/podcasts';
import { mergeCues, parseTranscript } from '../../utils/shadowSubtitles';
import { AHEAD, getFa, translateAhead, useFa } from '../../utils/podFa';
import { FaBar, FaLine } from './PodFa';
import { READ_HL } from '../../utils/readWord';
import { wordAt, useWordMap } from '../../utils/podWords';
import { cachedTx, isSynced, restoreOwnText, saveTx, wasSynced, type Tx } from '../../utils/podTx';
import { transcribeSpan } from '../../utils/whisper';
import { sentences, type Span } from '../../utils/podWhisper';
import { askConfirm } from '../../utils/feedback';
import { WhisperRange } from './WhisperRange';
import { PeekWords, type Player } from '../PeekWords';
import { VideoSmart } from '../VideoSmart';
import { WordResults } from '../WordSearch';
import { cueContext } from '../../utils/separable';
import { toLines, type Line } from '../../utils/videoSubs';
import { isBusy, pause, play, playSpans, resume, usePod, setCues, setLoop } from '../../utils/podPlayer';

import { addMark, fold, get, put, useMarks } from '../../utils/podStudy';

export { cachedTx };
export type { Tx };

const player: Player = {
  pause: () => { const was = isBusy(); pause(); return was; },
  resume: () => void resume(),
};
const HOVER = 'hover:bg-amber-200/80 dark:hover:bg-amber-700/50';
const NEW = 'underline decoration-dotted decoration-primary underline-offset-8';

/** واژه‌های یک سطر؛ memo تا با هر تیک پخش، صدها سطر دوباره ساخته نشوند */
const DeLine = React.memo(({ de, context, live, hits }: { de: string; context: string; live: number; hits: string }) => {
  const set = new Set(hits ? hits.split(',').map(Number) : []);
  return <PeekWords text={de} context={context} float player={player} newClass={NEW}
    wordClass={(_t, _i, k) => `${HOVER} ${k === live * 2 ? READ_HL : set.has(k) ? 'bg-primary-soft !text-primary font-bold' : ''}`} />;
});
const Smart = React.memo(VideoSmart);
const spanOf = (lines: Line[], [a, b]: [number, number]) => {
  const t = lines.slice(a, b + 1).filter(l => l.end > l.start);
  return t.length ? [{ a: t[0].start, b: t[t.length - 1].end }] : [];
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

export const PodTranscript: React.FC<{ ep: Episode; view?: 'text' | 'words' }> = ({ ep, view = 'text' }) => {
  const pod = usePod();
  const [tx, setTx] = useState<Tx | null>(() => cachedTx(ep.id));
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [follow, setFollow] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  const job = useRef<AbortController | null>(null);
  const faJob = useFa();
  const picked = usePickedWord(box);
  const pickedIn = (de: string) => (picked?.line === de ? picked.word : '');
  const [showFa, setShowFa] = useState(false);
  // تکه‌های ناقص زیرنویس به جملهٔ کامل وصل می‌شوند (متن ذخیره‌شده دست نمی‌خورد)
  // متن همگام‌شدهٔ ناشر جمله‌به‌جمله زمان دارد و نباید دوباره به هم وصل شود
  const segs = useMemo(() => (tx?.at ? tx.segs : mergeCues(tx?.segs || [])), [tx?.segs, tx?.at]);
  /** ترتیب نمایش: سطر زمان‌دار (seg = شماره در segs) یا بی‌زمان */
  const rows = useMemo((): { de: string; seg: number }[] => {
    if (tx?.at) {
      const at = new Map(tx.at.map((line, i) => [line, i]));
      return sentences(tx.lines).map((de, i) => ({ de, seg: at.get(i) ?? -1 }));
    }
    return segs.length ? segs.map((s, i) => ({ de: s.de, seg: i })) : (tx?.lines || []).flatMap(shortParts).map(de => ({ de, seg: -1 }));
  }, [segs, tx?.lines, tx?.at]);
  const texts = rows.map(r => r.de);
  const [query, setQuery] = useState('');
  const marks = useMarks();
  const isMarked = (text: string) => marks.some(m => m.ep.id === ep.id && m.text === text);
  const q = query.trim();
  const tool = 'w-7 h-7 rounded-full border border-line flex items-center justify-center';
  const update = (t: Tx) => { setTx(t); if (!t.none) saveTx(ep.id, t); };

  // متن ناشر رایگان است و خودکار خوانده می‌شود؛ Whisper هرگز خودکار اجرا نمی‌شود
  useEffect(() => {
    let on = true;
    if (!cachedTx(ep.id)) (async () => {
      // اول متنی که خودم قبلاً ساخته‌ام (از کش)، بعد متن ناشر؛ متنِ همگام‌شده برعکس
      const synced = wasSynced(ep);
      const mine = synced ? null : await restoreOwnText(ep);
      if (mine) { if (on) setTx(mine); return; }
      if (!on) return;
      setBusy('در حال خواندن متن ناشر…');
      try {
        const found = await findTranscript(ep);
        if (!on) return;
        const p = found ? parseTranscript(found.text) : null;
        update({ segs: p?.kind === 'timed' ? p.segs : [], lines: p?.kind === 'plain' ? p.lines : [], ai: [], offset: 0, none: !p || p.kind === 'empty' });
        if (synced) { const again = await restoreOwnText(ep); if (again && on) setTx(again); }
      } catch { if (on) setErr('خواندن متن ناشر ناموفق بود'); }
      finally { if (on) setBusy(''); }
    })();
    return () => { on = false; job.current?.abort(); };
  }, [ep.id]);

  const [ranging, setRanging] = useState(false);
  const needsSync = !!tx?.lines.length;
  const synced = !!tx && isSynced(tx, pod.dur);
  const startWhisper = async () => {
    setErr('');
    if (needsSync && !await askConfirm('همگام‌سازی متن با صدا', 'این قسمت متن دارد ولی با صدا هماهنگ نیست. می‌خواهی همین متن با صدا همگام شود؟ خود متن تغییر نمی‌کند.', 'بله، همگام کن', 'primary')) return;
    setRanging(true);
  };
  const whisper = async (span: Span) => {
    setRanging(false);
    const { signal } = (job.current = new AbortController());
    setErr('');
    try {
      await transcribeSpan(ep, span, pod.dur, signal,
        (i, n) => setBusy(`${needsSync ? 'همگام‌سازی' : 'متن‌سازی'} با Whisper${n > 1 ? ` (بخش ${i} از ${n})` : ' (چند ده ثانیه)'}…`), setTx);
    } catch (e: any) { if (!signal.aborted) setErr(e?.message || 'متن‌سازی ناموفق بود'); }
    finally { if (!signal.aborted) setBusy(''); }
  };

  const off = tx?.offset || 0;
  let active = -1;
  segs.forEach((s, i) => { if (s.start + off <= pod.time + 0.2) active = i; });
  const cueList = useMemo(() => segs.map((s, i) => ({ a: s.start + off, b: Math.min(s.end, segs[i + 1]?.start ?? s.end) + off })), [segs, off]);
  useEffect(() => setCues(ep.id, cueList), [ep.id, cueList]);

  /** جمله‌بندی دقیقاً مثل ویدیو (toLines) تا جستجو، فهرست واژه‌ها و پخش جمله‌به‌جمله یکسان باشند */
  const lines = useMemo((): Line[] => {
    const out: Line[] = [];
    let run: { de: string; start: number; end: number }[] = [];
    const flush = () => { out.push(...toLines(run)); run = []; };
    rows.forEach(r => {
      const s = segs[r.seg];
      if (s) return void run.push({ de: s.de, start: cueList[r.seg].a, end: cueList[r.seg].b });
      flush();
      r.de.split(/(?<=[.!?…])\s+/).forEach(de => out.push({ de, start: 0, end: 0, eos: true }));
    });
    flush();
    return out;
  }, [rows, cueList]);
  const sents = useMemo(() => {
    const out: string[] = [];
    let part: string[] = [];
    lines.forEach((l, i) => { part.push(l.de); if (l.eos || i === lines.length - 1) { out.push(part.join(' ')); part = []; } });
    return out;
  }, [lines]);

  // جستجوی فارسی سطرهای متن را فیلتر می‌کند؛ آلمانی همان نتایج جمله‌ای ویدیو را دارد
  const persian = /[\u0600-\u06FF]/.test(q);
  const hits: [number, number][] = persian ? rows.flatMap((r, n): [number, number][] => (fold(getFa(segs[r.seg]?.de ?? r.de)).includes(fold(q)) ? [[n, n]] : [])) : [];
  const visible = new Set(hits.map(h => h[0]));
  const [size, setSize] = useState(() => get('wb_pod_size_v1', 1));
  const resize = (d: number) => { const v = Math.min(1.6, Math.max(0.8, +(size + d).toFixed(1))); setSize(v); put('wb_pod_size_v1', v); };
  /** جملهٔ قبل / همین / بعد */
  const goto = (i: number) => { const s = segs[Math.max(0, Math.min(segs.length - 1, i))]; if (s) play(ep, s.start + off); };
  const keys = useRef((_e: KeyboardEvent) => {});
  keys.current = e => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('input,select,textarea,button,[role="button"]')) return;
    const run = e.code === 'Space' ? () => (pod.playing ? pause() : void resume())
      : e.key === 'ArrowLeft' ? () => goto(active - 1) : e.key === 'ArrowRight' ? () => goto(active + 1) : e.code === 'KeyR' ? () => goto(active) : null;
    if (run && segs.length) { e.preventDefault(); run(); }
  };
  useEffect(() => {
    const on = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
  const [noTime, setNoTime] = useState(false);
  const linesRef = useRef(lines);
  linesRef.current = lines;
  const playWord = useCallback((key: string, list: [number, number][]) => {
    const spans = list.flatMap(h => spanOf(linesRef.current, h));
    setNoTime(!spans.length);
    if (spans.length) playSpans(ep.id, key, spans);
  }, [ep.id]);
  const [smart, setSmart] = useState(view === 'words');
  useEffect(() => { if (view === 'words') setSmart(true); }, [view]);
  useEffect(() => {
    const c = box.current, el = c?.querySelector<HTMLElement>(`[data-i="${active}"]`);
    if (follow && !q && c && el) c.scrollTo({ top: el.offsetTop - c.clientHeight / 3, behavior: 'smooth' });
  }, [active, follow, view]);

  const [karaoke, setKaraoke] = useState(() => get('wb_pod_karaoke_v1', true));
  const cur = karaoke && active >= 0 ? segs[active] : undefined;
  const curFa = cur ? getFa(cur.de) : '';
  // هنگام پخش، جملهٔ فعلی و چند جملهٔ بعد از پیش ترجمه می‌شوند
  useEffect(() => {
    if (!pod.playing) return;
    const at = Math.max(0, active);
    const row = Math.max(0, rows.findIndex(r => r.seg === at));
    const next = [...segs.slice(at, at + AHEAD + 1), ...rows.slice(row, row + AHEAD + 1)].map(x => x.de);
    void translateAhead(next).catch(() => { /* بدون ترجمه */ });
  }, [active, pod.playing, rows]);
  const word = cur ? wordAt(cur.de, (pod.time - off - cur.start) / Math.max(0.5, Math.min(cur.end, segs[active + 1]?.start ?? cur.end) - cur.start)) : -1;
  const faPart = useWordMap(cur?.de || '', curFa, word);

  const small = 'px-3 py-1.5 rounded-full border border-line bg-card text-xs font-bold';
  return (
    <div className="flex flex-col h-full min-h-0 gap-2">
      {noTime && <p role="status" className="text-2xs font-bold text-danger">برای پخش، اول متن را با دکمهٔ پایین با صدا همگام کن.</p>}
      {smart && (
        <div className={view === 'words' ? 'flex-1 min-h-0 overflow-y-auto overscroll-contain' : 'hidden'}>
          {lines.length ? <Smart noun="قسمت" defaultOpen sentences={sents} lines={lines} playing={pod.word} onPlay={playWord} />
            : <p className="text-sm text-muted text-center leading-7 py-6">فهرست واژه‌ها از متن قسمت ساخته می‌شود؛ هنوز متنی در دسترس نیست.</p>}
        </div>
      )}
      {view === 'text' && <>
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
      {!!segs.length && (
        <div dir="ltr" className="flex items-center justify-center gap-2 shrink-0 text-xs font-bold">
          {([['جملهٔ قبل', '⏮', () => goto(active - 1)], ['تکرار همین جمله', '↻', () => goto(active)], ['جملهٔ بعد', '⏭', () => goto(active + 1)], ['متن کوچک‌تر', 'A−', () => resize(-0.1)], ['متن بزرگ‌تر', 'A+', () => resize(0.1)]] as const).map(([name, icon, run]) =>
            <button data-no-ico key={name} type="button" aria-label={name} title={name} onClick={run} className="min-w-9 h-8 px-2 rounded-full border border-line bg-card">{icon}</button>)}
        </div>
      )}
      {!!texts.length && <input dir="auto" type="search" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={query} onChange={e => { setQuery(e.target.value); setNoTime(false); }} placeholder="جستجوی واژه یا عبارت (آلمانی یا فارسی)…" className="shrink-0 min-w-0 bg-card border border-line rounded-xl px-3 py-2 text-xs outline-none" />}
      {persian && <p className="text-2xs text-muted">{hits.length ? `در ${hits.length} جمله پیدا شد.` : 'پیدا نشد.'} جستجوی فارسی فقط جمله‌های ترجمه‌شده را می‌بیند.</p>}
      {!!texts.length && <FaBar epId={ep.id} texts={texts} job={faJob} showAll={showFa} onShowAll={setShowFa} />}
      <div ref={box} style={{ zoom: size }} className="relative flex-1 min-h-0 overflow-y-auto space-y-1 overscroll-contain">
        {!!q && !persian && <WordResults lines={lines} q={q} noun="قسمت" playing={pod.word} onPlay={playWord} player={player}
          actions={([a, b]) => {
            const [span] = spanOf(lines, [a, b]);
            if (!span) return null;
            const de = lines.slice(a, b + 1).map(x => x.de).join(' ');
            return <>
              <button data-no-ico type="button" aria-label="ادامهٔ پخش از این جمله" onClick={() => play(ep, span.a)} className={`${tool} text-primary`}><AudioLines size={12} /></button>
              <button data-no-ico type="button" aria-label="تکرار این جمله" onClick={() => { play(ep, span.a); setLoop(span); }} className={tool}><Repeat size={12} /></button>
              <button data-no-ico type="button" aria-label="ذخیرهٔ این جمله" onClick={() => addMark(ep, span.a, de)} className={`${tool} ${isMarked(de) ? 'text-primary' : ''}`}><Bookmark size={12} fill={isMarked(de) ? 'currentColor' : 'none'} /></button>
            </>;
          }} />}
        {rows.map(({ de: l, seg: i }, n) => {
          if (q && !visible.has(n)) return null;
          const s = segs[i];
          return s ? (
          <div key={`t-${i}`} data-i={i} dir="ltr" className={`flex gap-2 rounded-xl p-2 text-left ${i === active ? 'bg-primary-soft text-ink text-lg font-bold' : 'text-muted text-base'}`}>
            <div className="shrink-0 flex flex-col gap-1">
              <button data-no-ico type="button" aria-label="پخش از این جمله" onClick={() => play(ep, s.start + off)} className={`${tool} text-primary`}><Play size={12} /></button>
              {(() => {
                const { a, b } = cueList[i], on = pod.loop?.a === a && pod.loop?.b === b;
                return <button data-no-ico type="button" aria-label="تکرار این جمله" aria-pressed={on} onClick={() => { if (on) return setLoop(null); play(ep, a); setLoop({ a, b }); }} className={`${tool} ${on ? 'bg-primary-solid text-white' : ''}`}><Repeat size={12} /></button>;
              })()}
              <button data-no-ico type="button" aria-label="ذخیرهٔ این جمله" onClick={() => addMark(ep, s.start + off, s.de)} className={`${tool} ${isMarked(s.de) ? 'text-primary' : ''}`}><Bookmark size={12} fill={isMarked(s.de) ? 'currentColor' : 'none'} /></button>
            </div>
            <div className="min-w-0 flex-1">
              <p data-de={s.de} className="leading-8"><DeLine de={s.de} context={cueContext(texts, n)} live={cur && i === active ? word : -1} hits="" /></p>
              <FaLine de={s.de} showAll={showFa || !!q || (!!cur && i === active)} word={pickedIn(s.de)} live={cur && i === active ? faPart : ''} />
            </div>
          </div>
          ) : (
          <div key={`p-${n}`} className="p-2">
            <button data-no-ico type="button" aria-label="ذخیرهٔ این بند" onClick={() => addMark(ep, pod.time, l)} className={`${tool} ${isMarked(l) ? 'text-primary' : ''}`}><Bookmark size={12} /></button>
            <p data-de={l} dir="ltr" className="text-left text-base leading-8"><DeLine de={l} context={l} live={-1} hits="" /></p>
            <FaLine de={l} showAll={showFa || !!q} word={pickedIn(l)} />
          </div>
          );
        })}
        {tx?.none && !busy && <p className="text-sm text-muted text-center leading-7 py-6">ناشر برای این قسمت متنی نگذاشته است.</p>}
      </div>
      </>}
      {err && <p className="text-xs font-bold text-danger">{err}</p>}
      {busy
        ? <p role="status" className="shrink-0 text-xs font-bold text-primary text-center py-2.5">{busy}</p>
        : tx && (synced
          ? <button data-no-ico type="button" disabled className="shrink-0 w-full min-h-11 flex items-center justify-center gap-2 rounded-2xl border border-dashed border-line text-xs font-bold text-muted opacity-70 cursor-not-allowed"><Check size={16} />متن با صدا هماهنگ است؛ Whisper لازم نیست</button>
          : <button data-no-ico type="button" onClick={startWhisper} className="shrink-0 w-full min-h-11 flex items-center justify-center gap-2 rounded-2xl border border-line bg-card text-xs font-bold text-primary active:scale-[.99] transition"><AudioLines size={16} />{needsSync ? 'همگام‌سازی متن با صدا (Whisper)' : 'ساخت متن با Whisper (انتخاب بازه)'}</button>)}
      {ranging && tx && <WhisperRange ep={ep} done={tx.ai} dur={pod.dur} time={pod.time} sync={needsSync} onClose={() => setRanging(false)} onStart={whisper} />}
    </div>
  );
};
