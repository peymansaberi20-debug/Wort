import React, { useState } from 'react';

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

export default function WordwallHub() {
  const [level, setLevel] = useState(() => { try { return localStorage.getItem(KEY + '_lvl') || 'B2'; } catch { return 'B2'; } });
  const [topic, setTopic] = useState<string | null>(null);
  const [saved, setSaved] = useState(load);
  const [playing, setPlaying] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const key = `${level}|${topic}`;
  const list = saved[key] || [];
  const persist = (items: Saved[]) => {
    const next = { ...saved, [key]: items };
    setSaved(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { setMsg('ذخیره نشد: حافظهٔ مرورگر پر است.'); }
  };
  const reset = () => { setPlaying(null); setInput(''); setMsg(''); };
  const add = async () => {
    setBusy(true); setMsg('');
    try {
      const r = await resolve(input.trim());
      if (!list.some(x => x.src === r.src)) persist([...list, { src: r.src, title: r.title || `تمرین ${list.length + 1}` }]);
      setPlaying(r.src); setInput('');
    } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  };

  const chip = (on: boolean) => `px-3 py-2 rounded-xl text-xs font-bold ${on ? 'bg-primary-solid text-white' : 'bg-slate-100 dark:bg-slate-800 text-muted'}`;
  const slug = TOPICS.find(t => t[0] === topic)?.[1];

  return (
    <div className="bg-card border border-line rounded-xl p-3 space-y-3 shadow-sm">
      <b className="text-sm font-bold block">🎮 تمرین گرامر از Wordwall</b>
      <div className="flex gap-1.5" dir="ltr">
        {LEVELS.map(l => (
          <button key={l} className={chip(l === level)} onClick={() => { setLevel(l); setTopic(null); reset(); try { localStorage.setItem(KEY + '_lvl', l); } catch { /* ignore */ } }}>{l}</button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5" dir="ltr">
        {TOPICS.filter(t => t[2].includes(level)).map(t => (
          <button key={t[0]} className={chip(t[0] === topic)} onClick={() => { setTopic(t[0]); reset(); }}>{t[0]}</button>
        ))}
      </div>
      {topic && (
        <div className="space-y-2">
          {list.map(x => (
            <div key={x.src} className="flex gap-1.5">
              <button className={`${chip(playing === x.src)} flex-1 text-right`} onClick={() => setPlaying(x.src)}>▶ {x.title}</button>
              <button aria-label="حذف" className={chip(false)} onClick={() => { if (confirm('این تمرین حذف شود؟')) { persist(list.filter(y => y.src !== x.src)); setPlaying(null); } }}>🗑️</button>
            </div>
          ))}
          {playing && <iframe key={playing} src={playing} title="Wordwall" className="w-full aspect-[4/5] sm:aspect-[4/3] rounded-xl border border-line" allow="fullscreen; autoplay" allowFullScreen />}
          <a className={`${chip(true)} block text-center`} target="_blank" rel="noopener noreferrer" href={`https://wordwall.net/de/community/${encodeURIComponent(`${slug}-${level.toLowerCase()}`)}`}>🔎 پیدا کردن تمرین {level} در Wordwall</a>
          <div className="flex gap-1.5">
            <input dir="ltr" value={input} onChange={e => setInput(e.target.value)} placeholder="Link / Embed" className="flex-1 min-w-0 rounded-xl border border-line bg-card px-3 py-2 text-base" />
            <button disabled={busy || !input.trim()} onClick={add} className={`${chip(true)} disabled:opacity-50`}>{busy ? '…' : 'افزودن'}</button>
          </div>
          {msg && <p className="text-xs text-red-600">{msg}</p>}
        </div>
      )}
    </div>
  );
}
