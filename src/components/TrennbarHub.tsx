/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * TrennbarHub.tsx — فعل‌های جداشدنی (Trennbare Verben): دو تب «آموزش» و «تمرین»، هم‌شکل بقیهٔ تمرین‌های گرامر
 *   📖 آموزش — پیشوندهای جداشدنی / جدانشدنی / دوحالته، جایگاه پیشوند، Partizip II، zu + Infinitiv، معنی پیشوندها
 *   ✍️ تمرین — همان تمرین قبلی (B2GrammarHub، حالت trennbar) بدون «مرور سریع قاعده» (که به آموزش رفته است)
 * در حین اجرای تمرین، سوئیچ بالا پنهان می‌شود (مثل بقیهٔ هاب‌ها) و پیشرفت با عوض‌کردن تب از بین نمی‌رود.
 */
import { GameTabButton, GameTabPanel } from './GameTab';
import { LessonPrint } from './LessonPrint';
import React, { useState } from 'react';
import { B2GrammarHub } from './B2GrammarHub';

type Row = [string, string, string?];

const box = 'bg-card border border-line rounded-2xl p-4 space-y-3';

/** [..] ← بخش مهم، پررنگ و قرمز (مثل بقیهٔ درس‌ها) */
const Hl: React.FC<{ t: string }> = ({ t }) => (
  <>{t.split(/(\[[^\]]*\])/g).map((p, i) => (p.startsWith('[') && p.endsWith(']')
    ? <b key={i} className="text-rose-600 dark:text-rose-400">{p.slice(1, -1)}</b>
    : <React.Fragment key={i}>{p}</React.Fragment>))}</>
);

/** ردیف مثال: آلمانی (چپ) + ترجمهٔ فارسی (راست) */
const Ex: React.FC<{ rows: Row[] }> = ({ rows }) => (
  <div className="space-y-1.5">
    {rows.map(([de, fa, note], i) => (
      <div key={i} className="rounded-xl bg-slate-50 dark:bg-sunken border border-line px-3 py-2">
        <div dir="ltr" className="font-sans text-sm font-semibold text-left"><Hl t={de} /></div>
        <div className="text-xs text-muted leading-6">{fa}{note ? <span className="text-amber-700 dark:text-amber-300"> — {note}</span> : null}</div>
      </div>
    ))}
  </div>
);

const Pts: React.FC<{ list: string[] }> = ({ list }) => (
  <ul className="space-y-1.5 text-sm leading-7 list-disc pr-5">{list.map((p, i) => <li key={i}>{p}</li>)}</ul>
);

const Warn: React.FC<{ t: string }> = ({ t }) => (
  <div className="text-xs leading-6 text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 rounded-xl p-2.5">⚠️ {t}</div>
);

/** جدول ساده با سرستون‌های آلمانی/فارسی (قابل اسکرول افقی) */
const Table: React.FC<{ head: string[]; rows: string[][] }> = ({ head, rows }) => (
  <div className="overflow-x-auto rounded-xl border border-line">
    <table className="w-full text-xs border-collapse">
      <thead>
        <tr className="bg-slate-100 dark:bg-slate-800">
          {head.map((h, i) => <th key={i} className="px-2.5 py-1.5 text-right font-extrabold whitespace-nowrap">{h}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className={i % 2 ? 'bg-slate-50/60 dark:bg-slate-800/30' : ''}>
            {r.map((c, j) => (
              <td key={j} dir={/[\u0600-\u06FF]/.test(c) ? 'rtl' : 'ltr'} className={`px-2.5 py-1.5 align-top ${j === 0 ? 'font-sans font-bold whitespace-nowrap' : /[\u0600-\u06FF]/.test(c) ? 'leading-6' : 'font-sans whitespace-nowrap'}`}><Hl t={c} /></td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const TrennbarLearn: React.FC = () => (
  <div className="space-y-3" data-lessons="">
    <LessonPrint title="Trennbare Verben — فعل‌های جداشدنی" />
    {/* ۱) مفهوم */}
    <details className={box}>
      <summary className="text-sm font-extrabold cursor-pointer">۱) فعل پیشوندی چیست؟</summary>
      <Pts list={[
        'فعل پیشوندی = پیشوند + فعل پایه. پیشوند معنی فعل را عوض می‌کند: kommen (آمدن) ← ankommen (رسیدن) ← bekommen (گرفتن).',
        'پیشوندها سه دسته‌اند: جداشدنی (trennbar)، جدانشدنی (untrennbar) و دوحالته (هم جداشدنی هم جدانشدنی). تشخیص دسته مهم است چون جایگاه پیشوند در جمله، شکل Partizip II و zu + Infinitiv از آن تبعیت می‌کند.',
        'راه سریع تشخیص: در فعل جداشدنی تکیهٔ کلمه روی پیشوند است (ÁN-rufen)، در فعل جدانشدنی تکیه روی ریشه است (be-SÚ-chen).',
      ]} />
      <Ex rows={[
        ['Ich [rufe] dich morgen [an].', 'فردا به تو زنگ می‌زنم.', 'جداشدنی'],
        ['Ich [besuche] dich morgen.', 'فردا به دیدنت می‌آیم.', 'جدانشدنی'],
      ]} />
    </details>

    {/* ۲) جداشدنی */}
    <details className={box}>
      <summary className="text-sm font-extrabold cursor-pointer">۲) پیشوندهای جداشدنی (trennbar)</summary>
      <p className="text-xs text-muted leading-6">در جملهٔ اصلی از فعل جدا می‌شوند و به آخر جمله می‌روند. تکیه روی پیشوند است. بیشتر آن‌ها در اصل حرف اضافه یا قید هستند.</p>
      <Table
        head={['پیشوند', 'معنی کلی', 'مثال']}
        rows={[
          ['an-', 'به سمت، شروع، روشن', 'an|rufen (زنگ زدن)، an|fangen (شروع کردن)، an|machen (روشن کردن)'],
          ['auf-', 'بالا، باز، بیدار', 'auf|stehen (بلند شدن)، auf|machen (باز کردن)، auf|räumen (مرتب کردن)'],
          ['ab-', 'دور شدن، پایین، قطع', 'ab|fahren (حرکت کردن)، ab|holen (دنبال کسی رفتن)، ab|nehmen (کم کردن)'],
          ['aus-', 'بیرون، تمام شدن، خاموش', 'aus|gehen (بیرون رفتن)، aus|steigen (پیاده شدن)، aus|machen (خاموش کردن)'],
          ['ein-', 'داخل', 'ein|kaufen (خرید کردن)، ein|steigen (سوار شدن)، ein|laden (دعوت کردن)'],
          ['mit-', 'همراه', 'mit|kommen (همراه آمدن)، mit|bringen (با خود آوردن)، mit|nehmen (با خود بردن)'],
          ['nach-', 'پس از، پی‌گیری', 'nach|denken (فکر کردن)، nach|schauen (سر زدن، نگاه کردن)'],
          ['vor-', 'جلو، قبل، پیشاپیش', 'vor|bereiten (آماده کردن)، vor|stellen (معرفی کردن)، vor|haben (قصد داشتن)'],
          ['zu-', 'بسته، به‌سمت', 'zu|machen (بستن)، zu|hören (گوش دادن)، zu|nehmen (زیاد شدن)'],
          ['zurück-', 'بازگشت', 'zurück|kommen (برگشتن)، zurück|geben (پس دادن)'],
          ['weg-', 'دور، رفتن', 'weg|gehen (رفتن)، weg|werfen (دور انداختن)'],
          ['weiter-', 'ادامه', 'weiter|machen (ادامه دادن)، weiter|gehen (به راه خود ادامه دادن)'],
          ['fest-', 'محکم، قطعی', 'fest|halten (محکم نگه داشتن)، fest|stellen (تشخیص دادن)'],
          ['her- / hin-', 'به‌سمت گوینده / دور از گوینده', 'her|kommen (اینجا آمدن)، hin|gehen (آنجا رفتن)'],
          ['zusammen-', 'با هم', 'zusammen|arbeiten (با هم کار کردن)، zusammen|passen (با هم جور بودن)'],
          ['statt- / teil- / frei- / los-', 'پیشوندهای کمتر رایج', 'statt|finden (برگزار شدن)، teil|nehmen (شرکت کردن)، los|gehen (راه افتادن)'],
        ]}
      />
    </details>

    {/* ۳) جدانشدنی */}
    <details className={box}>
      <summary className="text-sm font-extrabold cursor-pointer">۳) پیشوندهای جدانشدنی (untrennbar)</summary>
      <p className="text-xs text-muted leading-6">همیشه به فعل چسبیده می‌مانند و هیچ‌گاه به آخر جمله نمی‌روند. تکیه روی ریشه است. این پیشوندها معنی مستقلی ندارند و فقط ۸ تا هستند — حفظ‌شان آسان است:</p>
      <div dir="ltr" className="rounded-xl bg-slate-50 dark:bg-sunken border border-line px-3 py-2 font-sans text-sm font-extrabold text-center tracking-wide">be- · ge- · emp- · ent- · er- · ver- · zer- · miss-</div>
      <Table
        head={['پیشوند', 'معنی کلی', 'مثال']}
        rows={[
          ['be-', 'مفعول‌دار کردن، «روی چیزی عمل کردن»', 'besuchen (دیدن)، bekommen (گرفتن)، beantworten (پاسخ دادن)'],
          ['ge-', 'پیشوند کهن؛ معنی ثابت ندارد', 'gehören (متعلق بودن)، gefallen (خوش آمدن)، gewinnen (بردن)'],
          ['emp-', 'قبل از f', 'empfehlen (توصیه کردن)، empfangen (پذیرفتن)'],
          ['ent-', 'جدایی، آغاز، دور شدن', 'entkommen (گریختن)، entscheiden (تصمیم گرفتن)، entstehen (به وجود آمدن)'],
          ['er-', 'نتیجه، رسیدن به هدف', 'erreichen (رسیدن به)، erklären (توضیح دادن)، erfahren (باخبر شدن)'],
          ['ver-', 'تغییر، اشتباه، از بین رفتن، «تمام کردن»', 'verstehen (فهمیدن)، verkaufen (فروختن)، verlieren (باختن، گم کردن)'],
          ['zer-', 'تخریب، تکه‌تکه شدن', 'zerbrechen (شکستن)، zerstören (نابود کردن)'],
          ['miss-', 'منفی، نادرست', 'missverstehen (اشتباه فهمیدن)، missfallen (ناخوشایند بودن)'],
        ]}
      />
      <Warn t="پیشوند hinter- (hinterlassen، hinterfragen) هم معمولاً جدانشدنی است؛ ولی hinterher- جداشدنی است." />
    </details>

    {/* ۴) دوحالته */}
    <details className={box}>
      <summary className="text-sm font-extrabold cursor-pointer">۴) پیشوندهای دوحالته (هم جداشدنی هم جدانشدنی)</summary>
      <p className="text-xs text-muted leading-6">این پیشوندها بسته به معنی فعل، یا جداشدنی‌اند یا جدانشدنی: <b dir="ltr" className="font-sans">durch- · über- · um- · unter- · wider- · wieder- · voll-</b>. معمولاً وقتی معنی واقعی و فیزیکی (حرکت یا مکان) دارند جداشدنی‌اند و تکیه روی پیشوند است؛ وقتی معنی مجازی دارند جدانشدنی‌اند و تکیه روی ریشه است.</p>
      <Table
        head={['فعل', 'جداشدنی (تکیه روی پیشوند)', 'جدانشدنی (تکیه روی ریشه)']}
        rows={[
          ['über|setzen / übersetzen', 'Er [setzt] uns [über]. = او ما را با قایق آن‌طرف می‌برد.', 'Sie [übersetzt] den Text. = او متن را ترجمه می‌کند.'],
          ['um|fahren / umfahren', 'Er [fährt] das Schild [um]. = تابلو را با ماشین می‌اندازد.', 'Er [umfährt] den Stau. = او از ترافیک دور می‌زند.'],
          ['durch|schauen / durchschauen', 'Ich [schaue] durchs Fenster [durch]. = از پنجره نگاه می‌کنم.', 'Ich [durchschaue] seinen Plan. = نقشهٔ او را می‌فهمم.'],
          ['unter|stellen / unterstellen', 'Ich [stelle] das Rad [unter]. = دوچرخه را زیر سقف می‌گذارم.', 'Er [unterstellt] mir Absicht. = او به من قصد بد نسبت می‌دهد.'],
          ['wieder|holen / wiederholen', 'Ich [hole] das Buch [wieder]. = کتاب را پس می‌گیرم.', 'Ich [wiederhole] das Wort. = کلمه را تکرار می‌کنم.'],
        ]}
      />
      <Warn t="فعل‌های دوحالته را فقط با معنی حفظ کن؛ در تمرین هم همیشه به معنی جمله نگاه کن." />
    </details>

    {/* ۵) جایگاه پیشوند */}
    <details className={box}>
      <summary className="text-sm font-extrabold cursor-pointer">۵) جایگاه پیشوند جداشدنی در جمله</summary>
      <Table
        head={['موقعیت', 'قاعده', 'مثال']}
        rows={[
          ['جملهٔ اصلی (Präsens)', 'فعل صرف‌شده در جایگاه دوم؛ پیشوند آخر جمله', 'Ich [stehe] um sieben Uhr [auf].'],
          ['جملهٔ اصلی (Präteritum)', 'همان قاعده', 'Er [rief] mich gestern [an].'],
          ['جملهٔ پرسشی', 'فعل اول؛ پیشوند آخر', '[Rufst] du mich heute [an]?'],
          ['امر (Imperativ)', 'فعل اول؛ پیشوند آخر', '[Steh] bitte [auf]!'],
          ['جملهٔ پیرو', 'فعل آخر؛ پیشوند به فعل می‌چسبد', '…, weil ich um sieben Uhr [aufstehe].'],
          ['با فعل وجهی', 'فعل وجهی دوم؛ مصدر کامل آخر', 'Ich muss früh [aufstehen].'],
          ['Futur', 'werden دوم؛ مصدر کامل آخر', 'Ich werde dich morgen [anrufen].'],
        ]}
      />
      <Warn t="در جملهٔ پیرو (weil، dass، wenn، ob …) فعل جداشدنی دیگر جدا نمی‌شود: Ich weiß, dass sie heute zurückkommt." />
    </details>

    {/* ۶) Partizip II */}
    <details className={box}>
      <summary className="text-sm font-extrabold cursor-pointer">۶) Partizip II و Perfekt</summary>
      <Pts list={[
        'جداشدنی: ge- بین پیشوند و ریشه می‌آید: an|rufen ← an[ge]rufen، auf|stehen ← auf[ge]standen.',
        'جدانشدنی: ge- نمی‌گیرد: verstehen ← verstanden، besuchen ← besucht، bekommen ← bekommen.',
        'دوحالته: جداشدنی ge می‌گیرد (übergesetzt)، جدانشدنی ge نمی‌گیرد (übersetzt).',
        'فعل‌های -ieren هم ge نمی‌گیرند: studieren ← studiert.',
      ]} />
      <Table
        head={['نوع', 'مصدر', 'Partizip II', 'Perfekt']}
        rows={[
          ['جداشدنی (باقاعده)', 'ein|kaufen', 'ein[ge]kauft', 'Ich habe eingekauft.'],
          ['جداشدنی (بی‌قاعده)', 'an|rufen', 'an[ge]rufen', 'Er hat mich angerufen.'],
          ['جداشدنی با sein', 'auf|stehen', 'auf[ge]standen', 'Ich bin früh aufgestanden.'],
          ['جدانشدنی', 'ver|stehen', 'verstanden', 'Ich habe es verstanden.'],
          ['جدانشدنی', 'be|suchen', 'besucht', 'Wir haben sie besucht.'],
        ]}
      />
    </details>

    {/* ۷) zu + Infinitiv */}
    <details className={box}>
      <summary className="text-sm font-extrabold cursor-pointer">۷) zu + Infinitiv</summary>
      <Pts list={[
        'جداشدنی: zu بین پیشوند و ریشه قرار می‌گیرد و سه‌تکه‌ای نوشته می‌شود: auf|zu|stehen ← aufzustehen.',
        'جدانشدنی: zu پیش از کل فعل می‌آید: zu verstehen، zu besuchen.',
      ]} />
      <Ex rows={[
        ['Er versucht, früh [aufzustehen].', 'او سعی می‌کند زود بیدار شود.'],
        ['Ich habe vergessen, dich [anzurufen].', 'یادم رفت به تو زنگ بزنم.'],
        ['Es ist schwer, das zu [verstehen].', 'فهمیدن این سخت است.'],
      ]} />
    </details>

    {/* ۸) نکات */}
    <details className={box}>
      <summary className="text-sm font-extrabold cursor-pointer">۸) نکته‌های مهم و اشتباهات رایج</summary>
      <Pts list={[
        'ابتدا مصدر را نگاه کن: اگر با یکی از ۸ پیشوند جدانشدنی (be، ge، emp، ent، er، ver، zer، miss) شروع شد، جدا نمی‌شود.',
        'فعل‌هایی با دو پیشوند: پیشوند اول جدا می‌شود: zusammen|arbeiten ← Wir arbeiten zusammen؛ zurück|bekommen ← Ich bekomme das Geld zurück.',
        'فعل جداشدنی می‌تواند مفعول و قید هم داشته باشد؛ مفعول و قید بین فعل و پیشوند قرار می‌گیرند: Ich rufe [meine Mutter] [jeden Tag] an.',
        'اگر مطمئن نیستی فعلی جداشدنی است یا نه، در فرهنگ لغت به علامت «|» یا تکیه نگاه کن (an|rufen).',
      ]} />
      <Ex rows={[
        ['Wir [arbeiten] bei diesem Projekt [zusammen].', 'ما در این پروژه با هم کار می‌کنیم.'],
        ['Der Zug [fährt] um 8 Uhr [ab].', 'قطار ساعت ۸ حرکت می‌کند.'],
        ['Die Firma [stellt] neue Mitarbeiter [ein].', 'شرکت کارمند جدید استخدام می‌کند.'],
      ]} />
    </details>
  </div>
);

export const TrennbarHub: React.FC<{ onShowToast: (m: string, e?: boolean) => void }> = ({ onShowToast }) => {
  const [tab, setTab] = useState<'learn' | 'practice' | 'games'>('learn');
  const [running, setRunning] = useState(false);
  const btn = (id: 'learn' | 'practice' | 'games', label: string) => (
    <button key={id} onClick={() => setTab(id)} className={`py-2.5 rounded-xl text-xs font-bold ${tab === id ? 'bg-primary-solid text-white shadow-md' : 'bg-slate-100 dark:bg-slate-800 text-muted'}`}>{label}</button>
  );
  return (
    <div className="space-y-3 text-right max-w-2xl mx-auto">
      {!running && (
        <div className="bg-card border border-line rounded-2xl p-1.5 grid grid-flow-col auto-cols-fr gap-1.5">
          {btn('learn', '📖 آموزش')}
          {btn('practice', '✍️ تمرین')}
          <GameTabButton active={tab === 'games'} onClick={() => setTab('games')} />
        </div>
      )}
      <div className={tab === 'learn' && !running ? '' : 'hidden'}><TrennbarLearn /></div>
      {tab === 'games' && !running && <GameTabPanel />}
      <div className={tab === 'practice' || running ? '' : 'hidden'}>
        <B2GrammarHub mode="trennbar" onShowToast={onShowToast} onRunningChange={setRunning} />
      </div>
    </div>
  );
};
