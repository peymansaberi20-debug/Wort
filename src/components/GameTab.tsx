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
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { X, HelpCircle } from 'lucide-react';
import { findLeafByMode, GRAM_CATEGORIES, type GramLeaf } from '../data/grammarCategories';
import { IconBtn } from './IconBtn';
import GrammarGamesModal from './GrammarGamesModal';

interface Ctx { leaf: GramLeaf; markBar: () => void }
const GameTabCtx = createContext<Ctx | null>(null);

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
export const GramPanel: React.FC<{ mode: string; vTab?: string; active: boolean; onClose?: () => void; onHelp?: (topic: string) => void; children: React.ReactNode }> = ({ mode, vTab, active, onClose, onHelp, children }) => {
  const [hasBar, setHasBar] = useState(false);
  const [gameOn, setGameOn] = useState(false);
  const leaf = useMemo(() => findLeafByMode(mode, vTab)?.leaf ?? null, [mode, vTab]);
  const value = useMemo(() => (leaf ? { leaf, markBar: () => setHasBar(true) } : null), [leaf]);
  const icon = useMemo(() => GRAM_CATEGORIES.find(c => c.groups.some(g => g.tabs.some(t => t.id === leaf?.id)))?.icon || '📘', [leaf]);
  // نوار جایگزین فقط برای تمرینی که خودش نوار تب ندارد
  const fallback = !!leaf && !hasBar;
  return (
    <div className={active ? '' : 'hidden'}>
      <GameTabCtx.Provider value={value}>
        {/* هدر یکدست همهٔ تمرین‌های گرامر: آیکون + عنوان | راهنما + ضربدر قرمز */}
        {leaf && (
          <div className="bg-card border border-line rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2 shadow-sm mb-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-lg flex-shrink-0">{icon}</span>
              <h3 className="font-extrabold text-sm md:text-base text-slate-900 dark:text-slate-100 break-words">{leaf.fa}</h3>
            </div>
            <div className="flex items-center gap-2" dir="ltr">
              {onClose && <IconBtn onClick={onClose} title="بستن"><X size={18} className="text-red-500" /></IconBtn>}
              {onHelp && <IconBtn onClick={() => onHelp(mode)} title="راهنمای این تمرین"><HelpCircle size={18} className="text-primary" /></IconBtn>}
            </div>
          </div>
        )}
        {fallback && (
          <div className="bg-card border border-line rounded-2xl p-1.5 grid grid-cols-2 gap-1.5 mb-3 text-right max-w-2xl mx-auto">
            <button type="button" onClick={() => setGameOn(false)} className={tabCls(!gameOn)}>📖 آموزش و تمرین</button>
            <button type="button" onClick={() => setGameOn(true)} className={tabCls(gameOn)}>🎮 بازی</button>
          </div>
        )}
        <div className={fallback && gameOn ? 'hidden' : ''}>{children}</div>
        {fallback && gameOn && <GameTabPanel />}
      </GameTabCtx.Provider>
    </div>
  );
};
