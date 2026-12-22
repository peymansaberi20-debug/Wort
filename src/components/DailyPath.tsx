/** مسیر روزانه: عبارت‌های آماده بر اساس سطح و دسته؛ با YouGlish و بدون هیچ کلیدی */
import React, { useState } from 'react';
import { ExerciseHeader } from './ExerciseHeader';
import { LevelChips } from './LevelChips';
import { YouGlishPlayer } from './YouGlishPlayer';
import { card, chip, inp, btnPrimary } from './ui';
import { FullScreen } from './FullScreen';
import { NicosPlayer } from './NicosPlayer';
import { generateText, describeAiError } from '../utils/aiProvider';

const CATS = ['روزمره', 'کار', 'گفتگو و آزمون'];
const DATA: Record<string, string[]> = {
  A1: ['Guten Morgen, wie geht es dir?|Ich hätte gern einen Kaffee.|Wie viel kostet das?|Ich verstehe das nicht.|Bis morgen, mach es gut!', 'Ich arbeite als Verkäufer.|Wann beginnt die Arbeit?|Ich habe heute frei.|Können Sie mir helfen?|Ich komme gleich.', 'Ich heiße Sara.|Ich komme aus dem Iran.|Ich wohne in Berlin.|Können Sie das wiederholen?|Ich spreche ein bisschen Deutsch.'],
  A2: ['Hast du heute Zeit?|Das hört sich gut an.|Ich habe den Bus verpasst.|Es tut mir leid.|Ich freue mich darauf.', 'Ich habe einen Termin.|Kann ich morgen Urlaub nehmen?|Ich rufe später zurück.|Ich bin leider krank.|Das mache ich sofort.', 'Am Wochenende gehe ich spazieren.|Ich interessiere mich für Musik.|Könnten wir einen Termin vereinbaren?|Was schlägst du vor?|Ich bin damit einverstanden.'],
  B1: ['Das kommt darauf an.|Ich bin mir nicht sicher.|Mach dir keine Sorgen.|Ich habe es mir überlegt.|Das lohnt sich auf jeden Fall.', 'Ich kümmere mich darum.|Könnten Sie mir Bescheid geben?|Ich bin dafür zuständig.|Wir müssen den Termin verschieben.|Ich melde mich bei Ihnen.', 'Meiner Meinung nach ist das richtig.|Ich sehe das etwas anders.|Einerseits ja, andererseits nein.|Das hat Vor- und Nachteile.|Lass mich kurz nachdenken.'],
  B2: ['Davon kann keine Rede sein.|Das liegt mir am Herzen.|Ich komme einfach nicht dazu.|Im Großen und Ganzen schon.|Das hätte ich nicht erwartet.', 'Ich würde gern darauf zurückkommen.|Wir sollten das in Betracht ziehen.|Das sprengt den Rahmen.|Ich bin auf dem neuesten Stand.|Wie bereits erwähnt.', 'Da muss ich Ihnen widersprechen.|Es lässt sich nicht leugnen.|Im Gegensatz dazu steht Folgendes.|Ein weiterer Aspekt ist die Umwelt.|Zusammenfassend kann man sagen.'],
  C1: ['Das versteht sich von selbst.|Ich will nicht um den heißen Brei reden.|Da bin ich überfragt.|Das steht auf einem anderen Blatt.|Im Nachhinein ist man klüger.', 'Wir müssen Prioritäten setzen.|Das fällt nicht ins Gewicht.|Ich gebe zu bedenken.|Wir sind auf einem guten Weg.|Das bedarf einer Klärung.', 'Unter diesem Gesichtspunkt betrachtet.|Es sei dahingestellt, ob das stimmt.|Dem ist entgegenzuhalten.|Vor diesem Hintergrund.|Abschließend lässt sich festhalten.']
};
const KEY = 'wb_shadow_daily_v1';
interface Item { p: string; l: string; c: number }
interface State { lvl: string; done: string[]; days: string[]; custom: Item[] }
const EMPTY: State = { lvl: 'A1', done: [], days: [], custom: [] };
const load = (): State => { try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return EMPTY; } };
const day = (back = 0) => { const d = new Date(); d.setDate(d.getDate() - back); return d.toLocaleDateString('en-CA'); };
const norm = (p: string) => p.toLowerCase().replace(/[^a-zäöüß0-9]+/g, ' ').trim();
const LEVELS = Object.keys(DATA);
const BASE: Item[] = LEVELS.flatMap(l => DATA[l].flatMap((x, c) => x.split('|').map(p => ({ p, l, c }))));
const ALL = -2, TODAY = -1, NICO = CATS.length;

export const DailyPath: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [s, setS] = useState(load);
  const [cat, setCat] = useState(TODAY);
  const [query, setQuery] = useState('');
  const [find, setFind] = useState('');
  const [newL, setNewL] = useState('B1');
  const [newC, setNewC] = useState(0);
  const [ai, setAi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const save = (f: (o: State) => State) => setS(o => { const n = f(o); try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* ignore */ } return n; });
  const items = [...BASE, ...s.custom];
  const inLvl = items.filter(x => !s.lvl || x.l === s.lvl);
  // برنامهٔ امروز: اولین گروه ۵تایی که پیش از امروز کامل نشده
  const [today] = useState(() => new Map<string, string[]>());
  if (!today.has(s.lvl)) {
    const groups: string[][] = [];
    for (let i = 0; i < inLvl.length; i += 5) groups.push(inLvl.slice(i, i + 5).map(x => x.p));
    today.set(s.lvl, groups.find(g => !g.every(p => s.done.includes(p))) || groups[0] || []);
  }
  const q = norm(find);
  const list = cat === TODAY ? inLvl.filter(x => today.get(s.lvl)!.includes(x.p))
    : cat === NICO ? inLvl.filter(x => !q || norm(x.p).includes(q))
    : inLvl.filter(x => cat === ALL || x.c === cat);
  let streak = 0; for (let i = s.days.includes(day()) ? 0 : 1; s.days.includes(day(i)); i++) streak++;
  const toggle = (p: string) => save(o => {
    const done = o.done.includes(p) ? o.done.filter(x => x !== p) : [...o.done, p];
    const full = cat === TODAY && list.every(x => done.includes(x.p));
    return { ...o, done, days: full && !o.days.includes(day()) ? [...o.days, day()] : o.days };
  });
  const add = (rows: Item[]) => {
    const seen = new Set(items.map(x => norm(x.p)));
    const fresh = rows.filter(r => { const k = norm(r.p); if (!k || seen.has(k)) return false; seen.add(k); return true; });
    save(o => ({ ...o, custom: [...o.custom, ...fresh] }));
    return fresh.length;
  };
  const generate = async () => {
    setBusy(true); setMsg('');
    try {
      const raw = await generateText(`Create 10 new, natural, everyday German phrases for shadowing practice. CEFR level: ${newL}. Topic: ${['daily life', 'work', 'conversation and language exam'][newC]}. Do NOT repeat or merely rephrase any of these: ${items.filter(x => x.l === newL).map(x => x.p).join(' | ')}. Return only JSON: {"phrases":["..."]}`, { json: true, retries: 1, timeoutMs: 45000 });
      const arr = JSON.parse(raw.replace(/```json|```/g, '').trim()).phrases as string[];
      const count = add(arr.filter(p => typeof p === 'string').map(p => ({ p: p.trim(), l: newL, c: newC })));
      setMsg(`${count.toLocaleString('fa')} عبارت جدید به ته لیست اضافه شد.`);
      setCat(newC); save(o => ({ ...o, lvl: newL }));
    } catch (e) { setMsg(describeAiError(e)); }
    finally { setBusy(false); }
  };
  const pickers = (<>
    <LevelChips value={newL} onChange={setNewL} levels={LEVELS} all={false} label={false} />
    <div className="flex gap-1.5 flex-wrap">{CATS.map((c, i) => <button key={c} type="button" onClick={() => setNewC(i)} className={chip(newC === i)}>{c}</button>)}</div>
  </>);
  const back = query ? () => setQuery('') : onBack;
  return (
    <FullScreen on onClose={back}>
    <div className="text-right pb-6" dir="rtl">
      {query ? (<>
        <ExerciseHeader title={cat === NICO ? 'Nicos Weg' : 'مسیر روزانه'} onBack={back} />
        {cat === NICO ? <NicosPlayer query={query} /> : <YouGlishPlayer query={query} shadow />}
      </>) : (<>
        <div className="sticky top-0 z-20 bg-page space-y-2 pb-2">
          <ExerciseHeader title="مسیر روزانه" onBack={back} />
          <LevelChips value={s.lvl} onChange={lvl => save(o => ({ ...o, lvl }))} levels={LEVELS} label={false} />
          <div className="flex gap-1.5 flex-wrap">
            {([['همه', ALL], ['برنامهٔ امروز', TODAY], ...CATS.map((c, i) => [c, i]), ['Nicos Weg', NICO]] as [string, number][]).map(([c, i]) => (
              <button key={c} type="button" aria-pressed={cat === i} className={chip(cat === i)}
                onClick={() => { setCat(i); setFind(''); if (i === NICO) save(o => ({ ...o, lvl: '' })); }}>{c}</button>
            ))}
          </div>
          <button type="button" className={chip(ai)} onClick={() => { setAi(!ai); setMsg(''); if (s.lvl) setNewL(s.lvl); if (cat >= 0 && cat < NICO) setNewC(cat); }}>✨ ساخت عبارات بیشتر با هوش مصنوعی</button>
          {ai && (
            <div className={`${card} space-y-2`}>
              {pickers}
              <button type="button" className={btnPrimary} disabled={busy} onClick={generate}>{busy ? 'در حال ساخت…' : 'بساز'}</button>
              {msg && <p className="text-xs">{msg}</p>}
            </div>
          )}
          {cat === NICO && <input dir="ltr" value={find} onChange={e => setFind(e.target.value)} placeholder="Ausdruck suchen…" className={`${inp} w-full text-left`} />}
          <div className="text-xs text-muted">🔥 {streak.toLocaleString('fa')} روز پشت سر هم · {inLvl.filter(x => s.done.includes(x.p)).length.toLocaleString('fa')} از {inLvl.length.toLocaleString('fa')} عبارت {s.lvl ? 'این سطح' : 'همهٔ سطوح'}</div>
        </div>
        <div className="space-y-2">
          {cat === NICO && q && !items.some(x => norm(x.p) === q) && (
            <div className={`${card} space-y-2`}>
              <p className="text-sm">{items.some(x => norm(x.p).includes(q)) ? 'عین این عبارت در لیست نیست.' : 'این عبارت در لیست نیست.'}</p>
              {pickers}
              <button type="button" className={btnPrimary} onClick={() => { add([{ p: find.trim(), l: newL, c: newC }]); save(o => ({ ...o, lvl: '' })); }}>➕ افزودن عبارت</button>
            </div>
          )}
          {list.map(x => (
            <div key={x.l + x.p} className={`${card} flex items-center gap-2`}>
              <input type="checkbox" checked={s.done.includes(x.p)} onChange={() => toggle(x.p)} aria-label="تمرین شد" />
              <button type="button" dir="ltr" onClick={() => setQuery(x.p.replace(/[.?!,]/g, ''))} className="flex-1 min-w-0 text-left text-sm font-bold">{x.p} ▶</button>
              <span className="text-2xs font-bold text-muted flex-shrink-0">{x.l}</span>
            </div>
          ))}
        </div>
      </>)}
    </div>
    </FullScreen>
  );
};
