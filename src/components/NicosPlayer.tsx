/** پخش عبارت فقط از فیلم‌های Nicos Weg (A1/A2/B1) با جستجو در زیرنویس آلمانی آن‌ها */
import React, { useEffect, useState } from 'react';
import { SimpleVideo } from './SimpleVideo';
import { card, chip, inp, btnPrimary } from './ui';
import { fetchSubs, getSubKey, setSubKey } from '../utils/shadowFetchSubs';
import { parseTranscript, type Seg } from '../utils/shadowSubtitles';

const FILMS = [['A1', '4-eDoThe6qo'], ['A2', 'Lg5P2w_Ro1c'], ['B1', 'LkufozluseI']];
type Hit = Seg & { lvl: string; id: string };
const words = (s: string) => s.toLowerCase().match(/[a-zäöüß]+/g) || [];

/** اول عین عبارت؛ اگر نبود، جمله‌هایی که بیشتر کلمه‌هایش را دارند */
function find(all: Hit[], q: string): { hits: Hit[]; exact: boolean } {
  const w = words(q), phrase = ` ${w.join(' ')} `;
  const join = (i: number) => ` ${words(`${all[i].de} ${all[i + 1]?.id === all[i].id ? all[i + 1].de : ''}`).join(' ')} `;
  const exact = all.filter((h, i) => ` ${words(h.de).join(' ')} `.includes(phrase)
    || (join(i).includes(phrase) && !(i + 1 < all.length && ` ${words(all[i + 1].de).join(' ')} `.includes(phrase))));
  if (exact.length || w.length < 3) return { hits: exact, exact: true };
  const min = Math.ceil(w.length * 0.75);
  return { hits: all.filter(h => { const have = new Set(words(h.de)); return w.filter(x => have.has(x)).length >= min; }), exact: false };
}

export const NicosPlayer: React.FC<{ query: string }> = ({ query }) => {
  const [all, setAll] = useState<Hit[] | null>(null);
  const [err, setErr] = useState('');
  const [key, setKey] = useState(getSubKey);
  const [retry, setRetry] = useState(0);
  const [n, setN] = useState(0);
  const [rep, setRep] = useState(0);

  useEffect(() => {
    let dead = false;
    setAll(null); setErr('');
    Promise.allSettled(FILMS.map(async ([lvl, id]) => {
      const p = parseTranscript((await fetchSubs(id)).srt);
      return p.kind === 'timed' ? p.segs.map(s => ({ ...s, lvl, id })) : [];
    })).then(r => {
      if (dead) return;
      const bad = r.find(x => x.status === 'rejected') as PromiseRejectedResult | undefined;
      if (bad) setErr(bad.reason?.message || 'زیرنویس دریافت نشد.');
      setAll(r.flatMap(x => (x.status === 'fulfilled' ? x.value : [])));
    });
    return () => { dead = true; };
  }, [retry]);

  if (!all) return <p className={`${card} text-sm text-muted`}>در حال گرفتن زیرنویس‌های Nicos Weg…</p>;
  const { hits, exact } = find(all, query);
  const h = hits[Math.min(n, hits.length - 1)];
  return (
    <div className="space-y-3">
      <p dir="ltr" className="text-left font-bold">{query}</p>
      {err && (
        <div className={`${card} space-y-2 text-sm`}>
          <p>{err} برای جستجو در فیلم‌ها کلید رایگان Supadata لازم است (فقط بار اول).</p>
          <input dir="ltr" value={key} onChange={e => setKey(e.target.value)} placeholder="Supadata API key" className={`${inp} w-full`} />
          <button type="button" className={btnPrimary} onClick={() => { setSubKey(key); setRetry(x => x + 1); }}>ذخیره و تلاش دوباره</button>
        </div>
      )}
      {h ? (<>
        {!exact && <p className="text-xs text-muted">عین عبارت در فیلم‌ها نبود؛ نزدیک‌ترین جمله‌ها:</p>}
        <SimpleVideo source={{ url: `https://youtu.be/${h.id}?t=${Math.floor(h.start)}` }}>
          <iframe key={`${h.id}-${h.start}-${rep}`} className="w-full h-full" allow="autoplay; encrypted-media; fullscreen 'none'" title="Nicos Weg"
            src={`https://www.youtube.com/embed/${h.id}?start=${Math.max(0, Math.floor(h.start) - 1)}&end=${Math.ceil(h.end) + 1}&autoplay=1&rel=0&playsinline=1&cc_load_policy=1&cc_lang_pref=de&fs=0`} />
        </SimpleVideo>
        <p dir="ltr" className={`${card} text-left text-sm font-bold`}>{h.de}</p>
        <div className="flex items-center justify-center gap-2">
          <button type="button" className={chip(false)} onClick={() => setN((Math.min(n, hits.length - 1) - 1 + hits.length) % hits.length)}>قبلی</button>
          <button type="button" className={chip(true)} onClick={() => setRep(x => x + 1)}>🔁 تکرار</button>
          <button type="button" className={chip(false)} onClick={() => setN((n + 1) % hits.length)}>بعدی</button>
          <span className="text-xs text-muted">{Math.min(n + 1, hits.length).toLocaleString('fa')} از {hits.length.toLocaleString('fa')} · سطح {h.lvl}</span>
        </div>
      </>) : !err && <p className={`${card} text-sm`}>این عبارت در فیلم‌های Nicos Weg پیدا نشد.</p>}
    </div>
  );
};
