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
  return (
    <div className={`space-y-1.5 ${disabled ? 'opacity-45 pointer-events-none' : ''}`}>
      {label && <div className="text-2xs font-bold text-muted">{label}</div>}
      <div
        className={grid ? 'grid gap-1.5' : 'flex gap-1.5 flex-wrap'}
        style={grid ? { gridTemplateColumns: `repeat(${Math.min(options.length, 7)}, minmax(0, 1fr))` } : undefined}
      >
        {options.map(o => (
          <button key={o.value} type="button" disabled={disabled} onClick={() => onChange(o.value)} aria-pressed={value === o.value}
            className={`${chip(value === o.value)} ${grid ? '!px-1 !py-2 text-center' : ''}`}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
};
