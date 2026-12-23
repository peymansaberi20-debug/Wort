/**
 * NavSheet.tsx — منوی درختی در گوشی: پنل کشویی از پایین (Bottom Sheet).
 *  • ردیف دارای زیرشاخه: باز/بسته می‌شود؛ ردیف آخر: همان بخش باز و پنل بسته می‌شود
 *  • بستن: کشیدن به پایین، لمس بیرون، دکمهٔ ✕ یا «برگشت» گوشی
 *  • مسیر بخشی که در آن هستی از قبل باز و رنگی است
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ListTree, X, CornerDownLeft } from 'lucide-react';
import { getNavTree, type NavAction, type NavNode } from '../data/navTree';
import { ancestors, loadLast, LastBadge, BRANCH_LINE, levelCls, useActiveKey, type NavTreeProps } from './NavTree';

interface Props extends NavTreeProps {
  /** کلید ریشه‌ای که باز شده ('prac' …) */
  rootKey: string;
  /** بستن بدون رفتن به جایی */
  onClose: () => void;
  onPick: (action: NavAction) => void;
}

export const NavSheet: React.FC<Props> = ({ rootKey, onClose, onPick, ...loc }) => {
  const tree = useMemo(getNavTree, []);
  const activeKey = useActiveKey(tree, loc);
  const root = tree.find(n => n.key === rootKey);
  const [all, setAll] = useState(!root?.children);
  const last = loadLast();
  const [open, setOpen] = useState<Set<string>>(() => new Set(ancestors(activeKey).concat(activeKey, ancestors(last[rootKey] || ''))));
  const [shown, setShown] = useState(false);
  const [drag, setDrag] = useState(0);
  const startY = useRef<number | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const raf = requestAnimationFrame(() => setShown(true));
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sheetRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current(); };
    const wide = window.matchMedia('(min-width: 768px)');
    const onWide = () => { if (wide.matches) closeRef.current(); };
    window.addEventListener('keydown', onKey);
    wide.addEventListener('change', onWide);
    return () => {
      cancelAnimationFrame(raf);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      wide.removeEventListener('change', onWide);
    };
  }, []);

  // بخش فعال همان اول داخل پنل دیده شود
  useLayoutEffect(() => {
    const box = scrollRef.current;
    const el = box?.querySelector<HTMLElement>('[data-nav-last="true"]') || box?.querySelector<HTMLElement>('[data-nav-active="true"]');
    if (box && el && el.offsetTop > box.clientHeight - 60) box.scrollTop = el.offsetTop - box.clientHeight / 3;
  }, [all]);

  const toggle = (key: string) => setOpen(prev => {
    const n = new Set(prev);
    if (n.has(key)) n.delete(key); else n.add(key);
    return n;
  });

  const rowCls = (isBranch: boolean, selected: boolean, isActive: boolean, level: number) =>
    `w-full min-h-11 flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-right transition active:scale-[.99] ${isBranch ? BRANCH_LINE : ''} ${isActive
      ? 'bg-primary-solid text-white shadow-sm'
      : `${levelCls(level)} ${selected ? 'text-primary' : 'text-ink'}`}`;

  /** ردیف «باز کردن خودِ این بخش» برای شاخه‌هایی که صفحهٔ خودشان را دارند */
  const openPageRow = (node: NavNode, level: number) => (
    <li key={`${node.key}:open`}>
      <button type="button" onClick={() => onPick(node.action)} className={`w-full min-h-11 flex items-center gap-2.5 rounded-xl px-2.5 text-right text-xs font-bold text-primary ${levelCls(level)}`}>
        <span className="w-6 flex justify-center"><CornerDownLeft size={15} /></span>
        <span>رفتن به صفحهٔ <bdi>{node.label}</bdi></span>
      </button>
    </li>
  );

  const renderNode = (node: NavNode, depth: number) => {
    const isOpen = !!node.children && open.has(node.key);
    const isActive = node.key === activeKey;
    const onPath = !isActive && activeKey.startsWith(node.key + '/');
    const isLast = !node.children && last[node.key.split('/')[0]] === node.key;
    // فقط بخش‌های تمرین (تب‌ها و دسته/گروه‌های گرامر) صفحهٔ فهرست خودشان را دارند
    // وقتی فقط یک دسته نمایش داده می‌شود، ردیف‌هایش پلهٔ اول‌اند
    const level = depth + (all ? 0 : 1);
    const hasPage = node.action.tab === 'prac' && node.key !== 'prac';
    return (
      <li key={node.key}>
        <button
          type="button"
          data-nav-active={isActive}
          aria-current={isActive ? 'page' : undefined}
          aria-expanded={node.children ? isOpen : undefined}
          onClick={() => (node.children ? toggle(node.key) : onPick(node.action))}
          data-nav-last={isLast}
          className={rowCls(!!node.children, isOpen || isActive || onPath, isActive, level)}
        >
          {node.icon
            ? <span aria-hidden="true" className="flex-none w-6 text-center text-base">{node.icon}</span>
            : <span aria-hidden="true" className={`flex-none mx-[0.5625rem] h-1.5 w-1.5 rounded-full ${node.muted ? 'border border-current opacity-50' : 'bg-current opacity-60'}`} />}
          <span className={`min-w-0 flex-1 leading-6 ${depth === 0 ? 'text-sm font-bold' : 'text-sm font-medium'} ${node.muted && !isActive ? 'text-muted' : ''}`}>
            {node.ltr ? <bdi dir="ltr">{node.label}</bdi> : node.label}
          </span>
          {isLast && <LastBadge />}
          {node.children && <ChevronDown size={18} className={`flex-none opacity-70 transition-transform duration-200 motion-reduce:transition-none ${isOpen ? '' : 'rotate-90'}`} />}
        </button>
        {isOpen && (
          <ul className="ms-[1.35rem] ps-2 border-s border-line my-0.5 space-y-0.5">
            {hasPage && openPageRow(node, level + 1)}
            {node.children!.map(c => renderNode(c, depth + 1))}
          </ul>
        )}
      </li>
    );
  };

  const onTouchStart = (e: React.TouchEvent) => { startY.current = e.touches[0].clientY; };
  const onTouchMove = (e: React.TouchEvent) => {
    if (startY.current !== null) setDrag(Math.max(0, e.touches[0].clientY - startY.current));
  };
  const onTouchEnd = () => {
    startY.current = null;
    if (drag > 80) onClose(); else setDrag(0);
  };

  const title = all ? 'همهٔ بخش‌ها' : root!.label;

  return createPortal(
    <div className="md:hidden fixed inset-0 z-[60]" dir="rtl" role="dialog" aria-modal="true" aria-label={title}>
      <div onClick={onClose} className={`absolute inset-0 bg-black/45 transition-opacity duration-200 ${shown ? 'opacity-100' : 'opacity-0'}`} />
      <div
        ref={sheetRef}
        tabIndex={-1}
        className="absolute inset-x-0 bottom-0 flex flex-col max-h-[75dvh] bg-card border-t border-line rounded-t-3xl shadow-lg outline-none"
        style={{
          transform: shown ? `translateY(${drag}px)` : 'translateY(100%)',
          transition: drag ? 'none' : 'transform .25s cubic-bezier(.2,.8,.2,1)',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        <div className="flex-none touch-none" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd}>
          <div className="mx-auto mt-2.5 h-1.5 w-11 rounded-full bg-line" />
          <div className="flex items-center gap-2 px-4 py-2 border-b border-line">
            <h2 className="min-w-0 flex-1 text-base font-extrabold text-ink truncate">{title}</h2>
            {root?.children && (
              <button type="button" onClick={() => setAll(a => !a)} aria-pressed={all} className={`flex items-center gap-1.5 h-10 px-3 rounded-xl text-xs font-bold ${all ? 'bg-primary-solid text-white' : 'bg-primary-soft text-primary'}`}>
                <ListTree size={16} /> همهٔ بخش‌ها
              </button>
            )}
            <button type="button" onClick={onClose} aria-label="بستن" className="h-10 w-10 flex items-center justify-center rounded-xl bg-sunken text-muted">
              <X size={18} />
            </button>
          </div>
        </div>
        <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain p-2.5">
          <ul className="space-y-0.5">
            {all ? tree.map(n => renderNode(n, 0)) : root!.children!.map(c => renderNode(c, 0))}
          </ul>
        </div>
      </div>
    </div>,
    document.body,
  );
};
