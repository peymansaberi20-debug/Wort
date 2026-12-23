/** ابزار یادگیری پادکست: سرعت هر پادکست، تنظیم توقف/ترتیب، و «ذخیره‌شده‌ها». */
import { useSyncExternalStore } from 'react';
import type { Episode } from './podcasts';
import { POD_SYNCED_EVENT, markPod } from './podSync';

export interface Mark { id: number; ep: Episode; t: number; text: string; note: string; at: number }
const MARKS = 'wb_pod_marks_v1';
export const get = <T,>(k: string, d: T): T => { try { return (JSON.parse(localStorage.getItem(k) || 'null') as T) ?? d; } catch { return d; } };
export const put = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* حافظه پر */ } };

let marks = get<Mark[]>(MARKS, []);
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());
export const useMarks = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => marks);
if (typeof window !== 'undefined') window.addEventListener(POD_SYNCED_EVENT, () => { marks = get<Mark[]>(MARKS, []); emit(); });
const save = (l: Mark[]) => { marks = l; put(MARKS, l); emit(); };

export const addMark = ({ desc, ...ep }: Episode, t: number, text = '') => {
  if (marks.some(m => m.ep.id === ep.id && Math.abs(m.t - t) < 1 && m.text === text)) return;
  const m: Mark = { id: Date.now(), ep, t, text, note: '', at: Date.now() };
  save([m, ...marks]); markPod(`mark:${m.id}`, m);
};
export const setNote = (id: number, note: string) => {
  const old = marks.find(m => m.id === id);
  if (!old || old.note === note) return;
  const m = { ...old, note, at: Date.now() };
  save(marks.map(x => (x.id === id ? m : x))); markPod(`mark:${id}`, m);
};
export const removeMark = (id: number) => { save(marks.filter(m => m.id !== id)); markPod(`mark:${id}`, null); };

/** جستجو: بدون حساسیت به اوملاوت، اعراب، نیم‌فاصله و ی/ک عربی */
export const fold = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f\u200c]/g, '').replace(/ß/g, 'ss').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک');
