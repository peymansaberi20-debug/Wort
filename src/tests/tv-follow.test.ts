import { test } from 'node:test';
import assert from 'node:assert/strict';

const disk = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => disk.get(k) ?? null,
  setItem: (k: string, v: string) => { disk.set(k, String(v)); },
  removeItem: (k: string) => { disk.delete(k); },
};
const { collectExtras, restoreExtras, extrasMissingIn } = await import('../utils/extrasStore');
const { followed, showOf, toggleFollow, loadLib, patch } = await import('../utils/videoLib');
const { showEpisodes } = await import('../utils/tvFeed');

const show = { channel: 'ARD', topic: 'Tagesschau' };
const names = () => followed(loadLib()).map(r => r.follow!.topic);
const tick = () => new Promise(r => setTimeout(r, 5));

test('follow and unfollow survive backup and cloud merge; other data stays', async () => {
  disk.clear();
  patch('mediathek:x', { saved: true });
  toggleFollow(show);
  const backup = collectExtras();
  assert.equal(extrasMissingIn(backup), false);

  disk.clear();
  patch('f_1', { name: 'Ordner' });
  restoreExtras(backup);
  assert.deepEqual(names(), ['Tagesschau']);
  assert.ok(loadLib().some(r => r.id === 'f_1'));
  assert.ok(loadLib().some(r => r.id === 'mediathek:x' && r.saved));

  await tick();
  toggleFollow(show);
  assert.equal(extrasMissingIn(backup), true);
  restoreExtras(backup); // پشتیبان قدیمی، لغو را برنمی‌گرداند
  assert.deepEqual(names(), []);
  await tick();
  toggleFollow(show);
  assert.deepEqual(names(), ['Tagesschau']);
});

test('show of an old saved hit, and exact channel/topic filtering', async () => {
  assert.deepEqual(showOf({ src: 'mediathek', id: '1', title: 't', by: 'ARD · Tagesschau', page: '' }), show);
  assert.equal(showOf({ src: 'youtube', id: '1', title: 't', by: 'ARD', page: '' }), null);
  const item = (url: string, topic: string) => ({ channel: 'ARD', topic, title: url, url_video: `https://x/${url}`, timestamp: 1, duration: 600 });
  (globalThis as any).fetch = async () => ({ ok: true, json: async () => ({ result: { results: [item('a', 'Tagesschau'), item('a', 'Tagesschau'), item('b', 'Tagesschau 24')] } }) });
  const eps = await showEpisodes(show);
  assert.deepEqual(eps.map(e => e.title), ['a']);
  assert.equal(eps[0].mins, 10);
});
