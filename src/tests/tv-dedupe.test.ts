import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dedupeHits, topicKey } from '../utils/tvDedupe';
import type { VideoHit } from '../utils/videoSearch';

const hit = (id: string, title: string, topic: string, secs: number, subs = '', ts = 0): VideoHit =>
  ({ src: 'mediathek', id, title, topic, secs, subs, ts, by: '', page: id });
const ids = (l: VideoHit[]) => l.map(h => h.id);

test('one copy per episode, subtitled first, order kept', () => {
  assert.deepEqual(ids(dedupeHits([
    hit('a', 'Vulkane (mit Gebärdensprache)', 'Terra X-Show Kids', 2600),
    hit('b', 'Ozeane', 'Terra X', 1000),
    hit('c', 'Vulkane', 'Terra X Show Kids', 2601, 's'),
    hit('d', 'Vulkane (Audiodeskription)', 'Die große Terra X-Show Kids', 2600),
  ])), ['c', 'b']);
});

test('same title is not enough', () => {
  const list = [
    hit('1', 'Folge 1', 'Serie A', 1500), hit('2', 'Folge 1', 'Serie B', 1500),
    hit('3', 'Nachrichten', 'logo!', 500, '', 0), hit('4', 'Nachrichten', 'logo!', 530, '', 5 * 86400),
  ];
  assert.equal(dedupeHits(list).length, 4);
});

test('spelling variants of a programme share one key', () => {
  assert.equal(topicKey('Terra X-Show Kids'), topicKey('Terra X  Show kids'));
});
