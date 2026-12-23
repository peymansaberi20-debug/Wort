import { test } from 'node:test';
import assert from 'node:assert/strict';

const disk = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => disk.get(k) ?? null,
  setItem: (k: string, v: string) => { disk.set(k, String(v)); },
  removeItem: (k: string) => { disk.delete(k); },
};
const { collectExtras, restoreExtras } = await import('../utils/extrasStore');
const { markPod } = await import('../utils/podSync');
const { splitByParts, parseParts } = await import('../utils/podAlign');

const get = (k: string) => JSON.parse(disk.get(k) || 'null');
const put = (k: string, v: unknown) => disk.set(k, JSON.stringify(v));
/** دستگاه دوم: حافظهٔ خودش، سپس ادغام با ابر */
const device = (data: Record<string, unknown>) => { disk.clear(); Object.entries(data).forEach(([k, v]) => put(k, v)); };

test('follows, loved, queue and progress travel to a second device', () => {
  device({
    wb_podcast_fav_v1: [{ id: 1, title: 'A' }],
    wb_podcast_fav_ep_v1: [{ id: 10 }],
    wb_pod_state_v1: { rate: 1, queue: [{ id: 11 }], recent: [{ ep: { id: 12 }, pos: 90, at: 500 }] },
  });
  const cloud = collectExtras();
  device({ wb_pod_state_v1: { rate: 1.5, queue: [], recent: [] } });
  restoreExtras(cloud);
  assert.deepEqual(get('wb_podcast_fav_v1').map((x: any) => x.id), [1]);
  assert.deepEqual(get('wb_podcast_fav_ep_v1').map((x: any) => x.id), [10]);
  assert.equal(get('wb_pod_state_v1').queue[0].id, 11);
  assert.equal(get('wb_pod_state_v1').recent[0].pos, 90);
  assert.equal(get('wb_pod_state_v1').rate, 1.5);
});

test('an unfollow is not undone by a device that still has the show', () => {
  device({ wb_podcast_fav_v1: [{ id: 1 }, { id: 2 }] });
  const old = collectExtras();
  put('wb_podcast_fav_v1', [{ id: 2 }]);
  markPod('fav:1', null);
  const cloud = collectExtras();
  device({ wb_podcast_fav_v1: [{ id: 1 }, { id: 2 }] });
  restoreExtras(cloud);
  assert.deepEqual(get('wb_podcast_fav_v1').map((x: any) => x.id), [2]);
  restoreExtras(old);
  assert.deepEqual(get('wb_podcast_fav_v1').map((x: any) => x.id), [2]);
});

test('translation highlight keeps the original text', () => {
  const fa = 'من امروز به خانه می‌روم.';
  const parts = parseParts('"خانه" | می روم | سگ', fa);
  assert.deepEqual(parts, ['خانه', 'می روم']);
  const out = splitByParts(fa, parts);
  assert.equal(out.map(p => p.text).join(''), fa);
  assert.deepEqual(out.filter(p => p.hit).map(p => p.text), ['خانه', 'می‌روم']);
});
