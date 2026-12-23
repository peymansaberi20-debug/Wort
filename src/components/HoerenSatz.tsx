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
  const [playing, setPlaying] = useState(false);
  const player = useRef<HTMLAudioElement | null>(null);
  const line = lines[Math.min(i, lines.length - 1)];

  const stop = () => { player.current?.pause(); stopSpeaking(); setPlaying(false); };
  useEffect(() => stop, []);

  const play = () => {
    if (!line) return;
    onPlay(); stop();
    if (!real) {
      setPlaying(true);
      void speak(line.de, { onEnd: () => setPlaying(false), onErr: () => setPlaying(false) });
      return;
    }
    const a = (player.current ||= new Audio());
    const url = timed!.src;
    if (a.getAttribute('src') !== url) a.src = url;
    a.playbackRate = rate;
    a.onplay = () => setPlaying(true);
    a.onpause = a.onended = () => setPlaying(false);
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
  const avg = done.length ? Math.round(done.reduce((x, y) => x + y, 0) / done.length) : null;
  const btn = 'min-h-[44px] px-3 rounded-xl border border-line text-sm font-bold disabled:opacity-40';
  const tab = (on: boolean) => `flex-1 min-h-[40px] rounded-lg text-sm font-bold ${on ? 'bg-card shadow-sm' : 'text-muted'}`;
  const color = { ok: 'text-emerald-600', near: 'text-amber-600 underline', miss: 'text-rose-600 underline' };
  const setMode = (d: boolean) => { setDictation(d); setChecked(false); };

  return (
    <div className="space-y-4">
      <div className="flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800" role="group" aria-label="نوع تمرین">
        <button className={tab(dictation)} aria-pressed={dictation} onClick={() => setMode(true)}>نوشتن (دیکته)</button>
        <button className={tab(!dictation)} aria-pressed={!dictation} onClick={() => setMode(false)}>دیدن متن</button>
      </div>

      <div className="space-y-1">
        <div className="flex justify-between text-xs text-muted">
          <span>جملهٔ {i + 1} از {lines.length}</span>
          {avg !== null && <span>میانگین امتیاز: {avg}٪</span>}
        </div>
        <progress className="block w-full h-1.5" value={i + 1} max={lines.length} />
      </div>

      <div className="space-y-2">
        <button className="w-full min-h-[52px] rounded-xl bg-primary-solid text-white text-base font-bold" onClick={playing ? stop : play}>
          {playing ? 'توقف' : 'پخش جمله'}
        </button>
        {real && (
          <label className="flex items-center justify-center gap-2 text-xs min-h-[32px]">
            <input type="checkbox" checked={loop} onChange={() => { stop(); setLoop(v => !v); }} />
            تکرار خودکار همین جمله
          </label>
        )}
        <p className="text-2xs text-muted text-center">{real ? 'با صدای اصلی' : 'با صدای مرورگر'}</p>
      </div>

      {!dictation ? <p dir="ltr" className="text-left text-base font-bold leading-8">{line.de}</p> : (
        <div className="space-y-2">
          <textarea dir="ltr" lang="de" rows={3} spellCheck={false} autoCorrect="off" autoCapitalize="off" value={typed}
            onChange={e => { setTyped(e.target.value); setChecked(false); }} placeholder="Schreib, was du hörst …" aria-label="آنچه شنیدی را بنویس"
            className="w-full rounded-xl border border-line bg-card p-3 text-base text-left" />
          {!checked
            ? <button className={btn + ' w-full'} onClick={check} disabled={!typed.trim()}>بررسی پاسخ</button>
            : (
              <div className="rounded-xl border border-line p-3 space-y-2" aria-live="polite">
                <p dir="ltr" className="text-left text-base font-bold leading-8">
                  {marks.map((t, k) => <span key={k} className={color[t.mark]}>{t.raw} </span>)}
                </p>
                <p className="text-xs">امتیاز: {scores[i]}٪</p>
                <p className="text-2xs text-muted"><span className="text-emerald-600">سبز: درست</span>، <span className="text-amber-600">نارنجی: تقریباً</span>، <span className="text-rose-600">قرمز: جاافتاده یا غلط</span></p>
                <button className={btn + ' w-full'} onClick={() => { setTyped(''); setChecked(false); }}>دوباره بنویس</button>
              </div>
            )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button className={btn} onClick={() => go(-1)} disabled={i === 0}>→ جملهٔ قبلی</button>
        <button className={btn} onClick={() => go(1)} disabled={i >= lines.length - 1}>جملهٔ بعدی ←</button>
      </div>
    </div>
  );
};
