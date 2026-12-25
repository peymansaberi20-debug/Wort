/**
 * NavCrumbs — مسیر باریک و کلیک‌پذیر زیر سربرگ (هم‌شکل مسیر تب گرامر). آخرین بخش، صفحهٔ فعلی است.
 */
import React from 'react';

export interface Crumb { label: string; onClick: () => void }

const CLS = 'min-h-[2rem] px-1 !border-0 !bg-transparent !shadow-none whitespace-nowrap';

export const NavCrumbs: React.FC<{ items: Crumb[]; ariaLabel?: string }> = ({ items, ariaLabel = 'مسیر' }) => (
  <nav aria-label={ariaLabel} dir="ltr" className="sticky top-16 md:top-[4.5rem] z-20 bg-page -mx-2 px-2 -mt-3 border-b border-line flex items-center gap-1 overflow-x-auto [scrollbar-width:none] text-xs text-muted">
    {items.map((c, i) => {
      const last = i === items.length - 1;
      return (
        <React.Fragment key={c.label}>
          {i > 0 && <span aria-hidden="true">›</span>}
          <button type="button" data-no-ico aria-current={last ? 'page' : undefined} className={last ? `${CLS} font-bold text-ink` : CLS} onClick={c.onClick}>{c.label}</button>
        </React.Fragment>
      );
    })}
  </nav>
);
