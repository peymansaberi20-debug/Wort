import React, { useEffect, useRef, useState } from 'react';
import { Play, Minus, Plus } from 'lucide-react';
import type { Episode, Range } from '../../utils/podcasts';
import { findTranscript } from '../../utils/podcasts';
import { parseTranscript, type Seg } from '../../utils/shadowSubtitles';
import { transcribe, aiRange, DECLINED } from '../../utils/whisper';
import { ClickableWords, OPEN_LOOKUP_EVENT } from '../WordLookup';
import { pause, play, resume, usePod } from '../../utils/podPlayer';

export interface Tx { segs: Seg[]; lines: string[]; ai: { from: number; to: number }[]; offset: number; none?: boolean }
const KEY = 'wb_pod_tx_v1';
const all = (): [number, Tx][] => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
export const cachedTx = (id: number) => all().find(x => x[0] === id)?.[1] || null;
const saveTx = (id: number, tx: Tx) => { try { localStorage.setItem(KEY, JSON.stringify([[id, tx], ...all().filter(x => x[0] !== id)].slice(0, 12))); } catch { /* حافظه پر */ } };

const tap = (word: string, sentence: string, playing: boolean) => {
  pause();
  window.dispatchEvent(new CustomEvent(OPEN_LOOKUP_EVENT, { detail: { word, sentence, onClosed: playing ? () => void resume() : undefined } }));
};

export const PodTranscript: React.FC<{ ep: Episode }> = ({ ep }) => {
  const pod = usePod();
  const [tx, setTx] = useState<Tx | null>(() => cachedTx(ep.id));
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [follow, setFollow] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  const job = useRef<AbortController | null>(null);
  const update = (t: Tx) => { setTx(t); if (!t.none) saveTx(ep.id, t); };

  // متن ناشر رایگان است و خودکار خوانده می‌شود؛ Whisper هرگز خودکار اجرا نمی‌شود
  useEffect(() => {
    if (cachedTx(ep.id)) return;
    let on = true;
    setBusy('در حال خواندن متن ناشر…');
    findTranscript(ep).then(found => {
      if (!on) return;
      const p = found ? parseTranscript(found.text) : null;
      update({ segs: p?.kind === 'timed' ? p.segs : [], lines: p?.kind === 'plain' ? p.lines : [], ai: [], offset: 0, none: !p || p.kind === 'empty' });
    }).catch(() => on && setErr('خواندن متن ناشر ناموفق بود')).finally(() => on && setBusy(''));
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
      const p = parseTranscript(out.srt), r = aiRange(range);
      if (p.kind !== 'timed') throw new Error('متنی ساخته نشد');
      const add = p.segs.map(s => ({ ...s, start: s.start + r.from * 60, end: s.end + r.from * 60 }));
      const old = (tx?.segs || []).filter(s => s.start < r.from * 60 || s.start >= r.to * 60);
      update({ segs: [...old, ...add].sort((a, b) => a.start - b.start), lines: [], ai: [...(tx?.ai || []), r], offset: tx?.offset || 0 });
    } catch (e: any) { if (!signal.aborted && e?.message !== DECLINED) setErr(e?.message || 'متن‌سازی ناموفق بود'); }
    finally { if (!signal.aborted) setBusy(''); }
  };

  const off = tx?.offset || 0;
  let active = -1;
  tx?.segs.forEach((s, i) => { if (s.start + off <= pod.time + 0.2) active = i; });
  useEffect(() => {
    const c = box.current, el = c?.querySelector<HTMLElement>(`[data-i="${active}"]`);
    if (follow && c && el) c.scrollTo({ top: el.offsetTop - c.clientHeight / 3, behavior: 'smooth' });
  }, [active, follow]);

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
      <div ref={box} className="relative flex-1 min-h-0 overflow-y-auto space-y-1 overscroll-contain">
        {tx?.segs.map((s, i) => (
          <div key={`${s.start}-${i}`} data-i={i} dir="ltr" className={`flex gap-2 rounded-xl p-2 text-left ${i === active ? 'bg-primary-soft text-ink text-lg font-bold' : 'text-muted text-base'}`}>
            <button data-no-ico type="button" aria-label="پخش از این جمله" onClick={() => play(ep, s.start + off)} className="shrink-0 w-7 h-7 rounded-full border border-line flex items-center justify-center text-primary"><Play size={12} /></button>
            <p className="min-w-0 leading-8"><ClickableWords text={s.de} onWord={w => tap(w, s.de, pod.playing)} /></p>
          </div>
        ))}
        {tx?.lines.map((l, i) => <p key={i} dir="ltr" className="text-left text-base leading-8 p-2"><ClickableWords text={l} onWord={w => tap(w, l, pod.playing)} /></p>)}
        {tx?.none && !busy && <p className="text-sm text-muted text-center leading-7 py-6">ناشر برای این قسمت متنی نگذاشته است.</p>}
      </div>
      {err && <p className="text-xs font-bold text-danger">{err}</p>}
      {busy
        ? <p className="text-xs font-bold text-primary text-center">{busy}</p>
        : isWhisperEp && <button data-no-ico type="button" onClick={whisper} className={`${small} text-primary w-full !py-2`}>ساخت متن با Whisper از دقیقهٔ {nextFrom} تا {nextFrom + 5}</button>}
    </div>
  );
};
