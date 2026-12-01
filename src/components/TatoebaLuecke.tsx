/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * TatoebaLuecke.tsx — «جای خالی با جمله‌های واقعی» (Tatoeba، CC BY 2.0 FR)
 *
 *  - جمله‌های واقعی از بستهٔ آفلاین (public/data/tatoeba-de.json)، هم‌سطح با انتخاب تو
 *  - «واژه‌های من»: کلمهٔ حذف‌شده از واژه‌های کتابخانهٔ خودت است و ترجمهٔ فارسی‌اش راهنماست
 *  - «هر کلمه»: بلندترین کلمهٔ محتوایی جمله
 *  - بدون هوش مصنوعی و بدون هزینه؛ ترجمهٔ فارسی جمله فقط به‌درخواست (دکمهٔ 🌐)
 *  - تکلیف مستقل است: روی نوبت مرور لایتنر، حلقهٔ روزانه و چالش اثر نمی‌گذارد.
 */
import React, { useState } from 'react';
import type { Word } from '../types';
import { speak } from '../utils/audio';
import { LevelChips } from './trainerUI';
import { TatoebaMeta } from './TatoebaMeta';
import { LueckeItem, buildLueckeItems, loadTatoebaPack, pickTatoeba, sameAnswer } from '../utils/tatoebaPack';

interface TatoebaLueckeProps {
  words: Word[];
  onShowToast: (m: string, e?: boolean) => void;
  onViewWord?: (w: Word) => void;
  onBack: () => void;
}

const LEVELS = ['A1', 'A2', 'B1', 'B2'];
const card = 'bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a]';
const toFa = (n: number) => n.toLocaleString('fa-IR');

export const TatoebaLuecke: React.FC<TatoebaLueckeProps> = ({ words, onShowToast, onViewWord, onBack }) => {
  const [screen, setScreen] = useState<'config' | 'run' | 'done'>('config');
  const [level, setLevel] = useState('A2');
  const [count, setCount] = useState(8);
  const [mine, setMine] = useState(true);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const [items, setItems] = useState<LueckeItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [typed, setTyped] = useState('');
  const [res, setRes] = useState<null | boolean>(null);
  const [hint, setHint] = useState(0);
  const [score, setScore] = useState(0);
  const [faMap, setFaMap] = useState<Record<number, string>>({});

  const start = async () => {
    if (busy) return;
    setBusy(true); setNote('');
    try {
      const pack = await loadTatoebaPack();
      if (!pack) {
        setNote('بستهٔ جمله‌ها هنوز در برنامه نیست. یک‌بار در گیت‌هاب: Actions ← «Build Tatoeba pack» ← Run workflow؛ بعد از چند دقیقه (و انتشار سایت) این‌جا آماده می‌شود.');
        return;
      }
      const picked = pickTatoeba(pack, { level, n: count * 3, minWords: 4, maxWords: 12, prefer: mine ? words : undefined });
      let built = buildLueckeItems(picked, words, mine);
      if (mine && built.length < count) {
        // واژه‌های کتابخانه در جمله‌ها کم بود؛ بقیه با بلندترین کلمهٔ محتوایی پر می‌شود
        const have = new Set(built.map(b => b.id));
        built = [...built, ...buildLueckeItems(picked.filter(s => !have.has(s.id)), words, false)];
        if (built.length) setNote('');
      }
      built = built.slice(0, count);
      if (built.length < 3) { setNote('جملهٔ کافی برای این سطح پیدا نشد؛ سطح دیگری را امتحان کن.'); return; }
      setItems(built); setIdx(0); setScore(0); setTyped(''); setRes(null); setHint(0); setFaMap({});
      setScreen('run');
    } finally { setBusy(false); }
  };

  const cur = items[idx];

  const check = () => {
    if (!cur || res === true) return;
    const ok = sameAnswer(typed, cur.answer);
    setRes(ok);
    if (ok) setScore(s => s + 1);
  };
  const next = () => {
    if (idx + 1 >= items.length) { setScreen('done'); return; }
    setIdx(idx + 1); setTyped(''); setRes(null); setHint(0);
  };
  const say = () => cur && speak(cur.text, { onErr: m => onShowToast(m, true) });

  /* ───────── پیکربندی ───────── */
  if (screen === 'config') {
    return (
      <div className={`${card} rounded-3xl p-5 md:p-6 shadow-sm space-y-4 text-right`}>
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <h2 className="font-extrabold text-base text-slate-900 dark:text-slate-100">🕳️ جای خالی با جمله‌های واقعی</h2>
          <button onClick={onBack} className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">بازگشت</button>
        </div>

        <div>
          <div className="text-[13px] font-bold mb-1.5">سطح:</div>
          <LevelChips value={level} onChange={setLevel} levels={LEVELS} />
        </div>

        <div>
          <div className="text-[13px] font-bold mb-1.5">کدام کلمه حذف شود؟</div>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setMine(true)} className={`py-2.5 px-2 rounded-xl text-xs font-bold border transition ${mine ? 'bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white border-transparent' : 'bg-slate-50 dark:bg-[#141923] border-[#dde1ea] dark:border-[#333b4a]'}`}>
              📚 واژه‌های من
              <span className="block text-[11px] font-medium mt-0.5 opacity-80">با ترجمهٔ فارسی به‌عنوان راهنما</span>
            </button>
            <button onClick={() => setMine(false)} className={`py-2.5 px-2 rounded-xl text-xs font-bold border transition ${!mine ? 'bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white border-transparent' : 'bg-slate-50 dark:bg-[#141923] border-[#dde1ea] dark:border-[#333b4a]'}`}>
              🎲 هر کلمه
              <span className="block text-[11px] font-medium mt-0.5 opacity-80">بلندترین کلمهٔ محتوایی جمله</span>
            </button>
          </div>
        </div>

        <div>
          <div className="text-[13px] font-bold mb-1.5">تعداد جمله:</div>
          <div className="flex gap-1.5">
            {[5, 8, 10].map(n => (
              <button key={n} onClick={() => setCount(n)} className={`text-[12px] rounded-full px-3.5 py-1.5 border font-bold transition ${count === n ? 'bg-[#1f5fbf] text-white border-transparent' : 'bg-slate-50 dark:bg-[#141923] border-[#dde1ea] dark:border-[#333b4a]'}`}>{toFa(n)}</button>
            ))}
          </div>
        </div>

        {note && <div className="text-sm text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl px-3 py-2 leading-6">{note}</div>}

        <button onClick={() => void start()} disabled={busy}
          className="w-full bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white py-3 rounded-xl font-bold text-sm shadow-md disabled:opacity-50">
          {busy ? '⏳ در حال آماده‌سازی…' : '▶️ شروع تمرین'}
        </button>

        <p className="text-[11px] leading-5 text-[#5d6676] dark:text-[#a3adbd]">
          جمله‌ها از <a href="https://tatoeba.org" target="_blank" rel="noopener noreferrer" className="underline text-[#1f5fbf] dark:text-[#7fb0ff]" dir="ltr">Tatoeba.org</a> هستند (مجوز CC BY 2.0 FR). سطح‌بندی تقریبی است و جمله‌ها را کاربران نوشته‌اند؛ اگر چیزی غلط به نظر رسید، «پاسخ من هم درست است» را بزن.
        </p>
      </div>
    );
  }

  /* ───────── پایان ───────── */
  if (screen === 'done') {
    const total = items.length;
    return (
      <div className={`${card} rounded-3xl p-6 shadow-sm space-y-4 text-center`}>
        <div className="text-5xl">{score / total >= 0.8 ? '🏆' : score / total >= 0.5 ? '👍' : '💪'}</div>
        <div className="font-extrabold text-lg" dir="ltr">{toFa(score)} / {toFa(total)}</div>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={onBack} className="h-12 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-bold">بازگشت</button>
          <button onClick={() => void start()} className="h-12 rounded-xl bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white font-bold text-sm">🔄 یک دور دیگر</button>
        </div>
      </div>
    );
  }

  if (!cur) return null;
  const width = `${Math.max(5, cur.answer.length + 2)}ch`;

  /* ───────── اجرا ───────── */
  return (
    <div className="space-y-3 text-right max-w-xl mx-auto">
      <div className="flex justify-between text-xs font-bold text-[#5d6676] dark:text-[#a3adbd]">
        <span>جمله {toFa(idx + 1)} از {toFa(items.length)}</span>
        <span>امتیاز: {toFa(score)}</span>
      </div>

      <div className={`${card} rounded-2xl p-4 space-y-3`}>
        <div className="text-xs font-bold text-[#1f5fbf] dark:text-[#7fb0ff]">🕳️ کلمهٔ جا افتاده را بنویس</div>

        {cur.word && cur.word.fa && (
          <div className="text-sm font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl px-3 py-2 leading-6">
            💡 راهنما: {cur.word.fa}
          </div>
        )}

        <div dir="ltr" className="font-sans text-base md:text-lg leading-10 text-left">
          <span>{cur.before}</span>
          {res === null || res === false ? (
            <input
              value={typed}
              onChange={e => { setTyped(e.target.value); if (res === false) setRes(null); }}
              onKeyDown={e => { if (e.key === 'Enter') check(); }}
              autoCapitalize="none" autoCorrect="off" spellCheck={false} autoFocus
              style={{ width }}
              className={`mx-1 px-1 py-0.5 text-center rounded-md border-b-2 outline-none bg-slate-50 dark:bg-[#141923] ${res === false ? 'border-rose-500' : 'border-[#1f5fbf]'}`}
            />
          ) : (
            <b className="mx-1 px-1.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200">{cur.answer}</b>
          )}
          <span>{cur.after}</span>
        </div>

        {hint > 0 && res !== true && (
          <div className="text-sm font-bold text-[#5d6676] dark:text-[#a3adbd]" dir="ltr">
            {cur.answer.slice(0, hint)}{'·'.repeat(Math.max(0, cur.answer.length - hint))}
          </div>
        )}

        {res === null && (
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setHint(h => Math.min(cur.answer.length - 1, h + 1))} className="h-11 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold">💡 حرف بعدی</button>
            <button onClick={check} disabled={!typed.trim()} className="h-11 rounded-xl bg-emerald-600 text-white font-bold text-sm disabled:opacity-40">✅ بررسی</button>
          </div>
        )}

        {res === false && (
          <div className="space-y-2">
            <div className="p-3 rounded-xl text-sm font-bold leading-7 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200">
              ❌ هنوز درست نیست. دوباره امتحان کن، یا پاسخ را ببین.
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button onClick={() => setHint(h => Math.min(cur.answer.length - 1, h + 1))} className="h-11 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold">💡 حرف بعدی</button>
              <button onClick={check} disabled={!typed.trim()} className="h-11 rounded-xl bg-emerald-600 text-white font-bold text-xs disabled:opacity-40">✅ دوباره</button>
              <button onClick={() => { setRes(true); }} className="h-11 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold">نمایش پاسخ</button>
            </div>
            <button onClick={() => { setScore(s => s + 1); setRes(true); onShowToast('پاسخ تو برای همین جمله درست حساب شد ✓'); }}
              className="w-full h-10 rounded-xl bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 text-xs font-bold">
              ✓ پاسخ من هم درست است
            </button>
          </div>
        )}

        {res === true && (
          <div className="space-y-2">
            <TatoebaMeta
              id={cur.id}
              text={cur.text}
              fa={faMap[cur.id]}
              onTranslated={fa => setFaMap(m => ({ ...m, [cur.id]: fa }))}
              onShowToast={onShowToast}
            />
            <div className="flex gap-2">
              <button onClick={say} className="px-4 h-11 rounded-xl bg-[#1f5fbf] text-white text-sm font-bold" aria-label="پخش جمله">🔊</button>
              {cur.word && onViewWord && (
                <button onClick={() => onViewWord(cur.word as Word)} className="px-3 h-11 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold">📖 واژه</button>
              )}
              <button onClick={next} className="flex-1 h-11 rounded-xl bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white font-bold text-sm">{idx + 1 >= items.length ? 'پایان' : 'بعدی ←'}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
