/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * JourneyMapPanel.tsx — مسیر سفر A1 → C2 (نسخهٔ اصلاح‌شده)
 *
 * پنل آکاردئونی داشبورد؛ همان ظاهر قبلی (آبی/بنفش، تیره/روشن) با این بهبودها:
 *   - خط اتصال با flex (مستقل از جهت RTL/LTR و دقیقاً وسط دو ایستگاه)
 *   - زیر هر ایستگاه «مسلط / هدف» (هم‌خوان با درصد) و «در بانک: N»
 *   - همهٔ سطوح مستقل پیشرفت دارند؛ ایستگاه فعلی قفل‌شده نیست
 *   - جدا: «چند واژه مسلط شود» و «چند واژهٔ جدید به بانک اضافه شود»
 *   - تخمین روز فقط وقتی داده کافی هست
 *   - ویرایش هدف هر سطح (ذخیره در localStorage)
 */
import React from 'react';
import { AppState } from '../types';
import {
  computeJourneyMap,
  loadTargets,
  saveTargets,
  recordMasterySnapshot,
  DEFAULT_TARGETS,
  STATIONS,
  Station
} from '../utils/journeyMap';

interface Props {
  state: AppState;
}

type Draft = Record<Station, string>;

const toDraft = (t: Record<Station, number>): Draft => {
  const d = {} as Draft;
  STATIONS.forEach(l => {
    d[l] = String(t[l]);
  });
  return d;
};

export const JourneyMapPanel: React.FC<Props> = ({ state }) => {
  const [targets, setTargets] = React.useState<Record<Station, number>>(loadTargets);
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState<Draft>(() => toDraft(loadTargets()));

  const map = React.useMemo(
    () => computeJourneyMap(state, targets),
    [state.words, state.hist, state.set?.leechN, targets]
  );

  // یک عکس روزانه از تعداد واژگان مسلط، پایهٔ تخمین سرعت
  React.useEffect(() => {
    recordMasterySnapshot(map.totalMastered);
  }, [map.totalMastered]);

  const focusIdx = map.stations.findIndex(s => s.level === map.focus);
  const focusSt = map.stations[focusIdx];
  const currentSt = map.stations.find(s => s.level === map.current);

  const openEditor = () => {
    setDraft(toDraft(targets));
    setEditing(true);
  };

  const saveDraft = () => {
    const next = { ...targets };
    STATIONS.forEach(l => {
      const n = parseInt(draft[l], 10);
      if (Number.isFinite(n) && n >= 1 && n <= 20000) next[l] = n;
    });
    setTargets(next);
    saveTargets(next);
    setEditing(false);
  };

  const resetTargets = () => {
    const next = { ...DEFAULT_TARGETS };
    setTargets(next);
    saveTargets(next);
    setDraft(toDraft(next));
  };

  const etaText = (): string => {
    switch (map.etaState) {
      case 'ok':
        return `با سرعت فعلی (~${map.dailyRate.toFixed(1)} واژهٔ مسلط در روز) تقریباً ${map.estimatedDays} روز.`;
      case 'no-progress':
        return 'در چند روز اخیر واژهٔ تازه‌ای به تسلط نرسیده؛ تخمین زمان ممکن نیست.';
      case 'no-data':
        return 'تخمین زمان بعد از چند روز استفاده نشان داده می‌شود.';
      default:
        return '';
    }
  };

  return (
    <div className="bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a] rounded-2xl p-4 md:p-5 shadow-xs space-y-4 text-right">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🗺️</span>
          <div>
            <b className="text-base text-slate-900 dark:text-slate-100">مسیر سفر از A1 تا C2</b>
            <p className="text-xs text-[#5d6676] dark:text-[#a3adbd]">
              پیشرفت کلی: {map.overall}٪ • ایستگاه فعلی: {currentSt?.icon} {map.current}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {map.remaining > 0 && (
            <div className="text-[11px] font-bold px-3 py-1 rounded-full bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white">
              تا تکمیل {map.focus}: {map.remaining} واژه
              {map.etaState === 'ok' ? ` • ~${map.estimatedDays} روز` : ''}
            </div>
          )}
          <button
            type="button"
            onClick={() => (editing ? setEditing(false) : openEditor())}
            className="text-[11px] font-bold px-2.5 py-1 rounded-full border border-[#dde1ea] dark:border-[#333b4a] text-[#5d6676] dark:text-[#a3adbd] hover:bg-slate-50 dark:hover:bg-[#141923]"
            title="ویرایش هدف هر سطح"
          >
            ⚙️ اهداف
          </button>
        </div>
      </div>

      {/* ویرایش اهداف */}
      {editing && (
        <div className="rounded-xl border border-[#dde1ea] dark:border-[#333b4a] bg-slate-50 dark:bg-[#141923] p-3 space-y-3">
          <p className="text-xs text-[#5d6676] dark:text-[#a3adbd]">
            برای هر سطح بنویس چند واژهٔ مسلط می‌خواهی. سطح تکمیل‌شده یعنی به این عدد برسی.
          </p>
          <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
            {STATIONS.map(l => (
              <label key={l} className="flex flex-col items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-200">
                {l}
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={20000}
                  dir="ltr"
                  value={draft[l]}
                  onChange={e => setDraft(d => ({ ...d, [l]: e.target.value }))}
                  className="w-full text-center rounded-lg border border-[#dde1ea] dark:border-[#333b4a] bg-white dark:bg-[#1b2029] px-2 py-1.5 text-sm"
                />
              </label>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={resetTargets}
              className="text-xs font-bold px-3 py-1.5 rounded-lg border border-[#dde1ea] dark:border-[#333b4a] text-[#5d6676] dark:text-[#a3adbd]"
            >
              بازگشت به پیش‌فرض
            </button>
            <button
              type="button"
              onClick={saveDraft}
              className="text-xs font-bold px-4 py-1.5 rounded-lg bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white"
            >
              ذخیره
            </button>
          </div>
        </div>
      )}

      {/* مسیر گرافیکی: ایستگاه – خط – ایستگاه (flex، مستقل از جهت صفحه) */}
      <div className="relative overflow-x-auto pb-2">
        <div className="min-w-[560px] flex items-start">
          {map.stations.map((s, i) => {
            const isLast = i === map.stations.length - 1;
            return (
              <React.Fragment key={s.level}>
                <div className="flex flex-col items-center w-16 shrink-0">
                  {/* دایره ایستگاه */}
                  <div className="relative z-10">
                    <div
                      className={`w-12 h-12 md:w-14 md:h-14 rounded-full flex items-center justify-center text-2xl shadow-md transition-all ${
                        s.current
                          ? 'bg-gradient-to-br ' + s.color + ' text-white scale-110 ring-4 ring-amber-300 dark:ring-amber-500 animate-pulse'
                          : s.completed
                            ? 'bg-gradient-to-br ' + s.color + ' text-white'
                            : s.partial
                              ? 'bg-gradient-to-br ' + s.color + ' text-white opacity-60'
                              : 'bg-slate-100 dark:bg-[#141923] text-slate-400 dark:text-slate-500 border-2 border-slate-200 dark:border-slate-700'
                      }`}
                      title={`${s.level}: ${s.title}`}
                    >
                      {s.completed && !s.current ? '✓' : s.icon}
                    </div>
                    {s.current && (
                      <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-400 border-2 border-white dark:border-[#1b2029] flex items-center justify-center text-[8px] font-extrabold text-amber-900">
                        ★
                      </div>
                    )}
                  </div>
                  {/* برچسب ایستگاه */}
                  <div className="mt-2 text-center">
                    <div
                      className={`text-xs font-extrabold ${
                        s.current
                          ? 'text-[#1f5fbf] dark:text-[#7fb0ff]'
                          : s.completed
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {s.level}
                    </div>
                    <div className="text-[10px] text-[#5d6676] dark:text-[#a3adbd]">{s.title}</div>
                  </div>
                  {/* نوار پیشرفت */}
                  <div className="mt-1 w-14 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 ${
                        s.current
                          ? 'bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8]'
                          : s.completed
                            ? 'bg-emerald-500'
                            : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                      style={{ width: `${s.completed ? 100 : s.progress > 0 ? Math.max(4, s.progress) : 0}%` }}
                    />
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#5d6676] dark:text-[#a3adbd]" dir="ltr">
                    {s.mastered}/{s.target} • {s.progress}٪
                  </div>
                  <div className="text-[10px] text-[#8b93a3] dark:text-[#7d8799]">بانک: {s.total}</div>
                </div>
                {/* خط اتصال به ایستگاه بعدی */}
                {!isLast && (
                  <div
                    className={`flex-1 h-1 rounded-full mt-6 md:mt-7 ${
                      s.completed
                        ? 'bg-emerald-400'
                        : s.partial
                          ? 'bg-emerald-200 dark:bg-emerald-900'
                          : 'bg-slate-200 dark:bg-slate-700'
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* اطلاعات ایستگاه هدف */}
      <div className="rounded-xl border border-[#1f5fbf]/30 dark:border-[#7fb0ff]/30 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 p-3 space-y-1.5">
        <div className="flex items-center justify-between">
          <b className="text-sm">
            {focusSt?.icon} {map.focus}: {focusSt?.title}
          </b>
          {focusSt && focusSt.accuracy > 0 && (
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
              دقت ۳۰ روز: {focusSt.accuracy}٪
            </span>
          )}
        </div>
        {map.remaining > 0 ? (
          <p className="text-xs text-[#5d6676] dark:text-[#a3adbd]">
            برای تکمیل {map.focus}، {map.remaining} واژهٔ دیگر باید مسلط شود.
            {map.etaState !== 'done' && ` ${etaText()}`}
          </p>
        ) : (
          <p className="text-xs text-[#5d6676] dark:text-[#a3adbd]">🎉 این ایستگاه به هدفش رسیده است.</p>
        )}
        {map.toAdd > 0 && (
          <p className="text-xs text-amber-700 dark:text-amber-300">
            در بانک فقط {focusSt?.total} واژهٔ {map.focus} داری؛ حداقل {map.toAdd} واژهٔ جدید از این سطح اضافه کن تا رسیدن به هدف ممکن شود.
          </p>
        )}
        {map.unleveled > 0 && (
          <p className="text-xs text-[#5d6676] dark:text-[#a3adbd]">
            ⚠️ {map.unleveled} واژه سطح (A1–C2) ندارد و در مسیر شمرده نمی‌شود.
          </p>
        )}
      </div>

      {/* توضیح */}
      <div className="text-xs text-[#5d6676] dark:text-[#a3adbd] flex items-start gap-1.5">
        <span>💡</span>
        <span>
          واژهٔ «مسلط» یعنی فاصلهٔ مرورش ۲۱ روز یا بیشتر باشد، دقتش حداقل ۷۵٪ باشد (از ۳ پاسخ به بالا) و لیچ نباشد. سطح‌ها مستقل‌اند؛ می‌توانی بدون تکمیل A1 در B1 پیش بروی.
        </span>
      </div>
    </div>
  );
};
