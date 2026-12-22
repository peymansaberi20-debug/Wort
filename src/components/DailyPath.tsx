/** مسیر روزانه: عبارت‌های آماده بر اساس سطح و دسته؛ با YouGlish و بدون هیچ کلیدی */
import React, { useState } from 'react';
import { ExerciseHeader } from './ExerciseHeader';
import { LevelChips } from './LevelChips';
import { YouGlishPlayer } from './YouGlishPlayer';
import { card, chip } from './ui';

const CATS = ['روزمره', 'کار', 'گفتگو و آزمون'];
const DATA: Record<string, string[]> = {
  A1: ['Guten Morgen, wie geht es dir?|Ich hätte gern einen Kaffee.|Wie viel kostet das?|Ich verstehe das nicht.|Bis morgen, mach es gut!', 'Ich arbeite als Verkäufer.|Wann beginnt die Arbeit?|Ich habe heute frei.|Können Sie mir helfen?|Ich komme gleich.', 'Ich heiße Sara.|Ich komme aus dem Iran.|Ich wohne in Berlin.|Können Sie das wiederholen?|Ich spreche ein bisschen Deutsch.'],
  A2: ['Hast du heute Zeit?|Das hört sich gut an.|Ich habe den Bus verpasst.|Es tut mir leid.|Ich freue mich darauf.', 'Ich habe einen Termin.|Kann ich morgen Urlaub nehmen?|Ich rufe später zurück.|Ich bin leider krank.|Das mache ich sofort.', 'Am Wochenende gehe ich spazieren.|Ich interessiere mich für Musik.|Könnten wir einen Termin vereinbaren?|Was schlägst du vor?|Ich bin damit einverstanden.'],
  B1: ['Das kommt darauf an.|Ich bin mir nicht sicher.|Mach dir keine Sorgen.|Ich habe es mir überlegt.|Das lohnt sich auf jeden Fall.', 'Ich kümmere mich darum.|Könnten Sie mir Bescheid geben?|Ich bin dafür zuständig.|Wir müssen den Termin verschieben.|Ich melde mich bei Ihnen.', 'Meiner Meinung nach ist das richtig.|Ich sehe das etwas anders.|Einerseits ja, andererseits nein.|Das hat Vor- und Nachteile.|Lass mich kurz nachdenken.'],
  B2: ['Davon kann keine Rede sein.|Das liegt mir am Herzen.|Ich komme einfach nicht dazu.|Im Großen und Ganzen schon.|Das hätte ich nicht erwartet.', 'Ich würde gern darauf zurückkommen.|Wir sollten das in Betracht ziehen.|Das sprengt den Rahmen.|Ich bin auf dem neuesten Stand.|Wie bereits erwähnt.', 'Da muss ich Ihnen widersprechen.|Es lässt sich nicht leugnen.|Im Gegensatz dazu steht Folgendes.|Ein weiterer Aspekt ist die Umwelt.|Zusammenfassend kann man sagen.'],
  C1: ['Das versteht sich von selbst.|Ich will nicht um den heißen Brei reden.|Da bin ich überfragt.|Das steht auf einem anderen Blatt.|Im Nachhinein ist man klüger.', 'Wir müssen Prioritäten setzen.|Das fällt nicht ins Gewicht.|Ich gebe zu bedenken.|Wir sind auf einem guten Weg.|Das bedarf einer Klärung.', 'Unter diesem Gesichtspunkt betrachtet.|Es sei dahingestellt, ob das stimmt.|Dem ist entgegenzuhalten.|Vor diesem Hintergrund.|Abschließend lässt sich festhalten.']
};
const KEY = 'wb_shadow_daily_v1';
interface State { lvl: string; done: string[]; days: string[] }
const load = (): State => { try { return { lvl: 'A1', done: [], days: [], ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { lvl: 'A1', done: [], days: [] }; } };
const day = (back = 0) => { const d = new Date(); d.setDate(d.getDate() - back); return d.toLocaleDateString('en-CA'); };

export const DailyPath: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [s, setS] = useState(load);
  const [cat, setCat] = useState(-1);
  const [query, setQuery] = useState('');
  const save = (n: State) => { setS(n); try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* ignore */ } };
  const sets = DATA[s.lvl].map(x => x.split('|'));
  const all = sets.flat();
  // برنامهٔ امروز: اولین دستهٔ ۵تایی که پیش از امروز کامل نشده
  const [today] = useState(() => new Map<string, number>());
  if (!today.has(s.lvl)) { const i = sets.findIndex(g => !g.every(p => s.done.includes(p))); today.set(s.lvl, i < 0 ? 0 : i); }
  const list = cat < 0 ? sets[today.get(s.lvl)!] : sets[cat];
  let streak = 0; for (let i = s.days.includes(day()) ? 0 : 1; s.days.includes(day(i)); i++) streak++;
  const toggle = (p: string) => {
    const done = s.done.includes(p) ? s.done.filter(x => x !== p) : [...s.done, p];
    const full = cat < 0 && list.every(x => done.includes(x));
    save({ ...s, done, days: full && !s.days.includes(day()) ? [...s.days, day()] : s.days });
  };
  return (
    <div className="space-y-3 text-right" dir="rtl">
      <ExerciseHeader title="مسیر روزانه" onBack={query ? () => setQuery('') : onBack} />
      {query ? <YouGlishPlayer query={query} shadow /> : (<>
        <LevelChips value={s.lvl} onChange={lvl => save({ ...s, lvl })} levels={Object.keys(DATA)} all={false} />
        <div className="flex gap-1.5 flex-wrap">
          {['برنامهٔ امروز', ...CATS].map((c, i) => <button key={c} type="button" aria-pressed={cat === i - 1} onClick={() => setCat(i - 1)} className={chip(cat === i - 1)}>{c}</button>)}
        </div>
        <div className="text-xs text-muted">🔥 {streak.toLocaleString('fa')} روز پشت سر هم · {all.filter(p => s.done.includes(p)).length.toLocaleString('fa')} از {all.length.toLocaleString('fa')} عبارت این سطح</div>
        {list.map(p => (
          <div key={p} className={`${card} flex items-center gap-2`}>
            <input type="checkbox" checked={s.done.includes(p)} onChange={() => toggle(p)} aria-label="تمرین شد" />
            <button type="button" dir="ltr" onClick={() => setQuery(p.replace(/[.?!,]/g, ''))} className="flex-1 min-w-0 text-left text-sm font-bold">{p} ▶</button>
          </div>
        ))}
      </>)}
    </div>
  );
};
