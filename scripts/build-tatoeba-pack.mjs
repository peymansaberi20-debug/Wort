/**
 * build-tatoeba-pack.mjs — ساخت «بستهٔ جمله‌های واقعی» از صادرات رسمی Tatoeba
 *
 * استفاده:
 *   node scripts/build-tatoeba-pack.mjs deu_sentences.tsv public/data/tatoeba-de.json
 *
 * ورودی: فایل هفتگی Tatoeba (id <tab> lang <tab> text)
 *   https://downloads.tatoeba.org/exports/per_language/deu/deu_sentences.tsv.bz2
 * خروجی: JSON فشرده  { v, src, license, url, built, count, s: [[id, "متن", "A1|A2|B1|B2"], …] }
 *
 * منبع و مجوز: Tatoeba.org — CC BY 2.0 FR (بخشی CC0). ذکر منبع در برنامه انجام می‌شود
 * و هر جمله با id خودش به صفحهٔ نویسندهٔ آن در Tatoeba لینک می‌شود.
 *
 * سطح‌بندی «تقریبی» است (طول، جملهٔ پیرو/موصولی، زمان‌های سخت‌تر) — Tatoeba سطح CEFR ندارد.
 * بدون هیچ وابستگی؛ فقط Node 18+.
 */
import fs from 'node:fs';

const [, , inFile = 'deu_sentences.tsv', outFile = 'public/data/tatoeba-de.json'] = process.argv;

/** سقف تعداد جمله در هر سطح (حجم خروجی ≈ ۶۰۰–۸۰۰ کیلوبایت) */
const CAPS = { A1: 1200, A2: 2200, B1: 2600, B2: 1800 };

const ALLOWED = /^[A-Za-zÄÖÜäöüß,.!?'’ -]+$/;
const BLOCK = /\b(scheiß\w*|fick\w*|arsch\w*|wichs\w*|hure\w*|nutte\w*|schwuchtel\w*|neger\w*|nazi\w*|hitler\w*|vergewalt\w*|selbstmord\w*|umbringen|töten|erschießen|erschossen|mord\w*|terror\w*|porno\w*|sex\w*|kack\w*|pissen?|verdammt\w*|idiot\w*|dumm\w*|blöd\w*)\b/i;
const NAMES = /\b(Tom|Maria|Mary|John|Marika|Muiriel)\b/;

const SUB_CLAUSE = /(^|,\s*)(dass|weil|wenn|ob|obwohl|damit|nachdem|bevor|während|falls|sodass|indem|seitdem|solange|sobald|ehe|sofern|als|wie)\b/i;
const REL_CLAUSE = /,\s*(der|die|das|den|dem|dessen|deren|welche[rsmn]?|was|wo)\b/i;
const KONJ = /\b(würde|würden|würdest|würdet|hätte|hätten|hättest|hättet|wäre|wären|wärst|wärt|könnte|könnten|könntest|müsste|müssten|dürfte|dürften|gäbe|käme|ginge|wüsste)\b/i;
const PASSIV = /\b(wird|werden|wurde|wurden|worden)\b/i;
const PERFEKT = /\b(hat|haben|hatte|hatten|ist|sind|bin|bist|seid)\b.*\bge[a-zäöüß]{2,}(t|en)\b/i;
const ZU_INF = /\bum\b.*\bzu\b|\bzu\s+[a-zäöüß]+en\b/i;

/** حدس سطح: A1 ساده و کوتاه … B2 ساختارهای پیچیده */
const levelOf = (text, nWords) => {
  const commas = (text.match(/,/g) || []).length;
  const sub = SUB_CLAUSE.test(text);
  const rel = REL_CLAUSE.test(text);
  if ((KONJ.test(text) && nWords >= 9) || (PASSIV.test(text) && nWords >= 8) || (sub && rel) ||
      (nWords >= 13 && (sub || rel)) || (sub && commas >= 2 && nWords >= 11)) return 'B2';
  if (sub || rel || ZU_INF.test(text) || nWords >= 11 || (PERFEKT.test(text) && nWords >= 8)) return 'B1';
  if (nWords >= 6 || PERFEKT.test(text)) return 'A2';
  return 'A1';
};

/** مرتب‌سازی تصادفی ولی تکرارپذیر (بر اساس id) */
const hash = (n) => Math.imul(n >>> 0, 2654435761) >>> 0;

/** فیلتر کیفیت: فقط جملهٔ تمیز و آموزشی */
const accept = (id, text) => {
  if (text.length < 12 || text.length > 140) return null;
  if (!ALLOWED.test(text)) return null;                    // رقم، گیومه، پرانتز، نمادها و … رد
  if (!/^[A-ZÄÖÜ]/.test(text) || !/[.!?]$/.test(text)) return null;
  if (/\.{2,}|\s{2,}|\s[,.!?]|[,;]{2,}/.test(text)) return null;
  if (BLOCK.test(text)) return null;
  const words = text.split(' ');
  if (words.length < 3 || words.length > 16) return null;
  if (words.some(w => w.length > 22 || (w.length > 2 && w === w.toUpperCase() && /[A-ZÄÖÜ]/.test(w)))) return null;
  if (NAMES.test(text) && hash(id) % 10 >= 4) return null;  // جمله‌های «Tom/Maria» زیادند؛ فقط ۴۰٪ نگه داشته می‌شود
  return words.length;
};

const raw = fs.readFileSync(inFile, 'utf8').split('\n');
const seen = new Set();
const pools = { A1: [], A2: [], B1: [], B2: [] };
let total = 0;
for (const line of raw) {
  const [idS, lang, textRaw] = line.split('\t');
  if (lang !== 'deu' || !textRaw) continue;
  total++;
  const id = Number(idS);
  if (!Number.isFinite(id)) continue;
  const text = textRaw.trim();
  const n = accept(id, text);
  if (!n) continue;
  const key = text.toLowerCase();
  if (seen.has(key)) continue;
  seen.add(key);
  pools[levelOf(text, n)].push([id, text]);
}

const out = [];
for (const lvl of Object.keys(CAPS)) {
  const sorted = pools[lvl].sort((a, b) => hash(a[0]) - hash(b[0])).slice(0, CAPS[lvl]);
  for (const [id, text] of sorted) out.push([id, text, lvl]);
  console.log(`${lvl}: ${pools[lvl].length} candidates → ${sorted.length} kept`);
}

fs.mkdirSync(outFile.replace(/[^/\\]+$/, '') || '.', { recursive: true });
fs.writeFileSync(outFile, JSON.stringify({
  v: 1,
  src: 'Tatoeba',
  license: 'CC BY 2.0 FR',
  url: 'https://tatoeba.org',
  built: new Date().toISOString().slice(0, 10),
  count: out.length,
  s: out
}));
console.log(`German sentences read: ${total} · pack: ${out.length} sentences → ${outFile} (${(fs.statSync(outFile).size / 1024).toFixed(0)} KB)`);
