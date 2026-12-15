/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * GrammarGamesModal.tsx — پنجرهٔ 🎮 «بازی و گرامر» برای یک زیرتبِ گرامر
 *
 * با زدن آیکون بازی جلوی هر تب گرامر (حتی تبِ بدون بازی) این پنجره باز می‌شود:
 *   • بالا: سطح‌ها (کلیهٔ سطوح، A1 تا C1) و دکمهٔ بزرگ «جستجوی جدید» (همیشه فعال)
 *   • زیر آن: فهرست بازی‌های ذخیره‌شدهٔ همین تب (▶ اجرا، 🗑 حذف)
 *   • «جستجوی جدید» همان پنجرهٔ جستجوی «بازی و گرامر» را باز می‌کند؛ بازی‌ای که انتخاب شود
 *     باز و همین‌جا (زیر همین تب و همان سطح) ذخیره می‌شود. «جستجوی دستی» هم مثل تب اصلی در اکاردئون است.
 *
 * ذخیره‌سازی همان ذخیرهٔ مشترک «بازی و گرامر» است (wordwallStore) با کلید `سطح|موضوع` که موضوعِ هر تب
 * از leafTopic() می‌آید؛ پس تب اصلی «بازی و گرامر» و نمای دسته‌ها هم خودکار همین بازی‌ها را می‌بینند.
 */
import { useScrollReleaseAfter } from '../utils/scrollRelease';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import { GoogleResults, Header, cx, resolve, searchText, searchUrl } from './WordwallHub';
import { WW_ALL, WW_LEVELS, wwAdd, wwIsMine, wwLoad, wwMove, wwRemove, wwSubscribe, type WwData } from '../utils/wordwallStore';
import GrammarMovePicker from './GrammarMovePicker';
import { leafTitle, leafTopic, type GramLeaf } from '../data/grammarCategories';

const rank = (l: string) => (l === WW_ALL ? WW_LEVELS.length : WW_LEVELS.indexOf(l));
const field = 'w-full rounded-xl border border-line bg-card px-3 py-2.5 text-base';
const btn = 'rounded-xl px-3 py-2.5 text-xs font-bold bg-primary-solid text-white disabled:opacity-50';
const soft = 'rounded-xl px-3 py-2 text-xs font-bold bg-slate-100 dark:bg-slate-800';
const chip = (on: boolean) => `shrink-0 px-4 py-2.5 rounded-xl text-xs font-bold transition ${on ? 'bg-primary-solid text-white shadow-md' : 'bg-slate-100 dark:bg-slate-800 text-muted hover:bg-slate-200 dark:hover:bg-slate-700'}`;
const shell = 'fixed inset-0 overflow-y-auto bg-card text-slate-900 dark:text-slate-100 text-right';
const safe = { paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' };

export default function GrammarGamesModal({ leaf, onClose, inline = false }: { leaf: GramLeaf; onClose: () => void; /** نمایش داخل صفحه (تب «بازی» هر تمرین) به‌جای پنجرهٔ تمام‌صفحه */ inline?: boolean }) {
  const topic = leafTopic(leaf);
  const [level, setLevel] = useState('');
  const [data, setData] = useState<WwData | null>(null);
  const [searching, setSearching] = useState(false);
  const [manual, setManual] = useState(false);
  const [copied, setCopied] = useState(false);
  const [input, setInput] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  useScrollReleaseAfter(!!playing || searching);
  const [picked, setPicked] = useState<{ key: string; src: string }[]>([]);
  const [moving, setMoving] = useState(false);
  const isPicked = (key: string, src: string) => picked.some(p => p.key === key && p.src === src);
  const toggle = (key: string, src: string) => setPicked(v => isPicked(key, src) ? v.filter(p => !(p.key === key && p.src === src)) : [...v, { key, src }]);

  useEffect(() => {
    let alive = true;
    const load = () => wwLoad().then(d => { if (alive) { setData(d); setMsg(''); } }).catch(() => { if (alive) setMsg('خواندن تمرین‌های ذخیره‌شده انجام نشد؛ برنامه را ببند و دوباره باز کن.'); });
    load();
    const off = wwSubscribe(load);
    return () => { alive = false; off(); };
  }, []);

  const add = async (text: string) => {
    if (!data) return;
    setBusy(true); setMsg('');
    try {
      const r = await resolve(text.trim());
      const key = `${level || WW_ALL}|${topic}`;
      await wwAdd(key, r.src, r.title);
      setPlaying(r.src); setInput(''); setSearching(false);
    } catch (e) { setInput(text); setMsg((e as Error).message); }
    setBusy(false);
  };
  const pasteFromClipboard = async () => {
    try { await add(await navigator.clipboard.readText()); }
    catch { setMsg('دسترسی به کلیپ‌بورد داده نشد؛ کد را در کادر Paste کن.'); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(searchText(topic, level)); setCopied(true); }
    catch { setMsg('کپی نشد؛ متن را دستی انتخاب و کپی کن.'); }
  };
  const remove = (key: string, src: string) => {
    if (confirm('این تمرین برای همهٔ کاربران حذف شود؟')) { setPicked([]); void wwRemove(key, src).catch(() => setMsg('حذف نشد؛ دوباره امتحان کن.')); }
  };

  const groups = Object.keys(data || {})
    .map(key => { const [lvl, name] = key.split('|'); return { key, lvl, name, items: (data || {})[key] || [] }; })
    .filter(g => g.name === topic && g.items.length && (level ? g.lvl === level : true))
    .sort((a, b) => rank(a.lvl) - rank(b.lvl));

  const wrap = (kids: React.ReactNode) => inline
    ? <div dir="rtl" className="text-right">{kids}</div>
    : createPortal(<div dir="rtl" className={`${shell} z-[9998]`} style={safe}>{kids}</div>, document.body);

  return wrap(
    <>
      <div className={inline ? 'space-y-3' : 'max-w-2xl mx-auto p-3 space-y-3'}>
        {!inline && <Header icon="🎮" title={`بازی و گرامر — ${leafTitle(leaf)}`} onClose={onClose} />}

        <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="سطح">
          <button role="tab" aria-selected={!level} className={chip(!level)} onClick={() => { setLevel(''); setPicked([]); setMsg(''); }}>کلیهٔ سطوح</button>
          {WW_LEVELS.map(l => <button key={l} role="tab" aria-selected={level === l} className={chip(level === l)} onClick={() => { setLevel(l); setPicked([]); setMsg(''); }}>{l}</button>)}
        </div>

        <button className="w-full h-12 rounded-xl bg-primary-solid text-white text-sm font-bold shadow-sm whitespace-nowrap overflow-hidden text-ellipsis px-3" onClick={() => { setMsg(''); setSearching(true); }}>
          🔎 جستجوی جدید
        </button>
        {msg && !searching && <p className="text-xs text-red-600">{msg}</p>}

        <b className="text-xs block">بازی‌های ذخیره‌شده <span dir="ltr">· {level || 'کلیهٔ سطوح'} · {topic}</span></b>
        {data && !groups.length && <p className="text-2xs text-muted">هنوز بازی‌ای ذخیره نشده. «جستجوی جدید» را بزن و یک بازی انتخاب کن؛ همین‌جا زیر همین تب ذخیره می‌شود.</p>}
        {groups.map(g => (
          <div key={g.key} className="space-y-1.5">
            <p className="text-2xs font-extrabold text-muted" dir="ltr">{g.lvl === WW_ALL ? 'All levels' : g.lvl}</p>
            {g.items.map(x => {
              const mine = wwIsMine(x);
              return (
                <div key={x.src} className="flex items-stretch gap-1.5">
                  {mine && (
                    <label className="shrink-0 w-11 flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
                      <input type="checkbox" className="w-5 h-5" aria-label={`انتخاب ${x.title}`} checked={isPicked(g.key, x.src)} onChange={() => toggle(g.key, x.src)} />
                    </label>
                  )}
                  <button className={`${soft} flex-1 min-w-0 min-h-[3.75rem] !py-4 !text-sm leading-6 break-words text-left`} dir="ltr" onClick={() => setPlaying(x.src)}>▶ {x.title}</button>
                  {mine && <button aria-label="حذف" className={`${soft} shrink-0 min-w-[3rem]`} onClick={() => remove(g.key, x.src)}>🗑️</button>}
                </div>
              );
            })}
          </div>
        ))}
        {picked.length > 0 && (
          <button className={`${btn} sticky bottom-3 w-full h-12 !text-sm shadow-md`} onClick={() => setMoving(true)}>✂️ انتقال {picked.length} بازی</button>
        )}
      </div>

      {moving && (
        <GrammarMovePicker count={picked.length} fromTopic={topic} onClose={() => setMoving(false)}
          onPick={t => {
            if (!confirm(`به «${t.fa}» منتقل شود؟`)) return;
            setMoving(false);
            void wwMove(picked, leafTopic(t)).then(() => setPicked([])).catch(() => setMsg('انتقال انجام نشد؛ دوباره امتحان کن.'));
          }} />
      )}

      {searching && createPortal(
        <div dir="rtl" className={`${shell} z-[9999]`} style={safe}>
          <div className="max-w-2xl mx-auto p-3 space-y-3">
            <Header icon="🔎" title="جستجوی جدید" onClose={() => setSearching(false)} />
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
                  <button className={`${btn} w-full`} disabled={busy || !data} onClick={pasteFromClipboard}>{busy ? '…' : '📋 چسباندن و اجرا'}</button>
                  <input dir="ltr" className={field} value={input} placeholder="Link / Embed" onChange={e => setInput(e.target.value)}
                    onPaste={e => { e.preventDefault(); void add(e.clipboardData.getData('text')); }}
                    onKeyDown={e => { if (e.key === 'Enter') void add(input); }} />
                </div>
              )}
            </div>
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
    </>,
  );
}
