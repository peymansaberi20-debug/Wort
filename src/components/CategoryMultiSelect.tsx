import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';

interface Option { value: string; label: string; count: number; }

interface Props {
  total: number;
  options: Option[];
  /** empty set = all words */
  selected: Set<string>;
  onChange: (next: Set<string>) => void;
}

/** فهرست آبشاری چندانتخابی که روی پنجره شناور می‌شود (چیدمان صفحه جابه‌جا نمی‌شود) */
export const CategoryMultiSelect: React.FC<Props> = ({ total, options, selected, onChange }) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<React.CSSProperties>({});
  const btnRef = useRef<HTMLButtonElement>(null);

  // portal + fixed: the parent card has overflow-hidden and would clip the list
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const r = btnRef.current?.getBoundingClientRect();
      if (!r) return;
      const below = window.innerHeight - r.bottom - 12;
      const above = r.top - 12;
      const up = below < 220 && above > below;
      setPos({
        left: r.left,
        width: r.width,
        maxHeight: Math.min(360, up ? above : below),
        ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }),
      });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const toggle = (value: string) => {
    const next = new Set(selected);
    if (next.has(value)) next.delete(value); else next.add(value);
    onChange(next);
  };

  const chosen = options.filter(o => selected.has(o.value));
  const summary = selected.size === 0
    ? `همهٔ واژه‌ها (${total} واژه)`
    : chosen.length === 1
      ? `${chosen[0].label} (${chosen[0].count} واژه)`
      : `${selected.size} دسته (${chosen.reduce((sum, o) => sum + o.count, 0)} واژه)`;

  const row = 'flex items-center gap-2 px-3 py-2.5 text-xs md:text-sm cursor-pointer border-b border-line last:border-b-0';

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between gap-2 bg-card border border-line rounded-xl px-3 py-2 text-xs md:text-sm text-right outline-none"
      >
        <span className="truncate">{summary}</span>
        <ChevronDown size={16} className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && createPortal(
        <>
          {/* tap outside closes the list without triggering anything underneath */}
          <div className="fixed inset-0 z-[90]" onClick={e => { e.stopPropagation(); setOpen(false); }} />
          <div
            dir="rtl"
            style={pos}
            onClick={e => e.stopPropagation()}
            className="fixed z-[91] overflow-y-auto overscroll-contain bg-card text-right border border-line rounded-xl shadow-lg"
          >
            <label className={`${row} font-bold`}>
              <input type="checkbox" className="w-4 h-4 accent-primary" checked={selected.size === 0} onChange={() => onChange(new Set())} />
              <span className="flex-1">همهٔ واژه‌ها</span>
              <span className="text-muted">{total}</span>
            </label>
            {options.map(o => (
              <label key={o.value} className={row}>
                <input type="checkbox" className="w-4 h-4 accent-primary" checked={selected.has(o.value)} onChange={() => toggle(o.value)} />
                <span dir="auto" className="flex-1 text-right">{o.label}</span>
                <span className="text-muted">{o.count}</span>
              </label>
            ))}
          </div>
        </>,
        document.body
      )}
    </>
  );
};
