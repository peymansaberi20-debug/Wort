/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * praepData.ts — آموزش حروف اضافهٔ آلمانی از A1 تا C2 (۷ مبحث تمرینی + ۱ درس مرجع «فعل + حرف اضافه»)
 *   هر مبحث یک تب است و با GrammarTopicHub (همان موتور تب‌های صفت) نمایش داده می‌شود.
 *   بانک سؤال‌ها در praepBank.ts.
 * قرارداد نشانه‌گذاری: متنِ داخل [ ] پایانه/نکتهٔ مهم است و قرمز نشان داده می‌شود.
 */

import type { Lvl } from './konnektorenData';
import type { AdjLesson } from './adjektivData';
import type { HubTopic } from '../components/GrammarTopicHub';

export type PraepTopicId = 'kase' | 'lokal' | 'wechsel' | 'zeit' | 'grund' | 'verschm' | 'nomen';
export type PraepMode = 'prep_kase' | 'prep_lokal' | 'prep_wechsel' | 'prep_zeit' | 'prep_grund' | 'prep_verschm' | 'prep_nomen';

export interface PraepTopic extends HubTopic { id: PraepTopicId; mode: PraepMode }

/** ─────────────── ۱) حالتِ حروف اضافه ─────────────── */
const KASE: AdjLesson[] = [
  {
    level: 'A1', title: 'Akkusativ، Dativ و جدول آرتیکل‌ها',
    points: [
      'هر حرف اضافه حالتِ اسمِ بعد از خودش را تعیین می‌کند. اول حالتِ حرف اضافه را بشناس، بعد آرتیکل را بگذار.',
      'فقط Akkusativ: durch، für، gegen، ohne، um (+ bis، entlang). یادآور: DOGFU = durch، ohne، gegen، für، um.',
      'فقط Dativ: aus، bei، mit، nach، seit، von، zu (+ ab، außer، gegenüber). یادآور: «aus bei mit nach seit von zu».',
    ],
    table: {
      caption: 'آرتیکل معین در هر حالت',
      head: ['', 'مذکر', 'مؤنث', 'خنثی', 'جمع'],
      rows: [
        ['Nom', 'der', 'die', 'das', 'die'],
        ['Akk', '[den]', 'die', 'das', 'die'],
        ['Dat', '[dem]', '[der]', '[dem]', '[den] + n'],
        ['Gen', '[des] + (e)s', '[der]', '[des] + (e)s', '[der]'],
      ],
    },
    ex: [
      ['Ich fahre mit [dem] Bus.', 'من با اتوبوس می‌روم. (mit + Dat)'],
      ['Das Geschenk ist für [den] Lehrer.', 'هدیه برای معلم است. (für + Akk)'],
      ['Sie kommt aus [der] Schule.', 'او از مدرسه می‌آید. (aus + Dat)'],
      ['Wir gehen durch [den] Park.', 'از میان پارک می‌رویم. (durch + Akk)'],
    ],
    warn: 'در Dativ جمع، اسم هم پایانهٔ -n می‌گیرد: mit den Kinder[n]، bei den Eltern.',
  },
  {
    level: 'A2', title: 'Wechselpräpositionen (دو حالته) و Genitiv — نگاه اول',
    points: [
      'نُه حرف اضافه هم Akkusativ می‌گیرند هم Dativ: an، auf، hinter، in، neben، über، unter، vor، zwischen.',
      'قاعده: Wohin? (جهت/حرکت) ← Akkusativ. Wo? (مکان/ایستا) ← Dativ.',
      'Genitiv با wegen، trotz، während، statt: wegen des Regens (تمرین جدی از B1).',
    ],
    ex: [
      ['Das Buch liegt auf [dem] Tisch.', 'کتاب روی میز است. (Wo? → Dat)'],
      ['Ich lege das Buch auf [den] Tisch.', 'کتاب را روی میز می‌گذارم. (Wohin? → Akk)'],
      ['Er wohnt seit [einem] Jahr hier.', 'او یک سال است اینجا زندگی می‌کند.'],
      ['Das Café ist gegenüber [dem] Bahnhof.', 'کافه روبه‌روی ایستگاه است.'],
    ],
  },
  {
    level: 'B1', title: 'Genitiv و حالت بدون آرتیکل',
    points: [
      'با Genitiv: wegen، trotz، während، statt/anstatt (+ innerhalb، außerhalb، diesseits، jenseits). مذکر/خنثی: des + اسم با -(e)s؛ مؤنث و جمع: der.',
      'در گفتار روزمره بعد از wegen/trotz اغلب Dativ می‌شنوی (wegen dem Regen)؛ در آزمون و نوشتار Genitiv درست است.',
      'اگر اسم بدون آرتیکل بیاید، فقط حالتِ حرف اضافه مهم است: mit Freude، ohne Hilfe، für Kinder، wegen Bauarbeiten.',
    ],
    ex: [
      ['Wegen [des] Regens bleiben wir zu Hause.', 'به‌خاطر باران خانه می‌مانیم.'],
      ['Trotz [des] schlechten Wetters gehen wir spazieren.', 'با وجود هوای بد قدم می‌زنیم.'],
      ['Während [der] Ferien fahren wir ans Meer.', 'در طول تعطیلات به دریا می‌رویم.'],
      ['Statt [des] Autos nehme ich den Zug.', 'به‌جای ماشین قطار می‌گیرم.'],
    ],
  },
  {
    level: 'B2', title: 'Dativ و Genitiv در زبان رسمی',
    points: [
      'Dativ: entgegen، entsprechend، gemäß، laut، zufolge، nebst، samt، zuliebe. (zufolge و zuliebe معمولاً بعد از اسم می‌آیند.)',
      'Genitiv: aufgrund، infolge، angesichts، anlässlich، bezüglich، hinsichtlich، mithilfe، anhand، mittels، innerhalb، außerhalb، oberhalb، unterhalb.',
      'مثال‌ها: gemäß dem Vertrag، laut der Zeitung، aufgrund der Verspätung، angesichts der Krise.',
    ],
    ex: [
      ['Gemäß [dem] Vertrag muss er zahlen.', 'طبق قرارداد باید بپردازد.'],
      ['Aufgrund [der] Verspätung verpassten wir den Zug.', 'به‌دلیل تأخیر قطار را از دست دادیم.'],
      ['Entgegen [der] Erwartung kam er pünktlich.', 'برخلاف انتظار به‌موقع آمد.'],
    ],
  },
  {
    level: 'C1', title: 'حروف اضافهٔ پس‌گذار و ساخت‌های دوطرفه',
    points: [
      'بعضی حروف اضافه بعد از اسم می‌آیند: dem Bericht zufolge، meiner Meinung nach، ihm zuliebe، dem Gesetz entsprechend.',
      'entlang: den Fluss entlang (Akk، بعد از اسم) / entlang des Flusses (Gen، قبل از اسم). gegenüber: dem Haus gegenüber / gegenüber dem Haus؛ با ضمیر همیشه بعد: mir gegenüber.',
      'اگر Genitiv از روی اسم دیده نشود (جمع بدون آرتیکل) اغلب Dativ می‌آید: wegen Bauarbeiten، trotz Verspätungen.',
    ],
    ex: [
      ['Dem Bericht zufolge ist die Lage ruhig.', 'طبق گزارش وضعیت آرام است.'],
      ['Ungeachtet [der] Kritik machte er weiter.', 'با وجود انتقاد ادامه داد.'],
      ['Hinsichtlich [des] Preises gibt es noch Fragen.', 'دربارهٔ قیمت هنوز پرسش هست.'],
    ],
  },
  {
    level: 'C2', title: 'Genitiv ادبی و اداری',
    points: [
      'kraft + Gen (kraft seines Amtes)، seitens + Gen (seitens der Behörde)، mangels + Gen (mangels Beweisen)، ungeachtet + Gen، unbeschadet + Gen، inmitten + Gen، zwecks + Gen.',
      'einschließlich، zuzüglich، abzüglich + Gen: zuzüglich der Versandkosten.',
      'diesseits / jenseits + Gen: jenseits der Alpen.',
    ],
    ex: [
      ['Kraft [seines] Amtes darf er das entscheiden.', 'به‌موجب مقامش حق تصمیم دارد.'],
      ['Seitens [der] Behörde gab es keine Einwände.', 'از سوی اداره اعتراضی نبود.'],
      ['Zuzüglich [der] Versandkosten zahlt man fünf Euro.', 'با احتساب هزینهٔ ارسال پنج یورو می‌پردازید.'],
    ],
  },
];

/** ─────────────── ۲) مکان و جهت ─────────────── */
const LOKAL: AdjLesson[] = [
  {
    level: 'A1', title: 'Wo؟ Woher؟ Wohin؟',
    points: [
      'سه پرسش مکانی: Wo؟ (کجا) ← in / an / bei … ؛ Woher؟ (از کجا) ← aus / von ؛ Wohin؟ (به کجا) ← nach / in / zu.',
      'شهر و کشور بدون آرتیکل: in Wien، aus Wien، nach Wien. کشور با آرتیکل (die Schweiz، die Türkei): in der Schweiz، aus der Schweiz، in die Schweiz.',
      'ساختمان: in der Schule، aus der Schule، in die Schule. شخص یا اداره: beim Arzt، vom Arzt، zum Arzt.',
    ],
    table: {
      head: ['', 'شهر/کشور', 'ساختمان', 'شخص'],
      rows: [
        ['Wo?', 'in Wien', 'in [der] Schule / im Kino', 'bei[m] Arzt'],
        ['Woher?', 'aus Wien', 'aus [der] Schule / aus [dem] Kino', 'vo[m] Arzt'],
        ['Wohin?', 'nach Wien', 'in [die] Schule / ins Kino', 'zu[m] Arzt'],
      ],
    },
    ex: [
      ['Ich wohne in Wien.', 'من در وین زندگی می‌کنم.'],
      ['Wir fahren nach Deutschland.', 'ما به آلمان می‌رویم.'],
      ['Er geht zum Arzt.', 'او پیش دکتر می‌رود.'],
      ['Sie kommt aus der Türkei.', 'او اهل ترکیه است.'],
    ],
    warn: 'nach Hause (به خانه) و zu Hause (در خانه) را با هم قاطی نکن.',
  },
  {
    level: 'A2', title: 'an / auf / zu / nach در جمله‌های روزمره',
    points: [
      'an = کنار/لبه: am Meer، am Fluss، an der Haltestelle، an der Tür، am Fenster. جهت: ans Meer.',
      'auf = روی سطح یا مکان باز: auf dem Markt، auf der Post، auf dem Land، auf den Berg؛ جهت: aufs Land.',
      'جهت‌های جغرافیایی: im Norden / im Süden (Wo?)، in den Norden / in den Süden (Wohin؟)، nach Norden.',
    ],
    ex: [
      ['Wir fahren im Sommer ans Meer.', 'تابستان به دریا می‌رویم.'],
      ['Ich warte an der Haltestelle.', 'کنار ایستگاه منتظرم.'],
      ['Er lebt lieber auf dem Land.', 'او زندگی در روستا را ترجیح می‌دهد.'],
      ['Wir sind im Norden von Deutschland.', 'ما در شمال آلمانیم.'],
    ],
  },
  {
    level: 'B1', title: 'عبور و مسیر: durch، über، um، entlang، vorbei، gegenüber، bis',
    points: [
      'durch + Akk = از میان: durch den Wald. über + Akk = از روی/از طریق: über die Brücke. um + Akk = دور/پشت: um die Ecke.',
      'entlang (بعد از اسم، Akk): die Straße entlang. an + Dat + vorbei: an der Kirche vorbei.',
      'gegenüber + Dat (قبل یا بعد از اسم): dem Bahnhof gegenüber. bis zu + Dat: bis zur Ampel.',
    ],
    ex: [
      ['Wir gehen durch den Wald.', 'از میان جنگل می‌رویم.'],
      ['Gehen Sie die Straße entlang.', 'در امتداد خیابان بروید.'],
      ['Fahren Sie an der Kirche vorbei.', 'از کنار کلیسا رد شوید.'],
      ['Gehen Sie bis zur Ampel.', 'تا چراغ بروید.'],
    ],
  },
  {
    level: 'B2', title: 'مکان‌های رسمی: außerhalb، jenseits، unweit، inmitten',
    points: [
      'همه با Genitiv: außerhalb der Stadt، innerhalb des Landes، jenseits des Rheins، diesseits der Grenze، unweit des Bahnhofs، inmitten des Dorfes، oberhalb / unterhalb des Hauses.',
      'vom Fenster aus (از پنجره)، von hier aus، von oben herab: ساختار von … aus برای «نقطهٔ دید».',
      'bei uns / bei euch برای «در کشور/خانوادهٔ ما»: Bei uns in Österreich isst man gern Knödel.',
    ],
    ex: [
      ['Das Haus liegt außerhalb der Stadt.', 'خانه بیرون از شهر است.'],
      ['Jenseits des Rheins liegt Frankreich.', 'آن‌سوی راین فرانسه است.'],
      ['Vom Fenster aus sieht man den Garten.', 'از پنجره باغ دیده می‌شود.'],
    ],
  },
  {
    level: 'C1', title: 'ظرایف: Insel، Straße، Ausland، Internet',
    points: [
      'جزیره: auf Sylt، auf der Insel Rügen. شهر: in Hamburg. خیابان: in der Goethestraße / auf der Hauptstraße (خود جاده).',
      'im Ausland / ins Ausland، im Internet، im Fernsehen، im Radio، in den Bergen، im Gebirge، auf dem Land.',
      'قاعده‌ها اغلب عرف زبان‌اند و باید جمله‌وار حفظ شوند.',
    ],
    ex: [
      ['Wir verbringen den Urlaub auf Sylt.', 'تعطیلات را روی جزیرهٔ زیلت می‌گذرانیم.'],
      ['Sie arbeitet im Ausland.', 'او در خارج از کشور کار می‌کند.'],
      ['Der Film läuft im Fernsehen.', 'فیلم از تلویزیون پخش می‌شود.'],
    ],
  },
];

/** ─────────────── ۳) Wechselpräpositionen ─────────────── */
const WECHSEL: AdjLesson[] = [
  {
    level: 'A1', title: 'Wo؟ ← Dativ ،  Wohin؟ ← Akkusativ',
    points: [
      'نُه حرف اضافه: an، auf، hinter، in، neben، über، unter، vor، zwischen.',
      'پرسش Wo؟ (جای ثابت) ← Dativ. پرسش Wohin؟ (حرکت به سمت جایی) ← Akkusativ.',
      'جفت‌فعل‌ها: stellen (Akk) / stehen (Dat)، legen / liegen، setzen / sitzen، hängen (متعدی، Akk) / hängen (لازم، Dat).',
    ],
    table: {
      head: ['Wohin? + Akk', 'Wo? + Dat'],
      rows: [
        ['stellen — Ich stelle die Flasche auf [den] Tisch.', 'stehen — Die Flasche steht auf [dem] Tisch.'],
        ['legen — Ich lege das Buch auf [den] Tisch.', 'liegen — Das Buch liegt auf [dem] Tisch.'],
        ['setzen — Er setzt sich auf [den] Stuhl.', 'sitzen — Er sitzt auf [dem] Stuhl.'],
        ['hängen — Ich hänge das Bild an [die] Wand.', 'hängen — Das Bild hängt an [der] Wand.'],
      ],
    },
    ex: [
      ['Wir gehen ins Kino.', 'ما به سینما می‌رویم. (Wohin → Akk)'],
      ['Wir sind im Kino.', 'ما در سینماییم. (Wo → Dat)'],
    ],
  },
  {
    level: 'A2', title: 'افعال حرکتی و ایستا، ادغام‌ها',
    points: [
      'افعال حرکت (gehen، fahren، laufen، fliegen، kommen، stellen، legen) معمولاً Wohin؟ ← Akk.',
      'افعال حالت (sein، bleiben، wohnen، arbeiten، warten، stehen، liegen، sitzen) معمولاً Wo؟ ← Dat.',
      'ادغام‌ها: in das = ins، in dem = im، an das = ans، an dem = am، auf das = aufs.',
    ],
    ex: [
      ['Ich bin im Garten.', 'من در باغم.'],
      ['Ich gehe in den Garten.', 'به باغ می‌روم.'],
      ['Das Auto steht in der Garage.', 'ماشین در گاراژ است.'],
      ['Er fährt das Auto in die Garage.', 'او ماشین را داخل گاراژ می‌برد.'],
    ],
  },
  {
    level: 'B1', title: 'über، unter، vor، auf در معنای ترکیبی',
    points: [
      'über + Dat: بالای (ثابت)، über + Akk: به بالای/دربارهٔ: Über dem Sofa hängt ein Bild. Ich hänge das Bild über das Sofa.',
      'Wo؟ ← Tagesordnung: Das Thema steht auf der Tagesordnung. Wohin؟: Wir setzen das Thema auf die Tagesordnung.',
      'وقتی فعل حرکتی نیست و پرسش «کجا» نیست، حالت از معنی یا فعل می‌آید (بخش بعد).',
    ],
    ex: [
      ['Über dem Sofa hängt ein Bild.', 'بالای مبل یک تابلو آویزان است.'],
      ['Wir setzen das Thema auf die Tagesordnung.', 'موضوع را در دستورکار می‌گذاریم.'],
    ],
  },
  {
    level: 'B2', title: 'وقتی حالت ثابت است (Rektion)',
    points: [
      'با بعضی افعال حرف اضافه ثابت است و حالت از Wo/Wohin نمی‌آید: sich verlieben in + Akk، glauben an + Akk، sich gewöhnen an + Akk، reagieren auf + Akk، warten auf + Akk.',
      'ثابت با Dativ: teilnehmen an + Dat، arbeiten an + Dat، Angst haben vor + Dat، bestehen aus + Dat، bestehen auf + Dat، leiden an + Dat.',
      'برای این فعل‌ها تب «یادگیری فعل‌ها» و «تمرین فعل‌ها» را ببین.',
    ],
    ex: [
      ['Er hat sich in sie verliebt.', 'او عاشق او شد. (in + Akk)'],
      ['Sie nimmt an dem Kurs teil.', 'او در دوره شرکت می‌کند. (an + Dat)'],
      ['Er hat Angst vor dem Hund.', 'او از سگ می‌ترسد. (vor + Dat)'],
    ],
  },
  {
    level: 'C1', title: 'عبارت‌های ثابت',
    points: [
      'auf dem Standpunkt stehen (Dat)، im Mittelpunkt stehen (Dat) / in den Mittelpunkt rücken (Akk).',
      'unter Druck stehen (Dat) / unter Druck setzen (Akk)، im Vordergrund stehen (Dat) / in den Vordergrund treten (Akk)، ins Gewicht fallen (Akk).',
      'منطق همان است: حالت ثابت و ایستا ← Dat؛ حرکت و تغییر ← Akk.',
    ],
    ex: [
      ['Er steht auf dem Standpunkt, dass das falsch ist.', 'او بر این موضع است که این غلط است.'],
      ['Die Firma steht unter großem Druck.', 'شرکت زیر فشار زیادی است.'],
      ['Dieser Aspekt fällt kaum ins Gewicht.', 'این جنبه تقریباً اهمیتی ندارد.'],
    ],
  },
];

/** ─────────────── ۴) زمان ─────────────── */
const ZEIT: AdjLesson[] = [
  {
    level: 'A1', title: 'um، am، im، von … bis',
    points: [
      'ساعت: um (um 8 Uhr). روز و بخش روز: am (am Montag، am Morgen، am Wochenende، am 5. Mai). ماه و فصل: im (im Mai، im Sommer).',
      'استثنا: in der Nacht، um Mitternacht. سال: im Jahr 2020 یا فقط 2020.',
      'بازه: von … bis: von 8 bis 12 Uhr.',
    ],
    table: {
      head: ['چه زمانی', 'حرف اضافه', 'مثال'],
      rows: [
        ['ساعت', '[um]', 'um 9 Uhr'],
        ['روز / تاریخ / بخش روز', '[am]', 'am Montag، am Morgen'],
        ['ماه / فصل', '[im]', 'im Mai، im Winter'],
        ['شب', '[in der]', 'in der Nacht'],
      ],
    },
    ex: [
      ['Der Kurs beginnt um 9 Uhr.', 'کلاس ساعت ۹ شروع می‌شود.'],
      ['Ich habe am Montag frei.', 'دوشنبه تعطیلم.'],
      ['Sie hat im Mai Geburtstag.', 'تولدش در ماه مه است.'],
    ],
  },
  {
    level: 'A2', title: 'vor، nach، in، seit، ab، bis، für، gegen، zwischen',
    points: [
      'vor + Dat = پیش (گذشته): vor einer Woche. in + Dat = بعد از اکنون (آینده): in einer Woche.',
      'seit + Dat = از … تا اکنون (ادامه دارد): Ich wohne seit zwei Jahren hier. für + Akk = مدت برنامه‌ریزی‌شده: Ich bleibe für drei Wochen.',
      'ab = از (شروع آینده)، bis = تا، gegen = حدود، nach = بعد از، zwischen = بین.',
    ],
    ex: [
      ['Ich bin vor drei Jahren nach Wien gezogen.', 'سه سال پیش به وین آمدم.'],
      ['Der Zug kommt in zehn Minuten.', 'قطار ده دقیقهٔ دیگر می‌رسد.'],
      ['Ich wohne seit drei Jahren in Wien.', 'سه سال است در وین زندگی می‌کنم.'],
      ['Wir kommen gegen 8 Uhr.', 'حدود ساعت ۸ می‌آییم.'],
    ],
    warn: 'seit (ادامه تا الان) ≠ vor (گذشتهٔ تمام‌شده) ≠ für (مدت برنامه‌ریزی‌شده).',
  },
  {
    level: 'B1', title: 'während، seit، vor، bis zu، ab',
    points: [
      'während + Gen = در طول: während der Pause. bei + Dat = هنگام: bei der Arbeit.',
      'ab dem 1. Mai (از ... به بعد)، bis zum 15. Mai (تا)، von nun an، von … an.',
      'gegen Abend (نزدیک عصر)، nach wie vor (هنوز هم)، vor allem (به‌ویژه).',
    ],
    ex: [
      ['Während der Pause trinke ich Kaffee.', 'در طول زنگ تفریح قهوه می‌نوشم.'],
      ['Das Angebot gilt ab dem 1. Januar.', 'پیشنهاد از اول ژانویه معتبر است.'],
      ['Die Anmeldung ist nur bis zum 15. Mai möglich.', 'ثبت‌نام فقط تا ۱۵ مه ممکن است.'],
    ],
  },
  {
    level: 'B2', title: 'innerhalb، binnen، im Laufe، vor Kurzem، bis auf Weiteres',
    points: [
      'innerhalb + Gen (یا innerhalb von + Dat) = در مدت: innerhalb einer Woche. binnen + Gen/Dat = درون: binnen eines Jahres.',
      'im Laufe + Gen = در طی: im Laufe der Jahre. außerhalb der Öffnungszeiten = خارج از ساعات کاری.',
      'عبارت‌های ثابت: vor Kurzem (اخیراً)، seit Kurzem (تازگی)، bis auf Weiteres (تا اطلاع ثانوی)، ab sofort، bis dahin، von nun an.',
    ],
    ex: [
      ['Er muss innerhalb einer Woche antworten.', 'او باید ظرف یک هفته پاسخ بدهد.'],
      ['Im Laufe der Jahre hat sich viel geändert.', 'در طی سال‌ها چیزهای زیادی تغییر کرده.'],
      ['Das gilt bis auf Weiteres.', 'این تا اطلاع ثانوی معتبر است.'],
    ],
  },
  {
    level: 'C1', title: 'در زبان رسمی: im Zuge، im Anschluss an، im Vorfeld',
    points: [
      'im Zuge + Gen (در پی): im Zuge der Reform. im Verlauf + Gen. im Vorfeld + Gen (پیش از): im Vorfeld der Wahl.',
      'im Anschluss an + Akk (بلافاصله بعد از): im Anschluss an die Sitzung. nach / mit / vor Ablauf + Gen: nach Ablauf der Frist.',
      'in Kürze (به‌زودی)، auf Dauer (در درازمدت)، auf absehbare Zeit.',
    ],
    ex: [
      ['Im Zuge der Reform wurden viele Gesetze geändert.', 'در پی اصلاحات قوانین زیادی تغییر کرد.'],
      ['Im Anschluss an die Sitzung gibt es Kaffee.', 'پس از جلسه قهوه هست.'],
      ['Die Ergebnisse liegen in Kürze vor.', 'نتایج به‌زودی آماده است.'],
    ],
  },
  {
    level: 'C2', title: 'عبارت‌های زمانی ادبی',
    points: [
      'von jeher / seit jeher (از همیشه)، über kurz oder lang (دیر یا زود)، zu gegebener Zeit (در زمان مناسب)، im Nachhinein (پس از وقوع)، mit der Zeit.',
      'binnen eines Jahres، auf Zeit، um die Jahrhundertwende، auf absehbare Zeit.',
      'این‌ها اغلب عبارت ثابت‌اند: همان‌طور که هستند یاد بگیر.',
    ],
    ex: [
      ['Das war von jeher so.', 'از قدیم همین‌طور بود.'],
      ['Über kurz oder lang wird er es merken.', 'دیر یا زود می‌فهمد.'],
      ['Wir melden uns zu gegebener Zeit.', 'در زمان مناسب خبر می‌دهیم.'],
    ],
  },
];

/** ─────────────── ۵) علت، وسیله، روش، هدف ─────────────── */
const GRUND: AdjLesson[] = [
  {
    level: 'A2', title: 'vor، aus، mit، ohne، für، durch، gegen، per',
    points: [
      'vor + Dat برای واکنش غیرارادی: vor Freude weinen، vor Angst zittern. aus + Dat برای انگیزهٔ آگاهانه: aus Liebe، aus Interesse، aus Versehen.',
      'mit + Dat = وسیله یا همراهی: mit dem Bus، mit einem Stift. ohne + Akk = بدون. für + Akk = برای (هدف/گیرنده). durch + Akk = از طریق.',
      'gegen + Akk = علیه/برای درمان: ein Mittel gegen Husten. per = از طریق (per Post، per E-Mail).',
    ],
    ex: [
      ['Er weint vor Freude.', 'از شادی گریه می‌کند.'],
      ['Sie hat es aus Liebe getan.', 'او این کار را از سر عشق کرد.'],
      ['Er schreibt mit einem Bleistift.', 'او با مداد می‌نویسد.'],
    ],
  },
  {
    level: 'B1', title: 'trotz، dank، statt، außer، durch / von در مجهول',
    points: [
      'trotz + Gen = با وجود. dank + Dat (یا Gen) = به‌لطف. statt / anstatt + Gen = به‌جای. außer + Dat = به‌جز. wegen + Gen = به‌خاطر.',
      'در مجهول: von + Dat = عامل (شخص یا چیز فعال)، durch + Akk = وسیله یا واسطه: Das Haus wurde von einem Architekten gebaut. Der Brief wurde durch einen Boten gebracht.',
    ],
    ex: [
      ['Trotz [des] Regens spielen wir Fußball.', 'با وجود باران فوتبال بازی می‌کنیم.'],
      ['Dank [der] guten Vorbereitung hat er bestanden.', 'به‌لطف آمادگی خوب قبول شد.'],
      ['Wegen seiner Krankheit konnte er nicht kommen.', 'به‌خاطر بیماری‌اش نتوانست بیاید.'],
    ],
  },
  {
    level: 'B2', title: 'aufgrund، infolge، angesichts، mangels، zwecks، mittels، anhand',
    points: [
      'همه با Genitiv: aufgrund / infolge / angesichts / mangels / zwecks / mittels / hinsichtlich / bezüglich / zugunsten / zulasten.',
      'anhand von + Dat و mithilfe von + Dat وقتی اسم آرتیکل ندارد: anhand von Beispielen، mithilfe eines Wörterbuchs.',
      'اینها معادل رسمی weil، obwohl، damit و … هستند.',
    ],
    ex: [
      ['Aufgrund [der] hohen Kosten verzichten wir.', 'به‌دلیل هزینهٔ بالا صرف‌نظر می‌کنیم.'],
      ['Mangels Beweisen wurde er freigesprochen.', 'به‌دلیل نبود مدرک تبرئه شد.'],
      ['Infolge [der] Krise sinken die Preise.', 'در پی بحران قیمت‌ها پایین می‌آید.'],
    ],
  },
  {
    level: 'C1', title: 'laut، gemäß، zufolge، ungeachtet، im Hinblick auf، um … willen',
    points: [
      'منبع و مطابقت: laut + Dat (یا Gen)، gemäß + Dat، entsprechend + Dat، dem Bericht zufolge.',
      'مقابله: ungeachtet + Gen، unbeschadet + Gen. دربارهٔ: im Hinblick auf + Akk، in Bezug auf + Akk، im Falle + Gen، im Rahmen + Gen.',
      'um … willen + Gen: um der Kinder willen (برای خاطر بچه‌ها).',
    ],
    ex: [
      ['Laut der Zeitung wird es morgen regnen.', 'طبق روزنامه فردا باران می‌بارد.'],
      ['Ungeachtet [der] Kritik machte er weiter.', 'با وجود انتقاد ادامه داد.'],
      ['Im Hinblick auf die Wahl wurde das Gesetz geändert.', 'با توجه به انتخابات قانون تغییر کرد.'],
    ],
  },
  {
    level: 'C2', title: 'تبدیل جملهٔ فرعی به ساخت اسمی (Nominalstil)',
    points: [
      'weil / da ← wegen، aufgrund، infolge + Gen. obwohl ← trotz، ungeachtet + Gen. wenn ← bei، im Falle + Gen. damit / um … zu ← zwecks، zur + اسم.',
      'ساخت اسمی فشرده و رسمی است و در نوشتار اداری و علمی زیاد دیده می‌شود.',
      'kraft + Gen = به‌موجب: kraft seines Amtes.',
    ],
    ex: [
      ['Wegen starken Regens fiel das Fest aus.', 'به‌خاطر باران شدید جشن لغو شد.'],
      ['Trotz seiner Krankheit kam er.', 'با وجود بیماری‌اش آمد.'],
      ['Bei Regen fällt das Fest aus.', 'اگر باران ببارد جشن لغو می‌شود.'],
    ],
  },
];

/** ─────────────── ۶) ادغام‌ها و da(r)- / wo(r)- ─────────────── */
const VERSCHM: AdjLesson[] = [
  {
    level: 'A2', title: 'ادغام حرف اضافه و آرتیکل (im، am، zum، zur، ins …)',
    points: [
      'حرف اضافه + آرتیکل معین اغلب ادغام می‌شوند: in dem = im، an dem = am، zu dem = zum، zu der = zur، bei dem = beim، von dem = vom.',
      'جهت: in das = ins، an das = ans، auf das = aufs، für das = fürs، um das = ums، durch das = durchs.',
      'اگر اسم را مشخص و تأکیدی بگویی ادغام نمی‌کنی: Ich gehe zu dem Mann, den ich gestern getroffen habe.',
    ],
    table: {
      head: ['حرف اضافه + آرتیکل', 'ادغام‌شده'],
      rows: [
        ['in dem / an dem', '[im] / [am]'],
        ['zu dem / zu der', '[zum] / [zur]'],
        ['bei dem / von dem', '[beim] / [vom]'],
        ['in das / an das / auf das', '[ins] / [ans] / [aufs]'],
      ],
    },
    ex: [
      ['Ich gehe ins Kino.', 'به سینما می‌روم.'],
      ['Wir fahren zum Bahnhof.', 'به ایستگاه می‌رویم.'],
      ['Er war beim Arzt.', 'او پیش دکتر بود.'],
    ],
  },
  {
    level: 'B1', title: 'پرسش با wo(r)- و پاسخ با da(r)-',
    points: [
      'برای چیزها و مفاهیم: wo(r)- + حرف اضافه (Worauf؟ Womit؟ Wofür؟) و در پاسخ da(r)- + حرف اضافه (darauf، damit، dafür).',
      'اگر حرف اضافه با مصوت شروع شود r اضافه می‌شود: woran، worauf، worüber، daran، darauf، darüber.',
      'برای شخص: حرف اضافه + ضمیر پرسشی/شخصی: Auf wen wartest du? – Auf ihn. (نه darauf!)',
    ],
    table: {
      head: ['پرسش (چیز)', 'پاسخ (چیز)', 'پرسش (شخص)'],
      rows: [
        ['[Wor]auf', '[dar]auf', 'Auf wen'],
        ['[Wo]mit', '[da]mit', 'Mit wem'],
        ['[Wo]für', '[da]für', 'Für wen'],
        ['[Wor]über', '[dar]über', 'Über wen'],
        ['[Wo]vor', '[da]vor', 'Vor wem'],
      ],
    },
    ex: [
      ['Worauf wartest du? – Auf den Bus.', 'منتظر چه هستی؟ – اتوبوس.'],
      ['Auf wen wartest du? – Auf meinen Bruder.', 'منتظر کی هستی؟ – برادرم.'],
      ['Ich freue mich darauf.', 'من منتظر آن هستم (برایش ذوق دارم).'],
    ],
  },
  {
    level: 'B2', title: 'da(r)- + dass / zu + Infinitiv',
    points: [
      'اگر بعد از فعل (یا صفت/اسم) با حرف اضافه یک جملهٔ dass یا زیرجملهٔ مصدری بیاید، در جملهٔ اصلی da(r)- + حرف اضافه می‌آید: Ich freue mich darauf, dass du kommst.',
      'در بعضی موارد اختیاری است (Ich bitte (darum), dass …)، ولی در آزمون‌ها معمولاً نوشتنش خواسته می‌شود.',
      'فاعل یکی باشد: Ich warte darauf, ihn zu sehen. فاعل متفاوت: Ich warte darauf, dass er anruft.',
      'عبارات بی‌شخص: Es kommt darauf an, ob … / Es geht darum, dass … / Es liegt daran, dass …',
    ],
    ex: [
      ['Ich freue mich darauf, dich zu sehen.', 'برای دیدنت ذوق دارم.'],
      ['Es kommt darauf an, ob wir genug Zeit haben.', 'بستگی دارد که وقت کافی داشته باشیم.'],
      ['Sie ärgert sich darüber, dass er nie anruft.', 'او از اینکه او هیچ‌وقت زنگ نمی‌زند عصبانی است.'],
    ],
  },
  {
    level: 'C1', title: 'hier- ترکیب‌های رسمی و wo(r)- در جمله‌ٔ موصولی',
    points: [
      'ترکیب‌های رسمی با hier-: hiermit، hierzu، hierfür، hierbei، hierüber، hierauf: Hiermit bestätigen wir den Erhalt Ihres Schreibens.',
      'wo(r)- بعد از alles، nichts، etwas، das و برای ارجاع به کل جمله: Das ist alles, woran ich mich erinnern kann. Er sagte nichts, worüber sie sich wunderte.',
      'dadurch, dass … = از این راه که / به این دلیل که: Dadurch, dass er viel geübt hat, hat er bestanden.',
    ],
    ex: [
      ['Hiermit bestätigen wir den Erhalt Ihres Schreibens.', 'بدین‌وسیله دریافت نامهٔ شما را تأیید می‌کنیم.'],
      ['Das ist alles, woran ich mich erinnern kann.', 'این همهٔ چیزی است که یادم می‌آید.'],
      ['Dadurch, dass er viel geübt hat, hat er bestanden.', 'از آنجا که زیاد تمرین کرد قبول شد.'],
    ],
  },
];

/** ─────────────── ۷) اسم + حرف اضافه ─────────────── */
const NOMEN: AdjLesson[] = [
  {
    level: 'A2', title: 'نخستین اسم‌ها',
    points: [
      'بعضی اسم‌ها حرف اضافهٔ ثابت دارند، مثل فعل‌ها. حرف اضافه و حالت را همراه اسم یاد بگیر.',
      'Interesse an (+D)، Angst vor (+D)، Lust auf (+A)، Hoffnung auf (+A)، Frage nach (+D)، Antwort auf (+A)، Einladung zu (+D)، Grund für (+A)، Probleme mit (+D)، Erfahrung mit (+D).',
    ],
    ex: [
      ['Ich habe Interesse an Sprachen.', 'به زبان‌ها علاقه دارم.'],
      ['Er hat Angst vor Hunden.', 'او از سگ‌ها می‌ترسد.'],
      ['Hast du Lust auf einen Kaffee?', 'حوصلهٔ قهوه داری؟'],
    ],
  },
  {
    level: 'B1', title: 'احساس، مسئولیت و ارتباط',
    points: [
      'Wunsch nach (+D)، Verständnis für (+A)، Respekt vor (+D)، Verantwortung für (+A)، Sorge um (+A)، Kritik an (+D)، Mitleid mit (+D)، Vorbereitung auf (+A)، Unterschied zwischen (+D)، Teilnahme an (+D)، Reaktion auf (+A)، Einfluss auf (+A)، Ärger über (+A)، Zweifel an (+D).',
      'اغلب حرف اضافهٔ اسم همان حرف اضافهٔ فعل هم‌خانواده است: sich interessieren für ← Interesse an (تفاوت ممکن است!).',
    ],
    ex: [
      ['Sie hat Verständnis für seine Lage.', 'او نسبت به وضعیتش درک دارد.'],
      ['Die Verantwortung für die Kinder liegt bei den Eltern.', 'مسئولیت بچه‌ها با والدین است.'],
      ['Mein Wunsch nach Ruhe ist groß.', 'آرزوی آرامش بسیار است.'],
    ],
    warn: 'sich interessieren für، اما Interesse an؛ sich freuen auf، اما Freude an/über.',
  },
  {
    level: 'B2', title: 'اسم‌های رایج در متن‌های B2',
    points: [
      'Anspruch auf (+A)، Verzicht auf (+A)، Mangel an (+D)، Bedarf an (+D)، Nachfrage nach (+D)، Zugang zu (+D)، Verhältnis zu (+D)، Auswirkung auf (+A)، Zusammenhang zwischen (+D) / mit، Abneigung gegen (+A)، Hinweis auf (+A)، Bedeutung für (+A)، Vorliebe für (+A)، Anteil an (+D).',
      'در Schreiben با این اسم‌ها جمله‌های تحلیلی می‌سازی: Die Auswirkung auf die Umwelt ist groß.',
    ],
    ex: [
      ['Er hat Anspruch auf Urlaub.', 'او حق مرخصی دارد.'],
      ['Es gibt einen Mangel an Fachkräften.', 'کمبود نیروی متخصص هست.'],
      ['Die Nachfrage nach Elektroautos steigt.', 'تقاضا برای ماشین برقی بالا می‌رود.'],
    ],
  },
  {
    level: 'C1', title: 'اسم‌های دقیق و رسمی',
    points: [
      'Verstoß gegen (+A)، Eingriff in (+A)، Einmischung in (+A)، Neigung zu (+D)، Tendenz zu (+D)، Abhängigkeit von (+D)، Anfälligkeit für (+A)، Skepsis gegenüber (+D)، Voraussetzung für (+A)، Eignung für (+A)، Engagement für (+A).',
      'این‌ها در Lesen و Schreiben B2–C1 مرتب ظاهر می‌شوند.',
    ],
    ex: [
      ['Der Verstoß gegen die Regeln wurde bestraft.', 'تخطی از قوانین مجازات شد.'],
      ['Die Abhängigkeit von dem Ausland ist groß.', 'وابستگی به خارج زیاد است.'],
      ['Er zeigte Skepsis gegenüber dem Vorschlag.', 'او نسبت به پیشنهاد بدبین بود.'],
    ],
  },
  {
    level: 'C2', title: 'اسم‌های سبک بالا',
    points: [
      'Gespür für (+A)، Sinn für (+A)، Plädoyer für (+A)، Resonanz auf (+A)، Absage an (+A)، Abkehr von (+D)، Hinwendung zu (+D)، Distanzierung von (+D)، Vorbehalte gegen / gegenüber (+A / +D).',
      'در سخنرانی و مقاله‌های رسمی بسیار استفاده می‌شوند.',
    ],
    ex: [
      ['Er hat ein feines Gespür für Sprache.', 'او حس ظریفی نسبت به زبان دارد.'],
      ['Die Abkehr von der alten Politik war überfällig.', 'دست‌کشیدن از سیاست قدیمی دیر شده بود.'],
      ['Die Hinwendung zu erneuerbaren Energien ist unumkehrbar.', 'روی‌آوردن به انرژی‌های تجدیدپذیر بازگشت‌ناپذیر است.'],
    ],
  },
];

/** ─────────────── درس مرجع «فعل + حرف اضافه» (برای تب‌های یادگیری/تمرین فعل‌ها و جای‌خالی) ─────────────── */
export const VERBPREP_LESSONS: AdjLesson[] = [
  {
    level: 'A2', title: 'فعل + حرف اضافه + حالت',
    points: [
      'بعضی فعل‌ها حرف اضافهٔ ثابت دارند (Präpositionalobjekt) و حالتِ بعد از آن هم ثابت است؛ فعل را همراه حرف اضافه و حالت یاد بگیر.',
      'warten auf (+A)، denken an (+A)، sprechen mit (+D) / über (+A)، fragen nach (+D)، sich interessieren für (+A)، teilnehmen an (+D)، helfen bei (+D)، träumen von (+D)، gehören zu (+D).',
      'نکته: حرف اضافه با «کجا / کجا؟» (Wo/Wohin) تعیین نمی‌شود؛ باید یاد گرفته شود.',
    ],
    ex: [
      ['Ich warte auf den Bus.', 'منتظر اتوبوس هستم. (warten auf + Akk)'],
      ['Sie spricht mit dem Lehrer über das Problem.', 'او با معلم دربارهٔ مشکل صحبت می‌کند.'],
      ['Er nimmt an dem Kurs teil.', 'او در دوره شرکت می‌کند.'],
    ],
  },
  {
    level: 'B1', title: 'فعل‌های بازتابی و تفاوت معنایی',
    points: [
      'فعل‌های بازتابی: sich freuen auf (آینده) / über (حال و گذشته)، sich ärgern über، sich erinnern an، sich kümmern um، sich verlassen auf، sich entscheiden für، sich konzentrieren auf، sich vorbereiten auf، sich bewerben um / bei.',
      'سؤال: Worauf wartest du؟ (چیز) / Auf wen wartest du؟ (شخص). دو حرف اضافه در یک جمله: sprechen mit jemandem über etwas.',
    ],
    ex: [
      ['Ich freue mich auf die Ferien.', 'منتظر تعطیلاتم (آینده).'],
      ['Ich freue mich über das Geschenk.', 'از هدیه خوشحالم (حال).'],
      ['Sie kümmert sich um die Kinder.', 'او از بچه‌ها مراقبت می‌کند.'],
    ],
  },
  {
    level: 'B2', title: 'da(r)- + جمله و ساخت‌های بی‌شخص',
    points: [
      'بعد از فعل حرف‌اضافه‌ای، اگر dass یا zu + مصدر بیاید: Ich warte darauf, dass er anruft. (ساخت da(r)- را در تب «ادغام‌ها و da(r)-/wo(r)-» تمرین کن).',
      'ساخت‌های بی‌شخص: Es geht um + A، Es kommt auf + A an، Es liegt an + D، Es handelt sich um + A.',
      'یک فعل با دو حرف اضافه: sich unterhalten mit … über …، streiten mit … um / über …',
    ],
    ex: [
      ['Es geht um die Zukunft.', 'موضوع دربارهٔ آینده است.'],
      ['Es kommt auf die Zeit an.', 'بستگی به زمان دارد.'],
      ['Es handelt sich um ein Missverständnis.', 'یک سوءتفاهم است.'],
    ],
  },
  {
    level: 'C1', title: 'فعل‌های رسمی با حرف اضافه',
    points: [
      'beruhen auf (+D)، bestehen auf (+D) / aus (+D)، verfügen über (+A)، verstoßen gegen (+A)، streben nach (+D)، neigen zu (+D)، sich auseinandersetzen mit (+D)، resultieren aus (+D) / in (+D)، abzielen auf (+A)، hinweisen auf (+A)، zurückgreifen auf (+A)، eingehen auf (+A).',
      'برای حفظ بهتر: جمله بساز و با تمرین فاصله‌دار مرور کن.',
    ],
    ex: [
      ['Die Studie beruht auf neuen Daten.', 'مطالعه بر دادهٔ جدید استوار است.'],
      ['Er verfügt über viel Erfahrung.', 'او تجربهٔ زیادی دارد.'],
      ['Er verstößt gegen die Regeln.', 'او قوانین را نقض می‌کند.'],
    ],
  },
  {
    level: 'C2', title: 'Genitiv با فعل و ظرایف',
    points: [
      'فعل‌های با Genitiv (ادبی/رسمی): bedürfen، gedenken، sich erfreuen، sich schämen، sich entsinnen، anklagen، bezichtigen، verdächtigen. مثال: Wir gedenken der Opfer.',
      'ظرایف: beruhen auf ≈ basieren auf ≈ fußen auf (+D)؛ sich berufen auf (+A)؛ hinauslaufen auf (+A).',
    ],
    ex: [
      ['Wir gedenken der Opfer.', 'یاد قربانیان را گرامی می‌داریم.'],
      ['Das läuft auf eine Entscheidung hinaus.', 'این به یک تصمیم می‌انجامد.'],
    ],
  },
];

const LV6: Lvl[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const PRAEP_TOPICS: PraepTopic[] = [
  {
    id: 'kase', mode: 'prep_kase', label: 'حالت حروف اضافه', icon: '⚖️',
    desc: 'کدام حرف اضافه کدام حالت (Akk / Dat / Gen) می‌خواهد؟ آرتیکل درست بعد از حرف اضافه — از A1 تا C2',
    aiFocus: 'Kasus nach Präpositionen (Akkusativ: durch, für, gegen, ohne, um; Dativ: aus, bei, mit, nach, seit, von, zu, gegenüber, außer; Genitiv: wegen, trotz, während, statt, aufgrund, infolge, angesichts, hinsichtlich, innerhalb, außerhalb; formelle: gemäß, laut, entgegen, zufolge, ungeachtet, kraft, seitens). Die Lücke ist IMMER der Artikel (oder die Artikelform) nach der Präposition; setze den Nomen-Artikel in Klammern hinter die Lücke, z. B. "Ich fahre mit ___ Bus. (der Bus)"',
    levels: LV6, lessons: KASE,
  },
  {
    id: 'lokal', mode: 'prep_lokal', label: 'مکان و جهت', icon: '📍',
    desc: 'Wo؟ Woher؟ Wohin؟ — in، an، auf، bei، zu، nach، aus، von، durch، über، entlang… از A1 تا C1',
    aiFocus: 'Lokale Präpositionen (Wo? Woher? Wohin?): in, an, auf, bei, zu, nach, aus, von, durch, über, um, entlang, vorbei, gegenüber, bis, außerhalb, innerhalb, jenseits, diesseits, unweit, inmitten; Länder, Städte, Gebäude, Personen, Inseln, Straßen, Himmelsrichtungen. Die Lücke enthält die Präposition (ggf. mit Artikelverschmelzung wie zum, im, ins, am, ans)',
    levels: ['A1', 'A2', 'B1', 'B2', 'C1'], lessons: LOKAL,
  },
  {
    id: 'wechsel', mode: 'prep_wechsel', label: 'Wechselpräpositionen', icon: '🔀',
    desc: 'Wo؟ ← Dativ، Wohin؟ ← Akkusativ؛ stellen/stehen، legen/liegen، setzen/sitzen، hängen — از A1 تا C1',
    aiFocus: 'Wechselpräpositionen (an, auf, hinter, in, neben, über, unter, vor, zwischen) mit Akkusativ (Wohin?) und Dativ (Wo?), Verbpaare stellen/stehen, legen/liegen, setzen/sitzen, hängen; feste Wendungen (unter Druck stehen/setzen, im Mittelpunkt stehen, auf dem Standpunkt stehen); Verben mit fester Präposition (sich verlieben in + Akk, teilnehmen an + Dat). Die Lücke enthält Präposition+Artikel (z. B. "auf den", "im") oder das passende Verb',
    levels: ['A1', 'A2', 'B1', 'B2', 'C1'], lessons: WECHSEL,
  },
  {
    id: 'zeit', mode: 'prep_zeit', label: 'حروف اضافهٔ زمانی', icon: '⏰',
    desc: 'um، am، im، vor، nach، in، seit، ab، bis، für، während، innerhalb، im Zuge… — از A1 تا C2',
    aiFocus: 'Temporale Präpositionen (um, am, im, in, vor, nach, seit, ab, bis, von … bis, für, gegen, zwischen, während, über, innerhalb, binnen, außerhalb, im Laufe, vor Kurzem, bis auf Weiteres, im Zuge, im Anschluss an, im Vorfeld, nach Ablauf, in Kürze, von jeher, über kurz oder lang, zu gegebener Zeit, im Nachhinein). Die Lücke enthält die Präposition (ggf. mit Artikel)',
    levels: LV6, lessons: ZEIT,
  },
  {
    id: 'grund', mode: 'prep_grund', label: 'علت، وسیله و روش', icon: '🧭',
    desc: 'vor، aus، mit، durch، wegen، trotz، dank، aufgrund، infolge، laut، gemäß، zwecks — از A2 تا C2',
    aiFocus: 'Kausale, modale, konzessive und finale Präpositionen (vor, aus, mit, ohne, für, durch, gegen, per, wegen, trotz, dank, statt, außer, von/durch im Passiv, aufgrund, infolge, angesichts, mangels, zwecks, mittels, anhand, hinsichtlich, laut, gemäß, entsprechend, zufolge, ungeachtet, im Hinblick auf, im Falle, um … willen, kraft, Nominalstil-Umformungen). Die Lücke enthält die Präposition',
    levels: ['A2', 'B1', 'B2', 'C1', 'C2'], lessons: GRUND,
  },
  {
    id: 'verschm', mode: 'prep_verschm', label: 'ادغام‌ها و da(r)- / wo(r)-', icon: '🧬',
    desc: 'im، am، zum، zur، ins… و Worauf/Darauf، Woran/Daran، ‌hiermit، darauf, dass… — از A2 تا C1',
    aiFocus: 'Präposition-Artikel-Verschmelzungen (im, am, zum, zur, beim, vom, ins, ans, aufs) sowie Pronominaladverbien: Fragewörter mit wo(r)- (worauf, womit, woran, wofür), da(r)-Wörter (darauf, damit, daran, dafür) bei Sachen vs. Präposition + Pronomen bei Personen (auf ihn, mit ihr), da(r)- + dass/zu-Infinitiv (Ich freue mich darauf, dass …), hier-Komposita (hiermit, hierzu), wo(r)- als Relativ nach alles/nichts/etwas (alles, woran er sich erinnert), dadurch, dass',
    levels: ['A2', 'B1', 'B2', 'C1'], lessons: VERSCHM,
  },
  {
    id: 'nomen', mode: 'prep_nomen', label: 'اسم + حرف اضافه', icon: '🏷️',
    desc: 'Interesse an، Angst vor، Hoffnung auf، Mangel an، Verstoß gegen، Gespür für… — از A2 تا C2',
    aiFocus: 'Nomen mit festen Präpositionen und deren Kasus (Interesse an + Dat., Angst vor + Dat., Lust auf + Akk., Hoffnung auf + Akk., Frage nach + Dat., Wunsch nach + Dat., Verständnis für + Akk., Respekt vor + Dat., Sorge um + Akk., Kritik an + Dat., Anspruch auf + Akk., Mangel an + Dat., Nachfrage nach + Dat., Zugang zu + Dat., Auswirkung auf + Akk., Verstoß gegen + Akk., Eingriff in + Akk., Abhängigkeit von + Dat., Skepsis gegenüber + Dat., Gespür für + Akk., Abkehr von + Dat., Hinwendung zu + Dat.). Die Lücke enthält die Präposition',
    levels: ['A2', 'B1', 'B2', 'C1', 'C2'], lessons: NOMEN,
  },
];

export const PRAEP_BY_MODE: Record<string, PraepTopic> = Object.fromEntries(PRAEP_TOPICS.map(t => [t.mode, t]));
export const PRAEP_MODES: PraepMode[] = PRAEP_TOPICS.map(t => t.mode);
export const isPraepMode = (m: string | null | undefined): m is PraepMode => !!m && m in PRAEP_BY_MODE;

/** تمرین‌های قدیمی که یک برگهٔ «📖 آموزش» دریافت می‌کنند (دکمهٔ 📖 در نوار بالای تمرین) */
export interface LessonRef { title: string; icon: string; desc: string; levels: Lvl[]; lessons: AdjLesson[] }
export const LESSON_SHEETS: Record<string, LessonRef> = {
  vprep: { title: 'فعل + حرف اضافه', icon: '🔗', desc: 'قاعده‌ها و نمونه‌های فعل‌هایی که حرف اضافهٔ ثابت دارند (A2 تا C2).', levels: ['A2', 'B1', 'B2', 'C1', 'C2'], lessons: VERBPREP_LESSONS },
  wsh: { title: 'فعل + حرف اضافه', icon: '🔗', desc: 'قاعده‌ها و نمونه‌های فعل‌هایی که حرف اضافهٔ ثابت دارند (A2 تا C2).', levels: ['A2', 'B1', 'B2', 'C1', 'C2'], lessons: VERBPREP_LESSONS },
  prepcase: { title: 'حالت حروف اضافه', icon: '⚖️', desc: 'Akk / Dat / Gen و آرتیکل‌ها، سطح‌به‌سطح.', levels: LV6, lessons: KASE },
  case: { title: 'حرف اضافه + آرتیکل', icon: '🧩', desc: 'اول حالت حرف اضافه، بعد آرتیکل درست (جدول آرتیکل‌ها در سطح A1).', levels: LV6, lessons: KASE },
};
