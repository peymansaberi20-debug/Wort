import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Minus, Plus, Repeat, Bookmark, AudioLines, Check } from 'lucide-react';
import type { Episode, Range } from '../../utils/podcasts';
import { findTranscript } from '../../utils/podcasts';
import { mergeCues, parseTranscript } from '../../utils/shadowSubtitles';
import { AHEAD, getFa, translateAhead, useFa } from '../../utils/podFa';
import { FaBar, FaLine } from './PodFa';
import { wordAt, useWordMap } from '../../utils/podWords';
import { cachedTx, isSynced, restoreOwnText, saveTx, wasSynced, type Tx } from '../../utils/podTx';
import { transcribeSpan } from '../../utils/whisper';
import { sentences, type Span } from '../../utils/podWhisper';
import { askConfirm } from '../../utils/feedback';
import { WhisperRange } from './WhisperRange';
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
  const q = fold(query.trim());
  const match = (de: string) => !q || fold(de).includes(q) || fold(getFa(de)).includes(q);
  const found = q ? texts.filter(match).length : 0;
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
  useEffect(() => {
    const c = box.current, el = c?.querySelector<HTMLElement>(`[data-i="${active}"]`);
    if (follow && !q && c && el) c.scrollTo({ top: el.offsetTop - c.clientHeight / 3, behavior: 'smooth' });
  }, [active, follow]);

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
        {rows.map(({ de: l, seg: i }, n) => {
          if (!match(l)) return null;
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
              <p data-de={s.de} className="leading-8"><ClickableWords wordClass={newWord} text={s.de} active={cur && i === active ? word : -1} onWord={w => tap(w, s.de, pod.playing)} /></p>
              <FaLine de={s.de} showAll={showFa || !!q || (!!cur && i === active)} word={pickedIn(s.de)} live={cur && i === active ? faPart : ''} />
            </div>
          </div>
          ) : (
          <div key={`p-${n}`} className="p-2">
            <button data-no-ico type="button" aria-label="ذخیرهٔ این بند" onClick={() => addMark(ep, pod.time, l)} className={`${tool} ${isMarked(l) ? 'text-primary' : ''}`}><Bookmark size={12} /></button>
            <p data-de={l} dir="ltr" className="text-left text-base leading-8"><ClickableWords wordClass={newWord} text={l} onWord={w => tap(w, l, pod.playing)} /></p>
            <FaLine de={l} showAll={showFa || !!q} word={pickedIn(l)} />
          </div>
          );
        })}
        {tx?.none && !busy && <p className="text-sm text-muted text-center leading-7 py-6">ناشر برای این قسمت متنی نگذاشته است.</p>}
      </div>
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
