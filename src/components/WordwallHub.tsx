import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, HelpCircle, ChevronDown } from 'lucide-react';
import { IconBtn } from '../components/IconBtn';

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
      // نتیجه‌ها در همان پنجرهٔ برنامه مدیریت می‌شوند؛ بازی از طریق onPick داخل iframe باز می‌شود.
      api.render({ div, tag: 'searchresults-only', gname, attributes: { linkTarget: '_self' } });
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
    const target = e.target as HTMLElement;
    const a = target.closest('a');
    if (!a) return;

    // Google CSE ممکن است لینک اصلی را در یکی از این ویژگی‌ها یا در پارامتر redirect قرار دهد.
    const candidates = [
      a.getAttribute('data-ctorig'),
      a.getAttribute('data-cturl'),
      a.getAttribute('href'),
      (a as HTMLAnchorElement).href,
    ].filter(Boolean) as string[];
    let destination = '';
    for (const candidate of candidates) {
      try {
        let parsed = new URL(candidate.replace(/&amp;/g, '&'), window.location.href);
        for (const key of ['url', 'q', 'u']) {
          const nested = parsed.searchParams.get(key);
          if (nested && /wordwall\.net/i.test(nested)) {
            try { parsed = new URL(nested); } catch { /* ignore */ }
            break;
          }
        }
        if (/(^|\.)wordwall\.net$/i.test(parsed.hostname) && /\/(resource|embed|play|community)\//i.test(parsed.pathname)) {
          destination = parsed.toString();
          break;
        }
      } catch { /* try next candidate */ }
    }
    if (!destination) return;

    e.preventDefault();
    e.stopPropagation();
    onPick(destination);
  };
  return (
    <div dir="ltr" className="rounded-xl bg-white text-black text-left max-h-[55vh] overflow-y-auto" onClickCapture={click}>
      {failed && <p className="p-3 text-xs">Google lädt nicht.</p>}
      <div ref={box} />
    </div>
  );
}

/** لینک‌های Embed را از لینک‌های معمولی Wordwall جدا می‌کند. */
const embedSrc = (s: string) => {
  const match = s.match(/https?:\/\/(?:www\.)?wordwall\.net\/(?:[a-z-]+\/)?embed\/[^"'\s<>]+/i);
  return match?.[0].replace(/&amp;/g, '&') || null;
};

async function resolve(input: string): Promise<Saved> {
  const cleaned = input.trim().replace(/&amp;/g, '&');
  const direct = embedSrc(cleaned);
  if (direct) return { src: direct.replace(/^http:\/\//i, 'https://'), title: '' };

  let parsed: URL;
  try { parsed = new URL(cleaned); }
  catch { throw new Error('لینک تمرین Wordwall معتبر نیست.'); }
  if (!/(^|\.)wordwall\.net$/i.test(parsed.hostname)) {
    throw new Error('این نتیجه لینک مستقیم Wordwall نیست. روی نتیجهٔ خود تمرین کلیک کن.');
  }
  // لینک‌های resource و play/community را برای oEmbed امتحان می‌کنیم.
  if (!/\/(resource|play|community)\//i.test(parsed.pathname)) {
    throw new Error('لینک تمرین قابل تبدیل به بازی نیست. لینک دیگری را امتحان کن.');
  }
  parsed.protocol = 'https:';
  const url = parsed.toString();
  try {
    const response = await fetch(`https://wordwall.net/api/oembed?format=json&url=${encodeURIComponent(url)}`);
    if (!response.ok) throw new Error(`oEmbed HTTP ${response.status}`);
    const d = await response.json();
    const src = embedSrc(d.html || '');
    if (src) return { src, title: d.title || '' };
  } catch { /* شبکه یا سیاست مرورگر اجازه نداده */ }
  throw new Error('Wordwall لینک Embed این تمرین را برنگرداند. از لینک Share ← Embed همان تمرین استفاده کن.');
}

/** جست‌وجو از طریق گوگل است؛ جست‌وجوی داخلی Wordwall اشتراک پولی می‌خواهد */
const searchText = (topic: string, level: string) =>
  `Wordwall Deutsch ${topic === 'Konjunktiv II' ? 'Konjunktiv 2' : topic === 'Konjunktiv I' ? 'Konjunktiv 1' : topic}${level ? ` ${level}` : ''}`;
const searchUrl = (topic: string, level: string) =>
  `https://www.google.com/search?q=${encodeURIComponent(searchText(topic, level))}`;
const session = (k: string) => { try { return sessionStorage.getItem(k) || ''; } catch { return ''; } };
const ALL = 'all'; // کلید ذخیرهٔ تمرین‌هایی که با «کلیهٔ سطوح» اضافه شده‌اند

const HELP_POINTS = [
  'سطح را از ردیف بالا و موضوع را از فهرست انتخاب کن؛ «کلیهٔ سطوح» همهٔ سطح‌ها را با هم نشان می‌دهد.',
  'فهرست تمرین‌های ذخیره‌شدهٔ همان سطح و موضوع نمایش داده می‌شود؛ روی هر تمرین بزن تا تمام‌صفحه باز شود.',
  'برای پیدا کردن تمرین تازه «جستجوی جدید» را بزن و در فهرست نتایج روی یک تمرین بزن؛ باز و در همان سطح و موضوع ذخیره می‌شود.',
  'اگر تمرین باز نشد: «جستجوی دستی» را باز کن، آدرس تمرین را کپی کن و «چسباندن و اجرا» را بزن.',
  'با ✕ خارج شو؛ تمرین‌ها زیر همان سطح و موضوع می‌مانند.',
];

/** هدر هم‌شکل بقیهٔ تمرین‌ها: عنوان سمت راست، ابزارها سمت چپ (✕ قرمز در چپ‌ترین جا) */
function Header({ icon, title, onClose, onHelp }: { icon: string; title: string; onClose: () => void; onHelp?: () => void }) {
  return (
    <div className="bg-card border border-line rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2 shadow-sm">
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-lg flex-shrink-0">{icon}</span>
        <b className="text-sm font-bold truncate">{title}</b>
      </div>
      <div className="flex items-center gap-2" dir="ltr">
        <IconBtn onClick={onClose} title="خروج"><X size={18} className="text-red-500" /></IconBtn>
        {onHelp && <IconBtn onClick={onHelp} title="راهنما"><HelpCircle size={18} className="text-primary" /></IconBtn>}
      </div>
    </div>
  );
}

export default function WordwallHub() {
  const [level, setLevel] = useState(() => { try { return localStorage.getItem(KEY + '_lvl') ?? ''; } catch { return ''; } });
  const [topic, setTopic] = useState(() => session(KEY + '_topic'));
  const [open, setOpen] = useState(() => session(KEY + '_open') === '1');
  const [searching, setSearching] = useState(() => session(KEY + '_search') === '1');
  const [manual, setManual] = useState(false);
  const [help, setHelp] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState<Record<string, Saved[]> | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  // روی گوشی ممکن است برنامه بعد از برگشت از Wordwall دوباره بارگذاری شود
  useEffect(() => {
    try {
      sessionStorage.setItem(KEY + '_open', open ? '1' : '');
      sessionStorage.setItem(KEY + '_search', open && searching ? '1' : '');
      sessionStorage.setItem(KEY + '_topic', topic);
    } catch { /* ignore */ }
    setCopied(false);
  }, [open, searching, topic, level]);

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
    const t = !l || TOPICS.some(x => x[0] === topic && x[2].includes(l)) ? topic : '';
    setLevel(l); setTopic(t); setMsg(''); setSearching(false);
    try { localStorage.setItem(KEY + '_lvl', l); } catch { /* ignore */ }
  };

  const add = async (text: string) => {
    if (!topic || !saved) return;
    setBusy(true); setMsg('');
    try {
      const r = await resolve(text.trim());
      const key = `${level || ALL}|${topic}`;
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

  // با «کلیهٔ سطوح» تمرین‌های همهٔ سطح‌ها (و آن‌هایی که با «همه» ذخیره شده‌اند) نمایش داده می‌شود
  const rank = (l: string) => (l === ALL ? LEVELS.length : LEVELS.indexOf(l));
  const groups = Object.keys(saved || {})
    .map(key => { const [lvl, name] = key.split('|'); return { key, lvl, name, items: saved![key] || [] }; })
    .filter(g => g.items.length && (level ? g.lvl === level : true) && (topic ? g.name === topic : true))
    .sort((a, b) => rank(a.lvl) - rank(b.lvl) || a.name.localeCompare(b.name));
  const field = 'w-full rounded-xl border border-line bg-card px-3 py-2.5 text-base';
  const btn = 'rounded-xl px-3 py-2.5 text-xs font-bold bg-primary-solid text-white disabled:opacity-50';
  const soft = 'rounded-xl px-3 py-2 text-xs font-bold bg-slate-100 dark:bg-slate-800';
  const chip = (on: boolean) => `shrink-0 px-4 py-2.5 rounded-xl text-xs font-bold transition ${on ? 'bg-primary-solid text-white shadow-md' : 'bg-slate-100 dark:bg-slate-800 text-muted hover:bg-slate-200 dark:hover:bg-slate-700'}`;
  const shell = 'fixed inset-0 overflow-y-auto bg-card text-slate-900 dark:text-slate-100 text-right';
  const safe = { paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' };

  if (!open) return (
    <button onClick={() => setOpen(true)} className="w-full bg-card border border-line rounded-xl p-3 hover:border-primary transition flex items-center gap-2.5 text-right shadow-sm">
      <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-lg flex-shrink-0">🎮</span>
      <div className="min-w-0 flex-1">
        <b className="text-sm font-bold text-slate-900 dark:text-slate-100 block leading-snug">بازی و گرامر</b>
        <span className="text-2xs leading-5 text-muted block mt-0.5">تمرین گرامر بر اساس سطح و موضوع</span>
      </div>
      <span className="text-slate-400 text-base flex-shrink-0">›</span>
    </button>
  );

  return createPortal(
    <div dir="rtl" className={`${shell} z-[9998]`} style={safe}>
    <div className="max-w-2xl mx-auto p-3 space-y-3">
      <Header icon="🎮" title="بازی و گرامر" onClose={() => setOpen(false)} onHelp={() => setHelp(true)} />

      {/* سطوح: ردیفی و کنار هم؛ اولی «کلیهٔ سطوح» */}
      <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="سطح">
        <button role="tab" aria-selected={!level} className={chip(!level)} onClick={() => pickLevel('')}>کلیهٔ سطوح</button>
        {LEVELS.map(l => <button key={l} role="tab" aria-selected={level === l} className={chip(level === l)} onClick={() => pickLevel(l)}>{l}</button>)}
      </div>
      <select dir="ltr" aria-label="موضوع" className={field} value={topic} onChange={e => { setTopic(e.target.value); setMsg(''); setSearching(false); }}>
        <option value="">Thema wählen…</option>
        {TOPICS.filter(t => !level || t[2].includes(level)).map(t => <option key={t[0]}>{t[0]}</option>)}
      </select>

      {topic && (
        <button className="w-full h-12 rounded-xl bg-primary-solid text-white text-sm font-bold shadow-sm whitespace-nowrap overflow-hidden text-ellipsis px-3" onClick={() => setSearching(true)}>
          🔎 جستجوی جدید
        </button>
      )}
      {msg && !searching && <p className="text-xs text-red-600">{msg}</p>}

      <b className="text-xs block">تمرین‌های ذخیره‌شدهٔ <span dir="ltr">{level || 'کلیهٔ سطوح'}{topic && ` · ${topic}`}</span></b>
      {!groups.length && <p className="text-2xs text-muted">هنوز تمرینی ذخیره نشده.</p>}
      {groups.map(g => (
        <div key={g.key} className="space-y-1.5">
          {!topic && <p className="text-2xs font-extrabold text-muted" dir="ltr">{g.name}</p>}
          {g.items.map(x => (
            <div key={x.src} className="flex gap-1.5">
              <button className={`${soft} flex-1 min-w-0 truncate text-left`} dir="ltr" onClick={() => setPlaying(x.src)}>▶ {g.lvl !== ALL && `${g.lvl} · `}{g.name} · {x.title}</button>
              <button aria-label="حذف" className={soft} onClick={() => remove(g.key, x.src)}>🗑️</button>
            </div>
          ))}
        </div>
      ))}

      {/* پنجرهٔ جستجو: فقط با زدن «جستجوی جدید» باز می‌شود؛ ✕ به فهرست برمی‌گرداند */}
      {searching && topic && createPortal(
        <div dir="rtl" className={`${shell} z-[9999]`} style={safe}>
          <div className="max-w-2xl mx-auto p-3 space-y-3">
            <Header icon="🔎" title="جستجوی جدید" onClose={() => setSearching(false)} onHelp={() => setHelp(true)} />
            <p className="text-2xs text-muted" dir="ltr">{level || 'All levels'} · {topic}</p>
            {cx
              ? <GoogleResults cx={cx} query={searchText(topic, level)} onPick={add} />
              : <a className={`${soft} block text-center`} target="_blank" rel="noopener noreferrer" href={searchUrl(topic, level)}>🔎 جست‌وجو در گوگل</a>}
            {msg && <p className="text-xs text-red-600">{msg}</p>}
            <div className="border border-line rounded-xl">
              <button className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs font-bold" aria-expanded={manual} onClick={() => setManual(v => !v)}>
                <span>جستجوی دستی</span>
                <ChevronDown size={18} className={`transition ${manual ? 'rotate-180' : ''}`} />
              </button>
              {manual && (
                <div className="p-3 pt-0 space-y-2">
                  <div className="flex gap-1.5">
                    <input readOnly dir="ltr" aria-label="متن جست‌وجو" className={field} value={searchText(topic, level)} onFocus={e => e.target.select()} />
                    <button className={`${btn} shrink-0`} onClick={copy}>{copied ? '✓ کپی شد' : 'کپی'}</button>
                  </div>
                  <button className={`${btn} w-full`} disabled={busy || !saved} onClick={pasteFromClipboard}>{busy ? '…' : '📋 چسباندن و اجرا'}</button>
                  <input dir="ltr" className={field} value={input} placeholder="Link / Embed" onChange={e => setInput(e.target.value)}
                    onPaste={e => { e.preventDefault(); add(e.clipboardData.getData('text')); }}
                    onKeyDown={e => { if (e.key === 'Enter') add(input); }} />
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}

      {help && createPortal(
        <div dir="rtl" className="fixed inset-0 z-[10001] bg-black/60 flex items-center justify-center p-3 overflow-y-auto" onClick={e => { if (e.target === e.currentTarget) setHelp(false); }}>
          <div className="bg-card border border-line rounded-2xl w-full max-w-lg overflow-hidden shadow-lg text-right">
            <div dir="ltr" className="px-5 py-4 border-b border-line flex items-center justify-between gap-2 bg-slate-50 dark:bg-sunken">
              <IconBtn onClick={() => setHelp(false)} title="بستن"><X size={18} className="text-red-500" /></IconBtn>
              <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">🎮 بازی و گرامر</h3>
            </div>
            <ul className="p-5 space-y-3 list-disc pr-9 text-sm leading-7 text-slate-700 dark:text-slate-300">
              {HELP_POINTS.map(t => <li key={t}>{t}</li>)}
            </ul>
          </div>
        </div>,
        document.body,
      )}

      {playing && createPortal(
        <div className="fixed inset-0 z-[10000] flex flex-col bg-black" style={safe}>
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
