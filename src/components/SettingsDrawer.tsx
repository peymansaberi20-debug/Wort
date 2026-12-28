/**
 * SettingsDrawer.tsx — کشوی کناری تنظیمات (دکمهٔ ☰)
 * بستن: لمس بیرون، ✕، کشیدن به چپ، «برگشت» گوشی یا Escape
 */
import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { ModalBackdrop } from './ModalBackdrop';
import { SETTINGS_TABS } from '../views/SettingsView';

const GROUPS: { title: string; ids: string[] }[] = [
  { title: 'یادگیری', ids: ['learning', 'goal', 'audio', 'ai'] },
  { title: 'داده‌ها', ids: ['cloud', 'backup', 'restore', 'io'] },
  { title: 'برنامه', ids: ['appearance', 'about'] },
];
const DANGER = 'data';
const MS = 250;

interface Props {
  onClose: () => void;
  onPick: (section: string) => void;
  userName?: string;
  cloudEmail?: string | null;
  backupDue?: boolean;
}

export const SettingsDrawer: React.FC<Props> = ({ onClose, onPick, userName, cloudEmail, backupDue }) => {
  const [shown, setShown] = useState(false);
  const picked = useRef<string | null>(null);
  const timer = useRef(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const cb = useRef({ onClose, onPick });
  cb.current = { onClose, onPick };

  useEffect(() => {
    // یک ورودی تاریخچه تا دکمهٔ «برگشت» گوشی فقط کشو را ببندد
    if (window.history.state?.wbSheet !== 'settings') window.history.pushState({ wbSheet: 'settings' }, '');
    const onPop = () => {
      setShown(false);
      timer.current = window.setTimeout(() => {
        if (picked.current) cb.current.onPick(picked.current);
        else cb.current.onClose();
      }, MS);
    };
    window.addEventListener('popstate', onPop);
    const raf = requestAnimationFrame(() => setShown(true));
    panel.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener('popstate', onPop);
      window.clearTimeout(timer.current);
      cancelAnimationFrame(raf);
    };
  }, []);

  const close = () => { if (window.history.state?.wbSheet === 'settings') window.history.back(); };
  const pick = (id: string) => { picked.current = id; close(); };

  const row = (id: string, danger = false) => {
    const t = SETTINGS_TABS.find(x => x.id === id);
    if (!t) return null;
    return (
      <button key={id} type="button" data-no-ico onClick={() => pick(id)}
        className={`w-full min-h-12 flex items-center gap-3 rounded-xl px-3 text-right text-sm font-bold hover:bg-primary-soft active:bg-primary-soft ${danger ? 'text-red-600' : 'text-ink'}`}>
        <span className="w-7 text-center text-lg" aria-hidden="true">{t.icon}</span>
        <span className="flex-1">{t.label}</span>
        {id === 'backup' && backupDue && <span className="w-2.5 h-2.5 rounded-full bg-amber-400" aria-label="یادآوری پشتیبان‌گیری" />}
      </button>
    );
  };

  return (
    <ModalBackdrop onClose={close} role="presentation" data-no-swipe
      className={`font-sans transition-colors duration-200 ${shown ? 'bg-black/45' : 'bg-black/0'}`}>
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label="تنظیمات" dir="rtl"
        onTouchStart={e => { start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
        onTouchEnd={e => {
          const s = start.current; start.current = null;
          if (!s) return;
          const dx = e.changedTouches[0].clientX - s.x;
          const dy = e.changedTouches[0].clientY - s.y;
          if (dx < -60 && Math.abs(dy) < Math.abs(dx) * 0.6) close();
        }}
        className={`absolute inset-y-0 left-0 w-[85vw] max-w-[360px] flex flex-col bg-card text-ink shadow-2xl outline-none transition-transform duration-[250ms] ease-out motion-reduce:transition-none ${shown ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center gap-3 bg-primary-solid text-white px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top,0px))]">
          <div className="flex-1 min-w-0 text-right">
            <b className="block text-base truncate">{userName || 'تنظیمات'}</b>
            <span className="block text-xs text-white/80 truncate">{cloudEmail || 'وارد حساب ابری نشده‌اید'}</span>
          </div>
          <button type="button" data-no-ico onClick={close} aria-label="بستن منو" className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto overscroll-contain p-2 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
          {GROUPS.map(g => (
            <div key={g.title} className="pb-2 mb-2 border-b border-line">
              <h2 className="px-3 py-1 text-xs font-bold text-muted text-right">{g.title}</h2>
              {g.ids.map(id => row(id))}
            </div>
          ))}
          {row(DANGER, true)}
        </nav>
      </div>
    </ModalBackdrop>
  );
};