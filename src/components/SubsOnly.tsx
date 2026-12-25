import React, { useState } from 'react';

const KEY = 'wb_video_subs_only';
export const useSubsOnly = () => {
  const [on, set] = useState(() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } });
  return [on, (v: boolean) => { set(v); try { localStorage.setItem(KEY, v ? '1' : ''); } catch { /* حافظه پر */ } }] as const;
};

export const SubsOnly: React.FC<{ on: boolean; onChange: (v: boolean) => void }> = ({ on, onChange }) => (
  <label dir="rtl" className="flex items-center gap-2 text-xs font-bold cursor-pointer">
    <input type="checkbox" checked={on} onChange={e => onChange(e.target.checked)} className="w-5 h-5 shrink-0" />
    فقط زیرنویس‌دارها
  </label>
);
