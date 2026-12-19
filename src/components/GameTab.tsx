/**
 * GameTab.tsx — تب «🎮 بازی» آخرِ هر تمرین گرامر
 *
 * هر تمرین گرامر (آموزش / تمرین / جدول / جستجو …) یک تب آخر دارد که بازی‌های ذخیره‌شدهٔ همان تمرین را نشان می‌دهد
 * (همان ذخیره، جستجو و حذفِ «بازی و گرامر»؛ پنجرهٔ 🎮 جلوی هر تب گرامر هم همین را باز می‌کند).
 *
 * طرز کار:
 *   • GramPanel دور هر تمرین در لایهٔ keep-alive App می‌آید و تب (leaf) آن تمرین را از روی mode پیدا می‌کند.
 *   • تمرینی که نوار تب دارد، <GameTabButton/> را آخر نوارش می‌گذارد و <GameTabPanel/> را وقتی فعال است نشان می‌دهد.
 *   • تمرینی که نوار تب ندارد، خودکار یک نوار دوتایی «آموزش و تمرین | 🎮 بازی» بالایش می‌گیرد.
 *   تمرین‌های آیندهٔ گرامر هم فقط با قرار گرفتن در GramPanel همین تب را می‌گیرند.
 */
import React, { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ExerciseHeader } from './ExerciseHeader';
import { findLeafByMode, type GramLeaf } from '../data/grammarCategories';
import GrammarGamesModal from './GrammarGamesModal';

interface Ctx { leaf: GramLeaf; markBar: () => void }
const GameTabCtx = createContext<Ctx | null>(null);


/* ───────────── سربرگ تمرین: «فلش برگشت» و «پرینتر» ─────────────
 * هر تمرین گرامر فقط یک سربرگ دارد (در GramPanel). تمرین‌هایی که صفحهٔ شروع (تنظیمات) و اجرای جداگانه دارند،
 * با useGramHeader حالتِ خودشان را به سربرگ اعلام می‌کنند:
 *   • back  : وقتی تمرین در حال اجراست (یا نتیجه نشان می‌دهد) → برگشت به صفحهٔ شروع/تنظیمات همان تمرین.
 *             اگر ثبت نشده باشد (یعنی روی صفحهٔ شروع هستیم) فلش، کاربر را به لیست اصلی تب گرامر برمی‌گرداند.
 *   • print : وقتی تمرین در حال اجراست → آیکون پرینتر کنار راهنما (به‌جای دکمهٔ چاپِ پایین صفحه).
 * چند کامپوننت می‌توانند هم‌زمان ثبت کنند؛ آخرین ثبتِ فعال برنده است. */
export interface GramHeaderSpec { back?: (() => void) | null; print?: (() => void) | null }
interface HdrCtx { set: (id: string, spec: GramHeaderSpec | null) => void }
const GramHeaderCtx = createContext<HdrCtx | null>(null);

/** true اگر کامپوننت داخل GramPanel است (یعنی سربرگ مشترک وجود دارد) */
export function useGramHeader(spec: GramHeaderSpec): boolean {
  const c = useContext(GramHeaderCtx);
  const id = useId();
  const ref = useRef(spec);
  ref.current = spec;
  const hasBack = !!spec.back;
  const hasPrint = !!spec.print;
  useEffect(() => {
    if (!c || (!hasBack && !hasPrint)) return;
    c.set(id, {
      back: hasBack ? () => ref.current.back?.() : null,
      print: hasPrint ? () => ref.current.print?.() : null,
    });
    return () => c.set(id, null);
  }, [c, id, hasBack, hasPrint]);
  return !!c;
}

const tabCls = (on: boolean) => `py-2.5 rounded-xl text-xs font-bold ${on ? 'bg-primary-solid text-white shadow-md' : 'bg-slate-100 dark:bg-slate-800 text-muted'}`;

/** دکمهٔ تب بازی — آخر نوار تب‌های یک تمرین (اگر تمرین داخل GramPanel/Provider نباشد چیزی نشان نمی‌دهد) */
export const GameTabButton: React.FC<{ active: boolean; onClick: () => void; className?: string }> = ({ active, onClick, className }) => {
  const c = useContext(GameTabCtx);
  useEffect(() => { c?.markBar(); }, [c]);
  if (!c) return null;
  return <button type="button" onClick={onClick} className={className ?? tabCls(active)}>🎮 بازی</button>;
};

/** محتوای تب بازی (فهرست بازی‌های ذخیره‌شده + جستجوی جدید) */
export const GameTabPanel: React.FC = () => {
  const c = useContext(GameTabCtx);
  if (!c) return null;
  return <GrammarGamesModal inline leaf={c.leaf} onClose={() => undefined} />;
};

/** برای کامپوننت‌هایی که خارج از GramPanel رندر می‌شوند (مثلاً GramStart در ExercisesView) */
export const GameTabProvider: React.FC<{ mode: string; vTab?: string; onBar?: () => void; children: React.ReactNode }> = ({ mode, vTab, onBar, children }) => {
  const leaf = useMemo(() => findLeafByMode(mode, vTab)?.leaf ?? null, [mode, vTab]);
  const value = useMemo(() => (leaf ? { leaf, markBar: onBar ?? (() => undefined) } : null), [leaf, onBar]);
  return <GameTabCtx.Provider value={value}>{children}</GameTabCtx.Provider>;
};

/** پوستهٔ هر تمرین گرامر در لایهٔ keep-alive */
export const GramPanel: React.FC<{ mode: string; vTab?: string; active: boolean; onClose?: () => void; onHelp?: (topic: string) => void; extra?: React.ReactNode; children: React.ReactNode }> = ({ mode, vTab, active, onClose, onHelp, extra, children }) => {
  const [hasBar, setHasBar] = useState(false);
  const [gameOn, setGameOn] = useState(false);
  const [hdr, setHdr] = useState<[string, GramHeaderSpec][]>([]);
  const setHdrEntry = useCallback((id: string, spec: GramHeaderSpec | null) => {
    setHdr(prev => { const rest = prev.filter(e => e[0] !== id); return spec ? [...rest, [id, spec]] : rest; });
  }, []);
  const hdrCtx = useMemo<HdrCtx>(() => ({ set: setHdrEntry }), [setHdrEntry]);
  const leaf = useMemo(() => findLeafByMode(mode, vTab)?.leaf ?? null, [mode, vTab]);
  const value = useMemo(() => (leaf ? { leaf, markBar: () => setHasBar(true) } : null), [leaf]);
  // نوار جایگزین فقط برای تمرینی که خودش نوار تب ندارد
  const fallback = !!leaf && !hasBar;
  // آخرین ثبتِ فعال برنده است
  const back = [...hdr].reverse().find(e => e[1].back)?.[1].back ?? null;
  const print = [...hdr].reverse().find(e => e[1].print)?.[1].print ?? null;
  // بازگشت از بازی (تب 🎮) به آموزش و تمرین؛ بعد از آن به لیست اصلی
  const onBack = fallback && gameOn ? () => setGameOn(false) : (back ?? onClose);
  return (
    <div className={active ? '' : 'hidden'}>
      <GramHeaderCtx.Provider value={hdrCtx}>
      <GameTabCtx.Provider value={value}>
        {leaf && <ExerciseHeader title={leaf.fa} onBack={onBack} onPrint={print ?? undefined} onHelp={onHelp ? () => onHelp(mode) : undefined} trailing={extra} />}
        {fallback && (
          <div className="bg-card border border-line rounded-2xl p-1.5 grid grid-cols-2 gap-1.5 mb-3 text-right max-w-2xl mx-auto">
            <button type="button" onClick={() => setGameOn(false)} className={tabCls(!gameOn)}>📖 آموزش و تمرین</button>
            <button type="button" onClick={() => setGameOn(true)} className={tabCls(gameOn)}>🎮 بازی</button>
          </div>
        )}
        <div className={fallback && gameOn ? 'hidden' : ''}>{children}</div>
        {fallback && gameOn && <GameTabPanel />}
      </GameTabCtx.Provider>
      </GramHeaderCtx.Provider>
    </div>
  );
};
