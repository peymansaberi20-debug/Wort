/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * WikiLesenLibrary.tsx — «Lesen با متن واقعی»: متن‌های زندهٔ ویکی‌پدیای آلمانی (CC BY-SA 4.0)
 *
 *  ۱) جست‌وجوی موضوع (یا یکی از موضوع‌های پیشنهادی) در de.wikipedia.org — مستقیم از مرورگر (CORS با origin=*)، بدون سرور
 *  ۲) انتخاب مقاله ← سطح (A2–C1) + حالت متن + طول
 *  ۳) «متن اصلی»: بخش‌هایی از خودِ مقاله بدون هیچ تغییر؛ هوش مصنوعی فقط سؤال می‌سازد
 *     «ساده‌شده»: هوش مصنوعی همان محتوا را به سطح تو بازنویسی می‌کند (فقط با حقایق مقاله) و سؤال می‌سازد
 *  ۴) آزمون ساخته‌شده با همان قالب Lesen به LesenTrainer برمی‌گردد (تایمر، تصحیح، کارنامه، چاپ، آرشیو)
 *
 * منبع و مجوز روی آزمون ذخیره و نمایش داده می‌شود. این آزمون‌ها فقط روی دستگاه خودت می‌مانند
 * (به بانک مشترک ابری فرستاده نمی‌شوند).
 */
import React, { useState } from 'react';
import { S, askJson } from '../utils/trainerKit';
import { LevelChips } from './trainerUI';
import { WikiHit, cutAtSentence, extractParagraphs, splitIntoParts, stripHtml, wikiUrl } from '../utils/wikiText';

interface WikiLesenLibraryProps {
  onBack: () => void;
  /** آزمون آمادهٔ Lesen (همان ساختار ReadingExam) */
  onExam: (exam: any) => void;
  onShowToast: (msg: string, isErr?: boolean) => void;
}

interface Q { id: number; question: string; options: string[]; correct: string; explanation?: string }
interface Part { partNumber: number; partTitle: string; instruction: string; strategyTip?: string; text: string; questions: Q[] }

const WP_API = 'https://de.wikipedia.org/w/api.php';
const TOPICS = ['Wien', 'Klimawandel', 'Photovoltaik', 'Migration', 'Gesundheit', 'Digitalisierung', 'Mozart', 'Fußball', 'Schule', 'Umweltschutz', 'Elektroauto', 'Ernährung'];
const LEVELS = ['A2', 'B1', 'B2', 'C1'] as const;
type Lvl = typeof LEVELS[number];
type Mode = 'simplified' | 'original';

const card = 'bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a]';

/** fetch با مهلت؛ خطای شبکه/HTTP به پیام فارسی */
const getJson = async (url: string, ms = 15000): Promise<any> => {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } catch (e: any) {
    throw new Error(e?.name === 'AbortError' ? 'پاسخی از ویکی‌پدیا نیامد (مهلت تمام شد). دوباره تلاش کن.' : 'اتصال به ویکی‌پدیا برقرار نشد. اینترنت را بررسی کن.');
  } finally {
    clearTimeout(t);
  }
};

const searchWiki = async (q: string): Promise<WikiHit[]> => {
  const url = `${WP_API}?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=10&srnamespace=0&format=json&origin=*`;
  const j = await getJson(url);
  return (j?.query?.search || []).map((s: any) => ({ title: String(s.title || ''), snippet: stripHtml(s.snippet || '') })).filter((h: WikiHit) => h.title);
};

const fetchExtract = async (title: string): Promise<string> => {
  const url = `${WP_API}?action=query&prop=extracts&explaintext=1&exsectionformat=plain&redirects=1&titles=${encodeURIComponent(title)}&format=json&formatversion=2&origin=*`;
  const j = await getJson(url, 20000);
  return String(j?.query?.pages?.[0]?.extract || '');
};

/* ── اعتبارسنجی خروجی هوش مصنوعی (همان قواعد LesenTrainer) ── */
const questionCheck = (x: any): Q => {
  const options: string[] = S.arr(S.req, 2)(x?.options);
  let correct = S.str()(x?.correct);
  if (!options.includes(correct)) {
    const near = options.find(o => o.trim().toLowerCase() === correct.toLowerCase());
    const li = /^[A-D]$/i.test(correct) ? 'ABCD'.indexOf(correct.toUpperCase()) : -1;
    if (near) correct = near; else if (li >= 0 && options[li]) correct = options[li]; else throw new Error('bad correct');
  }
  return { id: 0, question: S.req(x?.question), options, correct, explanation: S.str()(x?.explanation) };
};

const simplifiedCheck = (x: any): Part[] => {
  const parts: Part[] = [];
  (Array.isArray(x?.parts) ? x.parts : []).forEach((p: any) => {
    try {
      const questions = S.arr(questionCheck, 2)(p?.questions);
      parts.push({
        partNumber: parts.length + 1, partTitle: S.str()(p?.partTitle) || `Teil ${parts.length + 1}`,
        instruction: S.str()(p?.instruction), strategyTip: S.str()(p?.strategyTip), text: S.req(p?.text), questions
      });
    } catch { /* بخش نامعتبر حذف می‌شود */ }
  });
  if (!parts.length) throw new Error('empty');
  return parts;
};

const originalCheck = (texts: string[]) => (x: any): Part[] => {
  const parts: Part[] = [];
  const arr: any[] = Array.isArray(x?.parts) ? x.parts : [];
  texts.forEach((text, i) => {
    try {
      const p = arr[i];
      const questions = S.arr(questionCheck, 2)(p?.questions);
      parts.push({
        partNumber: parts.length + 1, partTitle: S.str()(p?.partTitle) || `Teil ${parts.length + 1}`,
        instruction: S.str()(p?.instruction), strategyTip: S.str()(p?.strategyTip), text, questions
      });
    } catch { /* بخش بدون سؤال معتبر حذف می‌شود */ }
  });
  if (!parts.length) throw new Error('empty');
  return parts;
};

const JSON_SHAPE = `{
  "parts": [
    {
      "partNumber": 1,
      "partTitle": "Teil 1: ...",
      "instruction": "Instruction in German",
      "strategyTip": "راهنمای استراتژی حل این بخش به فارسی...",
      %TEXTFIELD%
      "questions": [
        { "id": 1, "question": "Question in German", "options": ["Option A", "Option B", "Option C"], "correct": "Exact matching string from options", "explanation": "Begründung auf Deutsch + توضیح فارسی" }
      ]
    }
  ]
}`;

const wordsFor = (l: Lvl): string => (l === 'A2' ? '120-170' : l === 'B1' ? '190-260' : '260-340');

const promptSimplified = (title: string, source: string, level: Lvl, n: number): string =>
  `You are an experienced German teacher and exam writer. Below is the SOURCE TEXT from the German Wikipedia article "${title}".

SOURCE TEXT:
"""
${source}
"""

Create a reading comprehension test (Leseverstehen) at CEFR level ${level} with ${n} part(s), based ONLY on facts stated in the SOURCE TEXT (never add facts that are not in it).
- For each part: rewrite the matching portion of the source in clear German at level ${level} (vocabulary, sentence length and grammar suitable for ${level}; keep names, numbers and facts exactly); about ${wordsFor(level)} words per part; split the source across the parts in order.
- Each part has exactly 4 multiple-choice questions with exactly 3 options; "correct" must be the EXACT text of one option; the answer must be findable in that part's text. Number the questions sequentially across all parts.
- "strategyTip", and the Persian half of "explanation", are written in Persian.
Return ONLY a valid JSON object (no markdown, no extra text):
${JSON_SHAPE.replace('%TEXTFIELD%', '"text": "Rewritten German text of this part...",')}`;

const promptOriginal = (title: string, texts: string[], level: Lvl): string =>
  `You are an experienced German teacher and exam writer. Below are ${texts.length} text(s) taken unchanged from the German Wikipedia article "${title}".

${texts.map((t, i) => `TEXT ${i + 1}:\n"""\n${t}\n"""`).join('\n\n')}

Write the questions for a reading comprehension test (Leseverstehen) for learners at CEFR level ${level}. Do NOT rewrite or return the texts.
- For each TEXT (same order) create exactly 4 multiple-choice questions with exactly 3 options; "correct" must be the EXACT text of one option; the answer must be findable in that TEXT. Number the questions sequentially across all parts.
- Phrase the questions and the options in language suitable for ${level} (the texts themselves may be harder).
- "strategyTip", and the Persian half of "explanation", are written in Persian.
Return ONLY a valid JSON object (no markdown, no extra text):
${JSON_SHAPE.replace('%TEXTFIELD%', '')}`;

export const WikiLesenLibrary: React.FC<WikiLesenLibraryProps> = ({ onBack, onExam, onShowToast }) => {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<WikiHit[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [picked, setPicked] = useState<{ title: string; paras: string[] } | null>(null);
  const [loadingArticle, setLoadingArticle] = useState(false);
  const [level, setLevel] = useState<Lvl>('B1');
  const [mode, setMode] = useState<Mode>('simplified');
  const [nParts, setNParts] = useState(2);
  const [building, setBuilding] = useState(false);
  const [err, setErr] = useState('');

  const doSearch = async (q: string) => {
    const term = q.trim();
    if (!term || searching) return;
    setSearching(true); setErr(''); setPicked(null);
    try {
      const r = await searchWiki(term);
      setHits(r);
      if (!r.length) setErr('مقاله‌ای پیدا نشد؛ عبارت دیگری امتحان کن.');
    } catch (e: any) {
      setHits(null); setErr(e?.message || 'جست‌وجو انجام نشد.');
    } finally { setSearching(false); }
  };

  const pickArticle = async (title: string) => {
    if (loadingArticle) return;
    setLoadingArticle(true); setErr('');
    try {
      const paras = extractParagraphs(await fetchExtract(title));
      if (paras.join(' ').length < 400) {
        setErr('متن این مقاله برای تمرین خیلی کوتاه است؛ مقالهٔ دیگری انتخاب کن.');
      } else {
        setPicked({ title, paras });
      }
    } catch (e: any) {
      setErr(e?.message || 'دریافت مقاله انجام نشد.');
    } finally { setLoadingArticle(false); }
  };

  const build = async () => {
    if (!picked || building) return;
    setBuilding(true); setErr('');
    try {
      // سهم هر بخش از متن مقاله: ساده‌شده کمی بلندتر می‌خواند (AI فشرده می‌کند)، اصلی همان اندازهٔ خوانا
      const perPart = mode === 'original' ? (level === 'A2' ? 450 : level === 'B1' ? 600 : 800) : 700;
      const texts = splitIntoParts(picked.paras, nParts, perPart);
      if (!texts.length) throw new Error('متن کافی برای ساخت بخش‌ها پیدا نشد.');

      let parts: Part[];
      if (mode === 'original') {
        const t = texts.map(x => cutAtSentence(x, perPart * 2));
        parts = await askJson<Part[]>(promptOriginal(picked.title, t, level), originalCheck(t), { timeoutMs: 60000 });
      } else {
        parts = await askJson<Part[]>(promptSimplified(picked.title, texts.join('\n\n---\n\n'), level, texts.length), simplifiedCheck, { timeoutMs: 60000 });
      }
      let n = 1;
      parts.forEach(p => p.questions.forEach(q => { q.id = n++; }));
      if (n - 1 < 3) throw new Error('تعداد سؤال‌های معتبر کم بود؛ دوباره تلاش کن.');

      onExam({
        id: 'wiki_' + Date.now(),
        org: 'Wikipedia',
        level,
        title: `Wikipedia – ${picked.title}`,
        durationMinutes: 12 * parts.length + 6,
        parts,
        createdAt: new Date().toLocaleDateString('fa-IR'),
        source: {
          title: picked.title,
          url: wikiUrl(picked.title),
          license: 'CC BY-SA 4.0',
          mode: mode === 'original' ? 'متن اصلی' : 'ساده‌شده به سطح ' + level
        }
      });
    } catch (e: any) {
      const m = e instanceof Error && /[\u0600-\u06FF]/.test(e.message) ? e.message : 'ساخت آزمون انجام نشد؛ دوباره تلاش کن (کلید هوش مصنوعی را هم در تنظیمات بررسی کن).';
      setErr(m);
      onShowToast(m, true);
    } finally { setBuilding(false); }
  };

  const chip = (on: boolean) => `text-[12px] rounded-full px-3 py-1.5 border font-bold transition ${on ? 'bg-[#1f5fbf] text-white border-transparent' : 'bg-slate-50 dark:bg-[#141923] border-[#dde1ea] dark:border-[#333b4a] text-slate-700 dark:text-slate-200'}`;

  return (
    <div className={`${card} rounded-3xl p-5 md:p-6 shadow-sm space-y-4 text-right`}>
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
        <h2 className="font-extrabold text-base text-slate-900 dark:text-slate-100">📚 Lesen با متن واقعی (ویکی‌پدیا)</h2>
        <button onClick={onBack} className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">بازگشت</button>
      </div>

      <p className="text-[12px] leading-6 text-[#5d6676] dark:text-[#a3adbd]">
        متن‌ها زنده از ویکی‌پدیای آلمانی گرفته می‌شوند (مجوز CC BY-SA 4.0) و منبعشان روی آزمون نوشته می‌شود. این آزمون‌ها فقط روی دستگاه خودت ذخیره می‌شوند.
      </p>

      {/* جست‌وجو */}
      <div className="flex gap-2">
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') void doSearch(query); }}
          dir="ltr"
          placeholder="موضوع را بنویس… مثلاً Klimawandel"
          className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-[#dde1ea] dark:border-[#333b4a] bg-white dark:bg-[#141923] text-sm outline-none focus:ring-2 focus:ring-[#4385e8]"
        />
        <button
          onClick={() => void doSearch(query)}
          disabled={searching || !query.trim()}
          className="px-4 rounded-xl bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white text-sm font-bold disabled:opacity-40"
        >{searching ? '…' : '🔍'}</button>
      </div>
      <div className="flex flex-wrap gap-1.5" dir="ltr">
        {TOPICS.map(t => (
          <button key={t} onClick={() => { setQuery(t); void doSearch(t); }} className={chip(false)}>{t}</button>
        ))}
      </div>

      {err && <div className="text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl px-3 py-2 leading-6">{err}</div>}

      {/* نتایج */}
      {!picked && hits && hits.length > 0 && (
        <div className="rounded-2xl border border-[#dde1ea] dark:border-[#333b4a] divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {hits.map(h => (
            <button key={h.title} onClick={() => void pickArticle(h.title)} disabled={loadingArticle}
              className="w-full text-left px-3.5 py-3 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition disabled:opacity-50" dir="ltr">
              <b className="block text-sm text-slate-900 dark:text-slate-100">{h.title}</b>
              <span className="block text-[12px] text-[#5d6676] dark:text-[#a3adbd] leading-5 line-clamp-2">{h.snippet}</span>
            </button>
          ))}
        </div>
      )}
      {loadingArticle && <div className="text-sm text-[#5d6676] animate-pulse">⏳ در حال دریافت مقاله…</div>}

      {/* تنظیمات آزمون برای مقالهٔ انتخاب‌شده */}
      {picked && (
        <div className="rounded-2xl border border-[#1f5fbf]/40 bg-blue-50/40 dark:bg-blue-950/20 dark:border-[#7fb0ff]/30 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <b className="block text-sm text-slate-900 dark:text-slate-100 truncate" dir="ltr">{picked.title}</b>
              <a href={wikiUrl(picked.title)} target="_blank" rel="noopener noreferrer" className="text-[11px] text-[#1f5fbf] dark:text-[#7fb0ff] underline" dir="ltr">de.wikipedia.org · CC BY-SA 4.0</a>
            </div>
            <button onClick={() => setPicked(null)} className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold flex-shrink-0">مقالهٔ دیگر</button>
          </div>

          <div>
            <div className="text-[13px] font-bold mb-1.5">سطح:</div>
            <LevelChips value={level} onChange={l => setLevel(l as Lvl)} levels={LEVELS as unknown as string[]} />
          </div>

          <div>
            <div className="text-[13px] font-bold mb-1.5">حالت متن:</div>
            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => setMode('simplified')} className={chip(mode === 'simplified')}>✍️ ساده‌شده به سطح من</button>
              <button onClick={() => setMode('original')} className={chip(mode === 'original')}>📄 متن اصلی (بدون تغییر)</button>
            </div>
            <p className="text-[11px] text-[#5d6676] dark:text-[#a3adbd] mt-1.5 leading-5">
              {mode === 'original'
                ? 'بخش‌هایی از خودِ مقاله بدون هیچ دستکاری؛ فقط سؤال‌ها را معلم می‌سازد. برای B1 به بالا مناسب‌تر است.'
                : 'معلم همان محتوا را با واژگان و جملات سطح انتخابی بازنویسی می‌کند و فقط از حقایق مقاله استفاده می‌کند.'}
            </p>
          </div>

          <div>
            <div className="text-[13px] font-bold mb-1.5">طول:</div>
            <div className="flex gap-1.5">
              {[1, 2, 3].map(n => (
                <button key={n} onClick={() => setNParts(n)} className={chip(nParts === n)}>{n === 1 ? 'کوتاه (۱ بخش)' : n === 2 ? 'متوسط (۲ بخش)' : 'بلند (۳ بخش)'}</button>
              ))}
            </div>
          </div>

          <button
            onClick={() => void build()}
            disabled={building}
            className="w-full bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white py-3 rounded-xl font-bold text-sm shadow-md disabled:opacity-50"
          >
            {building ? '⏳ معلم در حال ساخت آزمون…' : '🚀 ساخت و شروع آزمون'}
          </button>
        </div>
      )}
    </div>
  );
};
