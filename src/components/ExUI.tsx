import React, { useLayoutEffect, useRef } from 'react';

/**
 * ExUI — اجزای مشترک تب «تمرینات»: کارت تمرین، سرفصل بخش، هیروی هر تب،
 * ردیف افقی که آیتم فعال را وسط می‌آورد، و «حافظهٔ مسیر» (جای اسکرول + آخرین تمرین‌ها)
 * تا با برگشت از یک تمرین، کاربر همان‌جایی که بود بماند، نه ابتدای صفحه.
 */

export const faNum = (n: number): string => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

/* ───────────── حافظهٔ مسیر ───────────── */
const RET_KEY = 'wb_ex_return_v1';
const RECENT_KEY = 'wb_ex_recent_v1';
const RET_TTL = 60 * 60 * 1000;

export interface RecentEntry { k: 'mode' | 'leaf'; id: string; tab: string; ts: number }

/** هنگام باز کردن تمرین از منو: تب و جای اسکرول را نگه می‌داریم */
export const markReturn = (tab: string, y: number): void => {
  try { sessionStorage.setItem(RET_KEY, JSON.stringify({ tab, y: Math.max(0, Math.round(y)), ts: Date.now() })); } catch { /* ignore */ }
};
/** هنگام برگشت به منوی همان تب: جای ذخیره‌شده را می‌دهد و پاک می‌کند */
export const consumeReturn = (tab: string): number | null => {
  try {
    const v = JSON.parse(sessionStorage.getItem(RET_KEY) || 'null');
    if (!v || v.tab !== tab || Date.now() - v.ts > RET_TTL) return null;
    sessionStorage.removeItem(RET_KEY);
    return typeof v.y === 'number' ? v.y : null;
  } catch { return null; }
};
export const getRecent = (): RecentEntry[] => {
  try { const v = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
};
export const pushRecent = (e: Omit<RecentEntry, 'ts'>): void => {
  try {
    const rest = getRecent().filter(r => !(r.k === e.k && r.id === e.id));
    localStorage.setItem(RECENT_KEY, JSON.stringify([{ ...e, ts: Date.now() }, ...rest].slice(0, 6)));
  } catch { /* ignore */ }
};

/** آیتمِ data-active="true" را بدون اسکرول عمودی صفحه، وسط ردیف افقی می‌آورد (RTL و LTR) */
export const centerActive = (c: HTMLElement | null): void => {
  if (!c) return;
  const el = c.querySelector<HTMLElement>('[data-active="true"]');
  if (!el) return;
  const cr = c.getBoundingClientRect();
  const er = el.getBoundingClientRect();
  const delta = (er.left + er.width / 2) - (cr.left + cr.width / 2);
  if (Math.abs(delta) > 2) c.scrollLeft += delta;
};

export const ScrollRow: React.FC<{ className?: string; activeKey?: string | number | null; children: React.ReactNode }> = ({ className, activeKey, children }) => {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { centerActive(ref.current); }, [activeKey]);
  return <div ref={ref} className={className}>{children}</div>;
};

/* ───────────── کارت تمرین ───────────── */
export type ExTone = 'primary' | 'accent' | 'sunken';
const TONES: Record<ExTone, string> = {
  primary: 'bg-primary-soft text-primary',
  accent: 'bg-accent-soft text-accent',
  sunken: 'bg-sunken text-ink',
};

export const ExCard: React.FC<{
  icon: React.ReactNode; title: React.ReactNode; desc?: React.ReactNode;
  onClick: () => void; index?: number; tone?: ExTone; last?: boolean; className?: string;
}> = ({ icon, title, desc, onClick, last, className = '' }) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full text-right border-b border-line py-3.5 flex items-center gap-3 active:bg-sunken ${className}`}
  >
    <span className="w-7 text-center text-lg flex-shrink-0">{icon}</span>
    <span className="min-w-0 flex-1 block">
      <b className="text-sm font-bold text-ink block leading-snug">{title}</b>
      {desc ? <span className="text-xs leading-5 text-muted block mt-0.5">{desc}</span> : null}
    </span>
    {last && <span className="text-2xs font-bold text-primary flex-shrink-0">آخرین</span>}
    <span className="text-subtle text-lg flex-shrink-0">‹</span>
  </button>
);

/** سرفصل یک گروه از تمرین‌ها */
export const ExSection: React.FC<{ label: string; count?: number; tone?: ExTone; children: React.ReactNode }> = ({ label, count, children }) => (
  <section className="pt-2">
    <div className="flex items-baseline gap-2">
      <h3 className="text-lg font-extrabold text-ink">{label}</h3>
      {count !== undefined && <span className="text-sm text-muted">{faNum(count)}</span>}
    </div>
    <div>{children}</div>
  </section>
);

/** توضیح کوتاه بالای هر تب (نام تب در خود ردیف تب‌ها دیده می‌شود) */
export const ExHero: React.FC<{ icon: string; title: string; subtitle: string; chips?: string[] }> = ({ subtitle, chips }) => (
  <div>
    <p className="text-sm text-ink leading-6">{subtitle}</p>
    {chips && chips.length > 0 && (
      <p className="flex flex-wrap gap-x-4 text-xs text-muted mt-1">{chips.map(c => <span key={c}>{c}</span>)}</p>
    )}
  </div>
);
