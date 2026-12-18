import React, { useRef, useState } from 'react';

const GERMAN_KEYS = ['ä', 'ö', 'ü', 'ß'];

interface Props {
  value: string;
  onChange: (v: string) => void;
  /** کادر ورودی را می‌سازد؛ ref باید به همان input وصل شود */
  children: (ref: React.MutableRefObject<HTMLInputElement | null>) => React.ReactNode;
  className?: string;
}

/**
 * هر کادر تایپ آلمانی را در بر می‌گیرد و هنگام تمرکز، ردیف کلیدهای ä ö ü ß را زیرش نشان می‌دهد
 * (همان رفتار SearchInput، برای کادرهایی که قاب اختصاصی خودشان را دارند).
 */
export const GermanKeysField: React.FC<Props> = ({ value, onChange, children, className = '' }) => {
  const ref = useRef<HTMLInputElement | null>(null);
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
      {children(ref)}
      {focused && (
        <div className="flex gap-1.5" dir="ltr">
          {GERMAN_KEYS.map(ch => (
            <button
              key={ch}
              type="button"
              data-no-ico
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
