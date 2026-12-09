/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * adjektivBank.ts — بانک سؤال‌های آمادهٔ تمرین صفت (آفلاین) + تولیدکنندهٔ بی‌پایانِ پایانه‌ها و درجه‌ها
 * سؤال‌ها: جمله با ___ ، پاسخ، گزینه‌ها (برای حالت چندگزینه‌ای)، ترجمه و قاعده.
 */

import type { Lvl } from './konnektorenData';
import type { AdjQ, AdjTopicId } from './adjektivData';

let _n = 0;
const mk = (level: Lvl, prompt: string, answer: string, opts: string, fa: string, rule: string, alts?: string): AdjQ => ({
  id: `b${++_n}`, level, prompt, answer, opts: opts ? opts.split('|') : undefined, fa, rule,
  alts: alts ? alts.split('|') : undefined,
});

/* ───────────── ۱) Deklination ───────────── */
const DEKLIN: AdjQ[] = [
  mk('A1', 'Das Haus ist ___ (klein).', 'klein', 'klein|kleine|kleines|kleinen', 'خانه کوچک است.', 'بعد از sein صفت پایانه نمی‌گیرد.'),
  mk('A1', 'Das ist ein ___ (schön) Haus.', 'schönes', 'schöne|schönes|schönen|schöner', 'این یک خانهٔ زیباست.', 'ein + خنثی در Nominativ ← -es.'),
  mk('A1', 'Ich habe einen ___ (neu) Computer.', 'neuen', 'neue|neuen|neuer|neues', 'من یک کامپیوتر نو دارم.', 'einen + مذکر در Akkusativ ← -en.'),
  mk('A1', 'Sie hat eine ___ (nett) Lehrerin.', 'nette', 'nett|nette|netten|netter', 'او یک معلم مهربان دارد.', 'eine + مؤنث ← -e.'),
  mk('A1', 'Das ist ein ___ (gut) Freund.', 'guter', 'guter|gute|gutes|guten', 'او یک دوست خوب است.', 'ein + مذکر در Nominativ ← -er.'),
  mk('A1', 'Wir haben keine ___ (groß) Probleme.', 'großen', 'große|großen|großer|großes', 'ما مشکل بزرگی نداریم.', 'keine + جمع ← -en.'),
  mk('A2', 'Der ___ (alt) Mann wohnt neben uns.', 'alte', 'alte|alten|alter|altes', 'مرد پیر کنار ما زندگی می‌کند.', 'der + مذکر Nominativ ← -e.'),
  mk('A2', 'Ich kenne die ___ (neu) Lehrerin nicht.', 'neue', 'neue|neuen|neuer|neues', 'معلم جدید را نمی‌شناسم.', 'die + مؤنث Akkusativ ← -e.'),
  mk('A2', 'Wir helfen dem ___ (klein) Kind.', 'kleinen', 'kleine|kleinen|kleiner|kleines', 'به کودک کوچک کمک می‌کنیم.', 'Dativ همیشه -en.'),
  mk('A2', 'Sie spricht mit der ___ (nett) Frau.', 'netten', 'nette|netten|netter|nettes', 'او با زن مهربان صحبت می‌کند.', 'Dativ مؤنث بعد از der ← -en.'),
  mk('A2', 'Ich sehe den ___ (groß) Hund.', 'großen', 'große|großen|großer|großes', 'سگ بزرگ را می‌بینم.', 'den + مذکر Akkusativ ← -en.'),
  mk('A2', 'Die ___ (klein) Kinder spielen im Garten.', 'kleinen', 'kleine|kleinen|kleiner|kleines', 'بچه‌های کوچک در باغ بازی می‌کنند.', 'جمع بعد از die ← -en.'),
  mk('A2', 'Er wohnt in einem ___ (alt) Haus.', 'alten', 'alte|alten|alter|altes', 'او در یک خانهٔ قدیمی زندگی می‌کند.', 'Dativ بعد از einem ← -en.'),
  mk('B1', 'Ich trinke gern ___ (kalt) Wasser.', 'kaltes', 'kalte|kalten|kalter|kaltes', 'آب سرد دوست دارم.', 'بدون آرتیکل، خنثی Akkusativ ← -es.'),
  mk('B1', 'Ich möchte ___ (stark) Kaffee.', 'starken', 'starke|starken|starker|starkes', 'قهوهٔ قوی می‌خواهم.', 'بدون آرتیکل، مذکر Akkusativ ← -en.'),
  mk('B1', 'Sie kocht mit ___ (frisch) Gemüse.', 'frischem', 'frische|frischen|frischem|frischer', 'او با سبزی تازه می‌پزد.', 'بدون آرتیکل، خنثی Dativ ← -em.'),
  mk('B1', 'Das ist das Haus meiner ___ (alt) Tante.', 'alten', 'alte|alten|alter|altes', 'این خانهٔ خالهٔ/عمهٔ پیر من است.', 'Genitiv بعد از meiner ← -en.'),
  mk('B1', 'Wegen des ___ (schlecht) Wetters bleiben wir zu Hause.', 'schlechten', 'schlechte|schlechten|schlechter|schlechtes', 'به‌خاطر هوای بد خانه می‌مانیم.', 'Genitiv بعد از des ← -en.'),
  mk('B1', 'Das ist ein ___ (hoch) Berg.', 'hoher', 'hocher|hoher|hohe|hohen', 'این یک کوه بلند است.', 'hoch ← hoh- ؛ ein + مذکر ← -er.'),
  mk('B1', 'Das ist ein ___ (teuer) Auto.', 'teures', 'teueres|teures|teure|teuer', 'این یک ماشین گران است.', 'teuer ← teur- (e حذف می‌شود)؛ خنثی ← -es.'),
  mk('B1', 'Ich suche ein ___ (dunkel) Zimmer.', 'dunkles', 'dunkeles|dunkles|dunkle|dunkel', 'دنبال یک اتاق تاریک می‌گردم.', 'dunkel ← dunkl- ؛ خنثی ← -es.'),
  mk('B1', 'Sie trägt ein ___ (rosa) Kleid.', 'rosa', 'rosa|rosanes|rosas|rosane', 'او لباس صورتی پوشیده است.', 'rosa و lila پایانه نمی‌گیرند.'),
  mk('B1', 'Ich habe ___ (nett) Nachbarn.', 'nette', 'nette|netten|netter|nettes', 'من همسایه‌های مهربان دارم.', 'جمع بدون آرتیکل Akkusativ ← -e.'),
  mk('B2', 'Sie hat ein schönes, ___ (neu) Auto.', 'neues', 'neue|neues|neuen|neuer', 'او یک ماشین زیبا و نو دارد.', 'صفت‌های موازی پایانهٔ یکسان دارند.'),
  mk('B2', 'Ein großer, ___ (stark) Mann stand vor mir.', 'starker', 'starke|starken|starker|starkes', 'مردی بلند و قوی جلوی من ایستاده بود.', 'پایانهٔ موازی: -er.'),
  mk('B2', 'Trotz ___ (schlecht) Wetters gingen wir spazieren.', 'schlechten', 'schlechten|schlechtem|schlechter|schlechtes', 'با وجود هوای بد قدم زدیم.', 'Genitiv بدون آرتیکل، خنثی ← -en.'),
  mk('B2', 'Wegen ___ (groß) Hitze blieb ich zu Hause.', 'großer', 'große|großen|großer|großem', 'به‌خاطر گرمای زیاد خانه ماندم.', 'Genitiv بدون آرتیکل، مؤنث ← -er.'),
  mk('B2', 'Mit ___ (groß) Freude nahm sie das Geschenk an.', 'großer', 'große|großen|großer|großem', 'او با شادی زیاد هدیه را گرفت.', 'Dativ بدون آرتیکل، مؤنث ← -er.'),
  mk('B2', 'Dieser ___ (klein) Fehler war nicht schlimm.', 'kleine', 'kleine|kleinen|kleiner|kleines', 'این اشتباه کوچک بد نبود.', 'dieser مثل آرتیکل معین ← -e.'),
  mk('B2', 'Jeder ___ (neu) Tag bringt Chancen.', 'neue', 'neue|neuen|neuer|neues', 'هر روز تازه فرصتی می‌آورد.', 'jeder + Nominativ ← -e.'),
  mk('C1', 'Solch ein ___ (groß) Fehler darf nicht passieren.', 'großer', 'große|großen|großer|großes', 'چنین اشتباه بزرگی نباید رخ دهد.', 'solch ein + مذکر ← -er.'),
  mk('C1', 'Welch ein ___ (schön) Tag!', 'schöner', 'schöne|schönen|schöner|schönes', 'چه روز زیبایی!', 'welch ein + مذکر ← -er.'),
  mk('C1', 'Manch ein ___ (gut) Mann ist daran gescheitert.', 'guter', 'gute|guten|guter|gutes', 'بسا مرد خوبی که با آن شکست خورد.', 'manch ein + مذکر ← -er.'),
  mk('C1', 'Du ___ (arm) Kind!', 'armes', 'arme|armen|armer|armes', 'ای کودک بیچاره!', 'بعد از du پایانهٔ قوی: خنثی ← -es.'),
  mk('C1', 'Die Namen mehrerer ___ (bekannt) Künstler stehen auf der Liste.', 'bekannter', 'bekannte|bekannten|bekannter|bekanntes', 'نام چند هنرمند مشهور در فهرست است.', 'Genitiv جمع بعد از mehrerer ← -er.'),
  mk('C1', 'In ___ (ganz) Europa gilt diese Regel.', 'ganz', 'ganz|ganzem|ganzen|ganzer', 'در سراسر اروپا این قاعده معتبر است.', 'ganz + نام مکان بدون آرتیکل بی‌پایانه.'),
  mk('C2', 'Die Meinung vieler ___ (jung) Leute ist wichtig.', 'junger', 'junge|jungen|junger|jungem', 'نظر بسیاری از جوانان مهم است.', 'Genitiv جمع بعد از vieler ← -er.'),
  mk('C2', 'Bei ___ (schlecht) Wetter bleiben wir zu Hause.', 'schlechtem', 'schlechtes|schlechtem|schlechten|schlechter', 'در هوای بد خانه می‌مانیم.', 'Dativ خنثی بدون آرتیکل ← -em.'),
  mk('C2', 'Das Deutsche ___ (rot) Kreuz hilft weltweit.', 'Rote', 'Rote|Roten|Roter|Rotes', 'صلیب سرخ آلمان در سراسر جهان کمک می‌کند.', 'صفت در نام خاص بزرگ نوشته می‌شود؛ بعد از das ← -e.'),
  mk('C2', 'Wir arbeiten seit ___ (lang) Zeit zusammen.', 'langer', 'lange|langen|langer|langem', 'مدت‌هاست با هم کار می‌کنیم.', 'Dativ مؤنث بدون آرتیکل ← -er.'),
  mk('C2', 'In ___ (groß) Teilen Österreichs scheint die Sonne.', 'großen', 'große|großen|großer|großem', 'در بخش‌های بزرگی از اتریش آفتاب است.', 'Dativ جمع بدون آرتیکل ← -en.'),
  mk('C2', 'Mit ___ (freundlich) Grüßen', 'freundlichen', 'freundliche|freundlichen|freundlicher|freundlichem', 'با احترام (پایان نامه)', 'Dativ جمع بدون آرتیکل ← -en.'),
  mk('C2', 'Ein ___ (ander) Mann kam herein.', 'anderer', 'andere|anderen|anderer|anderes', 'مرد دیگری وارد شد.', 'ein + مذکر Nominativ ← -er.'),
];

/* ───────────── ۲) Steigerung ───────────── */
const STEIG: AdjQ[] = [
  mk('A1', 'Das Auto ist ___ (schnell) als das Fahrrad.', 'schneller', 'schneller|schnellste|am schnellsten|schnell', 'ماشین از دوچرخه سریع‌تر است.', 'Komparativ = صفت + er.'),
  mk('A1', 'Das Flugzeug ist am ___ (schnell).', 'schnellsten', 'schneller|schnellsten|schnellste|schnell', 'هواپیما از همه سریع‌تر است.', 'Superlativ = am + -sten.'),
  mk('A1', 'Ich trinke gern Tee, aber ___ Kaffee.', 'lieber', 'gerner|lieber|besser|mehr', 'چای دوست دارم، اما قهوه را بیشتر.', 'gern – lieber – am liebsten.'),
  mk('A1', 'Das Essen hier ist ___ als dort.', 'besser', 'guter|besser|bester|mehr', 'غذای اینجا از آنجا بهتر است.', 'gut – besser – am besten.'),
  mk('A1', 'Er ist so groß ___ ich.', 'wie', 'wie|als|dass|denn', 'او به اندازهٔ من قد دارد.', 'تساوی: so … wie.'),
  mk('A1', 'Berlin ist größer ___ Hamburg.', 'als', 'wie|als|dass|denn', 'برلین از هامبورگ بزرگ‌تر است.', 'برتری: Komparativ + als.'),
  mk('A2', 'Mein Vater ist ___ (alt) als meine Mutter.', 'älter', 'alter|älter|ältere|ältester', 'پدرم از مادرم بزرگ‌تر است.', 'alt ← älter (Umlaut).'),
  mk('A2', 'Im Januar ist es ___ (kalt) als im Oktober.', 'kälter', 'kalter|kälter|kältere|kältesten', 'در ژانویه سردتر از اکتبر است.', 'kalt ← kälter.'),
  mk('A2', 'Sie ist am ___ (jung) in der Klasse.', 'jüngsten', 'jüngsten|jüngste|jüngeren|jungsten', 'او در کلاس از همه کوچک‌تر است.', 'jung ← am jüngsten.'),
  mk('A2', 'Das ist der ___ (lang) Weg.', 'längste', 'längste|längsten|längster|längeste', 'این بلندترین راه است.', 'der + -ste.'),
  mk('A2', 'Am ___ (groß) ist Peter.', 'größten', 'größten|größesten|großten|größeren', 'پیتر از همه بلندتر است.', 'groß ← am größten (بدون e).'),
  mk('A2', 'Das war der ___ (schön) Urlaub meines Lebens.', 'schönste', 'schönste|schönsten|schönster|am schönsten', 'زیباترین تعطیلات زندگی‌ام بود.', 'قبل از اسم: der schönste (بدون am).'),
  mk('A2', 'Sein Auto ist so teuer ___ meins.', 'wie', 'wie|als|denn|dass', 'ماشین او به اندازهٔ ماشین من گران است.', 'so … wie.'),
  mk('B1', 'Je früher du kommst, ___ besser.', 'desto', 'desto|je|als|wie', 'هرچه زودتر بیایی بهتر.', 'je … desto / umso.', 'umso'),
  mk('B1', 'Es wird ___ kälter.', 'immer', 'immer|je|sehr|viel', 'هوا روزبه‌روز سردتر می‌شود.', 'immer + Komparativ.'),
  mk('B1', 'Das ist der ___ (heiß) Sommer seit Jahren.', 'heißeste', 'heißeste|heißste|heißte|heißeren', 'این گرم‌ترین تابستان سال‌هاست.', 'بعد از ß/s/t/d → -est: heißeste.'),
  mk('B1', 'Dieses Hotel ist ___ (teuer) als das andere.', 'teurer', 'teuerer|teurer|teuer|teuerster', 'این هتل از آن یکی گران‌تر است.', 'teuer ← teurer (e حذف).'),
  mk('B1', 'Sein Zimmer ist ___ (dunkel) als meins.', 'dunkler', 'dunkeler|dunkler|dunkle|dunklere', 'اتاقش از اتاق من تاریک‌تر است.', 'dunkel ← dunkler.'),
  mk('B1', 'Sie ist ___ (müde) als gestern.', 'müder', 'müdeer|müder|müde|müdere', 'او از دیروز خسته‌تر است.', 'müde ← müder.'),
  mk('B1', 'Komm ___ schnell wie möglich.', 'so', 'so|als|sehr|viel', 'تا جای ممکن سریع بیا.', 'so … wie möglich.'),
  mk('B1', 'Das ist der ___ (leicht) Test.', 'leichteste', 'leichteste|leichtste|leichteren|leichtesten', 'این آسان‌ترین آزمون است.', '-t ← -este.'),
  mk('B1', 'Er ist doppelt so alt ___ ich.', 'wie', 'wie|als|denn|dass', 'او دو برابر من سن دارد.', 'doppelt so … wie.'),
  mk('B2', 'Ein ___ (alt) Herr half mir.', 'älterer', 'älterer|ältester|alter|älteren', 'یک آقای نسبتاً مسن به من کمک کرد.', 'Komparativ مطلق = نسبتاً.'),
  mk('B2', 'Sie wohnt schon seit ___ (lang) Zeit hier.', 'längerer', 'längerer|längeren|langer|längster', 'او مدتی طولانی است اینجا زندگی می‌کند.', 'Komparativ مطلق + Dativ مؤنث ← -er.'),
  mk('B2', 'Der Vortrag war ___ interessant.', 'höchst', 'höchst|höher|am höchsten|hoch', 'سخنرانی فوق‌العاده جالب بود.', 'Elativ: höchst + صفت.'),
  mk('B2', 'Es war schöner, ___ ich gedacht hatte.', 'als', 'als|wie|dass|denn', 'از آنچه فکر می‌کردم زیباتر بود.', 'Komparativ + als + جملهٔ فرعی.'),
  mk('B2', 'Je länger ich nachdenke, ___ weniger verstehe ich.', 'desto', 'desto|je|als|so', 'هرچه بیشتر فکر می‌کنم کمتر می‌فهمم.', 'je … desto / umso.', 'umso'),
  mk('B2', 'Das Paket kommt ___ morgen an. (nicht früher)', 'frühestens', 'frühestens|am frühesten|früher|früh', 'بسته زودترین موقع فردا می‌رسد.', 'قید -stens: frühestens.'),
  mk('B2', 'Er hat ___ gearbeitet als alle anderen. (viel)', 'mehr', 'mehr|viel|meist|am meisten', 'او بیشتر از همه کار کرده است.', 'viel ← mehr.'),
  mk('C1', 'Er ist zu müde, ___ er noch arbeiten könnte.', 'als dass', 'als dass|dass|damit|wie', 'آن‌قدر خسته است که نمی‌تواند کار کند.', 'zu … als dass + Konjunktiv II.'),
  mk('C1', 'Er ist klüger, ___ ich dachte.', 'als', 'als|wie|dass|denn', 'او باهوش‌تر از آن است که فکر می‌کردم.', 'Komparativ + als.'),
  mk('C1', 'Er ist mein ___ Freund.', 'einziger', 'einziger|einzigster|einzigerer|am einzigsten', 'او تنها دوست من است.', 'einzig درجه‌ناپذیر است.'),
  mk('C1', 'Wir haben die Aufgabe ___ gelöst. (sehr gut, gehoben)', 'aufs Beste', 'aufs Beste|am besten|besser|bester', 'تکلیف را به بهترین شکل حل کردیم.', 'aufs + Superlativ = Elativ.', 'aufs beste'),
  mk('C1', 'Er arbeitet ___ von allen. (viel)', 'am meisten', 'am meisten|am viel|mehr|meist', 'او از همه بیشتر کار می‌کند.', 'viel – mehr – am meisten.'),
  mk('C1', 'Sie ist ___ (gesund) als je zuvor.', 'gesünder', 'gesünder|gesunder|gesündere|gesundster', 'او از همیشه سالم‌تر است.', 'gesund ← gesünder.'),
  mk('C2', 'Wir danken Ihnen ___. (herzlich)', 'aufs Herzlichste', 'aufs Herzlichste|am herzlichsten|herzlicher|herzlichste', 'از شما صمیمانه سپاسگزاریم.', 'aufs + Superlativ رسمی.', 'aufs herzlichste'),
  mk('C2', 'Das ist die ___gelesene Zeitung des Landes. (viel)', 'meist', 'meist|meisten|viel|mehr', 'این پرخواننده‌ترین روزنامه است.', 'meistgelesen ← ترکیب Superlativ.'),
  mk('C2', 'Er war ___ besser als alle anderen.', 'weitaus', 'weitaus|weitest|weiter|am weitesten', 'او بسیار بهتر از بقیه بود.', 'weitaus + Komparativ.'),
  mk('C2', 'Das ist ___ das beste Hotel der Stadt.', 'bei Weitem', 'bei Weitem|am weitesten|weiter|mit Weitem', 'این با اختلاف بهترین هتل شهر است.', 'bei Weitem + Superlativ.', 'bei weitem'),
  mk('C2', 'Wir lösen das Problem ___. (so gut wie möglich)', 'bestmöglich', 'bestmöglich|bestmöglichst|am bestmöglichen|beste möglich', 'مشکل را به بهترین شکل ممکن حل می‌کنیم.', 'bestmöglich بدون -st اضافه.'),
  mk('C2', 'Die ___ Studierenden haben die Prüfung bestanden. (viel)', 'meisten', 'meisten|meiste|mehreren|vielsten', 'بیشتر دانشجویان امتحان را قبول شدند.', 'die meisten.'),
];

/* ───────────── ۳) Partizipien ───────────── */
const PARTIZ: AdjQ[] = [
  mk('A2', 'Das Geschäft ist bis 20 Uhr ___ (öffnen).', 'geöffnet', 'geöffnet|öffnend|geöffnete|öffnet', 'مغازه تا ۲۰ باز است.', 'Partizip II = وضعیت.'),
  mk('A2', 'Die Tür ist ___ (schließen).', 'geschlossen', 'geschlossen|schließend|geschlossene|schloss', 'در بسته است.', 'Partizip II بعد از sein.'),
  mk('A2', 'Ich habe ein ___ (verlieren) Handy gefunden.', 'verlorenes', 'verlorenes|verlorene|verlorenen|verlierendes', 'یک موبایل گم‌شده پیدا کردم.', 'Partizip II + پایانهٔ ein/خنثی -es.'),
  mk('A2', 'Zum Frühstück esse ich ___ (kochen) Eier.', 'gekochte', 'gekochte|gekochten|gekochter|kochende', 'برای صبحانه تخم‌مرغ آب‌پز می‌خورم.', 'جمع بدون آرتیکل ← -e.'),
  mk('B1', 'Das ___ (spielen) Kind lacht.', 'spielende', 'spielende|gespielte|spielenden|spielendes', 'کودکی که بازی می‌کند می‌خندد.', 'Partizip I = فعال و همزمان.'),
  mk('B1', 'Im Hotel gibt es ___ (fließen) Wasser.', 'fließendes', 'fließendes|fließende|geflossenes|fließenden', 'در هتل آب جاری هست.', 'Partizip I + خنثی بدون آرتیکل ← -es.'),
  mk('B1', 'Das ___ (reparieren) Auto steht vor der Tür.', 'reparierte', 'reparierte|reparierende|reparierten|repariertes', 'ماشین تعمیرشده جلوی در است.', 'Partizip II = انجام‌شده.'),
  mk('B1', 'In der ___ (kommen) Woche haben wir Prüfungen.', 'kommenden', 'kommenden|kommende|gekommenen|kommender', 'هفتهٔ آینده امتحان داریم.', 'Partizip I + Dativ مؤنث ← -en.'),
  mk('B1', 'Wir dürfen die ___ (schlafen) Kinder nicht wecken.', 'schlafenden', 'schlafenden|schlafende|geschlafenen|schlafender', 'نباید بچه‌های خوابیده را بیدار کنیم.', 'Partizip I + Akkusativ جمع ← -en.'),
  mk('B1', 'Sie hat ein ___ (gelingen) Fest organisiert.', 'gelungenes', 'gelungenes|gelungene|gelingendes|gelungen', 'او یک جشن موفق برگزار کرد.', 'Partizip II + ein/خنثی ← -es.'),
  mk('B2', 'Die Aufgabe, die gelöst werden muss = die ___ Aufgabe.', 'zu lösende', 'zu lösende|gelöste|lösende|zu gelöste', 'تکلیفی که باید حل شود.', 'zu + Partizip I = مجهول + باید.'),
  mk('B2', 'Der Film war ___. (er macht neugierig)', 'spannend', 'spannend|gespannt|spannt|gespannte', 'فیلم هیجان‌انگیز بود.', '-end = علت حس.'),
  mk('B2', 'Ich war sehr ___ auf das Ergebnis. (spannen)', 'gespannt', 'gespannt|spannend|spannende|gespannte', 'من مشتاق نتیجه بودم.', 'Partizip II = حس شخص.'),
  mk('B2', 'Die Reise war sehr ___. (anstrengen)', 'anstrengend', 'anstrengend|angestrengt|anstrengende|anstrengt', 'سفر خیلی خسته‌کننده بود.', '-end = علت.'),
  mk('B2', 'Er war von dem Film ___. (begeistern)', 'begeistert', 'begeistert|begeisternd|begeisterte|begeisterten', 'او از فیلم هیجان‌زده بود.', 'حس شخص ← Partizip II.'),
  mk('B2', 'Das ist eine ___ (überraschen) Nachricht.', 'überraschende', 'überraschende|überraschte|überraschten|überraschendes', 'این خبر شگفت‌انگیز است.', 'Partizip I + eine ← -e.'),
  mk('B2', 'Der ___ (erkälten) Kollege bleibt zu Hause.', 'erkältete', 'erkältete|erkälteten|erkälteter|erkältende', 'همکار سرماخورده خانه می‌ماند.', 'Partizip II + der ← -e.'),
  mk('C1', 'Der seit Jahren in Wien ___ Autor schreibt einen Roman. (leben)', 'lebende', 'lebende|gelebte|lebenden|lebender', 'نویسنده‌ای که سال‌هاست در وین زندگی می‌کند.', 'erweitertes Partizipialattribut.'),
  mk('C1', 'Das von der Regierung ___ Gesetz tritt morgen in Kraft. (beschließen)', 'beschlossene', 'beschlossene|beschließende|beschlossenes|beschlossen', 'قانون مصوب دولت فردا اجرا می‌شود.', 'Partizip II + das ← -e.'),
  mk('C1', 'Die in Berlin ___ Autorin gewann den Preis. (gebären)', 'geborene', 'geborene|gebärende|geborenen|geborne', 'نویسندهٔ متولد برلین جایزه را برد.', 'geboren ← geborene.'),
  mk('C1', 'Der vor einer Woche ___ Gast ist zurück. (abreisen)', 'abgereiste', 'abgereiste|abreisende|abgereisten|abgereister', 'مهمانی که یک هفته پیش رفت برگشته است.', 'Partizip II با sein.'),
  mk('C1', 'Die morgen ___ Konferenz ist ausgebucht. (stattfinden)', 'stattfindende', 'stattfindende|stattgefundene|stattfindenden|stattfindet', 'کنفرانسی که فردا برگزار می‌شود پر است.', 'Partizip I = همزمان/آینده.'),
  mk('C2', 'Die am 1. Januar in Kraft ___ Regelung gilt für alle. (treten)', 'getretene', 'getretene|tretende|getretenen|getreten', 'مقرراتی که اول ژانویه اجرا شد.', 'in Kraft getreten.'),
  mk('C2', 'Die Richtlinien, die erarbeitet werden müssen = die ___ Richtlinien.', 'zu erarbeitenden', 'zu erarbeitenden|erarbeiteten|erarbeitenden|zu erarbeitete', 'رهنمودهایی که باید تدوین شوند.', 'zu + Partizip I + Akkusativ جمع ← -en.'),
  mk('C2', 'Das ___ (zunehmen) Interesse an Sprachen freut uns.', 'zunehmende', 'zunehmende|zugenommene|zunehmenden|zunehmendes', 'علاقهٔ فزایندهٔ زبان‌آموزان ما را خوشحال می‌کند.', 'Partizip I + das ← -e.'),
  mk('C2', 'Die ___ (reisen) warten am Gleis.', 'Reisenden', 'Reisenden|Reisende|Gereisten|Reisender', 'مسافران کنار ریل منتظرند.', 'اسم‌شده: die Reisenden.'),
  mk('C2', 'Der ___ (vorsitzen) leitet die Sitzung.', 'Vorsitzende', 'Vorsitzende|Vorsitzender|Vorsitzenden|Vorgesessene', 'رئیس جلسه را اداره می‌کند.', 'der Vorsitzende.'),
  mk('C2', 'Die ___ (betreffen) sollen sich melden.', 'Betroffenen', 'Betroffenen|Betroffene|Betreffenden|Betroffener', 'آسیب‌دیدگان باید اطلاع دهند.', 'die Betroffenen.'),
];

/* ───────────── ۴) Adjektiv + Präposition ───────────── */
const PRAEP: AdjQ[] = [
  mk('A2', 'Ich bin interessiert ___ Musik.', 'an', 'an|auf|für|von', 'به موسیقی علاقه‌مندم.', 'interessiert an + Dativ.'),
  mk('A2', 'Sie ist verheiratet ___ einem Arzt.', 'mit', 'mit|zu|bei|von', 'او با یک پزشک ازدواج کرده است.', 'verheiratet mit + Dativ.'),
  mk('A2', 'Ich bin zufrieden ___ meiner Arbeit.', 'mit', 'mit|von|an|über', 'از کارم راضی‌ام.', 'zufrieden mit + Dativ.'),
  mk('A2', 'Wir sind gespannt ___ das Ergebnis.', 'auf', 'auf|an|für|über', 'مشتاق نتیجه‌ایم.', 'gespannt auf + Akkusativ.'),
  mk('A2', 'Er ist verliebt ___ eine Kollegin.', 'in', 'in|auf|an|mit', 'او عاشق یک همکار است.', 'verliebt in + Akkusativ.'),
  mk('A2', 'Sie ist freundlich ___ allen Gästen.', 'zu', 'zu|mit|für|an', 'او با همهٔ مهمان‌ها مهربان است.', 'freundlich zu + Dativ.'),
  mk('A2', 'Das ist wichtig ___ mich.', 'für', 'für|an|auf|von', 'این برای من مهم است.', 'wichtig für + Akkusativ.'),
  mk('A2', 'Ich bin gut ___ Mathe.', 'in', 'in|an|bei|auf', 'در ریاضی خوبم.', 'gut in + Dativ.'),
  mk('B1', 'Ich bin stolz ___ dich.', 'auf', 'auf|über|an|für', 'به تو افتخار می‌کنم.', 'stolz auf + Akkusativ.'),
  mk('B1', 'Das Kind ist abhängig ___ seinen Eltern.', 'von', 'von|auf|an|mit', 'کودک به والدینش وابسته است.', 'abhängig von + Dativ.'),
  mk('B1', 'Er ist verantwortlich ___ das Projekt.', 'für', 'für|von|an|auf', 'او مسئول پروژه است.', 'verantwortlich für + Akkusativ.'),
  mk('B1', 'Ich bin traurig ___ den Abschied.', 'über', 'über|auf|an|für', 'از جدایی غمگینم.', 'traurig über + Akkusativ.'),
  mk('B1', 'Sie ist eifersüchtig ___ ihre Schwester.', 'auf', 'auf|über|an|mit', 'او به خواهرش حسادت می‌کند.', 'eifersüchtig auf + Akkusativ.'),
  mk('B1', 'Ich bin ___ der Hausaufgabe fertig.', 'mit', 'mit|von|an|bei', 'تکلیفم تمام شد.', 'fertig mit + Dativ.'),
  mk('B1', 'Wien ist berühmt ___ seine Musik.', 'für', 'für|von|an|durch', 'وین به موسیقی‌اش مشهور است.', 'berühmt für + Akkusativ.'),
  mk('B1', 'Ich bin ___ dir enttäuscht.', 'von', 'von|über|an|auf', 'از تو ناامید شدم.', 'شخص ← von؛ چیز ← über.'),
  mk('B1', 'Er ist schuld ___ dem Unfall.', 'an', 'an|auf|für|über', 'او مقصر تصادف است.', 'schuld an + Dativ.'),
  mk('B2', 'Er ist süchtig ___ Schokolade.', 'nach', 'nach|auf|von|an', 'او معتاد شکلات است.', 'süchtig nach + Dativ.'),
  mk('B2', 'Sie ist allergisch ___ Katzen.', 'gegen', 'gegen|auf|an|für', 'او به گربه آلرژی دارد.', 'allergisch gegen + Akkusativ.'),
  mk('B2', 'Er ist offen ___ neue Ideen.', 'für', 'für|an|auf|gegen', 'او پذیرای ایده‌های جدید است.', 'offen für + Akkusativ.'),
  mk('B2', 'Wer ist ___ die Organisation zuständig?', 'für', 'für|von|an|mit', 'مسئول سازمان‌دهی کیست؟', 'zuständig für + Akkusativ.'),
  mk('B2', 'Die Region ist reich ___ Bodenschätzen.', 'an', 'an|von|mit|auf', 'منطقه از منابع زیرزمینی غنی است.', 'reich an + Dativ.'),
  mk('B2', 'Ich bin fest überzeugt ___ seiner Unschuld.', 'von', 'von|an|über|für', 'من از بی‌گناهی او مطمئنم.', 'überzeugt von + Dativ.'),
  mk('B2', 'Sie ist angewiesen ___ die Hilfe ihrer Familie.', 'auf', 'auf|an|von|für', 'او به کمک خانواده‌اش وابسته است.', 'angewiesen auf + Akkusativ.'),
  mk('B2', 'Er ist skeptisch ___ dem Plan.', 'gegenüber', 'gegenüber|gegen|über|zu', 'او نسبت به نقشه بدبین است.', 'skeptisch gegenüber + Dativ.'),
  mk('B2', 'Er ist ___ allem fähig.', 'zu', 'zu|für|an|von', 'او از هر کاری برمی‌آید.', 'fähig zu + Dativ.'),
  mk('B2', 'Wir sind schon ___ den Lärm gewöhnt.', 'an', 'an|auf|mit|von', 'ما به سر و صدا عادت کرده‌ایم.', 'gewöhnt an + Akkusativ.'),
  mk('C1', 'Er ist versessen ___ Fußball.', 'auf', 'auf|an|in|für', 'او عاشق فوتبال است.', 'versessen auf + Akkusativ.'),
  mk('C1', 'Sie ist ___ ihre Arbeit vertieft.', 'in', 'in|auf|an|mit', 'او غرق کارش است.', 'vertieft in + Akkusativ.'),
  mk('C1', 'Er ist ___ einen Skandal verwickelt.', 'in', 'in|auf|an|mit', 'او درگیر یک رسوایی است.', 'verwickelt in + Akkusativ.'),
  mk('C1', 'Dieses Verhalten ist kennzeichnend ___ ihn.', 'für', 'für|von|an|auf', 'این رفتار مشخصهٔ اوست.', 'kennzeichnend für + Akkusativ.'),
  mk('C1', 'Die Entscheidung ist ausschlaggebend ___ den Erfolg.', 'für', 'für|von|an|zu', 'تصمیم برای موفقیت تعیین‌کننده است.', 'ausschlaggebend für + Akkusativ.'),
  mk('C1', 'Sie ist ___ ihrer Schwester eng befreundet.', 'mit', 'mit|von|an|zu', 'او با خواهرش دوست نزدیک است.', 'befreundet mit + Dativ.'),
  mk('C1', 'Er ist ___ dem Problem konfrontiert.', 'mit', 'mit|von|an|auf', 'او با مشکل روبه‌رو است.', 'konfrontiert mit + Dativ.'),
  mk('C1', 'Sie ist ___ Anerkennung erpicht.', 'auf', 'auf|an|nach|für', 'او تشنهٔ قدردانی است.', 'erpicht auf + Akkusativ.'),
  mk('C2', 'Er ist ___ Rechtsfragen bewandert.', 'in', 'in|auf|an|mit', 'او در مسائل حقوقی ورزیده است.', 'bewandert in + Dativ.'),
  mk('C2', 'Sie ist ___ Kritik gefeit.', 'gegen', 'gegen|vor|für|an', 'او در برابر انتقاد مصون است.', 'gefeit gegen + Akkusativ.'),
  mk('C2', 'Kinder sind oft ___ Infekte anfällig.', 'für', 'für|gegen|an|auf', 'کودکان اغلب مستعد عفونت‌اند.', 'anfällig für + Akkusativ.'),
  mk('C2', 'Die Bakterien sind ___ Antibiotika resistent.', 'gegen', 'gegen|für|an|auf', 'باکتری‌ها در برابر آنتی‌بیوتیک مقاوم‌اند.', 'resistent gegen + Akkusativ.'),
  mk('C2', 'Sie ist ___ Statistik versiert.', 'in', 'in|auf|an|für', 'او در آمار ورزیده است.', 'versiert in + Dativ.'),
  mk('C2', 'Der Text ist ___ junge Leser ausgerichtet.', 'auf', 'auf|für|an|zu', 'متن برای خوانندگان جوان تنظیم شده است.', 'ausgerichtet auf + Akkusativ.'),
  mk('C2', 'Er ist ___ Vorurteilen behaftet.', 'mit', 'mit|von|an|vor', 'او پر از پیش‌داوری است.', 'behaftet mit + Dativ.'),
  mk('C2', 'Wir sind ihm ___ Dank verpflichtet.', 'zu', 'zu|für|an|von', 'ما مدیون او هستیم.', 'verpflichtet zu + Dativ.'),
  mk('C2', 'Die Stadt ist ___ ihrer Geschichte geprägt.', 'von', 'von|durch|an|mit', 'شهر از تاریخش نشان دارد.', 'geprägt von + Dativ.'),
];

/* ───────────── ۵) Rektion ───────────── */
const KASUS: AdjQ[] = [
  mk('A2', '___ ist kalt. (ich)', 'Mir', 'Mir|Ich|Mich|Mein', 'من سردم است.', 'حس بدنی ← Dativ.'),
  mk('A2', 'Der Pullover ist ___ zu klein. (ich)', 'mir', 'mir|mich|ich|mein', 'پلیور برایم کوچک است.', 'اندازه ← Dativ.'),
  mk('A2', 'Das ist ___ egal. (ich)', 'mir', 'mir|mich|ich|meiner', 'برایم مهم نیست.', 'egal + Dativ.'),
  mk('A2', 'Das Kleid steht ___ gut. (du)', 'dir', 'dir|dich|du|dein', 'این لباس به تو می‌آید.', 'stehen + Dativ.'),
  mk('A2', 'Ist ___ schlecht? Du bist so blass. (du)', 'dir', 'dir|dich|du|dein', 'حالت بد است؟ خیلی رنگ‌پریده‌ای.', 'حس بدنی ← Dativ.'),
  mk('A2', 'Das ist ___ peinlich. (er)', 'ihm', 'ihm|ihn|er|sein', 'این برای او خجالت‌آور است.', 'peinlich + Dativ.'),
  mk('A2', 'Ist es ___ recht, wenn wir um acht kommen? (du)', 'dir', 'dir|dich|du|dein', 'اگر ساعت هشت بیاییم برایت خوب است؟', 'recht + Dativ.'),
  mk('B1', 'Das Gesicht ist ___ bekannt. (ich)', 'mir', 'mir|mich|ich|meinem', 'این چهره برایم آشناست.', 'bekannt + Dativ.'),
  mk('B1', 'Du bist ___ sehr ähnlich. (ich)', 'mir', 'mir|mich|ich|mein', 'تو خیلی شبیه من هستی.', 'ähnlich + Dativ.'),
  mk('B1', 'Ich bin ___ Lärm gewohnt.', 'den', 'den|dem|der|des', 'به سر و صدا عادت دارم.', 'gewohnt + Akkusativ.'),
  mk('B1', 'Ich bin es ___, immer zu warten.', 'leid', 'leid|wert|los|gewohnt', 'از انتظار همیشگی خسته‌ام.', 'leid + Akkusativ/es.'),
  mk('B1', 'Wir sind ___ Streit endlich los.', 'den', 'den|dem|der|dessen', 'بالاخره از دست دعوا خلاص شدیم.', 'los + Akkusativ.'),
  mk('B1', 'Ich bin ___ sehr dankbar für deine Hilfe. (du)', 'dir', 'dir|dich|du|dein', 'از کمکت بسیار سپاسگزارم.', 'dankbar + Dativ (شخص).'),
  mk('B1', 'Er ist seinem Land immer ___ geblieben.', 'treu', 'treu|treue|treuer|treuen', 'او همیشه به کشورش وفادار ماند.', 'treu + Dativ.'),
  mk('B2', 'Das ist ___ nicht bewusst gewesen. (ich)', 'mir', 'mir|mich|ich|meiner', 'من متوجه این نبودم.', 'bewusst + Dativ.'),
  mk('B2', 'Rauchen ist ___ Gesundheit schädlich.', 'der', 'der|die|dem|den', 'سیگار برای سلامت مضر است.', 'schädlich + Dativ.'),
  mk('B2', 'Er ist ___ Aufgabe nicht gewachsen.', 'der', 'der|die|dem|den', 'او از پس این وظیفه برنمی‌آید.', 'gewachsen + Dativ.'),
  mk('B2', 'Die Lösung ist ___ Problem angemessen.', 'dem', 'dem|das|den|des', 'راه‌حل با مسئله متناسب است.', 'angemessen + Dativ.'),
  mk('B2', 'Sie war ___ Mutter sehr ähnlich.', 'ihrer', 'ihrer|ihre|ihrem|ihren', 'او خیلی شبیه مادرش بود.', 'ähnlich + Dativ مؤنث.'),
  mk('C1', 'Ich bin mir ___ Fehlers bewusst.', 'des', 'des|dem|den|der', 'از اشتباهم آگاهم.', 'bewusst + Genitiv.'),
  mk('C1', 'Er ist ___ Betrugs verdächtig.', 'des', 'des|dem|den|das', 'او مظنون به کلاهبرداری است.', 'verdächtig + Genitiv.'),
  mk('C1', 'Sie ist ___ deutschen Sprache mächtig.', 'der', 'der|die|dem|den', 'او بر زبان آلمانی مسلط است.', 'mächtig + Genitiv.'),
  mk('C1', 'Ich bin mir meiner Sache ___.', 'sicher', 'sicher|wert|gewohnt|leid', 'از کارم مطمئنم.', 'sicher + Genitiv.'),
  mk('C1', 'Er wurde ___ Diebstahls schuldig gesprochen.', 'des', 'des|dem|den|der', 'او به سرقت مجرم شناخته شد.', 'schuldig + Genitiv.'),
  mk('C1', 'Das ist ___ Mühe nicht wert.', 'der', 'der|dem|den|des', 'ارزش زحمتش را ندارد.', 'wert + Genitiv/Akkusativ.', 'die'),
  mk('C1', 'Er ist sich ___ Wirkung bewusst.', 'seiner', 'seiner|seine|seinem|seinen', 'او از اثر آن آگاه است.', 'bewusst + Genitiv مؤنث.'),
  mk('C2', 'Die Maßnahme ist ___ Gesundheit abträglich.', 'der', 'der|die|dem|den', 'این اقدام برای سلامت زیان‌بار است.', 'abträglich + Dativ.'),
  mk('C2', 'Das Verhalten ist ___ Anlass nicht angemessen.', 'dem', 'dem|den|das|des', 'رفتار با مناسبت سازگار نیست.', 'angemessen + Dativ.'),
  mk('C2', 'Es geht ihm ___ Umständen entsprechend gut.', 'den', 'den|dem|die|der', 'با توجه به شرایط حالش خوب است.', 'entsprechend + Dativ.'),
  mk('C2', 'Dieses Vorgehen ist dem Gesetz ___.', 'zuwider', 'zuwider|zuliebe|zugleich|zufolge', 'این رویه برخلاف قانون است.', 'zuwider + Dativ.'),
  mk('C2', 'Der Kranke war ___ Tode nahe.', 'dem', 'dem|den|das|des', 'بیمار نزدیک مرگ بود.', 'nahe + Dativ.'),
  mk('C2', 'Er ist sich ___ Erfolgs gewiss.', 'des', 'des|dem|den|der', 'او از موفقیتش مطمئن است.', 'gewiss + Genitiv.'),
];

/* ───────────── ۶) Nominalisierung ───────────── */
const NOMIN: AdjQ[] = [
  mk('A2', 'Dort wohnt ein ___ (deutsch).', 'Deutscher', 'Deutscher|Deutsche|Deutsches|Deutschen', 'آنجا یک آلمانی زندگی می‌کند.', 'ein + مذکر Nom ← -er.'),
  mk('A2', 'Die ___ (krank) liegt im Bett.', 'Kranke', 'Kranke|Kranken|Kranker|Krankes', 'بیمار در تخت است.', 'die + مؤنث ← -e.'),
  mk('A2', 'Ich besuche einen ___ (bekannt) in Graz.', 'Bekannten', 'Bekannten|Bekannter|Bekannte|Bekanntes', 'به دیدن یک آشنا می‌روم.', 'einen + مذکر Akk ← -en.'),
  mk('A2', 'Ich wünsche dir das ___ (gut).', 'Beste', 'Beste|Besten|Bester|Bestes', 'برایت بهترین‌ها را آرزو می‌کنم.', 'das Beste.'),
  mk('B1', 'Hast du etwas ___ (neu) gehört?', 'Neues', 'Neues|Neue|Neuem|Neuen', 'خبر تازه‌ای شنیدی؟', 'etwas + -es.'),
  mk('B1', 'Es gibt nichts ___ (besonder).', 'Besonderes', 'Besonderes|Besondere|Besonderem|Besonderen', 'چیز خاصی نیست.', 'nichts + -es.'),
  mk('B1', 'Ich wünsche dir alles ___ (gut).', 'Gute', 'Gute|Gutes|Guten|Gutem', 'برایت همهٔ خوبی‌ها را آرزو می‌کنم.', 'alles + -e.'),
  mk('B1', 'Er erzählt viel ___ (interessant).', 'Interessantes', 'Interessantes|Interessante|Interessanten|Interessantem', 'او چیزهای جالب زیادی تعریف می‌کند.', 'viel + -es.'),
  mk('B1', 'Wir fangen mit etwas ___ (leicht) an.', 'Leichtem', 'Leichtem|Leichtes|Leichte|Leichten', 'با چیز آسانی شروع می‌کنیم.', 'mit etwas + -em.'),
  mk('B1', 'Ich habe nichts ___ (schön) gefunden.', 'Schönes', 'Schönes|Schöne|Schönem|Schönen', 'چیز قشنگی پیدا نکردم.', 'nichts + -es.'),
  mk('B2', 'Ich spreche mit einem ___ (angestellt) der Bank.', 'Angestellten', 'Angestellten|Angestellter|Angestellte|Angestelltem', 'با یک کارمند بانک صحبت می‌کنم.', 'Dativ مذکر ← -en.'),
  mk('B2', 'Die ___ (abgeordnet) diskutieren im Parlament.', 'Abgeordneten', 'Abgeordneten|Abgeordnete|Abgeordneter|Abgeordnetes', 'نمایندگان در پارلمان بحث می‌کنند.', 'جمع بعد از die ← -en.'),
  mk('B2', 'Das ___ (wichtig) zuerst!', 'Wichtigste', 'Wichtigste|Wichtigsten|Wichtigstes|Wichtiger', 'مهم‌ترین چیز اول!', 'das + Superlativ ← -e.'),
  mk('B2', 'Im ___ (allgemein) ist das richtig.', 'Allgemeinen', 'Allgemeinen|Allgemeine|Allgemeines|Allgemeinem', 'به‌طور کلی درست است.', 'im Allgemeinen.'),
  mk('B2', 'Ein ___ (jugendlich) wurde verletzt.', 'Jugendlicher', 'Jugendlicher|Jugendliche|Jugendlichen|Jugendliches', 'یک نوجوان مجروح شد.', 'ein + مذکر Nom ← -er.'),
  mk('B2', 'Sie ist die ___ (alt) von uns drei.', 'Älteste', 'Älteste|Ältesten|Älterer|Ältere', 'او بزرگ‌ترین از ما سه نفر است.', 'die + Superlativ ← -e.'),
  mk('C1', 'Im ___ (groß) und Ganzen bin ich zufrieden.', 'Großen', 'Großen|Große|Großes|Großem', 'روی‌هم‌رفته راضی‌ام.', 'im Großen und Ganzen.'),
  mk('C1', 'Das ___ (wesentlich) ist unsichtbar.', 'Wesentliche', 'Wesentliche|Wesentlichen|Wesentliches|Wesentlicher', 'آنچه اصلی است نامرئی است.', 'das + -e.'),
  mk('C1', 'Wir fangen aufs ___ (neu) an.', 'Neue', 'Neue|Neuen|Neues|Neuem', 'دوباره از نو شروع می‌کنیم.', 'aufs Neue.'),
  mk('C1', 'Ich übersetze den Text ins ___ (englisch).', 'Englische', 'Englische|Englischen|Englisches|Englischem', 'متن را به انگلیسی ترجمه می‌کنم.', 'ins Englische.'),
  mk('C1', 'Im ___ (deutsch) gibt es drei Artikel.', 'Deutschen', 'Deutschen|Deutsche|Deutsches|Deutschem', 'در آلمانی سه آرتیکل داریم.', 'im Deutschen.'),
  mk('C1', 'Das ___ (schön) an der Reise war das Wetter.', 'Schöne', 'Schöne|Schönen|Schönes|Schöner', 'زیبایی سفر هوا بود.', 'das + -e.'),
  mk('C1', '___ (nah) erfahren Sie per Post.', 'Näheres', 'Näheres|Nähere|Näherem|Näheren', 'جزئیات را از طریق پست می‌دانید.', 'Näheres: خنثی -es.'),
  mk('C2', 'Wir gedenken der ___ (verstorben).', 'Verstorbenen', 'Verstorbenen|Verstorbene|Verstorbener|Verstorbenes', 'یاد درگذشتگان را گرامی می‌داریم.', 'Genitiv جمع ← -en.'),
  mk('C2', 'Die ___ (betroffen) wurden informiert.', 'Betroffenen', 'Betroffenen|Betroffene|Betroffener|Betroffenes', 'آسیب‌دیدگان مطلع شدند.', 'die Betroffenen.'),
  mk('C2', 'Das ___ (ganz) hat nur zehn Minuten gedauert.', 'Ganze', 'Ganze|Ganzen|Ganzes|Ganzer', 'کل ماجرا فقط ده دقیقه طول کشید.', 'das Ganze.'),
  mk('C2', 'Das ___ (übrig) schicke ich dir morgen.', 'Übrige', 'Übrige|Übrigen|Übriges|Übriger', 'بقیه را فردا می‌فرستم.', 'das Übrige.'),
  mk('C2', 'Den ___ (hinterblieben) gilt unser Beileid.', 'Hinterbliebenen', 'Hinterbliebenen|Hinterbliebene|Hinterbliebener|Hinterbliebenes', 'به بازماندگان تسلیت می‌گوییم.', 'Dativ جمع ← -en.'),
  mk('C2', 'Ein ___ (reisend) hat den Zug verpasst.', 'Reisender', 'Reisender|Reisende|Reisenden|Reisendes', 'یک مسافر قطار را از دست داد.', 'ein + مذکر ← -er.'),
  mk('C2', 'Im ___ (einzeln) bedeutet das Folgendes.', 'Einzelnen', 'Einzelnen|Einzelne|Einzelnes|Einzelnem', 'در جزئیات این یعنی موارد زیر.', 'im Einzelnen.'),
];

/* ───────────── ۷) Wortbildung ───────────── */
const WORTB: AdjQ[] = [
  mk('A2', 'Das Gegenteil von «freundlich» ist ___.', 'unfreundlich', 'unfreundlich|nichtfreundlich|antifreundlich|missfreundlich', 'ضد freundlich.', 'un- = برعکس.'),
  mk('A2', 'Sie hat keine Arbeit. Sie ist ___.', 'arbeitslos', 'arbeitslos|arbeitsfrei|arbeitslich|arbeitsig', 'او بیکار است.', '-los = بدون.'),
  mk('A2', 'Heute scheint die Sonne. Es ist ___.', 'sonnig', 'sonnig|sonnlich|sonnisch|sonnbar', 'امروز آفتابی است.', '-ig از اسم.'),
  mk('A2', 'Er hat Hunger. Er ist ___.', 'hungrig', 'hungrig|hungerlich|hungersam|hungerig', 'او گرسنه است.', 'Hunger ← hungrig.'),
  mk('A2', 'Das ist nicht möglich. Das ist ___.', 'unmöglich', 'unmöglich|nichtmöglich|missmöglich|antimöglich', 'غیرممکن است.', 'un- = برعکس.'),
  mk('A2', 'Er hat viel Glück. Er ist ___.', 'glücklich', 'glücklich|glückig|glückisch|glücklos', 'او خوشحال/خوش‌شانس است.', 'Glück ← glücklich.'),
  mk('B1', 'Man kann dieses Wasser trinken. Es ist ___.', 'trinkbar', 'trinkbar|trinkfähig|trinklich|trinksam', 'این آب آشامیدنی است.', '-bar = قابل.'),
  mk('B1', 'Er spart gern Geld. Er ist ___.', 'sparsam', 'sparsam|sparbar|sparhaft|sparlich', 'او صرفه‌جوست.', '-sam.'),
  mk('B1', 'Das Getränk enthält keinen Zucker. Es ist ___.', 'zuckerfrei', 'zuckerfrei|zuckerlos|zuckerbar|zuckersam', 'نوشیدنی بدون شکر است.', '-frei = بدون.'),
  mk('B1', 'Er hat viel Erfolg. Er ist sehr ___.', 'erfolgreich', 'erfolgreich|erfolgsam|erfolgvoll|erfolglich', 'او بسیار موفق است.', '-reich = پُر از.'),
  mk('B1', 'Das hat keinen Sinn. Das ist ___.', 'sinnlos', 'sinnlos|sinnvoll|sinnig|sinnhaft', 'بی‌معنی است.', '-los = بدون.'),
  mk('B1', 'Man kann das essen. Das ist ___.', 'essbar', 'essbar|essfähig|esslich|esshaft', 'خوراکی است.', '-bar.'),
  mk('B1', 'Der Text enthält viele Fehler. Er ist ___.', 'fehlerhaft', 'fehlerhaft|fehlerlos|fehlerfrei|fehlervoll', 'متن پر از خطاست.', '-haft.'),
  mk('B2', 'Er kann gut lernen. Er ist sehr ___.', 'lernfähig', 'lernfähig|lernwürdig|lernbar|lernwert', 'او یادگیرنده است.', '-fähig = توانا.'),
  mk('B2', 'Man sollte den Film sehen. Er ist ___.', 'sehenswert', 'sehenswert|sehenswürdig|sehbar|sehfähig', 'فیلم ارزش دیدن دارد.', '-wert.'),
  mk('B2', 'Man kann ihm glauben. Er ist ___.', 'glaubwürdig', 'glaubwürdig|glaubhaft|gläubig|glaublich', 'او قابل‌اعتماد است.', '-würdig برای شخص.'),
  mk('B2', 'Er achtet auf die Umwelt. Er ist ___.', 'umweltbewusst', 'umweltbewusst|umweltfähig|umweltwert|umweltlos', 'او به محیط‌زیست اهمیت می‌دهد.', '-bewusst.'),
  mk('B2', 'Sie braucht Hilfe. Sie ist ___.', 'hilfsbedürftig', 'hilfsbedürftig|hilfsbereit|hilfsreich|hilfsfähig', 'او نیازمند کمک است.', '-bedürftig.'),
  mk('B2', 'Er trainiert jeden Tag. Er trainiert ___.', 'regelmäßig', 'regelmäßig|regelhaft|regellos|regelwert', 'او منظم تمرین می‌کند.', '-mäßig.'),
  mk('B2', 'Das Produkt schont die Umwelt. Es ist ___.', 'umweltfreundlich', 'umweltfreundlich|umweltsam|umweltbar|umweltisch', 'محصول دوستدار محیط‌زیست است.', '-freundlich.'),
  mk('B2', 'Die Arbeit kostet viel Zeit. Sie ist ___.', 'zeitintensiv', 'zeitintensiv|zeitfähig|zeitwert|zeitbar', 'کار زمان‌بر است.', '-intensiv.'),
  mk('C1', 'Er ist gegen Autorität. Er ist ___.', 'antiautoritär', 'antiautoritär|unautoritär|hyperautoritär|semiautoritär', 'او ضد اقتدارگراست.', 'anti- = ضد.'),
  mk('C1', 'Aus mehreren Kulturen: ___.', 'multikulturell', 'multikulturell|mehrkulturlich|vielkulturisch|polykulturisch', 'چندفرهنگی.', 'multi- + -ell.'),
  mk('C1', 'Zwischen Kulturen: ___.', 'interkulturell', 'interkulturell|zwischenkulturlich|transkulturlich|intrakulturell', 'بین‌فرهنگی.', 'inter- = میان.'),
  mk('C1', 'Das Team besteht aus ___qualifizierten Fachleuten.', 'hoch', 'hoch|höher|hohe|höchst', 'تیم از متخصصان بسیار ماهر است.', 'hochqualifiziert.'),
  mk('C1', 'Die Sitzung ist ___öffentlich.', 'nicht', 'nicht|un|anti|miss', 'جلسه غیرعلنی است.', 'nichtöffentlich.', 'un'),
  mk('C1', 'Die Entscheidung hat ___reichende Folgen.', 'weit', 'weit|breit|lang|hoch', 'تصمیم پیامدهای گسترده دارد.', 'weitreichend.'),
  mk('C2', 'Sie ist sehr, sehr reich: ___reich.', 'stein', 'stein|sand|holz|wasser', 'ثروتمند بی‌حساب.', 'steinreich.'),
  mk('C2', 'Das Wasser ist sehr, sehr kalt: ___kalt.', 'eis', 'eis|schnee|wasser|frost', 'آب یخ‌زده است.', 'eiskalt.'),
  mk('C2', 'Er ist sehr, sehr müde: ___müde.', 'hunde', 'hunde|katzen|bären|vogel', 'او کوفته است.', 'hundemüde.'),
  mk('C2', 'Das ist ganz einfach: ___leicht.', 'kinder', 'kinder|mann|frau|hand', 'خیلی آسان است.', 'kinderleicht.'),
  mk('C2', 'Du benimmst dich wie ein Kleinkind – das ist ___.', 'kindisch', 'kindisch|kindlich|kindhaft|kindig', 'تو بچگانه رفتار می‌کنی (منفی).', 'kindisch = منفی.'),
  mk('C2', 'Die Zuschauer klatschten mit ___er Freude. (positiv, wie Kinder)', 'kindlicher', 'kindlicher|kindischer|kindiger|kinderlicher', 'تماشاگران با شادی کودکانه کف زدند.', 'kindlich = مثبت.'),
  mk('C2', 'Der Zeuge wirkt sehr ___. (Man vertraut ihm.)', 'glaubwürdig', 'glaubwürdig|glaubhaft|gläubig|glaublich', 'شاهد قابل‌اعتماد به نظر می‌رسد.', 'glaubwürdig = شخص.'),
];

/* ───────────── ۸) Adverb & Gradpartikeln ───────────── */
const ADV: AdjQ[] = [
  mk('A1', 'Das Essen ist ___ gut.', 'sehr', 'sehr|viele|mehr|vielen', 'غذا خیلی خوب است.', 'sehr + صفت.'),
  mk('A1', 'Sie singt ___. (gut)', 'gut', 'gut|gute|guten|gutes', 'او خوب می‌خواند.', 'قید = صفت بدون پایانه.'),
  mk('A1', 'Der Kaffee ist ___ heiß. Ich kann ihn nicht trinken.', 'zu', 'zu|sehr|viel|gern', 'قهوه زیادی داغ است.', 'zu = بیش‌ازحد.'),
  mk('A1', 'Ich esse ___ Fisch. (Ich mag Fisch.)', 'gern', 'gern|gut|sehr|viel', 'من ماهی دوست دارم.', 'gern + فعل.'),
  mk('A2', 'Ich finde den Film ___ besser als das Buch.', 'viel', 'viel|sehr|zu|ganz', 'فیلم را خیلی بهتر از کتاب می‌دانم.', 'viel + Komparativ.'),
  mk('A2', 'Das ist nicht gut ___.', 'genug', 'genug|ganz|viel|zu', 'این به اندازهٔ کافی خوب نیست.', 'genug بعد از صفت.'),
  mk('A2', 'Der Test war nicht sehr leicht, er war ___ schwer.', 'ziemlich', 'ziemlich|genug|viele|lieber', 'امتحان نسبتاً سخت بود.', 'ziemlich = نسبتاً.'),
  mk('A2', 'Ich habe ___ keine Zeit.', 'gar', 'gar|ganz|sehr|viel', 'اصلاً وقت ندارم.', 'gar kein = هیچ.'),
  mk('A2', 'Du sprichst schon ___ gut Deutsch.', 'ganz', 'ganz|genug|viel|zu', 'تو الان آلمانی را نسبتاً خوب صحبت می‌کنی.', 'ganz gut.'),
  mk('B1', 'Es ist ___ kalt, um draußen zu sitzen.', 'zu', 'zu|sehr|so|genug', 'آن‌قدر سرد است که نمی‌شود بیرون نشست.', 'zu … um … zu.'),
  mk('B1', 'Er ist alt ___, um allein zu reisen.', 'genug', 'genug|zu|sehr|so', 'او به‌اندازهٔ کافی بزرگ است.', 'genug … um … zu.'),
  mk('B1', 'Es war so heiß, ___ wir nicht schlafen konnten.', 'dass', 'dass|um|damit|ob', 'آن‌قدر گرم بود که نتوانستیم بخوابیم.', 'so … dass.'),
  mk('B1', 'Das Konzert war ___ fantastisch. (100 %)', 'absolut', 'absolut|ziemlich|kaum|ein bisschen', 'کنسرت کاملاً عالی بود.', 'absolut = تماماً.'),
  mk('B1', 'Mein Zimmer ist ___ groß. (nicht groß, nicht klein)', 'relativ', 'relativ|zu|viele|genug', 'اتاقم نسبتاً بزرگ است.', 'relativ.'),
  mk('B1', 'Er hat ___ nichts gegessen.', 'überhaupt', 'überhaupt|sehr|viel|zu', 'او اصلاً چیزی نخورد.', 'überhaupt nichts.'),
  mk('B2', 'Das Konzert war ___ beeindruckend. (gehoben: sehr)', 'äußerst', 'äußerst|kaum|einigermaßen|halbwegs', 'کنسرت فوق‌العاده تأثیرگذار بود.', 'äußerst = بسیار.'),
  mk('B2', 'Der Plan ist ___ realistisch. (ein wenig)', 'halbwegs', 'halbwegs|äußerst|höchst|überaus', 'نقشه تا حدی واقع‌بینانه است.', 'halbwegs = تا حدی.'),
  mk('B2', '___ hat niemand sich verletzt. (zum Glück)', 'Glücklicherweise', 'Glücklicherweise|Normalerweise|Möglicherweise|Teilweise', 'خوشبختانه کسی آسیب ندید.', '-erweise = نظر گوینده.'),
  mk('B2', 'Der Unterschied ist ___ erkennbar. (fast nicht)', 'kaum', 'kaum|durchaus|äußerst|höchst', 'تفاوت به‌سختی دیده می‌شود.', 'kaum = به‌ندرت.'),
  mk('B2', 'Das ist ___ möglich. (ja, sicher)', 'durchaus', 'durchaus|keineswegs|kaum|nirgends', 'کاملاً ممکن است.', 'durchaus.'),
  mk('B2', 'Das ist ___ ein Problem. (überhaupt nicht)', 'keineswegs', 'keineswegs|durchaus|ziemlich|beinahe', 'اصلاً مشکل نیست.', 'keineswegs.', 'keinesfalls'),
  mk('C1', 'Die Lage ist ___ besser als gestern.', 'wesentlich', 'wesentlich|sehr|höchst|äußerst', 'وضع خیلی بهتر از دیروز است.', 'wesentlich + Komparativ.'),
  mk('C1', 'Das war ___ übertrieben. (fast)', 'geradezu', 'geradezu|kaum|bedingt|jedenfalls', 'تقریباً اغراق‌آمیز بود.', 'geradezu.'),
  mk('C1', 'Das ist nicht ___ billig. (ironisch: eher teuer)', 'eben', 'eben|sehr|gar|wenig', 'ارزان که نیست.', 'nicht eben + صفت.'),
  mk('C1', 'Diese Frage ist ___ unwichtig. (= ziemlich wichtig)', 'nicht', 'nicht|sehr|ganz|so', 'این پرسش بی‌اهمیت نیست.', 'Litotes: nicht unwichtig.'),
  mk('C1', 'Das ist ___ zu früh. (viel zu)', 'allzu', 'allzu|alles|allein|allgemein', 'خیلی زیاد زود است.', 'allzu = بسیار زیاد.'),
  mk('C1', 'Er hat ___ Weitem nicht so viel Erfahrung.', 'bei', 'bei|mit|von|zu', 'او به‌هیچ‌وجه این‌قدر تجربه ندارد.', 'bei Weitem nicht.'),
  mk('C2', '___ hat er seine Fehler nie zugegeben. (typisch für ihn)', 'Bezeichnenderweise', 'Bezeichnenderweise|Ausnahmsweise|Notgedrungen|Normalerweise', 'جالب اینکه اشتباهاتش را هیچ‌وقت نپذیرفت.', '-erweise.'),
  mk('C2', 'Die Preise sind ___ günstig. (im Vergleich)', 'vergleichsweise', 'vergleichsweise|beispielsweise|teilweise|normalerweise', 'قیمت‌ها نسبتاً ارزان‌اند.', 'vergleichsweise.'),
  mk('C2', 'Das Wetter wird ___ schlechter. (immer mehr)', 'zusehends', 'zusehends|zusammen|zugleich|zuvor', 'هوا کم‌کم بدتر می‌شود.', 'zusehends.'),
  mk('C2', 'Er ist ___ besser als sie. (um vieles)', 'ungleich', 'ungleich|unwahr|ungern|unlängst', 'او بسیار بهتر از اوست.', 'ungleich + Komparativ.'),
  mk('C2', 'Die Lage ist ___ schwierig. (immer schwieriger)', 'zunehmend', 'zunehmend|zunehmende|zugenommen|zunimmt', 'وضعیت روزبه‌روز دشوارتر است.', 'zunehmend.'),
  mk('C2', '___ blieb ihm keine andere Wahl. (aus Zwang)', 'Notgedrungen', 'Notgedrungen|Ausnahmsweise|Bezeichnenderweise|Teilweise', 'ناچار راه دیگری نداشت.', 'notgedrungen.'),
  mk('C2', 'Er kommt ___ zu spät. (manchmal)', 'mitunter', 'mitunter|mitnichten|miteinander|mittags', 'او گاهی دیر می‌آید.', 'mitunter = گاهی.'),
  mk('C2', 'Das ist ___ nicht der Fall. (keineswegs)', 'mitnichten', 'mitnichten|mitunter|miteinander|mittags', 'به‌هیچ‌وجه چنین نیست.', 'mitnichten.'),
];

/* ───────────── ۹) Zahladjektive ───────────── */
const ZAHL: AdjQ[] = [
  mk('A2', 'Ich habe ___ Freunde. (Plural, eine große Zahl)', 'viele', 'viele|viel|vieler|vielen', 'دوستان زیادی دارم.', 'viele + جمع.'),
  mk('A2', 'Ich habe nicht ___ Zeit.', 'viel', 'viel|viele|vielen|vieles', 'وقت زیادی ندارم.', 'viel + مفرد غیرقابل‌شمارش.'),
  mk('A2', 'Ich brauche noch ___ Geld.', 'mehr', 'mehr|mehre|mehrere|mehrer', 'پول بیشتری لازم دارم.', 'mehr بدون پایانه.'),
  mk('A2', '___ Kinder spielen draußen. (jedes Kind)', 'Alle', 'Alle|Alles|Allen|Aller', 'همهٔ بچه‌ها بیرون بازی می‌کنند.', 'alle + جمع.'),
  mk('A2', 'Ich trinke nur ___ Wasser. (nicht viel)', 'wenig', 'wenig|wenige|wenigen|weniges', 'فقط کم آب می‌نوشم.', 'wenig + مفرد.'),
  mk('B1', 'Ich habe viele ___ (nett) Kollegen.', 'nette', 'nette|netten|netter|nettes', 'همکاران مهربان زیادی دارم.', 'بعد از viele ← -e.'),
  mk('B1', 'Er hat einige ___ (alt) Bücher.', 'alte', 'alte|alten|alter|altes', 'او چند کتاب قدیمی دارد.', 'بعد از einige ← -e.'),
  mk('B1', 'Alle ___ (nett) Kollegen kamen.', 'netten', 'nette|netten|netter|nettes', 'همهٔ همکاران مهربان آمدند.', 'بعد از alle ← -en.'),
  mk('B1', 'Ich war mit mehreren ___ (alt) Freunden dort.', 'alten', 'alte|alten|alter|altes', 'با چند دوست قدیمی آنجا بودم.', 'Dativ جمع ← -en.'),
  mk('B1', 'Wir haben ein paar ___ (neu) Ideen.', 'neue', 'neue|neuen|neuer|neues', 'چند ایدهٔ جدید داریم.', 'ein paar ← -e.'),
  mk('B1', 'Beide ___ (klein) Kinder schlafen.', 'kleinen', 'kleine|kleinen|kleiner|kleines', 'هر دو بچهٔ کوچک خوابیده‌اند.', 'beide ← -en.'),
  mk('B1', 'Es gibt wenige ___ (gut) Restaurants hier.', 'gute', 'gute|guten|guter|gutes', 'اینجا رستوران خوب کم است.', 'wenige ← -e.'),
  mk('B2', 'Zahlreiche ___ (bekannt) Künstler waren da.', 'bekannte', 'bekannte|bekannten|bekannter|bekanntes', 'هنرمندان مشهور بسیاری آنجا بودند.', 'zahlreiche ← -e.'),
  mk('B2', 'Verschiedene ___ (interessant) Projekte laufen.', 'interessante', 'interessante|interessanten|interessanter|interessantes', 'چند پروژهٔ جالب در حال اجراست.', 'verschiedene ← -e.'),
  mk('B2', 'Die Meinung vieler ___ (jung) Menschen ist wichtig.', 'junger', 'junge|jungen|junger|jungem', 'نظر بسیاری از جوانان مهم است.', 'Genitiv جمع ← -er.'),
  mk('B2', 'Mit einigen ___ (wichtig) Kunden sprach er.', 'wichtigen', 'wichtige|wichtigen|wichtiger|wichtigem', 'او با چند مشتری مهم صحبت کرد.', 'Dativ جمع ← -en.'),
  mk('B2', 'Sämtliche ___ (alt) Unterlagen wurden vernichtet.', 'alten', 'alte|alten|alter|altes', 'همهٔ مدارک قدیمی نابود شد.', 'sämtliche معمولاً مثل alle.', 'alte'),
  mk('B2', 'Manche ___ (jung) Leute lesen kaum Zeitung.', 'junge', 'junge|jungen|junger|jungem', 'بعضی جوان‌ها تقریباً روزنامه نمی‌خوانند.', 'manche ← -e.'),
  mk('C1', 'In den ___ (nächst) Tagen regnet es.', 'nächsten', 'nächste|nächsten|nächster|nächstes', 'در روزهای آینده باران می‌بارد.', 'Dativ جمع ← -en.'),
  mk('C1', 'Das waren die ___ (letzt) zwei Jahre.', 'letzten', 'letzte|letzten|letzter|letztes', 'این دو سال آخر بود.', 'ترتیبی قبل از اصلی.'),
  mk('C1', 'Jeder ___ (neu) Mitarbeiter bekommt einen Laptop.', 'neue', 'neue|neuen|neuer|neues', 'هر کارمند جدید لپ‌تاپ می‌گیرد.', 'jeder + Nominativ ← -e.'),
  mk('C1', 'Es gibt ___ Möglichkeiten. (zwei verschiedene Arten)', 'zweierlei', 'zweierlei|zweifach|zweimal|zweite', 'دو نوع امکان وجود دارد.', '-erlei.'),
  mk('C1', 'Das ist ein ___ (halb) Jahr her.', 'halbes', 'halbes|halbe|halben|halber', 'نیم سال پیش بود.', 'ein + خنثی ← -es.'),
  mk('C2', 'Eine Reihe ___ (wichtig) Argumente spricht dafür.', 'wichtiger', 'wichtiger|wichtige|wichtigen|wichtiges', 'مجموعه‌ای از دلایل مهم موافق آن است.', 'Genitiv جمع ← -er.', 'wichtige'),
  mk('C2', 'Eine Vielzahl ___ (interessant) Beispiele wurde genannt.', 'interessanter', 'interessanter|interessante|interessanten|interessantes', 'تعداد زیادی مثال جالب ذکر شد.', 'Genitiv جمع ← -er.', 'interessante'),
  mk('C2', 'Die Namen aller ___ (bekannt) Schauspieler standen auf der Liste.', 'bekannten', 'bekannten|bekannte|bekannter|bekanntes', 'نام همهٔ بازیگران مشهور در فهرست بود.', 'aller ← -en.'),
  mk('C2', 'Wir sprachen mit zahllosen ___ (jung) Leuten.', 'jungen', 'jungen|junge|junger|jungem', 'با بی‌شمار جوان صحبت کردیم.', 'Dativ جمع ← -en.'),
  mk('C2', 'Das Ergebnis vieler ___ (lang) Jahre', 'langer', 'langer|lange|langen|langem', 'نتیجهٔ سال‌های طولانی', 'Genitiv جمع ← -er.'),
  mk('C2', 'Die Mehrheit der ___ (befragt) stimmte zu.', 'Befragten', 'Befragten|Befragte|Befragter|Befragtes', 'اکثریت پرسش‌شوندگان موافق بودند.', 'Genitiv جمع ← -en.'),
];

export const ADJ_BANK: Record<AdjTopicId, AdjQ[]> = {
  deklin: DEKLIN, steig: STEIG, partiz: PARTIZ, praep: PRAEP, kasus: KASUS, nomin: NOMIN, wortb: WORTB, adv: ADV, zahl: ZAHL,
};

/* ═════════════════════ تولیدکنندهٔ بی‌پایانِ پایانه‌ها (Deklination A1–B1) ═════════════════════ */

const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const shuf = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

type G = 'm' | 'f' | 'n';
interface Noun { sg: string; g: G; pl: string; plDat: string; gen: string; fa: string; person?: boolean }
const NOUNS: Noun[] = [
  { sg: 'Mann', g: 'm', pl: 'Männer', plDat: 'Männern', gen: 'Mannes', fa: 'مرد', person: true },
  { sg: 'Hund', g: 'm', pl: 'Hunde', plDat: 'Hunden', gen: 'Hundes', fa: 'سگ' },
  { sg: 'Tisch', g: 'm', pl: 'Tische', plDat: 'Tischen', gen: 'Tisches', fa: 'میز' },
  { sg: 'Lehrer', g: 'm', pl: 'Lehrer', plDat: 'Lehrern', gen: 'Lehrers', fa: 'معلم', person: true },
  { sg: 'Freund', g: 'm', pl: 'Freunde', plDat: 'Freunden', gen: 'Freundes', fa: 'دوست', person: true },
  { sg: 'Frau', g: 'f', pl: 'Frauen', plDat: 'Frauen', gen: 'Frau', fa: 'زن', person: true },
  { sg: 'Tasche', g: 'f', pl: 'Taschen', plDat: 'Taschen', gen: 'Tasche', fa: 'کیف' },
  { sg: 'Lehrerin', g: 'f', pl: 'Lehrerinnen', plDat: 'Lehrerinnen', gen: 'Lehrerin', fa: 'معلم (زن)', person: true },
  { sg: 'Jacke', g: 'f', pl: 'Jacken', plDat: 'Jacken', gen: 'Jacke', fa: 'ژاکت' },
  { sg: 'Kind', g: 'n', pl: 'Kinder', plDat: 'Kindern', gen: 'Kindes', fa: 'کودک', person: true },
  { sg: 'Auto', g: 'n', pl: 'Autos', plDat: 'Autos', gen: 'Autos', fa: 'ماشین' },
  { sg: 'Haus', g: 'n', pl: 'Häuser', plDat: 'Häusern', gen: 'Hauses', fa: 'خانه' },
  { sg: 'Buch', g: 'n', pl: 'Bücher', plDat: 'Büchern', gen: 'Buches', fa: 'کتاب' },
  { sg: 'Fahrrad', g: 'n', pl: 'Fahrräder', plDat: 'Fahrrädern', gen: 'Fahrrads', fa: 'دوچرخه' },
];
/** نام‌های غیرقابل‌شمارش (بدون آرتیکل در مفرد) */
const MASS: Noun[] = [
  { sg: 'Kaffee', g: 'm', pl: 'Kaffee', plDat: 'Kaffee', gen: 'Kaffees', fa: 'قهوه' },
  { sg: 'Tee', g: 'm', pl: 'Tee', plDat: 'Tee', gen: 'Tees', fa: 'چای' },
  { sg: 'Saft', g: 'm', pl: 'Säfte', plDat: 'Säften', gen: 'Saftes', fa: 'آبمیوه' },
  { sg: 'Milch', g: 'f', pl: 'Milch', plDat: 'Milch', gen: 'Milch', fa: 'شیر' },
  { sg: 'Suppe', g: 'f', pl: 'Suppen', plDat: 'Suppen', gen: 'Suppe', fa: 'سوپ' },
  { sg: 'Wasser', g: 'n', pl: 'Wasser', plDat: 'Wassern', gen: 'Wassers', fa: 'آب' },
  { sg: 'Brot', g: 'n', pl: 'Brote', plDat: 'Broten', gen: 'Brotes', fa: 'نان' },
  { sg: 'Obst', g: 'n', pl: 'Obst', plDat: 'Obst', gen: 'Obstes', fa: 'میوه' },
];
interface Adj { de: string; fa: string; stem?: string }
const ADJS: Adj[] = [
  { de: 'klein', fa: 'کوچک' }, { de: 'groß', fa: 'بزرگ' }, { de: 'neu', fa: 'نو' }, { de: 'alt', fa: 'قدیمی/پیر' },
  { de: 'schön', fa: 'زیبا' }, { de: 'gut', fa: 'خوب' }, { de: 'interessant', fa: 'جالب' }, { de: 'modern', fa: 'مدرن' },
  { de: 'billig', fa: 'ارزان' }, { de: 'berühmt', fa: 'مشهور' },
];
const MASS_ADJS: Adj[] = [
  { de: 'kalt', fa: 'سرد' }, { de: 'heiß', fa: 'داغ' }, { de: 'frisch', fa: 'تازه' }, { de: 'stark', fa: 'قوی' },
  { de: 'gut', fa: 'خوب' }, { de: 'lecker', fa: 'خوشمزه' }, { de: 'warm', fa: 'گرم' },
];

const CASE_FA: Record<string, string> = { nom: 'Nominativ (فاعلی)', akk: 'Akkusativ (مفعولی «را»)', dat: 'Dativ (مفعول غیرمستقیم)', gen: 'Genitiv (مالکیت)' };
const G_FA: Record<string, string> = { m: 'مذکر', f: 'مؤنث', n: 'خنثی', pl: 'جمع' };

const DEF: Record<string, Record<string, string>> = {
  nom: { m: 'der', f: 'die', n: 'das', pl: 'die' }, akk: { m: 'den', f: 'die', n: 'das', pl: 'die' },
  dat: { m: 'dem', f: 'der', n: 'dem', pl: 'den' }, gen: { m: 'des', f: 'der', n: 'des', pl: 'der' },
};
const INDEF: Record<string, Record<string, string>> = {
  nom: { m: 'ein', f: 'eine', n: 'ein', pl: 'meine' }, akk: { m: 'einen', f: 'eine', n: 'ein', pl: 'meine' },
  dat: { m: 'einem', f: 'einer', n: 'einem', pl: 'meinen' }, gen: { m: 'eines', f: 'einer', n: 'eines', pl: 'meiner' },
};
const END_WEAK: Record<string, Record<string, string>> = {
  nom: { m: 'e', f: 'e', n: 'e', pl: 'en' }, akk: { m: 'en', f: 'e', n: 'e', pl: 'en' },
  dat: { m: 'en', f: 'en', n: 'en', pl: 'en' }, gen: { m: 'en', f: 'en', n: 'en', pl: 'en' },
};
const END_MIXED: Record<string, Record<string, string>> = {
  nom: { m: 'er', f: 'e', n: 'es', pl: 'en' }, akk: { m: 'en', f: 'e', n: 'es', pl: 'en' },
  dat: { m: 'en', f: 'en', n: 'en', pl: 'en' }, gen: { m: 'en', f: 'en', n: 'en', pl: 'en' },
};
const END_STRONG: Record<string, Record<string, string>> = {
  nom: { m: 'er', f: 'e', n: 'es', pl: 'e' }, akk: { m: 'en', f: 'e', n: 'es', pl: 'e' },
  dat: { m: 'em', f: 'er', n: 'em', pl: 'en' }, gen: { m: 'en', f: 'er', n: 'en', pl: 'er' },
};
const nounForm = (n: Noun, c: string, plural: boolean): string => {
  if (plural) return c === 'dat' ? n.plDat : n.pl;
  return c === 'gen' ? n.gen : n.sg;
};
const wrongEnds = (right: string, pool: string[]): string[] => shuf(pool.filter(e => e !== right)).slice(0, 3);

type Grp = 'def' | 'indef' | 'null';
const frame = (c: string, art: string, adj: string, noun: string, plural: boolean): string => {
  const phrase = `${art ? art + ' ' : ''}${adj} ${noun}`;
  if (c === 'nom') return `Da ${plural ? 'sind' : 'ist'} ${phrase}.`;
  if (c === 'akk') return `Ich sehe ${phrase}.`;
  if (c === 'dat') return `Er erzählt von ${phrase}.`;
  return `Das ist der Name ${phrase}.`;
};

/** یک سؤال پایانه با قاعدهٔ تضمین‌شده درست */
export function genDeklinQ(level: Lvl): AdjQ {
  const lv = level === 'A1' ? 0 : level === 'A2' ? 1 : 2;
  let grp: Grp; let c: string;
  if (lv === 0) { grp = 'indef'; c = pick(['nom', 'akk']); }
  else if (lv === 1) { grp = pick<Grp>(['def', 'def', 'indef']); c = grp === 'indef' ? 'dat' : pick(['nom', 'akk', 'dat']); }
  else { grp = pick<Grp>(['null', 'null', 'def', 'indef']); c = grp === 'null' ? pick(['nom', 'akk', 'dat', 'gen']) : pick(['gen', 'dat']); }

  let gen: G | 'pl';
  const plural = (grp === 'null' && c === 'gen') ? true : grp === 'null' ? Math.random() < 0.4 : Math.random() < 0.25;
  const noun = grp === 'null' && !plural ? pick(MASS) : pick(NOUNS);
  gen = plural ? 'pl' : noun.g;
  if (grp === 'indef' && lv === 0 && gen === 'pl') gen = noun.g;
  const isPl = gen === 'pl';
  const adj = grp === 'null' && !isPl && MASS.includes(noun) ? pick(MASS_ADJS) : pick(ADJS);
  const art = grp === 'def' ? DEF[c][gen] : grp === 'indef' ? INDEF[c][gen] : '';
  const endTab = grp === 'def' ? END_WEAK : grp === 'indef' ? END_MIXED : END_STRONG;
  const end = endTab[c][gen];
  const answer = adj.de + end;
  const pool = ['e', 'en', 'er', 'es', 'em'];
  const opts = shuf([answer, ...wrongEnds(end, pool).map(e => adj.de + e)]);
  const nForm = nounForm(noun, c, isPl);
  const grpFa = grp === 'def' ? 'بعد از آرتیکل معین (der/die/das)' : grp === 'indef' ? 'بعد از ein-Wort (ein/mein/kein)' : 'بدون آرتیکل';
  return {
    id: `g${++_n}_${Math.random().toString(36).slice(2, 6)}`, level,
    prompt: frame(c, art, `___ (${adj.de})`, nForm, isPl),
    answer, opts,
    fa: `${adj.de} = ${adj.fa} • ${noun.sg} = ${noun.fa}`,
    rule: `${CASE_FA[c]} • ${G_FA[gen]} • ${grpFa} ← پایانهٔ -${end}`,
    hint: `${CASE_FA[c].split(' ')[0]} / ${G_FA[gen]}`,
  };
}

/* ═════════════════════ تولیدکنندهٔ درجه‌ها (Steigerung A1–B1) ═════════════════════ */
interface Steig { pos: string; comp: string; sup: string; fa: string; lv: Lvl }
const STEIG_TABLE: Steig[] = [
  { pos: 'klein', comp: 'kleiner', sup: 'kleinsten', fa: 'کوچک', lv: 'A1' }, { pos: 'schnell', comp: 'schneller', sup: 'schnellsten', fa: 'سریع', lv: 'A1' },
  { pos: 'billig', comp: 'billiger', sup: 'billigsten', fa: 'ارزان', lv: 'A1' }, { pos: 'schön', comp: 'schöner', sup: 'schönsten', fa: 'زیبا', lv: 'A1' },
  { pos: 'neu', comp: 'neuer', sup: 'neuesten', fa: 'نو', lv: 'A1' }, { pos: 'langsam', comp: 'langsamer', sup: 'langsamsten', fa: 'آهسته', lv: 'A1' },
  { pos: 'gut', comp: 'besser', sup: 'besten', fa: 'خوب', lv: 'A1' }, { pos: 'viel', comp: 'mehr', sup: 'meisten', fa: 'زیاد', lv: 'A1' },
  { pos: 'gern', comp: 'lieber', sup: 'liebsten', fa: 'با میل', lv: 'A1' },
  { pos: 'alt', comp: 'älter', sup: 'ältesten', fa: 'پیر', lv: 'A2' }, { pos: 'jung', comp: 'jünger', sup: 'jüngsten', fa: 'جوان', lv: 'A2' },
  { pos: 'groß', comp: 'größer', sup: 'größten', fa: 'بزرگ', lv: 'A2' }, { pos: 'kalt', comp: 'kälter', sup: 'kältesten', fa: 'سرد', lv: 'A2' },
  { pos: 'warm', comp: 'wärmer', sup: 'wärmsten', fa: 'گرم', lv: 'A2' }, { pos: 'lang', comp: 'länger', sup: 'längsten', fa: 'بلند/طولانی', lv: 'A2' },
  { pos: 'kurz', comp: 'kürzer', sup: 'kürzesten', fa: 'کوتاه', lv: 'A2' }, { pos: 'stark', comp: 'stärker', sup: 'stärksten', fa: 'قوی', lv: 'A2' },
  { pos: 'hoch', comp: 'höher', sup: 'höchsten', fa: 'بلند', lv: 'A2' }, { pos: 'nah', comp: 'näher', sup: 'nächsten', fa: 'نزدیک', lv: 'A2' },
  { pos: 'klug', comp: 'klüger', sup: 'klügsten', fa: 'باهوش', lv: 'A2' }, { pos: 'arm', comp: 'ärmer', sup: 'ärmsten', fa: 'فقیر', lv: 'A2' },
  { pos: 'heiß', comp: 'heißer', sup: 'heißesten', fa: 'داغ', lv: 'B1' }, { pos: 'leicht', comp: 'leichter', sup: 'leichtesten', fa: 'آسان/سبک', lv: 'B1' },
  { pos: 'frisch', comp: 'frischer', sup: 'frischesten', fa: 'تازه', lv: 'B1' }, { pos: 'nett', comp: 'netter', sup: 'nettesten', fa: 'مهربان', lv: 'B1' },
  { pos: 'bunt', comp: 'bunter', sup: 'buntesten', fa: 'رنگارنگ', lv: 'B1' }, { pos: 'dunkel', comp: 'dunkler', sup: 'dunkelsten', fa: 'تاریک', lv: 'B1' },
  { pos: 'teuer', comp: 'teurer', sup: 'teuersten', fa: 'گران', lv: 'B1' }, { pos: 'müde', comp: 'müder', sup: 'müdesten', fa: 'خسته', lv: 'B1' },
  { pos: 'leise', comp: 'leiser', sup: 'leisesten', fa: 'آرام/بی‌صدا', lv: 'B1' }, { pos: 'flexibel', comp: 'flexibler', sup: 'flexibelsten', fa: 'منعطف', lv: 'B1' },
  { pos: 'gesund', comp: 'gesünder', sup: 'gesündesten', fa: 'سالم', lv: 'B1' }, { pos: 'süß', comp: 'süßer', sup: 'süßesten', fa: 'شیرین', lv: 'B1' },
];
const mutate = (w: string): string => {
  const alt = [w.slice(0, -1), w + 'e', w + 'er', w.replace('ä', 'a')].filter(x => x && x !== w);
  return pick(alt);
};
export function genSteigQ(level: Lvl): AdjQ {
  const lvOrder = ['A1', 'A2', 'B1'];
  const maxIdx = Math.min(2, Math.max(0, lvOrder.indexOf(level)));
  const pool = STEIG_TABLE.filter(s => lvOrder.indexOf(s.lv) <= maxIdx && (maxIdx === 0 || s.lv === level || Math.random() < 0.25));
  const s = pick(pool.length ? pool : STEIG_TABLE);
  const kind = pick(['comp', 'sup']);
  const frameC = pick([
    ['Das ist ___ ({p}) als das andere.', 'این از آن یکی {fa}تر است.'],
    ['Mein Bruder ist ___ ({p}) als ich.', 'برادرم از من {fa}تر است.'],
  ]);
  const prompt = kind === 'comp'
    ? (s.pos === 'viel' ? 'Ich habe ___ (viel) Arbeit als du.' : s.pos === 'gern' ? 'Ich trinke ___ (gern) Tee als Kaffee.' : frameC[0].replace('{p}', s.pos))
    : (s.pos === 'viel' ? 'Er arbeitet am ___ (viel).' : s.pos === 'gern' ? 'Ich esse am ___ (gern) Pizza.' : `Das ist am ___ (${s.pos}).`);
  const answer = kind === 'comp' ? s.comp : s.sup;
  const wrongs = new Set<string>();
  while (wrongs.size < 3) { const m = mutate(answer); if (m !== answer) wrongs.add(m); }
  return {
    id: `s${++_n}_${Math.random().toString(36).slice(2, 6)}`, level, prompt, answer,
    opts: shuf([answer, ...wrongs]),
    fa: `${s.pos} = ${s.fa}`,
    rule: `${s.pos} – ${s.comp} – am ${s.sup}`,
  };
}

/** ترکیب سؤال‌های بانک + تولیدی برای یک سطح */
export function buildSet(topic: AdjTopicId, levels: Lvl[], count: number): AdjQ[] {
  const bank = ADJ_BANK[topic].filter(q => levels.includes(q.level));
  const genAble = (topic === 'deklin' || topic === 'steig') && levels.some(l => ['A1', 'A2', 'B1'].includes(l));
  const out: AdjQ[] = [];
  const picked = shuf(bank);
  const bankPart = genAble ? Math.ceil(count / 2) : count;
  for (let i = 0; i < bankPart && i < picked.length; i++) out.push(picked[i]);
  const gl = levels.filter(l => ['A1', 'A2', 'B1'].includes(l));
  let guard = 0;
  while (genAble && out.length < count && gl.length && guard++ < count * 10) {
    const q = topic === 'deklin' ? genDeklinQ(pick(gl)) : genSteigQ(pick(gl));
    if (!out.some(o => o.prompt === q.prompt)) out.push(q);
  }
  // اگر هنوز کم بود، از بانک تکرار کن
  let k = bankPart;
  while (out.length < count && k < picked.length) out.push(picked[k++]);
  return shuf(out).slice(0, count);
}
