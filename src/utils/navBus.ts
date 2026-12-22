/**
 * navBus.ts — پل سبک بین «منوی درختی» دسکتاپ و تب‌های داخلی هر بخش.
 *   navReport/useNavReport : هر بخش می‌گوید الان کدام زیربخشش باز است (برای هایلایت درخت)
 *   navSend/useNavTarget   : درخت می‌گوید کدام زیربخش باز شود (اگر بخش هنوز mount نشده، منتظر می‌ماند)
 * هیچ داده‌ای ذخیره یا تغییر داده نمی‌شود؛ فقط ناوبری.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';

type Handler = (value: string) => void;

let state: Record<string, string> = {};
const stateSubs = new Set<() => void>();
const handlers = new Map<string, Set<Handler>>();
const pending = new Map<string, { value: string; at: number }>();
const PENDING_MS = 20000;

export function navReport(channel: string, value: string): void {
  if (state[channel] === value) return;
  state = { ...state, [channel]: value };
  stateSubs.forEach(f => f());
}

export function navSend(channel: string, value: string): void {
  const set = handlers.get(channel);
  if (set && set.size) { pending.delete(channel); set.forEach(h => h(value)); }
  else pending.set(channel, { value, at: Date.now() });
}

export function useNavReport(channel: string, value: string, enabled = true): void {
  useEffect(() => { if (enabled) navReport(channel, value); }, [channel, value, enabled]);
}

export function useNavTarget(channel: string, handler: Handler, enabled = true): void {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!enabled) return;
    const h: Handler = v => ref.current(v);
    let set = handlers.get(channel);
    if (!set) { set = new Set(); handlers.set(channel, set); }
    set.add(h);
    const p = pending.get(channel);
    if (p) {
      pending.delete(channel);
      if (Date.now() - p.at < PENDING_MS) h(p.value);
    }
    return () => { handlers.get(channel)?.delete(h); };
  }, [channel, enabled]);
}

const subscribe = (f: () => void) => { stateSubs.add(f); return () => { stateSubs.delete(f); }; };
const snapshot = () => state;
export const useNavState = (): Record<string, string> => useSyncExternalStore(subscribe, snapshot, snapshot);
