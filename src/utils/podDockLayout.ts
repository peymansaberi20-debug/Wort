/** تب پادکست دکمهٔ جستجو دارد؛ مینی‌پلیر در این حالت جمع می‌شود */
import { useSyncExternalStore } from 'react';

let on = false;
const subs = new Set<() => void>();
const set = (v: boolean) => { on = v; subs.forEach(f => f()); };

export function setPodSearchTab(v: boolean) { set(v); return () => set(false); }
export const usePodSearchTab = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => on);
