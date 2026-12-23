import React, { useEffect, useState } from 'react';
import { getQuota } from '../utils/whisper';
import { hasOwnText, syncOwnTexts, useOwnText } from '../utils/podTx';
import { Episode, Range, Show, TextKind, doneEpisodes, allEpisodes, favShows, freshEpisodes, searchShows, textKinds, toggleFav } from '../utils/podcasts';

/** سطح‌ها تقریبی‌اند؛ وضعیت متن هر قسمت با نشان 📄 دیده می‌شود */
/** [نام در فهرست، عبارت جستجو] */
export const IDEAS: [string, [string, string][]][] = [
  ['A2', [
    ['Slow German listening experience', 'Slow German listening experience'],
    ['Coffee Break German', 'Coffee Break German'],
    ['German Stories', 'German Stories Learn German'],
    ['DW: Deutsch – warum nicht?', 'Deutsch warum nicht'],
    ['Deutsch Training Podcast', 'Deutsch Training Podcast'],
    ['Learn German by Podcast', 'Learn German by Podcast'],
    ['GermanPod101', 'GermanPod101'],
    ['Nachrichtenleicht', 'Nachrichtenleicht'],
    ['Fluent Fiction – German', 'Fluent Fiction German'],
    ['Learn German with Simple Sentences', 'Learn German with Simple Sentences'],
  ]],
  ['B1', [
    ['Slow German (Annik Rubens)', 'Slow German Annik Rubens'],
    ['Slow German Podcast (Sloeful)', 'Sloeful German'],
    ['DW Deutsch: Top-Thema', 'DW Top-Thema'],
    ['Deutsch Podcast', 'Deutsch Podcast'],
    ['Superfrauen (Goethe-Institut)', 'Superfrauen Goethe'],
    ['News in Slow German', 'News in Slow German'],
    ['Immer wieder Deutsch', 'Immer wieder Deutsch'],
    ['Uplevel Your German', 'Uplevel Your German'],
    ['Auf Deutsch, bitte!', 'Auf Deutsch bitte'],
    ['Jeden Tag Deutsch', 'Jeden Tag Deutsch'],
  ]],
  ['B2', [
    ['Easy German', 'Easy German'],
    ['Langsam gesprochene Nachrichten (DW)', 'Langsam gesprochene Nachrichten'],
    ['ExpertlyGerman', 'ExpertlyGerman'],
    ['Auf Deutsch gesagt!', 'Auf Deutsch gesagt'],
    ['Deutsches Geplapper', 'Deutsches Geplapper'],
    ['14 Minuten – Deutsch lernen', '14 Minuten Deutsch lernen'],
    ['Deutsch mit Benjamin', 'Deutsch mit Benjamin'],
    ['Alltagsdeutsch (DW)', 'DW Alltagsdeutsch'],
    ['Sprachbar (DW)', 'DW Sprachbar'],
    ['0630 – News-Podcast', '0630 News Podcast'],
  ]],
  ['C1', [
    ['SWR: Das Wissen', 'SWR Das Wissen'],
    ['Hörsaal (Deutschlandfunk Nova)', 'Hörsaal Deutschlandfunk Nova'],
    ['Was jetzt? (ZEIT)', 'Was jetzt ZEIT'],
    ['11KM (tagesschau)', '11KM tagesschau'],
    ['Lage der Nation', 'Lage der Nation'],
    ['Geschichten aus der Geschichte', 'Geschichten aus der Geschichte'],
    ['ZEIT Verbrechen', 'ZEIT Verbrechen'],
    ['Quarks Daily', 'Quarks Daily'],
    ['IQ – Wissenschaft (BR)', 'IQ Wissenschaft und Forschung'],
    ['Der Tag (Deutschlandfunk)', 'Der Tag Deutschlandfunk'],
  ]],
];
const BADGE: Record<TextKind, string> = { timed: '📄 متن زمان‌دار', text: '📄 متن دارد', none: 'بدون متن', unknown: 'وضعیت متن نامعلوم' };
const chip = 'px-2.5 py-1 rounded-full border border-line text-2xs font-bold';

export const PodcastPicker: React.FC<{ action: string; busy?: string; onPick: (e: Episode, r: Range) => void; onCancel: () => void }> = ({ action, busy, onPick, onCancel }) => {
  useOwnText();
  useEffect(() => { syncOwnTexts(); }, []);
  const [shown, setShown] = useState(30);
  const [asking, setAsking] = useState<number | null>(null);
  const [quota, setQuota] = useState<{ left: number; max: number } | null>(null);
  useEffect(() => { let on = true; if (!busy) getQuota().then(x => on && setQuota(x)); return () => { on = false; }; }, [busy]);
  const [q, setQ] = useState('');
  const [shows, setShows] = useState<Show[]>([]);
  const [favs, setFavs] = useState(favShows);
  const [open, setOpen] = useState<Show | null>(null);
  const [eps, setEps] = useState<Episode[]>([]);
  const [msg, setMsg] = useState('');
  const [kinds, setKinds] = useState<Record<number, TextKind>>({});
  const [onlyText, setOnlyText] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [history, setHistory] = useState(doneEpisodes);
  const [fresh, setFresh] = useState<Episode[]>([]);
  useEffect(() => { let on = true; freshEpisodes(favShows()).then(l => on && setFresh(l)); return () => { on = false; }; }, []);
  useEffect(() => { if (!busy) setHistory(doneEpisodes()); }, [busy]);
  useEffect(() => {
    let on = true;
    setKinds({});
    if (eps.length) textKinds(eps).then(k => on && setKinds(k));
    return () => { on = false; };
  }, [eps]);

  const pick = (e: Episode) => {
    const f = Math.max(0, Number(from) || 0), t = Number(to) || 0;
    onPick(e, { from: f, to: t > f ? t : 0 });
  };
  const checking = !!eps.length && !Object.keys(kinds).length;
  const done = new Set(history.map(h => h.id));

  const rangeInputs = (
    <div className="flex items-center gap-1.5 text-2xs">
    <span className="font-bold">بازهٔ تمرین، از دقیقه</span>
    <input inputMode="numeric" value={from} onChange={e => setFrom(e.target.value.replace(/\D/g, ''))} placeholder="0" className="w-12 bg-card border border-line rounded-lg px-2 py-1 text-center" />
    <span>تا</span>
    <input inputMode="numeric" value={to} onChange={e => setTo(e.target.value.replace(/\D/g, ''))} placeholder="آخر" className="w-12 bg-card border border-line rounded-lg px-2 py-1 text-center" />
  </div>
  );

  const card = (e: Episode) => (
    <div key={e.id} className="p-2 rounded-xl border border-line bg-card space-y-1.5">
      <div dir="ltr" className="text-xs font-bold text-left">{e.title}</div>
      <div className="text-2xs text-muted">{done.has(e.id) && '✓ تمرین شده · '}{e.date}{e.mins ? ` · ${e.mins} دقیقه` : ''}{hasOwnText(e) ? ' · 📄 متن دارد (ساختهٔ خودت)' : kinds[e.id] ? ` · ${BADGE[kinds[e.id]]}` : ''}</div>
      <audio controls preload="none" src={e.url} className="w-full h-8" />
      {asking !== e.id ? (
        <button type="button" disabled={!!busy} onClick={() => setAsking(e.id)} className={`${chip} text-primary disabled:opacity-40`}>{action}</button>
      ) : busy ? (
        <div className="flex items-center gap-2 text-2xs font-bold text-primary"><span className="flex-1">{busy}</span><button type="button" onClick={onCancel} className={chip}>✕ لغو</button></div>
      ) : (
        <div className="space-y-1.5 text-2xs">
          {rangeInputs}
          <div className="text-muted">{kinds[e.id] === 'none' && !hasOwnText(e) ? 'بدون متن: خالی = ۵ دقیقهٔ اول، حداکثر ۱۰ دقیقه؛ از سهمیه کم می‌شود.' : 'خالی = کل قسمت. اگر ناشر متن نداشته باشد: ۵ دقیقهٔ اول، حداکثر ۱۰.'}</div>
          <div className="flex gap-2">
            <button type="button" onClick={() => pick(e)} className={`${chip} text-primary`}>▶ شروع ساخت</button>
            <button type="button" onClick={() => setAsking(null)} className={chip}>انصراف</button>
          </div>
        </div>
      )}
    </div>
  );
  const section = (title: string, list: Episode[]) => !!list.length && (
    <details className="rounded-xl border border-line p-2">
      <summary className="text-xs font-bold cursor-pointer">{title}</summary>
      <div className="max-h-96 overflow-y-auto space-y-2 mt-2">{list.map(card)}</div>
    </details>
  );

  const run = async (f: () => Promise<number>) => {
    setMsg('در حال جستجو…');
    try { setMsg((await f()) ? '' : 'چیزی پیدا نشد'); } catch (e: any) { setMsg(e?.message || 'خطا'); }
  };
  const search = (term: string) => { if (!term.trim()) return; setQ(term); setOpen(null); run(async () => { const l = await searchShows(term); setShows(l); return l.length; }); };
  const openShow = (s: Show) => { setOpen(s); setEps([]); setShown(30); run(async () => { const { list } = await allEpisodes(s, setEps); setEps(list); return list.length; }); };

  return (
    <div className="space-y-2" dir="rtl">
      <div className="flex gap-2">
        <input dir="auto" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && search(q)} placeholder="جستجوی پادکست آلمانی…" className="flex-1 min-w-0 bg-card border border-line rounded-xl px-3 py-2 text-sm outline-none" />
        <button type="button" onClick={() => search(q)} className={chip}>🔎</button>
      </div>
      {IDEAS.map(([lvl, list]) => (
        <label key={lvl} className="flex items-center gap-2" dir="ltr">
          <span className="text-2xs font-bold text-muted w-6">{lvl}</span>
          {/* مقدار همیشه خالی می‌ماند تا انتخاب دوبارهٔ همان پادکست هم جستجو کند */}
          <select value="" onChange={e => search(e.target.value)} className="flex-1 min-w-0 bg-card border border-line rounded-xl px-3 py-2 text-xs font-bold outline-none">
            <option value="" disabled>پادکست‌های پیشنهادی {lvl}</option>
            {list.map(([name, term]) => <option key={term} value={term}>{name}</option>)}
          </select>
        </label>
      ))}
      {rangeInputs}
      <div className="text-2xs text-muted">بازه روی «متن زمان‌دار» و متن‌سازی Whisper (قسمت بی‌متن: خالی = ۵ دقیقهٔ اول، حداکثر ۱۰) اثر دارد.</div>
      {quota && (
        <div className="text-2xs font-bold text-muted">⏳ سهمیهٔ متن‌سازی امروز: حدود {quota.left.toLocaleString('fa')} دقیقه از {quota.max.toLocaleString('fa')} باقی مانده (≈ {Math.round(quota.left * 46.63).toLocaleString('fa')} neuron)</div>
      )}
      {busy && <button type="button" onClick={onCancel} className={chip}>✕ لغو ساخت</button>}
      {(busy || msg) && <div className="text-xs text-primary font-bold">{busy || msg}</div>}
      {!open && section('🆕 قسمت‌های تازه از ستاره‌دارها', fresh)}
      {!open && section('🕘 تمرین‌شده‌ها', history)}
      {open ? (
        <>
          <button type="button" onClick={() => setOpen(null)} className={chip}>→ {open.title}</button>
          <label className="flex items-center gap-1.5 text-2xs font-bold">
            <input type="checkbox" checked={onlyText} onChange={e => setOnlyText(e.target.checked)} />
            فقط قسمت‌های متن‌دار{checking ? ' (در حال بررسی…)' : ''}
          </label>
          <div className="max-h-96 overflow-y-auto space-y-2">
            {eps.filter(e => !onlyText || hasOwnText(e) || (kinds[e.id] && kinds[e.id] !== 'none')).slice(0, shown).map(card)}
            {eps.filter(e => !onlyText || hasOwnText(e) || (kinds[e.id] && kinds[e.id] !== 'none')).length > shown && <button type="button" onClick={() => setShown(n => n + 30)} className={`${chip} w-full`}>قسمت‌های بیشتر</button>}
            {onlyText && !checking && !eps.some(hasOwnText) && eps.every(e => kinds[e.id] === 'none') && <div className="text-xs text-muted">هیچ قسمت متن‌داری پیدا نشد.</div>}
          </div>
        </>
      ) : (
        <div className="max-h-96 overflow-y-auto space-y-1.5">
          {[...favs, ...shows.filter(s => !favs.some(f => f.id === s.id))].map(s => (
            <div key={s.id} className="flex items-center gap-2 p-2 rounded-xl border border-line bg-card">
              <button type="button" onClick={() => openShow(s)} className="flex-1 min-w-0 flex items-center gap-2 text-left" dir="ltr">
                {s.art && <img src={s.art} alt="" className="w-10 h-10 rounded-lg" />}
                <span className="min-w-0"><span className="block text-xs font-bold truncate">{s.title}</span><span className="block text-2xs text-muted truncate">{s.by}</span></span>
              </button>
              <button type="button" aria-label="ذخیره" onClick={() => setFavs(toggleFav(s))}>{favs.some(f => f.id === s.id) ? '⭐' : '☆'}</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
