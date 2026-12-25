/** قاب ویدیوی ساده (Nicos Weg و پیش‌نمایش جستجو): تمام‌صفحهٔ خود برنامه و آیکون‌های روی ویدیو */
import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { ZoomFrame, type VideoActions } from './ShadowingCropper';
import { useVideoFullscreen } from '../utils/useVideoFullscreen';
import { lockScroll, unlockScroll } from './ModalBackdrop';

export const SimpleVideo: React.FC<{ source?: VideoActions['source']; children: React.ReactNode }> = ({ source, children }) => {
  const stage = useRef<HTMLDivElement>(null);
  const { fs, enterFs, exitFs } = useVideoFullscreen(stage);
  useEffect(() => { if (!fs) return; lockScroll(); return unlockScroll; }, [fs]);
  return (
    <div ref={stage} role={fs ? 'dialog' : undefined} aria-modal={fs || undefined} aria-label={fs ? 'پخش تمام‌صفحه' : undefined}
      className={fs ? 'fixed inset-0 z-[60] !m-0 bg-black' : ''}>
      <ZoomFrame initialHeight={null} fill={fs} tools={false} actions={{ onFs: enterFs, source }}>{children}</ZoomFrame>
      {fs && (
        <button data-no-ico type="button" data-back aria-label="بستن تمام‌صفحه" onClick={exitFs} className="absolute right-2 z-20 w-11 h-11 rounded-full bg-black/60 text-white flex items-center justify-center" style={{ top: 'calc(0.5rem + env(safe-area-inset-top, 0px))' }}><X size={22} /></button>
      )}
    </div>
  );
};
