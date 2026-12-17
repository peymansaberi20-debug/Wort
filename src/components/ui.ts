/** کلاس‌های ظاهری مشترک — مطابق DESIGN_SYSTEM.md (کارت/دکمه/ورودی: rounded-xl ، چیپ: rounded-lg) */
export const cardBase = 'bg-card border border-line';
export const card = `${cardBase} rounded-xl p-4 shadow-sm`;
export const cardStack = `${card} space-y-3`;

export const inp = 'w-full bg-slate-50 dark:bg-sunken border border-line rounded-xl px-3 py-2 text-sm outline-none focus:border-primary';

export const btnPrimary = 'rounded-xl px-3 py-2.5 text-xs font-bold bg-primary-solid text-white disabled:opacity-50';

export const chip = (on: boolean): string =>
  `shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap border transition ${
    on ? 'bg-primary-solid text-white border-primary' : 'bg-card dark:bg-sunken border-line text-ink'
  }`;
