import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/** شناسهٔ عمومی موتور جست‌وجوی گوگل (محدود به wordwall.net) */
const cx = '3023d7e33af364cf4';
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
// ذخیره در IndexedDB: وقتی localStorage برنامه پر است هم کار می‌کند
const idb = <T,>(mode: IDBTransactionMode, run: (st: IDBObjectStore) => IDBRequest): Promise<T> => new Promise((ok, fail) => {
  const open = indexedDB.open(KEY, 1);
  open.onupgradeneeded = () => open.result.createObjectStore('kv');
  open.onerror = () => fail(open.error);
  open.onsuccess = () => {
    const db = open.result;
    const tx = db.transaction('kv', mode);
    const req = run(tx.objectStore('kv'));
    tx.oncomplete = () => { db.close(); ok(req.result as T); };
    tx.onerror = tx.onabort = () => { db.close(); fail(tx.error); };
  };
});
const dbGet = <T,>(k: string) => idb<T | undefined>('readonly', st => st.get(k));
const dbSet = (k: string, v: unknown) => idb('readwrite', st => st.put(v, k));

/** فهرست نتایج گوگل داخل خود برنامه (Programmable Search Element رایگان) */
function GoogleResults({ cx, query, onPick }: { cx: string; query: string; onPick: (url: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const w = window as any;
    const run = () => {
      const api = w.google?.search?.cse?.element;
      if (!api || !box.current) return;
      box.current.innerHTML = '';
      const div = box.current.appendChild(document.createElement('div'));
      const gname = `ww${Date.now()}`;
      api.render({ div, tag: 'searchresults-only', gname, attributes: { linkTarget: '_blank' } });
      api.getElement(gname).execute(query);
    };
    if (w.google?.search?.cse?.element) { run(); return; }
    w.__gcse = { parsetags: 'explicit', initializationCallback: run };
    document.getElementById('ww-cse')?.remove();
    const sc = document.createElement('script');
    sc.id = 'ww-cse';
    sc.src = `https://cse.google.com/cse.js?cx=${encodeURIComponent(cx)}`;
    sc.onerror = () => setFailed(true);
    document.head.appendChild(sc);
  }, [cx, query]);
  const click = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest('a');
    const url = a?.getAttribute('data-ctorig') || a?.getAttribute('href') || '';
    if (!/wordwall\.net\/(?:[a-z-]+\/)?resource\//i.test(url)) return;
    e.preventDefault(); e.stopPropagation();
    onPick(url);
  };
  return (
    <div dir="ltr" className="rounded-xl bg-white text-black text-left max-h-[55vh] overflow-y-auto" onClickCapture={click}>
      {failed && <p className="p-3 text-xs">Google lädt nicht.</p>}
      <div ref={box} />
    </div>
  );
}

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

/** جست‌وجو از طریق گوگل است؛ جست‌وجوی داخلی Wordwall اشتراک پولی می‌خواهد */
const searchText = (topic: string, level: string) =>
  `Wordwall Deutsch ${topic === 'Konjunktiv II' ? 'Konjunktiv 2' : topic === 'Konjunktiv I' ? 'Konjunktiv 1' : topic} ${level}`;
const searchUrl = (topic: string, level: string) =>
  `https://www.google.com/search?q=${encodeURIComponent(searchText(topic, level))}`;
const session = (k: string) => { try { return sessionStorage.getItem(k) || ''; } catch { return ''; } };

export default function WordwallHub() {
  const [level, setLevel] = useState(() => { try { return localStorage.getItem(KEY + '_lvl') || 'B2'; } catch { return 'B2'; } });
  const [topic, setTopic] = useState(() => session(KEY + '_topic'));
  const [open, setOpen] = useState(() => session(KEY + '_open') === '1');
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState<Record<string, Saved[]> | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  // روی گوشی ممکن است برنامه بعد از برگشت از Wordwall دوباره بارگذاری شود
  useEffect(() => {
    try { sessionStorage.setItem(KEY + '_open', open ? '1' : ''); sessionStorage.setItem(KEY + '_topic', topic); } catch { /* ignore */ }
    setCopied(false);
  }, [open, topic, level]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(searchText(topic, level)); setCopied(true); }
    catch { setMsg('کپی نشد؛ متن را دستی انتخاب و کپی کن.'); }
  };

  useEffect(() => {
    (async () => {
      try {
        let data = await dbGet<Record<string, Saved[]>>('saved');
        const old = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();
        if (!data && old) { data = JSON.parse(old); await dbSet('saved', data); }
        if (old) localStorage.removeItem(KEY);
        setSaved(data || {});
      } catch { setMsg('خواندن تمرین‌های ذخیره‌شده انجام نشد؛ برنامه را ببند و دوباره باز کن.'); }
    })();
  }, []);

  const persist = async (next: Record<string, Saved[]>) => {
    setSaved(next);
    try { await dbSet('saved', next); } catch { setMsg('ذخیره نشد؛ دوباره امتحان کن.'); }
  };

  const pickLevel = (l: string) => {
    const t = TOPICS.some(x => x[0] === topic && x[2].includes(l)) ? topic : '';
    setLevel(l); setTopic(t); setMsg('');
    try { localStorage.setItem(KEY + '_lvl', l); } catch { /* ignore */ }
  };

  const add = async (text: string) => {
    if (!topic || !saved) return;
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
    if (saved && confirm('این تمرین حذف شود؟')) persist({ ...saved, [key]: saved[key].filter(y => y.src !== src) });
  };

  const groups = TOPICS.filter(t => (topic ? t[0] === topic : true))
    .map(t => ({ name: t[0], key: `${level}|${t[0]}`, items: saved?.[`${level}|${t[0]}`] || [] }))
    .filter(g => g.items.length);
  const field = 'w-full rounded-xl border border-line bg-card px-3 py-2.5 text-base';
  const btn = 'rounded-xl px-3 py-2.5 text-xs font-bold bg-primary-solid text-white disabled:opacity-50';
  const soft = 'rounded-xl px-3 py-2 text-xs font-bold bg-slate-100 dark:bg-slate-800';

  if (!open) return (
    <button onClick={() => setOpen(true)} className="w-full bg-card border border-line rounded-xl p-3 hover:border-primary transition flex items-center gap-2.5 text-right shadow-sm">
      <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-lg flex-shrink-0">🎮</span>
      <div className="min-w-0 flex-1">
        <b className="text-sm font-bold text-slate-900 dark:text-slate-100 block leading-snug">Wordwall</b>
        <span className="text-2xs leading-5 text-muted block mt-0.5">تمرین گرامر بر اساس سطح و موضوع</span>
      </div>
      <span className="text-slate-400 text-base flex-shrink-0">›</span>
    </button>
  );

  return createPortal(
    <div dir="rtl" className="fixed inset-0 z-[9998] overflow-y-auto bg-card text-slate-900 dark:text-slate-100 text-right"
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
    <div className="max-w-2xl mx-auto p-3 space-y-3">
      <div className="flex items-center justify-between">
        <b className="text-sm font-bold">🎮 Wordwall</b>
        <button aria-label="بستن" className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-lg font-bold" onClick={() => setOpen(false)}>✕</button>
      </div>
      <div className="grid grid-cols-[5rem_1fr] gap-1.5" dir="ltr">
        <select aria-label="سطح" className={field} value={level} onChange={e => pickLevel(e.target.value)}>
          {LEVELS.map(l => <option key={l}>{l}</option>)}
        </select>
        <select aria-label="موضوع" className={field} value={topic} onChange={e => { setTopic(e.target.value); setMsg(''); }}>
          <option value="">Thema wählen…</option>
          {TOPICS.filter(t => t[2].includes(level)).map(t => <option key={t[0]}>{t[0]}</option>)}
        </select>
      </div>
      <ol className="list-decimal pr-5 text-2xs leading-6 text-muted">
        <li>سطح و موضوع را انتخاب کن.</li>
        <li>{cx ? 'در فهرست پایین روی یک تمرین بزن؛ تمام‌صفحه باز و ذخیره می‌شود.' : '«جست‌وجو در گوگل» را بزن، تمرین را باز کن و آدرس بالای مرورگر را کپی کن.'}</li>
        <li>{cx ? 'اگر باز نشد: آدرس تمرین را کپی کن و «چسباندن و اجرا» را بزن.' : 'برگرد اینجا و «چسباندن و اجرا» را بزن.'}</li>
        <li>با «✕ بستن» خارج شو؛ تمرین زیر همان سطح و موضوع می‌ماند.</li>
      </ol>
      {topic && (
        <div className="space-y-2">
          <div className="flex gap-1.5">
            <input readOnly dir="ltr" aria-label="متن جست‌وجو" className={field} value={searchText(topic, level)} onFocus={e => e.target.select()} />
            <button className={`${btn} shrink-0`} onClick={copy}>{copied ? '✓ کپی شد' : 'کپی'}</button>
          </div>
          {cx
            ? <GoogleResults cx={cx} query={searchText(topic, level)} onPick={add} />
            : <a className={`${soft} block text-center`} target="_blank" rel="noopener noreferrer" href={searchUrl(topic, level)}>🔎 جست‌وجو در گوگل</a>}
          <button className={`${btn} w-full`} disabled={busy || !saved} onClick={pasteFromClipboard}>{busy ? '…' : '📋 چسباندن و اجرا'}</button>
          <input dir="ltr" className={field} value={input} placeholder="Link / Embed" onChange={e => setInput(e.target.value)}
            onPaste={e => { e.preventDefault(); add(e.clipboardData.getData('text')); }}
            onKeyDown={e => { if (e.key === 'Enter') add(input); }} />
        </div>
      )}
      {msg && <p className="text-xs text-red-600">{msg}</p>}
      <b className="text-xs block">تمرین‌های ذخیره‌شدهٔ <span dir="ltr">{level}{topic && ` · ${topic}`}</span></b>
      {!groups.length && <p className="text-2xs text-muted">هنوز تمرینی ذخیره نشده.</p>}
      {groups.map(g => (
        <div key={g.key} className="space-y-1.5">
          {!topic && <p className="text-2xs font-extrabold text-muted" dir="ltr">{g.name}</p>}
          {g.items.map(x => (
            <div key={x.src} className="flex gap-1.5">
              <button className={`${soft} flex-1 min-w-0 truncate text-left`} dir="ltr" onClick={() => setPlaying(x.src)}>▶ {level} · {g.name} · {x.title}</button>
              <button aria-label="حذف" className={soft} onClick={() => remove(g.key, x.src)}>🗑️</button>
            </div>
          ))}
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
    </div>,
    document.body,
  );
}
