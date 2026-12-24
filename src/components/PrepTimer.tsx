import React, { useEffect, useState } from 'react';
import type { PrepAlarm } from '../utils/prepAlarm';

export const PrepTimer: React.FC<{ alarm: PrepAlarm }> = ({ alarm }) => {
  const [now, setNow] = useState(Date.now());
  const [sound, setSound] = useState(true);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    void alarm.ok.then(setSound);
    return () => { clearInterval(t); alarm.stop(); };
  }, [alarm]);
  const s = Math.max(0, Math.ceil((alarm.end - now) / 1000));
  return (
    <div className="sticky top-2 z-10 mx-auto w-fit rounded-3xl border-4 border-amber-300 bg-amber-50 text-amber-800 px-8 py-4 text-center shadow-lg">
      <div className="text-6xl font-black font-mono" dir="ltr">{String(Math.floor(s / 60)).padStart(2, '0')}:{String(s % 60).padStart(2, '0')}</div>
      <div className="text-xs font-bold">{s ? 'زمان آماده‌سازی' : '⏰ وقت تمام شد'}</div>
      {!sound && <div className="text-xs text-rose-700">مرورگر صدا را مسدود کرد؛ آلارم پخش نمی‌شود.</div>}
    </div>
  );
};
