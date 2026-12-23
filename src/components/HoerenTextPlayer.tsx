/** پخش یک متنِ آزمون رسمی با محدودیت دفعات پخش (فقط در حالت آزمون/بدون کمک). */
import React, { useEffect, useRef, useState } from 'react';
import { speak, stopSpeaking } from '../utils/audio';

let current: HTMLAudioElement | null = null;

export const HoerenTextPlayer: React.FC<{
  label: string; text: string; plays: number; limited: boolean;
  used: number; onUsed: () => void;
  getAudio: (text: string) => Promise<string>;
}> = ({ label, text, plays, limited, used, onUsed, getAudio }) => {
  const ref = useRef<HTMLAudioElement | null>(null);
  const alive = useRef(true);
  const [state, setState] = useState<'idle' | 'busy' | 'ready' | 'playing' | 'paused'>('idle');
  const [err, setErr] = useState('');
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; ref.current?.pause(); stopSpeaking(); };
  }, []);
  const locked = limited && used >= plays && state !== 'playing' && state !== 'paused';

  const start = async () => {
    const a = ref.current!;
    const resume = state === 'paused';
    if (current && current !== a) current.pause();
    stopSpeaking(); current = a;
    if (!resume) a.currentTime = 0;
    try { await a.play(); setState('playing'); if (!resume) onUsed(); }
    catch { setState('ready'); } // iOS: لمس دوباره لازم است
  };
  const click = async () => {
    setErr('');
    if (state === 'playing') { ref.current?.pause(); return; }
    if (ref.current) { void start(); return; }
    setState('busy');
    try {
      const a = new Audio(await getAudio(text));
      if (!alive.current) return;
      a.onpause = () => setState(s => (s === 'playing' && !a.ended ? 'paused' : s));
      a.onended = () => setState('ready');
      ref.current = a;
      await start();
    } catch (e: any) { if (alive.current) { setState('idle'); setErr(e?.message || 'ساخت صدا ناموفق بود.'); } }
  };
  const browser = () => {
    ref.current?.pause(); stopSpeaking(); onUsed();
    void speak(text, { forceBrowser: true, rate: 0.9, onErr: () => setErr('پخش با صدای مرورگر ناموفق بود.') });
  };

  return (
    <div className="space-y-1.5">
      <button type="button" onClick={() => void click()} disabled={locked || state === 'busy'}
        className="w-full min-h-[44px] rounded-xl bg-primary-solid text-white text-sm font-bold disabled:opacity-40">
        {state === 'busy' ? 'در حال ساخت صدا…' : state === 'playing' ? `❚❚ ${label}` : locked ? `${label} — پخش تمام شد` : `▶ ${label}`}
      </button>
      {limited && <div className="text-2xs text-muted">پخش باقی‌مانده: {Math.max(0, plays - used)} از {plays}</div>}
      {err && <div className="p-2 rounded-xl bg-red-50 text-red-700 text-xs space-y-1">
        <div>{err}</div>
        {!(limited && used >= plays) && <button type="button" onClick={browser} className="font-bold underline">پخش با صدای مرورگر</button>}
      </div>}
    </div>
  );
};
