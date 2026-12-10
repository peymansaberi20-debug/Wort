/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * GrammarTopicHub.tsx — موتور مشترک «آموزش + تمرین» برای مباحث گرامری (صفت‌ها، حروف اضافه، …)
 *   هر مبحث با یک HubConfig توصیف می‌شود (درس‌های سطح‌به‌سطح، بانک سؤال، تولیدکننده، کلیدهای ذخیره)؛
 *   ظاهر و امکانات همهٔ تب‌ها دقیقاً یکی است.
 *
 * هر تب دو بخش دارد:
 *   📖 آموزش — درس‌های هر سطح A1…C2 با جدول و مثال (پایانهٔ مهم رنگی)
 *   ✍️ تمرین — بانک آمادهٔ آفلاین + تولیدکنندهٔ بی‌پایان (پایانه‌ها/درجه‌ها) + «ساخت آزمون جدید» با معلم (AI)
 *
 * امکانات مشترک با بقیهٔ تمرین‌ها: انتخاب سطح و تعداد، نوشتن یا چندگزینه‌ای، تایمر، راهنمایی،
 * چت با معلم، دفتر خطاها، آرشیو و بانک مشترک (آزمون دوباره / حذف)، چاپ A4 با پاسخنامه.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Printer, Timer as TimerIcon, X } from 'lucide-react';
import { describeAiError, generateText, hasApiKey } from '../utils/aiProvider';
import { addErrors } from '../utils/errorBook';
import { fetchAiBank, aiBankMarkSeen, aiBankSeenIds, mergeAiBank, pushAiBank } from '../utils/aiBank';
import { getTimerCfg } from '../utils/storage';
import { LVL_INFO, type Lvl } from '../data/konnektorenData';
import type { AdjLesson, AdjQ, AdjTable } from '../data/adjektivData';
import type { AppSettings } from '../types';
import {
  ArchivePanel, ArchiveRow, MiniChip, PrimaryBtn, PrintPreview, Section, SqBtn,
  chipCls, faDate, prFa, prG, toFa, useConfirm,
} from './trainerUI';

export interface HubTopic {
  id: string; mode: string; label: string; icon: string; desc: string;
  /** توضیح آلمانی موضوع برای پرامت معلم (AI) */
  aiFocus: string;
  levels: Lvl[];
  lessons: AdjLesson[];
}
export interface HubConfig {
  topic: HubTopic;
  /** ساخت مجموعهٔ سؤال از بانک آماده (+ تولیدکننده) */
  buildSet: (levels: Lvl[], count: number) => AdjQ[];
  archKey: string;
  bankKey: string;
  /** نوع خطا در دفتر خطاها */
  errType: string;
  /** برچسب لاتین عنوان چاپ و منبع خطا (مثلاً Adjektive / Präpositionen) */
  docTag: string;
}

interface Props {
  cfg: HubConfig;
  settings?: AppSettings;
  onUpdateSettings?: (patch: Partial<AppSettings>) => void;
  onShowToast: (m: string, e?: boolean) => void;
}

interface Arch { id: string; ts: number; mode: string; level: string; count: number; src: 'ai' | 'bank'; items: AdjQ[] }

const loadArch = (key: string): Arch[] => { try { const v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const saveArch = (key: string, a: Arch[]) => { try { localStorage.setItem(key, JSON.stringify(a.slice(0, 40))); } catch { /* ignore */ } };

const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const norm = (s: string) => (s || '').trim().toLowerCase().replace(/[.,!?;:"„“”']+$/g, '').replace(/^[.,!?;:"„“”']+/g, '').replace(/\s+/g, ' ');
const isRight = (q: AdjQ, typed: string) => [q.answer, ...(q.alts || [])].some(a => norm(a) === norm(typed));
const fillIn = (q: AdjQ, w: string) => q.prompt.replace('___', w);

/** [..] ← پایانهٔ پررنگ/قرمز */
export const Hl: React.FC<{ t: string }> = ({ t }) => (
  <>{t.split(/(\[[^\]]*\])/g).map((p, i) => (p.startsWith('[') && p.endsWith(']')
    ? <b key={i} className="text-rose-600 dark:text-rose-400">{p.slice(1, -1)}</b>
    : <React.Fragment key={i}>{p}</React.Fragment>))}</>
);

const LessonTable: React.FC<{ t: AdjTable }> = ({ t }) => (
  <div className="overflow-x-auto rounded-xl border border-line" dir="ltr">
    {t.caption && <div className="px-3 py-1.5 text-2xs font-bold text-muted bg-slate-50 dark:bg-slate-800/60 border-b border-line" dir="rtl">{t.caption}</div>}
    <table className="w-full text-xs font-sans border-collapse">
      <thead>
        <tr className="bg-slate-100 dark:bg-slate-800">
          {t.head.map((h, i) => <th key={i} className="px-2.5 py-1.5 text-left font-extrabold whitespace-nowrap">{h}</th>)}
        </tr>
      </thead>
      <tbody>
        {t.rows.map((r, i) => (
          <tr key={i} className={i % 2 ? 'bg-slate-50/60 dark:bg-slate-800/30' : ''}>
            {r.map((c, j) => <td key={j} className={`px-2.5 py-1.5 whitespace-nowrap ${j === 0 && t.head[0] === '' ? 'font-bold' : ''}`}><Hl t={c} /></td>)}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export const LessonCard: React.FC<{ l: AdjLesson }> = ({ l }) => (
  <div className="bg-card border border-line rounded-2xl p-4 space-y-3">
    <div className="flex items-center gap-2">
      <span className="px-2 py-0.5 rounded-lg bg-primary-solid text-white text-2xs font-extrabold font-sans">{l.level}</span>
      <h4 className="text-sm font-extrabold leading-6">{l.title}</h4>
    </div>
    <ul className="space-y-1.5 text-sm leading-7 list-disc pr-5">
      {l.points.map((p, i) => <li key={i}>{p}</li>)}
    </ul>
    {l.table && <LessonTable t={l.table} />}
    {l.ex && (
      <div className="space-y-1.5">
        {l.ex.map(([de, fa], i) => (
          <div key={i} className="rounded-xl bg-slate-50 dark:bg-sunken border border-line px-3 py-2">
            <div dir="ltr" className="font-sans text-sm font-semibold text-left"><Hl t={de} /></div>
            <div className="text-xs text-muted leading-6">{fa}</div>
          </div>
        ))}
      </div>
    )}
    {l.warn && <div className="text-xs leading-6 text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 rounded-xl p-2.5">⚠️ {l.warn}</div>}
  </div>
);

export const GrammarTopicHub: React.FC<Props> = ({ cfg, settings, onUpdateSettings, onShowToast }) => {
  const { topic, buildSet, archKey, bankKey, errType, docTag } = cfg;
  const mode = topic.mode;
  const [tab, setTab] = useState<'learn' | 'practice'>('learn');
  const [lessonLvl, setLessonLvl] = useState<string>('all');

  // تنظیمات تمرین
  const [lvl, setLvl] = useState<string>(topic.levels[0]);
  const [count, setCount] = useState(8);
  const [fmt, setFmt] = useState<'mc' | 'type'>('mc');
  const [busy, setBusy] = useState(false);

  // اجرا
  const [items, setItems] = useState<AdjQ[]>([]);
  const [phase, setPhase] = useState<'home' | 'run' | 'done'>('home');
  const [idx, setIdx] = useState(0);
  const [typed, setTyped] = useState('');
  const [picked, setPicked] = useState('');
  const [res, setRes] = useState<null | boolean>(null);
  const [score, setScore] = useState(0);
  const [hintShown, setHintShown] = useState(false);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [cur, setCur] = useState<{ src: 'ai' | 'bank'; saved: boolean; level: string }>({ src: 'bank', saved: false, level: lvl });

  // آرشیو / چاپ / چت
  const [arch, setArch] = useState<Arch[]>(() => loadArch(archKey).filter(a => a?.id && a.mode === mode));
  const [printItems, setPrintItems] = useState<{ items: AdjQ[]; title: string; score?: number } | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMsgs, setChatMsgs] = useState<{ role: 'user' | 'ai'; text: string }[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const { ask: askDel, dialog: delDialog } = useConfirm();

  // تایمر (ذخیره در settings.timers با کلید همین تب)
  const timerCfg = getTimerCfg(settings, mode);
  const [timerOpen, setTimerOpen] = useState(false);
  const [timerDraft, setTimerDraft] = useState<string | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const setTimerCfg = (cfg: { on: boolean; sec: number }) =>
    onUpdateSettings?.({ timers: { ...(settings?.timers || {}), [mode]: cfg } } as Partial<AppSettings>);

  const card = 'bg-card border border-line rounded-2xl p-4 space-y-3';
  const q = items[idx];
  const useMc = fmt === 'mc' && !!q?.opts && q.opts.length >= 2;
  const mcOpts = useMemo(() => (q?.opts ? shuffle(q.opts) : []), [q?.id, idx]); // eslint-disable-line react-hooks/exhaustive-deps

  // همگام‌سازی آرشیو با بانک مشترک
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const seen = aiBankSeenIds(bankKey);
        const cloud = await fetchAiBank<Arch>(bankKey);
        if (!alive) return;
        aiBankMarkSeen(bankKey, cloud.map(c => c.id));
        const all = loadArch(archKey);
        const merged = mergeAiBank(all, cloud, seen);
        if (merged !== all && merged.length > all.length) { saveArch(archKey, merged); setArch(merged.filter(a => a.mode === mode)); }
      } catch { /* ignore */ }
    })();
    return () => { alive = false; };
  }, [mode]);

  const levelsSel = (): Lvl[] => (lvl === 'all' ? topic.levels : [lvl as Lvl]);

  const begin = (list: AdjQ[], src: 'ai' | 'bank', saved: boolean, level: string) => {
    setItems(list); setIdx(0); setScore(0); setTyped(''); setPicked(''); setRes(null); setHintShown(false);
    setWrongIds([]); setCur({ src, saved, level }); setPhase('run');
  };

  const startBank = () => {
    const list = buildSet(levelsSel(), count);
    if (!list.length) { onShowToast('برای این سطح هنوز سؤال آماده نیست — «ساخت آزمون جدید» را بزن.', true); return; }
    begin(list, 'bank', false, lvl);
  };

  const buildPrompt = (levels: string[], n: number) => `Du bist ein erfahrener DaF-Lehrer. Erstelle GENAU ${n} Lückenübungen zum Thema:
${topic.aiFocus}.
Niveau(s): ${levels.join(', ')} (verteile die Aufgaben gleichmäßig; halte dich strikt an das Niveau: ${levels.map(l => `${l} = ${LVL_INFO[l as Lvl]?.spec || ''}`).join(' | ')}).
Regeln:
- Jede Aufgabe ist EIN natürlicher deutscher Satz mit genau EINER Lücke "___". In Klammern nach der Lücke darf die Grundform stehen, z. B. "Das ist ein ___ (groß) Haus."
- "answer": exakt das fehlende Wort bzw. die fehlende Wortgruppe (korrekte Rechtschreibung, Groß-/Kleinschreibung beachten).
- "opts": GENAU 4 Antwortmöglichkeiten (inklusive der richtigen), plausible Distraktoren (typische Fehler), nur eine ist richtig.
- "fa": natürliche persische Übersetzung des ganzen Satzes.
- "rule": kurze persische Erklärung der Regel (1–2 Sätze), mit der deutschen Endung/Form.
- "hint": sehr kurzer persischer Tipp (optional).
- "level": das Niveau dieser Aufgabe (eines aus ${levels.join('/')}).
- Keine doppelten Sätze, abwechslungsreiche Themen (Alltag, Beruf, Reisen, Gesellschaft; ab B2 auch Wissenschaft/Politik).
Antworte NUR mit einem JSON-Array: [{"prompt":"...","answer":"...","opts":["..","..","..",".."],"fa":"...","rule":"...","hint":"...","level":"B1"}]`;

  const generate = async () => {
    if (!hasApiKey()) { onShowToast('معلم در تنظیمات فعال نیست؛ می‌توانی «بانک آماده» را شروع کنی.', true); return; }
    setBusy(true);
    try {
      const levels = levelsSel() as string[];
      const raw = await generateText(buildPrompt(levels, count), { json: true, timeoutMs: 90000, retries: 1 });
      let arr: any[] = [];
      try {
        const s = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
        const a = s.indexOf('['), b = s.lastIndexOf(']');
        arr = JSON.parse(a >= 0 && b > a ? s.slice(a, b + 1) : s);
      } catch { arr = []; }
      const its: AdjQ[] = (Array.isArray(arr) ? arr : [])
        .filter((x: any) => x && typeof x.prompt === 'string' && x.prompt.includes('___') && typeof x.answer === 'string' && x.answer.trim())
        .map((x: any, i: number) => {
          const answer = String(x.answer).trim();
          let opts: string[] | undefined = Array.isArray(x.opts) ? x.opts.map((o: any) => String(o).trim()).filter(Boolean) : undefined;
          if (opts && !opts.some(o => norm(o) === norm(answer))) opts = [answer, ...opts].slice(0, 4);
          if (opts && opts.length < 2) opts = undefined;
          return {
            id: `ai${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
            level: (levels.includes(String(x.level)) ? String(x.level) : levels[0]) as Lvl,
            prompt: String(x.prompt).trim(), answer, opts,
            fa: String(x.fa || '').trim(), rule: String(x.rule || '').trim(), hint: String(x.hint || '').trim() || undefined,
          };
        })
        .slice(0, count);
      if (!its.length) throw new Error('پاسخ معلم ساختار معتبر نداشت — دوباره تلاش کن.');
      const entry: Arch = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, ts: Date.now(), mode, level: lvl, count: its.length, src: 'ai', items: its };
      const next = [entry, ...loadArch(archKey)].slice(0, 40);
      saveArch(archKey, next); setArch(next.filter(a => a.mode === mode));
      pushAiBank(bankKey, entry.id, entry, { kind: mode, level: lvl, count: entry.count });
      begin(its, 'ai', true, lvl);
      onShowToast(`${toFa(its.length)} سؤال ساخته و ذخیره شد ✓`);
    } catch (e) {
      onShowToast(describeAiError ? describeAiError(e) : String(e), true);
    } finally { setBusy(false); }
  };

  const saveCurrent = () => {
    if (cur.saved || !items.length) return;
    const entry: Arch = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, ts: Date.now(), mode, level: cur.level, count: items.length, src: cur.src, items };
    const next = [entry, ...loadArch(archKey)].slice(0, 40);
    saveArch(archKey, next); setArch(next.filter(a => a.mode === mode));
    setCur(c => ({ ...c, saved: true }));
    onShowToast('آزمون در آرشیو ذخیره شد ✓');
  };

  const runArch = (a: Arch) => begin(shuffle(a.items || []), a.src || 'ai', true, a.level);
  const removeArch = async (a: Arch) => {
    if (!await askDel('حذف آزمون', 'این آزمون از آرشیو حذف شود؟')) return;
    const next = loadArch(archKey).filter(x => x.id !== a.id);
    saveArch(archKey, next); setArch(next.filter(x => x.mode === mode));
  };

  const check = (forced = false) => {
    if (!q || res !== null) return;
    const given = useMc ? picked : typed;
    if (!forced && !given.trim()) return;
    const ok = !!given.trim() && isRight(q, given);
    setRes(ok);
    if (ok) setScore(s => s + 1);
    else {
      setWrongIds(w => [...w, q.id]);
      try { addErrors([{ original: fillIn(q, given.trim() || '…'), corrected: fillIn(q, q.answer), type: errType, why: q.rule, src: `${docTag} — ${topic.label}` }]); } catch { /* ignore */ }
    }
  };
  const next = () => {
    if (idx + 1 >= items.length) { setPhase('done'); return; }
    setIdx(idx + 1); setTyped(''); setPicked(''); setRes(null); setHintShown(false);
  };
  const quit = () => { setPhase('home'); setItems([]); setChatOpen(false); };

  // تایمر هر سؤال
  const checkRef = useRef(check);
  checkRef.current = check;
  useEffect(() => {
    if (phase !== 'run' || !timerCfg.on || res !== null || timerOpen || chatOpen) { if (!timerCfg.on || phase !== 'run') setLeft(null); return; }
    setLeft(l => (l === null ? timerCfg.sec : l));
    const t = setInterval(() => {
      setLeft(l => {
        if (l === null) return l;
        if (l <= 1) { clearInterval(t); setTimeout(() => checkRef.current(true), 0); return 0; }
        return l - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [phase, idx, res, timerCfg.on, timerCfg.sec, timerOpen, chatOpen]);
  useEffect(() => { setLeft(timerCfg.on ? timerCfg.sec : null); }, [idx, phase, timerCfg.on, timerCfg.sec]);

  const sendChat = async () => {
    const text = chatDraft.trim();
    if (!text || chatBusy || !q) return;
    if (!hasApiKey()) { onShowToast('معلم فعال نیست.', true); return; }
    setChatMsgs(m => [...m, { role: 'user', text }]); setChatDraft(''); setChatBusy(true);
    try {
      const sys = `تو معلم صبور آلمانی برای فارسی‌زبانان هستی. موضوع: «${topic.label}» (سطح ${q.level}). دانش‌آموز این سؤال را حل می‌کند:
سؤال: ${q.prompt}
پاسخ درست: ${q.answer}
قاعده: ${q.rule || '—'}
فارسی، کوتاه (۲–۵ جمله)، با مثال آلمانی پاسخ بده.`;
      const out = await generateText(`${sys}\n\nپرسش دانش‌آموز: ${text}`, { json: false, timeoutMs: 60000, retries: 1 });
      setChatMsgs(m => [...m, { role: 'ai', text: String(out || '').trim() }]);
    } catch (e: any) {
      setChatMsgs(m => [...m, { role: 'ai', text: 'خطا: ' + (e?.message || 'پاسخ دریافت نشد.') }]);
    } finally { setChatBusy(false); }
  };

  /* ───────── چاپ ───────── */
  const printNode = printItems && (
    <PrintPreview
      open onClose={() => setPrintItems(null)}
      title={<span>{topic.icon} {topic.label} — {docTag}</span>}
      docTitle={`${docTag} — ${topic.label}`}
      meta={<>{toFa(printItems.items.length)} سؤال{printItems.score !== undefined ? ` • نمره: ${toFa(printItems.score)}` : ''}</>}
      questions={
        <ol className="space-y-4">
          {printItems.items.map((it, i) => (
            <li key={it.id}>
              <div style={prG()} className="font-bold font-sans">{i + 1}. {it.prompt}</div>
              {it.opts && <div style={prG()} className="text-sm font-sans text-slate-600">{shuffle(it.opts).map((o, k) => `${String.fromCharCode(65 + k)}) ${o}`).join('     ')}</div>}
              <div style={prG()} className="text-sm text-slate-400">__________________________</div>
            </li>
          ))}
        </ol>
      }
      solutions={
        <ol className="space-y-3">
          {printItems.items.map((it, i) => (
            <li key={it.id}>
              <div style={prG()} className="font-bold font-sans">{i + 1}. {fillIn(it, it.answer)}</div>
              {it.fa && <div style={prFa()} className="text-xs">{it.fa}</div>}
              {it.rule && <div style={prFa()} className="text-xs text-slate-500">قاعده: {it.rule}</div>}
            </li>
          ))}
        </ol>
      }
    />
  );

  /* ───────── بخش آموزش ───────── */
  const lessons = topic.lessons.filter(l => lessonLvl === 'all' || l.level === lessonLvl);
  const learnView = (
    <div className="space-y-3">
      <div className={card}>
        <div className="flex items-center gap-2"><span className="text-2xl">{topic.icon}</span><h3 className="font-extrabold text-base">{topic.label}</h3></div>
        <p className="text-xs text-muted leading-7">{topic.desc}</p>
        <div className="flex gap-1.5 flex-wrap">
          {['all', ...topic.levels].map(l => (
            <button key={l} onClick={() => setLessonLvl(l)} className={`${chipCls(lessonLvl === l)} px-3 py-1.5 text-2xs font-sans`}>{l === 'all' ? 'همهٔ سطوح' : l}</button>
          ))}
        </div>
        <div className="text-2xs text-muted">پایانه‌ها و بخش مهم هر مثال با <b className="text-rose-600">قرمز</b> نشان داده شده است.</div>
      </div>
      {lessons.map((l, i) => <LessonCard key={`${l.level}-${i}`} l={l} />)}
      <button onClick={() => { setTab('practice'); if (lessonLvl !== 'all') setLvl(lessonLvl); }} className="w-full h-12 rounded-xl bg-primary-solid text-white font-bold text-sm">✍️ برو به تمرین این مبحث</button>
    </div>
  );

  /* ───────── بخش تمرین: خانه ───────── */
  const homeView = (
    <div className="space-y-3">
      <div className={card}>
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-base flex items-center gap-2"><span>{topic.icon}</span> تمرین — {topic.label}</h3>
          <button onClick={() => { setTimerDraft(null); setTimerOpen(true); }} title="تایمر این تمرین" className="w-9 h-9 rounded-xl border border-line bg-slate-50 dark:bg-slate-800 flex items-center justify-center relative">
            <TimerIcon size={17} className={timerCfg.on ? 'text-orange-500' : 'text-slate-500'} />
            {timerCfg.on && <span className="absolute -top-1 -left-1 w-2.5 h-2.5 rounded-full bg-red-500" />}
          </button>
        </div>
        <Section n="۱" label="سطح">
          <div className="flex gap-1.5 flex-wrap">
            {[...topic.levels, 'all'].map(l => (
              <button key={l} onClick={() => setLvl(l)} className={`${chipCls(lvl === l)} px-3.5 py-2 text-2xs font-sans`}>{l === 'all' ? 'همه' : l}</button>
            ))}
          </div>
        </Section>
        <Section n="۲" label="تعداد سؤال">
          <div className="flex gap-2 flex-wrap">
            {[5, 8, 10, 15, 20].map(n => <button key={n} onClick={() => setCount(n)} className={`${chipCls(count === n)} px-4 py-2 text-xs`}>{toFa(n)}</button>)}
          </div>
        </Section>
        <Section n="۳" label="شکل پاسخ">
          <div className="flex gap-2">
            <button onClick={() => setFmt('mc')} className={`${chipCls(fmt === 'mc')} flex-1 py-2 text-xs`}>🔘 چندگزینه‌ای</button>
            <button onClick={() => setFmt('type')} className={`${chipCls(fmt === 'type')} flex-1 py-2 text-xs`}>⌨️ نوشتن</button>
          </div>
        </Section>
        <button onClick={startBank} className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold text-sm shadow-sm active:scale-[.99] transition">▶ شروع با بانک آماده (بدون اینترنت)</button>
        <PrimaryBtn onClick={() => void generate()} busy={busy} busyLabel="⏳ معلم دارد آزمون می‌سازد…" label="🚀 ساخت آزمون جدید با معلم" />
      </div>

      <ArchivePanel title={`آزمون‌های ذخیره‌شدهٔ «${topic.label}»`} count={arch.length}
        emptyText="هر آزمونی که با معلم بسازی (یا بعد از تمرین ذخیره کنی) اینجا می‌آید و می‌توانی دوباره بزنی یا چاپ کنی.">
        {arch.map(a => (
          <ArchiveRow key={a.id}
            title={<span dir="ltr" className="font-sans">{topic.label} — {a.level === 'all' ? 'A1–C2' : a.level}</span>}
            chips={<><MiniChip>{toFa(a.count || a.items?.length || 0)} سؤال</MiniChip><MiniChip>{faDate(a.ts)}</MiniChip><MiniChip tone={a.src === 'ai' ? 'blue' : 'green'}>{a.src === 'ai' ? '🤖 معلم' : '📚 بانک'}</MiniChip></>}
          >
            <SqBtn onClick={() => runArch(a)} tone="green" title="آزمون دوباره">▶</SqBtn>
            <SqBtn onClick={() => setPrintItems({ items: a.items || [], title: topic.label })} title="چاپ A4 با پاسخنامه">🖨</SqBtn>
            <SqBtn onClick={() => void removeArch(a)} tone="red" title="حذف از آرشیو">🗑</SqBtn>
          </ArchiveRow>
        ))}
      </ArchivePanel>
    </div>
  );

  /* ───────── اجرا ───────── */
  const runView = q && (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-bold text-muted">
        <span>سؤال {toFa(idx + 1)} از {toFa(items.length)}
          {timerCfg.on && left !== null && res === null && <span className="mr-2 px-2.5 py-0.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 font-mono animate-pulse">⏱ {Math.max(0, left)}s</span>}
        </span>
        <span>امتیاز: {toFa(score)}</span>
      </div>
      <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden"><div className="bg-primary-solid h-full transition-all" style={{ width: `${(idx / items.length) * 100}%` }} /></div>
      <div className={card}>
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-primary">{topic.icon} {topic.label}</span>
          <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-2xs font-extrabold font-sans">{q.level}</span>
        </div>
        <div dir="ltr" className="font-sans text-base md:text-lg font-bold leading-8 bg-slate-50 dark:bg-sunken p-3 rounded-xl border border-line text-left">
          {q.prompt.split('___').map((part, i, arr) => (
            <React.Fragment key={i}>{part}{i < arr.length - 1 && <span className="inline-block min-w-[4.5rem] border-b-2 border-primary mx-1 text-center text-rose-600">{res !== null ? q.answer : (useMc ? picked : typed) || ' '}</span>}</React.Fragment>
          ))}
        </div>
        {hintShown && res === null && <div className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 p-2 rounded-lg" dir="ltr">💡 {q.answer.slice(0, Math.min(2, q.answer.length))}… ({q.answer.length})</div>}

        {useMc ? (
          <div className="grid grid-cols-2 gap-2">
            {mcOpts.map(o => {
              const isAns = norm(o) === norm(q.answer);
              const state = res === null ? (picked === o ? 'sel' : '') : isAns ? 'ok' : picked === o ? 'bad' : '';
              return (
                <button key={o} disabled={res !== null} onClick={() => setPicked(o)} dir="ltr"
                  className={`py-3 rounded-xl border-2 font-sans font-bold text-sm transition ${state === 'ok' ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500 text-emerald-800 dark:text-emerald-300' : state === 'bad' ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-500 text-rose-800 dark:text-rose-300' : state === 'sel' ? 'border-primary bg-primary-50 dark:bg-primary-950/40' : 'border-line bg-slate-50 dark:bg-sunken'}`}>
                  {o}
                </button>
              );
            })}
          </div>
        ) : (
          <input dir="ltr" value={typed} onChange={e => setTyped(e.target.value)} disabled={res !== null} onKeyDown={e => { if (e.key === 'Enter') { if (res === null) check(); else next(); } }}
            placeholder="جای خالی را بنویس…" autoCapitalize="off" autoCorrect="off" spellCheck={false}
            className="w-full bg-card dark:bg-sunken border-2 border-primary rounded-xl px-3 py-2.5 font-sans text-base outline-none" />
        )}

        {res === null ? (
          <div className="flex gap-2">
            <button onClick={() => check()} disabled={!(useMc ? picked : typed).trim()} className="flex-1 h-12 rounded-xl bg-emerald-600 text-white font-bold text-sm disabled:opacity-40">✅ بررسی</button>
            <button onClick={() => setHintShown(true)} className="px-4 h-12 rounded-xl border border-line bg-slate-50 dark:bg-slate-800 text-xs font-bold">💡 راهنمایی</button>
            <button onClick={() => check(true)} className="px-3 h-12 rounded-xl border border-line bg-slate-50 dark:bg-slate-800 text-xs font-bold">⏭ نمی‌دانم</button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className={`p-3 rounded-xl text-sm font-bold leading-7 ${res ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300' : 'bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300'}`}>
              {res ? '✅ درست!' : <>❌ پاسخ درست: <span dir="ltr" className="font-sans">{q.answer}</span></>}
              <div dir="ltr" className="font-sans font-semibold text-left mt-1">{fillIn(q, q.answer)}</div>
            </div>
            {q.rule && <div className="text-xs leading-6 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-lg">📋 {q.rule}</div>}
            {q.fa && <div className="text-xs text-muted leading-6">ترجمه: {q.fa}</div>}
            <div className="flex gap-2">
              <button onClick={() => setChatOpen(true)} className="px-4 h-11 rounded-xl border border-line bg-slate-50 dark:bg-slate-800 text-xs font-bold">💬 چت با معلم</button>
              <button onClick={next} className="flex-1 h-11 rounded-xl bg-primary-solid text-white font-bold text-sm">{idx + 1 >= items.length ? 'پایان' : 'بعدی ←'}</button>
            </div>
          </div>
        )}
      </div>
      <button onClick={() => void (async () => { if (await askDel('خروج از آزمون', 'آزمون نیمه‌کاره بسته شود؟')) quit(); })()} className="w-full h-10 rounded-xl border border-line text-xs font-bold text-muted">✕ خروج از این آزمون</button>
    </div>
  );

  /* ───────── نتیجه ───────── */
  const doneView = (
    <div className="space-y-3">
      <div className={card}>
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 text-center">
          <div className="text-4xl">{score / items.length >= 0.8 ? '🏆' : score / items.length >= 0.5 ? '👍' : '💪'}</div>
          <div className="font-extrabold text-base mt-1">{toFa(score)} / {toFa(items.length)} درست</div>
          <div className="text-xs text-muted mt-1">{toFa(Math.round((score / Math.max(1, items.length)) * 100))}٪ • خطاها به دفتر خطاها اضافه شد</div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => begin(shuffle(items), cur.src, cur.saved, cur.level)} className="h-11 rounded-xl bg-primary-solid text-white text-xs font-bold">🔁 آزمون دوباره</button>
          <button onClick={() => { const w = items.filter(i => wrongIds.includes(i.id)); if (w.length) begin(shuffle(w), cur.src, cur.saved, cur.level); else onShowToast('همه را درست زدی 🎉'); }} className="h-11 rounded-xl border border-line bg-slate-50 dark:bg-slate-800 text-xs font-bold">🩹 فقط غلط‌ها ({toFa(wrongIds.length)})</button>
          <button onClick={() => setPrintItems({ items, title: topic.label, score })} className="h-11 rounded-xl border border-line bg-slate-50 dark:bg-slate-800 text-xs font-bold flex items-center justify-center gap-1"><Printer size={14} /> چاپ با پاسخنامه</button>
          <button onClick={saveCurrent} disabled={cur.saved} className="h-11 rounded-xl border border-line bg-slate-50 dark:bg-slate-800 text-xs font-bold disabled:opacity-50">{cur.saved ? '✓ ذخیره شد' : '💾 ذخیره در آرشیو'}</button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => { quit(); void generate(); }} className="h-11 rounded-xl bg-emerald-600 text-white text-xs font-bold">🚀 آزمون جدید با معلم</button>
          <button onClick={quit} className="h-11 rounded-xl border border-line text-xs font-bold">بازگشت به تنظیمات</button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-3 text-right max-w-2xl mx-auto">
      {/* سوئیچ آموزش/تمرین — در حین اجرای آزمون پنهان */}
      {phase === 'home' && (
        <div className="bg-card border border-line rounded-2xl p-1.5 grid grid-cols-2 gap-1.5">
          <button onClick={() => setTab('learn')} className={`py-2.5 rounded-xl text-xs font-bold ${tab === 'learn' ? 'bg-primary-solid text-white shadow-md' : 'bg-slate-100 dark:bg-slate-800 text-muted'}`}>📖 آموزش</button>
          <button onClick={() => setTab('practice')} className={`py-2.5 rounded-xl text-xs font-bold ${tab === 'practice' ? 'bg-primary-solid text-white shadow-md' : 'bg-slate-100 dark:bg-slate-800 text-muted'}`}>✍️ تمرین</button>
        </div>
      )}
      {phase === 'run' ? runView : phase === 'done' ? doneView : tab === 'learn' ? learnView : homeView}

      {delDialog}
      {printNode}

      {timerOpen && (
        <div className="fixed inset-0 z-[1000] bg-black/60 flex items-center justify-center p-4" onClick={() => setTimerOpen(false)}>
          <div className="w-full max-w-sm bg-card rounded-2xl border border-line p-5 space-y-4 text-right shadow-lg" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base">⏱ تایمر «{topic.label}»</h3>
              <button onClick={() => setTimerOpen(false)} className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold" aria-label="بستن">✕</button>
            </div>
            <label className="flex items-center gap-2.5 cursor-pointer text-sm font-semibold select-none">
              <input type="checkbox" checked={timerCfg.on} className="w-4 h-4 accent-primary"
                onChange={e => { const d = parseInt(timerDraft ?? '', 10); const sec = Number.isNaN(d) ? timerCfg.sec : Math.max(3, Math.min(600, d)); setTimerDraft(null); setTimerCfg({ on: e.target.checked, sec }); }} />
              <span>تایمر شمارش معکوس فعال باشد</span>
            </label>
            <div>
              <label className="block text-sm font-bold mb-1.5">مدت زمان هر سؤال (ثانیه)</label>
              <input type="number" min={3} max={600} value={timerDraft ?? String(timerCfg.sec)}
                onChange={e => setTimerDraft(e.target.value.replace(/\D/g, ''))}
                onBlur={() => { const n = parseInt(timerDraft ?? '', 10); if (Number.isNaN(n)) setTimerDraft(null); else setTimerCfg({ on: timerCfg.on, sec: Math.max(3, Math.min(600, n)) }); }}
                className="w-full bg-slate-50 dark:bg-sunken border border-line rounded-xl px-3 py-2 text-center font-bold text-base outline-none" />
              <div className="flex gap-2 mt-2">
                {[10, 20, 30, 60].map(v => <button key={v} onClick={() => { setTimerDraft(null); setTimerCfg({ on: true, sec: v }); }} className="flex-1 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-sm font-bold">{v}s</button>)}
              </div>
            </div>
            <p className="text-sm leading-6 text-muted">وقتی زمان تمام شود، جواب فعلی بررسی می‌شود (خالی = غلط). این تنظیم فقط برای همین تب است.</p>
          </div>
        </div>
      )}

      {chatOpen && q && (
        <div className="fixed inset-0 z-[1000] bg-black/50 flex items-center justify-center p-3" onClick={e => { if (e.target === e.currentTarget) setChatOpen(false); }}>
          <div className="bg-card rounded-2xl border border-line w-full max-w-md max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between p-3 border-b border-line">
              <b className="text-sm">💬 گفتگو با معلم — {topic.label}</b>
              <button onClick={() => setChatOpen(false)} className="text-red-500"><X size={18} /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2 text-sm">
              {chatMsgs.length === 0 && <p className="text-xs text-muted">پرسشت را بنویس — مثلاً «چرا اینجا پایانهٔ -en آمد؟»</p>}
              {chatMsgs.map((m, i) => <div key={i} className={`p-2 rounded-xl text-xs leading-6 ${m.role === 'user' ? 'bg-primary-solid text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>{m.text}</div>)}
              {chatBusy && <div className="text-xs text-muted">🤖 در حال پاسخ…</div>}
            </div>
            <div className="p-3 border-t border-line flex gap-2">
              <input dir="rtl" value={chatDraft} onChange={e => setChatDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') void sendChat(); }} placeholder="پرسش…" className="flex-1 bg-slate-50 dark:bg-sunken border border-line rounded-xl px-3 py-2 text-sm outline-none" />
              <button onClick={() => void sendChat()} disabled={chatBusy || !chatDraft.trim()} className="px-4 rounded-xl bg-primary-solid text-white text-sm font-bold disabled:opacity-40">ارسال</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


/** برگهٔ آموزش (پنجرهٔ شناور) برای تمرین‌های قدیمی — همان کارت‌های درسِ تب‌های صفت/حروف اضافه */
export const LessonSheet: React.FC<{ title: string; icon?: string; desc?: string; levels: Lvl[]; lessons: AdjLesson[]; onClose: () => void }> = ({ title, icon, desc, levels, lessons, onClose }) => {
  const [lv, setLv] = useState<string>('all');
  const list = lessons.filter(l => lv === 'all' || l.level === lv);
  return (
    <div className="fixed inset-0 z-[1000] bg-black/55 flex items-end sm:items-center justify-center" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-bg dark:bg-slate-900 w-full sm:max-w-xl max-h-[88vh] rounded-t-3xl sm:rounded-3xl border border-line flex flex-col text-right shadow-xl">
        <div className="flex items-center justify-between gap-2 p-3 border-b border-line">
          <b className="text-sm">{icon || '📖'} آموزش — {title}</b>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold" aria-label="بستن">✕</button>
        </div>
        <div className="overflow-y-auto p-3 space-y-3">
          {desc && <p className="text-xs text-muted leading-7">{desc}</p>}
          <div className="flex gap-1.5 flex-wrap">
            {['all', ...levels].map(l => (
              <button key={l} onClick={() => setLv(l)} className={`${chipCls(lv === l)} px-3 py-1.5 text-2xs font-sans`}>{l === 'all' ? 'همهٔ سطوح' : l}</button>
            ))}
          </div>
          {list.map((l, i) => <LessonCard key={`${l.level}-${i}`} l={l} />)}
        </div>
      </div>
    </div>
  );
};
