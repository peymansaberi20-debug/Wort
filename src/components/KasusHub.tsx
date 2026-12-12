/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * KasusHub.tsx — تب‌های حالت‌های دستوری (Nominativ، Akkusativ، Dativ، Genitiv).
 * فعلاً خالی است؛ هر وقت آموزش/تمرین آماده شد، همین‌جا به هر تب وصل می‌شود.
 */
import React from 'react';
import { KASUS_BY_MODE } from '../data/kasusData';

interface Props { mode: string }

export const KasusHub: React.FC<Props> = ({ mode }) => {
  const topic = KASUS_BY_MODE[mode];
  if (!topic) return null;
  return (
    <div dir="rtl" className="space-y-3 text-right">
      <div className="bg-card border border-line rounded-xl p-3 shadow-sm flex items-center gap-2.5">
        <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-lg flex-shrink-0">{topic.icon}</span>
        <div className="min-w-0 flex-1">
          <b className="text-sm font-bold block leading-snug" dir="ltr">{topic.label} <span dir="rtl">— {topic.fa}</span></b>
          <span className="text-2xs leading-5 text-muted block mt-0.5">{topic.desc}</span>
        </div>
      </div>
      <div className="bg-card border border-line rounded-xl p-4 text-center text-sm text-muted">
        هنوز آموزش یا تمرینی برای این تب اضافه نشده است.
      </div>
    </div>
  );
};
