/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * B2GrammarHub.tsx — هاب تمرین گرامر B2: Konjunktiv II، Passiv، Trennbare Verben
 *
 * سه تمرین در یک کامپوننت:
 *   ۱) Konjunktiv II — تبدیل Indikativ به Konjunktiv II (hätte/wäre/würde + …)
 *   ۲) Passiv — تبدیل Aktiv به Passiv (werden + Partizip II) و برعکس
 *   ۳) Trennbare Verben — تشخیص پیشوند و جایگاه آن در جملهٔ اصلی/پیرو
 *
 * هر تمرین با AI ساخته می‌شود (نمونهٔ Indikativ + پاسخ Konjunktiv II/Passiv + ترجمهٔ فارسی).
 * الگو از KonnektorTrainer گرفته شده — آرشیو، چت با معلم، چاپ A4.
 */

import React, { useState, useEffect, useRef } from 'react';
import { describeAiError, generateText, hasApiKey } from '../utils/aiProvider';
import { Lvl, LVL_ORDER } from '../data/konnektorenData';
import { ArchivePanel, ArchiveRow, CountChips, LevelChips, MiniChip, PrimaryBtn, PrintPreview, Section, ArcBtn, faDate, prFa, prG, toFa, useConfirm } from './trainerUI';
import { useGramHeader } from './GameTab';
import { X } from 'lucide-react';
import { EXTRA } from '../data/konjPassivData';
import { pushAiBank, fetchAiBank, aiBankMarkSeen, aiBankSeenIds, mergeAiBank } from '../utils/aiBank';
import { greetFirst } from '../utils/userName';
import { showToast } from '../utils/feedback';
import { cardStack as card } from './ui';

import { ModalBackdrop } from './ModalBackdrop';
type HubMode = 'konjunktiv' | 'passiv' | 'trennbar';

interface B2Item {
  id: string;
  prompt: string;   // سؤال آلمانی (Indikativ / Aktiv / جمله با پیشوند جداشدنی)
  answer: string;   // پاسخ درست آلمانی
  fa: string;       // ترجمهٔ فارسی پاسخ
  hint?: string;    // راهنمایی کوتاه فارسی
  rule?: string;    // قاعدهٔ گرامری فارسی
  level: string;
  alt?: string[];   // پاسخ‌های درست دیگر
  mode?: HubMode;
  chats?: { role: 'user' | 'ai'; text: string }[];
}

interface B2Arch { id: string; ts: number; mode: HubMode; level: string; count: number; items: B2Item[] }

const ARCH_KEY = 'wb_b2grammar_arch_v1';
const BANK_KEY = 'b2grammar';
const load = <T,>(k: string, d: T): T => { try { const v = JSON.parse(localStorage.getItem(k) || ''); return v ?? d; } catch { return d; } };
const save = (k: string, v: any) => { try { localStorage.setItem(k, JSON.stringify(v.slice(0, 30))); } catch { /* ignore */ } };

const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const norm = (s: string) => (s || '').trim().toLowerCase().replace(/[.,!?;:"„""']+$/g, '').replace(/^[.,!?;:"„""']+/g, '').replace(/\s+/g, ' ');
// علائم نگارشی، نقل‌قول و خط | در مقایسه اثر ندارند
const loose = (s: string) => norm((s || '').replace(/\|/g, '').replace(/[.,!?;:"„“”'’]/g, ' '));
const matchAns = (a: string, it: B2Item) => [it.answer, ...(it.alt || [])].some(x => loose(a) === loose(x));

const WRONG_KEY = 'wb_b2grammar_wrong_v1';
const loadWrong = (m: HubMode) => load<B2Item[]>(WRONG_KEY, []).filter(x => x.mode === m);
const setWrong = (it: B2Item, m: HubMode, ok: boolean) => {
  const rest = load<B2Item[]>(WRONG_KEY, []).filter(x => x.prompt !== it.prompt);
  try { localStorage.setItem(WRONG_KEY, JSON.stringify((ok ? rest : [{ ...it, mode: m }, ...rest]).slice(0, 100))); } catch { /* ignore */ }
};

const FOCUS: Record<HubMode, string[]> = {
  konjunktiv: ['ترکیبی', 'Wünsche', 'Irreale Bedingungen', 'Höfliche Bitten & Ratschläge', 'Vergangenheit (hätte/wäre + Partizip II)', 'Konjunktiv I (indirekte Rede)', 'als ob / irreale Folgen'],
  passiv: ['ترکیبی', 'Präsens/Präteritum', 'Perfekt (worden)', 'Passiv mit Modalverben', 'Zustandspassiv (sein)', 'Plusquamperfekt & Futur', 'Passiversatzformen'],
  trennbar: ['ترکیبی', 'Alltag', 'Beruf', 'Nebensätze', 'Perfekt (ge-)']
};

const GUIDE: Record<HubMode, [string, string][]> = {
  konjunktiv: [['آرزو', 'Wenn ich mehr Zeit hätte!'], ['شرط غیرواقعی', 'Wenn ich reich wäre, würde ich reisen.'], ['خواهش مؤدبانه', 'Könnten Sie mir helfen?'], ['گذشته', 'Ich hätte früher kommen sollen.']],
  passiv: [['Präsens', 'Das Haus wird gebaut.'], ['Präteritum', 'Das Haus wurde gebaut.'], ['Perfekt', 'Das Haus ist gebaut worden.'], ['با Modalverb', 'Das Haus muss gebaut werden.']],
  trennbar: [['جملهٔ اصلی', 'Ich rufe dich an.'], ['جملهٔ پیرو', '…, weil ich dich anrufe.'], ['Perfekt', 'Ich habe dich angerufen.'], ['با zu', 'Ich versuche, dich anzurufen.']]
};

// بانک آماده (بدون معلم و اینترنت): [سؤال، پاسخ، ترجمه، قاعده]
const STATIC: Record<HubMode, [string, string, string, string][]> = {
  konjunktiv: [
    ['Ich habe keine Zeit. (Wunsch: Wenn …!)', 'Wenn ich Zeit hätte!', 'کاش وقت داشتم!', 'haben ← hätte'],
    ['Er ist nicht hier. (Wunsch: Wenn …!)', 'Wenn er hier wäre!', 'کاش اینجا بود!', 'sein ← wäre'],
    ['Du solltest mehr schlafen. → An deiner Stelle …', 'An deiner Stelle würde ich mehr schlafen.', 'جای تو بودم بیشتر می‌خوابیدم.', 'würde + Infinitiv'],
    ['Helfen Sie mir! (höflich mit „könnten“)', 'Könnten Sie mir helfen?', 'ممکن است کمکم کنید؟', 'خواهش مؤدبانه: könnten + Infinitiv'],
    ['Ich habe nicht gelernt. (Wunsch: Wenn … nur …!)', 'Wenn ich nur gelernt hätte!', 'کاش درس خوانده بودم!', 'گذشته: hätte + Partizip II'],
    ['Sie ist nicht früher gekommen. (Wunsch: Wenn … doch …!)', 'Wenn sie doch früher gekommen wäre!', 'کاش زودتر آمده بود!', 'گذشته: wäre + Partizip II']
  ],
  passiv: [
    ['Der Mechaniker repariert das Auto. (Passiv)', 'Das Auto wird vom Mechaniker repariert.', 'ماشین توسط مکانیک تعمیر می‌شود.', 'wird + Partizip II'],
    ['Man baute die Brücke 1990. (Passiv)', 'Die Brücke wurde 1990 gebaut.', 'پل در ۱۹۹۰ ساخته شد.', 'wurde + Partizip II'],
    ['Man hat den Brief verschickt. (Passiv)', 'Der Brief ist verschickt worden.', 'نامه فرستاده شده است.', 'ist + Partizip II + worden'],
    ['Man muss das Formular ausfüllen. (Passiv)', 'Das Formular muss ausgefüllt werden.', 'فرم باید پر شود.', 'Modalverb + Partizip II + werden'],
    ['Die Gäste werden vom Chef begrüßt. (Aktiv)', 'Der Chef begrüßt die Gäste.', 'رئیس به مهمان‌ها خوشامد می‌گوید.', 'von + Dativ ← فاعل'],
    ['Man öffnet das Geschäft. → Ergebnis (Zustandspassiv)', 'Das Geschäft ist geöffnet.', 'مغازه باز است.', 'sein + Partizip II']
  ],
  trennbar: [
    ['Ich rufe dich morgen an.', 'an|rufen', 'فردا به تو زنگ می‌زنم.', 'در جملهٔ اصلی پیشوند آخر می‌آید.'],
    ['Der Zug fährt pünktlich ab.', 'ab|fahren', 'قطار سر وقت حرکت می‌کند.', 'در جملهٔ اصلی پیشوند آخر می‌آید.'],
    ['Wir haben gestern eingekauft.', 'ein|kaufen', 'دیروز خرید کردیم.', 'Partizip II: ge بین پیشوند و فعل'],
    ['Er versucht, früh aufzustehen.', 'auf|stehen', 'سعی می‌کند زود بیدار شود.', 'zu بین پیشوند و فعل'],
    ['Ich weiß, dass sie heute zurückkommt.', 'zurück|kommen', 'می‌دانم امروز برمی‌گردد.', 'در جملهٔ پیرو فعل جدا نمی‌شود.'],
    ['Die Firma stellt neue Mitarbeiter ein.', 'ein|stellen', 'شرکت کارمند جدید استخدام می‌کند.', 'در جملهٔ اصلی پیشوند آخر می‌آید.']
  ]
};

STATIC.konjunktiv.push(...EXTRA.konjunktiv);
STATIC.passiv.push(...EXTRA.passiv);

const MODE_META: Record<HubMode, { label: string; icon: string; desc: string; archLabel: string }> = {
  konjunktiv: { label: 'Konjunktiv II', icon: '🌟', desc: 'تبدیل Indikativ به Konjunktiv II (hätte/wäre/würde + …) — برای شرطی، آرزو، نصیحت', archLabel: 'Konjunktiv II' },
  passiv: { label: 'Passiv', icon: '🔄', desc: 'تبدیل Aktiv ↔ Passiv (werden + Partizip II) — مهم برای متن‌های رسمی B2', archLabel: 'Passiv' },
  trennbar: { label: 'Trennbare Verben', icon: '✂️', desc: 'تشخیص پیشوند جداشدنی و جایگاه آن در جملهٔ اصلی/پیرو', archLabel: 'Trennbare Verben' }
};

const PROMPTS: Record<HubMode, (level: string, count: number) => string> = {
  konjunktiv: (lvl, n) => `Du bist ein erfahrener Deutschlehrer (Niveau ${lvl}).
Erstelle GENAU ${n} Übungen zum Konjunktiv II (Irrealis).
Regeln:
- Jede Übung wandelt einen Indikativ-Satz in einen Konjunktiv-II-Satz um.
- Verwende die Formen: hätte/wäre/würde + Partizip II oder würde + Infinitiv, sowie könnte/sollte/müsste/dürfte/wüsste.
- Realistische B2-Sätze: Wünsche, Ratschläge, irreale Bedingungen.
- "prompt": der Indikativ-Satz (mit klarem Kontext).
- "answer": der korrekte Konjunktiv-II-Satz.
- "fa": natürliche persische Übersetzung des Konjunktiv-II-Satzes.
- "hint": eine kurze persische Erinnerung (z. B. "hätte + Partizip II").
- "rule": eine kurze persische Erklärung der Konjunktiv-II-Regel für diesen Satz.
Antworte NUR mit einem JSON-Array: [{"prompt":"...","answer":"...","fa":"...","hint":"...","rule":"..."}]`,
  passiv: (lvl, n) => `Du bist ein erfahrener Deutschlehrer (Niveau ${lvl}).
Erstelle GENAU ${n} Übungen zum Passiv (Vorgangspassiv mit werden).
Regeln:
- Etwa die Hälfte: Aktiv → Passiv; die andere Hälfte: Passiv → Aktiv.
- Verschiedene Zeiten: Präsens, Präteritum, Perfekt (Passiv: wird/wurde/ist … worden + Partizip II).
- Realistische B2-Sätze aus Alltag, Nachrichten, Wissenschaft.
- "prompt": der Ursprungssatz.
- "answer": der transformierte Satz (Passiv bzw. Aktiv).
- "fa": persische Übersetzung des Antwort-Satzes.
- "hint": eine kurze persische Erinnerung (z. B. "werden + Partizip II im Präsens").
- "rule": eine kurze persische Erklärung der Passiv-Regel für diesen Satz.
Antworte NUR mit einem JSON-Array: [{"prompt":"...","answer":"...","fa":"...","hint":"...","rule":"..."}]`,
  trennbar: (lvl, n) => `Du bist ein erfahrener Deutschlehrer (Niveau ${lvl}).
Erstelle GENAU ${n} Übungen zu trennbaren Verben (z. B. an|rufen, ab|holen, ein|kaufen, zu|hören, auf|räumen).
Regeln:
- Jeder Satz enthält ein trennbares Verb. Der Lerner muss den Infinitiv mit | markieren und die richtige Position des Präfixes im Satz identifizieren.
- Hauptsatz: Präfix am Ende. Nebensatz: Präfix bleibt am Verb.
- Verschiedene Verben und Themen (Alltag, Beruf, Reise).
- "prompt": ein deutscher Satz mit einem trennbaren Verb (das Verb im Hauptsatz konjugiert, Präfix ans Ende).
- "answer": der Infinitiv des Verbs mit Trennstrich (z. B. "an|rufen").
- "fa": persische Übersetzung des Satzes.
- "hint": eine kurze persische Erinnerung (z. B. "Im Hauptsatz steht das Präfix am Ende").
- "rule": eine kurze persische Erklärung der Regel für trennbare Verben in diesem Satz.
Antworte NUR mit einem JSON-Array: [{"prompt":"...","answer":"...","fa":"...","hint":"...","rule":"..."}]`
};

interface Props {
  mode: HubMode;
  /** وقتی یک آزمون در حال اجراست true می‌شود (هاب بیرونی می‌تواند سوئیچ آموزش/تمرین را پنهان کند) */
  onRunningChange?: (running: boolean) => void;
}

export const B2GrammarHub: React.FC<Props> = ({ mode, onRunningChange }) => {
  const [level, setLevel] = useState<Lvl>('B2');
  const [count, setCount] = useState(5);
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<B2Item[]>([]);
  const [idx, setIdx] = useState(0);
  const [typed, setTyped] = useState('');
  const [res, setRes] = useState<null | boolean>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const [arch, setArch] = useState<B2Arch[]>(() => load(ARCH_KEY, []).filter((x: B2Arch) => x?.id && x.mode === mode));
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMsgs, setChatMsgs] = useState<{ role: 'user' | 'ai'; text: string }[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [printSet, setPrintSet] = useState<{ items: B2Item[]; level: string; score?: number } | null>(null);
  const [focus, setFocus] = useState(0);
  const [tiles, setTiles] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [missed, setMissed] = useState<B2Item[]>([]);
  const { ask: askDel, dialog: delDialog } = useConfirm();
  const meta = MODE_META[mode];

  // همگام‌سازی آرشیو با بانک مشترک
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const seen = aiBankSeenIds(BANK_KEY);
        const cloud = await fetchAiBank<B2Arch>(BANK_KEY);
        if (!alive) return;
        aiBankMarkSeen(BANK_KEY, cloud.map(c => c.id));
        setArch(prev => {
          // فیلتر دستهٔ فعلی (mode) — کلید ابری در data ذخیره شده
          const cloudForMode = cloud.filter(c => c?.data?.mode === mode);
          const merged = mergeAiBank(prev, cloudForMode, seen);
          if (merged !== prev && merged.length > prev.length) { save(ARCH_KEY, merged); return merged; }
          return prev;
        });
      } catch { /* ignore */ }
    })();
    return () => { alive = false; };
  }, [mode]);

  // اطلاع به هاب بیرونی: آزمون در حال اجراست یا نه
  useEffect(() => { onRunningChange?.(items.length > 0 && !done); }, [items.length, done]); // eslint-disable-line react-hooks/exhaustive-deps

  // وقتی mode عوض می‌شود، آرشیو را فیلتر کن
  useEffect(() => {
    setArch(load(ARCH_KEY, []).filter((x: B2Arch) => x?.id && x.mode === mode));
  }, [mode]);

  const generate = async () => {
    if (!hasApiKey()) { showToast('معلم در تنظیمات فعال نیست.', true); return; }
    setBusy(true);
    try {
      const raw = await generateText(PROMPTS[mode](level, count) + (focus ? `\nSchwerpunkt: ${FOCUS[mode][focus]}.` : '') + '\nOptional je Objekt: "alt": Array weiterer korrekter Antworten (z. B. andere Wortstellung).', { json: true, timeoutMs: 90000, retries: 1 });
      let arr: any[] = [];
      try {
        const s = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
        const a = s.indexOf('['), b = s.lastIndexOf(']');
        arr = JSON.parse(a >= 0 && b > a ? s.slice(a, b + 1) : s);
      } catch { arr = []; }
      const its: B2Item[] = (Array.isArray(arr) ? arr : [])
        .filter((x: any) => x && typeof x.prompt === 'string' && typeof x.answer === 'string')
        .map((x: any) => ({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          prompt: String(x.prompt).trim(),
          answer: String(x.answer).trim(),
          fa: String(x.fa || '').trim(),
          hint: String(x.hint || '').trim(),
          rule: String(x.rule || '').trim(),
          level,
          alt: Array.isArray(x.alt) ? x.alt.map(String) : []
        }))
        .slice(0, count);
      if (!its.length) throw new Error('پاسخ معلم ساختار معتبر نداشت — دوباره تلاش کن.');
      const entry: B2Arch = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, ts: Date.now(), mode, level, count: its.length, items: its };
      const next = [entry, ...load(ARCH_KEY, [])].slice(0, 30);
      save(ARCH_KEY, next); setArch(next.filter((x: B2Arch) => x.mode === mode));
      pushAiBank(BANK_KEY, entry.id, entry, { kind: mode, level, count: entry.count });
      start(its);
      showToast(`${its.length} تمرین ساخته شد ✓`);
    } catch (e) {
      showToast(describeAiError ? describeAiError(e) : String(e), true);
    } finally { setBusy(false); }
  };

  const clearAnswer = () => { setTyped(''); setRes(null); setPicked([]); setChatMsgs([]); setChatDraft(''); };
  const start = (list: B2Item[]) => { setItems(list); setIdx(0); setScore(0); setDone(false); setMissed([]); clearAnswer(); };
  const runArch = (a: B2Arch) => start(a.items || []);
  const startStatic = () => start(shuffle(STATIC[mode]).slice(0, count).map(([prompt, answer, fa, rule]) => ({ id: prompt, prompt, answer, fa, rule, level: 'B2' })));
  const removeArch = async (a: B2Arch) => {
    if (!await askDel('حذف تمرین', 'این مجموعه از آرشیو حذف شود؟')) return;
    const next = load<B2Arch[]>(ARCH_KEY, []).filter(x => x.id !== a.id);
    save(ARCH_KEY, next); setArch(next.filter((x: B2Arch) => x.mode === mode));
  };

  const cur = items[idx];

  const words = React.useMemo(() => shuffle((cur?.answer || '').split(/\s+/).map((w, i) => ({ w, i }))), [cur?.id]);
  const useTiles = tiles && mode !== 'trennbar';

  const check = () => {
    if (!cur || res !== null) return;
    const ok = matchAns(typed, cur);
    setRes(ok); setWrong(cur, mode, ok);
    if (ok) setScore(s => s + 1); else setMissed(m => [...m, cur]);
  };
  const next = () => {
    if (idx + 1 >= items.length) setDone(true);
    else { setIdx(idx + 1); clearAnswer(); }
  };
  const restart = () => { setItems([]); setDone(false); setIdx(0); setScore(0); };

  const sendChat = async () => {
    if (chatBusy || !cur) return;
    const q = chatDraft.trim();
    if (!q) return;
    if (!hasApiKey()) { showToast('معلم فعال نیست.', true); return; }
    setChatMsgs(m => [...m, { role: 'user', text: q }]);
    setChatDraft(''); setChatBusy(true);
    try {
      const sys = `تو معلم صبور آلمانی برای فارسی‌زبانان هستی. در تمرین «${meta.label}» (سطح ${level}) دانش‌آموز دارد این سؤال را حل می‌کند:
سؤال: ${cur.prompt}
پاسخ درست: ${cur.answer}
قاعده: ${cur.rule || '—'}
پاسخ‌ها: فارسی، کوتاه (۲–۵ جمله)، با مثال آلمانی.`;
      const out = await generateText(`${sys}\n\nپرسش دانش‌آموز: ${q}`, { json: false, timeoutMs: 60000, retries: 1 });
      setChatMsgs(m => [...m, { role: 'ai', text: greetFirst(String(out || '').trim(), chatMsgs) }]);
    } catch (e: any) {
      setChatMsgs(m => [...m, { role: 'ai', text: 'خطا: ' + (e?.message || 'پاسخ دریافت نشد.') }]);
    } finally { setChatBusy(false); }
  };

  /* ─────────── چاپ (از سربرگ، از آرشیو و در حین/پس از آزمون) ─────────── */
  const printNode = printSet && (
    <PrintPreview
      open onClose={() => setPrintSet(null)}
      title={<span>{meta.label} — Niveau {printSet.level}</span>}
      docTitle={`${meta.label} — ${printSet.level}`}
      meta={<>{toFa(printSet.items.length)} سؤال{printSet.score !== undefined ? <> • نمره: {toFa(printSet.score)}</> : null}</>}
      questions={
        <ol className="space-y-3">
          {printSet.items.map((it, i) => (
            <li key={it.id}>
              <div style={prG()} className="font-bold font-sans">{i + 1}. {it.prompt}</div>
              {it.hint && <div style={prFa()} className="text-xs text-slate-500">راهنمایی: {it.hint}</div>}
            </li>
          ))}
        </ol>
      }
      solutions={
        <ol className="space-y-3">
          {printSet.items.map((it, i) => (
            <li key={it.id}>
              <div style={prG()} className="font-bold font-sans">{i + 1}. {it.prompt}</div>
              <div style={prG()} className="text-sm"><b>پاسخ: </b><span className="text-primary">{it.answer}</span></div>
              {it.fa && <div style={prFa()} className="text-xs">{it.fa}</div>}
              {it.rule && <div style={prFa()} className="text-xs text-slate-500">قاعده: {it.rule}</div>}
            </li>
          ))}
        </ol>
      }
    />
  );

  // سربرگ تمرین: فلش برگشت → صفحهٔ شروع (سطح/تعداد/تمرکز)؛ پرینتر → برگهٔ همین مجموعه
  useGramHeader({
    back: items.length > 0 && !done ? () => void (async () => { if (await askDel('خروج از آزمون', 'آزمون نیمه‌کاره بسته شود؟', 'بله، خروج')) restart(); })()
      : done ? restart : null,
    print: items.length > 0 ? () => setPrintSet({ items, level: items[0]?.level || level, score: done ? score : undefined }) : null,
  });

  /* ─────────── SETUP / DONE ─────────── */
  if (items.length === 0 || done) {
    return (
      <div className="space-y-3 text-right max-w-2xl mx-auto">
        <div className={card}>
          <p className="text-xs text-muted leading-7">{meta.desc}</p>
          {done && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3 text-center">
              <div className="text-3xl">{score / items.length >= 0.8 ? '🏆' : score / items.length >= 0.5 ? '👍' : '💪'}</div>
              <div className="font-extrabold text-sm mt-1">{toFa(score)} / {toFa(items.length)} درست</div>
              <div className="flex gap-2 mt-3">
                <button onClick={restart} className="flex-1 h-10 rounded-xl bg-primary-solid text-white text-xs font-bold">آزمون دوباره</button>
              </div>
              <button onClick={() => start(items)} className="w-full h-10 mt-2 rounded-xl border border-line text-xs font-bold">↻ تکرار همین مجموعه</button>
              {missed.length > 0 && <button onClick={() => start(missed)} className="w-full h-10 mt-2 rounded-xl border border-line text-xs font-bold">❌ تمرین دوبارهٔ {toFa(missed.length)} غلط</button>}
            </div>
          )}
          <Section n="۱" label="سطح"><LevelChips value={level} onChange={l => setLevel(l as Lvl)} levels={LVL_ORDER as unknown as string[]} /></Section>
          <Section n="۲" label="تعداد سؤال"><CountChips value={count} onChange={setCount} counts={[3, 5, 8, 10]} /></Section>
          <Section n="۳" label="تمرکز">
            <select value={focus} onChange={e => setFocus(Number(e.target.value))} className="w-full bg-card border border-line rounded-xl px-3 py-2 text-xs" dir="auto">
              {FOCUS[mode].map((f, i) => <option key={f} value={i}>{f}</option>)}
            </select>
          </Section>
          {mode !== 'trennbar' && (
            <label className="flex items-center gap-2 text-xs font-bold"><input type="checkbox" checked={tiles} onChange={e => setTiles(e.target.checked)} /> 🧩 پاسخ با چیدن کلمه‌ها (به‌جای تایپ)</label>
          )}
          {/* «مرور سریع قاعده» برای فعل‌های جداشدنی حذف شد (درخواست کاربر) — همان توضیح‌ها در تب «آموزش» است */}
          {mode !== 'trennbar' && (
            <details className="text-xs bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3">
              <summary className="font-bold cursor-pointer">📘 مرور سریع قاعده</summary>
              {GUIDE[mode].map(([k, ex]) => <div key={k} className="flex justify-between gap-2 mt-2"><span>{k}</span><span dir="ltr" className="font-sans">{ex}</span></div>)}
            </details>
          )}
          <PrimaryBtn onClick={() => void generate()} busy={busy} busyLabel="⏳ معلم دارد تمرین می‌سازد…" label="🚀 ساخت تمرین" />
          <button onClick={startStatic} className="w-full h-11 rounded-xl border border-line text-xs font-bold">⚡ تمرین آماده (بدون معلم)</button>
          {loadWrong(mode).length > 0 && (
            <button onClick={() => start(shuffle(loadWrong(mode)).slice(0, count))} className="w-full h-11 rounded-xl border border-line text-xs font-bold">🔁 مرور اشتباه‌های قبلی ({toFa(loadWrong(mode).length)})</button>
          )}
        </div>

        {/* آرشیو */}
        <ArchivePanel title={`🗂 تمرین‌های ذخیره‌شدهٔ ${meta.archLabel}`} count={arch.length}
          emptyText="هر تمرین که با معلم بسازی اینجا ذخیره می‌شود و در بانک مشترک برای همهٔ دستگاه‌ها قابل دسترس است.">
          {arch.map(a => (
            <ArchiveRow key={a.id} shared
              title={<span dir="ltr" className="font-sans">{meta.label} — Niveau {a.level}</span>}
              chips={<><MiniChip>{toFa(a.count || a.items?.length || 0)} سؤال</MiniChip><MiniChip>{faDate(a.ts)}</MiniChip></>}
            >
              <ArcBtn icon="open" onClick={() => runArch(a)} title="اجرای این تمرین" />
              <ArcBtn icon="print" onClick={() => setPrintSet({ items: a.items || [], level: a.level })} title="چاپ A4 — سؤال‌ها و پاسخنامه" />
              <ArcBtn icon="delete" onClick={() => void removeArch(a)} title="حذف از آرشیو" />
            </ArchiveRow>
          ))}
        </ArchivePanel>
        {delDialog}
        {printNode}
      </div>
    );
  }

  /* ─────────── RUN ─────────── */
  return (
    <div className="space-y-3 text-right max-w-2xl mx-auto">
      <div className="flex justify-between text-xs font-bold text-muted">
        <span>سؤال {toFa(idx + 1)} از {toFa(items.length)}</span>
        <span>امتیاز: {toFa(score)}</span>
      </div>
      <div className={card}>
        <div className="text-xs font-bold text-primary">{meta.icon} {meta.label}</div>
        {/* prompt */}
        <div dir="ltr" className="font-sans text-base md:text-lg font-bold leading-8 bg-slate-50 dark:bg-sunken p-3 rounded-xl border border-line">
          {cur.prompt}
        </div>
        {cur.hint && <div className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 p-2 rounded-lg">💡 {cur.hint}</div>}
        {/* پاسخ کاربر */}
        {useTiles ? (
          <div dir="ltr" className="space-y-2 font-sans">
            <div className="min-h-[52px] flex flex-wrap gap-1.5 border-2 border-primary rounded-xl p-2">
              {picked.map(i => <button key={i} disabled={res !== null} onClick={() => { const p = picked.filter(x => x !== i); setPicked(p); setTyped(p.map(j => words.find(t => t.i === j)!.w).join(' ')); }} className="px-2.5 py-1.5 rounded-lg bg-primary-solid text-white text-sm">{words.find(t => t.i === i)?.w}</button>)}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {words.filter(t => !picked.includes(t.i)).map(t => <button key={t.i} disabled={res !== null} onClick={() => { const p = [...picked, t.i]; setPicked(p); setTyped(p.map(j => words.find(x => x.i === j)!.w).join(' ')); }} className="px-2.5 py-1.5 rounded-lg border border-line text-sm">{t.w}</button>)}
            </div>
          </div>
        ) : (
        <input dir="ltr" value={typed} onChange={e => setTyped(e.target.value)} disabled={res !== null} onKeyDown={e => { if (e.key === 'Enter') check(); }}
          placeholder="پاسخت را اینجا بنویس…" className="w-full bg-card dark:bg-sunken border-2 border-primary rounded-xl px-3 py-2.5 font-sans text-base outline-none" />
        )}
        {res === null ? (
          <div className="flex gap-2">
            <button onClick={check} disabled={!typed.trim()} className="flex-1 h-12 rounded-xl bg-emerald-600 text-white font-bold text-sm disabled:opacity-40">✅ بررسی</button>
            <button onClick={next} className="px-4 h-12 rounded-xl border border-line bg-slate-50 dark:bg-slate-800 text-xs font-bold">⏭ بعدی (بدون بررسی)</button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className={`p-3 md:p-4 rounded-xl text-sm md:text-base font-bold leading-7 ${res ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800' : 'bg-rose-50 dark:bg-rose-950/30 text-rose-800'}`}>
              {res ? '✅ درست!' : '❌ پاسخ درست:'}
              {!res && <div dir="ltr" className="font-sans mt-1">{cur.answer}</div>}
              {!res && typed && (
                <div dir="ltr" className="font-sans text-sm mt-1">
                  {typed.trim().split(/\s+/).map((w, i) => <span key={i} className={loose(w) === loose(cur.answer.split(/\s+/)[i] || '') ? '' : 'underline decoration-wavy'}>{w} </span>)}
                </div>
              )}
            </div>
            {cur.rule && <div className="text-xs leading-6 text-muted bg-slate-50 dark:bg-slate-800/60 p-2 rounded-lg">📋 {cur.rule}</div>}
            {cur.fa && <div className="text-xs text-muted">ترجمه: {cur.fa}</div>}
            <div className="flex gap-2">
              <button onClick={() => setChatOpen(true)} className="px-4 h-11 rounded-xl border border-line bg-slate-50 dark:bg-slate-800 text-xs font-bold flex items-center gap-1">💬 چت با معلم</button>
              <button onClick={next} className="flex-1 h-11 rounded-xl bg-primary-solid text-white font-bold text-sm">{idx + 1 >= items.length ? 'پایان' : 'بعدی ←'}</button>
            </div>
          </div>
        )}
      </div>

      {delDialog}
      {printNode}
      {/* چت با معلم */}
      {chatOpen && (
        <ModalBackdrop className="bg-black/50 flex items-center justify-center p-3" onClose={() => setChatOpen(false)}>
          <div className="bg-card rounded-2xl border border-line w-full max-w-md max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between p-3 border-b border-line">
              <b className="text-sm">💬 گفتگو با معلم — {meta.label}</b>
              <button onClick={() => setChatOpen(false)} className="text-red-500"><X size={18} /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2 text-sm">
              {chatMsgs.length === 0 && <p className="text-xs text-muted">پرسشت را بنویس — مثلاً «چرا این‌جا würde استفاده شد؟»</p>}
              {chatMsgs.map((m, i) => <div key={i} className={`p-2 rounded-xl text-xs leading-6 ${m.role === 'user' ? 'bg-primary-solid text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>{m.text}</div>)}
              {chatBusy && <div className="text-xs text-muted">🤖 در حال پاسخ…</div>}
            </div>
            <div className="p-3 border-t border-line flex gap-2">
              <input dir="rtl" value={chatDraft} onChange={e => setChatDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') void sendChat(); }} placeholder="پرسش…" className="flex-1 bg-slate-50 dark:bg-sunken border border-line rounded-xl px-3 py-2 text-sm outline-none" />
              <button onClick={() => void sendChat()} disabled={chatBusy || !chatDraft.trim()} className="px-4 rounded-xl bg-primary-solid text-white text-sm font-bold disabled:opacity-40">ارسال</button>
            </div>
          </div>
        </ModalBackdrop>
      )}
    </div>
  );
};
