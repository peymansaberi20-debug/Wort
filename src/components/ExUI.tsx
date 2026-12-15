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
}> = ({ icon, title, desc, onClick, index = 0, tone = 'primary', last, className = '' }) => (
  <button
    type="button"
    onClick={onClick}
    style={{ '--d': `${Math.min(index, 10) * 45}ms` } as React.CSSProperties}
    className={`ex-rise group w-full text-right bg-card border rounded-xl p-3 flex items-center gap-3 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-primary active:translate-y-0 active:scale-[.985] ${last ? 'border-primary' : 'border-line'} ${className}`}
  >
    <span className={`w-11 h-11 rounded-xl flex items-center justify-center text-xl flex-shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6 ${TONES[tone]}`}>{icon}</span>
    <span className="min-w-0 flex-1 block">
      <b className="text-sm font-bold text-ink block leading-snug">{title}</b>
      {desc ? <span className="text-2xs leading-5 text-muted block mt-0.5">{desc}</span> : null}
    </span>
    {last && <span className="ex-ring text-2xs font-bold bg-primary-soft text-primary rounded-lg px-2 py-0.5 flex-shrink-0">آخرین</span>}
    <span className="text-subtle text-lg flex-shrink-0 transition-transform duration-200 group-hover:-translate-x-1">›</span>
  </button>
);

/** سرفصل یک گروه از تمرین‌ها */
export const ExSection: React.FC<{ label: string; count?: number; tone?: ExTone; children: React.ReactNode }> = ({ label, count, tone = 'primary', children }) => (
  <section className="space-y-2">
    <div className="flex items-center gap-2 px-1">
      <span className={`w-1.5 h-4 rounded-full ${tone === 'accent' ? 'bg-accent-solid' : 'bg-primary-solid'}`} />
      <h3 className="text-xs font-extrabold text-ink">{label}</h3>
      {count !== undefined && <span className="text-2xs font-bold text-muted bg-sunken rounded-lg px-2">{faNum(count)}</span>}
      <span className="flex-1 h-px bg-line" />
    </div>
    <div className="space-y-2">{children}</div>
  </section>
);

/** هیروی بالای هر تب */
export const ExHero: React.FC<{ icon: string; title: string; subtitle: string; chips?: string[] }> = ({ icon, title, subtitle, chips }) => (
  <div className="ex-rise ex-shimmer rounded-2xl p-4 text-white shadow-md bg-gradient-to-br from-primary-solid to-primary-strong">
    <span aria-hidden="true" className="ex-float absolute -top-5 -left-5 w-24 h-24 rounded-full bg-white/10" />
    <span aria-hidden="true" className="ex-float absolute -bottom-7 left-12 w-16 h-16 rounded-full bg-white/10" style={{ '--d': '1.4s' } as React.CSSProperties} />
    <div className="relative flex items-center gap-3">
      <span className="ex-float w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center text-3xl flex-shrink-0">{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="text-lg font-extrabold leading-tight" dir="ltr" style={{ textAlign: 'right' }}>{title}</div>
        <div className="text-xs text-white/85 mt-1 leading-5">{subtitle}</div>
        {chips && chips.length > 0 && (
          <div className="text-2xs mt-2 flex flex-wrap gap-1.5">
            {chips.map(c => <span key={c} className="bg-white/15 rounded-full px-2.5 py-0.5">{c}</span>)}
          </div>
        )}
      </div>
    </div>
  </div>
);

/** نوار «ادامه از همین‌جا» — چند تمرین آخر برای برگشت یک‌لمسی */
export const RecentBar: React.FC<{ items: { key: string; icon: string; title: string; onOpen: () => void }[] }> = ({ items }) => {
  if (items.length === 0) return null;
  return (
    <div className="ex-rise space-y-1.5">
      <div className="flex items-center gap-2 px-1">
        <span className="text-2xs font-extrabold text-muted">⏱ ادامه از همین‌جا</span>
        <span className="flex-1 h-px bg-line" />
      </div>
      <ScrollRow className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-0.5">
        {items.map((it, i) => (
          <button
            key={it.key}
            type="button"
            onClick={it.onOpen}
            className={`flex-shrink-0 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition active:scale-[.97] ${i === 0 ? 'bg-primary-solid text-white border-transparent shadow-md' : 'bg-card text-ink border-line hover:border-primary'}`}
          >
            <span className="text-base leading-none">{it.icon}</span>
            <span className="whitespace-nowrap">{it.title}</span>
          </button>
        ))}
      </ScrollRow>
    </div>
  );
};
