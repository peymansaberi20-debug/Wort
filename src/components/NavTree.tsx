/**
 * NavTree.tsx — منوی درختی (پله‌کانی) سمت راست در نمای کامپیوتر.
 *  • کلیک روی نام: همان بخش باز می‌شود (و شاخه‌اش هم)
 *  • کلیک روی فلش: فقط باز/بسته شدن شاخه
 *  • بخشی که از هر جای برنامه باز شود، مسیرش در درخت باز و هایلایت می‌شود
 *  • ارتفاع ثابت با اسکرول داخلی؛ صفحه کش نمی‌آید
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronsDownUp } from 'lucide-react';
import { getNavTree, type NavAction, type NavNode } from '../data/navTree';
import { useNavState } from '../utils/navBus';
import { findLeafByMode } from '../data/grammarCategories';
import type { NavTab } from './Navigation';

export interface NavTreeProps {
  currentTab: NavTab;
  settingsSection: string;
  /** تمرینی که الان روی صفحه دیده می‌شود (نه پنهان) */
  runningMode: string | null;
  vprepTab?: string;
  onGo: (action: NavAction) => void;
}

const OPEN_KEY = 'wb_nav_tree_open';
const loadOpen = (): Set<string> => {
  try { const v = JSON.parse(localStorage.getItem(OPEN_KEY) || '[]'); return new Set(Array.isArray(v) ? v : []); } catch { return new Set(); }
};

interface Index { byKey: Set<string>; byMode: Map<string, string> }

const buildIndex = (nodes: NavNode[]): Index => {
  const byKey = new Set<string>();
  const byMode = new Map<string, string>();
  const walk = (n: NavNode) => {
    byKey.add(n.key);
    if (n.action.mode) {
      const id = n.action.vTab ? `${n.action.mode}:${n.action.vTab}` : n.action.mode;
      if (!byMode.has(id)) byMode.set(id, n.key);
      if (!byMode.has(n.action.mode)) byMode.set(n.action.mode, n.key);
    }
    n.children?.forEach(walk);
  };
  nodes.forEach(walk);
  return { byKey, byMode };
};

/** کلید والدها: 'a/b/c' → ['a', 'a/b'] */
export const ancestors = (key: string): string[] => {
  const p = key.split('/');
  return p.slice(1).map((_, i) => p.slice(0, i + 1).join('/'));
};

const LAST_KEY = 'wb_nav_tree_last';
export const loadLast = (): Record<string, string> => {
  try { const v = JSON.parse(localStorage.getItem(LAST_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
};
const rememberLast = (tree: NavNode[], key: string) => {
  let nodes: NavNode[] | undefined = tree;
  let node: NavNode | undefined;
  const parts = key.split('/');
  for (let i = 0; i < parts.length; i++) {
    const k = parts.slice(0, i + 1).join('/');
    node = nodes?.find(n => n.key === k);
    nodes = node?.children;
  }
  if (!node || node.children || parts.length < 2) return;
  try { localStorage.setItem(LAST_KEY, JSON.stringify({ ...loadLast(), [parts[0]]: key })); } catch { /* ignore */ }
};

export const LastBadge: React.FC = () => <span className="wb-last-badge">آخرین</span>;

/** خط خاکستری زیر سرشاخه‌ها (ردیف‌های دارای زیرشاخه) */
export const BRANCH_LINE = 'border-b border-gray-300 dark:border-gray-600 rounded-b-none';

const SPRECHEN: Record<string, string> = { free: 'free_setup', free_setup: 'free_setup', exam: 'exam_setup', exam_setup: 'exam_setup', report: 'exam_setup', dialog_setup: 'dialog_setup' };
const LESEN: Record<string, string> = { creator: 'creator', archive_levels: 'archive_levels', archive_exams: 'archive_levels', wiki: 'wiki', luecke: 'luecke' };

/** کلید بخشی که کاربر الان در آن است — مشترک بین منوی کامپیوتر و پنل گوشی */
export function useActiveKey(tree: NavNode[], { currentTab, settingsSection, runningMode, vprepTab }: Omit<NavTreeProps, 'onGo'>): string {
  const index = useMemo(() => buildIndex(tree), [tree]);
  const nav = useNavState();

  // ── کجا هستیم؟ ──
  let activeKey: string;
  if (runningMode) {
    const vt = runningMode === 'vprep' ? vprepTab : undefined;
    const hit = findLeafByMode(runningMode, vt);
    const leafKey = hit ? `prac/grammatik/${hit.cat.id}/${hit.group.id}/${hit.leaf.id}` : '';
    const listed = index.byMode.get(runningMode);
    const inPhrases = runningMode === 'nvv' || runningMode === 'idioms' || runningMode === 'idioms_p';
    activeKey = (vt && index.byMode.get(`${runningMode}:${vt}`))
      || (listed && !listed.startsWith('prac/grammatik') ? listed : '')
      || (leafKey && index.byKey.has(leafKey) ? leafKey : '')
      || listed
      || (runningMode === 'fullexam' ? 'prac/comp_exam/full' : inPhrases ? 'prac/phrases' : 'prac');
  } else if (currentTab === 'dash') activeKey = nav.dash ? `dash/${nav.dash}` : 'dash';
  else if (currentTab === 'lib') activeKey = `lib/${nav.lib || 'list'}`;
  else if (currentTab === 'set') activeKey = `set/${settingsSection}`;
  else if (currentTab === 'prac') {
    const main = nav.prac || 'flash';
    const sub = main === 'phrases' ? nav.phrase
      : main === 'shadowing' ? nav.shadowing
      : main === 'sprechen' ? SPRECHEN[nav.sprechen]
      : main === 'lesen' ? LESEN[nav.lesen]
      : main === 'comp_exam' ? nav.exam
      : main === 'grammatik' ? nav.gram
      : '';
    activeKey = sub && index.byKey.has(`prac/${main}/${sub}`) ? `prac/${main}/${sub}` : `prac/${main}`;
  } else activeKey = currentTab;
  if (!index.byKey.has(activeKey)) activeKey = activeKey.split('/')[0];

  // «آخرین»: آخرین سر آخر (ردیف بدون زیرشاخه) که در هر بخش باز شده
  useEffect(() => { rememberLast(tree, activeKey); }, [tree, activeKey]);

  return activeKey;
}

/** رنگ زیرزمینهٔ هر پله (index.css) */
export const levelCls = (level: number) => `wb-lv${Math.min(level, 5)}`;

// ── پهنای منوی کامپیوتر: خودکار بر اساس بلندترین متن + تغییر دستی با موس ──
const WIDTH_KEY = 'wb_nav_tree_width';
const MIN_W = 220;
const STD_W = 270;
const maxW = () => Math.min(560, Math.round(window.innerWidth * 0.46));
const loadWidth = (): number | null => {
  try { const v = Number(localStorage.getItem(WIDTH_KEY)); return v >= MIN_W ? v : null; } catch { return null; }
};

function useNavWidth(open: Set<string>, activeKey: string) {
  const navRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  /** حداقل پهنایی که کاربر با موس انتخاب کرده */
  const [base, setBase] = useState<number | null>(loadWidth);
  /** پهنای دقیقِ دستی تا باز/بسته شدن بعدی شاخه‌ها */
  const [manual, setManual] = useState<number | null>(null);
  const [need, setNeed] = useState(STD_W);
  const [, setTick] = useState(0);

  const measure = () => {
    const ul = listRef.current, nav = navRef.current;
    const box = ul?.parentElement;
    if (!ul || !box || !nav || !nav.offsetParent) return;
    ul.style.width = 'max-content';
    const natural = ul.offsetWidth;
    ul.style.width = '';
    const cs = getComputedStyle(box);
    const extra = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + (box.offsetWidth - box.clientWidth) + 3;
    setNeed(Math.ceil(natural + extra));
  };

  useEffect(() => { setManual(null); }, [open]);
  useLayoutEffect(measure, [open, activeKey]);
  useEffect(() => {
    const onResize = () => { measure(); setTick(t => t + 1); };
    window.addEventListener('resize', onResize);
    // تغییر اندازهٔ فونت یا بارگذاری فونت
    const ro = new ResizeObserver(() => measure());
    if (listRef.current) ro.observe(listRef.current);
    document.fonts?.ready.then(measure);
    return () => { window.removeEventListener('resize', onResize); ro.disconnect(); };
  }, []);

  const width = Math.max(MIN_W, Math.min(maxW(), manual ?? Math.max(need, base ?? STD_W)));
  useLayoutEffect(() => { document.documentElement.style.setProperty('--wb-nav-w', `${width}px`); }, [width]);

  const resize = (w: number) => {
    const v = Math.round(Math.max(MIN_W, Math.min(maxW(), w)));
    setManual(v); setBase(v);
    try { localStorage.setItem(WIDTH_KEY, String(v)); } catch { /* ignore */ }
  };
  const reset = () => {
    setManual(null); setBase(null);
    try { localStorage.removeItem(WIDTH_KEY); } catch { /* ignore */ }
  };

  // منو سمت راست است: لبهٔ چپ را می‌کشیم
  const handle = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId) && navRef.current) resize(navRef.current.getBoundingClientRect().right - e.clientX);
    },
    onDoubleClick: reset,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); resize(width + (e.key === 'ArrowLeft' ? 16 : -16)); }
    },
  };

  return { navRef, listRef, width, handle };
}

export const NavTree: React.FC<NavTreeProps> = props => {
  const { onGo } = props;
  const tree = useMemo(getNavTree, []);
  const activeKey = useActiveKey(tree, props);
  const scrollRef = useRef<HTMLDivElement>(null);

  // مسیر «آخرین» هم از اول باز است تا برچسبش دیده شود
  const [open, setOpen] = useState<Set<string>>(() => new Set([...loadOpen(), ...Object.values(loadLast()).flatMap(ancestors)]));
  const last = loadLast();
  useEffect(() => { try { localStorage.setItem(OPEN_KEY, JSON.stringify([...open])); } catch { /* ignore */ } }, [open]);

  // مسیر بخش فعال خودکار باز می‌شود (شاخه‌هایی که خودت باز کرده‌ای بسته نمی‌شوند)
  useEffect(() => {
    setOpen(prev => {
      const need = ancestors(activeKey).filter(k => !prev.has(k));
      return need.length ? new Set([...prev, ...need]) : prev;
    });
  }, [activeKey]);

  // بخش فعال داخل خود منو دیده شود (بدون اسکرول خوردن صفحه)
  useEffect(() => {
    const t = window.setTimeout(() => {
      const box = scrollRef.current;
      const el = box?.querySelector<HTMLElement>('[data-nav-active="true"]');
      if (!box || !el) return;
      const b = box.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      if (r.top < b.top || r.bottom > b.bottom) box.scrollTop += r.top - b.top - box.clientHeight / 3;
    }, 60);
    return () => window.clearTimeout(t);
  }, [activeKey]);

  const { navRef, listRef, width, handle } = useNavWidth(open, activeKey);

  const toggle = (key: string) => setOpen(prev => {
    const n = new Set(prev);
    if (n.has(key)) n.delete(key); else n.add(key);
    return n;
  });

  const clickRow = (node: NavNode) => {
    if (node.children) {
      // روی همان بخشی که هستی: باز/بسته؛ روی بخش دیگر: باز کن و برو
      if (node.key === activeKey) { toggle(node.key); return; }
      setOpen(prev => (prev.has(node.key) ? prev : new Set(prev).add(node.key)));
    }
    onGo(node.action);
  };

  const renderNode = (node: NavNode, depth: number) => {
    const isOpen = !!node.children && open.has(node.key);
    const isActive = node.key === activeKey;
    const onPath = !isActive && activeKey.startsWith(node.key + '/');
    const top = depth === 0;
    const isLast = !node.children && last[node.key.split('/')[0]] === node.key;
    return (
      <li key={node.key}>
        <div
          data-nav-active={isActive}
          className={`group flex items-center rounded-lg transition ${node.children ? BRANCH_LINE : ''} ${isActive
            ? 'bg-primary-solid text-white shadow-sm'
            : `${levelCls(depth)} wb-lv-hover ${isOpen || onPath ? 'text-primary' : 'text-ink'}`}`}
        >
          <button
            type="button"
            onClick={() => clickRow(node)}
            aria-current={isActive ? 'page' : undefined}
            title={node.label}
            className={`flex-1 min-w-0 flex items-center gap-2 text-right rounded-lg ps-2 pe-1 ${top ? 'py-2.5 text-sm font-bold' : depth === 1 ? 'py-2 text-xs font-bold' : 'py-1.5 text-xs font-medium'} ${node.muted && !isActive ? 'text-muted' : ''}`}
          >
            {node.icon
              ? <span aria-hidden="true" className={`flex-none w-5 text-center ${top ? 'text-base' : 'text-sm'}`}>{node.icon}</span>
              : <span aria-hidden="true" className={`flex-none mx-[0.4375rem] h-1.5 w-1.5 rounded-full ${node.muted ? 'border border-current opacity-50' : 'bg-current opacity-60'}`} />}
            <span className="min-w-0 flex-1 leading-5 truncate">
              {node.ltr ? <bdi dir="ltr">{node.label}</bdi> : node.label}
            </span>
            {isLast && <LastBadge />}
          </button>
          {node.children && (
            <button
              type="button"
              onClick={() => toggle(node.key)}
              aria-expanded={isOpen}
              aria-label={`${isOpen ? 'بستن' : 'باز کردن'} ${node.label}`}
              className={`flex-none self-stretch w-8 flex items-center justify-center rounded-lg transition-colors ${isActive ? 'hover:bg-white/20' : 'text-muted hover:bg-primary-soft hover:text-primary'}`}
            >
              <ChevronLeft size={15} strokeWidth={2.4} className={`transition-transform duration-200 motion-reduce:transition-none ${isOpen ? '-rotate-90' : ''}`} />
            </button>
          )}
        </div>
        {isOpen && (
          <ul className="ms-[1.05rem] ps-1.5 border-s border-line my-0.5 space-y-0.5">
            {node.children!.map(c => renderNode(c, depth + 1))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <div className="hidden md:block self-start sticky top-[5.25rem] min-w-0">
    <div
      {...handle}
      role="separator"
      aria-orientation="vertical"
      aria-label="تغییر پهنای منو"
      aria-valuenow={width}
      tabIndex={0}
      title="برای تغییر پهنا بکشید؛ دوبار کلیک: حالت خودکار"
      className="group/rz absolute inset-y-0 -left-4 w-3 flex justify-center cursor-col-resize touch-none select-none"
    >
      <span className="w-1 h-full rounded-full group-hover/rz:bg-primary/40 group-active/rz:bg-primary/60" />
    </div>
    <nav
      ref={navRef}
      aria-label="منوی درختی برنامه"
      className="flex flex-col max-h-[calc(100dvh-6.25rem)] min-w-0 bg-card border border-line rounded-2xl shadow-sm overflow-hidden"
    >
      <div className="flex-none flex items-center justify-between gap-2 px-3 py-1.5 border-b border-line">
        <span className="text-xs font-bold text-muted">فهرست برنامه</span>
        <button
          type="button"
          onClick={() => setOpen(new Set())}
          disabled={open.size === 0}
          title="بستن همهٔ شاخه‌ها"
          aria-label="بستن همهٔ شاخه‌ها"
          className="p-1.5 rounded-lg text-muted hover:bg-sunken hover:text-primary disabled:opacity-30 disabled:pointer-events-none"
        >
          <ChevronsDownUp size={15} />
        </button>
      </div>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5 [scrollbar-width:thin]">
        <ul ref={listRef} className="space-y-0.5">{tree.map(n => renderNode(n, 0))}</ul>
      </div>
    </nav>
    </div>
  );
};
