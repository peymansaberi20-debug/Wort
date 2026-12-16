import React, { useState } from 'react';

export const LEVEL_LIST = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/** سطح انتخابی هر تمرین ('' = همه)، در همین دستگاه ذخیره می‌ماند */
export const useLevel = (key: string): [string, (v: string) => void] => {
  const [lvl, set] = useState(() => { try { return localStorage.getItem(key) || ''; } catch { return ''; } });
  return [lvl, (v: string) => { set(v); try { localStorage.setItem(key, v); } catch { /* ignore */ } }];
};

export const LevelChips: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) => (
  <div className="space-y-1.5">
    <div className="text-2xs font-bold text-muted">سطح</div>
    <div className="flex gap-1.5 flex-wrap">
      {['', ...LEVEL_LIST].map(l => (
        <button key={l} onClick={() => onChange(l)} aria-pressed={value === l}
          className={`px-3 py-1.5 rounded-full text-xs font-bold border ${value === l ? 'bg-primary-solid text-white border-primary' : 'bg-card dark:bg-sunken border-line text-ink'}`}>
          {l || 'همه'}
        </button>
      ))}
    </div>
  </div>
);
