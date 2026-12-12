import React, { useState } from 'react';
import { createPortal } from 'react-dom';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
const TOPICS: [string, string, string[]][] = [
  ['Artikel', 'artikel', ['A1', 'A2']], ['Verben konjugieren', 'verben-konjugieren', ['A1']],
  ['Akkusativ', 'akkusativ', ['A1', 'A2']], ['Dativ', 'dativ', ['A2', 'B1']], ['Perfekt', 'perfekt', ['A2', 'B1']],
  ['Nebensätze', 'nebensätze', ['A2', 'B1']], ['Adjektivdeklination', 'adjektivdeklination', ['A2', 'B1', 'B2']],
  ['Präpositionen', 'präpositionen', ['A2', 'B1', 'B2']], ['Verben mit Präpositionen', 'verben-mit-präpositionen', ['B1', 'B2']],
  ['Relativsätze', 'relativsätze', ['B1', 'B2']], ['Passiv', 'passiv', ['B1', 'B2', 'C1']],
  ['Konjunktiv II', 'konjunktiv-2', ['B1', 'B2']], ['Konnektoren', 'konnektoren', ['B1', 'B2', 'C1']],
  ['Nomen-Verb-Verbindungen', 'nomen-verb-verbindungen', ['B2', 'C1']], ['Konjunktiv I', 'konjunktiv-1', ['C1']],
  ['Nominalisierung', 'nominalisierung', ['B2', 'C1']],
];

interface Saved { src: string; title: string }
const KEY = 'wb_wordwall';
const load = (): Record<string, Saved[]> => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };

/** فقط آدرس embed خود Wordwall پذیرفته می‌شود */
const embedSrc = (s: string) => s.match(/https:\/\/wordwall\.net\/(?:[a-z-]+\/)?embed\/[^"'\s<>]+/i)?.[0].replace(/&amp;/g, '&') || null;

async function resolve(input: string): Promise<Saved> {
  const direct = embedSrc(input);
  if (direct) return { src: direct, title: '' };
  const url = input.match(/https:\/\/wordwall\.net\/(?:[a-z-]+\/)?resource\/[^"'\s<>]+/i)?.[0];
  if (!url) throw new Error('لینک تمرین Wordwall (یا کد Embed) را بچسبان.');
  try {
    const d = await (await fetch(`https://wordwall.net/api/oembed?format=json&url=${encodeURIComponent(url)}`)).json();
    const src = embedSrc(d.html || '');
    if (src) return { src, title: d.title || '' };
  } catch { /* مرورگر اجازه نداد یا شبکه قطع است */ }
  throw new Error('تبدیل لینک انجام نشد. در صفحهٔ تمرین Share ← Embed را بزن و کد را اینجا بچسبان.');
}

const searchUrl = (topic: string, level: string) =>
  `https://wordwall.net/de/community/${encodeURIComponent(`${TOPICS.find(t => t[0] === topic)?.[1]}-${level.toLowerCase()}`)}`;

export default function WordwallHub() {
  const [level, setLevel] = useState(() => { try { return localStorage.getItem(KEY + '_lvl') || 'B2'; } catch { return 'B2'; } });
  const [topic, setTopic] = useState('');
  const [saved, setSaved] = useState(load);
  const [playing, setPlaying] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const persist = (next: Record<string, Saved[]>) => {
    setSaved(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { setMsg('ذخیره نشد: حافظهٔ مرورگر پر است.'); }
  };

  /** باید مستقیم از رویداد کاربر صدا شود تا مرورگر پنجره را مسدود نکند */
  const openSearch = (t: string, l: string) => { if (t) window.open(searchUrl(t, l), '_blank', 'noopener'); };

  const pickLevel = (l: string) => {
    const t = TOPICS.some(x => x[0] === topic && x[2].includes(l)) ? topic : '';
    setLevel(l); setTopic(t); setMsg('');
    try { localStorage.setItem(KEY + '_lvl', l); } catch { /* ignore */ }
    openSearch(t, l);
  };

  const add = async (text: string) => {
    if (!topic) return;
    setBusy(true); setMsg('');
    try {
      const r = await resolve(text.trim());
      const key = `${level}|${topic}`;
      const list = saved[key] || [];
      if (!list.some(x => x.src === r.src)) persist({ ...saved, [key]: [...list, { src: r.src, title: r.title || `تمرین ${list.length + 1}` }] });
      setPlaying(r.src); setInput('');
    } catch (e) { setInput(text); setMsg((e as Error).message); }
    setBusy(false);
  };

  const pasteFromClipboard = async () => {
    try { await add(await navigator.clipboard.readText()); }
    catch { setMsg('دسترسی به کلیپ‌بورد داده نشد؛ کد را در کادر Paste کن.'); }
  };

  const remove = (key: string, src: string) => {
    if (confirm('این تمرین حذف شود؟')) persist({ ...saved, [key]: saved[key].filter(y => y.src !== src) });
  };

  const rows = Object.keys(saved).sort().flatMap(key => saved[key].map(x => ({ ...x, key })));
  const field = 'w-full rounded-xl border border-line bg-card px-3 py-2.5 text-base';
  const btn = 'rounded-xl px-3 py-2.5 text-xs font-bold bg-primary-solid text-white disabled:opacity-50';
  const soft = 'rounded-xl px-3 py-2 text-xs font-bold bg-slate-100 dark:bg-slate-800';

  return (
    <div className="bg-card border border-line rounded-xl p-3 space-y-3 shadow-sm">
      <b className="text-sm font-bold block">🎮 تمرین گرامر از Wordwall</b>
      <div className="grid grid-cols-[5rem_1fr] gap-1.5" dir="ltr">
        <select aria-label="سطح" className={field} value={level} onChange={e => pickLevel(e.target.value)}>
          {LEVELS.map(l => <option key={l}>{l}</option>)}
        </select>
        <select aria-label="موضوع" className={field} value={topic} onChange={e => { setTopic(e.target.value); setMsg(''); openSearch(e.target.value, level); }}>
          <option value="">Thema wählen…</option>
          {TOPICS.filter(t => t[2].includes(level)).map(t => <option key={t[0]}>{t[0]}</option>)}
        </select>
      </div>
      {topic && (
        <div className="space-y-2">
          <p className="text-2xs leading-5 text-muted">در Wordwall تمرین را باز کن ← Share ← Embed ← کد را کپی کن، برگرد و «چسباندن» را بزن.</p>
          <a className={`${soft} block text-center`} target="_blank" rel="noopener noreferrer" href={searchUrl(topic, level)}>🔎 باز کردن دوبارهٔ جست‌وجو</a>
          <button className={`${btn} w-full`} disabled={busy} onClick={pasteFromClipboard}>{busy ? '…' : '📋 چسباندن و اجرا'}</button>
          <input dir="ltr" className={field} value={input} placeholder="Embed / Link" onChange={e => setInput(e.target.value)}
            onPaste={e => { e.preventDefault(); add(e.clipboardData.getData('text')); }}
            onKeyDown={e => { if (e.key === 'Enter') add(input); }} />
          {msg && <p className="text-xs text-red-600">{msg}</p>}
        </div>
      )}
      {rows.map(x => (
        <div key={x.key + x.src} className="flex gap-1.5">
          <button className={`${soft} flex-1 min-w-0 truncate text-left`} dir="ltr" onClick={() => setPlaying(x.src)}>
            ▶ {x.key.replace('|', ' · ')} · {x.title}
          </button>
          <button aria-label="حذف" className={soft} onClick={() => remove(x.key, x.src)}>🗑️</button>
        </div>
      ))}
      {playing && createPortal(
        <div className="fixed inset-0 z-[9999] flex flex-col bg-black" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <button className="self-start m-2 rounded-xl bg-white text-black px-4 py-2 text-sm font-bold" onClick={() => setPlaying(null)}>✕ بستن</button>
          <iframe src={playing} title="Wordwall" className="flex-1 w-full border-0" allow="fullscreen; autoplay" allowFullScreen />
        </div>,
        document.body,
      )}
    </div>
  );
}
