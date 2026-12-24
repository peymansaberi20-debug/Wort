import React, { useLayoutEffect, useRef } from 'react';
import { tileSpan } from './tileSpan';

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
    className={`wb-tile w-full h-full min-h-[7.5rem] text-right p-3 flex flex-col justify-between gap-2 active:scale-[.98] ${className}`}
  >
    <span className="w-full flex items-center justify-between">
      <span className="text-xl">{icon}</span>
      {last && <span className="relative z-10 text-2xs font-bold bg-white/20 rounded-full px-2 py-0.5">آخرین</span>}
    </span>
    <span className="block">
      <b className="block text-sm font-extrabold leading-snug">{title}</b>
      {desc ? <span className="block text-2xs leading-4 text-white/85 mt-1 line-clamp-3">{desc}</span> : null}
    </span>
  </button>
);

/** شبکهٔ کاشی‌ها: اولی بزرگ، بقیه کوچک‌تر */
export const ExGrid: React.FC<{ big?: boolean; children: React.ReactNode }> = ({ big = true, children }) => {
  let items = React.Children.toArray(children);
  // اگر کارت‌ها داخل یک div باشند، خود کارت‌ها کاشی می‌شوند
  if (items.length === 1 && React.isValidElement<{ children?: React.ReactNode }>(items[0]) && items[0].type === 'div') items = React.Children.toArray(items[0].props.children);
  return (
    <div className="wb-tiles">
      {items.map((c, i) => <div key={i} style={{ '--span': tileSpan(i, items.length, big) } as React.CSSProperties}>{c}</div>)}
    </div>
  );
};

/** سرفصل یک گروه از تمرین‌ها + شبکهٔ کاشی‌ها */
export const ExSection: React.FC<{ label: string; count?: number; tone?: ExTone; big?: boolean; children: React.ReactNode }> = ({ label, count, big, children }) => (
  <section className="pt-2 space-y-2">
    <div className="flex items-baseline gap-2">
      <h3 className="text-lg font-extrabold text-ink">{label}</h3>
      {count !== undefined && <span className="text-sm text-muted">{faNum(count)}</span>}
    </div>
    <ExGrid big={big}>{children}</ExGrid>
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
