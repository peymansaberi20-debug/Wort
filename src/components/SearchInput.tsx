import React, { useRef, useState } from 'react';
import { Search, X } from 'lucide-react';

const GERMAN_KEYS = ['ä', 'ö', 'ü', 'ß'];

interface Props {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  /** کلاس قاب بیرونی */
  className?: string;
  inputRef?: React.MutableRefObject<HTMLInputElement | null>;
  autoFocus?: boolean;
  disabled?: boolean;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
}

/** تنها کادر جستجوی برنامه: آیکن، پاک‌کردن و کلیدهای ä ö ü ß (هنگام تمرکز روی کادر). */
export const SearchInput: React.FC<Props> = ({ value, onChange, placeholder = 'جستجو…', ariaLabel, className = '', inputRef, autoFocus, disabled, onKeyDown }) => {
  const own = useRef<HTMLInputElement | null>(null);
  const ref = inputRef ?? own;
  const [focused, setFocused] = useState(false);

  const insert = (ch: string) => {
    const el = ref.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    onChange(value.slice(0, start) + ch + value.slice(end));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(start + 1, start + 1); });
  };

  return (
    <div
      className={`min-w-0 space-y-1.5 ${className}`}
      onFocus={() => setFocused(true)}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setFocused(false); }}
    >
      <div className="relative">
        <Search size={16} aria-hidden="true" className="absolute right-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
        <input
          ref={ref}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          dir="auto"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          autoFocus={autoFocus}
          disabled={disabled}
          value={value}
          onChange={e => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          aria-label={ariaLabel ?? placeholder}
          className="w-full bg-card dark:bg-sunken border border-line rounded-xl pr-9 pl-9 py-2.5 text-base text-right text-ink outline-none focus:border-primary"
        />
        {value && !disabled && (
          <button
            type="button"
            data-no-ico
            aria-label="پاک کردن جستجو"
            onClick={() => { onChange(''); ref.current?.focus(); }}
            className="absolute left-1.5 top-1/2 -translate-y-1/2 p-1.5 text-muted"
          >
            <X size={16} />
          </button>
        )}
      </div>
      {focused && (
        <div className="flex gap-1.5" dir="ltr">
          {GERMAN_KEYS.map(ch => (
            <button
              key={ch}
              type="button"
              // preventDefault: تمرکز و کیبورد روی کادر می‌ماند
              onPointerDown={e => e.preventDefault()}
              onClick={() => insert(ch)}
              className="h-8 w-10 rounded-lg border border-line bg-card text-sm font-bold text-ink"
            >
              {ch}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
