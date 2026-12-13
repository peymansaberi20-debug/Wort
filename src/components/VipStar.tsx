import React from 'react';
import type { Word } from '../types';

export const VIP_MAX = 100;
export const VIP_EVENT = 'vip-toggle';
export const setVip = (ids: string[], vip: boolean) =>
  window.dispatchEvent(new CustomEvent(VIP_EVENT, { detail: { ids, vip } }));
/** واژه‌های حیاتی اول صف (ترتیب بقیه حفظ می‌شود) */
export const vipFirst = <T extends { vip?: boolean }>(a: T[]): T[] =>
  [...a.filter(w => w.vip), ...a.filter(w => !w.vip)];

export const VipStar: React.FC<{ word: Word; compact?: boolean }> = ({ word, compact }) => (
  <button
    type="button"
    onClick={e => { e.stopPropagation(); setVip([word.id], !word.vip); }}
    title={word.vip ? 'حذف از واژه‌های حیاتی' : 'علامت‌گذاری به‌عنوان واژهٔ حیاتی'}
    aria-pressed={!!word.vip}
    className={`shrink-0 ${compact ? 'text-xl px-0 -mx-0.5' : 'text-2xl px-1.5'} leading-none ${word.vip ? 'text-amber-500' : 'text-slate-400'}`}
  >
    {word.vip ? '★' : '☆'}
  </button>
);
