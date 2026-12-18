import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * قالب واحد همهٔ پنجره‌های شناور و مودال‌ها.
 *
 * چهار رفتار را در یک جا یکسان می‌کند:
 *  1. z-index پشته‌ای: هر پنجره‌ای که دیرتر باز شود بالاتر از قبلی‌ها می‌نشیند (دیگر عددِ دستی در هر فایل نیست).
 *  2. Escape: فقط بالاترین پنجره بسته می‌شود (نه همه با هم).
 *  3. قفل اسکرول صفحهٔ زیرین: شمارنده‌دار؛ تا آخرین پنجره بسته نشود آزاد نمی‌شود.
 *  4. کلیک بیرون از پنجره: فقط وقتی هم فشردن و هم رها کردن روی پس‌زمینه باشد (انتخاب متن که تا بیرون کشیده شود پنجره را نمی‌بندد).
 *
 * layer="top": برای بازی‌ها/پنجره‌های تمام‌صفحه که باید بالاتر از هدر و بقیهٔ برنامه بنشینند.
 * Toast (z-[2500]) و منوهای کشویی (z-[2400]) عمداً بالاتر از لایهٔ عادی می‌مانند.
 */

export type ModalLayer = 'base' | 'top';

const LAYER_BASE: Record<ModalLayer, number> = { base: 1000, top: 9000 };
const STEP = 10;

interface Entry { id: number; z: number; onClose?: () => void; escape: boolean; }

let nextId = 1;
const stack: Entry[] = [];
let lockCount = 0;
let savedOverflow = '';

/** z-index بعدی: بالاتر از هر پنجرهٔ باز و دست‌کم برابر پایهٔ لایه. */
const nextZ = (layer: ModalLayer): number => {
  const top = stack.length ? stack[stack.length - 1].z + STEP : 0;
  return Math.max(LAYER_BASE[layer], top);
};

export const lockScroll = () => {
  if (typeof document === 'undefined') return;
  if (lockCount++ === 0) {
    savedOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
};
export const unlockScroll = () => {
  if (typeof document === 'undefined') return;
  if (lockCount > 0 && --lockCount === 0) document.body.style.overflow = savedOverflow;
};

let keyBound = false;
const onKeyDown = (e: KeyboardEvent) => {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  const top = stack[stack.length - 1];
  if (!top || !top.escape || !top.onClose) return;
  e.stopPropagation();
  top.onClose();
};
const bindKeys = () => {
  if (keyBound || typeof window === 'undefined') return;
  window.addEventListener('keydown', onKeyDown);
  keyBound = true;
};

export interface ModalBackdropProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onClick'> {
  /** بستن پنجره؛ برای Escape و کلیک روی پس‌زمینه. بدون آن، هیچ‌کدام کار نمی‌کند. */
  onClose?: () => void;
  layer?: ModalLayer;
  /** پیش‌فرض true */
  closeOnEscape?: boolean;
  /** پیش‌فرض true */
  closeOnBackdrop?: boolean;
  /** پیش‌فرض true */
  lockBodyScroll?: boolean;
  /** پیش‌فرض true؛ false = بدون Portal (فقط برای حالت embedded) */
  portal?: boolean;
  /** کلیک روی خود پس‌زمینه (جدا از بستن) */
  onBackdropClick?: React.MouseEventHandler<HTMLDivElement>;
  /** true = کلیک‌ها به والدهای React (حتی از مسیر Portal) نرسند */
  isolate?: boolean;
  /** true = داخل صفحه جاسازی شده (تب)، نه پنجرهٔ شناور: فقط یک div ساده با embeddedClassName */
  embedded?: boolean;
  embeddedClassName?: string;
  /** false = پنجره mount می‌ماند ولی پنهان است (hidden) و در پشته/قفل/Escape شرکت نمی‌کند */
  active?: boolean;
  /** false = فقط ظاهر (z-index پایه)؛ بدون ثبت در پشته، قفل اسکرول و Escape — برای لایهٔ keep-alive که پنهان می‌شود */
  modal?: boolean;
}

export const ModalBackdrop: React.FC<ModalBackdropProps> = ({
  onClose, layer = 'base', closeOnEscape = true, closeOnBackdrop = true, lockBodyScroll = true,
  portal = true, onBackdropClick, isolate = false, modal = true, embedded = false, embeddedClassName = '', active = true, className = '', style, children, role = 'dialog', dir, ...rest
}) => {
  const [id] = useState(() => nextId++);
  const [z, setZ] = useState(() => nextZ(layer));
  const live = modal && active && !embedded;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const escRef = useRef(closeOnEscape);
  escRef.current = closeOnEscape;
  const downOnBackdrop = useRef(false);

  useLayoutEffect(() => {
    if (!live) return;
    // پنجرهٔ دوباره‌فعال‌شده (active: false → true) باید دوباره بالاتر از بقیه بنشیند
    const zNow = nextZ(layer);
    if (zNow !== z) setZ(zNow);
    // همیشه آخرین onClose / closeOnEscape را از ref بخوان (بدون ثبت مجدد در پشته)
    const entry: Entry = {
      id, z: zNow,
      get onClose() { return closeRef.current; },
      get escape() { return escRef.current; },
    };
    stack.push(entry);
    bindKeys();
    if (lockBodyScroll) lockScroll();
    return () => {
      const i = stack.findIndex(s => s.id === id);
      if (i >= 0) stack.splice(i, 1);
      if (lockBodyScroll) unlockScroll();
    };
  }, [id, layer, lockBodyScroll, live]);

  // برای ثبت در پشته فقط پس از mount؛ در SSR/آزمون بدون document خطا ندهد
  useEffect(() => { bindKeys(); }, []);

  if (embedded) {
    return <div {...rest} dir={dir} className={embeddedClassName}>{children}</div>;
  }

  const node = (
    <div
      {...rest}
      role={role}
      dir={dir ?? 'rtl'}
      aria-modal={role === 'dialog' && active ? true : undefined}
      className={active ? `fixed inset-0 ${className}` : 'hidden'}
      style={{ ...style, zIndex: z }}
      onPointerDown={e => {
        downOnBackdrop.current = e.target === e.currentTarget;
        rest.onPointerDown?.(e);
      }}
      onClick={e => {
        if (isolate) e.stopPropagation();
        const hit = e.target === e.currentTarget && downOnBackdrop.current;
        downOnBackdrop.current = false;
        if (!hit) return;
        onBackdropClick?.(e);
        if (closeOnBackdrop && closeRef.current) closeRef.current();
      }}
    >
      {children}
    </div>
  );

  return portal && typeof document !== 'undefined' ? createPortal(node, document.body) : node;
};

export default ModalBackdrop;
