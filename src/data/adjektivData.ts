/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * adjektivData.ts — آموزش صفت‌های آلمانی از A1 تا C2 (۹ مبحث اصلی، هر مبحث یک تب)
 *
 *  - ساختار مباحث + درس‌های هر سطح (آموزش فارسی + جدول + مثال آلمانی)
 *  - بانک سؤال‌ها در adjektivBank.ts
 *
 * قرارداد نشانه‌گذاری: در مثال‌ها و جدول‌ها، متنِ داخل [ ] پایانهٔ مهم است و در رابط قرمز/پررنگ نشان داده می‌شود.
 */

import type { Lvl } from './konnektorenData';

export type AdjTopicId = 'deklin' | 'steig' | 'partiz' | 'praep' | 'kasus' | 'nomin' | 'wortb' | 'adv' | 'zahl';
export type AdjMode = 'adj_deklin' | 'adj_steig' | 'adj_partiz' | 'adj_praep' | 'adj_kasus' | 'adj_nomin' | 'adj_wortb' | 'adj_adv' | 'adj_zahl';

export interface AdjTable { caption?: string; head: string[]; rows: string[][] }
export interface AdjLesson {
  level: Lvl;
  title: string;
  /** توضیح فارسی (هر آیتم یک نکته) */
  points: string[];
  table?: AdjTable;
  /** مثال‌ها: [آلمانی، فارسی] — [..] = پایانهٔ مهم */
  ex?: [string, string][];
  /** هشدار / اشتباه رایج */
  warn?: string;
}

export interface AdjQ {
  id: string;
  level: Lvl;
  /** جملهٔ آلمانی با ___ برای جای خالی */
  prompt: string;
  answer: string;
  /** پاسخ‌های پذیرفتنی دیگر */
  alts?: string[];
  /** گزینه‌ها (شامل پاسخ) برای حالت چندگزینه‌ای */
  opts?: string[];
  fa: string;
  rule: string;
  hint?: string;
}

export interface AdjTopic {
  id: AdjTopicId;
  mode: AdjMode;
  label: string;
  icon: string;
  desc: string;
  /** توضیح آلمانی موضوع برای پرامت هوش مصنوعی */
  aiFocus: string;
  levels: Lvl[];
  lessons: AdjLesson[];
}

/** ─────────────────────────── ۱) پایانه‌های صفت ─────────────────────────── */
const DEKLIN: AdjLesson[] = [
  {
    level: 'A1', title: 'صفت بعد از فعل و قبل از اسم',
    points: [
      'صفت دو جایگاه دارد: بعد از sein / werden / bleiben (بدون پایانه) و قبل از اسم (با پایانه).',
      'بعد از فعل صفت هیچ پایانه‌ای نمی‌گیرد: Das Haus ist groß.',
      'قبل از اسم و بعد از ein / mein / kein در حالت فاعلی (Nominativ) و مفعولیِ «را» (Akkusativ): مذکر -er / -en، مؤنث -e، خنثی -es.',
    ],
    table: {
      caption: 'بعد از ein / mein / kein',
      head: ['', 'Nominativ', 'Akkusativ'],
      rows: [
        ['مذکر', 'ein groß[er] Tisch', 'einen groß[en] Tisch'],
        ['مؤنث', 'eine groß[e] Tasche', 'eine groß[e] Tasche'],
        ['خنثی', 'ein groß[es] Haus', 'ein groß[es] Haus'],
        ['جمع', 'keine groß[en] Häuser', 'keine groß[en] Häuser'],
      ],
    },
    ex: [
      ['Das Haus ist klein.', 'خانه کوچک است. (بدون پایانه)'],
      ['Das ist ein klein[es] Haus.', 'این یک خانهٔ کوچک است.'],
      ['Ich habe einen neu[en] Computer.', 'من یک کامپیوتر نو دارم.'],
      ['Sie hat eine nett[e] Lehrerin.', 'او یک معلم مهربان دارد.'],
    ],
  },
  {
    level: 'A2', title: 'بعد از آرتیکل معین (der / die / das) و حالت Dativ',
    points: [
      'بعد از der / die / das جدول ساده‌تر است: فقط -e یا -en.',
      'قاعدهٔ ساده: Nominativ مفرد و Akkusativ مؤنث/خنثی ← -e؛ همهٔ بقیه ← -en.',
      'Dativ همیشه -en است (dem / der / den … -en) و جمع هم همیشه -en.',
      'بعد از ein-Wörter در Dativ هم -en: mit einem neu[en] Auto.',
    ],
    table: {
      caption: 'بعد از آرتیکل معین',
      head: ['', 'مذکر', 'مؤنث', 'خنثی', 'جمع'],
      rows: [
        ['Nom', 'der alt[e] Mann', 'die alt[e] Frau', 'das alt[e] Haus', 'die alt[en] Leute'],
        ['Akk', 'den alt[en] Mann', 'die alt[e] Frau', 'das alt[e] Haus', 'die alt[en] Leute'],
        ['Dat', 'dem alt[en] Mann', 'der alt[en] Frau', 'dem alt[en] Haus', 'den alt[en] Leuten'],
        ['Gen', 'des alt[en] Mannes', 'der alt[en] Frau', 'des alt[en] Hauses', 'der alt[en] Leute'],
      ],
    },
    ex: [
      ['Der alt[e] Mann wohnt hier.', 'مرد پیر اینجا زندگی می‌کند.'],
      ['Ich sehe den alt[en] Mann.', 'من مرد پیر را می‌بینم.'],
      ['Wir helfen dem klein[en] Kind.', 'ما به کودک کوچک کمک می‌کنیم.'],
      ['Sie spricht mit der nett[en] Frau.', 'او با زن مهربان صحبت می‌کند.'],
    ],
    warn: 'Genitiv در جدول فقط برای تکمیل آمده؛ تمرین جدی آن از B1 است.',
  },
  {
    level: 'B1', title: 'بدون آرتیکل (Nullartikel) و Genitiv',
    points: [
      'اگر آرتیکل نباشد، خودِ صفت پایانهٔ «قوی» را می‌گیرد (همان پایانهٔ der/die/das): Nom مذکر -er، مؤنث -e، خنثی -es، جمع -e.',
      'Dativ بدون آرتیکل: مذکر/خنثی -em، مؤنث -er، جمع -en. Genitiv مؤنث و جمع -er، مذکر/خنثی -en.',
      'قانون طلایی: فقط یک پایانهٔ قوی لازم است. اگر آرتیکل آن را نشان دهد صفت -e/-en می‌گیرد؛ اگر نه (ein، mein، بدون آرتیکل) صفت پایانهٔ قوی می‌گیرد.',
      'Genitiv با آرتیکل: wegen des schlecht[en] Wetters.',
    ],
    table: {
      caption: 'بدون آرتیکل',
      head: ['', 'مذکر', 'مؤنث', 'خنثی', 'جمع'],
      rows: [
        ['Nom', 'kalt[er] Kaffee', 'kalt[e] Milch', 'kalt[es] Wasser', 'kalt[e] Getränke'],
        ['Akk', 'kalt[en] Kaffee', 'kalt[e] Milch', 'kalt[es] Wasser', 'kalt[e] Getränke'],
        ['Dat', 'kalt[em] Kaffee', 'kalt[er] Milch', 'kalt[em] Wasser', 'kalt[en] Getränken'],
        ['Gen', 'kalt[en] Kaffees', 'kalt[er] Milch', 'kalt[en] Wassers', 'kalt[er] Getränke'],
      ],
    },
    ex: [
      ['Ich trinke gern kalt[en] Tee.', 'من چای سرد دوست دارم.'],
      ['Mit frisch[em] Brot schmeckt die Suppe besser.', 'با نان تازه سوپ خوشمزه‌تر است.'],
      ['Das ist das Auto meiner nett[en] Nachbarin.', 'این ماشین همسایهٔ مهربان من است.'],
      ['Er kauft frisch[es] Obst.', 'او میوهٔ تازه می‌خرد.'],
    ],
  },
  {
    level: 'B1', title: 'صورت‌های ویژه (Sonderformen)',
    points: [
      'صفت‌های ختم‌شونده به -el / -er / -en معمولاً e را می‌اندازند: dunkel → ein dunkl[es] Zimmer، teuer → ein teur[es] Auto، flexibel → flexibl[e] Zeiten.',
      'hoch وقتی پایانه می‌گیرد c را از دست می‌دهد: hoch → ein hoh[er] Berg، der hoh[e] Preis.',
      'صفت‌های بی‌پایانه: rosa، lila، prima، klasse، super، orange (ein lila Kleid، ein rosa Hemd).',
      'صفت‌های ساخته‌شده از نام شهر با -er هیچ‌وقت پایانه نمی‌گیرند و بزرگ نوشته می‌شوند: Wiener Schnitzel، Berliner Luft.',
    ],
    ex: [
      ['Das ist ein hoh[er] Turm.', 'این یک برج بلند است.'],
      ['Ich suche ein dunkl[es] Zimmer.', 'دنبال اتاق تاریک می‌گردم.'],
      ['Sie trägt ein rosa Kleid.', 'او یک لباس صورتی پوشیده.'],
      ['Wir essen Wiener Schnitzel.', 'ما شنیتسل وینی می‌خوریم.'],
    ],
    warn: 'اشتباه رایج: «ein teuer Auto» یا «ein hocher Berg». درست: ein teures Auto، ein hoher Berg.',
  },
  {
    level: 'B2', title: 'چند صفت پشت سر هم، Genitiv بدون آرتیکل، dieser/jeder',
    points: [
      'اگر چند صفت پشت هم بیایند، همه پایانهٔ یکسان می‌گیرند: ein schön[es], neu[es] Auto.',
      'ویرگول بین صفت‌های هم‌ارز می‌آید (می‌شود وسطشان «und» گذاشت): ein schönes, neues Auto. اگر صفت اول به ترکیب بعدی اشاره کند ویرگول نیست: die erste große Liebe.',
      'Genitiv بدون آرتیکل: مذکر/خنثی -en (trotz schlecht[en] Wetters)، مؤنث و جمع -er (wegen groß[er] Hitze).',
      'dieser، jener، jeder، welcher، mancher مثل آرتیکل معین عمل می‌کنند: dieser klein[e] Fehler، jeder neu[e] Tag.',
    ],
    ex: [
      ['Er fährt einen schnell[en], teuer[en] Wagen.', 'او با یک ماشین سریع و گران می‌راند.'],
      ['Trotz schlecht[en] Wetters gingen wir spazieren.', 'با وجود هوای بد قدم زدیم.'],
      ['Wegen groß[er] Hitze blieb ich zu Hause.', 'به‌خاطر گرمای زیاد خانه ماندم.'],
      ['Jeder neu[e] Tag bringt Chancen.', 'هر روز تازه فرصت‌هایی می‌آورد.'],
    ],
  },
  {
    level: 'C1', title: 'solch / welch / manch، ich-du + صفت، صفت پس از اسم',
    points: [
      'solch ein، welch ein، manch ein بعد از خود صفتِ پایانهٔ ein-Wörter می‌گیرند: solch ein groß[er] Fehler، welch ein schön[er] Tag!',
      'بعد از ضمیر ich / du در مفرد، صفت پایانهٔ قوی می‌گیرد: Ich arm[er] Mensch! Du arm[es] Kind!',
      'بعد از mehrere / viele / wenige در Genitiv جمع پایانهٔ -er می‌آید: die Namen mehrerer bekannt[er] Künstler.',
      'صفتِ بعد از اسم (گاهی در شعر یا منو) بدون پایانه است: Röslein rot، Kaffee schwarz، Whisky pur.',
    ],
    ex: [
      ['Solch ein groß[er] Fehler darf nicht passieren.', 'چنین اشتباه بزرگی نباید رخ دهد.'],
      ['Welch ein schön[er] Tag!', 'چه روز زیبایی!'],
      ['Ich arm[er] Mensch!', 'ای من بیچاره!'],
      ['In ganz Europa gilt diese Regel.', 'در سراسر اروپا این قاعده معتبر است.'],
    ],
    warn: 'ganz + نام کشور/شهر بدون آرتیکل پایانه نمی‌گیرد: in ganz Europa، halb Berlin.',
  },
  {
    level: 'C2', title: 'ظرافت‌های زبان رسمی و نوشتاری',
    points: [
      'در Genitiv جمع بعد از مقدارنما صفت -er می‌گیرد: die Meinung vieler jung[er] Leute.',
      'عبارت‌های ثابت Dativ بدون آرتیکل: mit groß[er] Freude، in gut[er] Absicht، bei schlecht[em] Wetter، mit freundlich[en] Grüßen.',
      'صفت داخل نام خاص بزرگ نوشته می‌شود و مثل صفت‌های بعد از آرتیکل معین پایانه می‌گیرد: das Deutsch[e] Rot[e] Kreuz.',
      'ein ander[er]، kein ander[er]: بعد از ein-Wörter صفت مذکر Nom پایانهٔ -er می‌خواهد.',
    ],
    ex: [
      ['Die Meinung vieler jung[er] Leute ist wichtig.', 'نظر بسیاری از جوانان مهم است.'],
      ['Er sprach mit groß[er] Freude.', 'او با شادی فراوان صحبت کرد.'],
      ['Mit freundlich[en] Grüßen', 'با احترام (پایان نامه)'],
      ['Ein ander[er] Mann kam herein.', 'مرد دیگری وارد شد.'],
    ],
  },
];

/** ─────────────────────────── ۲) درجهٔ صفت ─────────────────────────── */
const STEIG: AdjLesson[] = [
  {
    level: 'A1', title: 'سه درجه و مقایسهٔ ساده',
    points: [
      'سه درجه: Positiv (schnell) ← Komparativ (schnell[er]) ← Superlativ (am schnell[sten]).',
      'مقایسهٔ برابر: so … wie. مقایسهٔ برتر: Komparativ + als. هرگز «größer wie» نگو.',
      'سه صفت/قید بی‌قاعدهٔ حیاتی: gut–besser–am besten، viel–mehr–am meisten، gern–lieber–am liebsten.',
    ],
    table: {
      head: ['Positiv', 'Komparativ', 'Superlativ'],
      rows: [
        ['schnell', 'schnell[er]', 'am schnell[sten]'],
        ['billig', 'billig[er]', 'am billig[sten]'],
        ['gut', 'bess[er]', 'am bes[ten]'],
        ['viel', 'mehr', 'am meis[ten]'],
        ['gern', 'lieb[er]', 'am lieb[sten]'],
      ],
    },
    ex: [
      ['Das Auto ist schnell[er] als das Fahrrad.', 'ماشین از دوچرخه سریع‌تر است.'],
      ['Das Flugzeug ist am schnell[sten].', 'هواپیما از همه سریع‌تر است.'],
      ['Er ist so groß wie ich.', 'او به اندازهٔ من قد دارد.'],
      ['Ich trinke gern Tee, aber lieb[er] Kaffee.', 'چای دوست دارم، اما قهوه را بیشتر.'],
    ],
  },
  {
    level: 'A2', title: 'Umlaut، -est- و صفت قبل از اسم',
    points: [
      'بسیاری از صفت‌های تک‌هجایی در Komparativ و Superlativ Umlaut می‌گیرند: alt → ält[er] → am ält[esten].',
      'صفت‌های ختم‌شونده به d, t, s, ß, z, sch, x در Superlativ یک e می‌گیرند: am ält[e]sten، am leicht[e]sten، am heiß[e]sten. استثنا: groß → am größten.',
      'قبل از اسم: Komparativ + پایانهٔ معمولی (der ält[ere] Bruder)، Superlativ = der / die / das + -ste + پایانه (der schön[ste] Tag، mit dem schön[sten] Kleid).',
    ],
    table: {
      head: ['Positiv', 'Komparativ', 'Superlativ'],
      rows: [
        ['alt', 'ält[er]', 'am ält[esten]'],
        ['jung', 'jüng[er]', 'am jüng[sten]'],
        ['groß', 'größ[er]', 'am größ[ten]'],
        ['kalt', 'kält[er]', 'am kält[esten]'],
        ['lang', 'läng[er]', 'am läng[sten]'],
        ['stark', 'stärk[er]', 'am stärk[sten]'],
        ['hoch', 'höh[er]', 'am höch[sten]'],
        ['nah', 'näh[er]', 'am näch[sten]'],
      ],
    },
    ex: [
      ['Mein Vater ist ält[er] als meine Mutter.', 'پدرم از مادرم بزرگ‌تر است.'],
      ['Das war der schön[ste] Urlaub meines Lebens.', 'این زیباترین تعطیلات زندگی‌ام بود.'],
      ['Am größ[ten] ist Peter.', 'پیتر از همه بلندتر است.'],
      ['Sein Auto ist so teuer wie meins.', 'ماشین او به اندازهٔ ماشین من گران است.'],
    ],
  },
  {
    level: 'B1', title: 'je … desto، immer + Komparativ، حذف e',
    points: [
      'je + Komparativ …, desto / umso + Komparativ: Je früher du kommst, desto besser.',
      'immer + Komparativ یعنی «روزبه‌روز»: Es wird immer kälter.',
      'صفت‌های -el / -er / -en / -e در Komparativ e را می‌اندازند: dunkel → dunkl[er]، teuer → teur[er]، müde → müd[er]، leise → leis[er].',
      'تساوی و تفاوت: genauso … wie، doppelt so … wie، nicht so … wie، so … wie möglich.',
    ],
    ex: [
      ['Je früher du kommst, desto besser.', 'هرچه زودتر بیایی بهتر.'],
      ['Es wird immer kälter.', 'هوا روزبه‌روز سردتر می‌شود.'],
      ['Dieses Hotel ist teur[er] als das andere.', 'این هتل از آن یکی گران‌تر است.'],
      ['Komm so schnell wie möglich.', 'تا جای ممکن سریع بیا.'],
    ],
    warn: 'Superlative قبل از اسم هیچ‌وقت am نمی‌گیرد: «der am schönste Tag» غلط است ← der schönste Tag.',
  },
  {
    level: 'B2', title: 'Komparativ بدون مقایسه، Elativ، قیدهای ‑stens',
    points: [
      'Komparativ مطلق (بدون طرف مقایسه) یعنی «نسبتاً»: ein ält[erer] Herr (نسبتاً مسن)، eine läng[ere] Zeit، in näh[erer] Zukunft.',
      'Elativ = Superlativ بدون مقایسه، فقط تأکید: höchst interessant، äußerst wichtig، allerbeste.',
      'قیدهای ساخته‌شده از Superlativ: bestens، höchstens، meistens، wenigstens، mindestens، spätestens، frühestens.',
      'umso / desto + Komparativ: Je länger ich nachdenke, desto weniger verstehe ich.',
    ],
    ex: [
      ['Ein ält[erer] Herr half mir.', 'یک آقای نسبتاً مسن به من کمک کرد.'],
      ['Der Vortrag war höchst interessant.', 'سخنرانی فوق‌العاده جالب بود.'],
      ['Das Paket kommt früh[estens] morgen.', 'بسته زودترین موقع فردا می‌رسد.'],
      ['Es war schön[er], als ich gedacht hatte.', 'از آنچه فکر می‌کردم زیباتر بود.'],
    ],
  },
  {
    level: 'C1', title: 'صفت‌های درجه‌ناپذیر و ساخت‌های پیشرفته',
    points: [
      'صفت‌هایی که معنایشان کامل است درجه نمی‌پذیرند: einzig، tot، schwanger، rund، ewig، ideal، optimal. «einzigster» غلط است.',
      'als + جملهٔ فرعی بعد از Komparativ: Er ist klüger, als ich dachte.',
      'zu + صفت …, als dass + Konjunktiv II (نتیجهٔ منفی): Er ist zu müde, als dass er noch arbeiten könnte.',
      'nicht so sehr …, als vielmehr … / mehr als / weniger als: ساخت‌های ترجیح و تقابل.',
    ],
    ex: [
      ['Er ist mein einzig[er] Freund.', 'او تنها دوست من است.'],
      ['Er ist klüger, als ich dachte.', 'او باهوش‌تر از آن است که فکر می‌کردم.'],
      ['Er ist zu müde, als dass er arbeiten könnte.', 'او آن‌قدر خسته است که نمی‌تواند کار کند.'],
      ['Wir haben die Aufgabe aufs Beste gelöst.', 'تکلیف را به بهترین شکل حل کردیم.'],
    ],
  },
  {
    level: 'C2', title: 'سبک و تأکید: bestmöglich، meistgelesen، aufs Herzlichste',
    points: [
      'ترکیب‌های Superlativ: bestmöglich، größtmöglich، meistgelesen، höchstgelegen، bestbezahlt.',
      'aufs + Superlativ نشانهٔ زبان رسمی/مؤدبانه: aufs Herzlichste، aufs Äußerste.',
      'تقویت درجه: weitaus besser، bei Weitem der Beste، mit Abstand das beste Hotel، ungleich besser.',
      'صفت‌های اسم‌شدهٔ درجه‌دار: die Meisten، der Älteste، die Jüngeren.',
    ],
    ex: [
      ['Wir danken Ihnen aufs Herzlichste.', 'از شما صمیمانه‌ترین سپاس را داریم.'],
      ['Das ist die meistgelesene Zeitung des Landes.', 'این پرخواننده‌ترین روزنامهٔ کشور است.'],
      ['Er war weitaus besser als alle anderen.', 'او بسیار بهتر از بقیه بود.'],
      ['Wir lösen das Problem bestmöglich.', 'مشکل را به بهترین شکل ممکن حل می‌کنیم.'],
    ],
  },
];

/** ─────────────────────────── ۳) Partizip als Adjektiv ─────────────────────────── */
const PARTIZ: AdjLesson[] = [
  {
    level: 'A2', title: 'Partizip II به‌عنوان صفت (وضعیت)',
    points: [
      'بسیاری از Partizip IIها مثل صفت کار می‌کنند و حالت یک شیء یا شخص را می‌گویند: geöffnet، geschlossen، verheiratet، müde، gelangweilt.',
      'قبل از اسم پایانهٔ صفت می‌گیرند: ein verloren[es] Handy، gekocht[e] Eier، die geschlossen[e] Tür.',
    ],
    ex: [
      ['Das Geschäft ist bis 20 Uhr geöffnet.', 'مغازه تا ساعت ۲۰ باز است.'],
      ['Sie ist verheiratet.', 'او متأهل است.'],
      ['Ich habe ein verloren[es] Handy gefunden.', 'من یک موبایل گم‌شده پیدا کردم.'],
      ['Zum Frühstück esse ich gekocht[e] Eier.', 'برای صبحانه تخم‌مرغ آب‌پز می‌خورم.'],
    ],
  },
  {
    level: 'B1', title: 'Partizip I و Partizip II قبل از اسم',
    points: [
      'Partizip I = مصدر + d (lachen → lachend، laufen → laufend). معنی: فعال و همزمان — «در حال انجام».',
      'Partizip II قبل از اسم: معمولاً مجهول/انجام‌شده (das gekauft[e] Auto = ماشینی که خریده شده) یا در افعال حرکتی/تغییر حالت معنی فعال دارد (der gestiegen[e] Preis).',
      'هر دو مثل صفت صرف می‌شوند: das spielend[e] Kind، fließend[es] Wasser، die kommend[e] Woche.',
    ],
    table: {
      head: ['Partizip I (فعال، همزمان)', 'Partizip II (انجام‌شده)'],
      rows: [
        ['der lesend[e] Mann', 'das gelesen[e] Buch'],
        ['das spielend[e] Kind', 'die gelungen[e] Party'],
        ['fließend[es] Wasser', 'das reparier[te] Auto'],
      ],
    },
    ex: [
      ['Das spielend[e] Kind lacht.', 'کودکی که بازی می‌کند می‌خندد.'],
      ['In der kommend[en] Woche haben wir Prüfungen.', 'هفتهٔ آینده امتحان داریم.'],
      ['Das reparier[te] Auto steht vor der Tür.', 'ماشین تعمیرشده جلوی در است.'],
    ],
  },
  {
    level: 'B2', title: 'zu + Partizip I، -end یا -t؟',
    points: [
      'zu + Partizip I (Gerundivum) = مجهول + «باید/می‌شود»: die zu lösend[e] Aufgabe = تکلیفی که باید حل شود.',
      'صفتِ -end علت حس را می‌گوید، Partizip II حس کسی را: Der Film ist spannend (فیلم هیجان‌انگیز است). Ich bin gespannt (من مشتاقم).',
      'جفت‌های مهم: spannend/gespannt، interessant/interessiert، überraschend/überrascht، begeisternd/begeistert، anstrengend/angestrengt.',
    ],
    ex: [
      ['Die zu lösend[e] Aufgabe ist schwierig.', 'تکلیفی که باید حل شود دشوار است.'],
      ['Der Film war spannend.', 'فیلم هیجان‌انگیز بود.'],
      ['Ich bin sehr gespannt auf das Ergebnis.', 'من خیلی مشتاق نتیجه‌ام.'],
      ['Wir sind überrascht, dass du kommst.', 'ما متعجبیم که می‌آیی.'],
    ],
  },
  {
    level: 'C1', title: 'صفت‌فعلیِ گسترده (erweitertes Partizipialattribut)',
    points: [
      'همهٔ اجزای اضافی بین آرتیکل و Partizip قرار می‌گیرند و Partizip با پایانه آخرِ عبارت می‌آید: der seit Jahren in Wien leb[ende] Autor.',
      'معادل جملهٔ موصولی: der Autor, der seit Jahren in Wien lebt.',
      'با Partizip II: das von der Regierung beschlossen[e] Gesetz = das Gesetz, das von der Regierung beschlossen wurde.',
      'افعال لازم با sein: der vor einer Woche abgereist[e] Gast، die in Berlin geboren[e] Autorin.',
    ],
    ex: [
      ['Der seit Jahren in Wien leb[ende] Autor schreibt einen Roman.', 'نویسنده‌ای که سال‌هاست در وین زندگی می‌کند رمان می‌نویسد.'],
      ['Das von der Regierung beschlossen[e] Gesetz tritt morgen in Kraft.', 'قانونی که دولت تصویب کرده فردا اجرا می‌شود.'],
      ['Die in Berlin geboren[e] Autorin gewann den Preis.', 'نویسندهٔ متولد برلین جایزه را برد.'],
    ],
  },
  {
    level: 'C2', title: 'سبک اداری و علمی، اسم‌شدن',
    points: [
      'ساخت‌های چندلایه در زبان رسمی/حقوقی/علمی: die am 1. Januar in Kraft getret[ene] Regelung.',
      'zu + Partizip I با گسترش: die im Rahmen des Projekts zu erarbeit[enden] Richtlinien.',
      'در گفتار روزمره به‌جای این ساخت‌ها جملهٔ موصولی می‌آید؛ در نوشتار رسمی خود ساخت گسترده.',
      'اسم‌شدن: der Vorsitzend[e]، die Reisend[en]، der Angestellt[e]، das Gesagt[e]، die Betroffen[en].',
    ],
    ex: [
      ['Die am 1. Januar in Kraft getret[ene] Regelung gilt für alle.', 'مقرراتی که اول ژانویه اجرایی شد برای همه معتبر است.'],
      ['Die im Rahmen des Projekts zu erarbeit[enden] Richtlinien liegen vor.', 'رهنمودهایی که باید در چارچوب پروژه تدوین شوند آماده‌اند.'],
      ['Die Reisend[en] warten am Gleis.', 'مسافران کنار ریل منتظرند.'],
    ],
  },
];

/** ─────────────────────────── ۴) صفت + حرف اضافه ─────────────────────────── */
const PRAEP: AdjLesson[] = [
  {
    level: 'A2', title: 'نخستین ترکیب‌ها',
    points: [
      'بعضی صفت‌ها همیشه با یک حرف اضافهٔ مشخص می‌آیند؛ حرف اضافه را باید همراه صفت یاد گرفت، همراه حالتش.',
      'پرکاربردترین‌ها در A2: zufrieden mit (+D)، interessiert an (+D)، gespannt auf (+A)، verliebt in (+A)، verheiratet mit (+D)، freundlich zu (+D)، wichtig für (+A)، gut in (+D).',
    ],
    table: {
      head: ['صفت + حرف اضافه', 'حالت', 'مثال'],
      rows: [
        ['zufrieden mit', 'Dativ', 'Ich bin zufrieden mit meiner Arbeit.'],
        ['interessiert an', 'Dativ', 'Er ist interessiert an Musik.'],
        ['gespannt auf', 'Akkusativ', 'Wir sind gespannt auf das Ergebnis.'],
        ['verliebt in', 'Akkusativ', 'Sie ist in ihn verliebt.'],
        ['gut in', 'Dativ', 'Ich bin gut in Mathe.'],
      ],
    },
    ex: [
      ['Sie ist verheiratet mit einem Arzt.', 'او با یک پزشک ازدواج کرده است.'],
      ['Das ist wichtig für mich.', 'این برای من مهم است.'],
    ],
  },
  {
    level: 'B1', title: 'احساسات و وابستگی‌ها',
    points: [
      'احساسات: stolz auf (+A)، traurig über (+A)، eifersüchtig auf (+A)، neugierig auf (+A)، enttäuscht von (شخص +D) / über (چیز +A).',
      'وابستگی و مسئولیت: abhängig von (+D)، verantwortlich für (+A)، angewiesen auf (+A)، schuld an (+D)، fertig mit (+D).',
      'ویژگی‌ها: berühmt für (+A)، typisch für (+A)، geeignet für (+A)، beliebt bei (+D).',
      'سؤال: برای شخص «Auf wen?» و برای چیز «Worauf?» — Worauf bist du stolz? Auf wen bist du stolz?',
    ],
    ex: [
      ['Ich bin stolz auf dich.', 'من به تو افتخار می‌کنم.'],
      ['Das Kind ist abhängig von seinen Eltern.', 'کودک به والدینش وابسته است.'],
      ['Ich bin von dir enttäuscht.', 'من از تو ناامید شدم.'],
      ['Wien ist berühmt für seine Musik.', 'وین به موسیقی‌اش مشهور است.'],
    ],
  },
  {
    level: 'B2', title: 'ترکیب‌های رسمی‌تر و da(r)- + جملهٔ فرعی',
    points: [
      'ترکیب‌های مهم B2: überzeugt von (+D)، süchtig nach (+D)، allergisch gegen (+A)، offen für (+A)، zuständig für (+A)، reich an (+D)، skeptisch gegenüber (+D)، fähig zu (+D)، gewöhnt an (+A).',
      'اگر بعد از صفت یک جمله بیاید، da(r)- + حرف اضافه می‌آید: Ich bin stolz darauf, dass du gewonnen hast.',
      'با شخص: Ich bin stolz auf dich. با جمله: Ich bin stolz darauf, dass … / darauf, … zu + Infinitiv.',
    ],
    ex: [
      ['Sie ist allergisch gegen Katzen.', 'او به گربه آلرژی دارد.'],
      ['Die Region ist reich an Bodenschätzen.', 'این منطقه از نظر منابع زیرزمینی غنی است.'],
      ['Ich bin stolz darauf, dass du gewonnen hast.', 'به این افتخار می‌کنم که تو برنده شدی.'],
    ],
  },
  {
    level: 'C1', title: 'ترکیب‌های تخصصی',
    points: [
      'versessen auf (+A)، erpicht auf (+A)، vertieft in (+A)، verwickelt in (+A)، befreundet mit (+D)، verwandt mit (+D)، konfrontiert mit (+D).',
      'کلیدواژه‌های متن‌های تحلیلی: kennzeichnend für (+A)، ausschlaggebend für (+A)، maßgeblich für (+A)، förderlich für (+A)، bezogen auf (+A).',
      'بسیاری از این ترکیب‌ها در Schreiben و Lesen B2/C1 ظاهر می‌شوند؛ جملهٔ کامل بسازید و یاد بگیرید.',
    ],
    ex: [
      ['Er ist versessen auf Fußball.', 'او عاشق فوتبال است.'],
      ['Sie ist in ihre Arbeit vertieft.', 'او غرق کارش است.'],
      ['Diese Entscheidung ist ausschlaggebend für den Erfolg.', 'این تصمیم برای موفقیت تعیین‌کننده است.'],
    ],
  },
  {
    level: 'C2', title: 'ترکیب‌های ادبی و تخصصی',
    points: [
      'gefeit gegen (+A)، resistent gegen (+A)، anfällig für (+A)، unempfänglich für (+A)، bewandert in (+D)، versiert in (+D)، beschlagen in (+D).',
      'geprägt von (+D)، ausgerichtet auf (+A)، abgestimmt auf (+A)، behaftet mit (+D)، belastet mit (+D)، verpflichtet zu (+D).',
      'توجه به تفاوت ظریف: anfällig für = مستعد ابتلا؛ resistent gegen = مقاوم در برابر؛ gefeit gegen = مصون از (گفتار ادبی).',
    ],
    ex: [
      ['Er ist in Rechtsfragen bewandert.', 'او در مسائل حقوقی ورزیده است.'],
      ['Die Bakterien sind resistent gegen Antibiotika.', 'باکتری‌ها در برابر آنتی‌بیوتیک مقاوم‌اند.'],
      ['Die Stadt ist von ihrer Geschichte geprägt.', 'شهر از تاریخش نشان دارد.'],
    ],
  },
];

/** ─────────────────────────── ۵) صفت + حالت (Rektion) ─────────────────────────── */
const KASUS: AdjLesson[] = [
  {
    level: 'A2', title: 'احساس و ارزیابی با Dativ',
    points: [
      'برای حس‌های بدنی و ارزیابی شخصی، کسی که حس می‌کند در حالت Dativ می‌آید: Mir ist kalt. Dir ist schlecht. Das ist mir egal.',
      'لباس و اندازه: Der Pullover ist mir zu klein. Das Kleid steht dir gut.',
      'کلمهٔ مهم: mir، dir، ihm، ihr، uns، euch، ihnen — نه mich / dich!',
    ],
    ex: [
      ['Mir ist kalt.', 'من سردم است.'],
      ['Das ist mir egal.', 'برایم مهم نیست.'],
      ['Der Pullover ist mir zu klein.', 'این پلیور برایم کوچک است.'],
      ['Ist es dir recht?', 'برایت خوب است؟'],
    ],
  },
  {
    level: 'B1', title: 'صفت‌های Dativ و صفت‌های Akkusativ',
    points: [
      'با Dativ: ähnlich، bekannt، fremd، nahe، treu، dankbar، behilflich، gleich.',
      'با Akkusativ: gewohnt، leid، los، satt، wert (+ گاهی Genitiv): Ich bin den Lärm gewohnt. Ich bin es leid. Wir sind den Streit endlich los.',
      'نکته: ähnlich بدون حرف اضافه: Du bist mir ähnlich (نه «ähnlich wie» به معنی Rektion).',
    ],
    table: {
      head: ['Dativ', 'Akkusativ'],
      rows: [
        ['ähnlich, bekannt, fremd', 'gewohnt, leid, los, satt'],
        ['dankbar, treu, behilflich', 'wert (Das ist die Mühe wert)'],
      ],
    },
    ex: [
      ['Das Gesicht ist mir bekannt.', 'این چهره برایم آشناست.'],
      ['Du bist deinem Vater sehr ähnlich.', 'تو خیلی شبیه پدرت هستی.'],
      ['Ich bin den Lärm gewohnt.', 'به سر و صدا عادت دارم.'],
      ['Ich bin es leid, immer zu warten.', 'از انتظار کشیدن همیشگی خسته شده‌ام.'],
    ],
  },
  {
    level: 'B2', title: 'صفت‌های Dativ در زبان نوشتاری',
    points: [
      'با Dativ: nützlich، schädlich، peinlich، bewusst (mir bewusst)، verständlich، gewachsen، ebenbürtig، gleichgültig، angemessen، förderlich.',
      'مثال: Rauchen ist der Gesundheit schädlich. Er ist der Aufgabe nicht gewachsen. Die Lösung ist dem Problem angemessen.',
      'بیشتر این صفت‌ها با «mir / ihm / ihr …» برای شخص و با اسم (der Gesundheit، dem Problem) برای چیز می‌آیند.',
    ],
    ex: [
      ['Das ist mir nicht bewusst gewesen.', 'من متوجه این موضوع نبودم.'],
      ['Rauchen ist der Gesundheit schädlich.', 'سیگار برای سلامت مضر است.'],
      ['Er ist der Aufgabe nicht gewachsen.', 'او از پس این وظیفه برنمی‌آید.'],
    ],
  },
  {
    level: 'C1', title: 'صفت‌های Genitiv',
    points: [
      'صفت‌هایی که Genitiv می‌خواهند (زبان رسمی): bewusst، sicher، gewiss، mächtig، würdig، schuldig، verdächtig، überdrüssig، kundig، bedürftig.',
      'Ich bin mir meines Fehlers bewusst. Er ist des Diebstahls verdächtig. Sie ist der deutschen Sprache mächtig.',
      'wert می‌تواند Genitiv یا Akkusativ بگیرد: Das ist der Mühe wert / die Mühe wert.',
      'در گفتار روزمره معمولاً به‌جای آن‌ها ساخت با حرف اضافه می‌آید: sich sicher sein bei، bewusst sein + dass.',
    ],
    ex: [
      ['Ich bin mir meines Fehlers bewusst.', 'من از اشتباهم آگاهم.'],
      ['Er ist des Betrugs verdächtig.', 'او مظنون به کلاهبرداری است.'],
      ['Sie ist der deutschen Sprache mächtig.', 'او بر زبان آلمانی مسلط است.'],
      ['Das ist der Mühe nicht wert.', 'ارزش زحمتش را ندارد.'],
    ],
  },
  {
    level: 'C2', title: 'Dativ و Genitiv رسمی و عبارت‌های ثابت',
    points: [
      'Dativ رسمی: dem Gesetz zuwider، der Gesundheit abträglich، dem Anlass angemessen، der Sache dienlich، den Umständen entsprechend، dem Tode nahe.',
      'Genitiv ادبی: sich einer Sache gewiss sein، sich des Risikos bewusst sein، des Lebens überdrüssig.',
      'بسیاری از این‌ها عبارت ثابت‌اند و در نامه‌های رسمی، حقوقی و ادبی دیده می‌شوند؛ برای Schreiben C1/C2 مفیدند.',
    ],
    ex: [
      ['Es geht ihm den Umständen entsprechend gut.', 'با توجه به شرایط حالش خوب است.'],
      ['Dieses Vorgehen ist dem Gesetz zuwider.', 'این رویه برخلاف قانون است.'],
      ['Er ist sich seines Erfolgs gewiss.', 'او از موفقیتش مطمئن است.'],
    ],
  },
];

/** ─────────────────────────── ۶) صفت اسم‌شده ─────────────────────────── */
const NOMIN: AdjLesson[] = [
  {
    level: 'A2', title: 'شخص‌ها: der Deutsche، die Kranke',
    points: [
      'صفت می‌تواند اسم شود: بزرگ نوشته می‌شود و پایانه‌اش مثل صفت است (بسته به آرتیکل).',
      'بعد از der/die/das: der Deutsch[e]، die Deutsch[e]، die Deutsch[en]. بعد از ein: ein Deutsch[er]، eine Deutsch[e].',
      'همین قاعده برای der / die Kranke، Bekannte، Alte و das Beste.',
    ],
    ex: [
      ['Dort wohnt ein Deutsch[er].', 'آنجا یک آلمانی زندگی می‌کند.'],
      ['Die Krank[e] liegt im Bett.', 'بیمار (زن) در تخت است.'],
      ['Ich besuche einen Bekannt[en] in Graz.', 'من در گراتس به دیدن یک آشنا می‌روم.'],
      ['Ich wünsche dir das Best[e].', 'برایت بهترین‌ها را آرزو می‌کنم.'],
    ],
  },
  {
    level: 'B1', title: 'etwas / nichts / viel / wenig / alles + صفت',
    points: [
      'بعد از etwas، nichts، viel، wenig صفت بزرگ نوشته می‌شود و -es می‌گیرد: etwas Neu[es]، nichts Besonder[es].',
      'بعد از alles پایانه -e است: alles Gut[e]، alles Neu[e].',
      'در Dativ: mit etwas Neu[em]، von nichts Besonder[em].',
    ],
    ex: [
      ['Hast du etwas Neu[es] gehört?', 'خبر تازه‌ای شنیدی؟'],
      ['Es gibt nichts Besonder[es].', 'چیز خاصی نیست.'],
      ['Ich wünsche dir alles Gut[e].', 'برایت همهٔ خوبی‌ها را آرزو می‌کنم.'],
      ['Wir fangen mit etwas Leicht[em] an.', 'با چیز آسانی شروع می‌کنیم.'],
    ],
  },
  {
    level: 'B2', title: 'اسم‌های ساخته‌شده از Partizip و صفت‌های درجه‌دار',
    points: [
      'Beamte، Angestellte، Abgeordnete، Jugendliche، Vorsitzende، Reisende مثل صفت صرف می‌شوند: der Angestellt[e] / ein Angestellt[er]، die Angestellt[en].',
      'Dativ: dem Angestellt[en]. Genitiv: des Angestellt[en].',
      'Superlative و Komparative اسم‌شده: das Wichtigst[e]، die Älter[en]، das Gleich[e].',
      'عبارت‌های ثابت: im Allgemein[en]، im Besonder[en]، im Wesentlich[en].',
    ],
    ex: [
      ['Ich spreche mit einem Angestellt[en] der Bank.', 'با یک کارمند بانک صحبت می‌کنم.'],
      ['Das Wichtigst[e] zuerst!', 'مهم‌ترین چیز اول!'],
      ['Im Allgemein[en] ist das richtig.', 'به‌طور کلی درست است.'],
    ],
  },
  {
    level: 'C1', title: 'مفاهیم انتزاعی و عبارت‌های ثابت',
    points: [
      'das + صفت برای مفاهیم انتزاعی: das Schön[e]، das Wesentlich[e]، das Unbekannt[e].',
      'زبان‌ها: auf Deutsch، im Deutsch[en]، ins Englisch[e] übersetzen.',
      'عبارت‌های ثابت: im Großen und Ganzen، aufs Neu[e]، von Neu[em]، im Einzelnen، im Voraus.',
      'اطلاعات: Näher[es] erfahren Sie per Post. Weiter[es] folgt.',
    ],
    ex: [
      ['Im Groß[en] und Ganzen bin ich zufrieden.', 'روی‌هم‌رفته راضی‌ام.'],
      ['Ich übersetze den Text ins Englisch[e].', 'متن را به انگلیسی ترجمه می‌کنم.'],
      ['Wir fangen aufs Neu[e] an.', 'دوباره از نو شروع می‌کنیم.'],
      ['Näher[es] erfahren Sie per Post.', 'جزئیات را از طریق پست می‌دانید.'],
    ],
  },
  {
    level: 'C2', title: 'سبک و ظرافت‌های زبانی',
    points: [
      'اسم‌های ساخته‌شده از Partizip در زبان رسمی/رسانه‌ای: die Betroffen[en]، die Verstorben[en]، die Hinterbliebenen، Geflüchtete، Studierende.',
      'das Ganze، das Übrige، das Vorherige، das Vorangegangene — در متن‌های رسمی برای ارجاع.',
      'ساخت‌های ثابت: das Für und Wider، das Hin und Her، das Auf und Ab.',
    ],
    ex: [
      ['Wir gedenken der Verstorben[en].', 'ما یاد درگذشتگان را گرامی می‌داریم.'],
      ['Die Betroffen[en] wurden informiert.', 'آسیب‌دیدگان مطلع شدند.'],
      ['Das Übrig[e] schicke ich dir morgen.', 'بقیه را فردا برایت می‌فرستم.'],
    ],
  },
];

/** ─────────────────────────── ۷) ساخت صفت ─────────────────────────── */
const WORTB: AdjLesson[] = [
  {
    level: 'A2', title: 'un-، -ig، -lich، -los',
    points: [
      'un- معنی را برعکس می‌کند: freundlich → unfreundlich، möglich → unmöglich، wichtig → unwichtig.',
      '-ig و -lich از اسم صفت می‌سازند: Sonne → sonnig، Wind → windig، Hunger → hungrig، Freund → freundlich، Glück → glücklich.',
      '-los یعنی «بدون»: arbeitslos، farblos، sinnlos.',
    ],
    ex: [
      ['Das ist unmöglich.', 'این غیرممکن است.'],
      ['Heute ist es sonnig.', 'امروز آفتابی است.'],
      ['Er ist arbeitslos.', 'او بیکار است.'],
    ],
  },
  {
    level: 'B1', title: '-bar، -sam، -haft، -frei، -reich، -voll، -isch',
    points: [
      '-bar از فعل «قابل» می‌سازد: essbar، trinkbar، machbar، sichtbar، lesbar.',
      '-sam: sparsam، achtsam، aufmerksam، schweigsam. -haft: fehlerhaft، zweifelhaft، glaubhaft، lebhaft.',
      '-frei = بدون، -reich = پُر از، -voll = پُر از: zuckerfrei، erfolgreich، sinnvoll؛ -arm = کم از: fettarm.',
      '-isch: typisch، politisch، kindisch.',
    ],
    ex: [
      ['Das Wasser ist trinkbar.', 'آب آشامیدنی است.'],
      ['Er ist sehr sparsam.', 'او خیلی صرفه‌جوست.'],
      ['Das Getränk ist zuckerfrei.', 'نوشیدنی بدون شکر است.'],
      ['Sie ist sehr erfolgreich.', 'او بسیار موفق است.'],
    ],
  },
  {
    level: 'B2', title: '-fähig، -mäßig، -wert، -würdig، -bewusst، -freundlich',
    points: [
      '-fähig = توانا: lernfähig، leistungsfähig. -wert = ارزشمند برای: sehenswert، lesenswert. -würdig = شایستهٔ: glaubwürdig، vertrauenswürdig.',
      '-mäßig = مطابق: regelmäßig، planmäßig. -bedürftig = نیازمند: hilfsbedürftig.',
      'ترکیب‌های رایج امروزی: umweltbewusst، umweltfreundlich، benutzerfreundlich، zeitintensiv، kundenorientiert، wetterabhängig.',
    ],
    ex: [
      ['Der Film ist sehenswert.', 'فیلم ارزش دیدن دارد.'],
      ['Er ist sehr glaubwürdig.', 'او خیلی قابل‌اعتماد است.'],
      ['Sie trainiert regelmäßig.', 'او منظم تمرین می‌کند.'],
      ['Das Projekt ist zeitintensiv.', 'این پروژه زمان‌بر است.'],
    ],
  },
  {
    level: 'C1', title: 'پیشوندها و پسوندهای بین‌المللی',
    points: [
      'پسوندهای لاتینی: -al/-ell (formal، kulturell)، -iv (aktiv)، -ös (nervös)، -ant/-ent (tolerant، intelligent)، -abel (flexibel).',
      'پیشوندها: hyper- (بیش‌از‌حد)، ultra-، anti-، pro-، inter-، multi-، semi-، nicht-: hypermodern، ultraschnell، antiautoritär، multikulturell، interkulturell، nichtöffentlich.',
      'ترکیب با Partizip: hochqualifiziert، weitreichend، schwerwiegend، altbekannt.',
    ],
    ex: [
      ['Die Stadt ist multikulturell.', 'شهر چندفرهنگی است.'],
      ['Das Team besteht aus hochqualifizierten Fachleuten.', 'تیم از متخصصان بسیار ماهر تشکیل شده است.'],
      ['Die Sitzung ist nichtöffentlich.', 'جلسه غیرعلنی است.'],
    ],
  },
  {
    level: 'C2', title: 'ترکیب‌های تشدیدکننده و تفاوت‌های ظریف',
    points: [
      'ترکیب با اسم برای تشدید (Verstärkung): steinreich، eiskalt، hundemüde، kinderleicht، nagelneu، pechschwarz، schneeweiß، bettelarm، blitzschnell.',
      'تفاوت پسوندها: kindlich (مثبت، مثل کودک) ≠ kindisch (منفی، بچگانه)؛ künstlich (مصنوعی) ≠ künstlerisch (هنری).',
      'glaubwürdig (شخص/منبع قابل‌اعتماد) ≠ glaubhaft (اظهار قابل‌باور) ≠ gläubig (متدین).',
    ],
    ex: [
      ['Die Aufgabe ist kinderleicht.', 'تکلیف خیلی آسان است.'],
      ['Du benimmst dich kindisch.', 'تو بچگانه رفتار می‌کنی.'],
      ['Der Zeuge wirkt glaubwürdig.', 'شاهد قابل‌اعتماد به نظر می‌رسد.'],
    ],
  },
];

/** ─────────────────────────── ۸) قید و تشدیدکننده‌ها ─────────────────────────── */
const ADV: AdjLesson[] = [
  {
    level: 'A1', title: 'صفت یا قید؟ sehr، zu، gern',
    points: [
      'صفتی که بعد از فعل می‌آید، قید هم هست و تغییر نمی‌کند: Er singt gut. Das Essen ist gut.',
      'sehr + صفت = «خیلی»: sehr gut، sehr teuer. zu + صفت = «زیادی»: zu teuer، zu spät.',
      'gern = دوست داشتن (با فعل): Ich esse gern Fisch.',
    ],
    ex: [
      ['Sie singt gut.', 'او خوب می‌خواند.'],
      ['Das Essen ist sehr gut.', 'غذا خیلی خوب است.'],
      ['Der Kaffee ist zu heiß.', 'قهوه زیادی داغ است.'],
    ],
  },
  {
    level: 'A2', title: 'viel یا sehr؟ genug، ziemlich، ganz',
    points: [
      'sehr با حالت اصلی صفت: sehr gut. viel با Komparativ: viel besser (نه «sehr besser»).',
      'genug بعد از صفت می‌آید: Das ist nicht gut genug. groß genug.',
      'ziemlich، ganz، total و ein bisschen سطح را تنظیم می‌کنند: ziemlich schwer، ganz gut، ein bisschen müde.',
      'gar nicht / überhaupt nicht = اصلاً نه.',
    ],
    ex: [
      ['Ich finde den Film viel besser als das Buch.', 'فیلم را خیلی بهتر از کتاب می‌دانم.'],
      ['Das ist nicht gut genug.', 'این به اندازهٔ کافی خوب نیست.'],
      ['Ich habe gar keine Zeit.', 'اصلاً وقت ندارم.'],
    ],
    warn: 'غلط رایج: «sehr besser». درست: viel besser.',
  },
  {
    level: 'B1', title: 'zu … um zu، genug … um zu، so … dass',
    points: [
      'zu + صفت …, um … zu + Infinitiv: Es ist zu kalt, um draußen zu sitzen.',
      'صفت + genug …, um … zu: Er ist alt genug, um allein zu reisen.',
      'so + صفت …, dass …: Es war so heiß, dass wir nicht schlafen konnten.',
      'مقیاس شدت: relativ، ziemlich، recht، besonders، absolut، völlig، extrem، kaum، überhaupt nicht.',
    ],
    ex: [
      ['Es ist zu kalt, um draußen zu sitzen.', 'آن‌قدر سرد است که نمی‌شود بیرون نشست.'],
      ['Er ist alt genug, um allein zu reisen.', 'او آن‌قدر بزرگ است که تنها سفر کند.'],
      ['Es war so heiß, dass wir nicht schlafen konnten.', 'آن‌قدر گرم بود که نتوانستیم بخوابیم.'],
    ],
  },
  {
    level: 'B2', title: 'تشدیدکننده‌ها، تضعیف‌کننده‌ها، -erweise',
    points: [
      'تشدید: äußerst، höchst، überaus، ausgesprochen، ungemein، außerordentlich.',
      'تضعیف: einigermaßen، halbwegs، relativ، annähernd، nahezu، kaum.',
      'تأیید و نفی: durchaus (کاملاً ممکن)، keineswegs، keinesfalls (به‌هیچ‌وجه).',
      '-erweise نظر گوینده دربارهٔ کل جمله است: Glücklicherweise hat niemand sich verletzt. Normalerweise، möglicherweise، beispielsweise.',
    ],
    ex: [
      ['Das Konzert war äußerst beeindruckend.', 'کنسرت فوق‌العاده تأثیرگذار بود.'],
      ['Der Plan ist halbwegs realistisch.', 'نقشه تا حدی واقع‌بینانه است.'],
      ['Glücklicherweise hat sich niemand verletzt.', 'خوشبختانه کسی آسیب ندید.'],
    ],
  },
  {
    level: 'C1', title: 'ظرافت‌های سبکی: wesentlich، geradezu، nicht eben',
    points: [
      'wesentlich، erheblich، weit، bei Weitem، ungleich + Komparativ: wesentlich besser، bei Weitem nicht so gut.',
      'geradezu = «تقریباً، حتی»: geradezu übertrieben. allzu = بسیار زیاد (منفی): allzu früh.',
      'ذره‌گویی (Litotes) با نفی دوتایی: nicht unwichtig = کاملاً مهم؛ nicht eben billig = نسبتاً گران؛ nicht schlecht = خوب.',
    ],
    ex: [
      ['Die Lage ist wesentlich besser als gestern.', 'وضع بسیار بهتر از دیروز است.'],
      ['Diese Frage ist nicht unwichtig.', 'این پرسش بی‌اهمیت نیست (یعنی مهم است).'],
      ['Er hat bei Weitem nicht so viel Erfahrung.', 'او به‌هیچ‌وجه این‌قدر تجربه ندارد.'],
    ],
  },
  {
    level: 'C2', title: 'قیدهای جمله‌ای و ظرافت‌های رسمی',
    points: [
      'قیدهای ارزش‌گذار: bezeichnenderweise، erstaunlicherweise، bedauerlicherweise، notgedrungen، ausnahmsweise.',
      'مقایسه‌ای: vergleichsweise، verhältnismäßig، ungleich، zusehends، zunehmend، mitunter، mitnichten.',
      'این قیدها در Schreiben و Sprechen C1/C2 سطح زبان را بالا می‌برند.',
    ],
    ex: [
      ['Bezeichnenderweise hat er seine Fehler nie zugegeben.', 'جالب اینکه او هیچ‌وقت اشتباهش را نپذیرفت.'],
      ['Die Lage wird zusehends schwieriger.', 'وضعیت کم‌کم دشوارتر می‌شود.'],
      ['Das ist mitnichten der Fall.', 'به‌هیچ‌وجه چنین نیست.'],
    ],
  },
];

/** ─────────────────────────── ۹) صفت‌های مقداری و عددی ─────────────────────────── */
const ZAHL: AdjLesson[] = [
  {
    level: 'A2', title: 'viele، viel، wenig، alle، ein paar',
    points: [
      'viele + جمع (قابل‌شمارش): viele Freunde. viel + مفرد (غیرقابل‌شمارش، بدون پایانه): viel Zeit، viel Geld.',
      'ein paar همیشه بدون پایانه: ein paar Freunde. mehr و weniger هم بدون پایانه: mehr Geld، weniger Zeit.',
      'alle + جمع: alle Kinder. alles = همه چیز.',
    ],
    ex: [
      ['Ich habe viele Freunde.', 'من دوستان زیادی دارم.'],
      ['Ich habe nicht viel Zeit.', 'وقت زیادی ندارم.'],
      ['Ich trinke nur wenig Wasser.', 'فقط کم آب می‌نوشم.'],
    ],
  },
  {
    level: 'B1', title: 'پایانهٔ صفت بعد از مقدارنما',
    points: [
      'بعد از viele، wenige، einige، mehrere، ein paar، andere صفت پایانهٔ قوی می‌گیرد: viele nett[e] Leute، einige alt[e] Freunde.',
      'بعد از alle، beide صفت -en می‌گیرد: alle nett[en] Leute، beide klein[en] Kinder.',
      'در Dativ جمع همه -en: mit vielen nett[en] Leuten.',
    ],
    ex: [
      ['Ich habe viele nett[e] Kollegen.', 'من همکاران مهربان زیادی دارم.'],
      ['Alle nett[en] Kollegen kamen.', 'همهٔ همکاران مهربان آمدند.'],
      ['Wir haben ein paar neu[e] Ideen.', 'چند ایدهٔ جدید داریم.'],
    ],
  },
  {
    level: 'B2', title: 'zahlreiche، verschiedene، etliche، sämtliche + Genitiv جمع',
    points: [
      'zahlreiche، verschiedene، etliche، manche مثل viele عمل می‌کنند: zahlreiche bekannt[e] Künstler، manche jung[e] Leute.',
      'sämtliche معمولاً مثل alle: sämtliche alt[en] Unterlagen (شکل موازی -e هم دیده می‌شود).',
      'Genitiv جمع بعد از مقدارنما: die Meinung vieler jung[er] Menschen.',
    ],
    ex: [
      ['Zahlreiche bekannt[e] Künstler waren da.', 'هنرمندان مشهور بسیاری آنجا بودند.'],
      ['Mit einigen wichtig[en] Kunden sprach er.', 'او با چند مشتری مهم صحبت کرد.'],
      ['Die Meinung vieler jung[er] Menschen ist wichtig.', 'نظر بسیاری از جوانان مهم است.'],
    ],
  },
  {
    level: 'C1', title: 'عدد ترتیبی، jeder، -erlei، halb',
    points: [
      'ترتیب: ترتیبی قبل از اصلی: die ersten drei Wochen، die letzten zwei Jahre (نه «die drei ersten»).',
      'jeder مثل آرتیکل معین: jeder neu[e] Tag، jeden neu[en] Tag.',
      '-erlei: zweierlei، allerlei، mancherlei، vielerlei؛ -fach: zweifach، vielfach.',
      'halb و ganz: ein halb[es] Jahr، ein ganz[er] Tag.',
    ],
    ex: [
      ['Das waren die letzten zwei Jahre.', 'این دو سال آخر بود.'],
      ['Jeder neu[e] Mitarbeiter bekommt einen Laptop.', 'هر کارمند جدید یک لپ‌تاپ می‌گیرد.'],
      ['Es gibt zweierlei Möglichkeiten.', 'دو نوع امکان وجود دارد.'],
    ],
  },
  {
    level: 'C2', title: 'مقدارنماهای اسمی + Genitiv',
    points: [
      'eine Reihe، eine Vielzahl، eine Menge، Dutzende + Genitiv جمع با -er: eine Reihe wichtig[er] Argumente.',
      'در گفتار و گاهی در نوشتار شکل ساده‌تر Nominativ هم می‌آید (eine Reihe wichtige Argumente)؛ در متن رسمی Genitiv ترجیح دارد.',
      'die Mehrheit der Befragt[en]، die Mehrzahl der Teilnehmenden.',
    ],
    ex: [
      ['Eine Reihe wichtig[er] Argumente spricht dafür.', 'مجموعه‌ای از دلایل مهم موافق آن است.'],
      ['Die Namen aller bekannt[en] Schauspieler standen auf der Liste.', 'نام همهٔ بازیگران مشهور در فهرست بود.'],
      ['Die Mehrheit der Befragt[en] stimmte zu.', 'اکثریت پرسش‌شوندگان موافق بودند.'],
    ],
  },
];

export const ADJ_TOPICS: AdjTopic[] = [
  {
    id: 'deklin', mode: 'adj_deklin', label: 'پایانه‌های صفت', icon: '🔠',
    desc: 'Deklination: بعد از آرتیکل معین، ein-Wörter و بدون آرتیکل؛ Nom/Akk/Dat/Gen، چند صفت، صورت‌های ویژه — از A1 تا C2',
    aiFocus: 'Adjektivdeklination (Endungen nach bestimmtem Artikel, ein-Wörtern und ohne Artikel; Nominativ, Akkusativ, Dativ, Genitiv; mehrere Adjektive; Sonderformen wie hoch/hohe, teuer/teure, dunkel/dunkle, rosa)',
    levels: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'], lessons: DEKLIN,
  },
  {
    id: 'steig', mode: 'adj_steig', label: 'درجهٔ صفت', icon: '📈',
    desc: 'Komparation: Komparativ، Superlativ، Umlaut، بی‌قاعده‌ها، je…desto، Elativ، درجه‌ناپذیرها — از A1 تا C2',
    aiFocus: 'Steigerung der Adjektive (Positiv, Komparativ, Superlativ, Umlaut, unregelmäßige Formen, so … wie/als, je … desto, absoluter Komparativ, Elativ, nicht steigerbare Adjektive, aufs Herzlichste, bestmöglich)',
    levels: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'], lessons: STEIG,
  },
  {
    id: 'partiz', mode: 'adj_partiz', label: 'اسم‌فاعل و مفعول (Partizip)', icon: '🔁',
    desc: 'Partizip I/II به‌عنوان صفت، zu + Partizip I، صفت‌فعلیِ گسترده در زبان رسمی — از A2 تا C2',
    aiFocus: 'Partizip I und Partizip II als Adjektive (attributiv mit Endungen, spannend/gespannt, zu + Partizip I, erweiterte Partizipialattribute, Nominalstil, substantivierte Partizipien)',
    levels: ['A2', 'B1', 'B2', 'C1', 'C2'], lessons: PARTIZ,
  },
  {
    id: 'praep', mode: 'adj_praep', label: 'صفت + حرف اضافه', icon: '🔗',
    desc: 'stolz auf، abhängig von، allergisch gegen… با حالت دستوری؛ da(r)- + جمله — از A2 تا C2',
    aiFocus: 'Adjektive mit Präpositionen und ihrem Kasus (z. B. stolz auf + Akk., zufrieden mit + Dat., allergisch gegen + Akk., resistent gegen, bewandert in) sowie da(r)-Verbindungen',
    levels: ['A2', 'B1', 'B2', 'C1', 'C2'], lessons: PRAEP,
  },
  {
    id: 'kasus', mode: 'adj_kasus', label: 'صفت + حالت (Rektion)', icon: '🎯',
    desc: 'صفت‌هایی که Dativ، Akkusativ یا Genitiv می‌خواهند: mir ist kalt، ich bin es leid، der Sache bewusst — از A2 تا C2',
    aiFocus: 'Adjektive mit Kasusrektion ohne Präposition (Dativ: ähnlich, bekannt, nützlich, schädlich; Akkusativ: gewohnt, leid, los, wert; Genitiv: bewusst, sicher, mächtig, schuldig, verdächtig; mir ist kalt)',
    levels: ['A2', 'B1', 'B2', 'C1', 'C2'], lessons: KASUS,
  },
  {
    id: 'nomin', mode: 'adj_nomin', label: 'صفت اسم‌شده', icon: '🔤',
    desc: 'Nominalisierung: der Deutsche، etwas Neues، der Angestellte، das Wesentliche، im Großen und Ganzen — از A2 تا C2',
    aiFocus: 'Substantivierte Adjektive und Partizipien (der Deutsche, ein Angestellter, etwas Neues, nichts Besonderes, alles Gute, das Wesentliche, im Allgemeinen, aufs Neue, ins Englische, die Betroffenen)',
    levels: ['A2', 'B1', 'B2', 'C1', 'C2'], lessons: NOMIN,
  },
  {
    id: 'wortb', mode: 'adj_wortb', label: 'ساخت صفت (Wortbildung)', icon: '🧩',
    desc: 'un-، -ig، -lich، -bar، -sam، -fähig، -würdig، hyper-، ترکیب‌های تشدیدکننده مثل steinreich — از A2 تا C2',
    aiFocus: 'Wortbildung bei Adjektiven (Präfixe un-, miss-, hyper-, ultra-, anti-, inter-, multi-; Suffixe -ig, -lich, -isch, -los, -bar, -sam, -haft, -frei, -reich, -voll, -fähig, -mäßig, -wert, -würdig; verstärkende Komposita wie steinreich, hundemüde, kinderleicht; Bedeutungsunterschiede kindlich/kindisch, glaubhaft/glaubwürdig)',
    levels: ['A2', 'B1', 'B2', 'C1', 'C2'], lessons: WORTB,
  },
  {
    id: 'adv', mode: 'adj_adv', label: 'قید و تشدیدکننده‌ها', icon: '🎚️',
    desc: 'Adjektiv/Adverb، sehr/viel/zu/genug، zu…um zu، äußerst، nicht unwichtig، Satzadverbien — از A1 تا C2',
    aiFocus: 'Adjektiv und Adverb, Gradpartikeln und Intensivierer (sehr, viel, zu, genug, ziemlich, relativ, äußerst, höchst, kaum, durchaus, keineswegs), zu … um zu, so … dass, Satzadverbien auf -erweise, Litotes (nicht unwichtig), vergleichsweise, zusehends, mitunter',
    levels: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'], lessons: ADV,
  },
  {
    id: 'zahl', mode: 'adj_zahl', label: 'صفت‌های مقداری و عددی', icon: '🔢',
    desc: 'viele، einige، alle، beide، zahlreiche، sämtliche، die ersten drei، eine Reihe wichtiger … — از A2 تا C2',
    aiFocus: 'Mengen- und Zahladjektive und ihre Endungen (viel/viele, wenig/wenige, einige, mehrere, ein paar, alle, beide, zahlreiche, verschiedene, sämtliche, jeder, halb, zweierlei, Ordinalzahlen vor Kardinalzahlen, Genitiv Plural nach Mengenangaben wie eine Reihe wichtiger Argumente)',
    levels: ['A2', 'B1', 'B2', 'C1', 'C2'], lessons: ZAHL,
  },
];

export const ADJ_BY_MODE: Record<string, AdjTopic> = Object.fromEntries(ADJ_TOPICS.map(t => [t.mode, t]));
export const ADJ_MODES: AdjMode[] = ADJ_TOPICS.map(t => t.mode);
export const isAdjMode = (m: string | null | undefined): m is AdjMode => !!m && m in ADJ_BY_MODE;
