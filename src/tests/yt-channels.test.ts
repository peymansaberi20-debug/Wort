import { test } from 'node:test';
import assert from 'node:assert/strict';
const disk = new Map<string, string>();
(globalThis as any).localStorage = { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => { disk.set(k, v); }, removeItem: (k: string) => { disk.delete(k); } };
const { parseChannel, toggleChannel } = await import('../utils/ytChannels');
const { followedChannels, followed, loadLib } = await import('../utils/videoLib');

test('channel input and follow toggle', () => {
  const id = 'UC' + 'a'.repeat(22);
  assert.deepEqual(parseChannel(`https://youtube.com/channel/${id}`), { id });
  assert.deepEqual(parseChannel('https://www.youtube.com/@EasyGerman/videos'), { handle: '@EasyGerman' });
  assert.equal(parseChannel('easy german'), null);
  toggleChannel({ id, title: 'x', art: '' });
  assert.equal(followedChannels(loadLib()).length, 1);
  assert.equal(followed(loadLib()).length, 0);
  toggleChannel({ id, title: 'x', art: '' });
  assert.equal(followedChannels(loadLib()).length, 0);
});
