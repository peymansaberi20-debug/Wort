import React from 'react';
import { ModalBackdrop } from './ModalBackdrop';

/** وقتی on باشد صفحه تمام‌قد می‌شود و هدر و دکمه‌های پایین برنامه دیده نمی‌شوند */
export const FullScreen: React.FC<{ on: boolean; onClose: () => void; children: React.ReactNode; bg?: string }> = ({ on, onClose, children, bg = 'bg-page' }) => on ? (
  <ModalBackdrop onClose={onClose} closeOnBackdrop={false} role="presentation" className={`overflow-y-auto ${bg} text-ink font-sans`}>
    <div className="max-w-none mx-auto px-3 pb-4" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>{children}</div>
  </ModalBackdrop>
) : <>{children}</>;
