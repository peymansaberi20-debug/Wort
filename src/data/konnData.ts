/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * konnData.ts — آموزش حروف ربط (Konnektoren) آلمانی از A1 تا C2 (۷ مبحث؛ هر مبحث یک تب)
 *   هر مبحث با GrammarTopicHub (همان موتور تب‌های صفت و حروف اضافه) نمایش داده می‌شود.
 *   بانک سؤال‌ها در konnBank.ts.
 * قرارداد نشانه‌گذاری: متنِ داخل [ ] حرف ربط یا فعلِ مهم است و قرمز نشان داده می‌شود.
 */

import type { Lvl } from './konnektorenData';
import type { AdjLesson } from './adjektivData';
import type { HubTopic } from '../components/GrammarTopicHub';

export type KonnTopicId = 'koord' | 'subord' | 'adv' | 'zeit' | 'doppel' | 'zweck' | 'formal';
export type KonnMode = 'konn_koord' | 'konn_subord' | 'konn_adv' | 'konn_zeit' | 'konn_doppel' | 'konn_zweck' | 'konn_formal';

export interface KonnTopic extends HubTopic { id: KonnTopicId; mode: KonnMode }

/** ─────────────── ۱) جایگاه صفر: und، oder، aber، denn، sondern ─────────────── */
const KOORD: AdjLesson[] = [
  {
    level: 'A1', title: 'und، oder، aber — جایگاه صفر',
    points: [
      'und (و)، oder (یا) و aber (اما) دو جمله را به هم وصل می‌کنند. این‌ها «جایگاه صفر» دارند: جزو جمله حساب نمی‌شوند و ترتیب جملهٔ بعد را عوض نمی‌کنند.',
      'بعد از آن‌ها ترتیب عادی می‌ماند: فاعل + فعل (فعل در جایگاه دوم). Ich lerne Deutsch, und er lernt Englisch.',
      'اگر فاعل هر دو جمله یکی باشد، فاعل دوم را می‌توان حذف کرد: Ich koche und höre Musik.',
    ],
    table: {
      caption: 'حروف ربط جایگاه صفر',
      head: ['حرف ربط', 'معنی', 'مثال'],
      rows: [
        ['und', 'و (افزودن)', 'Ich lese, [und] er schläft.'],
        ['oder', 'یا (انتخاب)', 'Gehen wir ins Kino, [oder] bleiben wir hier?'],
        ['aber', 'اما (تقابل)', 'Die Wohnung ist schön, [aber] sie ist teuer.'],
      ],
    },
    ex: [
      ['Ich esse Brot, [und] mein Bruder trinkt Tee.', 'من نان می‌خورم و برادرم چای می‌نوشد.'],
      ['Möchtest du Tee [oder] Kaffee?', 'چای می‌خواهی یا قهوه؟'],
      ['Das Wetter ist schlecht, [aber] wir gehen spazieren.', 'هوا بد است، اما قدم می‌زنیم.'],
    ],
    warn: 'بعد از und / oder / aber فعل را نه به آخر ببر و نه قبل از فاعل بگذار: ✗ …, aber ist sie teuer. ✓ …, aber sie ist teuer.',
  },
  {
    level: 'A2', title: 'denn و sondern',
    points: [
      'denn (چون؛ زیرا) علت می‌گوید و آن هم جایگاه صفر دارد: Ich bleibe zu Hause, denn ich bin krank. برخلاف weil، فعل به آخر نمی‌رود.',
      'sondern (بلکه) فقط بعد از جملهٔ منفی می‌آید و چیزِ درست را جایگزین چیزِ نفی‌شده می‌کند: Er ist nicht müde, sondern hungrig.',
      'aber (اما) تقابل است و بعد از جملهٔ مثبت هم می‌آید؛ sondern «نه این، بلکه آن» است.',
    ],
    table: {
      caption: 'aber یا sondern؟',
      head: ['', 'aber', 'sondern'],
      rows: [
        ['بعد از', 'جملهٔ مثبت یا منفی', 'فقط جملهٔ منفی'],
        ['معنی', 'اما (تقابل)', 'بلکه (اصلاح)'],
        ['مثال', 'Er ist müde, [aber] er arbeitet.', 'Er ist nicht müde, [sondern] hungrig.'],
      ],
    },
    ex: [
      ['Ich bleibe zu Hause, [denn] ich bin krank.', 'در خانه می‌مانم، چون بیمارم.'],
      ['Das ist kein Tee, [sondern] Kaffee.', 'این چای نیست، بلکه قهوه است.'],
      ['Sie kommt nicht heute, [sondern] morgen.', 'او امروز نمی‌آید، بلکه فردا.'],
    ],
    warn: 'denn ≠ weil: «…, weil ich krank [bin].» (فعل آخر) ولی «…, denn ich [bin] krank.» (فعل دوم).',
  },
  {
    level: 'B1', title: 'ویرگول و حذف عناصر مشترک',
    points: [
      'قبل از aber، denn و sondern همیشه ویرگول می‌آید. قبل از und / oder فقط وقتی دو جملهٔ کامل با فاعل‌های جدا هستند، ویرگول اختیاری است.',
      'عنصر مشترک (فاعل یا فعل) را می‌توان حذف کرد: Ich habe Hunger, aber keine Zeit. (فاعل و فعل دوم حذف شده‌اند.)',
      'doch و jedoch مثل aber‌اند ولی رسمی‌تر؛ jedoch می‌تواند وسط جمله هم بیاید: Das Essen war gut, es war [jedoch] zu teuer.',
    ],
    ex: [
      ['Ich habe Hunger, [aber] keine Zeit zum Essen.', 'گرسنه‌ام اما وقت غذا خوردن ندارم.'],
      ['Wir gehen nicht ins Kino, [sondern] bleiben zu Hause.', 'به سینما نمی‌رویم، بلکه در خانه می‌مانیم.'],
      ['Das Essen war lecker, [jedoch] zu teuer.', 'غذا خوشمزه بود، اما گران.'],
    ],
  },
  {
    level: 'B2', title: 'denn، weil و deshalb — سه جایگاه متفاوت',
    points: [
      'هر سه دربارهٔ علت و نتیجه‌اند ولی ترتیب جمله فرق دارد: denn جایگاه صفر (فاعل + فعل)، weil جملهٔ وابسته (فعل آخر)، deshalb جایگاه اول (فعل قبل از فاعل).',
      'denn نمی‌تواند اول جمله بیاید و جملهٔ وابسته نمی‌سازد؛ weil می‌تواند اول جمله بیاید: Weil er Fieber hat, bleibt er zu Hause.',
      'aber برخلاف allerdings / jedoch / dennoch جایگاه صفر دارد: Das ist gut, aber es ist teuer. ولی: Das ist gut, allerdings ist es teuer.',
    ],
    table: {
      caption: 'علت و نتیجه با سه ساختار',
      head: ['حرف ربط', 'جایگاه', 'ترتیب بعدی', 'مثال'],
      rows: [
        ['denn', '۰', 'فاعل + فعل', 'Er ist krank, [denn] er hat Fieber.'],
        ['weil', 'Nebensatz', 'فعل آخر', 'Er ist krank, [weil] er Fieber [hat].'],
        ['deshalb', '۱', 'فعل + فاعل', 'Er hat Fieber, [deshalb] ist er krank.'],
      ],
    },
    ex: [
      ['Er ist krank, [denn] er hat Fieber.', 'او بیمار است، چون تب دارد.'],
      ['Er hat Fieber, [deshalb] ist er krank.', 'او تب دارد، برای همین بیمار است.'],
      ['Das Konzept ist gut, [allerdings] ist es schwer umzusetzen.', 'ایده خوب است، اما اجرایش سخت است.'],
    ],
  },
];

/** ─────────────── ۲) حروف ربط وابسته: weil، dass، wenn، ob… ─────────────── */
const SUBORD: AdjLesson[] = [
  {
    level: 'A2', title: 'weil، dass، wenn، ob — فعل می‌رود آخر',
    points: [
      'در جملهٔ وابسته (Nebensatz) فعلِ صرف‌شده به آخر جمله می‌رود: Ich lerne, weil ich Deutsch [brauche].',
      'بین جملهٔ اصلی و وابسته همیشه ویرگول می‌آید.',
      'اگر جملهٔ وابسته اول بیاید، کلِ آن جایگاه اول است و جملهٔ اصلی با فعل شروع می‌شود: Weil ich krank bin, [bleibe] ich zu Hause.',
    ],
    table: {
      caption: 'چهار حرف ربط وابستهٔ پایه',
      head: ['حرف ربط', 'معنی', 'مثال'],
      rows: [
        ['weil', 'چون', 'Ich bleibe zu Hause, [weil] ich krank [bin].'],
        ['dass', 'که', 'Ich weiß, [dass] er heute [kommt].'],
        ['wenn', 'اگر؛ هر وقت', 'Wenn es regnet, [bleibe] ich zu Hause.'],
        ['ob', 'آیا (پرسش غیرمستقیم)', 'Ich frage, [ob] du Zeit [hast].'],
      ],
    },
    ex: [
      ['Ich lerne Deutsch, [weil] ich in Deutschland arbeiten [möchte].', 'آلمانی یاد می‌گیرم چون می‌خواهم در آلمان کار کنم.'],
      ['Er sagt, [dass] er müde [ist].', 'او می‌گوید که خسته است.'],
      ['Weißt du, [ob] der Zug schon [abgefahren ist]?', 'می‌دانی قطار رفته یا نه؟'],
    ],
    warn: 'فعل جدایی‌پذیر در جملهٔ وابسته جدا نمی‌شود: …, weil er früh [aufsteht] (نه: …, weil er früh steht auf).',
  },
  {
    level: 'B1', title: 'obwohl، da، falls و فعل کمکی در Nebensatz',
    points: [
      'obwohl (با اینکه) تقابل می‌سازد: Obwohl es regnet, gehen wir spazieren. da (از آنجا که) معمولاً اول جمله می‌آید و علتِ معلوم را می‌گوید.',
      'در زمان Perfekt، فعل کمکی (haben / sein) صرف می‌شود و آخر جمله می‌رود، بعد از اسم‌مفعول: …, dass er das Buch gelesen [hat].',
      'با فعل وجهی هم فعل وجهیِ صرف‌شده آخر می‌رود: …, weil ich nicht kommen [konnte].',
    ],
    ex: [
      ['[Obwohl] ich müde bin, gehe ich zur Arbeit.', 'با اینکه خسته‌ام، سر کار می‌روم.'],
      ['Ich weiß, dass er das Buch gelesen [hat].', 'می‌دانم که او کتاب را خوانده است.'],
      ['Er fehlt, weil er nicht kommen [konnte].', 'او غایب است چون نتوانست بیاید.'],
    ],
  },
  {
    level: 'B2', title: 'Doppelinfinitiv و ترتیب فعل‌ها در Nebensatz',
    points: [
      'در Perfekt با فعل وجهی، فعلِ کمکیِ صرف‌شده قبل از دو مصدر می‌آید (استثنا!): …, weil er hat arbeiten müssen.',
      'در Nebensatz با Passiv: …, dass das Haus gebaut [worden ist]. با Futur: …, dass er kommen [wird].',
      'dass و ob را نباید با هم قاطی کرد: dass برای خبر و نظر، ob برای پرسش آری/نه: Ich glaube, dass er kommt. / Ich weiß nicht, ob er kommt.',
    ],
    ex: [
      ['Er ist müde, weil er gestern [hat] arbeiten müssen.', 'او خسته است چون دیروز مجبور بود کار کند.'],
      ['Ich glaube, [dass] das Haus 1990 gebaut [worden ist].', 'فکر می‌کنم خانه در ۱۹۹۰ ساخته شده است.'],
      ['Ich weiß nicht, [ob] er [kommen wird].', 'نمی‌دانم می‌آید یا نه.'],
    ],
    warn: 'Doppelinfinitiv فقط وقتی استثناست که فعل کمکی صرف‌شده در Nebensatz باشد؛ در جملهٔ اصلی: Er hat arbeiten müssen.',
  },
  {
    level: 'C1', title: 'als ob، ohne dass، حذف dass',
    points: [
      'als ob / als wenn (انگار که) با Konjunktiv II می‌آید و فعل آخر می‌رود: Er tut so, als ob er alles [wüsste].',
      'اگر als بدون ob بیاید، فعل بلافاصله بعدش می‌آید: Er tut so, als [wüsste] er alles.',
      'بعد از افعال گفتن و باور می‌توان dass را حذف کرد؛ آن‌وقت ترتیب جملهٔ اصلی (فعل دوم) است: Ich glaube, er kommt morgen.',
    ],
    ex: [
      ['Er benimmt sich, [als ob] er der Chef [wäre].', 'او طوری رفتار می‌کند که انگار رئیس است.'],
      ['Er tut so, als [wäre] er der Chef.', 'او طوری وانمود می‌کند که انگار رئیس است.'],
      ['Ich glaube, er [kommt] morgen.', 'فکر می‌کنم فردا می‌آید.'],
    ],
  },
];

/** ─────────────── ۳) قیدهای ربطی: deshalb، trotzdem، außerdem… ─────────────── */
const ADV: AdjLesson[] = [
  {
    level: 'A2', title: 'deshalb، dann، außerdem، trotzdem — جایگاه اول',
    points: [
      'این‌ها قیدهای ربطی (Konjunktionaladverbien) هستند و جایگاه اول جمله را می‌گیرند؛ بنابراین فعل بلافاصله بعدشان می‌آید و فاعل بعد از فعل: Er ist krank, [deshalb] bleibt er zu Hause.',
      'برخلاف und / aber / denn، این‌ها «جایگاه یک» دارند و ترتیب را وارونه می‌کنند (Inversion).',
      'dann (بعد؛ سپس)، außerdem (علاوه بر این)، trotzdem (با این‌حال)، deshalb / deswegen / darum (برای همین).',
    ],
    table: {
      caption: 'قیدهای ربطی پایه',
      head: ['قید', 'معنی', 'مثال'],
      rows: [
        ['deshalb', 'برای همین', 'Es regnet, [deshalb] bleibe ich zu Hause.'],
        ['trotzdem', 'با این‌حال', 'Es regnet, [trotzdem] gehe ich spazieren.'],
        ['außerdem', 'علاوه بر این', 'Er ist nett, [außerdem] ist er klug.'],
        ['dann', 'بعد؛ سپس', 'Ich dusche, [dann] frühstücke ich.'],
      ],
    },
    ex: [
      ['Ich habe Hunger, [deshalb] esse ich etwas.', 'گرسنه‌ام، برای همین چیزی می‌خورم.'],
      ['Er ist müde, [trotzdem] arbeitet er weiter.', 'او خسته است، با این‌حال کار می‌کند.'],
    ],
    warn: '✗ Es regnet, deshalb ich bleibe zu Hause. ✓ Es regnet, deshalb bleibe ich zu Hause. (فعل درست بعد از قید)',
  },
  {
    level: 'B1', title: 'قید ربطی یا حرف ربط وابسته؟',
    points: [
      'یک مفهوم را با دو ساختار می‌توان گفت: Er ist krank, deshalb bleibt er zu Hause. = Er bleibt zu Hause, weil er krank ist.',
      'trotzdem (قید، فعل دوم) در برابر obwohl (وابسته، فعل آخر): Obwohl es regnet, gehe ich raus. = Es regnet, trotzdem gehe ich raus.',
      'قید ربطی می‌تواند وسط جمله هم برود: Er bleibt [deshalb] zu Hause. ولی اول جمله بیشتر رایج است.',
    ],
    table: {
      caption: 'دو ساختار برای یک مفهوم',
      head: ['مفهوم', 'قید (V2)', 'وابسته (V آخر)'],
      rows: [
        ['علت', '…, [deshalb] bleibt er', '…, [weil] er krank [ist]'],
        ['تقابل', '…, [trotzdem] geht er', '[Obwohl] es regnet, …'],
      ],
    },
    ex: [
      ['Es schneit, [trotzdem] fahren wir los.', 'برف می‌بارد، با این‌حال راه می‌افتیم.'],
      ['[Obwohl] es schneit, fahren wir los.', 'با اینکه برف می‌بارد، راه می‌افتیم.'],
    ],
  },
  {
    level: 'B2', title: 'folglich، allerdings، zudem، dennoch',
    points: [
      'قیدهای رسمی‌تر برای نوشتار: folglich / somit / demnach (در نتیجه)، allerdings / jedoch / dennoch (با این‌حال)، zudem / überdies (به‌علاوه)، ansonsten (وگرنه).',
      'همه جایگاه اول را می‌گیرند و فعل بعدشان می‌آید؛ اما jedoch / allerdings می‌توانند وسط جمله هم بیایند.',
      'aber برخلاف allerdings جایگاه صفر دارد؛ پس: aber es ist teuer ولی allerdings ist es teuer.',
    ],
    ex: [
      ['Die Preise steigen, [folglich] sinkt die Nachfrage.', 'قیمت‌ها بالا می‌روند، در نتیجه تقاضا کم می‌شود.'],
      ['Das Angebot ist gut, [allerdings] ist es zeitlich begrenzt.', 'پیشنهاد خوب است، اما زمانش محدود است.'],
      ['Er arbeitet viel, [zudem] engagiert er sich ehrenamtlich.', 'او زیاد کار می‌کند و به‌علاوه داوطلبانه فعالیت می‌کند.'],
    ],
  },
  {
    level: 'C1', title: 'ساختار متن: einerseits… و zunächst… anschließend…',
    points: [
      'برای ساختن متن منسجم: zunächst / erstens (ابتدا)، anschließend / danach (سپس)، schließlich / abschließend (سرانجام).',
      'تقابل: einerseits … andererseits …؛ im Gegensatz dazu / demgegenüber (در مقابل این).',
      'نتیجه‌گیری: insgesamt، kurz gesagt، zusammenfassend lässt sich sagen, dass … (جملهٔ بعد از dass فعل آخر دارد).',
    ],
    ex: [
      ['[Einerseits] spart man Zeit, [andererseits] fehlt der persönliche Kontakt.', 'از یک طرف وقت صرفه‌جویی می‌شود و از طرف دیگر تماس شخصی کم می‌شود.'],
      ['[Zunächst] wurde der Plan vorgestellt, [anschließend] wurde diskutiert.', 'ابتدا طرح معرفی شد و سپس بحث شد.'],
    ],
  },
];

/** ─────────────── ۴) حروف ربط زمانی ─────────────── */
const ZEIT: AdjLesson[] = [
  {
    level: 'A2', title: 'wenn یا als؟',
    points: [
      'als برای یک اتفاق یک‌باره در گذشته: Als ich Kind war, wohnte ich in Teheran.',
      'wenn برای تکرار (هر وقت) در گذشته و حال، و برای آینده: Wenn ich Zeit habe, rufe ich dich an.',
      'هر دو جملهٔ وابسته می‌سازند و فعل آخر می‌رود.',
    ],
    table: {
      caption: 'als / wenn',
      head: ['', 'als', 'wenn'],
      rows: [
        ['گذشته، یک‌بار', '[Als] ich 10 war, …', '—'],
        ['گذشته، تکرارشونده', '—', '[Wenn] wir Urlaub hatten, fuhren wir …'],
        ['حال و آینده', '—', '[Wenn] es morgen regnet, …'],
      ],
    },
    ex: [
      ['[Als] ich in Berlin [war], habe ich viel gelernt.', 'وقتی در برلین بودم، چیزهای زیادی یاد گرفتم.'],
      ['[Wenn] ich müde [bin], trinke ich Kaffee.', 'هر وقت خسته‌ام قهوه می‌نوشم.'],
    ],
    warn: 'برای گذشتهٔ تکراری هم wenn بگذار، نه als: Immer wenn er kam, brachte er Blumen mit.',
  },
  {
    level: 'B1', title: 'bevor، nachdem، während، bis، seit(dem)، sobald',
    points: [
      'bevor (قبل از اینکه)، nachdem (بعد از اینکه)، während (در حینی که)، bis (تا اینکه)، seit(dem) (از وقتی که)، sobald (به‌محض اینکه)، solange (تا وقتی که).',
      'nachdem معمولاً یک زمان قبل‌تر می‌گیرد: Nachdem ich gegessen [hatte], ging ich spazieren. (Plusquamperfekt + Präteritum) یا Nachdem ich gegessen [habe], gehe ich … (Perfekt + Präsens).',
      'bis و bevor بعد از خود جملهٔ مثبت دارند؛ نفی نمی‌خواهند: Warte, bis er kommt.',
    ],
    table: {
      caption: 'زمان‌بندی نسبی',
      head: ['حرف ربط', 'مفهوم', 'مثال'],
      rows: [
        ['bevor', 'قبل از', '[Bevor] ich gehe, putze ich die Zähne.'],
        ['nachdem', 'بعد از', '[Nachdem] ich gegessen [hatte], ging ich.'],
        ['während', 'همزمان', '[Während] ich koche, hört er Musik.'],
        ['bis', 'تا', 'Ich warte, [bis] du [kommst].'],
        ['seit(dem)', 'از وقتی که', '[Seitdem] er hier wohnt, ist alles besser.'],
        ['sobald', 'به‌محض اینکه', '[Sobald] ich Zeit habe, rufe ich an.'],
      ],
    },
    ex: [
      ['[Nachdem] wir gegessen [hatten], gingen wir spazieren.', 'بعد از اینکه غذا خوردیم، قدم زدیم.'],
      ['[Bevor] du gehst, mach das Licht aus.', 'قبل از رفتن چراغ را خاموش کن.'],
    ],
  },
  {
    level: 'B2', title: 'solange، sooft، ehe، kaum dass',
    points: [
      'solange (تا وقتی که؛ مدت زمانی که)، sooft (هر بار که)، ehe (= bevor، ادبی‌تر)، kaum dass (به‌محض اینکه؛ تقریباً هم‌زمان).',
      'همهٔ آن‌ها Nebensatz می‌سازند. solange با sobald فرق دارد: solange = در تمام مدت، sobald = از همان لحظه.',
      'مراقب زمان‌ها باش: نسبت به جملهٔ اصلی، nachdem پیش‌زمانی (Vorzeitigkeit)، während هم‌زمانی (Gleichzeitigkeit) و bevor پس‌زمانی (Nachzeitigkeit) می‌دهد.',
    ],
    ex: [
      ['[Solange] ich hier [bin], kannst du auf mich zählen.', 'تا وقتی اینجا هستم، می‌توانی روی من حساب کنی.'],
      ['[Sooft] ich ihn sehe, grüßt er freundlich.', 'هر بار که او را می‌بینم، مؤدبانه سلام می‌کند.'],
      ['[Kaum dass] er [angekommen war], klingelte das Telefon.', 'به‌محض اینکه رسید، تلفن زنگ زد.'],
    ],
  },
  {
    level: 'C1', title: 'از حرف ربط به حرف اضافه (Nominalstil)',
    points: [
      'جملهٔ وابسته زمانی را می‌توان با حرف اضافه + اسم کوتاه کرد (سبک اسمی، رایج در متن رسمی): nachdem → nach + Dat.، bevor → vor + Dat.، während → während + Gen.، seit → seit + Dat.',
      'این کار فقط وقتی ممکن است که فاعل دو بخش یکی باشد یا فعل اسم‌سازی شود: Nachdem er die Prüfung bestanden hatte → [Nach] bestandener Prüfung / [Nach] der bestandenen Prüfung.',
      'بالعکس هم کاربرد دارد: Während des Studiums → Während er studierte.',
    ],
    table: {
      caption: 'حرف ربط ← حرف اضافه',
      head: ['وابسته', 'اسمی'],
      rows: [
        ['[Bevor] er abreiste, …', '[Vor] seiner Abreise, …'],
        ['[Nachdem] er gegessen hatte, …', '[Nach] dem Essen, …'],
        ['[Während] er studierte, …', '[Während] seines Studiums, …'],
      ],
    },
    ex: [
      ['[Nach] dem Essen gingen wir spazieren.', 'بعد از غذا قدم زدیم.'],
      ['[Während] des Studiums jobbte er.', 'در طول تحصیل کار پاره‌وقت می‌کرد.'],
    ],
  },
];

/** ─────────────── ۵) حروف ربط دوتایی ─────────────── */
const DOPPEL: AdjLesson[] = [
  {
    level: 'B1', title: 'sowohl … als auch، weder … noch، entweder … oder',
    points: [
      'sowohl A als auch B (هم A هم B)، weder A noch B (نه A و نه B)، entweder A oder B (یا A یا B) — هر دو بخش جملهٔ ساده را وصل می‌کنند و ساختار برابر دارند.',
      'sowohl … als auch و weder … noch فعل جمع می‌خواهند: Sowohl Anna als auch Tom [sind] da. در entweder … oder فعل با فاعل نزدیک‌تر مطابقت می‌کند.',
      'weder … noch معنی نفی دارد؛ دیگر nicht یا kein اضافه نکن.',
    ],
    ex: [
      ['Ich spreche [sowohl] Englisch [als auch] Persisch.', 'هم انگلیسی صحبت می‌کنم هم فارسی.'],
      ['Er mag [weder] Fisch [noch] Fleisch.', 'او نه ماهی دوست دارد نه گوشت.'],
      ['Wir fahren [entweder] nach Berlin [oder] nach Wien.', 'یا به برلین می‌رویم یا به وین.'],
    ],
    warn: '✗ Er mag weder Fisch noch kein Fleisch. ✓ …weder Fisch noch Fleisch. (نفی دوبار نمی‌شود)',
  },
  {
    level: 'B1', title: 'nicht nur … sondern auch و je … desto',
    points: [
      'nicht nur A, sondern auch B (نه‌فقط A بلکه B هم). اگر nicht nur اول جمله بیاید، فعل بعد از آن می‌آید: Nicht nur ist er klug, sondern auch fleißig.',
      'je + کمتر/بیشتر ... , desto / umso + مقایسه‌ای: Je mehr ich lerne, desto besser [werde] ich. جملهٔ je فعل آخر دارد؛ جملهٔ desto فعل دوم.',
    ],
    ex: [
      ['Er ist [nicht nur] klug, [sondern auch] sehr fleißig.', 'او نه‌فقط باهوش بلکه بسیار هم کوشاست.'],
      ['[Je] länger ich warte, [desto] ungeduldiger [werde] ich.', 'هرچه بیشتر صبر می‌کنم، بی‌صبرتر می‌شوم.'],
    ],
  },
  {
    level: 'B2', title: 'zwar … aber، einerseits … andererseits، teils … teils',
    points: [
      'zwar … aber (درست است که … اما): Er ist zwar jung, aber sehr erfahren. zwar معمولاً در جایگاه اول یا وسط و aber جایگاه صفر.',
      'einerseits … andererseits (از یک طرف … از طرف دیگر)، teils … teils (قسمتی … قسمتی): برای مقایسه و ارزیابی در نوشتار.',
      'zwar … aber و einerseits … andererseits اغلب با ویرگول جدا می‌شوند.',
    ],
    ex: [
      ['Das Auto ist [zwar] alt, [aber] es fährt gut.', 'ماشین درست است که قدیمی است اما خوب کار می‌کند.'],
      ['[Einerseits] ist die Stadt laut, [andererseits] gibt es viele Angebote.', 'از یک طرف شهر پرسر‌و‌صداست، از طرف دیگر امکانات زیادی دارد.'],
      ['Das Wetter war [teils] sonnig, [teils] regnerisch.', 'هوا قسمتی آفتابی و قسمتی بارانی بود.'],
    ],
  },
  {
    level: 'C1', title: 'je nachdem، sei es … sei es، ob … oder',
    points: [
      'je nachdem, ob … / wie … (بسته به اینکه …): Je nachdem, ob es regnet, bleiben wir hier. جملهٔ بعد از je nachdem فعل آخر دارد.',
      'sei es … , sei es … (چه … چه …) سبک ادبی و رسمی: Er hilft jedem, sei es Freund, sei es Fremder.',
      'ob … oder … (چه … چه …؛ آیا … یا …): Ob es regnet oder schneit, wir gehen raus.',
    ],
    ex: [
      ['[Je nachdem], ob das Wetter hält, wandern wir morgen.', 'بسته به اینکه هوا چطور باشد، فردا کوه‌پیمایی می‌کنیم.'],
      ['[Ob] es regnet [oder] schneit, wir gehen raus.', 'چه باران بیاید چه برف، بیرون می‌رویم.'],
    ],
  },
  {
    level: 'C2', title: 'nicht nur … sondern (vielmehr)، wenn auch، geschweige denn',
    points: [
      'sondern vielmehr (بلکه بیشتر) برای اصلاح قوی‌تر؛ geschweige denn (چه برسد به) برای تشدید نفی: Er kann kaum laufen, geschweige denn rennen.',
      'wenn auch / wenngleich = هرچند: Das Ergebnis ist gut, wenn auch nicht perfekt.',
      'این ساختارها برای نوشتار رسمی و آزمون‌های C1/C2 مفیدند.',
    ],
    ex: [
      ['Er kann kaum gehen, [geschweige denn] laufen.', 'او به‌سختی راه می‌رود، چه برسد به دویدن.'],
      ['Das Ergebnis ist gut, [wenn auch] nicht perfekt.', 'نتیجه خوب است، هرچند کامل نیست.'],
    ],
  },
];

/** ─────────────── ۶) هدف، نتیجه و شیوه ─────────────── */
const ZWECK: AdjLesson[] = [
  {
    level: 'A2', title: 'damit یا um … zu؟',
    points: [
      'هر دو «هدف» را می‌گویند. um … zu + مصدر فقط وقتی که فاعل هر دو بخش یکی باشد: Ich lerne, um die Prüfung zu bestehen.',
      'damit + جملهٔ وابسته (فعل آخر): وقتی فاعل‌ها فرق دارند یا هر وقت بخواهی: Ich erkläre es dir, damit du es [verstehst].',
      'اگر فاعل یکی باشد، um … zu طبیعی‌تر است؛ damit هم درست است ولی سنگین‌تر.',
    ],
    table: {
      caption: 'damit / um … zu',
      head: ['', 'um … zu', 'damit'],
      rows: [
        ['فاعل', 'یکی', 'یکی یا متفاوت'],
        ['ساختار', 'um + … + zu + مصدر', 'damit + جمله (فعل آخر)'],
        ['مثال', 'Ich spare, [um] ein Auto [zu] kaufen.', 'Ich spare, [damit] du ein Auto [kaufen kannst].'],
      ],
    },
    ex: [
      ['Er lernt, [um] gut [zu] sprechen.', 'او درس می‌خواند تا خوب صحبت کند.'],
      ['Ich rufe an, [damit] er sich keine Sorgen [macht].', 'زنگ می‌زنم تا نگران نشود.'],
    ],
  },
  {
    level: 'B1', title: 'sodass، so … dass، indem',
    points: [
      'sodass (به‌طوری که) نتیجه را می‌گوید: Es regnete stark, [sodass] wir zu Hause blieben. اگر قبلش صفت یا قید بیاید می‌توان so … dass گفت: Es regnete so stark, dass wir blieben.',
      'indem (با … کردن؛ از راه) روش را می‌گوید: Er spart Geld, [indem] er weniger isst.',
      'هر سه Nebensatz‌اند و فعل آخر می‌رود. indem فاعل مشترک می‌خواهد.',
    ],
    ex: [
      ['Es war so laut, [dass] ich nichts [verstand].', 'آن‌قدر شلوغ بود که چیزی نفهمیدم.'],
      ['Er lernt Vokabeln, [indem] er Karten [benutzt].', 'او با استفاده از کارت واژه یاد می‌گیرد.'],
    ],
  },
  {
    level: 'B2', title: 'ohne dass / ohne … zu و (an)statt dass / (an)statt … zu',
    points: [
      'ohne … zu (بدون اینکه) وقتی فاعل یکی است: Er ging, [ohne] sich zu verabschieden. ohne dass وقتی فاعل‌ها فرق دارند: Er ging, ohne dass jemand es merkte.',
      '(an)statt … zu / (an)statt dass (به‌جای اینکه): Statt zu arbeiten, schläft er.',
      'dadurch, dass (با این کار که) روش و دلیل را نشان می‌دهد: Er gewann, dadurch dass er hart trainierte.',
    ],
    ex: [
      ['Sie ging, [ohne] sich [zu] verabschieden.', 'او رفت بدون خداحافظی.'],
      ['[Anstatt] [zu] lernen, spielt er Computer.', 'به‌جای درس خواندن کامپیوتر بازی می‌کند.'],
    ],
  },
  {
    level: 'C1', title: 'derart … dass، zu … als dass',
    points: [
      'derart … dass / dermaßen … dass (چنان … که) تشدید‌کنندهٔ نتیجه‌اند: Er war dermaßen erschöpft, dass er sofort einschlief.',
      'zu … als dass + Konjunktiv II (آن‌قدر … که نتوان …): Das Problem ist zu komplex, als dass man es schnell [lösen könnte].',
      'um … zu با ein / genug هم می‌آید: Er ist alt genug, um allein zu reisen.',
    ],
    ex: [
      ['Das Thema ist zu komplex, [als dass] man es kurz [erklären könnte].', 'موضوع آن‌قدر پیچیده است که نتوان مختصر توضیح داد.'],
      ['Er war [derart] müde, [dass] er sofort [einschlief].', 'آن‌قدر خسته بود که فوراً خوابش برد.'],
    ],
  },
];

/** ─────────────── ۷) سبک رسمی ─────────────── */
const FORMAL: AdjLesson[] = [
  {
    level: 'B2', title: 'falls، sofern، es sei denn، wohingegen، zumal',
    points: [
      'شرط: falls (در صورتی که؛ مثل wenn ولی برای حالت احتمالی)، sofern (مشروط بر اینکه)، es sei denn (مگر اینکه): Wir fahren, es sei denn, es regnet.',
      'تقابل: wohingegen / während (در حالی که): Er liebt Sport, wohingegen sie lieber liest.',
      'zumal (به‌ویژه که؛ آن هم وقتی که) دلیل تقویتی می‌آورد: Er ist ideal, zumal er Erfahrung hat.',
    ],
    ex: [
      ['[Falls] du Zeit [hast], ruf mich an.', 'اگر وقت داشتی، زنگ بزن.'],
      ['Wir wandern morgen, [es sei denn], es regnet.', 'فردا کوه می‌رویم، مگر اینکه باران ببارد.'],
      ['Er mag Fußball, [wohingegen] seine Frau Tennis [bevorzugt].', 'او فوتبال دوست دارد، در حالی که همسرش تنیس را ترجیح می‌دهد.'],
    ],
  },
  {
    level: 'C1', title: 'demnach، folglich، somit، mithin، gleichwohl',
    points: [
      'نتیجه‌گیری: demnach / folglich / somit / mithin / infolgedessen / demzufolge (در نتیجه؛ بنابراین). همه جایگاه اول و فعل بعدشان.',
      'تقابل: dennoch / gleichwohl / indessen / nichtsdestoweniger / ungeachtet dessen (با این‌حال).',
      'در متن علمی و اداری برای ارجاع به جملهٔ قبل استفاده می‌شوند، نه در گفتار روزمره.',
    ],
    ex: [
      ['Die Zahlen sind gesunken, [folglich] muss der Plan [angepasst werden].', 'اعداد کم شده‌اند، در نتیجه باید طرح اصلاح شود.'],
      ['Die Kritik war scharf, [gleichwohl] blieb er gelassen.', 'انتقاد تند بود، با این‌حال او خونسرد ماند.'],
    ],
  },
  {
    level: 'C2', title: 'angesichts dessen, dass، insofern als، soweit، wie dem auch sei',
    points: [
      'angesichts der Tatsache, dass … / ungeachtet der Tatsache, dass … (با توجه به اینکه / با وجود اینکه) — جملهٔ بعد فعل آخر دارد.',
      'insofern als / insoweit als (از این جهت که)؛ soweit / inwiefern (تا آنجا که / تا چه حد).',
      'wie dem auch sei (به هر حال)، nichtsdestotrotz (با این‌همه) — برای جمع‌بندی در متن‌های رسمی.',
    ],
    ex: [
      ['[Angesichts] der Tatsache, dass die Kosten [steigen], ist Eile geboten.', 'با توجه به بالا رفتن هزینه‌ها، عجله لازم است.'],
      ['[Soweit] ich [weiß], ist der Termin verschoben.', 'تا جایی که می‌دانم، موعد به تعویق افتاده است.'],
    ],
  },
];

const LV: Record<KonnTopicId, Lvl[]> = {
  koord: ['A1', 'A2', 'B1', 'B2'],
  subord: ['A2', 'B1', 'B2', 'C1'],
  adv: ['A2', 'B1', 'B2', 'C1'],
  zeit: ['A2', 'B1', 'B2', 'C1'],
  doppel: ['B1', 'B2', 'C1', 'C2'],
  zweck: ['A2', 'B1', 'B2', 'C1'],
  formal: ['B2', 'C1', 'C2'],
};

export const KONN_TOPICS: KonnTopic[] = [
  {
    id: 'koord', mode: 'konn_koord', label: 'und، aber، oder، denn', icon: '➕',
    desc: 'حروف ربط جایگاه صفر: und، oder، aber، denn، sondern؛ ترتیب جمله بعدشان و تفاوت با deshalb / weil — از A1 تا B2',
    aiFocus: 'Nebenordnende Konjunktionen (Position 0): und, oder, aber, denn, sondern, doch, jedoch; Wortstellung danach (Subjekt + Verb), Unterschied aber/sondern, denn/weil/deshalb, Kommasetzung, Ellipse bei gleichem Subjekt',
    levels: LV.koord, lessons: KOORD,
  },
  {
    id: 'subord', mode: 'konn_subord', label: 'weil، dass، wenn، ob، obwohl', icon: '🔚',
    desc: 'جملهٔ وابسته: فعل آخر جمله؛ weil، dass، wenn، ob، obwohl، da، falls، als ob — Perfekt و فعل وجهی در Nebensatz — از A2 تا C1',
    aiFocus: 'Subordinierende Konjunktionen mit Verbendstellung: weil, dass, wenn, ob, obwohl, da, falls, als ob; Nebensatz vor Hauptsatz (Inversion), Perfekt und Modalverben im Nebensatz, Doppelinfinitiv, trennbare Verben im Nebensatz, Weglassen von dass',
    levels: LV.subord, lessons: SUBORD,
  },
  {
    id: 'adv', mode: 'konn_adv', label: 'deshalb، trotzdem، außerdem…', icon: '↪️',
    desc: 'قیدهای ربطی (جایگاه اول، فعل بعدش): deshalb، trotzdem، außerdem، dann، folglich، allerdings، zudem، dennoch — از A2 تا C1',
    aiFocus: 'Konjunktionaladverbien (Position 1, danach Verb + Subjekt): deshalb, deswegen, darum, trotzdem, außerdem, dann, danach, sonst, folglich, somit, allerdings, jedoch, dennoch, zudem, überdies, einerseits/andererseits, zunächst/anschließend; Unterschied zu Konjunktionen mit Verbendstellung und zu Position-0-Konnektoren',
    levels: LV.adv, lessons: ADV,
  },
  {
    id: 'zeit', mode: 'konn_zeit', label: 'زمانی: als، wenn، bevor، nachdem…', icon: '⏳',
    desc: 'als / wenn، bevor، nachdem، während، bis، seit(dem)، sobald، solange، sooft — هم‌زمانی و پیش‌زمانی — از A2 تا C1',
    aiFocus: 'Temporale Konjunktionen: als, wenn, bevor, nachdem, während, bis, seit/seitdem, sobald, solange, sooft, ehe, kaum dass; Zeitenfolge (Vorzeitigkeit/Gleichzeitigkeit/Nachzeitigkeit, Plusquamperfekt nach nachdem); Umwandlung in Präpositionalphrasen (nach dem Essen, während des Studiums)',
    levels: LV.zeit, lessons: ZEIT,
  },
  {
    id: 'doppel', mode: 'konn_doppel', label: 'دوتایی: sowohl … als auch…', icon: '🪢',
    desc: 'sowohl … als auch، weder … noch، entweder … oder، nicht nur … sondern auch، zwar … aber، je … desto، einerseits … andererseits — از B1 تا C2',
    aiFocus: 'Zweiteilige Konnektoren: sowohl … als auch, weder … noch, entweder … oder, nicht nur … sondern auch, zwar … aber, einerseits … andererseits, teils … teils, je … desto/umso, je nachdem, ob … oder, sei es … sei es, geschweige denn, wenn auch; Verbkongruenz und Wortstellung',
    levels: LV.doppel, lessons: DOPPEL,
  },
  {
    id: 'zweck', mode: 'konn_zweck', label: 'هدف، نتیجه و شیوه', icon: '🎯',
    desc: 'damit / um … zu، sodass / so … dass، indem، ohne dass / ohne … zu، (an)statt dass، zu … als dass — از A2 تا C1',
    aiFocus: 'Finale, konsekutive und modale Konnektoren: damit, um … zu, sodass, so … dass, indem, dadurch dass, ohne dass, ohne … zu, (an)statt dass, (an)statt … zu, derart … dass, zu … als dass (Konjunktiv II); gleiches vs. verschiedenes Subjekt',
    levels: LV.zweck, lessons: ZWECK,
  },
  {
    id: 'formal', mode: 'konn_formal', label: 'سبک رسمی B2–C2', icon: '🏛️',
    desc: 'falls، sofern، es sei denn، wohingegen، zumal، demnach، folglich، gleichwohl، angesichts dessen، insofern als — برای نوشتار آزمون — از B2 تا C2',
    aiFocus: 'Gehobene Konnektoren für Schreiben B2–C2: falls, sofern, es sei denn, vorausgesetzt dass, wohingegen, zumal, demnach, folglich, somit, mithin, infolgedessen, dennoch, gleichwohl, indessen, nichtsdestotrotz, angesichts der Tatsache dass, ungeachtet dessen, insofern als, soweit, inwiefern, wie dem auch sei; Wortstellung und Register',
    levels: LV.formal, lessons: FORMAL,
  },
];

export const KONN_BY_MODE: Record<string, KonnTopic> = Object.fromEntries(KONN_TOPICS.map(t => [t.mode, t]));
export const KONN_MODES: KonnMode[] = KONN_TOPICS.map(t => t.mode);
export const isKonnMode = (m: string | null | undefined): m is KonnMode => !!m && m in KONN_BY_MODE;
