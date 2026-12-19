import test from 'node:test';
import assert from 'node:assert/strict';
import { wiktParsePage } from '../utils/wiktionary';

const PAGE = `== helfen ({{Sprache|Deutsch}}) ==
=== {{Wortart|Verb|Deutsch}} ===

{{Deutsch Verb Übersicht
|Präsens_ich=helfe
|Präteritum_ich=half
|Partizip II=geholfen
|Hilfsverb=haben
}}

{{Bedeutungen}}
:[1] jemandem Unterstützung geben, damit er etwas schafft

{{Synonyme}}
:[1] [[unterstützen]], [[beistehen]], [[assistieren]], [[zur Hand gehen]]
:[2] [[nützen]]

{{Gegenwörter}}
:[1] [[behindern]], [[schaden]]

{{Beispiele}}
:[1] Er hilft mir beim Umzug sehr gern.
`;

test('wiktionary parser reads {{Synonyme}} and {{Gegenwörter}} as plain words', () => {
  const [e] = wiktParsePage('helfen', PAGE);
  assert.equal(e.kind, 'verb');
  assert.deepEqual(e.syn, ['unterstützen', 'beistehen', 'assistieren', 'zur Hand gehen', 'nützen']);
  assert.deepEqual(e.ant, ['behindern', 'schaden']);
  assert.equal(e.perf, 'hat geholfen'); // bestehendes Verhalten unverändert
});

test('wiktionary parser: entry without those sections has no syn/ant', () => {
  const [e] = wiktParsePage('x', PAGE.replace(/\{\{Synonyme\}\}[\s\S]*\{\{Beispiele\}\}/, '{{Beispiele}}'));
  assert.equal(e.syn, undefined);
  assert.equal(e.ant, undefined);
});
