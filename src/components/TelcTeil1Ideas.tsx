import React, { useState } from 'react';
import { Volume2, Square } from 'lucide-react';
import { speak, stopSpeaking } from '../utils/audio';
import { TEIL1 } from '../data/telcB2/parse';
import { ClickableWords } from './WordLookup';
import { card, chip } from './ui';

/** متن‌های آمادهٔ Teil 1 (telc B2) — کاشی مستقل در تب Redemittel و داخل آزمون */
export const TelcTeil1Ideas: React.FC<{ onWord?: (w: string) => void }> = ({ onWord }) => {
  const [sel, setSel] = useState<number | null>(null);
  const t = sel === null ? null : TEIL1[sel];
  const text = (s: string) => (onWord ? <ClickableWords text={s} onWord={onWord} /> : s);
  return (
    <div className={card + ' space-y-2'}>
      <b className="text-sm block text-right" dir="rtl">💡 متن‌های آمادهٔ Teil 1 (mündlich telc B2) — موضوع را انتخاب کن</b>
      <div className="flex flex-wrap gap-1.5" dir="ltr">
        {TEIL1.map((x, i) => <button key={x.name} onClick={() => { stopSpeaking(); setSel(sel === i ? null : i); }} className={chip(sel === i)}>{x.name}</button>)}
      </div>
      {t && (
        <div className="max-h-[50vh] overflow-y-auto space-y-3 text-left font-sans text-sm leading-7" dir="ltr">
          {t.phrases && <div className="rounded-lg border p-2 whitespace-pre-line font-bold">{text(t.phrases)}</div>}
          {t.samples.map((s, i) => (
            <div key={i} className="space-y-1">
              <div className="flex gap-2">
                <button onClick={() => void speak(s.split(/^F:/m)[0])} aria-label="Vorlesen"><Volume2 size={18} /></button>
                <button onClick={stopSpeaking} aria-label="Stopp"><Square size={16} /></button>
              </div>
              <p className="whitespace-pre-line">{text(s)}</p>
            </div>
          ))}
          {!t.samples.length && <p>—</p>}
        </div>
      )}
    </div>
  );
};
