import React from 'react';
import { ModalBackdrop } from './ModalBackdrop';

interface PageOverlayProps { title: string; icon: string; subtitle?: string; onClose: () => void; children: React.ReactNode; }

/** Full-screen page used by the ⋮ menu and exercise popups (تولید جملهٔ آزاد، افزودن فعل …).
 *  Portal به body + z-index پشته‌ای (ModalBackdrop) — تا روی iOS هم زیر هدر برنامه نرود؛
 *  Escape و قفل اسکرول مثل بقیهٔ پنجره‌ها. صفحهٔ تمام‌قد است، پس کلیک بیرون ندارد. */
export const PageOverlay: React.FC<PageOverlayProps> = ({ title, icon, subtitle, onClose, children }) => (
  <ModalBackdrop onClose={onClose} closeOnBackdrop={false} role="presentation" className="overflow-y-auto bg-page text-ink font-sans">
    <div className="sticky top-0 z-10 bg-primary-solid text-white shadow-lg flex items-center gap-3 px-3 h-14">
      <span className="text-2xl">{icon}</span>
      <div className="flex-1 min-w-0">
        <h1 className="font-extrabold text-base truncate">{title}</h1>
        {subtitle && <p className="text-2xs text-white/75 truncate">{subtitle}</p>}
      </div>
      <button onClick={onClose} aria-label="بستن" title="بستن" className="w-10 h-10 rounded-xl bg-white/15 hover:bg-card/25 text-xl flex items-center justify-center flex-shrink-0">✕</button>
    </div>
    <div className="max-w-none mx-auto p-3 md:p-5 pb-24" role="dialog" aria-modal="true" aria-label={title}>{children}</div>
  </ModalBackdrop>
);
