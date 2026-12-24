/**
 * کارهای امروز در «نمای کلی»: یک دکمهٔ اصلی «شروع جلسهٔ امروز» و زیر آن ردیف‌های ساده با عدد.
 * جای SuggestionCard و DailyChallengeCard را گرفته است (حالت «فوری» و پیشنهاد بازیابی حفظ شده‌اند).
 */
import React, { useEffect, useMemo, useState } from 'react';
import { AppState } from '../types';
import { getSuggestion, isUrgent } from '../utils/suggestedPractices';
import { getOrCreateDailyQuest, DailyQuest } from '../utils/dailyQuest';

interface Props {
  state: AppState;
  complete: boolean;
  tasksLeft: number;
  minutes: number;
  dueCount: number;
  weakCount: number;
  onStart: () => void;
  onDue: () => void;
  onWeak: () => void;
  onQuickReview: () => void;
  onForgotten: () => void;
  onQuest: (q: DailyQuest) => void;
}

const Row: React.FC<{ title: string; count: React.ReactNode; onClick: () => void; disabled?: boolean }> = ({ title, count, onClick, disabled }) => (
  <button type="button" data-no-ico onClick={onClick} disabled={disabled}
    className="w-full min-h-[3rem] py-2 flex items-center justify-between gap-3 text-right !border-x-0 !border-t-0 border-b border-line last:border-b-0 !rounded-none !shadow-none disabled:opacity-50">
    <span className="text-sm font-bold text-ink min-w-0">{title}</span>
    <span className="flex items-center gap-2 flex-shrink-0">
      <span className="text-sm font-extrabold text-primary">{count}</span>
      <span className="text-muted" aria-hidden="true">‹</span>
    </span>
  </button>
);

export const TodayActions: React.FC<Props> = p => {
  const { state } = p;
  const [quest, setQuest] = useState<DailyQuest | null>(null);
  useEffect(() => { setQuest(getOrCreateDailyQuest(state)); }, [state]);
  const urgent = useMemo(() => isUrgent(state), [state]);
  const suggestion = useMemo(() => getSuggestion(state), [state]);
  useEffect(() => {
    if (urgent) { try { navigator.vibrate?.([400, 200, 400, 200, 400]); } catch { /* ignore */ } }
  }, [urgent]);

  const sub = p.complete ? 'هدف امروز کامل شد 🎉'
    : urgent ? '🚨 وقت کم است — امروز هنوز شروع نشده'
    : p.tasksLeft > 0 ? `${p.tasksLeft} تمرین باقی‌مانده • حدود ${p.minutes} دقیقه`
    : 'کارتی برای امروز باقی نمانده';

  return (
    <div className="mt-3 space-y-2">
      <button type="button" data-no-ico onClick={p.onStart}
        className={`w-full rounded-2xl px-4 py-3.5 flex flex-col items-center gap-1 shadow-md active:scale-[0.99] transition ${urgent ? 'bg-accent-solid text-on-accent animate-pulse' : 'bg-primary-solid text-white hover:bg-primary-strong'}`}>
        <b className="text-lg font-extrabold">شروع جلسهٔ امروز</b>
        <span className="text-xs opacity-90">{sub}</span>
      </button>
      <div className="bg-card border border-line rounded-2xl px-3 text-ink">
        {quest && (
          <Row
            title={quest.completed ? 'چالش امروز کامل شد' : `چالش: ${quest.title}`}
            count={quest.completed ? '✓' : `${quest.progress}/${quest.target}`}
            disabled={quest.completed}
            onClick={() => p.onQuest(quest)}
          />
        )}
        <Row title="مرور سررسید" count={p.dueCount} disabled={!p.dueCount} onClick={p.onDue} />
        <Row title="نقاط ضعف" count={p.weakCount} disabled={!p.weakCount} onClick={p.onWeak} />
        <Row title="مرور ۶۰ ثانیه" count="۵ واژه" onClick={p.onQuickReview} />
        {suggestion.action === 'forgotten' && (
          <Row title="بازیابی واژه‌های فراموش‌شده" count={suggestion.count} onClick={p.onForgotten} />
        )}
      </div>
    </div>
  );
};
