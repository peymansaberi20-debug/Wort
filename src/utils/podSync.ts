/**
 * همگام‌سازی پادکست بین دستگاه‌ها: دنبال‌شده‌ها، محبوب‌ها، صف پخش، جای پخش و «شنیده‌شده‌ها».
 *
 * خود فهرست‌ها همان‌جای قبلی در localStorage می‌مانند. این‌جا یک «دفتر تغییرات» کنارشان نگه داشته می‌شود
 * (جزو فهرست‌های جانبی ابر) با زمان هر تغییر و نشانِ حذف، تا حذفِ یک دستگاه با ادغام برنگردد.
 */
export const POD_SYNC = 'wb_pod_sync_v1';
export const POD_SYNCED_EVENT = 'wb-pod-synced';

const FAV = 'wb_podcast_fav_v1';
const LOVED = 'wb_podcast_fav_ep_v1';
const DONE = 'wb_podcast_done_v1';
const STATE = 'wb_pod_state_v1';

interface Entry { id: string; updatedAt: number; del?: boolean; v?: any }

const read = <T,>(k: string, d: T): T => { try { return (JSON.parse(localStorage.getItem(k) || 'null') as T) ?? d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* حافظه پر */ } };
const emit = (name: string) => { try { window.dispatchEvent(new CustomEvent(name)); } catch { /* ignore */ } };

/** سقف مواردِ جای پخش و شنیده‌شده، تا دفتر بی‌نهایت بزرگ نشود */
const trim = (list: Entry[]): Entry[] => {
  const cap = (prefix: string, max: number) => {
    const old = list.filter(e => e.id.startsWith(prefix)).sort((a, b) => b.updatedAt - a.updatedAt).slice(max);
    if (old.length) { const drop = new Set(old.map(e => e.id)); list = list.filter(e => !drop.has(e.id)); }
  };
  cap('prog:', 60); cap('done:', 100);
  return list;
};

/** ثبت یک تغییر. v = null یعنی حذف. silent = آپلود فوری لازم نیست */
export function markPod(id: string, v: unknown, silent = false): void {
  const entry: Entry = v === null ? { id, updatedAt: Date.now(), del: true } : { id, updatedAt: Date.now(), v };
  write(POD_SYNC, trim([entry, ...read<Entry[]>(POD_SYNC, []).filter(e => e.id !== id)]));
  if (!silent) emit('wb-extras-changed');
}

/** داده‌هایی که پیش از این نسخه ذخیره شده‌اند یک بار وارد دفتر می‌شوند (با کمترین اولویت) */
export function capturePods(): void {
  const list = read<Entry[]>(POD_SYNC, []);
  const have = new Set(list.map(e => e.id));
  const add: Entry[] = [];
  const put = (id: string, v: unknown, updatedAt = 1) => { if (!have.has(id)) { have.add(id); add.push({ id, updatedAt, v }); } };
  const st = read<any>(STATE, {});
  read<any[]>(FAV, []).forEach(s => put(`fav:${s.id}`, s));
  read<any[]>(LOVED, []).forEach(e => put(`love:${e.id}`, e));
  (st.queue || []).forEach((e: any) => put(`q:${e.id}`, e));
  (st.recent || []).forEach((r: any) => put(`prog:${r.ep.id}`, r, r.at || 1));
  read<any[]>(DONE, []).forEach(e => put(`done:${e.id}`, e, e.at || 1));
  if (add.length) write(POD_SYNC, trim([...list, ...add]));
}

/** دفتر ادغام‌شده را روی فهرست‌های خود برنامه اعمال می‌کند */
export function applyPods(): void {
  const list = read<Entry[]>(POD_SYNC, []);
  if (!list.length) return;
  let changed = false;
  const save = (k: string, before: unknown, after: unknown) => {
    if (JSON.stringify(before) !== JSON.stringify(after)) { write(k, after); changed = true; }
  };
  const of = (p: string) => list.filter(e => e.id.startsWith(p));

  /** فهرست‌های «هست/نیست»: حذف‌شده‌ها برداشته و تازه‌ها اضافه می‌شوند */
  const members = (cur: any[], prefix: string, newFirst: boolean): any[] => {
    const all = of(prefix);
    const dead = new Set(all.filter(e => e.del).map(e => e.id.slice(prefix.length)));
    const have = new Set(cur.map(x => String(x.id)));
    const fresh = all.filter(e => !e.del && e.v && !have.has(String(e.v.id)))
      .sort((a, b) => (newFirst ? b.updatedAt - a.updatedAt : a.updatedAt - b.updatedAt)).map(e => e.v);
    const kept = cur.filter(x => !dead.has(String(x.id)));
    return newFirst ? [...fresh, ...kept] : [...kept, ...fresh];
  };
  /** فهرست‌های زمان‌دار: برای هر قسمت، تازه‌ترین نسخه */
  const latest = (cur: any[], prefix: string, key: (x: any) => number, max: number): any[] => {
    const map = new Map<number, any>(cur.map(x => [key(x), x]));
    for (const e of of(prefix)) {
      if (!e.v) continue;
      const old = map.get(key(e.v));
      if (!old || (e.v.at || 0) > (old.at || 0)) map.set(key(e.v), e.v);
    }
    return [...map.values()].sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, max);
  };

  const fav = read<any[]>(FAV, []), loved = read<any[]>(LOVED, []), done = read<any[]>(DONE, []);
  save(FAV, fav, members(fav, 'fav:', true));
  save(LOVED, loved, members(loved, 'love:', true));
  save(DONE, done, latest(done, 'done:', x => x.id, 100));
  const marks = read<any[]>('wb_pod_marks_v1', []);
  const gone = new Set(of('mark:').filter(e => e.del).map(e => e.id.slice(5)));
  save('wb_pod_marks_v1', marks, latest(marks.filter(m => !gone.has(String(m.id))), 'mark:', x => x.id, 1000));
  const st = read<any>(STATE, {});
  const order: number[] = list.find(e => e.id === 'qorder')?.v || [];
  const at = (e: any) => { const i = order.indexOf(e.id); return i < 0 ? order.length : i; };
  const queue = st.queue || [], recent = st.recent || [];
  save(STATE, { ...st, queue, recent }, { ...st, queue: members(queue, 'q:', false).sort((a, b) => at(a) - at(b)), recent: latest(recent, 'prog:', r => r.ep.id, 40) });
  if (changed) emit(POD_SYNCED_EVENT);
}
