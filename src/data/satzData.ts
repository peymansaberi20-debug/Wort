/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * satzData.ts — آموزش جمله‌سازی آلمانی (Satzbau) از A1 تا C2 (۵ مبحث؛ هر مبحث یک تب)
 *   با GrammarTopicHub (همان موتور تب‌های صفت و حروف اضافه) نمایش داده می‌شود؛ بانک سؤال‌ها در satzBank.ts.
 * قرارداد نشانه‌گذاری: متنِ داخل [ ] فعل یا بخش مهم است و قرمز نشان داده می‌شود.
 */

import type { Lvl } from './konnektorenData';
import type { AdjLesson } from './adjektivData';
import type { HubTopic } from '../components/GrammarTopicHub';

export type SatzTopicId = 'haupt' | 'klammer' | 'neben' | 'glieder' | 'rel';
export type SatzMode = 'satz_haupt' | 'satz_klammer' | 'satz_neben' | 'satz_glieder' | 'satz_rel';

export interface SatzTopic extends HubTopic { id: SatzTopicId; mode: SatzMode }

/** ─────────────── ۱) جملهٔ اصلی و پرسشی ─────────────── */
const HAUPT: AdjLesson[] = [
  {
    level: 'A1', title: 'فعل در جایگاه دوم و انواع جمله',
    points: [
      'در جملهٔ خبری، فعل صرف‌شده همیشه جایگاه دوم را دارد. جایگاه اول می‌تواند فاعل، زمان، مکان یا هر بخش دیگری باشد.',
      'اگر چیزی جز فاعل جایگاه اول را بگیرد، فاعل بعد از فعل می‌آید (Inversion): Heute [gehe] ich ins Kino.',
      'پرسش آری/نه با فعل شروع می‌شود؛ پرسش با کلمهٔ پرسشی: کلمهٔ پرسشی + فعل + فاعل.',
    ],
    table: {
      caption: 'چهار نوع جمله',
      head: ['نوع', 'ساختار', 'مثال'],
      rows: [
        ['خبری', 'جایگاه ۱ + [فعل] + …', 'Ich [gehe] heute ins Kino.'],
        ['خبری (Inversion)', 'قید + [فعل] + فاعل', 'Heute [gehe] ich ins Kino.'],
        ['پرسش آری/نه', '[فعل] + فاعل + …', '[Gehst] du heute ins Kino?'],
        ['پرسش W', 'W + [فعل] + فاعل', 'Wohin [gehst] du heute?'],
      ],
    },
    ex: [
      ['Morgen [fahren] wir nach Berlin.', 'فردا به برلین می‌رویم.'],
      ['[Sprechen] Sie Deutsch?', 'آلمانی صحبت می‌کنید؟'],
      ['Wann [fährt] der Zug ab?', 'قطار کی حرکت می‌کند؟'],
    ],
    warn: '✗ Heute ich gehe ins Kino. ✓ Heute gehe ich ins Kino. (فعل دوم، فاعل بعد از آن)',
  },
  {
    level: 'A2', title: 'امر (Imperativ) و کلمه‌های پرسشی',
    points: [
      'امر: فعل در ابتدای جمله. du: بدون ضمیر (Komm!)، ihr: Kommt!، Sie: Kommen Sie! (با ضمیر).',
      'sein در امر: Sei ruhig! / Seid ruhig! / Seien Sie ruhig!',
      'کلمه‌های پرسشی: wer (فاعل)، wen (مفعول «را»)، wem (مفعول «به»)، wessen، wann، wo، woher، wohin، warum، wie، was.',
    ],
    ex: [
      ['[Mach] bitte das Fenster zu!', 'لطفاً پنجره را ببند!'],
      ['[Seien] Sie bitte leise!', 'لطفاً ساکت باشید!'],
      ['[Wen] hast du gestern getroffen?', 'دیروز چه کسی را دیدی؟'],
      ['[Wem] gehört das Buch?', 'کتاب مال کیست؟'],
    ],
  },
  {
    level: 'B1', title: 'جایگاه اول: مفعول، قید و جملهٔ وابسته',
    points: [
      'برای تأکید می‌توان مفعول را اول گذاشت: Den Film habe ich gestern gesehen.',
      'قید زمان/مکان/علت هم می‌تواند اول بیاید: Wegen des Regens ist das Spiel ausgefallen.',
      'بعد از deshalb / trotzdem و … هم Inversion داریم؛ ولی بعد از und / aber / oder / denn نه (جایگاه صفر).',
    ],
    ex: [
      ['Den Film [habe] ich gestern gesehen.', 'آن فیلم را دیروز دیدم.'],
      ['Im Sommer [sind] wir nach Spanien gefahren.', 'در تابستان به اسپانیا رفتیم.'],
      ['Ich bin müde. Deshalb [gehe] ich früh ins Bett.', 'خسته‌ام. برای همین زود می‌خوابم.'],
    ],
  },
];

/** ─────────────── ۲) چارچوب جمله (Satzklammer) ─────────────── */
const KLAMMER: AdjLesson[] = [
  {
    level: 'A1', title: 'فعل وجهی و فعل جدایی‌پذیر',
    points: [
      'در جملهٔ اصلی، بخش صرف‌شده در جایگاه دوم و بخش دوم (مصدر، پیشوند، اسم‌مفعول) آخر جمله می‌آید؛ این «چارچوب جمله» است.',
      'فعل وجهی (können، müssen، möchten …) + مصدر آخر: Ich [kann] heute nicht [kommen].',
      'فعل جدایی‌پذیر: پیشوند آخر جمله می‌رود: Ich [stehe] früh [auf]. Der Zug [fährt] um 8 Uhr [ab].',
    ],
    ex: [
      ['Wir [möchten] eine Pizza [bestellen].', 'می‌خواهیم یک پیتزا سفارش دهیم.'],
      ['Ich [stehe] jeden Tag um sechs [auf].', 'هر روز ساعت شش بلند می‌شوم.'],
      ['Wir [werden] morgen nach Berlin [fahren].', 'فردا به برلین خواهیم رفت.'],
    ],
  },
  {
    level: 'A2', title: 'Perfekt: haben / sein + Partizip II',
    points: [
      'فعل کمکی (haben یا sein) در جایگاه دوم و اسم‌مفعول آخر جمله: Ich [habe] gestern Fußball [gespielt].',
      'افعال حرکت و تغییر حالت با sein: Er [ist] nach Berlin [gefahren].',
      'فعل جدایی‌پذیر: ge بین پیشوند و ریشه: angerufen، aufgestanden؛ فعل پیشوندی جدایی‌ناپذیر بدون ge: besucht.',
    ],
    ex: [
      ['Sie [hat] das Buch schon [gelesen].', 'او کتاب را قبلاً خوانده است.'],
      ['Er [hat] mich gestern [angerufen].', 'او دیروز به من زنگ زد.'],
      ['Wir [haben] das Museum [besucht].', 'از موزه بازدید کردیم.'],
    ],
  },
  {
    level: 'B1', title: 'Passiv و Perfekt با فعل وجهی',
    points: [
      'Vorgangspassiv: werden + Partizip II: Das Haus [wurde] 1990 [gebaut]. در Perfekt: ist + Partizip II + worden.',
      'Perfekt با فعل وجهی: haben + مصدر + مصدر وجهی (Ersatzinfinitiv): Ich [habe] das nicht machen [wollen]. Er [hat] nicht kommen [können].',
      'Konjunktiv II: würde + مصدر آخر جمله: Ich [würde] gern mit euch [kommen].',
    ],
    ex: [
      ['Das Haus [ist] 1990 gebaut [worden].', 'خانه در ۱۹۹۰ ساخته شد.'],
      ['Ich [habe] nicht [kommen können].', 'نتوانستم بیایم.'],
    ],
  },
  {
    level: 'B2', title: 'چند فعل پشت‌سرهم: Passiv + فعل وجهی',
    points: [
      'Passiv با فعل وجهی: وجهی + Partizip II + werden: Das muss sofort gemacht [werden].',
      'Konjunktiv II گذشته با Passiv و وجهی: Das Problem [hätte] gelöst werden [können].',
      'گمان دربارهٔ گذشته: Er soll gestern angerufen [haben]. Er muss das gewusst [haben].',
    ],
    ex: [
      ['Das [muss] sofort gemacht [werden].', 'این باید فوراً انجام شود.'],
      ['Ich [hätte] es früher machen [sollen].', 'باید زودتر انجامش می‌دادم.'],
      ['Der Brief [ist] gestern abgeschickt [worden].', 'نامه دیروز فرستاده شد.'],
    ],
  },
];

/** ─────────────── ۳) جملهٔ وابسته ─────────────── */
const NEBEN: AdjLesson[] = [
  {
    level: 'A2', title: 'فعل آخر؛ پرسش غیرمستقیم',
    points: [
      'در جملهٔ وابسته فعل صرف‌شده آخر می‌رود: Ich glaube, dass er heute [kommt].',
      'پرسش غیرمستقیم: کلمهٔ پرسشی نقش حرف ربط را دارد: Ich weiß nicht, wo er [wohnt]. (آری/نه ← ob)',
      'اگر جملهٔ وابسته اول بیاید، فعل جملهٔ اصلی بلافاصله بعد از ویرگول می‌آید: Wenn ich Zeit habe, [besuche] ich dich.',
    ],
    ex: [
      ['Ich möchte wissen, wann der Zug [abfährt].', 'می‌خواهم بدانم قطار کی حرکت می‌کند.'],
      ['Sag mir, warum du so traurig [bist].', 'بگو چرا این‌قدر ناراحتی.'],
    ],
  },
  {
    level: 'B1', title: 'Nebensatz اول و چند Nebensatz',
    points: [
      'Nebensatz اول: Weil es regnet, [bleiben] wir zu Hause. (کل جملهٔ وابسته = جایگاه اول)',
      'دو جملهٔ وابسته پشت‌سرهم: Ich weiß, dass er kommt, weil er mir geschrieben [hat].',
      'در Perfekt: اسم‌مفعول + فعل کمکی صرف‌شده: …, ob er die Prüfung bestanden [hat].',
    ],
    ex: [
      ['Weil es regnet, [bleiben] wir zu Hause.', 'چون باران می‌بارد، در خانه می‌مانیم.'],
      ['Ich bleibe, bis er [kommt].', 'می‌مانم تا او بیاید.'],
    ],
  },
  {
    level: 'B2', title: 'ترتیب اجزا در Nebensatz',
    points: [
      'ترتیب اجزای میانی در Nebensatz مثل جملهٔ اصلی است (فاعل، ضمیر، مفعول، قید) و فقط فعل آخر می‌رود: Ich weiß, dass er ihm das Buch gestern [gegeben hat].',
      'بعد از obwohl و weil در Nebensatz اول، فعل جملهٔ اصلی بلافاصله می‌آید: Obwohl er müde war, [arbeitete] er weiter.',
      'warum / weshalb بعد از Grund: Das ist der Grund, [warum] ich hier bin.',
    ],
    ex: [
      ['Ich weiß, dass er ihm das Buch gestern gegeben [hat].', 'می‌دانم که او دیروز کتاب را به او داد.'],
      ['Obwohl er müde war, [arbeitete] er weiter.', 'با اینکه خسته بود به کار ادامه داد.'],
    ],
  },
  {
    level: 'C1', title: 'Nebensatz بدون حرف ربط (شرطی با Inversion)',
    points: [
      'جملهٔ شرطی را می‌توان بدون wenn ساخت؛ فعل اول می‌آید: [Hätte] ich Zeit, käme ich mit. [Wäre] er hier, würde er helfen. [Sollte] er kommen, sag mir Bescheid.',
      'جملهٔ اصلی بعدش معمولاً با فعل شروع می‌شود (یا با so / dann).',
      'als ob / als wenn / als + Konjunktiv II برای مقایسهٔ غیرواقعی: Es sieht aus, als [würde] es gleich regnen.',
    ],
    ex: [
      ['[Hätten] wir mehr Zeit gehabt, [wären] wir geblieben.', 'اگر وقت بیشتری داشتیم می‌ماندیم.'],
      ['[Wäre] ich reich, [würde] ich ein Haus kaufen.', 'اگر پولدار بودم خانه می‌خریدم.'],
    ],
  },
];

/** ─────────────── ۴) ترتیب اجزا ─────────────── */
const GLIEDER: AdjLesson[] = [
  {
    level: 'A2', title: 'TeKaMoLo: زمان – علت – شیوه – مکان',
    points: [
      'ترتیب معمول قیدها در میانهٔ جمله: Temporal (کی؟) ← Kausal (چرا؟) ← Modal (چطور؟) ← Lokal (کجا؟).',
      'برای حفظ: TeKaMoLo. Ich fahre [morgen] [wegen der Arbeit] [mit dem Zug] [nach Berlin].',
      'هر بخش اول جمله هم بیاید، ترتیب بقیه همین می‌ماند.',
    ],
    table: {
      caption: 'TeKaMoLo',
      head: ['Te', 'Ka', 'Mo', 'Lo'],
      rows: [['morgen', 'wegen der Arbeit', 'mit dem Zug', 'nach Berlin']],
    },
    ex: [
      ['Ich fahre [morgen] [mit dem Zug] [nach Berlin].', 'فردا با قطار به برلین می‌روم.'],
      ['Sie fliegt [am Montag] [wegen der Arbeit] nach Rom.', 'او دوشنبه به‌خاطر کار به رم پرواز می‌کند.'],
    ],
  },
  {
    level: 'B1', title: 'مفعول‌ها و ضمیرها',
    points: [
      'دو اسم: Dativ قبل از Akkusativ: Ich schenke [meiner Mutter] [einen Ring].',
      'ضمیر قبل از اسم: Ich gebe [es] dem Mann. / Ich gebe [ihm] das Buch.',
      'دو ضمیر: Akkusativ قبل از Dativ: Ich gebe [es] [ihm]. Kannst du [es] [mir] geben?',
    ],
    table: {
      caption: 'ترتیب مفعول‌ها',
      head: ['حالت', 'ترتیب', 'مثال'],
      rows: [
        ['اسم + اسم', 'Dat ← Akk', 'Ich gebe [dem Mann] [das Buch].'],
        ['ضمیر + اسم', 'ضمیر ← اسم', 'Ich gebe [es] dem Mann.'],
        ['ضمیر + ضمیر', 'Akk ← Dat', 'Ich gebe [es] [ihm].'],
      ],
    },
    ex: [
      ['Ich schicke [ihn] meinem Chef.', 'آن (نامه) را برای رئیسم می‌فرستم.'],
      ['Kannst du [es] [mir] bitte geben?', 'می‌توانی آن را به من بدهی؟'],
    ],
  },
  {
    level: 'B2', title: 'جایگاه nicht و kein',
    points: [
      'kein جای ein / بدون آرتیکل را می‌گیرد: Er hat [kein] Geld.',
      'nicht در نفی کل جمله آخر جمله می‌آید: Ich kenne ihn [nicht]. اگر اسم‌مفعول/مصدر/پیشوند در آخر باشد، nicht قبل از آن‌هاست: Ich habe heute [nicht] gearbeitet.',
      'nicht قبل از عبارت حرف اضافه‌ای، صفت و قید مکان/جهت: Ich gehe heute [nicht] ins Kino. Er wartet [nicht] auf mich. Das Auto ist [nicht] neu.',
    ],
    ex: [
      ['Ich habe heute [nicht] gearbeitet.', 'امروز کار نکردم.'],
      ['Er wartet [nicht] auf mich.', 'او منتظر من نیست.'],
    ],
  },
  {
    level: 'C1', title: 'Vorfeld: Inversion بعد از قیدهای نفی و تأکید',
    points: [
      'بعد از قیدهای نفی/محدودکننده در ابتدای جمله، فعل قبل از فاعل می‌آید: Nur selten [kommt] er pünktlich. Auf keinen Fall [darfst] du das tun.',
      'تأکید با مفعول در جایگاه اول: Kein Wort [sagte] er.',
      'es به‌عنوان جانشین: [Es] kamen viele Gäste. (فعل با فاعل واقعی صرف می‌شود)',
    ],
    ex: [
      ['Nur selten [kommt] er pünktlich.', 'فقط به‌ندرت به‌موقع می‌آید.'],
      ['Erst gestern [habe] ich davon erfahren.', 'همین دیروز از آن باخبر شدم.'],
      ['Kaum [waren] wir angekommen, regnete es.', 'به‌محض رسیدن باران گرفت.'],
    ],
  },
];

/** ─────────────── ۵) جملهٔ موصولی و مصدری ─────────────── */
const REL: AdjLesson[] = [
  {
    level: 'B1', title: 'Relativsatz: der / die / das',
    points: [
      'ضمیر موصولی جنس و تعداد را از اسمِ قبل و حالت را از نقش خودش در جملهٔ وابسته می‌گیرد؛ فعل آخر می‌رود.',
      'Das ist der Mann, [der] hier wohnt. (فاعل) / Die Frau, [die] ich getroffen habe (مفعول).',
      'Dativ: dem / der / dem / denen: Der Mann, [dem] ich geholfen habe, …',
    ],
    table: {
      caption: 'ضمیرهای موصولی',
      head: ['', 'مذکر', 'مؤنث', 'خنثی', 'جمع'],
      rows: [
        ['Nom', 'der', 'die', 'das', 'die'],
        ['Akk', '[den]', 'die', 'das', 'die'],
        ['Dat', '[dem]', '[der]', '[dem]', '[denen]'],
        ['Gen', '[dessen]', '[deren]', '[dessen]', '[deren]'],
      ],
    },
    ex: [
      ['Das Buch, [das] ich lese, ist spannend.', 'کتابی که می‌خوانم جذاب است.'],
      ['Der Mann, [dem] ich geholfen habe, bedankt sich.', 'مردی که کمکش کردم تشکر می‌کند.'],
    ],
  },
  {
    level: 'B1', title: 'Infinitiv mit zu',
    points: [
      'مصدر با zu بعد از عبارت‌هایی مثل Lust haben، Zeit haben، es ist wichtig: Ich habe keine Lust, ins Kino [zu gehen].',
      'فعل جدایی‌پذیر: zu بین پیشوند و ریشه: aufzustehen، abzuschließen، anzurufen.',
      'um … zu برای هدف؛ ohne … zu و (an)statt … zu هم مصدری‌اند.',
    ],
    ex: [
      ['Es ist wichtig, früh [aufzustehen].', 'مهم است که زود بلند شوی.'],
      ['Ich vergesse nie, die Tür [abzuschließen].', 'هرگز یادم نمی‌رود در را قفل کنم.'],
    ],
  },
  {
    level: 'B2', title: 'Relativsatz با حرف اضافه، Genitiv و was / wer',
    points: [
      'حرف اضافه قبل از ضمیر موصولی می‌آید و حالت را تعیین می‌کند: Der Mann, [mit dem] ich spreche. Das Haus, [in dem] ich wohne. برای مکان: wo.',
      'Genitiv: dessen (مذکر/خنثی)، deren (مؤنث/جمع): Der Mann, [dessen] Tochter hier arbeitet. Die Frau, [deren] Auto dort steht.',
      'بعد از alles، etwas، nichts، das و جملهٔ کامل: was. wer برای «هر کس که»: [Wer] das gesagt hat, hat recht.',
    ],
    ex: [
      ['Alles, [was] er sagt, ist wahr.', 'هرچه او می‌گوید درست است.'],
      ['Er hat gewonnen, [was] mich sehr gefreut hat.', 'او برنده شد، که مرا بسیار خوشحال کرد.'],
    ],
  },
  {
    level: 'C1', title: 'صفت فاعلی و مفعولی (Partizipialattribut)',
    points: [
      'Partizip I (مصدر + d) معنی جاری دارد: der [spielende] Junge = der Junge, der spielt.',
      'Partizip II معنی مجهول/انجام‌شده: das [reparierte] Auto = das Auto, das repariert wurde.',
      'zu + Partizip I = باید/می‌شود: die [zu lösende] Aufgabe = die Aufgabe, die gelöst werden muss. مثل صفت پایانه می‌گیرد.',
    ],
    ex: [
      ['Der [spielende] Junge ist mein Sohn.', 'پسری که بازی می‌کند پسر من است.'],
      ['Die [zu lösende] Aufgabe war schwer.', 'تکلیفی که باید حل می‌شد سخت بود.'],
    ],
  },
  {
    level: 'C2', title: 'Erweitertes Partizipialattribut',
    points: [
      'بین آرتیکل و Partizip می‌توان اجزای دیگر گذاشت (سبک نوشتاری): die [in der letzten Woche veröffentlichte] Studie = die Studie, die in der letzten Woche veröffentlicht wurde.',
      'این ساختار جملهٔ موصولی را فشرده می‌کند؛ برای فهمیدن، اول اسم را پیدا کن و بعد Partizip و اجزای وسط را بخوان.',
      'Genitiv در جملهٔ موصولی: Die Studie, [deren] Ergebnisse veröffentlicht wurden, ist umstritten.',
    ],
    ex: [
      ['Die in der letzten Woche [veröffentlichte] Studie überzeugt.', 'پژوهشی که هفتهٔ گذشته منتشر شد قانع‌کننده است.'],
      ['Der von den Medien viel [kritisierte] Politiker trat zurück.', 'سیاستمداری که رسانه‌ها زیاد از او انتقاد کردند استعفا داد.'],
    ],
  },
];

const LV: Record<SatzTopicId, Lvl[]> = {
  haupt: ['A1', 'A2', 'B1'],
  klammer: ['A1', 'A2', 'B1', 'B2'],
  neben: ['A2', 'B1', 'B2', 'C1'],
  glieder: ['A2', 'B1', 'B2', 'C1'],
  rel: ['B1', 'B2', 'C1', 'C2'],
};

export const SATZ_TOPICS: SatzTopic[] = [
  {
    id: 'haupt', mode: 'satz_haupt', label: 'جملهٔ اصلی و پرسشی', icon: '🧱',
    desc: 'فعل در جایگاه دوم، Inversion، پرسش آری/نه و W-Frage، امر — از A1 تا B1',
    aiFocus: 'Hauptsatz: Verbzweitstellung, Inversion nach Adverbien/Objekten im Vorfeld, Ja/Nein-Fragen, W-Fragen (wer/wen/wem/wann/wo/wohin/warum), Imperativ (du/ihr/Sie, sein), Satzstellung nach Konnektoren',
    levels: LV.haupt, lessons: HAUPT,
  },
  {
    id: 'klammer', mode: 'satz_klammer', label: 'چارچوب جمله (Satzklammer)', icon: '🧩',
    desc: 'فعل وجهی، جدایی‌پذیر، Perfekt، Passiv، Konjunktiv II و ترکیب چند فعل — از A1 تا B2',
    aiFocus: 'Satzklammer im Hauptsatz: Modalverb + Infinitiv, trennbare Verben, Perfekt (haben/sein + Partizip II), Futur, Passiv (werden/worden), Perfekt mit Modalverben (Ersatzinfinitiv), Konjunktiv II (würde, hätte … können/sollen), Passiv + Modalverb',
    levels: LV.klammer, lessons: KLAMMER,
  },
  {
    id: 'neben', mode: 'satz_neben', label: 'جملهٔ وابسته', icon: '🔚',
    desc: 'فعل آخر، پرسش غیرمستقیم، Nebensatz اول، شرطی بدون wenn، als ob — از A2 تا C1',
    aiFocus: 'Nebensatz: Verbendstellung, indirekte Fragen, Nebensatz vor Hauptsatz, mehrere Nebensätze, Perfekt/Passiv im Nebensatz, Konditionalsatz ohne wenn (Hätte ich…, Wäre er…, Sollte…), als ob/als + Konjunktiv II',
    levels: LV.neben, lessons: NEBEN,
  },
  {
    id: 'glieder', mode: 'satz_glieder', label: 'ترتیب اجزا و نفی', icon: '📐',
    desc: 'TeKaMoLo، ترتیب مفعول‌ها و ضمیرها، جایگاه nicht / kein، Inversion بعد از قیدهای نفی — از A2 تا C1',
    aiFocus: 'Reihenfolge der Satzglieder im Mittelfeld: TeKaMoLo, Dativ vor Akkusativ, Pronomen vor Nomen, Akkusativ vor Dativ bei zwei Pronomen, Position von nicht und kein, Inversion nach Negativadverbien (nur selten, kaum, auf keinen Fall, erst), es als Platzhalter',
    levels: LV.glieder, lessons: GLIEDER,
  },
  {
    id: 'rel', mode: 'satz_rel', label: 'موصولی، مصدری و Partizip', icon: '🧬',
    desc: 'Relativsatz، Infinitiv mit zu، ضمیر موصولی با حرف اضافه و Genitiv، was / wer، Partizipialattribut — از B1 تا C2',
    aiFocus: 'Relativsätze (Nominativ, Akkusativ, Dativ, Genitiv, mit Präposition, was/wer/wo), Infinitiv mit zu (auch bei trennbaren Verben), Partizip I und II als Attribut, zu + Partizip I, erweitertes Partizipialattribut',
    levels: LV.rel, lessons: REL,
  },
];

export const SATZ_BY_MODE: Record<string, SatzTopic> = Object.fromEntries(SATZ_TOPICS.map(t => [t.mode, t]));
export const SATZ_MODES: SatzMode[] = SATZ_TOPICS.map(t => t.mode);
export const isSatzMode = (m: string | null | undefined): m is SatzMode => !!m && m in SATZ_BY_MODE;
