/** npx tsx src/tests/separable.test.ts */
import assert from 'node:assert/strict';
import { acceptLemma, cueContext, mayBeSeparable, particlesIn, sentenceAt } from '../utils/separable';

const S = 'Ich rufe  dich nicht an.';
assert.deepEqual(particlesIn(S), ['an']);
assert.ok(mayBeSeparable('rufe', S));
assert.ok(mayBeSeparable('an', S));
assert.ok(!mayBeSeparable('dich', S));
assert.ok(!mayBeSeparable('warte', 'Ich warte auf dich.'));
assert.ok(mayBeSeparable('steht', 'Er steht auf und geht.'));
assert.ok(mayBeSeparable('Ruf', 'Ruf mich an!'));
assert.ok(mayBeSeparable('rufe', 'Ich rufe dich morgen\nan.'));
assert.ok(!mayBeSeparable('Haus', 'Das Haus sieht gut aus.'));
assert.equal(acceptLemma('an|rufen', S), 'anrufen');
assert.equal(acceptLemma('rufen', S), '');
assert.equal(acceptLemma('abholen', S), '');
assert.equal(sentenceAt('Er kommt z. B. am 3. Mai an. Gut.', 3), 'Er kommt z. B. am 3. Mai an.');
assert.equal(cueContext(['Hallo.', 'Ich rufe dich', 'morgen an.', 'Gut.'], 1), 'Ich rufe dich\nmorgen an.');
assert.equal(cueContext(['Hallo.', 'Ich rufe dich', 'morgen an.', 'Gut.'], 2), 'Ich rufe dich\nmorgen an.');
console.log('separable: OK');
