import React, { useEffect, useMemo, useRef, useState } from 'react';
import { speak, stopSpeaking } from '../utils/audio';
import { mergeCues, type Seg } from '../utils/shadowSubtitles';
import { markTokens } from '../utils/shadowScore';

export interface HoerenTimed { src: string; segs: Seg[] }

/** آیا زمان‌بندی هنوز به همین متن تعلق دارد؟ */
export const timedFits = (t: HoerenTimed | null | undefined, text: string): t is HoerenTimed =>
  !!t?.segs.length && text.includes(t.segs[0].de);

/** تمرین جمله‌به‌جمله: دیکته یا گوش‌دادن همراه متن. */
export const HoerenSatz: React.FC<{ text: string; audio: string; timed: HoerenTimed | null; rate: number; onPlay: () => void }> = ({ text, audio, timed, rate, onPlay }) => {
  // صدای اصلی فقط وقتی که زمان‌ها مال همین فایل باشند
  const real = timedFits(timed, text) && audio.split('#')[0] === timed.src;
  const lines = useMemo<{ de: string; start: number; end: number }[]>(() => real
    ? mergeCues(timed!.segs, { maxDur: 12, maxChars: 160 }).filter(s => text.includes(s.de.split(' ')[0]))
    : (text.match(/[^.!?…]+[.!?…]+["“”»)]*|[^.!?…]+$/g) || []).map(s => ({ de: s.trim(), start: 0, end: 0 })).filter(s => s.de),
  [real, timed, text]);

  const [i, setI] = useState(0);
  const [dictation, setDictation] = useState(true);
  const [loop, setLoop] = useState(false);
  const [typed, setTyped] = useState('');
  const [checked, setChecked] = useState(false);
  const [scores, setScores] = useState<Record<number, number>>({});
  const player = useRef<HTMLAudioElement | null>(null);
  const line = lines[Math.min(i, lines.length - 1)];

  const stop = () => { player.current?.pause(); stopSpeaking(); };
  useEffect(() => stop, []);

  const play = () => {
    if (!line) return;
    onPlay(); stop();
    if (!real) { speak(line.de); return; }
    const a = (player.current ||= new Audio());
    const url = timed!.src;
    if (a.getAttribute('src') !== url) a.src = url;
    a.playbackRate = rate;
    a.currentTime = line.start;
    a.ontimeupdate = () => {
      if (a.currentTime < line.end + 0.15) return;
      if (loop) a.currentTime = line.start; else a.pause();
    };
    a.play().catch(() => { /* پخش مسدود شد */ });
  };

  const go = (d: number) => { stop(); setI(x => Math.max(0, Math.min(lines.length - 1, x + d))); setTyped(''); setChecked(false); };
  const marks = checked && line ? markTokens(line.de, typed).tokens : [];
  const check = () => {
    const t = markTokens(line.de, typed).tokens;
    const pct = Math.round(100 * t.reduce((n, x) => n + (x.mark === 'ok' ? 1 : x.mark === 'near' ? 0.5 : 0), 0) / (t.length || 1));
    setScores(s => ({ ...s, [i]: pct })); setChecked(true);
  };

  if (!line) return null;
  const done = Object.values(scores);
  const btn = 'min-h-[44px] px-3 rounded-xl border border-line text-sm font-bold disabled:opacity-40';
  const color = { ok: 'text-emerald-600', near: 'text-amber-600 underline', miss: 'text-rose-600 underline' };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <button className={btn} onClick={() => { setDictation(v => !v); setChecked(false); }}>{dictation ? '✍️ دیکته' : '📖 همراه متن'}</button>
        {real && <button className={btn + (loop ? ' bg-primary text-white' : '')} aria-pressed={loop} onClick={() => { stop(); setLoop(v => !v); }}>🔁 تکرار جمله</button>}
        <span className="text-xs text-muted">{real ? '🎙 صدای اصلی' : '🔈 صدای مرورگر'} · {i + 1}/{lines.length}{done.length > 0 && ` · میانگین ${Math.round(done.reduce((a, b) => a + b, 0) / done.length)}٪`}</span>
      </div>
      <div className="flex gap-2" dir="ltr">
        <button className={btn} onClick={() => go(-1)} disabled={i === 0} aria-label="جمله قبل">‹</button>
        <button className={btn + ' flex-1 bg-primary text-white'} onClick={play}>▶ Satz hören</button>
        <button className={btn} onClick={stop} aria-label="توقف">⏹</button>
        <button className={btn} onClick={() => go(1)} disabled={i >= lines.length - 1} aria-label="جمله بعد">›</button>
      </div>
      {!dictation ? <p dir="ltr" className="text-left text-base font-bold leading-8">{line.de}</p> : (
        <>
          <textarea dir="ltr" lang="de" rows={3} spellCheck={false} autoCorrect="off" autoCapitalize="off" value={typed}
            onChange={e => { setTyped(e.target.value); setChecked(false); }} placeholder="Schreib, was du hörst …"
            className="w-full rounded-xl border border-line bg-card p-3 text-base text-left" />
          <button className={btn + ' w-full'} onClick={check} disabled={!typed.trim()}>✔ بررسی دیکته</button>
          {checked && (
            <p dir="ltr" className="text-left text-base font-bold leading-8" aria-live="polite">
              {marks.map((t, k) => <span key={k} className={color[t.mark]}>{t.raw} </span>)}
              <span className="text-xs text-muted">({scores[i]}%)</span>
            </p>
          )}
        </>
      )}
    </div>
  );
};
