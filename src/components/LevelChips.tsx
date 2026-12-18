import React, { useState } from 'react';
import { chip } from './ui';

export const LEVEL_LIST = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/** سطح انتخابی هر تمرین ('' = همه)، در همین دستگاه ذخیره می‌ماند */
export const useLevel = (key: string): [string, (v: string) => void] => {
  const [lvl, set] = useState(() => { try { return localStorage.getItem(key) || ''; } catch { return ''; } });
  return [lvl, (v: string) => { set(v); try { localStorage.setItem(key, v); } catch { /* ignore */ } }];
};

interface Props {
  value: string;
  onChange: (v: string) => void;
  levels?: readonly string[];
  /** گزینهٔ «همه» با مقدار '' */
  all?: boolean;
  /** عنوان بالای چیپ‌ها؛ false = بدون عنوان */
  label?: string | false;
  /** گزینه‌های اضافه مثل «بدون سطح» */
  extra?: { value: string; label: string }[];
  /** همه در یک خط با عرض برابر */
  grid?: boolean;
  disabled?: boolean;
}

/** تنها کامپوننت انتخاب سطح در کل پروژه. */
export const LevelChips: React.FC<Props> = ({ value, onChange, levels = LEVEL_LIST, all = true, label = 'سطح', extra = [], grid, disabled }) => {
  const options = [
    ...(all ? [{ value: '', label: 'همه' }] : []),
    ...levels.map(l => ({ value: l, label: l })),
    ...extra,
  ];
  // حالت grid = «خطی»: برچسب و همهٔ چیپ‌ها در یک ردیف، بدون شکستن خط و با عرض برابر
  if (grid) {
    return (
      <div className={`flex items-center gap-2 ${disabled ? 'opacity-45 pointer-events-none' : ''}`}>
        {label && <div className="shrink-0 text-2xs font-bold text-muted">{label}</div>}
        <div className="flex flex-1 min-w-0 flex-nowrap gap-1">
          {options.map(o => (
            <button key={o.value} type="button" disabled={disabled} onClick={() => onChange(o.value)} aria-pressed={value === o.value}
              className={`${chip(value === o.value)} !shrink flex-1 min-w-0 !px-0.5 !py-2 text-center text-[11px] sm:text-xs overflow-hidden text-ellipsis`}>
              {o.label}
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className={`space-y-1.5 ${disabled ? 'opacity-45 pointer-events-none' : ''}`}>
      {label && <div className="text-2xs font-bold text-muted">{label}</div>}
      <div className="flex gap-1.5 flex-wrap">
        {options.map(o => (
          <button key={o.value} type="button" disabled={disabled} onClick={() => onChange(o.value)} aria-pressed={value === o.value}
            className={chip(value === o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
};
