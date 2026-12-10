/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * praepBank.ts — بانک سؤال‌های آمادهٔ تمرین حروف اضافه (آفلاین) + تولیدکنندهٔ بی‌پایان برای «حالت حروف اضافه»
 * هر سؤال: جملهٔ آلمانی با ___ ، پاسخ، گزینه‌ها، ترجمه و قاعده. (alts = پاسخ‌های درست دیگر)
 */

import type { Lvl } from './konnektorenData';
import type { AdjQ } from './adjektivData';
import type { PraepTopicId } from './praepData';

let _n = 0;
const mk = (level: Lvl, prompt: string, answer: string, opts: string, fa: string, rule: string, alts?: string): AdjQ => ({
  id: `p${++_n}`, level, prompt, answer, opts: opts ? opts.split('|') : undefined, fa, rule,
  alts: alts ? alts.split('|') : undefined,
});

/* ───────────── ۱) حالت حروف اضافه (آرتیکل بعد از حرف اضافه) ───────────── */
const KASE: AdjQ[] = [
  mk('A1', 'Ich fahre mit ___ Bus. (der Bus)', 'dem', 'dem|den|der|des', 'من با اتوبوس می‌روم.', 'mit + Dativ؛ مذکر ← dem.'),
  mk('A1', 'Das Geschenk ist für ___ Lehrer. (der Lehrer)', 'den', 'dem|den|der|des', 'هدیه برای معلم است.', 'für + Akkusativ؛ مذکر ← den.'),
  mk('A1', 'Er kommt aus ___ Schule. (die Schule)', 'der', 'die|der|dem|den', 'او از مدرسه می‌آید.', 'aus + Dativ؛ مؤنث ← der.'),
  mk('A1', 'Wir gehen durch ___ Park. (der Park)', 'den', 'dem|den|der|das', 'از میان پارک می‌رویم.', 'durch + Akkusativ.'),
  mk('A1', 'Sie wohnt bei ___ Eltern. (die Eltern)', 'den', 'die|den|der|dem', 'او پیش پدر و مادرش زندگی می‌کند.', 'bei + Dativ؛ جمع ← den.'),
  mk('A1', 'Ohne ___ Auto kommen wir nicht an. (das Auto)', 'das', 'das|dem|des|den', 'بدون ماشین نمی‌رسیم.', 'ohne + Akkusativ؛ خنثی ← das.'),
  mk('A1', 'Nach ___ Unterricht gehe ich nach Hause. (der Unterricht)', 'dem', 'den|dem|der|des', 'بعد از کلاس به خانه می‌روم.', 'nach + Dativ.'),
  mk('A1', 'Der Hund läuft um ___ Haus. (das Haus)', 'das', 'das|dem|des|der', 'سگ دور خانه می‌دود.', 'um + Akkusativ.'),
  mk('A1', 'Ich gehe zu ___ Arzt. (der Arzt)', 'dem', 'den|dem|der|des', 'پیش دکتر می‌روم.', 'zu + Dativ (zu dem = zum).', 'zum'),
  mk('A1', 'Das Buch ist von ___ Lehrerin. (die Lehrerin)', 'der', 'die|der|dem|den', 'کتاب از معلم است.', 'von + Dativ؛ مؤنث ← der.'),
  mk('A1', 'Das Auto fährt gegen ___ Wand. (die Wand)', 'die', 'die|der|dem|den', 'ماشین به دیوار می‌خورد.', 'gegen + Akkusativ.'),
  mk('A2', 'Seit ___ Sommer lerne ich Deutsch. (der Sommer)', 'dem', 'den|dem|der|des', 'از تابستان آلمانی یاد می‌گیرم.', 'seit + Dativ.'),
  mk('A2', 'Außer ___ Kindern waren alle da. (die Kinder)', 'den', 'die|den|der|dem', 'جز بچه‌ها همه بودند.', 'außer + Dativ؛ جمع ← den.'),
  mk('A2', 'Das Café ist gegenüber ___ Bahnhof. (der Bahnhof)', 'dem', 'den|dem|der|des', 'کافه روبه‌روی ایستگاه است.', 'gegenüber + Dativ.'),
  mk('A2', 'Ich gehe in ___ Küche. (die Küche; wohin?)', 'die', 'die|der|dem|den', 'به آشپزخانه می‌روم.', 'in + Akk (Wohin؟).'),
  mk('A2', 'Das Bild hängt an ___ Wand. (die Wand; wo?)', 'der', 'die|der|dem|den', 'تابلو به دیوار آویزان است.', 'an + Dat (Wo؟).'),
  mk('A2', 'Er legt das Buch auf ___ Tisch. (der Tisch; wohin?)', 'den', 'den|dem|der|das', 'کتاب را روی میز می‌گذارد.', 'auf + Akk (Wohin؟).'),
  mk('A2', 'Das Buch liegt auf ___ Tisch. (der Tisch; wo?)', 'dem', 'den|dem|der|das', 'کتاب روی میز است.', 'auf + Dat (Wo؟).'),
  mk('B1', 'Wegen ___ Regens bleiben wir zu Hause. (der Regen)', 'des', 'des|dem|den|der', 'به‌خاطر باران خانه می‌مانیم.', 'wegen + Genitiv؛ مذکر ← des.'),
  mk('B1', 'Trotz ___ schlechten Wetters gehen wir spazieren. (das Wetter)', 'des', 'des|dem|der|das', 'با وجود هوای بد قدم می‌زنیم.', 'trotz + Genitiv.'),
  mk('B1', 'Während ___ Ferien fahren wir ans Meer. (die Ferien)', 'der', 'die|der|den|dem', 'در تعطیلات به دریا می‌رویم.', 'während + Genitiv؛ جمع ← der.'),
  mk('B1', 'Statt ___ Autos nehme ich den Zug. (das Auto)', 'des', 'des|dem|das|der', 'به‌جای ماشین قطار می‌گیرم.', 'statt + Genitiv.'),
  mk('B1', 'Wegen ___ Krankheit fehlt sie. (die Krankheit)', 'der', 'die|der|dem|den', 'به‌خاطر بیماری غایب است.', 'wegen + Genitiv؛ مؤنث ← der.'),
  mk('B2', 'Gemäß ___ Vertrag muss er zahlen. (der Vertrag)', 'dem', 'dem|den|des|der', 'طبق قرارداد باید بپردازد.', 'gemäß + Dativ.'),
  mk('B2', 'Aufgrund ___ Verspätung verpassten wir den Zug. (die Verspätung)', 'der', 'die|der|dem|den', 'به‌دلیل تأخیر قطار را از دست دادیم.', 'aufgrund + Genitiv.'),
  mk('B2', 'Angesichts ___ Krise sparen alle. (die Krise)', 'der', 'die|der|dem|den', 'با توجه به بحران همه صرفه‌جویی می‌کنند.', 'angesichts + Genitiv.'),
  mk('B2', 'Laut ___ Zeitung wird es morgen regnen. (die Zeitung)', 'der', 'die|der|dem|den', 'طبق روزنامه فردا باران می‌بارد.', 'laut + Dativ (یا Genitiv).'),
  mk('B2', 'Innerhalb ___ Woche muss er antworten. (die Woche)', 'der', 'die|der|dem|den', 'ظرف یک هفته باید جواب بدهد.', 'innerhalb + Genitiv.'),
  mk('B2', 'Entgegen ___ Erwartung kam er pünktlich. (die Erwartung)', 'der', 'die|der|dem|den', 'برخلاف انتظار به‌موقع آمد.', 'entgegen + Dativ.'),
  mk('C1', 'Ungeachtet ___ Kritik machte er weiter. (die Kritik)', 'der', 'die|der|dem|den', 'با وجود انتقاد ادامه داد.', 'ungeachtet + Genitiv.'),
  mk('C1', 'Hinsichtlich ___ Preises gibt es noch Fragen. (der Preis)', 'des', 'des|dem|den|der', 'دربارهٔ قیمت هنوز پرسش هست.', 'hinsichtlich + Genitiv.'),
  mk('C1', 'Infolge ___ Unfalls war die Straße gesperrt. (der Unfall)', 'des', 'des|dem|den|der', 'در پی تصادف خیابان بسته بود.', 'infolge + Genitiv.'),
  mk('C1', 'Anlässlich ___ Jubiläums gab es ein Fest. (das Jubiläum)', 'des', 'des|dem|das|der', 'به‌مناسبت سالگرد جشنی بود.', 'anlässlich + Genitiv.'),
  mk('C1', 'Oberhalb ___ Dorfes liegt eine Burg. (das Dorf)', 'des', 'des|dem|das|der', 'بالای روستا قلعه‌ای است.', 'oberhalb + Genitiv.'),
  mk('C2', 'Kraft ___ Amtes darf er das entscheiden. (sein Amt)', 'seines', 'seines|seinem|seinen|seiner', 'به‌موجب مقامش حق تصمیم دارد.', 'kraft + Genitiv.'),
  mk('C2', 'Seitens ___ Behörde gab es keine Einwände. (die Behörde)', 'der', 'die|der|dem|den', 'از سوی اداره اعتراضی نبود.', 'seitens + Genitiv.'),
  mk('C2', 'Inmitten ___ Menschenmenge fand sie ihn. (die Menschenmenge)', 'der', 'die|der|dem|den', 'میان جمعیت او را پیدا کرد.', 'inmitten + Genitiv.'),
  mk('C2', 'Zuzüglich ___ Versandkosten zahlt man fünf Euro. (die Versandkosten)', 'der', 'die|der|dem|den', 'با احتساب هزینهٔ ارسال پنج یورو.', 'zuzüglich + Genitiv.'),
  mk('C2', 'Jenseits ___ Alpen beginnt Italien. (die Alpen)', 'der', 'die|der|dem|den', 'آن‌سوی آلپ ایتالیا شروع می‌شود.', 'jenseits + Genitiv.'),
];

/* ───────────── ۲) مکان و جهت ───────────── */
const LOKAL: AdjQ[] = [
  mk('A1', 'Ich wohne ___ Wien.', 'in', 'in|nach|aus|zu', 'من در وین زندگی می‌کنم.', 'Wo؟ + شهر ← in.'),
  mk('A1', 'Wir fahren ___ Deutschland.', 'nach', 'nach|in|zu|aus', 'ما به آلمان می‌رویم.', 'Wohin؟ + کشور بدون آرتیکل ← nach.'),
  mk('A1', 'Sie kommt ___ der Türkei.', 'aus', 'aus|von|nach|bei', 'او اهل ترکیه است.', 'Woher؟ + کشور ← aus.'),
  mk('A1', 'Er geht ___ Arzt.', 'zum', 'zum|beim|vom|im', 'او پیش دکتر می‌رود.', 'Wohin؟ + شخص ← zu (zum).'),
  mk('A1', 'Ich war gestern ___ Arzt.', 'beim', 'zum|beim|vom|im', 'دیروز پیش دکتر بودم.', 'Wo؟ + شخص ← bei (beim).'),
  mk('A1', 'Sie geht ___ Kino.', 'ins', 'ins|im|zum|nach', 'او به سینما می‌رود.', 'Wohin؟ + ساختمان ← in + Akk.'),
  mk('A1', 'Er fährt ___ Hause.', 'nach', 'nach|zu|in|an', 'او به خانه می‌رود.', 'nach Hause (جهت).'),
  mk('A1', 'Ich bin ___ Hause.', 'zu', 'zu|nach|in|an', 'من در خانه‌ام.', 'zu Hause (جای ثابت).'),
  mk('A1', 'Ich komme gerade ___ Arbeit.', 'von der', 'von der|aus der|bei der|zur', 'همین الان از سر کار می‌آیم.', 'Woher؟ + محل کار/موقعیت ← von.'),
  mk('A2', 'Wir fahren im Sommer ___ Meer.', 'ans', 'ans|am|im|ins', 'تابستان به دریا می‌رویم.', 'Wohin؟ + an das Meer = ans.'),
  mk('A2', 'Das Bild hängt ___ Wand.', 'an der', 'an der|an die|auf der|in der', 'تابلو به دیوار آویزان است.', 'Wo؟ + Dat: an der Wand.'),
  mk('A2', 'Ich warte ___ Haltestelle.', 'an der', 'an der|auf der|in der|bei der', 'کنار ایستگاه منتظرم.', 'an der Haltestelle.'),
  mk('A2', 'Sie sind ___ Land gefahren.', 'aufs', 'aufs|ins|ans|zum', 'آنها به روستا رفتند.', 'aufs Land (Wohin؟).'),
  mk('A2', 'Er lebt lieber ___ Land als in der Stadt.', 'auf dem', 'auf dem|im|am|beim', 'او زندگی در روستا را ترجیح می‌دهد.', 'auf dem Land (Wo؟).'),
  mk('A2', 'Ich muss noch ___ Post.', 'zur', 'zur|im|am|vom', 'هنوز باید به پست بروم.', 'Wohin؟ + اداره ← zu (zur).'),
  mk('A2', 'Der Zug fährt ___ Hamburg.', 'nach', 'nach|in|zu|bei', 'قطار به هامبورگ می‌رود.', 'nach + شهر.'),
  mk('A2', 'Wir sind ___ Norden von Deutschland.', 'im', 'im|am|auf dem|zum', 'ما در شمال آلمانیم.', 'im Norden (Wo؟).'),
  mk('A2', 'Ich fliege ___ Süden.', 'in den', 'in den|im|nach|zum', 'به جنوب پرواز می‌کنم.', 'in den Süden (Wohin؟).'),
  mk('B1', 'Wir gehen ___ den Wald.', 'durch', 'durch|über|um|gegen', 'از میان جنگل می‌رویم.', 'durch = از میان.'),
  mk('B1', 'Der Zug fährt ___ die Brücke.', 'über', 'über|durch|um|unter', 'قطار از روی پل می‌گذرد.', 'über = از روی.'),
  mk('B1', 'Das Hotel liegt direkt ___ Fluss.', 'am', 'am|im|zum|ans', 'هتل درست کنار رودخانه است.', 'an dem = am.'),
  mk('B1', 'Die Bank ist gleich ___ die Ecke.', 'um', 'um|durch|über|an', 'بانک همین‌جا پشت گوشه است.', 'um die Ecke.'),
  mk('B1', 'Gehen Sie die Straße ___, dann links.', 'entlang', 'entlang|durch|über|nach', 'در امتداد خیابان بروید و بعد چپ.', 'die Straße entlang.'),
  mk('B1', 'Fahren Sie ___ der Kirche vorbei.', 'an', 'an|bei|von|zu', 'از کنار کلیسا رد شوید.', 'an + Dat + vorbei.'),
  mk('B1', 'Das Hotel liegt dem Bahnhof ___.', 'gegenüber', 'gegenüber|entlang|vorbei|zufolge', 'هتل روبه‌روی ایستگاه است.', 'gegenüber (بعد از اسم).'),
  mk('B1', 'Gehen Sie ___ zur Ampel.', 'bis', 'bis|nach|um|ab', 'تا چراغ بروید.', 'bis zu + Dat.'),
  mk('B2', 'Das Haus liegt ___ der Stadtgrenze, auf dem Land.', 'außerhalb', 'außerhalb|innerhalb|oberhalb|diesseits', 'خانه بیرون از حدود شهر است.', 'außerhalb + Gen.'),
  mk('B2', '___ des Rheins liegt Frankreich. (auf der anderen Seite)', 'Jenseits', 'Jenseits|Diesseits|Innerhalb|Entlang', 'آن‌سوی راین فرانسه است.', 'jenseits + Gen.'),
  mk('B2', 'Sie wohnen ___ des Bahnhofs. (nicht weit von)', 'unweit', 'unweit|entlang|bis|gegenüber', 'آنها نزدیک ایستگاه زندگی می‌کنند.', 'unweit + Gen.'),
  mk('B2', '___ des Dorfes liegt ein kleiner See. (mitten in)', 'Inmitten', 'Inmitten|Außerhalb|Jenseits|Oberhalb', 'وسط روستا دریاچه‌ای کوچک است.', 'inmitten + Gen.'),
  mk('B2', 'Man sieht ___ Fenster aus den Garten.', 'vom', 'vom|am|im|zum', 'از پنجره باغ دیده می‌شود.', 'vom Fenster aus.'),
  mk('B2', '___ uns in Österreich isst man gern Knödel.', 'Bei', 'Bei|Zu|In|Nach', 'نزد ما در اتریش کوفته می‌خورند.', 'bei uns = در کشور/خانوادهٔ ما.'),
  mk('C1', 'Wir verbringen den Urlaub ___ Sylt.', 'auf', 'auf|in|an|bei', 'تعطیلات را روی جزیرهٔ زیلت می‌گذرانیم.', 'جزیره ← auf.'),
  mk('C1', 'Er lebt ___ der Goethestraße.', 'in', 'in|auf|an|bei', 'او در خیابان گوته زندگی می‌کند.', 'نشانی ← in der … straße.'),
  mk('C1', 'Sie arbeitet ___ Ausland.', 'im', 'im|in|am|aufs', 'او در خارج از کشور کار می‌کند.', 'im Ausland.'),
  mk('C1', 'Der Film läuft ___ Fernsehen.', 'im', 'im|am|auf dem|beim', 'فیلم در تلویزیون پخش می‌شود.', 'im Fernsehen.'),
  mk('C1', 'Ich habe es ___ Internet gelesen.', 'im', 'im|am|auf dem|beim', 'آن را در اینترنت خواندم.', 'im Internet.'),
  mk('C1', 'Wir wandern ___ den Bergen.', 'in', 'in|auf|an|zu', 'در کوه‌ها پیاده‌روی می‌کنیم.', 'in den Bergen.'),
  mk('C1', 'Sie sind ___ Ausland gezogen.', 'ins', 'ins|im|zum|nach', 'آنها به خارج از کشور رفتند.', 'ins Ausland (Wohin؟).'),
];

/* ───────────── ۳) Wechselpräpositionen ───────────── */
const WECHSEL: AdjQ[] = [
  mk('A1', 'Die Katze sitzt ___ Sofa. (wo?)', 'auf dem', 'auf dem|auf den|auf das|im', 'گربه روی مبل نشسته است.', 'Wo؟ ← Dativ.'),
  mk('A1', 'Ich lege das Buch ___ Tisch. (wohin?)', 'auf den', 'auf den|auf dem|in den|an den', 'کتاب را روی میز می‌گذارم.', 'Wohin؟ ← Akkusativ.'),
  mk('A1', 'Das Buch liegt ___ Tisch. (wo?)', 'auf dem', 'auf dem|auf den|auf der|in dem', 'کتاب روی میز است.', 'Wo؟ ← Dativ.'),
  mk('A1', 'Er stellt die Flasche ___ Kühlschrank. (wohin?)', 'in den', 'in den|in dem|auf den|im', 'بطری را داخل یخچال می‌گذارد.', 'Wohin؟ ← Akk.'),
  mk('A1', 'Die Flasche steht ___ Kühlschrank. (wo?)', 'im', 'im|in den|ins|am', 'بطری در یخچال است.', 'Wo؟ ← Dat (in dem = im).'),
  mk('A1', 'Wir gehen ___ Kino. (wohin?)', 'ins', 'ins|im|zum|beim', 'به سینما می‌رویم.', 'in das = ins.'),
  mk('A1', 'Wir sind ___ Kino. (wo?)', 'im', 'ins|im|zum|beim', 'در سینماییم.', 'in dem = im.'),
  mk('A1', 'Er hängt das Bild ___ Wand. (wohin?)', 'an die', 'an die|an der|auf die|in die', 'تابلو را به دیوار می‌آویزد.', 'Wohin؟ ← Akk: an die Wand.'),
  mk('A1', 'Das Bild hängt ___ Wand. (wo?)', 'an der', 'an der|an die|auf der|in der', 'تابلو به دیوار آویزان است.', 'Wo؟ ← Dat: an der Wand.'),
  mk('A1', 'Das Kind setzt sich ___ Stuhl. (wohin?)', 'auf den', 'auf den|auf dem|am|im', 'کودک روی صندلی می‌نشیند.', 'Wohin؟ ← Akk.'),
  mk('A1', 'Das Kind sitzt ___ Stuhl. (wo?)', 'auf dem', 'auf dem|auf den|auf der|im', 'کودک روی صندلی نشسته است.', 'Wo؟ ← Dat.'),
  mk('A2', 'Er fährt das Auto ___ Garage. (wohin?)', 'in die', 'in die|in der|an die|auf die', 'او ماشین را داخل گاراژ می‌برد.', 'Wohin؟ ← Akk.'),
  mk('A2', 'Das Auto steht ___ Garage. (wo?)', 'in der', 'in der|in die|an der|auf der', 'ماشین در گاراژ است.', 'Wo؟ ← Dat.'),
  mk('A2', 'Sie legt den Schlüssel ___ Tasche. (wohin?)', 'in die', 'in die|in der|an die|auf die', 'او کلید را در کیف می‌گذارد.', 'Wohin؟ ← Akk.'),
  mk('A2', 'Der Schlüssel liegt ___ Tasche. (wo?)', 'in der', 'in der|in die|an der|auf der', 'کلید در کیف است.', 'Wo؟ ← Dat.'),
  mk('A2', 'Ich hänge die Jacke ___ Haken. (wohin?)', 'an den', 'an den|an dem|am|ans', 'کاپشن را به قلاب می‌آویزم.', 'Wohin؟ ← Akk (der Haken).'),
  mk('A2', 'Die Jacke hängt ___ Haken. (wo?)', 'am', 'am|an den|ans|im', 'کاپشن به قلاب آویزان است.', 'Wo؟ ← Dat (an dem = am).'),
  mk('A2', 'Wir fahren ___ Berg. (wohin? auf)', 'auf den', 'auf den|auf dem|am|im', 'به بالای کوه می‌رویم.', 'Wohin؟ ← Akk.'),
  mk('A2', 'Wir sind ___ Berg. (wo? auf)', 'auf dem', 'auf dem|auf den|am|ins', 'ما روی کوه هستیم.', 'Wo؟ ← Dat.'),
  mk('B1', 'Das Thema steht ___ Tagesordnung. (wo?)', 'auf der', 'auf der|auf die|in der|an der', 'موضوع در دستورکار است.', 'Wo؟ ← Dat.'),
  mk('B1', 'Wir setzen das Thema ___ Tagesordnung. (wohin?)', 'auf die', 'auf die|auf der|in die|an die', 'موضوع را در دستورکار می‌گذاریم.', 'Wohin؟ ← Akk.'),
  mk('B1', 'Sie hängt eine Lampe ___ den Tisch.', 'über', 'über|unter|neben|vor', 'او یک لامپ بالای میز می‌آویزد.', 'über + Akk.'),
  mk('B1', 'Unter dem Bett ___ ein alter Koffer. (liegen/legen)', 'liegt', 'liegt|legt|lag|gelegt', 'زیر تخت یک چمدان کهنه است.', 'liegen (لازم) ← Dat.'),
  mk('B1', 'Ich ___ das Buch auf den Tisch. (liegen/legen)', 'lege', 'lege|liege|legt|lag', 'کتاب را روی میز می‌گذارم.', 'legen (متعدی) ← Akk.'),
  mk('B1', 'Die Gläser ___ im Schrank. (stehen/stellen)', 'stehen', 'stehen|stellen|steht|stelle', 'لیوان‌ها در کمد هستند.', 'stehen (لازم).'),
  mk('B1', 'Sie ___ die Gläser in den Schrank. (stehen/stellen)', 'stellt', 'stellt|steht|stehen|stellen', 'او لیوان‌ها را در کمد می‌گذارد.', 'stellen (متعدی).'),
  mk('B1', 'Er ___ sich aufs Sofa. (sitzen/setzen)', 'setzt', 'setzt|sitzt|saß|gesessen', 'او روی مبل می‌نشیند.', 'sich setzen = حرکت.'),
  mk('B1', 'Er ___ auf dem Sofa. (sitzen/setzen)', 'sitzt', 'sitzt|setzt|setzte|gesetzt', 'او روی مبل نشسته است.', 'sitzen = حالت.'),
  mk('B2', 'Er hat sich ___ sie verliebt.', 'in', 'in|an|auf|von', 'او عاشق او شد.', 'sich verlieben in + Akk.'),
  mk('B2', 'Ich glaube ___ ihn.', 'an', 'an|auf|in|über', 'من به او ایمان دارم.', 'glauben an + Akk.'),
  mk('B2', 'Sie nimmt ___ dem Kurs teil.', 'an', 'an|auf|in|bei', 'او در دوره شرکت می‌کند.', 'teilnehmen an + Dat.'),
  mk('B2', 'Wir gewöhnen uns ___ das Klima.', 'an', 'an|auf|in|mit', 'ما به آب‌وهوا عادت می‌کنیم.', 'sich gewöhnen an + Akk.'),
  mk('B2', 'Er hat Angst ___ dem Hund.', 'vor', 'vor|an|auf|für', 'او از سگ می‌ترسد.', 'Angst haben vor + Dat.'),
  mk('B2', 'Ich warte ___ den Bus.', 'auf', 'auf|an|für|nach', 'منتظر اتوبوس هستم.', 'warten auf + Akk.'),
  mk('C1', 'Er steht ___ dem Standpunkt, dass das falsch ist.', 'auf', 'auf|an|in|bei', 'او بر این موضع است که این غلط است.', 'auf dem Standpunkt stehen (Dat).'),
  mk('C1', 'Dieses Problem steht ___ Mittelpunkt der Debatte.', 'im', 'im|ins|am|aufs', 'این مسئله مرکز بحث است.', 'im Mittelpunkt stehen (Dat).'),
  mk('C1', 'Sie setzt ihre Mitarbeiter ___ Druck.', 'unter', 'unter|über|vor|auf', 'او کارمندانش را تحت فشار می‌گذارد.', 'unter Druck setzen (Akk).'),
  mk('C1', 'Die Firma steht ___ großem Druck.', 'unter', 'unter|über|vor|auf', 'شرکت زیر فشار زیادی است.', 'unter Druck stehen (Dat).'),
  mk('C1', 'Dieses Thema rückt ___ Vordergrund.', 'in den', 'in den|im|auf den|vor den', 'این موضوع به پیش‌زمینه می‌آید.', 'in den Vordergrund rücken (Akk).'),
  mk('C1', 'Dieser Aspekt fällt kaum ___ Gewicht.', 'ins', 'ins|im|am|aufs', 'این جنبه تقریباً اهمیتی ندارد.', 'ins Gewicht fallen.'),
];

/* ───────────── ۴) زمان ───────────── */
const ZEIT: AdjQ[] = [
  mk('A1', 'Der Kurs beginnt ___ 9 Uhr.', 'um', 'um|am|im|in', 'کلاس ساعت ۹ شروع می‌شود.', 'ساعت ← um.'),
  mk('A1', 'Ich habe ___ Montag frei.', 'am', 'am|um|im|in', 'دوشنبه تعطیلم.', 'روز ← am.'),
  mk('A1', 'Wir fahren ___ Sommer ans Meer.', 'im', 'im|am|um|in', 'تابستان به دریا می‌رویم.', 'فصل ← im.'),
  mk('A1', 'Sie hat ___ Mai Geburtstag.', 'im', 'im|am|um|zu', 'تولدش در ماه مه است.', 'ماه ← im.'),
  mk('A1', 'Ich schlafe ___ Nacht.', 'in der', 'in der|am|um|im', 'شب می‌خوابم.', 'in der Nacht.'),
  mk('A1', '___ Wochenende gehen wir wandern.', 'Am', 'Am|Im|Um|In', 'آخر هفته پیاده‌روی می‌رویم.', 'am Wochenende.'),
  mk('A1', 'Das Geschäft ist von 8 ___ 18 Uhr geöffnet.', 'bis', 'bis|um|zu|nach', 'مغازه از ۸ تا ۱۸ باز است.', 'von … bis.'),
  mk('A2', 'Ich wohne ___ drei Jahren in Wien. (und noch immer)', 'seit', 'seit|vor|für|in', 'سه سال است در وین زندگی می‌کنم.', 'seit = تا الان ادامه دارد.'),
  mk('A2', 'Ich bin ___ drei Jahren nach Wien gezogen.', 'vor', 'seit|vor|für|in', 'سه سال پیش به وین آمدم.', 'vor = پیش (گذشتهٔ تمام‌شده).'),
  mk('A2', 'Der Zug kommt ___ zehn Minuten. (ab jetzt)', 'in', 'in|vor|seit|nach', 'قطار ده دقیقهٔ دیگر می‌رسد.', 'in = بعد از اکنون.'),
  mk('A2', 'Der Unterricht ist zu Ende. ___ dem Unterricht gehe ich nach Hause.', 'Nach', 'Nach|Seit|Vor|Ab', 'بعد از کلاس به خانه می‌روم.', 'nach = بعد از.'),
  mk('A2', 'Ich bleibe ___ zwei Wochen in Berlin. (geplant)', 'für', 'für|seit|vor|in', 'برای دو هفته در برلین می‌مانم.', 'für = مدت برنامه‌ریزی‌شده.'),
  mk('A2', '___ Montag arbeite ich wieder.', 'Ab', 'Ab|Seit|Vor|In', 'از دوشنبه دوباره کار می‌کنم.', 'ab = از (شروع).'),
  mk('A2', 'Wir kommen ___ 8 Uhr. (ungefähr)', 'gegen', 'gegen|um|bis|seit', 'حدود ساعت ۸ می‌آییم.', 'gegen = حدود.'),
  mk('A2', 'Die Prüfung ist ___ 10 und 12 Uhr.', 'zwischen', 'zwischen|um|gegen|seit', 'امتحان بین ۱۰ و ۱۲ است.', 'zwischen.'),
  mk('B1', '___ der Pause trinke ich Kaffee.', 'Während', 'Während|Seit|Bis|Ab', 'در زنگ تفریح قهوه می‌نوشم.', 'während + Gen.'),
  mk('B1', 'Ich arbeite hier ___ 2019 und bin noch immer zufrieden.', 'seit', 'seit|vor|für|bis', 'از ۲۰۱۹ اینجا کار می‌کنم.', 'seit + Dativ.'),
  mk('B1', '___ einer Woche war ich krank.', 'Vor', 'Vor|Seit|In|Nach', 'یک هفته پیش بیمار بودم.', 'vor = پیش.'),
  mk('B1', 'Die Anmeldung ist nur ___ zum 15. Mai möglich.', 'bis', 'bis|ab|seit|vor', 'ثبت‌نام فقط تا ۱۵ مه ممکن است.', 'bis zum.'),
  mk('B1', 'Das Angebot gilt ___ 1. Januar.', 'ab dem', 'ab dem|seit dem|bis dem|vor dem', 'پیشنهاد از اول ژانویه معتبر است.', 'ab dem + تاریخ.'),
  mk('B1', '___ Abend wird es kühler.', 'Gegen', 'Gegen|Seit|Ab|Zwischen', 'نزدیک عصر هوا خنک‌تر می‌شود.', 'gegen = حدود.'),
  mk('B2', 'Er muss ___ einer Woche antworten. (nicht später als)', 'innerhalb', 'innerhalb|seit|ab|gegen', 'او باید ظرف یک هفته جواب بدهد.', 'innerhalb + Gen.', 'binnen'),
  mk('B2', '___ der Öffnungszeiten ist das Büro geschlossen.', 'Außerhalb', 'Außerhalb|Innerhalb|Während|Binnen', 'بیرون از ساعات کاری دفتر بسته است.', 'außerhalb + Gen.'),
  mk('B2', '___ Laufe der Jahre hat sich viel geändert.', 'Im', 'Im|Am|Zum|Beim', 'در طی سال‌ها زیاد تغییر کرده.', 'im Laufe + Gen.'),
  mk('B2', '___ Kurzem habe ich ihn gesehen. (vor kurzer Zeit)', 'Vor', 'Vor|Seit|In|Nach', 'به‌تازگی او را دیدم.', 'vor Kurzem = اخیراً.'),
  mk('B2', 'Das gilt ___ auf Weiteres.', 'bis', 'bis|seit|ab|nach', 'این تا اطلاع ثانوی معتبر است.', 'bis auf Weiteres.'),
  mk('B2', 'Wir treffen uns ___ Ende des Monats.', 'am', 'am|im|um|zu', 'آخر ماه همدیگر را می‌بینیم.', 'am Ende.'),
  mk('C1', '___ der Reform wurden viele Gesetze geändert.', 'Im Zuge', 'Im Zuge|Am Zuge|Zum Zuge|Beim Zuge', 'در پی اصلاحات قوانین زیادی عوض شد.', 'im Zuge + Gen.'),
  mk('C1', '___ Ablauf der Frist kann man nicht mehr widersprechen.', 'Nach', 'Nach|Seit|Ab|Vor', 'پس از پایان مهلت دیگر نمی‌شود اعتراض کرد.', 'nach Ablauf + Gen.', 'Mit'),
  mk('C1', '___ Anschluss an die Sitzung gibt es Kaffee.', 'Im', 'Im|Am|Zum|Beim', 'بعد از جلسه قهوه هست.', 'im Anschluss an + Akk.'),
  mk('C1', '___ Vorfeld der Wahl gab es viele Debatten.', 'Im', 'Im|Am|Zum|Beim', 'پیش از انتخابات بحث‌های زیادی بود.', 'im Vorfeld + Gen.'),
  mk('C1', 'Die Ergebnisse liegen ___ Kürze vor.', 'in', 'in|an|auf|zu', 'نتایج به‌زودی آماده است.', 'in Kürze.'),
  mk('C1', 'Das Gesetz gilt ___ absehbare Zeit.', 'auf', 'auf|in|für|bis', 'قانون برای آیندهٔ قابل‌پیش‌بینی معتبر است.', 'auf absehbare Zeit.', 'für'),
  mk('C2', 'Das war schon ___ jeher so.', 'von', 'von|seit|vor|ab', 'از قدیم همین‌طور بود.', 'von jeher / seit jeher.', 'seit'),
  mk('C2', '___ kurz oder lang wird er es merken.', 'Über', 'Über|Um|Auf|Vor', 'دیر یا زود می‌فهمد.', 'über kurz oder lang.'),
  mk('C2', 'Wir melden uns ___ gegebener Zeit.', 'zu', 'zu|in|auf|mit', 'در زمان مناسب خبر می‌دهیم.', 'zu gegebener Zeit.'),
  mk('C2', 'Das werden wir ___ Nachhinein verstehen.', 'im', 'im|am|zum|beim', 'بعداً (پس از وقوع) خواهیم فهمید.', 'im Nachhinein.'),
  mk('C2', 'Er hat ___ eines Jahres sein Studium beendet.', 'binnen', 'binnen|seit|ab|gegen', 'او ظرف یک سال تحصیلش را تمام کرد.', 'binnen + Gen.', 'innerhalb'),
];

/* ───────────── ۵) علت، وسیله، روش ───────────── */
const GRUND: AdjQ[] = [
  mk('A2', 'Er weint ___ Freude.', 'vor', 'vor|aus|von|für', 'از شادی گریه می‌کند.', 'واکنش غیرارادی ← vor.'),
  mk('A2', 'Sie zittert ___ Angst.', 'vor', 'vor|aus|mit|durch', 'از ترس می‌لرزد.', 'vor + احساس.'),
  mk('A2', 'Er hat es ___ Liebe getan.', 'aus', 'aus|vor|von|durch', 'او این کار را از سر عشق کرد.', 'انگیزه ← aus.'),
  mk('A2', 'Er schreibt ___ einem Bleistift.', 'mit', 'mit|durch|per|bei', 'او با مداد می‌نویسد.', 'وسیله ← mit.'),
  mk('A2', '___ Hilfe kann ich das nicht machen.', 'Ohne', 'Ohne|Mit|Für|Gegen', 'بدون کمک نمی‌توانم این را انجام دهم.', 'ohne + Akk.'),
  mk('A2', 'Gibt es etwas ___ Husten?', 'gegen', 'gegen|durch|aus|bei', 'چیزی برای سرفه هست؟', 'gegen = علیه (درمان).'),
  mk('A2', 'Das Paket schicke ich ___ Post.', 'per', 'per|aus|vor|bei', 'بسته را با پست می‌فرستم.', 'per Post.', 'mit der'),
  mk('B1', '___ des Regens spielen wir Fußball. (obwohl es regnet)', 'Trotz', 'Trotz|Wegen|Dank|Statt', 'با وجود باران فوتبال بازی می‌کنیم.', 'trotz + Gen.'),
  mk('B1', '___ der guten Vorbereitung hat er bestanden.', 'Dank', 'Dank|Trotz|Statt|Ohne', 'به‌لطف آمادگی خوب قبول شد.', 'dank + Dat/Gen.'),
  mk('B1', '___ des Autos nehme ich den Zug.', 'Statt', 'Statt|Wegen|Während|Trotz', 'به‌جای ماشین قطار می‌گیرم.', 'statt + Gen.', 'Anstatt'),
  mk('B1', 'Alle sind gekommen ___ Peter. (nur er nicht)', 'außer', 'außer|dank|trotz|wegen', 'همه آمدند جز پیتر.', 'außer + Dat.'),
  mk('B1', 'Der Brief wurde ___ einen Boten gebracht.', 'durch', 'durch|von|mit|für', 'نامه به‌وسیلهٔ یک پیک آورده شد.', 'مجهول: وسیله ← durch + Akk.'),
  mk('B1', 'Das Haus wurde ___ einem berühmten Architekten gebaut.', 'von', 'von|durch|mit|für', 'خانه را یک معمار مشهور ساخته.', 'مجهول: عامل ← von + Dat.'),
  mk('B1', '___ seiner Krankheit konnte er nicht kommen.', 'Wegen', 'Wegen|Trotz|Dank|Statt', 'به‌خاطر بیماری‌اش نتوانست بیاید.', 'wegen + Gen.'),
  mk('B2', '___ der hohen Kosten verzichten wir. (formal: wegen)', 'Aufgrund', 'Aufgrund|Trotz|Statt|Während', 'به‌دلیل هزینهٔ بالا صرف‌نظر می‌کنیم.', 'aufgrund + Gen.', 'Angesichts|Infolge|Wegen'),
  mk('B2', 'Das ergibt sich ___ der Zahlen.', 'anhand', 'anhand|entlang|gegenüber|zuliebe', 'این از روی اعداد معلوم می‌شود.', 'anhand + Gen.', 'aufgrund'),
  mk('B2', 'Wir überprüfen das ___ eines Tests.', 'mittels', 'mittels|zwecks|mangels|seitens', 'با یک آزمون آن را بررسی می‌کنیم.', 'mittels + Gen.', 'mithilfe'),
  mk('B2', '___ Beweisen wurde er freigesprochen.', 'Mangels', 'Mangels|Dank|Trotz|Kraft', 'به‌دلیل نبود مدرک تبرئه شد.', 'mangels + Gen (= به‌دلیل نبود).'),
  mk('B2', 'Er ruft an ___ Klärung der Frage.', 'zwecks', 'zwecks|mangels|seitens|infolge', 'برای روشن‌شدن موضوع تلفن می‌زند.', 'zwecks + Gen.'),
  mk('B2', '___ der Wirtschaftskrise sinken die Preise.', 'Infolge', 'Infolge|Mangels|Zwecks|Ungeachtet', 'در پی بحران اقتصادی قیمت‌ها پایین می‌آید.', 'infolge + Gen.'),
  mk('B2', '___ der Qualität gibt es keine Beschwerden.', 'Hinsichtlich', 'Hinsichtlich|Anstatt|Dank|Samt', 'دربارهٔ کیفیت شکایتی نیست.', 'hinsichtlich + Gen.', 'Bezüglich'),
  mk('C1', '___ seiner Aussage war er zu Hause.', 'Laut', 'Laut|Dank|Mangels|Statt', 'طبق گفتهٔ او در خانه بود.', 'laut + Dat/Gen.'),
  mk('C1', '___ dem Vertrag muss er zahlen.', 'Gemäß', 'Gemäß|Trotz|Seit|Außer', 'طبق قرارداد باید بپردازد.', 'gemäß + Dat.', 'Laut|Entsprechend'),
  mk('C1', 'Dem Bericht ___ ist die Lage ruhig.', 'zufolge', 'zufolge|zuliebe|zuwider|entgegen', 'طبق گزارش وضع آرام است.', 'zufolge (بعد از اسم).'),
  mk('C1', '___ der Kritik machte er weiter.', 'Ungeachtet', 'Ungeachtet|Dank|Mangels|Zufolge', 'با وجود انتقاد ادامه داد.', 'ungeachtet + Gen.', 'Trotz'),
  mk('C1', 'Im Hinblick ___ die Wahl wurde das Gesetz geändert.', 'auf', 'auf|an|für|zu', 'با توجه به انتخابات قانون تغییر کرد.', 'im Hinblick auf + Akk.'),
  mk('C1', '___ des Falles, dass es regnet, bleiben wir drinnen.', 'Im Falle', 'Im Falle|Am Falle|Zum Falle|Beim Falle', 'در صورت باران داخل می‌مانیم.', 'im Falle + Gen.'),
  mk('C1', 'Er blieb um der Kinder ___.', 'willen', 'willen|wegen|halber|zuliebe', 'او به‌خاطر بچه‌ها ماند.', 'um … willen + Gen.'),
  mk('C2', 'Nominalstil: Weil es stark regnete, fiel das Fest aus. = ___ starken Regens fiel das Fest aus.', 'Wegen', 'Wegen|Trotz|Statt|Samt', 'به‌خاطر باران شدید جشن لغو شد.', 'weil ← wegen / aufgrund / infolge.', 'Aufgrund|Infolge'),
  mk('C2', 'Nominalstil: Obwohl er krank war, kam er. = ___ seiner Krankheit kam er.', 'Trotz', 'Trotz|Wegen|Dank|Statt', 'با وجود بیماری‌اش آمد.', 'obwohl ← trotz / ungeachtet.', 'Ungeachtet'),
  mk('C2', 'Nominalstil: Damit die Lage geklärt wird, ruft er an. = ___ Klärung der Lage ruft er an.', 'Zur', 'Zur|Mangels|Trotz|Infolge', 'برای روشن‌شدن وضع زنگ می‌زند.', 'damit ← zur / zwecks.', 'Zwecks'),
  mk('C2', 'Nominalstil: Wenn es regnet, fällt das Fest aus. = ___ Regen fällt das Fest aus.', 'Bei', 'Bei|Trotz|Wegen|Dank', 'در صورت باران جشن لغو می‌شود.', 'wenn ← bei / im Falle.'),
  mk('C2', 'Die Mitarbeiter, ___ Ausnahme des Chefs, waren da.', 'mit', 'mit|ohne|außer|bis', 'کارمندان به‌جز رئیس حاضر بودند.', 'mit Ausnahme + Gen.'),
  mk('C2', '___ seines Amtes darf er unterschreiben.', 'Kraft', 'Kraft|Dank|Mangels|Statt', 'به‌موجب مقامش حق امضا دارد.', 'kraft + Gen.'),
];

/* ───────────── ۶) ادغام‌ها و da(r)- / wo(r)- ───────────── */
const VERSCHM: AdjQ[] = [
  mk('A2', 'Ich gehe ___ Kino. (in das)', 'ins', 'ins|im|zum|am', 'به سینما می‌روم.', 'in das = ins.'),
  mk('A2', 'Er wohnt ___ Haus. (in dem)', 'im', 'im|ins|zum|am', 'او در این خانه زندگی می‌کند.', 'in dem = im.'),
  mk('A2', 'Wir fahren ___ Bahnhof. (zu dem)', 'zum', 'zum|zur|beim|vom', 'به ایستگاه می‌رویم.', 'zu dem = zum.'),
  mk('A2', 'Sie geht ___ Schule. (zu der)', 'zur', 'zum|zur|bei|von', 'او به مدرسه می‌رود.', 'zu der = zur.'),
  mk('A2', 'Ich war ___ Arzt. (bei dem)', 'beim', 'beim|vom|zum|am', 'پیش دکتر بودم.', 'bei dem = beim.'),
  mk('A2', 'Er kommt ___ Training. (von dem)', 'vom', 'vom|beim|zum|im', 'او از تمرین می‌آید.', 'von dem = vom.'),
  mk('A2', 'Wir gehen ___ Meer. (an das)', 'ans', 'ans|am|ins|zum', 'به لب دریا می‌رویم.', 'an das = ans.'),
  mk('B1', '___ wartest du? – Auf den Bus. (چیز)', 'Worauf', 'Worauf|Auf wen|Womit|Wofür', 'منتظر چه هستی؟', 'چیز ← wo(r)- + auf.'),
  mk('B1', '___ wartest du? – Auf meinen Bruder. (شخص)', 'Auf wen', 'Auf wen|Worauf|Wofür|Woran', 'منتظر چه کسی هستی؟', 'شخص ← حرف اضافه + wen.'),
  mk('B1', '___ denkst du? – An den Urlaub.', 'Woran', 'Woran|Worauf|Womit|Worüber', 'به چه فکر می‌کنی؟', 'denken an → woran.'),
  mk('B1', '___ interessierst du dich? – Für Musik.', 'Wofür', 'Wofür|Woran|Worauf|Womit', 'به چه علاقه داری؟', 'sich interessieren für → wofür.'),
  mk('B1', '___ sprecht ihr? – Über das Wetter.', 'Worüber', 'Worüber|Womit|Wovon|Woran', 'دربارهٔ چه صحبت می‌کنید؟', 'sprechen über → worüber.'),
  mk('B1', '___ fährst du? – Mit dem Zug.', 'Womit', 'Womit|Wofür|Worauf|Woran', 'با چه می‌روی؟', 'mit → womit.'),
  mk('B1', 'Ich freue mich auf die Ferien. – Ich freue mich ___.', 'darauf', 'darauf|daran|dafür|damit', 'منتظر آن هستم.', 'auf → darauf.'),
  mk('B1', 'Hast du Angst vor Spinnen? – Ja, ich habe ___ Angst.', 'davor', 'davor|daran|dafür|dabei', 'بله، از آن می‌ترسم.', 'vor → davor.'),
  mk('B1', 'Interessierst du dich für Politik? – Ja, ich interessiere mich ___.', 'dafür', 'dafür|daran|darauf|damit', 'بله به آن علاقه دارم.', 'für → dafür.'),
  mk('B1', 'Er wartet auf seine Freundin. – Er wartet auf ___. (شخص)', 'sie', 'sie|darauf|ihr|dafür', 'او منتظر اوست.', 'شخص ← حرف اضافه + ضمیر (auf sie).'),
  mk('B1', 'Wir sprechen mit dem Chef. – Wir sprechen mit ___.', 'ihm', 'ihm|damit|ihn|ihr', 'با او صحبت می‌کنیم.', 'شخص ← mit ihm (نه damit).'),
  mk('B2', 'Ich freue mich ___, dich zu sehen.', 'darauf', 'darauf|daran|damit|dafür', 'برای دیدنت ذوق دارم.', 'sich freuen auf → darauf.'),
  mk('B2', 'Er besteht ___, dass wir pünktlich sind.', 'darauf', 'darauf|daran|damit|dabei', 'او اصرار دارد که ما به‌موقع باشیم.', 'bestehen auf → darauf.'),
  mk('B2', 'Es kommt ___ an, ob wir genug Zeit haben.', 'darauf', 'darauf|daran|damit|dafür', 'بستگی دارد وقت کافی داشته باشیم.', 'es kommt auf … an.'),
  mk('B2', 'Sie ärgert sich ___, dass er nie anruft.', 'darüber', 'darüber|darauf|daran|damit', 'او عصبانی است از اینکه او زنگ نمی‌زند.', 'sich ärgern über → darüber.'),
  mk('B2', 'Ich bitte Sie ___, leise zu sein.', 'darum', 'darum|darauf|daran|dafür', 'از شما می‌خواهم ساکت باشید.', 'bitten um → darum.'),
  mk('B2', 'Wir denken ___ nach, ins Ausland zu ziehen.', 'darüber', 'darüber|daran|darauf|darum', 'در این باره فکر می‌کنیم که به خارج برویم.', 'nachdenken über → darüber.'),
  mk('C1', 'Das ist alles, ___ ich mich erinnern kann.', 'woran', 'woran|worauf|womit|worüber', 'این همهٔ چیزی است که یادم می‌آید.', 'sich erinnern an → woran.'),
  mk('C1', 'Er sagte nichts, ___ sie sich wunderte.', 'worüber', 'worüber|woran|womit|wofür', 'او چیزی نگفت و او تعجب کرد.', 'sich wundern über → worüber.'),
  mk('C1', 'Bitte füllen Sie das Formular aus. ___ benötigen Sie einen Stift. (formal)', 'Hierzu', 'Hierzu|Hiermit|Hierbei|Hierfür', 'لطفاً فرم را پر کنید. برای این کار قلم لازم دارید.', 'hierzu = dazu.', 'Dazu'),
  mk('C1', 'Wir bestätigen ___ den Erhalt Ihres Schreibens. (formal)', 'hiermit', 'hiermit|hierfür|hierbei|hierzu', 'بدین‌وسیله دریافت نامه را تأیید می‌کنیم.', 'hiermit = بدین‌وسیله.'),
  mk('C1', 'Dadurch, ___ er viel geübt hat, hat er bestanden.', 'dass', 'dass|um|ob|damit', 'از این‌رو که زیاد تمرین کرد قبول شد.', 'dadurch, dass …'),
];

/* ───────────── ۷) اسم + حرف اضافه ───────────── */
const NOMEN: AdjQ[] = [
  mk('A2', 'Ich habe Interesse ___ Sprachen.', 'an', 'an|auf|für|über', 'به زبان‌ها علاقه دارم.', 'Interesse an + Dat.'),
  mk('A2', 'Er hat Angst ___ Hunden.', 'vor', 'vor|an|auf|für', 'او از سگ‌ها می‌ترسد.', 'Angst vor + Dat.'),
  mk('A2', 'Hast du Lust ___ einen Kaffee?', 'auf', 'auf|an|für|nach', 'حوصلهٔ یک قهوه داری؟', 'Lust auf + Akk.'),
  mk('A2', 'Meine Hoffnung ___ Frieden ist groß.', 'auf', 'auf|an|für|nach', 'امیدم به صلح زیاد است.', 'Hoffnung auf + Akk.'),
  mk('A2', 'Die Frage ___ dem Weg war leicht.', 'nach', 'nach|auf|an|für', 'پرسش دربارهٔ راه آسان بود.', 'Frage nach + Dat.'),
  mk('A2', 'Danke für die Einladung ___ deinem Fest.', 'zu', 'zu|auf|an|für', 'ممنون از دعوتت به جشنت.', 'Einladung zu + Dat.'),
  mk('A2', 'Das ist ein guter Grund ___ ein Fest.', 'für', 'für|auf|an|zu', 'این دلیل خوبی برای جشن است.', 'Grund für + Akk.'),
  mk('A2', 'Ich habe Probleme ___ meinem Computer.', 'mit', 'mit|an|auf|bei', 'با کامپیوترم مشکل دارم.', 'Probleme mit + Dat.'),
  mk('B1', 'Sie hat Verständnis ___ seine Lage.', 'für', 'für|an|auf|zu', 'او نسبت به وضعیتش درک دارد.', 'Verständnis für + Akk.'),
  mk('B1', 'Ich habe großen Respekt ___ ihm.', 'vor', 'vor|für|an|auf', 'من احترام زیادی برایش قائلم.', 'Respekt vor + Dat.'),
  mk('B1', 'Mein Wunsch ___ Ruhe ist groß.', 'nach', 'nach|auf|für|an', 'آرزوی آرامش بسیار است.', 'Wunsch nach + Dat.'),
  mk('B1', 'Die Verantwortung ___ die Kinder liegt bei den Eltern.', 'für', 'für|an|auf|um', 'مسئولیت بچه‌ها با والدین است.', 'Verantwortung für + Akk.'),
  mk('B1', 'Die Sorge ___ die Gesundheit ist normal.', 'um', 'um|für|über|an', 'نگرانی دربارهٔ سلامت طبیعی است.', 'Sorge um + Akk.'),
  mk('B1', 'Die Kritik ___ dem Plan war berechtigt.', 'an', 'an|auf|für|gegen', 'انتقاد از نقشه به‌جا بود.', 'Kritik an + Dat.'),
  mk('B1', 'Der Unterschied ___ den beiden Autos ist klein.', 'zwischen', 'zwischen|von|an|bei', 'تفاوت این دو ماشین کم است.', 'Unterschied zwischen + Dat.'),
  mk('B1', 'Die Vorbereitung ___ die Prüfung dauert lange.', 'auf', 'auf|für|an|zu', 'آمادگی برای امتحان طول می‌کشد.', 'Vorbereitung auf + Akk.'),
  mk('B1', 'Er hat Mitleid ___ den Kindern.', 'mit', 'mit|für|an|um', 'او برای بچه‌ها دلسوزی می‌کند.', 'Mitleid mit + Dat.'),
  mk('B2', 'Er hat Anspruch ___ Urlaub.', 'auf', 'auf|an|für|zu', 'او حق مرخصی دارد.', 'Anspruch auf + Akk.'),
  mk('B2', 'Es gibt einen großen Mangel ___ Fachkräften.', 'an', 'an|auf|für|von', 'کمبود بزرگی از نیروی متخصص هست.', 'Mangel an + Dat.'),
  mk('B2', 'Die Nachfrage ___ Elektroautos steigt.', 'nach', 'nach|auf|für|an', 'تقاضا برای ماشین برقی بالا می‌رود.', 'Nachfrage nach + Dat.'),
  mk('B2', 'Alle haben Zugang ___ dem Netzwerk.', 'zu', 'zu|an|auf|in', 'همه به شبکه دسترسی دارند.', 'Zugang zu + Dat.'),
  mk('B2', 'Die Auswirkung ___ die Umwelt ist groß.', 'auf', 'auf|an|für|zu', 'تأثیر بر محیط‌زیست زیاد است.', 'Auswirkung auf + Akk.'),
  mk('B2', 'Ihr Verhältnis ___ den Eltern ist gut.', 'zu', 'zu|an|mit|bei', 'رابطه‌اش با والدین خوب است.', 'Verhältnis zu + Dat.'),
  mk('B2', 'Der Zusammenhang ___ Rauchen und Krebs ist bekannt.', 'zwischen', 'zwischen|von|an|bei', 'رابطهٔ بین سیگار و سرطان شناخته‌شده است.', 'Zusammenhang zwischen + Dat.'),
  mk('B2', 'Seine Abneigung ___ Spinnen ist groß.', 'gegen', 'gegen|vor|auf|an', 'نفرتش از عنکبوت‌ها زیاد است.', 'Abneigung gegen + Akk.'),
  mk('B2', 'Der Hinweis ___ die Gefahr war wichtig.', 'auf', 'auf|an|für|zu', 'تذکر دربارهٔ خطر مهم بود.', 'Hinweis auf + Akk.'),
  mk('C1', 'Der Verstoß ___ die Regeln wurde bestraft.', 'gegen', 'gegen|an|auf|von', 'تخطی از قوانین مجازات شد.', 'Verstoß gegen + Akk.'),
  mk('C1', 'Die Einmischung ___ innere Angelegenheiten ist verboten.', 'in', 'in|an|auf|bei', 'دخالت در امور داخلی ممنوع است.', 'Einmischung in + Akk.'),
  mk('C1', 'Seine Neigung ___ Übertreibung ist bekannt.', 'zu', 'zu|an|auf|für', 'گرایشش به اغراق شناخته‌شده است.', 'Neigung zu + Dat.'),
  mk('C1', 'Die Abhängigkeit ___ dem Ausland ist groß.', 'von', 'von|an|auf|zu', 'وابستگی به خارج زیاد است.', 'Abhängigkeit von + Dat.'),
  mk('C1', 'Ihre Anfälligkeit ___ Erkältungen ist hoch.', 'für', 'für|gegen|an|auf', 'استعداد ابتلایش به سرماخوردگی زیاد است.', 'Anfälligkeit für + Akk.'),
  mk('C1', 'Er zeigte Skepsis ___ dem Vorschlag.', 'gegenüber', 'gegenüber|an|für|gegen', 'او نسبت به پیشنهاد بدبین بود.', 'Skepsis gegenüber + Dat.'),
  mk('C1', 'Das ist eine Voraussetzung ___ den Erfolg.', 'für', 'für|an|auf|zu', 'این پیش‌شرط موفقیت است.', 'Voraussetzung für + Akk.'),
  mk('C1', 'Der Eingriff ___ die Rechte ist umstritten.', 'in', 'in|an|auf|gegen', 'دخالت در حقوق بحث‌برانگیز است.', 'Eingriff in + Akk.'),
  mk('C2', 'Er hat ein feines Gespür ___ Sprache.', 'für', 'für|an|auf|zu', 'او حس ظریفی نسبت به زبان دارد.', 'Gespür für + Akk.'),
  mk('C2', 'Das Plädoyer ___ mehr Toleranz fand Beifall.', 'für', 'für|an|auf|zu', 'دفاعیه برای تساهل بیشتر تحسین شد.', 'Plädoyer für + Akk.'),
  mk('C2', 'Die Abkehr ___ der alten Politik war überfällig.', 'von', 'von|an|auf|zu', 'دست‌کشیدن از سیاست قدیمی دیر شده بود.', 'Abkehr von + Dat.'),
  mk('C2', 'Die Absage ___ Gewalt war eindeutig.', 'an', 'an|auf|gegen|von', 'نفی خشونت روشن بود.', 'Absage an + Akk.'),
  mk('C2', 'Die Resonanz ___ den Aufruf war enorm.', 'auf', 'auf|an|für|zu', 'بازتاب فراخوان عظیم بود.', 'Resonanz auf + Akk.'),
  mk('C2', 'Die Distanzierung ___ den Aussagen kam spät.', 'von', 'von|an|auf|zu', 'فاصله‌گرفتن از اظهارات دیر آمد.', 'Distanzierung von + Dat.'),
  mk('C2', 'Die Hinwendung ___ erneuerbaren Energien ist unumkehrbar.', 'zu', 'zu|an|auf|für', 'روی‌آوردن به انرژی‌های تجدیدپذیر بازگشت‌ناپذیر است.', 'Hinwendung zu + Dat.'),
  mk('C2', 'Es gab Vorbehalte ___ dem Vorhaben.', 'gegen', 'gegen|an|auf|zu', 'نسبت به طرح تردیدهایی بود.', 'Vorbehalte gegen / gegenüber.', 'gegenüber'),
];

export const PRAEP_BANK: Record<PraepTopicId, AdjQ[]> = {
  verb: [], kase: KASE, lokal: LOKAL, wechsel: WECHSEL, zeit: ZEIT, grund: GRUND, verschm: VERSCHM, nomen: NOMEN,
};

/* ═════════════ تولیدکنندهٔ «حالت حروف اضافه» (A1–A2): آرتیکل درست بعد از حرف اضافه، با قاعدهٔ تضمین‌شده ═════════════ */
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const shuf = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

type G = 'm' | 'f' | 'n' | 'pl';
interface N { sg: string; g: G; plDat?: string; fa: string }
const ART_DEF: Record<G, string> = { m: 'der', f: 'die', n: 'das', pl: 'die' };
const ART_A: Record<G, string> = { m: 'den', f: 'die', n: 'das', pl: 'die' };
const ART_D: Record<G, string> = { m: 'dem', f: 'der', n: 'dem', pl: 'den' };

const PLACE: N[] = [
  { sg: 'Park', g: 'm', fa: 'پارک' }, { sg: 'Wald', g: 'm', fa: 'جنگل' }, { sg: 'Garten', g: 'm', fa: 'باغ' }, { sg: 'Stadt', g: 'f', fa: 'شهر' },
  { sg: 'Straße', g: 'f', fa: 'خیابان' }, { sg: 'Schule', g: 'f', fa: 'مدرسه' }, { sg: 'Haus', g: 'n', fa: 'خانه' }, { sg: 'Zimmer', g: 'n', fa: 'اتاق' },
];
const PERSON: N[] = [
  { sg: 'Lehrer', g: 'm', fa: 'معلم' }, { sg: 'Freund', g: 'm', fa: 'دوست' }, { sg: 'Arzt', g: 'm', fa: 'پزشک' },
  { sg: 'Lehrerin', g: 'f', fa: 'معلم (زن)' }, { sg: 'Freundin', g: 'f', fa: 'دوست (زن)' }, { sg: 'Nachbarin', g: 'f', fa: 'همسایه (زن)' },
  { sg: 'Kind', g: 'n', fa: 'کودک' }, { sg: 'Kinder', g: 'pl', plDat: 'Kindern', fa: 'بچه‌ها' }, { sg: 'Eltern', g: 'pl', plDat: 'Eltern', fa: 'والدین' },
  { sg: 'Freunde', g: 'pl', plDat: 'Freunden', fa: 'دوستان' },
];
const VEHICLE: N[] = [
  { sg: 'Bus', g: 'm', fa: 'اتوبوس' }, { sg: 'Zug', g: 'm', fa: 'قطار' }, { sg: 'Auto', g: 'n', fa: 'ماشین' },
  { sg: 'Fahrrad', g: 'n', fa: 'دوچرخه' }, { sg: 'U-Bahn', g: 'f', fa: 'مترو' },
];
const EVENT: N[] = [
  { sg: 'Unterricht', g: 'm', fa: 'کلاس' }, { sg: 'Film', g: 'm', fa: 'فیلم' }, { sg: 'Essen', g: 'n', fa: 'غذا' },
  { sg: 'Arbeit', g: 'f', fa: 'کار' }, { sg: 'Party', g: 'f', fa: 'مهمانی' }, { sg: 'Frühstück', g: 'n', fa: 'صبحانه' },
];
const PAST: N[] = [
  { sg: 'Umzug', g: 'm', fa: 'اسباب‌کشی' }, { sg: 'Unfall', g: 'm', fa: 'تصادف' }, { sg: 'Sommer', g: 'm', fa: 'تابستان' },
  { sg: 'Hochzeit', g: 'f', fa: 'عروسی' }, { sg: 'Studium', g: 'n', fa: 'تحصیل' },
];
const THING: N[] = [
  { sg: 'Baum', g: 'm', fa: 'درخت' }, { sg: 'Tisch', g: 'm', fa: 'میز' }, { sg: 'Wand', g: 'f', fa: 'دیوار' }, { sg: 'Mauer', g: 'f', fa: 'حصار' }, { sg: 'Tor', g: 'n', fa: 'دروازه' },
];

interface Fr { k: 'A' | 'D'; f: (x: string) => string; pool: N[]; lv: 'A1' | 'A2' }
const FR: Record<string, Fr> = {
  durch: { k: 'A', f: x => `Wir gehen durch ${x}.`, pool: PLACE, lv: 'A1' },
  für: { k: 'A', f: x => `Das ist für ${x}.`, pool: PERSON, lv: 'A1' },
  gegen: { k: 'A', f: x => `Das Auto fährt gegen ${x}.`, pool: THING, lv: 'A1' },
  ohne: { k: 'A', f: x => `Sie kommt ohne ${x}.`, pool: [...PERSON, ...VEHICLE], lv: 'A1' },
  um: { k: 'A', f: x => `Er läuft um ${x}.`, pool: PLACE, lv: 'A1' },
  aus: { k: 'D', f: x => `Er kommt aus ${x}.`, pool: PLACE, lv: 'A1' },
  bei: { k: 'D', f: x => `Sie wohnt bei ${x}.`, pool: PERSON, lv: 'A1' },
  mit: { k: 'D', f: x => `Ich fahre mit ${x}.`, pool: VEHICLE, lv: 'A1' },
  nach: { k: 'D', f: x => `Nach ${x} gehen wir nach Hause.`, pool: EVENT, lv: 'A1' },
  von: { k: 'D', f: x => `Das Geschenk ist von ${x}.`, pool: PERSON, lv: 'A1' },
  zu: { k: 'D', f: x => `Ich gehe zu ${x}.`, pool: [...PERSON, ...PLACE], lv: 'A1' },
  seit: { k: 'D', f: x => `Seit ${x} wohne ich hier.`, pool: PAST, lv: 'A2' },
  außer: { k: 'D', f: x => `Außer ${x} waren alle da.`, pool: PERSON, lv: 'A2' },
  gegenüber: { k: 'D', f: x => `Das Café ist gegenüber ${x}.`, pool: PLACE, lv: 'A2' },
};
const PREPS_A1 = Object.keys(FR).filter(p => FR[p].lv === 'A1');
const KFA: Record<string, string> = { A: 'Akkusativ', D: 'Dativ' };
const GFA: Record<G, string> = { m: 'مذکر', f: 'مؤنث', n: 'خنثی', pl: 'جمع' };

export function genKaseQ(level: Lvl): AdjQ {
  const prep = pick(level === 'A1' ? PREPS_A1 : Object.keys(FR));
  const fr = FR[prep];
  const noun = pick(fr.pool);
  const art = (fr.k === 'A' ? ART_A : ART_D)[noun.g];
  const shown = noun.g === 'pl' && fr.k === 'D' ? (noun.plDat || noun.sg) : noun.sg;
  const pool = ['den', 'dem', 'der', 'die', 'das', 'des'];
  const opts = shuf([art, ...shuf(pool.filter(a => a !== art)).slice(0, 3)]);
  return {
    id: `gk${++_n}_${Math.random().toString(36).slice(2, 6)}`, level,
    prompt: `${fr.f(`___ ${shown}`)} (${ART_DEF[noun.g]} ${noun.sg})`,
    answer: art, opts,
    fa: `${noun.sg} = ${noun.fa}`,
    rule: `${prep} + ${KFA[fr.k]}؛ ${GFA[noun.g]} ← ${art}`,
  };
}

/** ترکیب بانک + تولیدکننده برای یک مبحث */
export function buildPraepSet(topic: PraepTopicId, levels: Lvl[], count: number): AdjQ[] {
  const bank = PRAEP_BANK[topic].filter(q => levels.includes(q.level));
  const picked = shuf(bank);
  const gl = levels.filter(l => l === 'A1' || l === 'A2');
  const genAble = topic === 'kase' && gl.length > 0;
  const out: AdjQ[] = [];
  const bankPart = genAble ? Math.ceil(count / 2) : count;
  for (let i = 0; i < bankPart && i < picked.length; i++) out.push(picked[i]);
  let guard = 0;
  while (genAble && out.length < count && guard++ < count * 10) {
    const q = genKaseQ(pick(gl));
    if (!out.some(o => o.prompt === q.prompt)) out.push(q);
  }
  let k = bankPart;
  while (out.length < count && k < picked.length) out.push(picked[k++]);
  return shuf(out).slice(0, count);
}
