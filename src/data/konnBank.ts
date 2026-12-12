/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * konnBank.ts — بانک سؤال‌های آمادهٔ تمرین حروف ربط (آفلاین) + تولیدکنندهٔ بی‌پایان برای «weil/dass/ob/wenn» و «als/wenn»
 * هر سؤال: جملهٔ آلمانی با ___ ، پاسخ، گزینه‌ها، ترجمه و قاعده. (alts = پاسخ‌های درست دیگر)
 */

import type { Lvl } from './konnektorenData';
import type { AdjQ } from './adjektivData';
import type { KonnTopicId } from './konnData';

let _n = 0;
const mk = (level: Lvl, prompt: string, answer: string, opts: string, fa: string, rule: string, alts?: string): AdjQ => ({
  id: `kn${++_n}`, level, prompt, answer, opts: opts ? opts.split('|') : undefined, fa, rule,
  alts: alts ? alts.split('|') : undefined,
});

/* ───────────── ۱) جایگاه صفر: und، oder، aber، denn، sondern ───────────── */
const KOORD: AdjQ[] = [
  mk('A1', 'Ich trinke Wasser, ___ mein Freund trinkt Saft.', 'und', 'und|aber|denn|sondern', 'من آب می‌نوشم و دوستم آبمیوه می‌نوشد.', 'und دو جمله را وصل می‌کند (جایگاه صفر).'),
  mk('A1', 'Möchtest du Tee ___ Kaffee?', 'oder', 'und|oder|aber|denn', 'چای می‌خواهی یا قهوه؟', 'oder = یا (انتخاب).'),
  mk('A1', 'Die Wohnung ist schön, ___ sie ist sehr teuer.', 'aber', 'und|aber|denn|oder', 'آپارتمان زیباست اما خیلی گران است.', 'aber = اما (تقابل).'),
  mk('A1', 'Ich habe Hunger, ___ ich habe kein Geld.', 'aber', 'und|aber|oder|denn', 'گرسنه‌ام اما پول ندارم.', 'aber تقابل می‌سازد.'),
  mk('A1', 'Fährst du mit dem Bus ___ mit dem Zug?', 'oder', 'oder|und|aber|denn', 'با اتوبوس می‌روی یا با قطار؟', 'oder = یا.'),
  mk('A1', 'Ich lerne Deutsch, und ___.', 'er lernt Englisch', 'er lernt Englisch|lernt er Englisch|er Englisch lernt|Englisch er lernt', 'من آلمانی یاد می‌گیرم و او انگلیسی.', 'بعد از und: فاعل + فعل (فعل دوم).'),
  mk('A1', 'Das Wetter ist schlecht, aber ___.', 'wir gehen spazieren', 'wir gehen spazieren|gehen wir spazieren|wir spazieren gehen|spazieren wir gehen', 'هوا بد است اما قدم می‌زنیم.', 'aber جایگاه صفر دارد؛ ترتیب عادی: فاعل + فعل.'),
  mk('A2', 'Ich bleibe zu Hause, ___ ich bin krank.', 'denn', 'denn|aber|oder|sondern', 'در خانه می‌مانم، چون بیمارم.', 'denn = چون؛ جایگاه صفر، فعل دوم.'),
  mk('A2', 'Ich kann nicht kommen, ___ ich muss arbeiten.', 'denn', 'denn|sondern|oder|aber', 'نمی‌توانم بیایم چون باید کار کنم.', 'denn علت می‌گوید.'),
  mk('A2', 'Ich bleibe zu Hause, denn ___.', 'ich bin müde', 'ich bin müde|bin ich müde|ich müde bin|müde ich bin', 'در خانه می‌مانم چون خسته‌ام.', 'بعد از denn فعل دوم می‌آید (برخلاف weil).'),
  mk('A2', 'Das ist kein Tee, ___ Kaffee.', 'sondern', 'aber|sondern|denn|und', 'این چای نیست، بلکه قهوه است.', 'بعد از جملهٔ منفی و برای اصلاح: sondern.'),
  mk('A2', 'Sie kommt nicht heute, ___ morgen.', 'sondern', 'sondern|und|denn|weil', 'او امروز نمی‌آید، بلکه فردا.', 'نفی + اصلاح ← sondern.'),
  mk('A2', 'Er arbeitet nicht in Köln, ___ in Bonn.', 'sondern', 'sondern|aber|denn|und', 'او در کلن کار نمی‌کند، بلکه در بن.', 'sondern جایگزین چیزِ نفی‌شده می‌شود.'),
  mk('A2', 'Ich möchte kommen, ___ ich habe keine Zeit.', 'aber', 'aber|sondern|denn|oder', 'می‌خواهم بیایم اما وقت ندارم.', 'جملهٔ مثبت + تقابل ← aber.'),
  mk('B1', 'Ich habe Hunger, ___ keine Zeit zum Essen.', 'aber', 'aber|sondern|denn|oder', 'گرسنه‌ام اما وقت غذا خوردن ندارم.', 'aber با حذف فاعل و فعل مشترک.'),
  mk('B1', 'Wir gehen nicht ins Kino, ___ bleiben zu Hause.', 'sondern', 'sondern|aber|denn|und', 'به سینما نمی‌رویم، بلکه در خانه می‌مانیم.', 'بعد از نفی ← sondern.'),
  mk('B1', 'Das Essen war lecker, ___ zu teuer.', 'jedoch', 'jedoch|sondern|denn|weil', 'غذا خوشمزه بود، اما گران.', 'jedoch / doch / aber = اما؛ رسمی‌تر.', 'aber|doch'),
  mk('B1', 'Er hat nicht gearbeitet, ___ den ganzen Tag geschlafen.', 'sondern', 'sondern|aber|denn|oder', 'او کار نکرد، بلکه تمام روز خوابید.', 'نفی + جایگزین ← sondern.'),
  mk('B1', 'Vor aber, denn und sondern steht immer ein ___.', 'Komma', 'Komma|Punkt|Doppelpunkt|Fragezeichen', 'قبل از aber، denn و sondern همیشه ویرگول می‌آید.', 'ویرگول قبل از aber / denn / sondern اجباری است.'),
  mk('B2', 'Er ist krank, ___ er hat Fieber.', 'denn', 'denn|deshalb|weil|sodass', 'او بیمار است، چون تب دارد.', 'denn + فاعل + فعل؛ weil فعل آخر می‌خواهد.'),
  mk('B2', 'Er ist krank, ___ er Fieber hat.', 'weil', 'weil|denn|deshalb|aber', 'او بیمار است، چون تب دارد.', 'فعل آخر (hat) ← weil.'),
  mk('B2', 'Er hat Fieber, ___ ist er krank.', 'deshalb', 'deshalb|denn|weil|aber', 'او تب دارد، برای همین بیمار است.', 'deshalb + فعل + فاعل (Inversion).', 'deswegen|darum'),
  mk('B2', 'Die Idee ist gut, ___ lässt sie sich schwer umsetzen.', 'allerdings', 'allerdings|aber|denn|sondern', 'ایده خوب است، اما اجرایش سخت است.', 'allerdings جایگاه اول؛ aber جایگاه صفر است و Inversion نمی‌سازد.', 'jedoch|dennoch|trotzdem'),
  mk('B2', 'Ich komme nicht, ___ ich zu müde bin.', 'weil', 'weil|denn|deshalb|sondern', 'نمی‌آیم، چون خیلی خسته‌ام.', 'فعل آخر (bin) ← weil.'),
];

/* ───────────── ۲) حروف ربط وابسته ───────────── */
const SUBORD: AdjQ[] = [
  mk('A2', 'Ich bleibe zu Hause, weil ich ___.', 'krank bin', 'krank bin|bin krank|krank sein|krank ist', 'در خانه می‌مانم چون بیمارم.', 'weil + فعل صرف‌شده آخر جمله.'),
  mk('A2', 'Es ist schade, ___ du nicht kommen kannst.', 'dass', 'dass|ob|weil|wenn', 'حیف است که نمی‌توانی بیایی.', 'dass = که (بعد از احساس و خبر).'),
  mk('A2', 'Ich frage mich, ___ er heute kommt.', 'ob', 'ob|dass|weil|obwohl', 'از خودم می‌پرسم آیا امروز می‌آید.', 'ob = آیا (پرسش غیرمستقیم).'),
  mk('A2', '___ du Fieber hast, solltest du zum Arzt gehen.', 'Wenn', 'Wenn|Dass|Ob|Obwohl', 'اگر تب داری، باید پیش دکتر بروی.', 'wenn = اگر (شرط).'),
  mk('A2', 'Weil ich krank bin, ___ ich zu Hause.', 'bleibe', 'bleibe|ich bleibe|bleiben|bleibt', 'چون بیمارم، در خانه می‌مانم.', 'جملهٔ وابسته اول ← فعل جملهٔ اصلی بلافاصله بعد از ویرگول.'),
  mk('A2', 'Ich lerne Deutsch, weil ich in Deutschland ___.', 'arbeiten möchte', 'arbeiten möchte|möchte arbeiten|arbeiten möchten|arbeiten möchtest', 'آلمانی یاد می‌گیرم چون می‌خواهم در آلمان کار کنم.', 'فعل وجهی صرف‌شده آخر؛ قبلش مصدر.'),
  mk('A2', 'Er sagt, dass er morgen früh ___.', 'aufsteht', 'aufsteht|steht auf|auf steht|aufstehen', 'او می‌گوید که فردا زود بلند می‌شود.', 'فعل جدایی‌پذیر در Nebensatz جدا نمی‌شود.'),
  mk('A2', 'Ich möchte wissen, ___ du Zeit hast.', 'ob', 'ob|dass|weil|damit', 'می‌خواهم بدانم وقت داری یا نه.', 'پرسش آری/نه ← ob.'),
  mk('B1', '___ ich müde bin, gehe ich zur Arbeit.', 'Obwohl', 'Obwohl|Weil|Damit|Ob', 'با اینکه خسته‌ام، سر کار می‌روم.', 'obwohl = با اینکه (تقابل).'),
  mk('B1', 'Ich weiß, dass er das Buch gelesen ___.', 'hat', 'hat|haben|ist|wird', 'می‌دانم که او کتاب را خوانده است.', 'Perfekt در Nebensatz: فعل کمکی آخر.'),
  mk('B1', 'Gestern fehlte er, weil er nicht kommen ___.', 'konnte', 'konnte|kann|können|konnten', 'دیروز غایب بود چون نتوانست بیاید.', 'فعل وجهی صرف‌شده (Präteritum) آخر.'),
  mk('B1', '___ du schon hier bist, können wir anfangen.', 'Da', 'Da|Ob|Dass|Obwohl', 'از آنجا که تو اینجایی، می‌توانیم شروع کنیم.', 'da = از آنجا که؛ معمولاً اول جمله.', 'Weil'),
  mk('B1', 'Ich komme, falls ich Zeit ___.', 'habe', 'habe|hast|hat|haben', 'اگر وقت داشته باشم می‌آیم.', 'falls = در صورتی که؛ فعل آخر.'),
  mk('B1', 'Obwohl es regnet, ___ spazieren.', 'gehen wir', 'gehen wir|wir gehen|wir gegangen|gehen sie', 'با اینکه باران می‌بارد، قدم می‌زنیم.', 'Nebensatz اول ← فعل + فاعل.'),
  mk('B1', 'Ich glaube, ___ er recht hat.', 'dass', 'dass|ob|weil|wenn', 'فکر می‌کنم که حق با اوست.', 'dass بعد از فعل‌های باور و گفتن.'),
  mk('B2', 'Er ist müde, weil er gestern ___.', 'hat arbeiten müssen', 'hat arbeiten müssen|arbeiten gemusst hat|arbeiten müssen hat|hat gearbeitet müssen', 'او خسته است چون دیروز مجبور بود کار کند.', 'Doppelinfinitiv: فعل کمکی صرف‌شده قبل از دو مصدر می‌آید.'),
  mk('B2', 'Ich glaube, dass das Haus 1990 gebaut ___.', 'worden ist', 'worden ist|ist worden|geworden ist|wurde worden', 'فکر می‌کنم خانه در ۱۹۹۰ ساخته شده است.', 'Passiv Perfekt در Nebensatz: worden + ist آخر.'),
  mk('B2', 'Ich weiß nicht, ob er ___.', 'kommen wird', 'kommen wird|wird kommen|kommt wird|wird kommt', 'نمی‌دانم می‌آید یا نه.', 'Futur در Nebensatz: werden آخر جمله.'),
  mk('B2', 'Sie ist traurig, dass ihr Freund abgereist ___.', 'ist', 'ist|hat|wird|wurde', 'او ناراحت است که دوستش رفته است.', 'abreisen ← sein در Perfekt؛ آخر جمله.'),
  mk('B2', 'Weil er keine Zeit ___, sagte er ab.', 'hatte', 'hatte|hat|hatten|haben', 'چون وقت نداشت، منصرف شد.', 'Nebensatz اول؛ فعل صرف‌شده آخر.'),
  mk('C1', 'Er tut so, als ob er alles ___.', 'wüsste', 'wüsste|weiß|wissen|gewusst', 'او طوری وانمود می‌کند که انگار همه‌چیز را می‌داند.', 'als ob + Konjunktiv II.'),
  mk('C1', 'Sie benimmt sich, als ___ sie die Chefin.', 'wäre', 'wäre|ist|war|sein', 'او طوری رفتار می‌کند که انگار رئیس است.', 'als + فعل Konjunktiv II بلافاصله بعدش.'),
  mk('C1', 'Ich glaube, ___ morgen.', 'er kommt', 'er kommt|kommt er|er kommen|dass er kommt', 'فکر می‌کنم فردا می‌آید.', 'dass حذف شود ← ترتیب جملهٔ اصلی (فعل دوم).'),
];

/* ───────────── ۳) قیدهای ربطی ───────────── */
const ADV: AdjQ[] = [
  mk('A2', 'Es regnet, ___ bleibe ich zu Hause.', 'deshalb', 'deshalb|weil|obwohl|denn', 'باران می‌بارد، برای همین در خانه می‌مانم.', 'deshalb + فعل + فاعل.', 'deswegen|darum'),
  mk('A2', 'Es regnet, ___ gehe ich spazieren.', 'trotzdem', 'trotzdem|deshalb|weil|denn', 'باران می‌بارد، با این‌حال قدم می‌زنم.', 'trotzdem = با این‌حال.'),
  mk('A2', 'Ich dusche, ___ frühstücke ich.', 'dann', 'dann|denn|weil|dass', 'دوش می‌گیرم، بعد صبحانه می‌خورم.', 'dann + فعل + فاعل.'),
  mk('A2', 'Er ist nett, ___ ist er sehr klug.', 'außerdem', 'außerdem|weil|dass|denn', 'او مهربان است و علاوه بر این بسیار باهوش.', 'außerdem = علاوه بر این.'),
  mk('A2', 'Er hat Hunger, deshalb ___ er etwas.', 'isst', 'isst|er isst|ist|essen', 'گرسنه است، برای همین چیزی می‌خورد.', 'بعد از قید ربطی فعل می‌آید، بعد فاعل.'),
  mk('A2', 'Es ist kalt, deshalb ___ ich eine Jacke an.', 'ziehe', 'ziehe|ziehen|anziehe|zieht', 'سرد است، برای همین ژاکت می‌پوشم.', 'فعل جدایی‌پذیر در جملهٔ اصلی جدا می‌شود: ziehe … an.'),
  mk('A2', 'Du musst lernen, ___ fällst du durch.', 'sonst', 'sonst|weil|dass|obwohl', 'باید درس بخوانی، وگرنه رد می‌شوی.', 'sonst = وگرنه؛ جایگاه اول.'),
  mk('B1', '___ es schneit, fahren wir los.', 'Obwohl', 'Obwohl|Trotzdem|Deshalb|Außerdem', 'با اینکه برف می‌بارد، راه می‌افتیم.', 'فعل آخر در بخش اول ← حرف ربط وابسته.'),
  mk('B1', 'Es schneit, ___ fahren wir los.', 'trotzdem', 'trotzdem|obwohl|weil|dass', 'برف می‌بارد، با این‌حال راه می‌افتیم.', 'trotzdem قید است؛ فعل بلافاصله بعدش.'),
  mk('B1', 'Er bleibt zu Hause, ___ er krank ist.', 'weil', 'weil|deshalb|trotzdem|denn', 'او در خانه می‌ماند چون بیمار است.', 'فعل آخر ← weil.'),
  mk('B1', 'Ich habe viel gearbeitet. ___ bin ich müde.', 'Deshalb', 'Deshalb|Weil|Obwohl|Ob', 'خیلی کار کرده‌ام. برای همین خسته‌ام.', 'Deshalb در آغاز جملهٔ جدید + فعل.', 'Deswegen|Darum'),
  mk('B1', 'Er ist müde. ___ arbeitet er weiter.', 'Trotzdem', 'Trotzdem|Obwohl|Weil|Dass', 'او خسته است. با این‌حال کار می‌کند.', 'Trotzdem + فعل + فاعل.'),
  mk('B1', 'Erst lernst du, ___ spielst du.', 'dann', 'dann|denn|weil|dass', 'اول درس می‌خوانی، بعد بازی می‌کنی.', 'dann + فعل + فاعل.'),
  mk('B2', 'Die Preise steigen, ___ sinkt die Nachfrage.', 'folglich', 'folglich|weil|denn|obwohl', 'قیمت‌ها بالا می‌روند، در نتیجه تقاضا کم می‌شود.', 'folglich = در نتیجه؛ جایگاه اول.', 'somit|deshalb|demnach'),
  mk('B2', 'Das Angebot ist gut, ___ ist es zeitlich begrenzt.', 'allerdings', 'allerdings|aber|denn|sondern', 'پیشنهاد خوب است، اما زمانش محدود است.', 'allerdings + فعل؛ aber جایگاه صفر است.', 'jedoch'),
  mk('B2', 'Er arbeitet viel, ___ engagiert er sich ehrenamtlich.', 'zudem', 'zudem|obwohl|weil|dass', 'او زیاد کار می‌کند و به‌علاوه داوطلبانه فعالیت می‌کند.', 'zudem / außerdem / überdies = به‌علاوه.', 'außerdem|überdies'),
  mk('B2', 'Wir müssen sparen, ___ geraten wir in Schwierigkeiten.', 'ansonsten', 'ansonsten|obwohl|weil|dass', 'باید پس‌انداز کنیم، وگرنه به مشکل می‌خوریم.', 'ansonsten / sonst = وگرنه.', 'sonst'),
  mk('B2', 'Er ist schwer krank, ___ arbeitet er weiter.', 'dennoch', 'dennoch|obwohl|weil|denn', 'او سخت بیمار است، با این‌حال کار می‌کند.', 'dennoch = با این‌حال؛ جایگاه اول.', 'trotzdem'),
  mk('C1', '___ spart man Zeit, andererseits fehlt der persönliche Kontakt.', 'Einerseits', 'Einerseits|Zunächst|Schließlich|Nämlich', 'از یک طرف وقت صرفه‌جویی می‌شود و از طرف دیگر تماس شخصی کم می‌شود.', 'einerseits … andererseits.'),
  mk('C1', '___ wurde der Plan vorgestellt, anschließend wurde diskutiert.', 'Zunächst', 'Zunächst|Schließlich|Einerseits|Insgesamt', 'ابتدا طرح معرفی شد و سپس بحث شد.', 'zunächst … anschließend = ترتیب زمانی در متن.'),
  mk('C1', 'Zusammenfassend lässt sich sagen, ___ das Projekt erfolgreich war.', 'dass', 'dass|ob|weil|dann', 'در جمع‌بندی می‌توان گفت که پروژه موفق بود.', 'بعد از lässt sich sagen ← dass + فعل آخر.'),
  mk('C1', 'Wir haben viel investiert; ___ ist der Erfolg ausgeblieben.', 'gleichwohl', 'gleichwohl|weil|damit|sodass', 'سرمایه‌گذاری زیادی کردیم؛ با این‌حال موفقیت نیامد.', 'gleichwohl = با این‌حال (رسمی).', 'dennoch|trotzdem|indessen'),
];

/* ───────────── ۴) زمانی ───────────── */
const ZEIT: AdjQ[] = [
  mk('A2', '___ ich ein Kind war, wohnte ich in Teheran.', 'Als', 'Als|Wenn|Ob|Dass', 'وقتی بچه بودم در تهران زندگی می‌کردم.', 'als = وقتی (گذشتهٔ یک‌بار).'),
  mk('A2', '___ ich müde bin, trinke ich Kaffee.', 'Wenn', 'Als|Wenn|Ob|Seit', 'هر وقت خسته‌ام قهوه می‌نوشم.', 'حال و تکرار ← wenn.'),
  mk('A2', 'Immer ___ er kam, brachte er Blumen mit.', 'wenn', 'wenn|als|ob|bis', 'هر وقت می‌آمد گل می‌آورد.', 'گذشتهٔ تکرارشونده ← wenn.'),
  mk('A2', '___ ich 18 wurde, zog ich nach Berlin.', 'Als', 'Als|Wenn|Ob|Dass', 'وقتی ۱۸ ساله شدم به برلین رفتم.', 'اتفاق یک‌باره در گذشته ← als.'),
  mk('A2', 'Morgen, ___ ich Zeit habe, rufe ich dich an.', 'wenn', 'wenn|als|ob|dass', 'فردا، وقتی وقت داشتم، زنگ می‌زنم.', 'آینده ← wenn.'),
  mk('A2', '___ wir in Italien waren, haben wir viel Pizza gegessen.', 'Als', 'Als|Wenn|Ob|Dass', 'وقتی در ایتالیا بودیم، پیتزای زیادی خوردیم.', 'یک سفر مشخص در گذشته ← als.'),
  mk('A2', 'Ich warte hier, ___ du kommst.', 'bis', 'bis|seit|als|nachdem', 'اینجا منتظر می‌مانم تا تو بیایی.', 'bis = تا اینکه.'),
  mk('B1', '___ ich gehe, putze ich die Zähne.', 'Bevor', 'Bevor|Nachdem|Seit|Als', 'قبل از رفتن مسواک می‌زنم.', 'bevor = قبل از اینکه.'),
  mk('B1', '___ wir gegessen hatten, gingen wir spazieren.', 'Nachdem', 'Nachdem|Bevor|Bis|Obwohl', 'بعد از اینکه غذا خوردیم، قدم زدیم.', 'nachdem + Plusquamperfekt.'),
  mk('B1', '___ ich koche, hört er Musik.', 'Während', 'Während|Nachdem|Bevor|Bis', 'در حینی که من آشپزی می‌کنم او موسیقی گوش می‌دهد.', 'während = در حینی که (هم‌زمان).'),
  mk('B1', '___ er hier wohnt, ist alles besser.', 'Seitdem', 'Seitdem|Bevor|Bis|Ob', 'از وقتی که او اینجا زندگی می‌کند همه‌چیز بهتر است.', 'seitdem / seit = از وقتی که.', 'Seit'),
  mk('B1', '___ ich Zeit habe, rufe ich an.', 'Sobald', 'Sobald|Bevor|Obwohl|Ob', 'به‌محض اینکه وقت داشتم زنگ می‌زنم.', 'sobald = به‌محض اینکه.'),
  mk('B1', 'Nachdem ich gegessen ___, ging ich spazieren.', 'hatte', 'hatte|hat|habe|hätte', 'بعد از اینکه غذا خوردم، قدم زدم.', 'nachdem + Plusquamperfekt وقتی جملهٔ اصلی Präteritum است.'),
  mk('B1', 'Ich warte, ___ du fertig bist.', 'bis', 'bis|seit|als|nachdem', 'صبر می‌کنم تا تو آماده شوی.', 'bis = تا اینکه.'),
  mk('B1', '___ ich in Deutschland lebe, spreche ich viel Deutsch.', 'Seit', 'Seit|Als|Bevor|Ob', 'از وقتی که در آلمان زندگی می‌کنم زیاد آلمانی حرف می‌زنم.', 'seit / seitdem = از وقتی که.', 'Seitdem'),
  mk('B2', '___ ich hier bin, kannst du auf mich zählen.', 'Solange', 'Solange|Sobald|Bevor|Nachdem', 'تا وقتی اینجا هستم می‌توانی روی من حساب کنی.', 'solange = تا وقتی که (در تمام مدت).'),
  mk('B2', '___ ich ihn sehe, grüßt er freundlich.', 'Sooft', 'Sooft|Solange|Bis|Bevor', 'هر بار که او را می‌بینم مؤدبانه سلام می‌کند.', 'sooft = هر بار که.', 'Wenn'),
  mk('B2', 'Kaum ___ er angekommen war, klingelte das Telefon.', 'dass', 'dass|ob|wenn|als', 'به‌محض اینکه رسید تلفن زنگ زد.', 'kaum dass = به‌محض اینکه.'),
  mk('B2', 'Ehe ich ihn ___, musste ich lange warten.', 'sah', 'sah|sehe|gesehen|sehen', 'قبل از اینکه او را ببینم باید مدت زیادی صبر می‌کردم.', 'ehe = bevor؛ فعل آخر.'),
  mk('B2', 'Die Pause begann, ___ der Vortrag zu Ende war.', 'sobald', 'sobald|solange|bevor|seit', 'استراحت شروع شد به‌محض اینکه سخنرانی تمام شد.', 'sobald = از همان لحظه.'),
  mk('C1', '___ dem Essen gingen wir spazieren. (= Nachdem wir gegessen hatten, …)', 'Nach', 'Nach|Bevor|Seit|Bis', 'بعد از غذا قدم زدیم.', 'nachdem ← nach + Dat.'),
  mk('C1', '___ des Studiums jobbte er. (= Während er studierte, …)', 'Während', 'Während|Nach|Seit|Bis', 'در طول تحصیل کار پاره‌وقت می‌کرد.', 'während ← während + Gen.'),
  mk('C1', '___ seiner Abreise packte er den Koffer. (= Bevor er abreiste, …)', 'Vor', 'Vor|Nach|Seit|Bis', 'قبل از سفر چمدانش را بست.', 'bevor ← vor + Dat.'),
];

/* ───────────── ۵) دوتایی ───────────── */
const DOPPEL: AdjQ[] = [
  mk('B1', 'Ich spreche sowohl Englisch ___ Persisch.', 'als auch', 'als auch|noch|oder|sondern', 'هم انگلیسی صحبت می‌کنم هم فارسی.', 'sowohl … als auch = هم … هم.'),
  mk('B1', 'Er mag weder Fisch ___ Fleisch.', 'noch', 'noch|oder|und|als auch', 'او نه ماهی دوست دارد نه گوشت.', 'weder … noch.'),
  mk('B1', 'Wir fahren entweder nach Berlin ___ nach Wien.', 'oder', 'oder|noch|sondern|als auch', 'یا به برلین می‌رویم یا به وین.', 'entweder … oder.'),
  mk('B1', 'Er ist nicht nur klug, ___ auch fleißig.', 'sondern', 'sondern|aber|und|oder', 'او نه‌فقط باهوش بلکه کوشا هم هست.', 'nicht nur … sondern auch.'),
  mk('B1', '___ mehr ich lerne, desto besser werde ich.', 'Je', 'Je|Desto|Wie|Als', 'هرچه بیشتر یاد بگیرم، بهتر می‌شوم.', 'je + مقایسه‌ای … desto + مقایسه‌ای.'),
  mk('B1', 'Je mehr ich lerne, ___ besser werde ich.', 'desto', 'desto|je|wie|als', 'هرچه بیشتر یاد بگیرم، بهتر می‌شوم.', 'جملهٔ desto: مقایسه‌ای + فعل دوم.', 'umso'),
  mk('B1', 'Sowohl Anna als auch Tom ___ da.', 'sind', 'sind|ist|bist|seid', 'هم آنا هم تام اینجا هستند.', 'sowohl … als auch ← فعل جمع.'),
  mk('B1', 'Ich habe weder Zeit noch ___.', 'Lust', 'Lust|keine Lust|nicht Lust|kein Lust', 'نه وقت دارم نه حوصله.', 'weder … noch خودش نفی است؛ kein / nicht اضافه نمی‌شود.'),
  mk('B1', 'Je länger ich warte, desto ungeduldiger ___ ich.', 'werde', 'werde|ich werde|wird|werden', 'هرچه بیشتر صبر می‌کنم، بی‌صبرتر می‌شوم.', 'بعد از desto فعل بلافاصله می‌آید.'),
  mk('B2', 'Das Auto ist ___ alt, aber es fährt gut.', 'zwar', 'zwar|nur|weder|sowohl', 'ماشین درست است که قدیمی است اما خوب کار می‌کند.', 'zwar … aber.'),
  mk('B2', 'Das Auto ist zwar alt, ___ es fährt gut.', 'aber', 'aber|sondern|denn|noch', 'ماشین قدیمی است اما خوب کار می‌کند.', 'جفتِ zwar ← aber.'),
  mk('B2', '___ ist die Stadt laut, andererseits gibt es viele Angebote.', 'Einerseits', 'Einerseits|Entweder|Sowohl|Weder', 'از یک طرف شهر پرسر‌و‌صداست، از طرف دیگر امکانات زیادی دارد.', 'einerseits … andererseits.'),
  mk('B2', 'Das Wetter war teils sonnig, ___ regnerisch.', 'teils', 'teils|weder|sowohl|zwar', 'هوا قسمتی آفتابی و قسمتی بارانی بود.', 'teils … teils.'),
  mk('B2', 'Nicht nur ___ er klug, sondern auch fleißig.', 'ist', 'ist|er ist|sein|wäre', 'او نه‌فقط باهوش بلکه کوشا هم هست.', 'Nicht nur اول جمله ← فعل بلافاصله بعدش.'),
  mk('B2', 'Entweder du kommst mit, ___ du bleibst hier.', 'oder', 'oder|noch|sondern|als auch', 'یا همراهم می‌آیی یا اینجا می‌مانی.', 'entweder … oder.'),
  mk('C1', '___ nachdem, ob das Wetter hält, wandern wir morgen.', 'Je', 'Je|Wie|So|Weil', 'بسته به اینکه هوا چطور باشد، فردا کوه می‌رویم.', 'je nachdem, ob … = بسته به اینکه …'),
  mk('C1', '___ es regnet oder schneit, wir gehen raus.', 'Ob', 'Ob|Wenn|Weil|Dass', 'چه باران بیاید چه برف، بیرون می‌رویم.', 'ob … oder … = چه … چه …'),
  mk('C1', 'Er hilft jedem, sei es Freund, ___ es Fremder.', 'sei', 'sei|ob|oder|sowie', 'او به همه کمک می‌کند، چه دوست چه غریبه.', 'sei es … , sei es …'),
  mk('C1', 'Je nachdem, ___ es regnet, bleiben wir hier.', 'ob', 'ob|dass|weil|wenn', 'بسته به اینکه باران ببارد یا نه، اینجا می‌مانیم.', 'je nachdem, ob … + فعل آخر.'),
  mk('C1', 'Je schneller das Internet, ___ produktiver die Arbeit.', 'desto', 'desto|je|wie|als', 'هرچه اینترنت سریع‌تر، کار مؤثرتر.', 'je … desto / umso.', 'umso'),
  mk('C2', 'Er kann kaum gehen, ___ denn laufen.', 'geschweige', 'geschweige|sondern|weder|noch', 'او به‌سختی راه می‌رود، چه برسد به دویدن.', 'geschweige denn = چه برسد به.'),
  mk('C2', 'Das Ergebnis ist gut, ___ auch nicht perfekt.', 'wenn', 'wenn|als|ob|dass', 'نتیجه خوب است، هرچند کامل نیست.', 'wenn auch = هرچند.'),
];

/* ───────────── ۶) هدف، نتیجه و شیوه ───────────── */
const ZWECK: AdjQ[] = [
  mk('A2', 'Ich lerne, ___ die Prüfung zu bestehen.', 'um', 'um|damit|weil|dass', 'درس می‌خوانم تا امتحان را قبول شوم.', 'فاعل یکی ← um … zu.'),
  mk('A2', 'Ich erkläre es dir, ___ du es verstehst.', 'damit', 'damit|um|weil|obwohl', 'برایت توضیح می‌دهم تا بفهمی.', 'فاعل‌ها فرق دارند ← damit.'),
  mk('A2', 'Er spart Geld, ___ ein Auto zu kaufen.', 'um', 'um|damit|weil|dass', 'او پول پس‌انداز می‌کند تا ماشین بخرد.', 'um + … + zu + مصدر.'),
  mk('A2', 'Wir arbeiten viel, ___ unsere Kinder studieren können.', 'damit', 'damit|um|ob|als', 'زیاد کار می‌کنیم تا بچه‌هایمان بتوانند درس بخوانند.', 'فاعل متفاوت ← damit.'),
  mk('A2', 'Ich rufe an, damit er sich keine Sorgen ___.', 'macht', 'macht|machen|mache|zu machen', 'زنگ می‌زنم تا نگران نشود.', 'damit + فعل آخر.'),
  mk('A2', 'Sie geht in die Stadt, um Schuhe ___ kaufen.', 'zu', 'zu|zum|dass|am', 'او به شهر می‌رود تا کفش بخرد.', 'um … zu + مصدر.'),
  mk('B1', 'Es war so laut, ___ ich nichts verstand.', 'dass', 'dass|damit|ob|um', 'آن‌قدر شلوغ بود که چیزی نفهمیدم.', 'so … dass = آن‌قدر … که.'),
  mk('B1', 'Es regnete stark, ___ wir zu Hause blieben.', 'sodass', 'sodass|damit|obwohl|ob', 'باران شدید می‌بارید به‌طوری که در خانه ماندیم.', 'sodass = به‌طوری که (نتیجه).', 'so dass'),
  mk('B1', 'Er spart Geld, ___ er weniger isst.', 'indem', 'indem|damit|weil|obwohl', 'او با کمتر خوردن پول پس‌انداز می‌کند.', 'indem = با … کردن (روش).'),
  mk('B1', 'Er lernt Vokabeln, ___ er Karten benutzt.', 'indem', 'indem|damit|ob|bevor', 'او با استفاده از کارت واژه یاد می‌گیرد.', 'indem = از راه.'),
  mk('B1', 'Das Wetter war so schön, ___ wir draußen gegessen haben.', 'dass', 'dass|damit|ob|indem', 'هوا آن‌قدر خوب بود که بیرون غذا خوردیم.', 'so … dass.'),
  mk('B1', 'Ich öffne das Fenster, ___ frische Luft hereinkommt.', 'damit', 'damit|um|dass|indem', 'پنجره را باز می‌کنم تا هوای تازه بیاید.', 'فاعل متفاوت (Luft) ← damit.'),
  mk('B2', 'Sie verließ den Raum, ___ ein Wort zu sagen.', 'ohne', 'ohne|damit|um|indem', 'او اتاق را بدون گفتن حرفی ترک کرد.', 'ohne … zu = بدون اینکه.'),
  mk('B2', '___ zu lernen, spielt er Computer.', 'Anstatt', 'Anstatt|Ohne|Um|Damit', 'به‌جای درس خواندن کامپیوتر بازی می‌کند.', '(an)statt … zu = به‌جای اینکه.', 'Statt'),
  mk('B2', 'Er ging, ___ dass jemand es merkte.', 'ohne', 'ohne|damit|indem|sodass', 'او رفت بدون اینکه کسی بفهمد.', 'فاعل متفاوت ← ohne dass.'),
  mk('B2', 'Er gewann, ___ dass er hart trainierte.', 'dadurch', 'dadurch|sodass|damit|ohne', 'او با سخت تمرین کردن برنده شد.', 'dadurch, dass = از این راه که.'),
  mk('B2', 'Ich habe das Problem gelöst, ___ ich viel nachgedacht habe.', 'indem', 'indem|damit|ohne|obwohl', 'مسئله را با فکر کردنِ زیاد حل کردم.', 'indem = روش.'),
  mk('C1', 'Das Problem ist zu komplex, ___ dass man es schnell lösen könnte.', 'als', 'als|wie|dass|damit', 'مسئله آن‌قدر پیچیده است که نتوان سریع حلش کرد.', 'zu … als dass + Konjunktiv II.'),
  mk('C1', 'Er war ___ müde, dass er sofort einschlief.', 'derart', 'derart|sodass|damit|ohne', 'آن‌قدر خسته بود که فوراً خوابش برد.', 'derart / dermaßen … dass.', 'dermaßen|so'),
  mk('C1', 'Sie ist alt genug, ___ allein zu reisen.', 'um', 'um|damit|dass|ohne', 'او به‌اندازهٔ کافی بزرگ است که تنها سفر کند.', 'genug … um … zu.'),
  mk('C1', 'Das Projekt ist zu teuer, als dass wir es ___.', 'finanzieren könnten', 'finanzieren könnten|finanzieren können|könnten finanzieren|finanziert könnten', 'پروژه آن‌قدر گران است که نتوانیم تأمینش کنیم.', 'als dass + Konjunktiv II؛ فعل آخر.'),
  mk('C1', 'Wir haben das Treffen verschoben, ___ alle teilnehmen können.', 'damit', 'damit|um|ohne|indem', 'جلسه را به تعویق انداختیم تا همه بتوانند شرکت کنند.', 'فاعل متفاوت ← damit.'),
  mk('C1', 'Er arbeitet, ___ seine Familie zu ernähren.', 'um', 'um|damit|dass|ohne', 'او کار می‌کند تا خانواده‌اش را سیر کند.', 'um … zu.'),
];

/* ───────────── ۷) سبک رسمی ───────────── */
const FORMAL: AdjQ[] = [
  mk('B2', '___ du Zeit hast, ruf mich an.', 'Falls', 'Falls|Obwohl|Während|Seit', 'اگر وقت داشتی، زنگ بزن.', 'falls = در صورتی که.'),
  mk('B2', 'Wir wandern morgen, es sei ___, es regnet.', 'denn', 'denn|wenn|dass|ob', 'فردا کوه می‌رویم، مگر اینکه باران ببارد.', 'es sei denn = مگر اینکه.'),
  mk('B2', 'Er mag Fußball, ___ seine Frau Tennis bevorzugt.', 'wohingegen', 'wohingegen|sodass|damit|bevor', 'او فوتبال دوست دارد، در حالی که همسرش تنیس را ترجیح می‌دهد.', 'wohingegen / während = در حالی که (تقابل).', 'während'),
  mk('B2', 'Er ist ideal für die Stelle, ___ er viel Erfahrung hat.', 'zumal', 'zumal|damit|ohne|bis', 'او برای این شغل ایده‌آل است، به‌ویژه که تجربهٔ زیادی دارد.', 'zumal = به‌ویژه که.'),
  mk('B2', '___ er pünktlich ist, bekommt er die Stelle.', 'Sofern', 'Sofern|Obwohl|Damit|Bis', 'مشروط بر اینکه وقت‌شناس باشد، شغل را می‌گیرد.', 'sofern = مشروط بر اینکه.'),
  mk('B2', 'Ich komme mit, vorausgesetzt, ___ du mich später nach Hause bringst.', 'dass', 'dass|ob|weil|wenn', 'همراهت می‌آیم، به این شرط که بعداً مرا به خانه برسانی.', 'vorausgesetzt, dass = به شرط اینکه.'),
  mk('B2', 'Die Mieten steigen, ___ die Löhne stagnieren.', 'während', 'während|damit|sodass|bevor', 'اجاره‌ها بالا می‌روند، در حالی که دستمزدها ثابت می‌مانند.', 'während = در حالی که.', 'wohingegen'),
  mk('C1', 'Die Zahlen sind gesunken, ___ muss der Plan angepasst werden.', 'folglich', 'folglich|weil|obwohl|denn', 'اعداد کاهش یافته‌اند، در نتیجه باید طرح اصلاح شود.', 'folglich = در نتیجه.', 'somit|demnach|daher|deshalb|infolgedessen'),
  mk('C1', 'Die Kritik war scharf, ___ blieb er gelassen.', 'gleichwohl', 'gleichwohl|weil|damit|sodass', 'انتقاد تند بود، با این‌حال او خونسرد ماند.', 'gleichwohl / dennoch = با این‌حال.', 'dennoch|trotzdem|indessen'),
  mk('C1', 'Er ist Mitglied, ___ hat er Stimmrecht.', 'mithin', 'mithin|obwohl|weil|damit', 'او عضو است، بنابراین حق رأی دارد.', 'mithin = بنابراین (رسمی).', 'somit|folglich'),
  mk('C1', 'Der Antrag wurde abgelehnt, ___ wurde der Vertrag nicht verlängert.', 'demzufolge', 'demzufolge|obwohl|weil|ob', 'درخواست رد شد، در نتیجه قرارداد تمدید نشد.', 'demzufolge / folglich = در نتیجه.', 'folglich|somit|infolgedessen|demnach'),
  mk('C1', 'Es regnet; ___ findet das Fest statt.', 'dennoch', 'dennoch|damit|weil|sodass', 'باران می‌بارد؛ با این‌حال جشن برگزار می‌شود.', 'dennoch + فعل + فاعل/موضوع.', 'trotzdem|gleichwohl'),
  mk('C1', 'Er hat keine Erfahrung, ___ ist er für die Stelle ungeeignet.', 'somit', 'somit|obwohl|weil|damit', 'او تجربه ندارد، بنابراین برای این شغل مناسب نیست.', 'somit = بنابراین.', 'folglich|demnach|mithin'),
  mk('C2', '___ der Tatsache, dass die Kosten steigen, ist Eile geboten.', 'Angesichts', 'Angesichts|Trotz|Ohne|Seit', 'با توجه به بالا رفتن هزینه‌ها، عجله لازم است.', 'angesichts der Tatsache, dass = با توجه به اینکه.', 'Aufgrund'),
  mk('C2', '___ ich weiß, ist der Termin verschoben.', 'Soweit', 'Soweit|Sobald|Solange|Sodass', 'تا جایی که می‌دانم، موعد به تعویق افتاده است.', 'soweit ich weiß = تا آنجا که من می‌دانم.'),
  mk('C2', 'Er ist erfahren, insofern ___ er schon lange in der Branche arbeitet.', 'als', 'als|dass|ob|wenn', 'او از این جهت باتجربه است که مدت‌ها در این حوزه کار می‌کند.', 'insofern als = از این جهت که.'),
  mk('C2', '___ dem auch sei, wir müssen handeln.', 'Wie', 'Wie|Was|Wer|Wenn', 'به هر حال، باید اقدام کنیم.', 'wie dem auch sei = به هر حال.'),
  mk('C2', '___ der Tatsache, dass er recht hatte, wurde er entlassen.', 'Ungeachtet', 'Ungeachtet|Angesichts|Dank|Wegen', 'با وجود اینکه حق با او بود، اخراج شد.', 'ungeachtet der Tatsache, dass = با وجود اینکه.'),
  mk('C2', 'Es ist ungewiss, ___ das Projekt gelingt.', 'inwiefern', 'inwiefern|sobald|damit|weil', 'معلوم نیست تا چه حد پروژه موفق شود.', 'inwiefern = تا چه حد.', 'ob'),
];

export const KONN_BANK: Record<KonnTopicId, AdjQ[]> = {
  koord: KOORD, subord: SUBORD, adv: ADV, zeit: ZEIT, doppel: DOPPEL, zweck: ZWECK, formal: FORMAL,
};

/* ═════════════ تولیدکننده‌ها (A2): جایگاه فعل در Nebensatz + als / wenn ═════════════ */
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const shuf = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

interface Sub { m: string; c: string; s: string; comp: string; v: string; w1: string; w2: string; fa: string }
const SUBS: Sub[] = [
  { m: 'Ich lerne Deutsch', c: 'weil', s: 'ich', comp: 'in Deutschland arbeiten', v: 'möchte', w1: 'möchten', w2: 'möchtest', fa: 'آلمانی یاد می‌گیرم چون می‌خواهم در آلمان کار کنم.' },
  { m: 'Er sagt', c: 'dass', s: 'er', comp: 'heute Abend', v: 'kommt', w1: 'kommen', w2: 'kommst', fa: 'او می‌گوید که امشب می‌آید.' },
  { m: 'Ich weiß nicht', c: 'ob', s: 'sie', comp: 'schon', v: 'schläft', w1: 'schlafen', w2: 'schlafe', fa: 'نمی‌دانم آیا او خوابیده است یا نه.' },
  { m: 'Wir bleiben zu Hause', c: 'wenn', s: 'es', comp: 'draußen', v: 'regnet', w1: 'regnen', w2: 'regne', fa: 'اگر بیرون باران ببارد در خانه می‌مانیم.' },
  { m: 'Sie ist glücklich', c: 'dass', s: 'ihre Familie', comp: 'sie', v: 'besucht', w1: 'besuchen', w2: 'besuche', fa: 'او خوشحال است که خانواده‌اش به دیدنش می‌آید.' },
  { m: 'Ich frage mich', c: 'ob', s: 'er', comp: 'pünktlich', v: 'kommt', w1: 'kommen', w2: 'kommst', fa: 'از خودم می‌پرسم آیا او به‌موقع می‌آید.' },
  { m: 'Das Kind weint', c: 'weil', s: 'es', comp: 'Hunger', v: 'hat', w1: 'haben', w2: 'habe', fa: 'بچه گریه می‌کند چون گرسنه است.' },
  { m: 'Er freut sich', c: 'dass', s: 'das Wetter', comp: 'schön', v: 'ist', w1: 'sind', w2: 'bist', fa: 'او خوشحال است که هوا خوب است.' },
  { m: 'Ich rufe dich an', c: 'wenn', s: 'ich', comp: 'Zeit', v: 'habe', w1: 'hast', w2: 'haben', fa: 'وقتی وقت داشته باشم زنگ می‌زنم.' },
  { m: 'Sie kauft ein', c: 'weil', s: 'der Kühlschrank', comp: 'leer', v: 'ist', w1: 'sind', w2: 'bist', fa: 'او خرید می‌کند چون یخچال خالی است.' },
];

export function genSubordQ(): AdjQ {
  const r = pick(SUBS);
  const correct = `${r.comp} ${r.v}`;
  const opts = shuf([correct, `${r.v} ${r.comp}`, `${r.comp} ${r.w1}`, `${r.comp} ${r.w2}`]);
  return {
    id: `gs${++_n}_${Math.random().toString(36).slice(2, 6)}`, level: 'A2',
    prompt: `${r.m}, ${r.c} ${r.s} ___.`, answer: correct, opts,
    fa: r.fa, rule: `${r.c} ← جملهٔ وابسته؛ فعل صرف‌شده (${r.v}) آخر جمله می‌رود.`,
  };
}

interface Zt { rest: string; ans: 'Als' | 'Wenn'; fa: string; why: string }
const ZTS: Zt[] = [
  { rest: 'ich zehn Jahre alt war, zog meine Familie um.', ans: 'Als', fa: 'وقتی ده ساله بودم، خانواده‌ام اسباب‌کشی کرد.', why: 'اتفاق یک‌باره در گذشته' },
  { rest: 'ich nach Hause komme, koche ich zuerst Tee.', ans: 'Wenn', fa: 'هر وقت به خانه می‌رسم اول چای درست می‌کنم.', why: 'تکرار در زمان حال' },
  { rest: 'wir letztes Jahr in Wien waren, besuchten wir das Museum.', ans: 'Als', fa: 'وقتی پارسال در وین بودیم از موزه بازدید کردیم.', why: 'یک سفر مشخص در گذشته' },
  { rest: 'es morgen regnet, bleiben wir zu Hause.', ans: 'Wenn', fa: 'اگر فردا باران ببارد در خانه می‌مانیم.', why: 'آینده / شرط' },
  { rest: 'ich damals krank war, brachte mir meine Oma immer Suppe.', ans: 'Wenn', fa: 'هر وقت آن موقع بیمار می‌شدم، مادربزرگم همیشه برایم سوپ می‌آورد.', why: 'تکرار در گذشته (immer)' },
  { rest: 'ich früher Urlaub hatte, fuhr ich immer ans Meer.', ans: 'Wenn', fa: 'هر وقت قبلاً مرخصی داشتم همیشه به دریا می‌رفتم.', why: 'تکرار در گذشته' },
  { rest: 'du Fragen hast, melde dich bitte.', ans: 'Wenn', fa: 'اگر سؤالی داشتی، لطفاً خبر بده.', why: 'شرط / آینده' },
  { rest: 'der Film begann, gingen die Lichter aus.', ans: 'Als', fa: 'وقتی فیلم شروع شد، چراغ‌ها خاموش شدند.', why: 'اتفاق یک‌باره در گذشته' },
];
export function genZeitQ(): AdjQ {
  const r = pick(ZTS);
  return {
    id: `gz${++_n}_${Math.random().toString(36).slice(2, 6)}`, level: 'A2',
    prompt: `___ ${r.rest}`, answer: r.ans, opts: shuf(['Als', 'Wenn', 'Ob', 'Dass']),
    fa: r.fa, rule: `${r.why} ← ${r.ans.toLowerCase()}.`,
  };
}

/** ترکیب بانک + تولیدکننده برای یک مبحث */
export function buildKonnSet(topic: KonnTopicId, levels: Lvl[], count: number): AdjQ[] {
  const bank = KONN_BANK[topic].filter(q => levels.includes(q.level));
  const picked = shuf(bank);
  const genAble = (topic === 'subord' || topic === 'zeit') && levels.includes('A2');
  const out: AdjQ[] = [];
  const bankPart = genAble ? Math.ceil(count / 2) : count;
  for (let i = 0; i < bankPart && i < picked.length; i++) out.push(picked[i]);
  let guard = 0;
  while (genAble && out.length < count && guard++ < count * 10) {
    const q = topic === 'subord' ? genSubordQ() : genZeitQ();
    if (!out.some(o => o.prompt === q.prompt)) out.push(q);
  }
  let k = bankPart;
  while (out.length < count && k < picked.length) out.push(picked[k++]);
  return shuf(out).slice(0, count);
}
