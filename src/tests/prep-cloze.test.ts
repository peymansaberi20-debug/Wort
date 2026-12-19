import test from 'node:test';
import assert from 'node:assert/strict';
import { PC_BANK, PC_TAGS, parsePc, pcGaps, pcPlain, pcSentence, isPcCorrect, normPc, pcNearHint, validatePc } from '../data/prepClozeData';
import { buildPrepClozePrompt, parsePrepClozeReply } from '../utils/prepClozePrompts';

const keyOf = (id: string) => pcGaps(parsePc(PC_BANK.find(t => t.id === id)!.markup)).map(g => g.ans);

test('بانک: شناسه یکتا، متن معتبر، برچسب‌ها درست، ترجمه دارد', () => {
  assert.equal(new Set(PC_BANK.map(t => t.id)).size, PC_BANK.length);
  assert.ok(PC_BANK.length >= 18);
  for (const t of PC_BANK) {
    const v = validatePc(t.markup, 8);
    assert.ok(v.ok, `${t.id}: ${v.error}`);
    assert.ok(t.fa.length > 60, `${t.id} fa`);
    for (const g of pcGaps(parsePc(t.markup))) {
      assert.ok((PC_TAGS as string[]).includes(g.tag), `${t.id} #${g.no} tag`);
      assert.ok(g.ans && !/\s/.test(g.ans), `${t.id} #${g.no} ans`);
    }
  }
});

test('بانک: تمرین‌های اصلی کاربر با کلید پاسخ او برابرند (متن‌های بدون تغییر)', () => {
  assert.deepEqual(keyOf('pc-lamarr'), ['Auf', 'in', 'in', 'am', 'in', 'Während', 'mit', 'für', 'In', 'für', 'zur', 'zur']);
  assert.deepEqual(keyOf('pc-freud'), ['Auf', 'in', 'in', 'in', 'in', 'Nach', 'an', 'auf', 'von', 'bei', 'über', 'im', 'der', 'in', 'auf', 'nach', 'an', 'nach', 'in', 'von', 'im', 'in', 'auf', 'bis']);
  assert.deepEqual(keyOf('pc-helfer'), ['in', 'im', 'in', 'mit', 'in', 'Nach', 'für', 'In', 'vor', 'mit', 'zwischen', 'von', 'aus', 'von', 'durch', 'Darin', 'während', 'Für', 'zu', 'am', 'an']);
  assert.deepEqual(keyOf('pc-plaschg'), ['in', 'in', 'in', 'für', 'mit', 'Unter', 'in', 'im', 'In', 'mit', 'auf', 'Nach', 'in', 'auf', 'Neben', 'an', 'In', 'um', 'Wegen', 'zu', 'aus']);
  assert.equal(keyOf('pc-bernhard').length, 16);
  assert.equal(keyOf('pc-rosenstein').length, 12);
});

test('تحلیل نشانه‌گذاری: پاسخ، جایگزین، برچسب، نکته', () => {
  const s = pcGaps(parsePc('Ich fahre {{mit;mod;mit + Dativ}} dem Bus {{zur|zu der;kon}} Arbeit und {{in|bei}} Wien.'));
  assert.equal(s.length, 3);
  assert.deepEqual([s[0].ans, s[0].tag, s[0].note], ['mit', 'mod', 'mit + Dativ']);
  assert.deepEqual([s[1].ans, s[1].alts, s[1].tag], ['zur', ['zu der'], 'kon']);
  assert.equal(s[2].tag, 'kas');
  assert.equal(pcPlain(parsePc('A {{b}} c'), true), 'A b c');
});

test('بررسی پاسخ: ادغام‌ها، حروف بزرگ، جایگزین‌ها', () => {
  const g = { ans: 'zur', alts: [] as string[] };
  assert.ok(isPcCorrect('zur', g));
  assert.ok(isPcCorrect('Zu der', g));
  assert.ok(isPcCorrect(' ZUR. ', g));
  assert.ok(!isPcCorrect('zu', g));
  assert.ok(!isPcCorrect('', g));
  assert.ok(isPcCorrect('bei', { ans: 'in', alts: ['bei'] }));
  assert.equal(normPc('Im'), 'in dem');
  assert.ok(pcNearHint('zu', g).includes('حرف اضافه درست'));
});

test('جملهٔ جای‌خالی', () => {
  const segs = parsePc('Das ist gut. Ich fahre {{mit}} dem Bus. Danach schlafe ich.');
  assert.equal(pcSentence(segs, 1, 'ohne'), 'Ich fahre ohne dem Bus.');
});

test('پرامپت و تجزیهٔ پاسخ AI', () => {
  const p = buildPrepClozePrompt({ lvl: 'B2', count: 12, topic: 'Umwelt', style: 'report', tags: ['gen', 'pro'] });
  for (const w of ['B2', 'genau 12', 'Umwelt', '{{Lösung', 'gen = ', 'pro = ']) assert.ok(p.includes(w), w);
  const reply = '```json\n{"title":"T","titleFa":"ت","fa":"ترجمه","text":"Wir fahren {{mit;mod}} dem Zug {{nach;lok}} Wien und bleiben {{bis;tem}} Montag {{in;lok}} der Stadt, weil wir dort Freunde haben."}\n```';
  const r = parsePrepClozeReply(reply, 4);
  assert.equal(r.title, 'T');
  assert.equal(pcGaps(parsePc(r.markup)).length, 4);
  assert.throws(() => parsePrepClozeReply('Nur Text ohne Lücken, aber lang genug, damit die Länge nicht stört, hier.', 4));
  const raw = parsePrepClozeReply('Ich wohne {{in}} Wien und arbeite {{bei}} einer Firma, {{seit}} drei Jahren schon, {{mit}} Freude.', 4);
  assert.equal(raw.title, 'Präpositionen-Lückentext');
});
