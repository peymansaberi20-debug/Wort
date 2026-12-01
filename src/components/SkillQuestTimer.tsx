/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * SkillQuestTimer.tsx — شمارندهٔ «دقیقهٔ فعالِ واقعی» برای چالش‌های روزانهٔ نوشتن / شنیدن / گفتار
 *
 * هیچ چیزی روی صفحه نشان نمی‌دهد. فقط وقتی کنار تمرین مربوط (Schreiben، Hören، Sprechen) سوار می‌شود:
 *  - هر ۵ ثانیه، اگر صفحه پیدا باشد و کاربر اخیراً کاری کرده باشد (لمس، تایپ، اسکرول)،
 *    ثانیه‌های فعال امروز در همان مهارت زیاد می‌شود (wb_skill_time_v1)؛
 *  - اگر چالش امروز از همین نوع است، پیشرفتش به‌روز می‌شود و با کامل‌شدن پیام تبریک می‌آید.
 * زمان بی‌حرکتی بیش از حد (مثلاً بیرون‌رفتن از برنامه) شمرده نمی‌شود:
 *   نوشتن ۹۰ ثانیه، شنیدن ۴ دقیقه (چون گوش‌دادن بدون لمس است)، گفتار ۳ دقیقه.
 */
import React, { useEffect, useRef } from 'react';
import { SKILL_MINUTES, SkillKind, addSkillSeconds, loadDailyQuest, setSkillQuestProgress } from '../utils/dailyQuest';

const IDLE_SEC: Record<SkillKind, number> = { writing: 90, listening: 240, speaking: 180 };
const EVENTS = ['pointerdown', 'keydown', 'touchstart', 'scroll', 'input', 'click'] as const;

interface SkillQuestTimerProps {
  kind: SkillKind;
  onShowToast?: (msg: string, isErr?: boolean) => void;
}

export const SkillQuestTimer: React.FC<SkillQuestTimerProps> = ({ kind, onShowToast }) => {
  const lastActive = useRef(Date.now());
  const lastTick = useRef(Date.now());
  const toastRef = useRef(onShowToast);
  toastRef.current = onShowToast;

  useEffect(() => {
    const touch = () => { lastActive.current = Date.now(); };
    EVENTS.forEach(e => window.addEventListener(e, touch, { passive: true, capture: true }));

    const id = window.setInterval(() => {
      const now = Date.now();
      const dt = Math.min(10, (now - lastTick.current) / 1000); // ثانیه‌های واقعی از تیک قبل (با سقف)
      lastTick.current = now;
      if (document.visibilityState !== 'visible') return;
      if ((now - lastActive.current) / 1000 > IDLE_SEC[kind]) return;

      const total = addSkillSeconds(kind, dt);
      const before = loadDailyQuest();
      if (!before || before.kind !== kind || before.completed) return;
      const after = setSkillQuestProgress(kind, Math.floor(total / 60));
      if (after && after.completed && !before.completed) {
        toastRef.current?.(`🎉 چالش امروز کامل شد! (${SKILL_MINUTES[kind]} دقیقه)`);
      }
    }, 5000);

    return () => {
      window.clearInterval(id);
      EVENTS.forEach(e => window.removeEventListener(e, touch, { capture: true } as any));
    };
  }, [kind]);

  return null;
};
