import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { norm } from '../utils/text';

export interface CategoryOption { value: string; label: string; count?: number; group?: string; }

interface Props {
  options: CategoryOption[];
  total?: number;
  /** empty set = all words */
  selected?: Set<string>;
  onChange?: (next: Set<string>) => void;
  /** حالت تک‌انتخابی: انتخاب یک مورد پنجره را می‌بندد */
  single?: {
    value: string;
    onSelect: (value: string) => void;
    /** گزینه‌های ثابت بالای فهرست (خودکار، بدون دسته، دستهٔ جدید …) */
    extra?: { value: string; label: string }[];
  };
  /** متن ردیف «همه» و خلاصهٔ دکمه (پیش‌فرض: واژه‌ها) */
  unit?: string;
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}

/**
 * فهرست آبشاریِ چندانتخابیِ دسته‌ها که روی پنجره شناور می‌شود (چیدمان صفحه جابه‌جا نمی‌شود).
 * - جستجو در بالای پنجره؛ تیک‌های قبلی هنگام جستجوی بعدی حفظ می‌شوند
 * - «انتخاب همه» / «هیچ‌کدام» روی نتایجِ نمایش‌داده‌شده اعمال می‌شود
 *   (بدون جستجو یعنی همهٔ دسته‌ها)
 * - با prop `single` همان پنجره برای انتخاب تکی است
 * این تنها کامپوننتِ انتخاب دستهٔ واژگان در کل پروژه است.
 */
export const CategoryMultiSelect: React.FC<Props> = ({ total = 0, options, selected: multiSelected, onChange: multiChange, single, unit = 'واژه', placeholder = 'جستجوی دسته…', disabled, ariaLabel, className = '' }) => {
  const selected = multiSelected ?? new Set<string>();
  const onChange = multiChange ?? (() => {});
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [pos, setPos] = useState<React.CSSProperties>({});
  const btnRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // portal + fixed: the parent card has overflow-hidden and would clip the list
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const r = btnRef.current?.getBoundingClientRect();
      if (!r) return;
      const vh = window.visualViewport?.height ?? window.innerHeight;
      const below = vh - r.bottom - 12;
      const above = r.top - 12;
      const up = below < 260 && above > below;
      // روی گوشی دکمه باریک است؛ پنجره عریض‌تر می‌شود و از لبهٔ صفحه بیرون نمی‌زند
      const vw = window.visualViewport?.width ?? window.innerWidth;
      const width = Math.min(Math.max(r.width, 300), vw - 16);
      const left = Math.max(8, Math.min(r.right - width, vw - width - 8));
      setPos({
        left,
        width,
        maxHeight: Math.min(420, up ? above : below),
        ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }),
      });
    };
    place();
    window.addEventListener('resize', place);
    window.visualViewport?.addEventListener('resize', place);
    // فقط اسکرولِ بیرون از خودِ پنجره باید جای آن را به‌روز کند
    const onScroll = (e: Event) => {
      if ((e.target as HTMLElement | null)?.closest?.('[data-catms-panel]')) return;
      place();
    };
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('resize', place);
      window.visualViewport?.removeEventListener('resize', place);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  // باز شدن: جستجو خالی و مکان‌نما روی کادر جستجو
  useEffect(() => {
    if (!open) return;
    setQuery('');
    const t = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    // capture + stopPropagation: Escape فقط منو را می‌بندد، نه پنجرهٔ والد
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);

  const q = norm(query);
  const visible = useMemo(
    () => (q ? options.filter(o => norm(o.label).includes(q)) : options),
    [options, q]
  );

  const toggle = (value: string) => {
    const next = new Set(selected);
    if (next.has(value)) next.delete(value); else next.add(value);
    onChange(next);
  };

  // روی نتایجِ دیده‌شده کار می‌کند؛ انتخاب‌های بیرون از نتایج دست‌نخورده می‌مانند
  const selectAllVisible = () => {
    const next = new Set(selected);
    visible.forEach(o => next.add(o.value));
    onChange(next);
  };
  const clearVisible = () => {
    if (!q) { onChange(new Set()); return; }
    const next = new Set(selected);
    visible.forEach(o => next.delete(o.value));
    onChange(next);
  };

  const pick = (value: string) => { single?.onSelect(value); setOpen(false); };

  const chosen = options.filter(o => selected.has(o.value));
  const current = single
    ? single.extra?.find(e => e.value === single.value) ?? options.find(o => o.value === single.value)
    : undefined;
  const summary = single
    ? current?.label ?? (single.value || 'انتخاب دسته…')
    : selected.size === 0
    ? `همهٔ ${unit}‌ها (${total} ${unit})`
    : chosen.length === 1
      ? `${chosen[0].label} (${chosen[0].count} ${unit})`
      : `${selected.size} دسته (${chosen.reduce((sum, o) => sum + (o.count ?? 0), 0)} ${unit})`;

  const allVisibleChecked = visible.length > 0 && visible.every(o => selected.has(o.value));
  const anyVisibleChecked = visible.some(o => selected.has(o.value));
  const row = 'flex items-center gap-2 px-3 py-2.5 text-xs md:text-sm cursor-pointer border-b border-line last:border-b-0';
  const miniBtn = 'h-8 px-3 rounded-lg text-xs font-bold disabled:opacity-40';

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-expanded={open}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => setOpen(o => !o)}
        className={`w-full min-w-0 flex items-center justify-between gap-2 bg-card border border-line rounded-xl px-3 py-2 text-xs md:text-sm text-right outline-none disabled:opacity-50 ${className}`}
      >
        <span className="truncate">{summary}</span>
        <ChevronDown size={16} className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && createPortal(
        <>
          {/* tap outside closes the list without triggering anything underneath */}
          <div className="fixed inset-0 z-[2400]" onClick={e => { e.stopPropagation(); setOpen(false); }} />
          <div
            dir="rtl"
            data-catms-panel
            style={pos}
            onClick={e => e.stopPropagation()}
            className="fixed z-[2401] flex flex-col bg-card text-right border border-line rounded-xl shadow-lg overflow-hidden"
          >
            {/* بالای پنجره: جستجو + انتخاب همه / هیچ‌کدام (ثابت، با اسکرول فهرست جابه‌جا نمی‌شود) */}
            <div className="shrink-0 p-2 space-y-2 border-b border-line bg-card">
              <div className="relative">
                <Search size={15} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder={placeholder}
                  aria-label={placeholder}
                  enterKeyHint="search"
                  autoComplete="off"
                  className="w-full bg-sunken dark:bg-slate-800/60 border border-line rounded-lg pr-8 pl-8 py-2 text-sm outline-none focus:border-primary"
                  style={{ fontSize: 16 }}
                />
                {query && (
                  <button
                    type="button"
                    aria-label="پاک کردن جستجو"
                    onClick={() => { setQuery(''); inputRef.current?.focus(); }}
                    className="absolute left-2 top-1/2 -translate-y-1/2 text-muted"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
              {!single && <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={selectAllVisible}
                  disabled={visible.length === 0 || allVisibleChecked}
                  className={`${miniBtn} bg-primary/10 text-primary`}
                >
                  ☑ انتخاب همه{q ? ' نتایج' : ''}
                </button>
                <button
                  type="button"
                  onClick={clearVisible}
                  disabled={q ? !anyVisibleChecked : selected.size === 0}
                  className={`${miniBtn} bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300`}
                >
                  ☐ هیچ‌کدام
                </button>
                <span className="ms-auto text-2xs text-muted">
                  {selected.size > 0 ? `${selected.size} انتخاب` : ''}
                </span>
                <button type="button" onClick={() => setOpen(false)} className={`${miniBtn} text-muted`}>تأیید</button>
              </div>}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {!q && !single && (
                <label className={`${row} font-bold`}>
                  <input type="checkbox" className="w-4 h-4 accent-primary" checked={selected.size === 0} onChange={() => onChange(new Set())} />
                  <span className="flex-1">همهٔ {unit}‌ها</span>
                  <span className="text-muted">{total}</span>
                </label>
              )}
              {single ? (
                <>
                  {!q && single.extra?.map(e => (
                    <button key={e.value} type="button" onClick={() => pick(e.value)} className={`${row} w-full font-bold`}>
                      <span className="flex-1 text-right">{e.label}</span>
                      {single.value === e.value && <Check size={15} className="text-primary" />}
                    </button>
                  ))}
                  {visible.map((o, i) => (
                    <React.Fragment key={o.value}>
                      {o.group && o.group !== visible[i - 1]?.group && (
                        <div className="px-3 py-1.5 text-2xs font-bold text-muted bg-sunken">{o.group}</div>
                      )}
                      <button type="button" onClick={() => pick(o.value)} className={`${row} w-full ${single.value === o.value ? 'bg-primary/10 font-bold' : ''}`}>
                        <span dir="auto" className="flex-1 text-right">{o.label}</span>
                        {single.value === o.value && <Check size={15} className="text-primary" />}
                        {o.count !== undefined && <span className="text-muted">{o.count}</span>}
                      </button>
                    </React.Fragment>
                  ))}
                </>
              ) : visible.map(o => (
                <label key={o.value} className={row}>
                  <input type="checkbox" className="w-4 h-4 accent-primary" checked={selected.has(o.value)} onChange={() => toggle(o.value)} />
                  <span dir="auto" className="flex-1 text-right">{o.label}</span>
                  <span className="text-muted">{o.count}</span>
                </label>
              ))}
              {visible.length === 0 && (
                <div className="px-3 py-6 text-center text-xs text-muted">دسته‌ای با این نام پیدا نشد.</div>
              )}
            </div>
          </div>
        </>,
        document.body
      )}
    </>
  );
};
