/** پنجرهٔ تمرین شدوئینگ از جمله‌های ذخیره‌شدهٔ یک ویدیوی YouGlish */
import React, { useState } from 'react';
import { Mic, Volume2 } from 'lucide-react';
import { ModalBackdrop } from './ModalBackdrop';
import { card } from './ui';
import { recognizeOnce } from '../utils/pronunciationScore';
import { markTokens } from '../utils/shadowScore';
import { recordPractice } from '../utils/practiceTracker';

export interface YgClip { id: string; q: string; lines: string[]; at: number }
const KEY = 'wb_youglish_clips_v1';

export const loadClips = (): YgClip[] => {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
};
export const storeClips = (list: YgClip[]) => {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 50))); } catch { /* حافظه پر است */ }
};

const say = (text: string, rate: number) => {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'de-DE'; u.rate = rate;
  window.speechSynthesis.speak(u);
};

export const ShadowClipModal: React.FC<{ clip: YgClip; onClose: () => void }> = ({ clip, onClose }) => {
  const [busy, setBusy] = useState(-1);
  const [result, setResult] = useState<Record<number, string>>({});
  const speak = async (line: string, i: number) => {
    if (busy >= 0) return;
    window.speechSynthesis?.cancel();
    setBusy(i);
    try {
      const heard = await recognizeOnce({ lang: 'de-DE', maxSec: 14 });
      const score = markTokens(line, heard).score;
      setResult(r => ({ ...r, [i]: `${score.toLocaleString('fa-IR')}٪ — ${heard}` }));
      recordPractice(1);
    } catch (e: any) { setResult(r => ({ ...r, [i]: e?.message || 'تشخیص گفتار انجام نشد' })); }
    finally { setBusy(-1); }
  };
  const btn = 'w-9 h-9 shrink-0 rounded-lg border border-line flex items-center justify-center text-primary';
  return (
    <ModalBackdrop onClose={onClose} role="presentation" className="flex items-center justify-center p-3 bg-black/50">
      <div role="dialog" aria-modal="true" className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl bg-page text-ink p-3 space-y-2" dir="rtl">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-sm">تمرین شدوئینگ: <bdi>{clip.q}</bdi></h3>
          <button type="button" onClick={() => { window.speechSynthesis?.cancel(); onClose(); }} aria-label="بستن" className="w-9 h-9 rounded-lg border border-line text-red-500">✕</button>
        </div>
        {clip.lines.map((line, i) => (
          <div key={i} className={`${card} space-y-2`}>
            <p dir="ltr" lang="de" className="text-left text-sm leading-6">{line}</p>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => say(line, 1)} className={btn} title="پخش"><Volume2 size={15} /></button>
              <button type="button" onClick={() => say(line, 0.7)} className={btn} title="آهسته">🐢</button>
              <button type="button" onClick={() => void speak(line, i)} disabled={busy >= 0} className={`${btn} ${busy === i ? 'animate-pulse' : ''}`} title="تکرار با میکروفون"><Mic size={15} /></button>
              {result[i] && <bdi className="text-2xs text-muted">{result[i]}</bdi>}
            </div>
          </div>
        ))}
      </div>
    </ModalBackdrop>
  );
};