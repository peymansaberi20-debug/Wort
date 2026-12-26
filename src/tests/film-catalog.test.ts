import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify } from '../utils/filmCatalog';
import type { VideoHit } from '../utils/videoSearch';

const h = (id: string, title: string, topic: string, secs: number, subs = ''): VideoHit =>
  ({ src: 'mediathek', id, title, topic, secs, subs, by: '', page: id });

test('films, series and subtitle priority', () => {
  const r = classify([
    h('1', 'Der große Film', 'Spielfilm', 5400),
    h('2', 'Anfang (S01/E01)', 'Die Serie', 1500),
    h('3', 'Ende (S01/E02)', 'Die Serie', 1500, 'x'),
    h('4', 'Bericht über das Festival', 'Nachrichten', 600),
    h('5', 'Allein', 'Drama am Freitag', 5400, 'x'),
  ]);
  assert.deepEqual(r.map(i => [i.title, i.series, i.subs]), [['Die Serie', true, true], ['Allein', false, true], ['Der große Film', false, false]]);
});
