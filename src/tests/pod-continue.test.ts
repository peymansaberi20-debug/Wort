import { test } from 'node:test';
import assert from 'node:assert/strict';

const disk = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => disk.get(k) ?? null,
  setItem: (k: string, v: string) => { disk.set(k, String(v)); },
  removeItem: (k: string) => { disk.delete(k); },
};
const get = (k: string) => JSON.parse(disk.get(k) || 'null');
disk.set('wb_pod_state_v1', JSON.stringify({ rate: 1, queue: [{ id: 1 }], recent: [{ ep: { id: 1 }, pos: 90, at: 500 }, { ep: { id: 2 }, pos: 5, at: 400 }] }));
disk.set('wb_podcast_fav_ep_v1', JSON.stringify([{ id: 1 }]));
const { hideRecent } = await import('../utils/podPlayer');
const { applyPods } = await import('../utils/podSync');

test('hiding from Weiter keeps progress, queue and loved, and survives sync', () => {
  hideRecent(1);
  const s = get('wb_pod_state_v1');
  assert.equal(s.recent[0].hidden, true);
  assert.equal(s.recent[0].pos, 90);
  assert.ok(!s.recent[1].hidden);
  assert.equal(s.queue.length, 1);
  assert.equal(get('wb_podcast_fav_ep_v1').length, 1);
  // نسخهٔ کهنهٔ دستگاه، آیتم را برنمی‌گرداند
  disk.set('wb_pod_state_v1', JSON.stringify({ ...s, recent: [{ ep: { id: 1 }, pos: 90, at: 500 }] }));
  applyPods();
  assert.equal(get('wb_pod_state_v1').recent[0].hidden, true);
});
