import React from 'react';
import { SORT_LABELS } from '../utils/wordSort';

interface Props<T extends string> {
  value: T;
  onChange: (v: T) => void;
  /** ترتیب گزینه‌ها؛ label فقط وقتی مقدار داخلی با کلید عنوان فرق دارد */
  options: (T | { value: T; label: keyof typeof SORT_LABELS })[];
  className?: string;
}

/** تنها فهرست مرتب‌سازی برنامه. */
export function SortSelect<T extends string>({ value, onChange, options, className = '' }: Props<T>) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value as T)}
      aria-label="مرتب‌سازی"
      className={`w-full min-w-0 bg-card dark:bg-sunken border border-line rounded-xl px-2 py-2 text-xs outline-none focus:border-primary ${className}`}
    >
      {options.map(o => {
        const v = typeof o === 'string' ? o : o.value;
        const key = (typeof o === 'string' ? o : o.label) as keyof typeof SORT_LABELS;
        return <option key={v} value={v}>{SORT_LABELS[key]}</option>;
      })}
    </select>
  );
}
