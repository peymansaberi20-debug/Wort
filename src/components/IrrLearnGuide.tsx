/** آموزش تشخیص فعل‌های بی‌قاعده (Präteritum و Perfekt) */
import { LessonPrint } from './LessonPrint';
import React from 'react';

type G = { t: string; tip: string; ex: string[] };

const GROUPS: G[] = [
  { t: 'ei → ie → ie', tip: 'رایج‌ترین حالت برای ei.', ex: ['bleiben – blieb – geblieben', 'schreiben – schrieb – geschrieben', 'steigen – stieg – gestiegen'] },
  { t: 'ei → i → i', tip: 'معمولاً وقتی بعد از ei حرف f, t, ß, ch یا d در leiden / schneiden بیاید؛ حرف بعدش اغلب دوتا می‌شود. (استثنا: heißen – hieß – geheißen)', ex: ['greifen – griff – gegriffen', 'reiten – ritt – geritten', 'schneiden – schnitt – geschnitten'] },
  { t: 'ie → o → o', tip: 'فعل‌های دارای ie (استثنا: liegen – lag – gelegen).', ex: ['fliegen – flog – geflogen', 'verlieren – verlor – verloren', 'ziehen – zog – gezogen'] },
  { t: 'i + nd / ng / nk → a → u', tip: 'آهنگ معروف i–a–u.', ex: ['finden – fand – gefunden', 'singen – sang – gesungen', 'trinken – trank – getrunken'] },
  { t: 'i + nn / mm → a → o', tip: 'با nn یا mm، آخرش o می‌شود.', ex: ['beginnen – begann – begonnen', 'gewinnen – gewann – gewonnen', 'schwimmen – schwamm – geschwommen'] },
  { t: 'e → a → o', tip: 'اغلب e کنار r, l, ch, m.', ex: ['helfen – half – geholfen', 'sprechen – sprach – gesprochen', 'nehmen – nahm – genommen'] },
  { t: 'e → a → e', tip: 'در Perfekt همان e مصدر برمی‌گردد.', ex: ['geben – gab – gegeben', 'lesen – las – gelesen', 'essen – aß – gegessen'] },
  { t: 'a → u → a', tip: 'در Perfekt همان a برمی‌گردد.', ex: ['fahren – fuhr – gefahren', 'tragen – trug – getragen', 'waschen – wusch – gewaschen'] },
  { t: 'a / au / u / o → ie → مثل مصدر', tip: 'Präteritum می‌شود ie؛ Perfekt مصوت مصدر را دارد. (fangen – fing)', ex: ['schlafen – schlief – geschlafen', 'laufen – lief – gelaufen', 'rufen – rief – gerufen'] },
  { t: 'ترکیبی: تغییر ریشه + پایان te / t', tip: 'ریشه عوض می‌شود ولی پایان‌ها مثل باقاعده است.', ex: ['bringen – brachte – gebracht', 'denken – dachte – gedacht', 'kennen – kannte – gekannt', 'wissen – wusste – gewusst'] },
];

const HEART = [
  'sein – war – gewesen', 'haben – hatte – gehabt', 'werden – wurde – geworden', 'gehen – ging – gegangen',
  'stehen – stand – gestanden', 'kommen – kam – gekommen', 'tun – tat – getan', 'sitzen – saß – gesessen',
  'bitten – bat – gebeten', 'liegen – lag – gelegen',
];

const TIPS: { t: string; rows: string[] }[] = [
  { t: '🔎 اول: آیا فعل بی‌قاعده است؟', rows: [
    'اگر در حال حاضر برای du / er مصوت عوض شود (e → i/ie یا a → ä)، تقریباً همیشه فعل قوی است: er spricht، er fährt.',
    'فعل‌های -ieren همیشه باقاعده‌اند و ge نمی‌گیرند: studiert.',
    'فعل پیشونددار مثل فعل اصلی صرف می‌شود: kommen → bekommen، ankommen.',
  ] },
  { t: '🧩 شکل Perfekt', rows: [
    'قوی: ge + ریشه + en (gefunden). ترکیبی: ge + ریشه + t (gebracht).',
    'جداشدنی: ge وسط می‌آید: angekommen.',
    'پیشوند be, ge, er, ver, zer, ent, emp, miss: بدون ge (verstanden).',
    'sein: حرکت از جایی به جایی یا تغییر حالت، به‌علاوهٔ sein, bleiben, passieren. اگر مفعول Akkusativ دارد معمولاً haben.',
  ] },
  { t: '✏️ پایان‌های Präteritum', rows: [
    'قوی: ich/er بدون پایان (ich fand)، du -st، wir/sie -en، ihr -t.',
    'ترکیبی: پایان te دارد (ich dachte).',
  ] },
  { t: '🎯 وقتی مطمئن نیستی', rows: [
    '۱) پیشوند را کنار بگذار و فعل اصلی را پیدا کن.',
    '۲) مصوت ریشه و حروف بعدش را نگاه کن و گروه بالا را انتخاب کن.',
    '۳) یک فعل آشنا از همان گروه را زمزمه کن و با همان آهنگ بساز: trinken مثل singen.',
    'این‌ها الگوی غالب‌اند، نه قانون قطعی؛ حدس را بعداً در جدول چک کن.',
  ] },
];

const Ex: React.FC<{ list: string[] }> = ({ list }) => (
  <ul dir="ltr" className="text-left font-sans font-bold text-sm space-y-0.5 text-ink">
    {list.map(e => <li key={e}>{e}</li>)}
  </ul>
);

const box = 'bg-card border border-line rounded-2xl p-3 space-y-1.5';

export const IrrLearnGuide: React.FC<{ onBack?: () => void }> = ({ onBack }) => (
  <div className="space-y-3" dir="rtl" data-lessons="">
    <LessonPrint title="Unregelmäßige Verben — فعل‌های بی‌قاعده" />
    {onBack && (
      <div className="flex items-center justify-end gap-2">
        <button data-back onClick={onBack} className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-bold">→ برگشت</button>
      </div>
    )}
    {TIPS.slice(0, 1).map(s => <Tip key={s.t} {...s} />)}
    <p className="text-xs text-muted">ترتیب هر الگو: مصدر → Präteritum → Perfekt. روی هر گروه بزن تا باز شود.</p>
    {GROUPS.map(g => (
      <details key={g.t} className={box}>
        <summary className="cursor-pointer text-sm font-extrabold"><bdi>{g.t}</bdi></summary>
        <p className="text-xs text-muted leading-6 pt-2">{g.tip}</p>
        <Ex list={g.ex} />
      </details>
    ))}
    <details className={box}>
      <summary className="cursor-pointer text-sm font-extrabold">❤️ این‌ها را حفظ کن (خارج از الگو یا پرکاربرد)</summary>
      <div className="pt-2"><Ex list={HEART} /></div>
    </details>
    {TIPS.slice(1).map(s => <Tip key={s.t} {...s} />)}
  </div>
);

function Tip({ t, rows }: { t: string; rows: string[] }) {
  return (
    <details className={box}>
      <summary className="cursor-pointer text-sm font-extrabold">{t}</summary>
      {rows.map(r => <p key={r} dir="rtl" className="text-xs leading-6 text-ink pt-1">{r}</p>)}
    </details>
  );
}
