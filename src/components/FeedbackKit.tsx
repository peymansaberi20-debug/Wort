/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * FeedbackKit.tsx — ظاهر واحدِ تصحیح، ایرادگیری، نمره و «چرا؟ + چت با معلم» برای همهٔ تمرین‌ها
 * منطق: utils/feedbackKit.ts. الگو: «متن جای‌خالی حروف اضافه».
 *
 * ترتیب نمایش یک خطا (همه‌جا یکسان):
 *   جمله با پاسخ درست ← «نوشتی / درست» (غلط‌ها خط‌خورده) ← نکتهٔ محلی ← [دسته] قاعدهٔ آماده
 *   ← دکمهٔ «🧠 چرا؟» (فقط اینجا توکن مصرف می‌شود؛ جواب کش می‌شود) ← چت با معلم
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  fbChatContext, fbExplain, fbCachedWhy, fbFill, fbIsOk, fbIsWrong, fbLocalHint, fbSaveMistakes, fbScore, fbTagStats,
  fbWhyKey, fbWordDiff, type FbItem, type FbSummary as FbSum,
} from '../utils/feedbackKit';
import { showToast } from '../utils/feedback';
import { InlineTeacherChat } from './InlineTeacherChat';
import { toFa } from './trainerUI';

const TONE: Record<string, string> = {
  green: 'text-emerald-700 dark:text-emerald-300',
  blue: 'text-primary',
  amber: 'text-amber-700 dark:text-amber-300',
  red: 'text-red-600 dark:text-red-400',
};
const BAR: Record<string, string> = { green: 'bg-emerald-500', blue: 'bg-primary-solid', amber: 'bg-amber-500', red: 'bg-red-500' };

/* ───────────── سربرگ «سؤال x از y · امتیاز» ───────────── */
export const FbRunHeader: React.FC<{ idx: number; total: number; score: number; noun?: string }> = ({ idx, total, score, noun = 'سؤال' }) => (
  <div className="flex justify-between text-xs font-bold text-muted">
    <span>{noun} {toFa(idx + 1)} از {toFa(total)}</span>
    <span>امتیاز: {toFa(score)}</span>
  </div>
);

/* ───────────── نوار نمرهٔ واحد ───────────── */
export const FbScoreBar: React.FC<{ summary: FbSum; label?: string }> = ({ summary: s, label }) => (
  <div className="rounded-xl border border-line bg-card dark:bg-sunken px-3 py-2 flex items-center justify-between gap-3 text-sm">
    <span className={`font-bold ${TONE[s.band.tone]}`}>
      {label ? `${label}: ` : 'نتیجه: '}{toFa(s.ok)} از {toFa(s.total)} درست
      {s.close > 0 && <span className="text-muted font-medium"> · {toFa(s.close)} تقریباً</span>}
      {' '}{s.band.emoji}
      <span className="block text-2xs font-medium text-muted mt-0.5">{toFa(s.pct)}٪ · {s.band.label}</span>
    </span>
    <div className="h-2 w-28 shrink-0 rounded-full bg-slate-100 dark:bg-page overflow-hidden">
      <div className={`h-full rounded-full ${BAR[s.band.tone]}`} style={{ width: `${s.pct}%` }} />
    </div>
  </div>
);

/* ───────────── نمودار دستهٔ گرامری ───────────── */
export const FbTagBars: React.FC<{ items: FbItem[]; title?: string }> = ({ items, title = '📊 عملکرد به تفکیک دستهٔ گرامری (ضعیف‌ترین اول)' }) => {
  const stats = useMemo(() => fbTagStats(items), [items]);
  if (!stats.length) return null;
  return (
    <div className="bg-card border border-line rounded-2xl p-3 space-y-1.5">
      <p className="text-xs font-extrabold text-ink">{title}</p>
      {stats.map(t => (
        <div key={t.tag} className="flex items-center gap-2 text-xs">
          <span className="w-36 shrink-0 font-bold text-ink truncate">{t.tag}</span>
          <div className="h-2 flex-1 rounded-full bg-slate-100 dark:bg-page overflow-hidden">
            <div className={`h-full rounded-full ${t.ok === t.n ? 'bg-emerald-500' : t.ok === 0 ? 'bg-red-500' : 'bg-amber-500'}`} style={{ width: `${Math.round((t.ok / t.n) * 100)}%` }} />
          </div>
          <span className="text-muted w-10 text-left" dir="ltr">{Math.round(t.ok * 10) / 10}/{t.n}</span>
        </div>
      ))}
    </div>
  );
};

/* ───────────── پاسخ علامت‌خورده داخل متن (تک‌کلمه/جای خالی) ───────────── */
export const FbChip: React.FC<{ given: string; correct: string; ok: boolean }> = ({ given, correct, ok }) => (
  <span className="inline-flex flex-col items-center align-middle mx-0.5 leading-tight">
    <span className={`px-1.5 rounded-lg border-b-2 text-base font-bold ${ok ? 'border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300' : 'border-red-500/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 line-through'}`}>{given || '—'}</span>
    {!ok && <span className="text-2xs font-bold text-emerald-700 dark:text-emerald-300">{correct}</span>}
  </span>
);

/* ───────────── «نوشتی / درست» — پاسخ‌های چندکلمه‌ای با خط‌زدن کلمه‌های غلط ───────────── */
export const FbAnswerLines: React.FC<{ given: string; correct: string[] }> = ({ given, correct }) => {
  const main = correct[0] || '';
  const multi = /\s/.test(main.trim()) || /\s/.test(given.trim());
  const d = useMemo(() => (multi && given.trim() ? fbWordDiff(given, main) : null), [multi, given, main]);
  return (
    <div className="text-xs space-y-1">
      <div className="flex flex-wrap items-baseline gap-1.5">
        <span className="font-bold text-red-600">نوشتی:</span>
        {d ? (
          <span dir="ltr" className="font-sans text-left">
            {d.given.map((t, i) => <span key={i} className={t.bad ? 'text-red-600 dark:text-red-400 line-through decoration-1' : 'text-ink'}>{t.w}{' '}</span>)}
          </span>
        ) : <span dir="ltr" className="font-sans text-red-600 dark:text-red-400 line-through decoration-1">{given.trim() || '—'}</span>}
      </div>
      <div className="flex flex-wrap items-baseline gap-1.5">
        <span className="font-bold text-emerald-700">درست:</span>
        {d ? (
          <span dir="ltr" className="font-sans text-left">
            {d.correct.map((t, i) => <span key={i} className={t.miss ? 'font-extrabold text-emerald-700 dark:text-emerald-300' : 'text-ink'}>{t.w}{' '}</span>)}
            {correct.length > 1 && <span className="text-muted"> ({correct.slice(1).join(' / ')})</span>}
          </span>
        ) : <span dir="ltr" className="font-sans font-bold text-emerald-700 dark:text-emerald-300">{correct.join(' / ')}</span>}
      </div>
    </div>
  );
};

/* ───────────── دو دکمهٔ روشن: «🧠 چرا؟» = توضیح کوتاه آماده · «💬 چت» = پرسش دلخواه ─────────────
   چرا؟ ← یک توضیح دوجمله‌ای (کش می‌شود) و بعدش چت باز می‌شود
   چت   ← مستقیم باز می‌شود؛ تا چیزی نفرستی هیچ توکنی خرج نمی‌شود */
export const FbWhy: React.FC<{ item: FbItem; chatHint?: string; noChat?: boolean }> = ({ item, chatHint, noChat }) => {
  const key = fbWhyKey(item);
  const wrong = !fbIsOk(item) && !item.noWhy;
  const cached = useMemo(() => fbCachedWhy(item), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const [chat, setChat] = useState(false);
  useEffect(() => { setWhy(''); setBusy(false); setChat(false); }, [key]);

  const run = async () => {
    setBusy(true);
    try { setWhy(await fbExplain(item)); if (!noChat) setChat(true); }
    catch (e) { showToast(e instanceof Error ? e.message : 'پاسخی نیامد.', true); }
    finally { setBusy(false); }
  };

  const btn = 'flex-1 rounded-xl border border-line bg-card dark:bg-sunken px-3 py-1.5 text-center disabled:opacity-50';
  return (
    <div className="space-y-2">
      {why && <p className="text-xs text-ink leading-6 whitespace-pre-wrap bg-card rounded-lg p-2 border border-line">{why}</p>}
      {!why && (
        <div className="flex gap-2">
          {wrong && (
            <button type="button" onClick={() => void run()} disabled={busy} className={btn}>
              <span className="block text-xs font-bold text-primary">{busy ? '⏳ …' : '🧠 چرا؟'}</span>
              <span className="block text-2xs text-muted">{cached ? 'توضیح ذخیره‌شده' : 'توضیح کوتاه'}</span>
            </button>
          )}
          {!chat && !noChat && (
            <button type="button" onClick={() => setChat(true)} className={btn}>
              <span className="block text-xs font-bold text-primary">💬 چت</span>
              <span className="block text-2xs text-muted">سؤال خودت</span>
            </button>
          )}
        </div>
      )}
      {chat && !noChat && <InlineTeacherChat key={key} hint={chatHint || 'سؤالت را بنویس'} context={fbChatContext(item, why || undefined)} />}
    </div>
  );
};

/* ───────────── کارت یک ایراد (یکسان در همهٔ تمرین‌ها) ───────────── */
export const FbMistakeCard: React.FC<{ item: FbItem; index?: number; chatHint?: string; noChat?: boolean }> = ({ item, index, chatHint, noChat }) => {
  const hint = (item.verdict === 'bad' && item.near) || fbLocalHint(item) || '';
  const hasGap = item.prompt.includes('___');
  return (
    <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20 p-2.5 space-y-1.5">
      <p dir="ltr" className="text-left text-sm text-ink font-sans">
        {index !== undefined ? `(${index}) ` : ''}{hasGap ? fbFill(item.prompt, `【${item.correct[0] || ''}】`) : item.prompt}
      </p>
      <FbAnswerLines given={item.given} correct={item.correct} />
      {hint && <p className="text-xs text-amber-700 dark:text-amber-300">💡 {hint}</p>}
      {(item.rule || item.tag) && (
        <p className="text-xs text-muted leading-5">{item.tag && <b>[{item.tag}] </b>}{item.rule}</p>
      )}
      {item.fa && <p className="text-xs text-muted leading-5">ترجمه: {item.fa}</p>}
      <FbWhy item={item} chatHint={chatHint} noChat={noChat} />
    </div>
  );
};

/* ───────────── بازخورد فوریِ یک سؤال (حالت «سؤال به سؤال») ───────────── */
export const FbInstant: React.FC<{ item: FbItem; chatHint?: string; noChat?: boolean; children?: React.ReactNode }> = ({ item, chatHint, noChat, children }) => {
  const ok = fbIsOk(item);
  const close = item.verdict === 'close';
  const hint = (item.verdict === 'bad' && item.near) || fbLocalHint(item);
  const hasGap = item.prompt.includes('___');
  return (
    <div className="space-y-2">
      <div className={`p-3 rounded-xl text-sm font-bold leading-7 ${ok ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300' : close ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300' : 'bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300'}`}>
        {ok ? '✅ درست!' : close ? '🟡 تقریباً درست' : '❌ پاسخ درست:'}
        {item.score100 !== undefined && <span className="font-medium text-xs"> · {toFa(item.score100)}/۱۰۰</span>}
        {!ok && <div dir="ltr" className="font-sans mt-1 text-left">{item.correct.join(' / ')}</div>}
        {hasGap && <div dir="ltr" className="font-sans font-semibold text-left mt-1">{fbFill(item.prompt, item.correct[0] || '')}</div>}
      </div>
      {!ok && item.given.trim() && <FbAnswerLines given={item.given} correct={item.correct} />}
      {hint && <p className="text-xs text-amber-700 dark:text-amber-300">💡 {hint}</p>}
      {(item.rule || item.tag) && (
        <div className="text-xs leading-6 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-lg">📋 {item.tag && <b>[{item.tag}] </b>}{item.rule}</div>
      )}
      {item.fa && <div className="text-xs text-muted leading-6">ترجمه: {item.fa}</div>}
      <FbWhy item={item} chatHint={chatHint} noChat={noChat} />
      {children}
    </div>
  );
};

/* ───────────── خلاصهٔ پایان تمرین: نمره + دسته‌ها + همهٔ ایرادها ───────────── */
export const FbResults: React.FC<{
  items: FbItem[];
  /** برچسب منبع دفتر خطاها (مثلاً «Passiv») */
  src: string;
  errType?: string;
  /** اگر تمرین خودش هنگام پاسخ، خطا را به دفتر خطاها می‌فرستد false بگذار */
  saveButton?: boolean;
  scoreLabel?: string;
  /** وقتی خود تمرین چت جداگانه دارد */
  noChat?: boolean;
  children?: React.ReactNode;
}> = ({ items, src, errType, saveButton = true, scoreLabel, noChat, children }) => {
  const sum = useMemo(() => fbScore(items), [items]);
  const wrong = useMemo(() => items.filter(fbIsWrong), [items]);
  const save = () => {
    const n = fbSaveMistakes(wrong, src, errType);
    showToast(n ? `${toFa(n)} جملهٔ غلط به دفتر خطاها اضافه شد.` : 'مورد تازه‌ای برای افزودن نبود.');
  };
  return (
    <div className="space-y-3">
      <FbScoreBar summary={sum} label={scoreLabel} />
      <FbTagBars items={items} />
      {wrong.length > 0 && (
        <div className="bg-card border border-line rounded-2xl p-3 space-y-2">
          <p className="text-xs font-extrabold text-ink">❌ ایرادها و قاعده</p>
          {wrong.map((it, i) => <FbMistakeCard key={`${it.id}-${i}`} item={it} index={wrong.length > 1 ? i + 1 : undefined} noChat={noChat} />)}
        </div>
      )}
      {saveButton && wrong.length > 0 && (
        <button type="button" onClick={save} className="w-full py-2.5 rounded-xl text-xs font-bold border border-line text-ink bg-card dark:bg-sunken">📓 غلط‌ها ← دفتر خطاها</button>
      )}
      {children}
    </div>
  );
};
