/**
 * موتور پخش پادکست — یک عنصر Audio سراسری، بیرون از درخت React؛
 * پس با عوض کردن تب یا قفل شدن صفحه قطع نمی‌شود. (عمداً WebAudio و crossOrigin ندارد: iOS در پس‌زمینه قطعش می‌کند.)
 * کنترل صفحهٔ قفل و هدفون با Media Session API.
 */
import { useSyncExternalStore } from 'react';
import { Episode, Show, allEpisodes, findShow } from './podcasts';
import { POD_SYNCED_EVENT, markPod } from './podSync';
import { get, put } from './podStudy';

export interface Progress { ep: Episode; pos: number; dur: number; at: number; done?: boolean; hidden?: boolean }
export type Repeat = 'off' | 'one' | 'queue' | 'show';
const REPEAT = 'wb_pod_repeat_v1';
export interface PodState {
  ep: Episode | null; playing: boolean; loading: boolean; error: string;
  time: number; dur: number; rate: number; queue: Episode[]; recent: Progress[];
  sleep: number | 'end' | null; open: boolean; loved: Episode[];
  loop: { a: number; b?: number } | null; auto: boolean; gap: number; repeat: Repeat;
  /** پخش پشت‌سرهم جمله‌های یک واژه یا نتیجهٔ جستجو */
  word: { key: string; at: number; total: number } | null;
}

const LOVED = 'wb_podcast_fav_ep_v1';
const loadLoved = (): Episode[] => { try { return JSON.parse(localStorage.getItem(LOVED) || '[]'); } catch { return []; } };

const KEY = 'wb_pod_state_v1';
const load = (): Partial<PodState> => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const saved = load();
const RATE_BY = 'wb_pod_rates_v1';
const PREF = 'wb_pod_study_v1';
const baseRate = saved.rate || 1;
const rateFor = (show: string) => get<Record<string, number>>(RATE_BY, {})[show] || baseRate;
/** gap = ثانیهٔ مکث بعد از هر جمله؛ 0 = ادامه با دست؛ -1 = به اندازهٔ خود جمله */
const pref = get(PREF, { auto: false, gap: 4 });
let state: PodState = {
  ep: null, playing: false, loading: false, error: '', time: 0, dur: 0, sleep: null, open: false,
  rate: baseRate, loop: null, auto: pref.auto, gap: pref.gap, repeat: get<Repeat>(REPEAT, 'off'), word: null, queue: saved.queue || [], recent: saved.recent || [], loved: loadLoved(),
};
const subs = new Set<() => void>();
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify({ rate: baseRate, queue: state.queue, recent: state.recent })); } catch { /* حافظه پر */ } };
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
  // آیتمی که کاربر از «Weiter» برداشته، با ذخیرهٔ خودکار برنمی‌گردد
  if (state.recent.find(r => r.ep.id === ep.id)?.hidden) item.hidden = true;
  set({ recent: [item, ...state.recent.filter(r => r.ep.id !== ep.id)].slice(0, 40) });
  persist();
  markPod(`prog:${ep.id}`, item, silent);
};

/** نمایش/پنهان در «Weiter»؛ خود قسمت، جای پخش و فهرست‌های دیگر دست نمی‌خورند. at تازه می‌شود تا همگام‌سازی آن را برنگرداند. */
const setHidden = (id: number, hidden: boolean) => {
  const old = state.recent.find(r => r.ep.id === id);
  if (!old || !!old.hidden === hidden) return;
  const item: Progress = { ...old, hidden, at: Date.now() };
  set({ recent: state.recent.map(r => (r === old ? item : r)) });
  persist();
  markPod(`prog:${id}`, item);
};
export const hideRecent = (id: number) => setHidden(id, true);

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

/* ── تکرار و توقف خودکار ── */
export interface Cue { a: number; b: number }
let cues: { id: number; list: Cue[] } = { id: 0, list: [] };
let stopAt: Cue | null = null;
let ticker = 0;
let waiting = 0;
const cancelWait = () => { clearTimeout(waiting); waiting = 0; };
export const setCues = (id: number, list: Cue[]) => { cues = { id, list }; stopAt = null; };

/* ── جمله‌های یک واژه؛ در موتور پخش است تا با کوچک‌کردن پخش‌کننده هم ادامه پیدا کند ── */
let spans: Cue[] = [];
const endRun = () => { spans = []; if (state.word) set({ word: null }); };
const goSpan = (i: number) => {
  if (!audio || !state.word || !spans[i]) return endRun();
  audio.currentTime = Math.max(0, spans[i].a);
  set({ word: { ...state.word, at: i + 1 }, time: audio.currentTime });
  void resume();
};
/** key = واژه یا عبارت؛ دوباره زدن همان = توقف */
export const playSpans = (id: number, key: string, list: Cue[]) => {
  const same = state.word?.key === key;
  cancelWait(); endRun();
  if (same) { audio?.pause(); return; }
  if (!list.length || state.ep?.id !== id) return;
  spans = list; stopAt = null;
  set({ loop: null, word: { key, at: 1, total: list.length } });
  goSpan(0);
};
export const stopSpans = () => { cancelWait(); endRun(); audio?.pause(); };
/** در حال پخش، یا در مکث کوتاهی که خودش ادامه می‌دهد */
export const isBusy = () => state.playing || !!waiting;

const tick = () => {
  if (!audio || audio.paused || audio.seeking) return;
  const t = audio.currentTime, l = state.loop;
  if (state.word) {
    const i = state.word.at, s = spans[i - 1];
    if (!s || t < s.b - 0.08) return;
    if (i >= spans.length) { audio.pause(); endRun(); return; }
    // در پس‌زمینه (صفحهٔ قفل) بدون مکث، چون تایمر کند یا متوقف می‌شود
    if (document.hidden) return goSpan(i);
    audio.pause();
    waiting = window.setTimeout(() => goSpan(i), 700);
    return;
  }
  if (l?.b != null) { if (t >= l.b || t < l.a - 0.5) audio.currentTime = l.a; return; }
  if (!state.auto || cues.id !== state.ep?.id) return;
  stopAt ||= cues.list.find(c => c.b > t + 0.15) || null;
  if (!stopAt || t < stopAt.b - 0.1) return;
  const len = stopAt.b - stopAt.a;
  stopAt = null;
  audio.pause();
  const sec = state.gap < 0 ? len / state.rate + 1 : state.gap;
  if (sec) waiting = window.setTimeout(() => void resume(), sec * 1000);
};
export const setStudy = (p: { auto?: boolean; gap?: number }) => {
  cancelWait(); stopAt = null; set(p); put(PREF, { auto: state.auto, gap: state.gap });
};
export const setLoop = (loop: PodState['loop']) => {
  set({ loop }); stopAt = null;
  if (loop) endRun();
  if (loop?.b != null) { cancelWait(); seek(loop.a); void resume(); }
};
/** دکمهٔ A–B: بار اول A، بار دوم B، بار سوم پاک */
export const cycleAB = () => {
  const t = audio?.currentTime || 0, l = state.loop;
  endRun();
  if (!l) set({ loop: { a: t } });
  else if (l.b == null && t > l.a + 0.5) setLoop({ a: l.a, b: t });
  else set({ loop: null });
};
const leaveLoop = (t: number) => { const l = state.loop; if (l && (t < l.a - 0.5 || (l.b != null && t > l.b))) set({ loop: null }); };

const el = () => {
  if (audio) return audio;
  const a = (audio = new Audio());
  a.preload = 'metadata';
  const on = (e: string, f: () => void) => a.addEventListener(e, f);
  on('seeking', () => { stopAt = null; });
  on('play', () => { cancelWait(); clearInterval(ticker); ticker = window.setInterval(tick, 100); set({ playing: true, error: '' }); const m = ms(); if (m) m.playbackState = 'playing'; position(); });
  on('pause', () => { clearInterval(ticker); set({ playing: false, loading: false }); const m = ms(); if (m) m.playbackState = 'paused'; remember(); });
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
    if (state.loop?.b != null) { a.currentTime = state.loop.a; void a.play(); return; }
    if (state.word) { if (state.word.at < spans.length) goSpan(state.word.at); else endRun(); return; }
    remember(true);
    if (state.sleep === 'end') { set({ sleep: null }); return; }
    advance(); // هم‌زمان و بدون await تا در صفحهٔ قفل هم قسمت بعد شروع شود
  });
  // هر صدا/ویدیوی دیگر برنامه پخش شود، پادکست می‌ایستد
  document.addEventListener('play', () => { if (!a.paused) a.pause(); }, true);
  return a;
};

/** فهرستی که قسمت فعلی از آن پخش شده؛ «قبلی/بعدی» روی آن حرکت می‌کند */
let ctx: Episode[] = [];
let stepping = false;

/* ── تکرار قسمت‌ها؛ فهرست پادکست از قبل آماده می‌شود تا در صفحهٔ قفل بدون انتظار ادامه دهد ── */
let showList: Episode[] = [];
const same = (a: Episode, b: Episode) => a.id === b.id || a.url === b.url;
const loadShowList = async () => {
  const ep = state.ep;
  if (!ep || state.repeat !== 'show' || showList.some(x => same(x, ep))) return;
  if (ctx.some(x => same(x, ep)) && ctx.every(x => x.show === ep.show)) { showList = ctx; return; }
  try { const s = await findShow(ep); if (s) showList = (await allEpisodes(s)).list; } catch { /* آفلاین */ }
};
export const setRepeat = (repeat: Repeat) => { set({ repeat }); put(REPEAT, repeat); void loadShowList(); };
function advance() {
  const ep = state.ep;
  if (!ep || !audio) return;
  if (state.repeat === 'one') { audio.currentTime = 0; void resume(); return; }
  if (state.repeat === 'queue') {
    const { desc, ...lite } = ep;
    const q = [...state.queue.filter(x => x.id !== ep.id), lite];
    markPod(`q:${ep.id}`, lite); reorder(q);
    if (q.length === 1) { set({ queue: [] }); persist(); audio.currentTime = 0; void resume(); markPod(`q:${ep.id}`, null); return; }
    return next();
  }
  if (state.repeat === 'show') {
    const i = showList.findIndex(x => same(x, ep));
    if (i >= 0 && showList.length > 1) return play(showList[(i + 1) % showList.length]);
    if (i >= 0) { audio.currentTime = 0; void resume(); return; }
  }
  next();
}

export function play(ep: Episode, at?: number, list?: Episode[]) {
  const a = el();
  if (list) ctx = list;
  cancelWait();
  if (state.ep?.id !== ep.id || at != null) endRun();
  setHidden(ep.id, false); // پخش دوباره به خواست کاربر ← دوباره در «Weiter»
  if (state.ep?.id !== ep.id) {
    remember();
    const prev = state.recent.find(r => r.ep.id === ep.id);
    const start = at ?? (prev && !prev.done ? prev.pos : 0);
    set({ ep, loop: null, rate: rateFor(ep.show), time: start, dur: ep.mins * 60, error: '', loading: true });
    a.src = start > 1 ? `${ep.url}#t=${Math.floor(start)}` : ep.url;
    if (start > 1) a.addEventListener('loadedmetadata', () => { if (state.ep?.id === ep.id && Math.abs(a.currentTime - start) > 3) a.currentTime = start; }, { once: true });
    a.defaultPlaybackRate = a.playbackRate = state.rate;
  } else if (at != null) { leaveLoop(at); a.currentTime = at; }
  session();
  void resume();
  void loadShowList();
}
export const resume = () => el().play().catch(() => set({ loading: false, playing: false }));
export const pause = () => { cancelWait(); audio?.pause(); };
export const toggle = () => {
  if (state.playing) return pause();
  if (state.ep) setHidden(state.ep.id, false);
  void resume();
};
export const seek = (t: number) => { if (!audio) return; cancelWait(); endRun(); leaveLoop(t); audio.currentTime = Math.max(0, Math.min(t, audio.duration || t)); set({ time: audio.currentTime }); };
export const skip = (d: number) => seek((audio?.currentTime || 0) + d);
export const setRate = (rate: number) => { if (audio) audio.defaultPlaybackRate = audio.playbackRate = rate; set({ rate });
  if (state.ep) put(RATE_BY, { ...get<Record<string, number>>(RATE_BY, {}), [state.ep.show]: rate });
};
export const setSleep = (min: number | 'end' | null) => set({ sleep: typeof min === 'number' ? Date.now() + min * 60000 : min });
export const setOpen = (open: boolean) => set({ open });
export const enqueue = (ep: Episode) => {
  const has = state.queue.some(q => q.id === ep.id);
  set({ queue: has ? state.queue.filter(q => q.id !== ep.id) : [...state.queue, ep] });
  persist(); session();
  markPod(`q:${ep.id}`, has ? null : ep);
};
const reorder = (queue: Episode[]) => { set({ queue }); persist(); session(); markPod('qorder', queue.map(q => q.id)); };
export const moveQueue = (id: number, d: 1 | -1) => {
  const q = [...state.queue], i = q.findIndex(x => x.id === id), j = i + d;
  if (i < 0 || j < 0 || j >= q.length) return;
  [q[i], q[j]] = [q[j], q[i]]; reorder(q);
};
export const playNext = (ep: Episode) => { markPod(`q:${ep.id}`, ep); reorder([ep, ...state.queue.filter(q => q.id !== ep.id)]); };
export const clearQueue = () => { state.queue.forEach(q => markPod(`q:${q.id}`, null)); reorder([]); };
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
  cancelWait(); endRun();
  if (audio) { remember(); audio.pause(); audio.removeAttribute('src'); audio.load(); }
  const m = ms(); if (m) { m.metadata = null; m.playbackState = 'none'; }
  set({ ep: null, loop: null, open: false, playing: false, time: 0, sleep: null });
}
