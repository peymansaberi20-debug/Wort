/**
 * موتور پخش پادکست — یک عنصر Audio سراسری، بیرون از درخت React؛
 * پس با عوض کردن تب یا قفل شدن صفحه قطع نمی‌شود. (عمداً WebAudio و crossOrigin ندارد: iOS در پس‌زمینه قطعش می‌کند.)
 * کنترل صفحهٔ قفل و هدفون با Media Session API.
 */
import { useSyncExternalStore } from 'react';
import { Episode, Show, allEpisodes, findShow } from './podcasts';
import { POD_SYNCED_EVENT, markPod } from './podSync';

export interface Progress { ep: Episode; pos: number; dur: number; at: number; done?: boolean }
export interface PodState {
  ep: Episode | null; playing: boolean; loading: boolean; error: string;
  time: number; dur: number; rate: number; queue: Episode[]; recent: Progress[];
  sleep: number | 'end' | null; open: boolean; loved: Episode[];
}

const LOVED = 'wb_podcast_fav_ep_v1';
const loadLoved = (): Episode[] => { try { return JSON.parse(localStorage.getItem(LOVED) || '[]'); } catch { return []; } };

const KEY = 'wb_pod_state_v1';
const load = (): Partial<PodState> => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const saved = load();
let state: PodState = {
  ep: null, playing: false, loading: false, error: '', time: 0, dur: 0, sleep: null, open: false,
  rate: saved.rate || 1, queue: saved.queue || [], recent: saved.recent || [], loved: loadLoved(),
};
const subs = new Set<() => void>();
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify({ rate: state.rate, queue: state.queue, recent: state.recent })); } catch { /* حافظه پر */ } };
const set = (p: Partial<PodState>) => { state = { ...state, ...p }; subs.forEach(f => f()); };
export const usePod = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => state);

let audio: HTMLAudioElement | null = null;
let lastSave = 0;
const ms = () => (typeof navigator !== 'undefined' && 'mediaSession' in navigator ? navigator.mediaSession : null);

/** silent = ذخیرهٔ دوره‌ای هنگام پخش؛ آپلود فوری به ابر لازم نیست */
const remember = (done = false, silent = false) => {
  const { ep } = state;
  if (!ep || !audio) return;
  if (!done && audio.currentTime < 1) return;
  const { desc, ...lite } = ep;
  const item: Progress = { ep: lite, pos: done ? 0 : audio.currentTime, dur: audio.duration || ep.mins * 60, at: Date.now(), done };
  set({ recent: [item, ...state.recent.filter(r => r.ep.id !== ep.id)].slice(0, 40) });
  persist();
  markPod(`prog:${ep.id}`, item, silent);
};

const position = () => {
  const m = ms();
  if (!m?.setPositionState || !audio || !Number.isFinite(audio.duration)) return;
  try { m.setPositionState({ duration: audio.duration, position: Math.min(audio.currentTime, audio.duration), playbackRate: audio.playbackRate }); } catch { /* ignore */ }
};

const session = () => {
  const m = ms(), ep = state.ep;
  if (!m || !ep) return;
  m.metadata = new MediaMetadata({
    title: ep.title, artist: ep.show, album: 'WörterBuch Podcast',
    artwork: ep.art ? [{ src: ep.art, sizes: '600x600' }] : [],
  });
  const on = (a: MediaSessionAction, f: MediaSessionActionHandler | null) => { try { m.setActionHandler(a, f); } catch { /* پشتیبانی نمی‌شود */ } };
  on('play', () => void resume());
  on('pause', () => pause());
  on('seekbackward', d => skip(-(d.seekOffset || 15)));
  on('seekforward', d => skip(d.seekOffset || 15));
  on('seekto', d => { if (d.seekTime != null) seek(d.seekTime); });
  on('nexttrack', state.queue.length ? () => next() : null);
};

const el = () => {
  if (audio) return audio;
  const a = (audio = new Audio());
  a.preload = 'metadata';
  const on = (e: string, f: () => void) => a.addEventListener(e, f);
  on('play', () => { set({ playing: true, error: '' }); const m = ms(); if (m) m.playbackState = 'playing'; position(); });
  on('pause', () => { set({ playing: false, loading: false }); const m = ms(); if (m) m.playbackState = 'paused'; remember(); });
  on('waiting', () => set({ loading: true }));
  on('playing', () => set({ loading: false }));
  on('canplay', () => set({ loading: false }));
  on('loadedmetadata', () => { set({ dur: a.duration }); position(); });
  on('seeked', () => { set({ time: a.currentTime }); position(); });
  on('ratechange', position);
  on('error', () => set({ loading: false, playing: false, error: 'پخش نشد؛ اتصال اینترنت یا فایل ناشر را بررسی کن.' }));
  on('timeupdate', () => {
    set({ time: a.currentTime });
    // تایمر خواب اینجا بررسی می‌شود چون setTimeout در پس‌زمینه کند می‌شود
    if (typeof state.sleep === 'number' && Date.now() >= state.sleep) { set({ sleep: null }); a.pause(); }
    if (Date.now() - lastSave > 5000) { lastSave = Date.now(); remember(false, true); }
  });
  on('ended', () => {
    remember(true);
    if (state.sleep === 'end') { set({ sleep: null }); return; }
    next(); // هم‌زمان و بدون await تا در صفحهٔ قفل هم قسمت بعد شروع شود
  });
  // هر صدا/ویدیوی دیگر برنامه پخش شود، پادکست می‌ایستد
  document.addEventListener('play', () => { if (!a.paused) a.pause(); }, true);
  return a;
};

/** فهرستی که قسمت فعلی از آن پخش شده؛ «قبلی/بعدی» روی آن حرکت می‌کند */
let ctx: Episode[] = [];
let stepping = false;

export function play(ep: Episode, at?: number, list?: Episode[]) {
  const a = el();
  if (list) ctx = list;
  if (state.ep?.id !== ep.id) {
    remember();
    const prev = state.recent.find(r => r.ep.id === ep.id);
    const start = at ?? (prev && !prev.done ? prev.pos : 0);
    set({ ep, time: start, dur: ep.mins * 60, error: '', loading: true });
    a.src = start > 1 ? `${ep.url}#t=${Math.floor(start)}` : ep.url;
    if (start > 1) a.addEventListener('loadedmetadata', () => { if (state.ep?.id === ep.id && Math.abs(a.currentTime - start) > 3) a.currentTime = start; }, { once: true });
    a.defaultPlaybackRate = a.playbackRate = state.rate;
  } else if (at != null) a.currentTime = at;
  session();
  void resume();
}
export const resume = () => el().play().catch(() => set({ loading: false, playing: false }));
export const pause = () => audio?.pause();
export const toggle = () => (state.playing ? pause() : void resume());
export const seek = (t: number) => { if (!audio) return; audio.currentTime = Math.max(0, Math.min(t, audio.duration || t)); set({ time: audio.currentTime }); };
export const skip = (d: number) => seek((audio?.currentTime || 0) + d);
export const setRate = (rate: number) => { if (audio) audio.defaultPlaybackRate = audio.playbackRate = rate; set({ rate }); persist(); };
export const setSleep = (min: number | 'end' | null) => set({ sleep: typeof min === 'number' ? Date.now() + min * 60000 : min });
export const setOpen = (open: boolean) => set({ open });
export const enqueue = (ep: Episode) => {
  const has = state.queue.some(q => q.id === ep.id);
  set({ queue: has ? state.queue.filter(q => q.id !== ep.id) : [...state.queue, ep] });
  persist(); session();
  markPod(`q:${ep.id}`, has ? null : ep);
};
export function next() {
  const [head, ...rest] = state.queue;
  if (!head) return;
  set({ queue: rest }); persist(); markPod(`q:${head.id}`, null); play(head);
}
/** قبلی/بعدی: «بعدی» اول از صف؛ وگرنه قسمت کناری در فهرست (بعدی = پایین‌تر). */
export async function step(dir: 1 | -1) {
  if (dir === 1 && state.queue.length) return next();
  const ep = state.ep;
  if (!ep || stepping) return;
  stepping = true;
  set({ error: '' });
  try {
    const same = (x: Episode) => x.id === ep.id || x.url === ep.url;
    if (!ctx.some(same)) {
      const show = await findShow(ep);
      if (show) ctx = (await allEpisodes(show)).list;
    }
    if (state.ep?.id !== ep.id) return;
    const i = ctx.findIndex(same);
    const to = i < 0 ? undefined : ctx[i + dir];
    if (to) play(to);
    else set({ error: i < 0 ? 'فهرست قسمت‌ها در دسترس نیست.' : dir === 1 ? 'قسمت بعدی وجود ندارد.' : 'قسمت قبلی وجود ندارد.' });
  } catch { set({ error: 'گرفتن فهرست قسمت‌ها ناموفق بود؛ اتصال را بررسی کن.' }); }
  finally { stepping = false; }
}

export const toggleLove = (ep: Episode) => {
  const { desc, ...lite } = ep;
  const had = state.loved.some(x => x.id === ep.id);
  const loved = had ? state.loved.filter(x => x.id !== ep.id) : [lite, ...state.loved];
  set({ loved });
  try { localStorage.setItem(LOVED, JSON.stringify(loved)); } catch { /* حافظه پر */ }
  markPod(`love:${ep.id}`, had ? null : lite);
};

/** بعد از رسیدن داده از دستگاه دیگر، فهرست‌های پخش‌کننده دوباره خوانده می‌شوند */
export const reloadPod = () => { const s = load(); set({ loved: loadLoved(), queue: s.queue || [], recent: s.recent || [] }); };
if (typeof window !== 'undefined') window.addEventListener(POD_SYNCED_EVENT, reloadPod);

/* ── درخواست باز کردن صفحهٔ یک پادکست (از پخش‌کننده) ── */
export const SHOW_EVENT = 'wb-pod-show';
let wanted: Show | null = null;
export const requestShow = (s: Show) => { wanted = s; window.dispatchEvent(new Event(SHOW_EVENT)); };
export const takeShow = () => { const s = wanted; wanted = null; return s; };

export function stop() {
  if (audio) { remember(); audio.pause(); audio.removeAttribute('src'); audio.load(); }
  const m = ms(); if (m) { m.metadata = null; m.playbackState = 'none'; }
  set({ ep: null, open: false, playing: false, time: 0, sleep: null });
}
