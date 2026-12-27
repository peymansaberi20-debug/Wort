import React from 'react';
import { BackIcon } from './BackIcon';
import { Eye, EyeOff, Volume2, Mic, MessageCircle, Pencil, Copy, Printer, Plus, Trash2, RotateCcw, Save, Download, Upload, Settings, CircleQuestionMark, EllipsisVertical, Check, X } from 'lucide-react';

/**
 * ایکون‌های یکپارچهٔ Wort — فقط از همین‌جا (یا مستقیم lucide) استفاده کن؛
 * همهٔ اندازه/ضخامت/پس‌زمینه/ترتیب را لایهٔ سراسری (icons.css + utils/iconLayer.ts) یکدست می‌کند.
 * منبع واحد نام‌ها و ترتیب: src/styles/icon-config.json
 *
 * مثال:  <IconBtn name="speak" label="پخش" onClick={…} />
 *        <IconBtn name="close" label="بستن" onClick={close} />   ← خودکار سمت چپ
 */
export const ICON_MAP = {
  back: BackIcon, eye: Eye, eyeOff: EyeOff, speak: Volume2, mic: Mic, chat: MessageCircle, edit: Pencil,
  copy: Copy, print: Printer, add: Plus, delete: Trash2, refresh: RotateCcw, save: Save, download: Download,
  upload: Upload, settings: Settings, help: CircleQuestionMark, more: EllipsisVertical, check: Check, close: X
} as const;
export type IconName = keyof typeof ICON_MAP;

export const Ico: React.FC<{ name: IconName; className?: string }> = ({ name, className }) => {
  const C = ICON_MAP[name];
  return <C className={className} aria-hidden="true" />;
};

/** دکمهٔ ایکونی استاندارد؛ label فقط برای tooltip/دسترس‌پذیری است و کنار ایکون نمایش داده نمی‌شود. */
export const IconBtn: React.FC<{
  name: IconName; label: string; onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean; pressed?: boolean; className?: string; type?: 'button' | 'submit';
}> = ({ name, label, onClick, disabled, pressed, className, type = 'button' }) => (
  <button type={type} onClick={onClick} disabled={disabled} aria-label={label} title={label}
    aria-pressed={pressed} data-ico={name} className={className}>
    <Ico name={name} />
  </button>
);
