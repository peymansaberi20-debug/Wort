/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * satzBank.ts — بانک سؤال‌های آمادهٔ تمرین جمله‌سازی (آفلاین) + تولیدکنندهٔ بی‌پایان برای «فعل در جایگاه دوم (Inversion)»
 * هر سؤال: جملهٔ آلمانی با ___ ، پاسخ، گزینه‌ها، ترجمه و قاعده.
 */

import type { Lvl } from './konnektorenData';
import type { AdjQ } from './adjektivData';
import type { SatzTopicId } from './satzData';

let _n = 0;
const mk = (level: Lvl, prompt: string, answer: string, opts: string, fa: string, rule: string, alts?: string): AdjQ => ({
  id: `sz${++_n}`, level, prompt, answer, opts: opts ? opts.split('|') : undefined, fa, rule,
  alts: alts ? alts.split('|') : undefined,
});

/* ───────────── ۱) جملهٔ اصلی و پرسشی ───────────── */
const HAUPT: AdjQ[] = [
  mk('A1', 'Heute ___ ich ins Kino.', 'gehe', 'gehe|ich gehe|gehst|gehen', 'امروز به سینما می‌روم.', 'جایگاه اول قید ← فعل دوم، بعد فاعل.'),
  mk('A1', 'Morgen ___ wir nach Berlin.', 'fahren', 'fahren|wir fahren|fährt|fahrt', 'فردا به برلین می‌رویم.', 'Inversion: فعل قبل از فاعل.'),
  mk('A1', '___ du heute ins Kino?', 'Gehst', 'Gehst|Du gehst|Gehe|Gehen', 'امروز به سینما می‌روی؟', 'پرسش آری/نه با فعل شروع می‌شود.'),
  mk('A1', 'Wohin ___ du heute?', 'gehst', 'gehst|gehe|gehen|du gehst', 'امروز کجا می‌روی؟', 'W-Frage: کلمهٔ پرسشی + فعل + فاعل.'),
  mk('A1', 'Am Wochenende ___ ich meine Oma.', 'besuche', 'besuche|ich besuche|besuchen|besucht', 'آخر هفته مادربزرگم را ملاقات می‌کنم.', 'قید در جایگاه اول ← فعل دوم.'),
  mk('A1', '___ Sie Deutsch?', 'Sprechen', 'Sprechen|Sie sprechen|Sprecht|Sprichst', 'شما آلمانی صحبت می‌کنید؟', 'پرسش آری/نه: فعل اول.'),
  mk('A1', 'Wann ___ der Zug ab?', 'fährt', 'fährt|fahren|abfährt|fahrt', 'قطار کی حرکت می‌کند؟', 'فعل جدایی‌پذیر: ab آخر جمله.'),
  mk('A2', '___ bitte das Fenster zu!', 'Mach', 'Mach|Machst|Machen|Machte', 'لطفاً پنجره را ببند!', 'Imperativ du: ریشهٔ فعل بدون ضمیر.', 'Mache'),
  mk('A2', '___ Sie bitte leise!', 'Seien', 'Seien|Sind|Seid|Sei', 'لطفاً ساکت باشید!', 'Imperativ Sie از sein: Seien Sie.'),
  mk('A2', 'Warum ___ du so spät?', 'kommst', 'kommst|kommt|komme|kommen', 'چرا این‌قدر دیر می‌آیی؟', 'W-Frage + فعل صرف‌شده با du.'),
  mk('A2', 'Nach der Arbeit ___ wir Fußball.', 'spielen', 'spielen|wir spielen|spielt|spiele', 'بعد از کار فوتبال بازی می‌کنیم.', 'Inversion.'),
  mk('A2', '___ hast du gestern getroffen?', 'Wen', 'Wen|Wer|Wem|Wessen', 'دیروز چه کسی را دیدی؟', 'مفعول «را» ← wen (Akkusativ).'),
  mk('A2', '___ gehört das Buch?', 'Wem', 'Wem|Wen|Wer|Wessen', 'کتاب مال کیست؟', 'gehören + Dativ ← wem.'),
  mk('A2', '___ du bitte ruhig, Kinder! (ihr)', 'Seid', 'Seid|Sei|Seien|Sind', 'ساکت باشید، بچه‌ها!', 'Imperativ ihr از sein: Seid.'),
  mk('B1', 'Den Film ___ ich gestern gesehen.', 'habe', 'habe|ich habe|hat|haben', 'آن فیلم را دیروز دیدم.', 'مفعول در جایگاه اول ← فعل کمکی دوم.'),
  mk('B1', 'Im Sommer ___ wir nach Spanien gefahren.', 'sind', 'sind|wir sind|haben|waren', 'در تابستان به اسپانیا رفتیم.', 'fahren (حرکت) ← sein.'),
  mk('B1', 'Wegen des Regens ___ das Spiel ausgefallen.', 'ist', 'ist|das Spiel ist|hat|wird', 'به‌خاطر باران بازی لغو شد.', 'قید علت اول ← فعل کمکی دوم.'),
  mk('B1', 'Mit dem Fahrrad ___ er zur Arbeit.', 'fährt', 'fährt|er fährt|fahren|fahrt', 'او با دوچرخه سر کار می‌رود.', 'قید شیوه در جایگاه اول.'),
  mk('B1', 'Ich bin müde. Deshalb ___ ich früh ins Bett.', 'gehe', 'gehe|ich gehe|gehen|gehst', 'خسته‌ام. برای همین زود می‌خوابم.', 'بعد از deshalb: فعل + فاعل.'),
  mk('B1', 'Das Buch ___ ich dir morgen.', 'gebe', 'gebe|ich gebe|gibst|geben', 'کتاب را فردا به تو می‌دهم.', 'مفعول اول ← فعل دوم.'),
];

/* ───────────── ۲) چارچوب جمله ───────────── */
const KLAMMER: AdjQ[] = [
  mk('A1', 'Ich ___ heute nicht kommen.', 'kann', 'kann|kannst|können|könnt', 'امروز نمی‌توانم بیایم.', 'فعل وجهی دوم، مصدر آخر.'),
  mk('A1', 'Wir möchten eine Pizza ___.', 'bestellen', 'bestellen|bestellt|zu bestellen|bestelle', 'می‌خواهیم یک پیتزا سفارش دهیم.', 'بعد از فعل وجهی: مصدر بدون zu.'),
  mk('A1', 'Er möchte gern Fußball ___.', 'spielen', 'spielen|spielt|gespielt|zu spielen', 'او دوست دارد فوتبال بازی کند.', 'فعل وجهی + مصدر.'),
  mk('A1', 'Ich ___ jeden Tag um sechs auf.', 'stehe', 'stehe|aufstehe|stehen|stehst', 'هر روز ساعت شش بلند می‌شوم.', 'جدایی‌پذیر: ریشه دوم، پیشوند آخر.'),
  mk('A1', 'Der Zug fährt um 8 Uhr ___.', 'ab', 'ab|an|auf|zu', 'قطار ساعت هشت حرکت می‌کند.', 'پیشوند abfahren آخر جمله.'),
  mk('A1', 'Wir ___ morgen nach Berlin fahren.', 'werden', 'werden|wird|wurden|werdet', 'فردا به برلین خواهیم رفت.', 'Futur: werden + مصدر آخر.'),
  mk('A2', 'Ich habe gestern Fußball ___.', 'gespielt', 'gespielt|spielen|gespielen|spielt', 'دیروز فوتبال بازی کردم.', 'Perfekt: haben + Partizip II آخر.'),
  mk('A2', 'Er ist nach Berlin ___.', 'gefahren', 'gefahren|gefahrt|fahren|gefahrene', 'او به برلین رفته است.', 'fahren ← gefahren (بی‌قاعده).'),
  mk('A2', 'Sie hat das Buch schon ___.', 'gelesen', 'gelesen|gelest|lesen|gelas', 'او کتاب را قبلاً خوانده است.', 'lesen ← gelesen.'),
  mk('A2', 'Wir haben das Museum ___.', 'besucht', 'besucht|gebesucht|besuchen|besuche', 'از موزه بازدید کردیم.', 'پیشوند جدایی‌ناپذیر be- ← بدون ge-.'),
  mk('A2', 'Er hat mich gestern ___.', 'angerufen', 'angerufen|gerufen an|anrufen|angeruft', 'او دیروز به من زنگ زد.', 'جدایی‌پذیر: ge بین پیشوند و ریشه.'),
  mk('A2', 'Ich muss heute früh ___.', 'aufstehen', 'aufstehen|aufsteht|auf stehen|stehen auf', 'امروز باید زود بلند شوم.', 'مصدر جدایی‌پذیر سر هم نوشته می‌شود.'),
  mk('B1', 'Das Haus ___ 1990 gebaut.', 'wurde', 'wurde|ist|hat|wird', 'خانه در ۱۹۹۰ ساخته شد.', 'Passiv Präteritum: wurde + Partizip II.'),
  mk('B1', 'Das Haus ist 1990 gebaut ___.', 'worden', 'worden|geworden|werden|wurde', 'خانه در ۱۹۹۰ ساخته شده است.', 'Passiv Perfekt: ist + Partizip II + worden.'),
  mk('B1', 'Ich habe das nicht ___ wollen.', 'machen', 'machen|gemacht|zu machen|macht', 'نمی‌خواستم این کار را بکنم.', 'Ersatzinfinitiv: دو مصدر پشت‌سرهم.'),
  mk('B1', 'Ich würde gern mit euch ___.', 'kommen', 'kommen|komme|kam|gekommen', 'دوست داشتم با شما بیایم.', 'würde + مصدر آخر.'),
  mk('B1', 'Er hat nicht kommen ___.', 'können', 'können|gekonnt|konnte|könnt', 'او نتوانست بیاید.', 'Perfekt با فعل وجهی ← haben + مصدر + مصدر وجهی.'),
  mk('B2', 'Das muss sofort gemacht ___.', 'werden', 'werden|worden|wurden|wird', 'این باید فوراً انجام شود.', 'Passiv + فعل وجهی: Partizip II + werden.'),
  mk('B2', 'Das Problem hätte gelöst werden ___.', 'können', 'können|gekonnt|könnte|konnte', 'مسئله می‌توانست حل شود.', 'hätte + Partizip + werden + مصدر وجهی.'),
  mk('B2', 'Er soll gestern angerufen ___.', 'haben', 'haben|hat|hatte|sein', 'گفته می‌شود او دیروز زنگ زده است.', 'گمان دربارهٔ گذشته: Partizip II + haben.'),
  mk('B2', 'Ich hätte es früher machen ___.', 'sollen', 'sollen|gesollt|sollte|soll', 'باید زودتر انجامش می‌دادم.', 'hätte + مصدر + sollen.'),
  mk('B2', 'Der Brief ___ gestern abgeschickt worden.', 'ist', 'ist|wurde|hat|wird', 'نامه دیروز فرستاده شد.', 'Passiv Perfekt: ist … worden.'),
];

/* ───────────── ۳) جملهٔ وابسته ───────────── */
const NEBEN: AdjQ[] = [
  mk('A2', 'Ich weiß nicht, wo er ___.', 'wohnt', 'wohnt|wohnen|er wohnt|wohnst', 'نمی‌دانم او کجا زندگی می‌کند.', 'پرسش غیرمستقیم ← فعل آخر.'),
  mk('A2', 'Ich möchte wissen, wann der Zug ___.', 'abfährt', 'abfährt|fährt ab|ab fährt|abfahren', 'می‌خواهم بدانم قطار کی حرکت می‌کند.', 'جدایی‌پذیر در Nebensatz جدا نمی‌شود.'),
  mk('A2', 'Sag mir, warum du so traurig ___.', 'bist', 'bist|bin|ist|sein', 'بگو چرا این‌قدر ناراحتی.', 'فعل صرف‌شده آخر؛ با du ← bist.'),
  mk('A2', 'Wenn ich Zeit habe, ___ ich dich.', 'besuche', 'besuche|ich besuche|besucht|besuchen', 'وقتی وقت داشتم به دیدنت می‌آیم.', 'Nebensatz اول ← فعل جملهٔ اصلی بلافاصله.'),
  mk('A2', 'Ich glaube, dass er heute ___.', 'kommt', 'kommt|kommen|kommst|er kommt', 'فکر می‌کنم امروز می‌آید.', 'dass + فعل آخر.'),
  mk('B1', 'Weil es regnet, ___ wir zu Hause.', 'bleiben', 'bleiben|wir bleiben|bleibt|bleibe', 'چون باران می‌بارد در خانه می‌مانیم.', 'Nebensatz اول ← فعل بلافاصله.'),
  mk('B1', 'Ich weiß, dass er kommt, weil er mir ___.', 'geschrieben hat', 'geschrieben hat|hat geschrieben|geschrieben haben|schreibt hat', 'می‌دانم که می‌آید چون برایم نوشته است.', 'Perfekt در Nebensatz: Partizip II + فعل کمکی.'),
  mk('B1', 'Ich frage mich, ob er die Prüfung ___.', 'bestanden hat', 'bestanden hat|hat bestanden|bestanden ist|bestehen hat', 'از خودم می‌پرسم آیا امتحان را قبول شده است.', 'Perfekt در Nebensatz.'),
  mk('B1', 'Er fragt, ob ich ihm helfen ___.', 'kann', 'kann|können|kannst|konnte', 'او می‌پرسد آیا می‌توانم کمکش کنم.', 'فعل وجهی صرف‌شده آخر.'),
  mk('B1', 'Ich bleibe, bis er ___.', 'kommt', 'kommt|kommen|kommst|er kommt', 'می‌مانم تا او بیاید.', 'bis + فعل آخر.'),
  mk('B2', 'Ich weiß, dass er ihm das Buch gestern ___.', 'gegeben hat', 'gegeben hat|hat gegeben|gegeben haben|gibt hat', 'می‌دانم که او دیروز کتاب را به او داد.', 'اجزای میانی مثل جملهٔ اصلی؛ فعل آخر.'),
  mk('B2', 'Obwohl er müde war, ___ er weiter.', 'arbeitete', 'arbeitete|er arbeitete|arbeitet|gearbeitet', 'با اینکه خسته بود به کار ادامه داد.', 'Nebensatz اول ← فعل بلافاصله.'),
  mk('B2', 'Ich habe nicht gewusst, dass er so krank ___.', 'war', 'war|waren|bist|hat', 'نمی‌دانستم او این‌قدر بیمار بود.', 'فعل آخر؛ هم‌زمانی با گذشته ← war.'),
  mk('B2', 'Das ist der Grund, ___ ich hier bin.', 'warum', 'warum|ob|damit|dass', 'این دلیلی است که اینجا هستم.', 'Grund + warum / weshalb.', 'weshalb|weswegen'),
  mk('C1', '___ ich Zeit, käme ich mit.', 'Hätte', 'Hätte|Hatte|Habe|Hat', 'اگر وقت داشتم می‌آمدم.', 'شرطی بدون wenn: فعل اول، Konjunktiv II.'),
  mk('C1', '___ er hier, würde er helfen.', 'Wäre', 'Wäre|War|Ist|Sei', 'اگر اینجا بود کمک می‌کرد.', 'Wäre + فاعل.'),
  mk('C1', '___ er kommen, sag mir Bescheid.', 'Sollte', 'Sollte|Soll|Sollst|Solle', 'اگر آمد به من خبر بده.', 'Sollte = اگر (احتمال کم).'),
  mk('C1', 'Wäre ich reich, ___ ich ein Haus kaufen.', 'würde', 'würde|wurde|werde|würdest', 'اگر پولدار بودم خانه می‌خریدم.', 'جملهٔ اصلی با Konjunktiv II.'),
  mk('C1', 'Hätten wir mehr Zeit gehabt, wären wir ___.', 'geblieben', 'geblieben|bleiben|blieben|bleibt', 'اگر وقت بیشتری داشتیم می‌ماندیم.', 'Konjunktiv II گذشته: wären + Partizip II.'),
  mk('C1', 'Es sieht aus, als ___ es gleich regnen.', 'würde', 'würde|wird|wurde|werde', 'به نظر می‌رسد همین الان باران بگیرد.', 'als + فعل Konjunktiv II بلافاصله.'),
  mk('C1', 'Sofern er ___, kommen wir.', 'zustimmt', 'zustimmt|stimmt zu|zu stimmt|zustimmen', 'مشروط بر اینکه موافقت کند، می‌آییم.', 'Nebensatz: جدایی‌پذیر جدا نمی‌شود.'),
];

/* ───────────── ۴) ترتیب اجزا و نفی ───────────── */
const GLIEDER: AdjQ[] = [
  mk('A2', 'Ich fahre ___ nach Berlin.', 'morgen mit dem Zug', 'morgen mit dem Zug|mit dem Zug morgen|nach morgen mit dem Zug|mit morgen dem Zug', 'فردا با قطار به برلین می‌روم.', 'TeKaMoLo: زمان قبل از شیوه، مکان آخر.'),
  mk('A2', 'Sie fliegt ___ nach Rom.', 'am Montag wegen der Arbeit', 'am Montag wegen der Arbeit|wegen der Arbeit am Montag|nach Rom am Montag wegen|am wegen Montag der Arbeit', 'او دوشنبه به‌خاطر کار به رم پرواز می‌کند.', 'Te قبل از Ka.'),
  mk('A2', 'Wir essen ___.', 'heute im Garten', 'heute im Garten|im Garten heute|heute Garten im|im heute Garten', 'امروز در باغ غذا می‌خوریم.', 'زمان قبل از مکان.'),
  mk('A2', 'Er geht ___ nach Hause.', 'heute langsam', 'heute langsam|langsam heute|nach heute langsam|heute nach langsam', 'او امروز آهسته به خانه می‌رود.', 'Te ← Mo ← Lo.'),
  mk('A2', 'Sie kommt ___ zur Party.', 'gestern mit ihrem Freund', 'gestern mit ihrem Freund|mit ihrem Freund gestern|zur gestern mit ihrem Freund|gestern ihrem mit Freund', 'او دیروز با دوستش به مهمانی آمد.', 'Te ← Mo ← Lo.'),
  mk('B1', 'Ich schenke ___.', 'meiner Mutter einen Ring', 'meiner Mutter einen Ring|einen Ring meiner Mutter|meine Mutter einen Ring|meiner Mutter ein Ring', 'به مادرم یک انگشتر هدیه می‌دهم.', 'دو اسم: Dativ قبل از Akkusativ.'),
  mk('B1', 'Ich gebe das Buch dem Mann. = Ich gebe ___ dem Mann.', 'es', 'es|ihm|ihn|sie', 'آن را به مرد می‌دهم.', 'ضمیر Akk قبل از اسم Dat.'),
  mk('B1', 'Ich gebe das Buch dem Mann. = Ich gebe ___ das Buch.', 'ihm', 'ihm|ihn|es|sie', 'به او کتاب را می‌دهم.', 'ضمیر Dat قبل از اسم Akk.'),
  mk('B1', 'Ich gebe das Buch dem Mann. = Ich gebe ___ ihm.', 'es', 'es|ihn|sie|ihm', 'آن را به او می‌دهم.', 'دو ضمیر: Akkusativ قبل از Dativ.'),
  mk('B1', 'Ich schicke den Brief meinem Chef. = Ich schicke ___ meinem Chef.', 'ihn', 'ihn|es|ihm|sie', 'آن را برای رئیسم می‌فرستم.', 'der Brief (مذکر) ← ihn (Akk).'),
  mk('B1', 'Kannst du ___ bitte geben?', 'es mir', 'es mir|mir es|es ihm|ihm es', 'می‌توانی آن را به من بدهی؟', 'Akk قبل از Dat در دو ضمیر.'),
  mk('B2', 'Ich kenne ihn ___.', 'nicht', 'nicht|kein|keinen|nichts', 'او را نمی‌شناسم.', 'نفی کل جمله: nicht آخر.'),
  mk('B2', 'Ich habe heute ___ gearbeitet.', 'nicht', 'nicht|kein|keine|nichts', 'امروز کار نکردم.', 'nicht قبل از Partizip II.'),
  mk('B2', 'Er hat ___ Geld.', 'kein', 'kein|keine|nicht|nichts', 'او پول ندارد.', 'اسم بی‌آرتیکل ← kein.'),
  mk('B2', 'Ich gehe heute ___ ins Kino.', 'nicht', 'nicht|kein|keinen|nie', 'امروز به سینما نمی‌روم.', 'nicht قبل از مقصد.'),
  mk('B2', 'Er wartet ___ auf mich.', 'nicht', 'nicht|kein|keinen|nichts', 'او منتظر من نیست.', 'nicht قبل از عبارت حرف اضافه‌ای.'),
  mk('B2', 'Das Auto ist ___ neu.', 'nicht', 'nicht|kein|keine|nichts', 'ماشین نو نیست.', 'nicht قبل از صفت.'),
  mk('C1', '___ kamen viele Gäste.', 'Es', 'Es|Das|Sie|Man', 'مهمان‌های زیادی آمدند.', 'es = جانشین جایگاه اول.'),
  mk('C1', 'Kein Wort ___ er.', 'sagte', 'sagte|er sagte|gesagt|sagt', 'او یک کلمه هم نگفت.', 'مفعول اول ← فعل دوم.'),
  mk('C1', 'Nur selten ___ er pünktlich.', 'kommt', 'kommt|er kommt|kommen|kommst', 'فقط به‌ندرت به‌موقع می‌آید.', 'Nur selten ← Inversion.'),
  mk('C1', 'Kaum ___ wir angekommen, regnete es.', 'waren', 'waren|wir waren|sind|wären', 'به‌محض رسیدن باران گرفت.', 'Kaum اول ← فعل قبل از فاعل.'),
  mk('C1', 'Erst gestern ___ ich davon erfahren.', 'habe', 'habe|ich habe|hat|haben', 'همین دیروز از آن باخبر شدم.', 'Erst gestern اول ← Inversion.'),
  mk('C1', 'Auf keinen Fall ___ du das tun.', 'darfst', 'darfst|du darfst|dürfen|darf', 'به هیچ وجه نباید این کار را بکنی.', 'Auf keinen Fall اول ← Inversion.'),
];

/* ───────────── ۵) موصولی، مصدری و Partizip ───────────── */
const REL: AdjQ[] = [
  mk('B1', 'Das ist der Mann, ___ hier wohnt.', 'der', 'der|den|dem|dessen', 'این مردی است که اینجا زندگی می‌کند.', 'مذکر + فاعل ← der.'),
  mk('B1', 'Das Buch, ___ ich lese, ist spannend.', 'das', 'das|dem|der|dessen', 'کتابی که می‌خوانم جذاب است.', 'خنثی + مفعول ← das.'),
  mk('B1', 'Das ist die Frau, ___ ich gestern getroffen habe.', 'die', 'die|der|den|deren', 'این زنی است که دیروز دیدم.', 'مؤنث + مفعول ← die.'),
  mk('B1', 'Der Mann, ___ ich geholfen habe, bedankt sich.', 'dem', 'dem|den|der|dessen', 'مردی که به او کمک کردم تشکر می‌کند.', 'helfen + Dativ ← dem.'),
  mk('B1', 'Das sind die Kinder, ___ im Garten spielen.', 'die', 'die|den|der|deren', 'این بچه‌ها هستند که در باغ بازی می‌کنند.', 'جمع + فاعل ← die.'),
  mk('B1', 'Ich habe keine Lust, ins Kino ___.', 'zu gehen', 'zu gehen|gehen zu|zu gehe|gehen', 'حوصلهٔ سینما رفتن ندارم.', 'Infinitiv mit zu.'),
  mk('B1', 'Es ist wichtig, früh ___.', 'aufzustehen', 'aufzustehen|zu aufstehen|auf zu stehen|aufstehen zu', 'مهم است که زود بلند شوی.', 'جدایی‌پذیر: zu بین پیشوند و ریشه.'),
  mk('B1', 'Ich vergesse nie, die Tür ___.', 'abzuschließen', 'abzuschließen|zu abschließen|ab zu schließen|abschließen zu', 'هرگز یادم نمی‌رود در را قفل کنم.', 'ab + zu + schließen.'),
  mk('B2', 'Das ist der Mann, mit ___ ich gesprochen habe.', 'dem', 'dem|den|der|dessen', 'این مردی است که با او صحبت کردم.', 'mit + Dativ.'),
  mk('B2', 'Das Haus, in ___ ich wohne, ist alt.', 'dem', 'dem|das|der|den', 'خانه‌ای که در آن زندگی می‌کنم قدیمی است.', 'in (Wo؟) + Dativ.'),
  mk('B2', 'Die Frau, ___ Auto dort steht, ist meine Lehrerin.', 'deren', 'deren|der|die|dessen', 'زنی که ماشینش آنجاست معلم من است.', 'Genitiv مؤنث ← deren.'),
  mk('B2', 'Der Mann, ___ Tochter hier arbeitet, ist nett.', 'dessen', 'dessen|deren|dem|der', 'مردی که دخترش اینجا کار می‌کند مهربان است.', 'Genitiv مذکر ← dessen.'),
  mk('B2', 'Alles, ___ er sagt, ist wahr.', 'was', 'was|das|dass|welches', 'هرچه او می‌گوید درست است.', 'بعد از alles ← was.'),
  mk('B2', '___ das gesagt hat, hat recht.', 'Wer', 'Wer|Was|Wen|Der', 'هر کس این را گفته حق دارد.', 'wer = هر کس که.'),
  mk('B2', 'Er hat gewonnen, ___ mich sehr gefreut hat.', 'was', 'was|das|dass|der', 'او برنده شد، که مرا بسیار خوشحال کرد.', 'ارجاع به کل جمله ← was.'),
  mk('B2', 'Die Stadt, ___ ich wohne, ist klein.', 'in der', 'in der|in die|in dem|in den', 'شهری که در آن زندگی می‌کنم کوچک است.', 'in + Dativ مؤنث ← in der (یا wo).', 'wo'),
  mk('C1', 'Der ___ Junge ist mein Sohn. (spielen)', 'spielende', 'spielende|spielender|gespielte|spielend', 'پسری که بازی می‌کند پسر من است.', 'Partizip I + پایانهٔ صفت.'),
  mk('C1', 'Das ___ Auto ist teuer. (reparieren)', 'reparierte', 'reparierte|reparierende|repariert|reparierten', 'ماشین تعمیرشده گران است.', 'Partizip II ← مجهول/انجام‌شده.'),
  mk('C1', 'Die ___ Aufgabe war schwer. (lösen)', 'zu lösende', 'zu lösende|gelöste|lösende|lösen zu', 'تکلیفی که باید حل می‌شد سخت بود.', 'zu + Partizip I = باید.'),
  mk('C1', 'Der Antrag, ___ gestern gestellt wurde, wurde abgelehnt.', 'der', 'der|den|dem|dessen', 'درخواستی که دیروز داده شد رد شد.', 'مذکر + فاعل Passiv ← der.'),
  mk('C2', 'Die in der letzten Woche ___ Studie überzeugt.', 'veröffentlichte', 'veröffentlichte|veröffentlichende|veröffentlicht|veröffentlichten', 'پژوهش منتشرشدهٔ هفتهٔ گذشته قانع‌کننده است.', 'Partizip II + پایانهٔ مؤنث -e.'),
  mk('C2', 'Der von den Medien viel ___ Politiker trat zurück.', 'kritisierte', 'kritisierte|kritisierende|kritisiert|kritisierten', 'سیاستمداری که رسانه‌ها زیاد از او انتقاد کردند استعفا داد.', 'Partizip II + -e (مذکر، Nominativ).'),
  mk('C2', 'Die Studie, ___ Ergebnisse veröffentlicht wurden, ist umstritten.', 'deren', 'deren|dessen|die|der', 'پژوهشی که نتایجش منتشر شد بحث‌برانگیز است.', 'Genitiv جمع/مؤنث ← deren.'),
  /* تمرین «Relativsätze در همهٔ حالت‌ها و با حرف اضافه» (دیالوگ و متن‌های a / b / c) */
  mk('B1', 'Wem gehört das Auto, ___ dort vorne steht?', 'das', 'das|dem|der|was', 'ماشینی که آنجا جلو ایستاده مال کیست؟', 'Auto (خنثی) + فاعل جملهٔ وابسته ← das.'),
  mk('B2', 'Meinst du den, ___ die Bäckerei an der Ecke gehört?', 'dem', 'dem|den|der|dessen', 'منظورت کسی است که نانوایی سر چهارراه مال اوست؟', 'gehören + Dativ؛ مذکر ← dem.'),
  mk('B2', 'Oder meinst du den, ___ wir uns am Wochenende im Stiegenhaus unterhalten haben?', 'mit dem', 'mit dem|mit den|mit der|mit dessen', 'یا منظورت کسی است که آخر هفته در راه‌پله با او صحبت کردیم؟', 'sich unterhalten mit + Dativ؛ مذکر ← mit dem.'),
  mk('B2', 'Ich habe an den gedacht, ___ Ehefrau Opernsängerin ist.', 'dessen', 'dessen|deren|dem|den', 'به کسی فکر کردم که همسرش خوانندهٔ اپراست.', 'Genitiv مذکر (مالکیت) ← dessen؛ بعدش اسم بدون آرتیکل می‌آید.'),
  mk('B2', 'Das könnte die Person sein, ___ das Auto gehört.', 'der', 'der|die|deren|den', 'می‌تواند کسی باشد که ماشین مال اوست.', 'gehören + Dativ؛ Person مؤنث ← der.'),
  mk('B2', 'Ich freue mich schon auf den Tag, ___ ich mein Studium abschließen werde.', 'an dem', 'an dem|an den|auf dem|in dem', 'از حالا به روزی که تحصیلم را تمام می‌کنم خوشحالم.', 'قید زمان: am Tag ← an + Dativ ← an dem.'),
  mk('B1', 'Aktuell besuche ich noch einen Deutschkurs, ___ sehr intensiv ist.', 'der', 'der|den|dem|dessen', 'فعلاً هنوز در یک کلاس آلمانی هستم که خیلی فشرده است.', 'Kurs مذکر + فاعل ← der.'),
  mk('B1', 'Jeden Tag lernen meine Kolleg*innen, ___ dasselbe Ziel wie ich haben, fleißig Deutsch.', 'die', 'die|denen|der|deren', 'هر روز همکلاسی‌هایم که همان هدف مرا دارند پرتلاش آلمانی می‌خوانند.', 'جمع + فاعل ← die.'),
  mk('B1', 'Der Kurs, ___ wir besuchen, ist manchmal herausfordernd.', 'den', 'den|der|dem|dessen', 'کلاسی که می‌رویم گاهی چالش‌برانگیز است.', 'besuchen + Akkusativ؛ مذکر ← den.'),
  mk('B1', 'Am wichtigsten ist, dass man den Stoff, ___ man im Kurs bespricht, zu Hause wiederholt.', 'den', 'den|der|dem|das', 'مهم‌ترین چیز این است که مطلبی را که در کلاس بحث می‌شود در خانه مرور کنی.', 'besprechen + Akkusativ؛ Stoff مذکر ← den.'),
  mk('B2', 'Die Klasse, ___ der Kurs stattfindet, ist sehr modern und schön.', 'in der', 'in der|in die|in dem|in den', 'کلاسی که دوره در آن برگزار می‌شود بسیار مدرن و زیباست.', 'in (Wo؟) + Dativ مؤنث ← in der.', 'wo'),
  mk('B2', 'Meine Lehrerin ist aber mit dem Buch, ___ wir im Kurs arbeiten, unzufrieden.', 'mit dem', 'mit dem|mit den|mit der|mit das', 'اما معلمم از کتابی که در کلاس با آن کار می‌کنیم راضی نیست.', 'arbeiten mit + Dativ؛ Buch خنثی ← mit dem.'),
  mk('B1', 'Mein Großvater wohnt in einem Altersheim, ___ wirklich sehr schön ist.', 'das', 'das|dem|der|was', 'پدربزرگم در سرای سالمندانی زندگی می‌کند که واقعاً خیلی زیباست.', 'Altersheim خنثی + فاعل ← das.'),
  mk('B1', 'Dort bekommt er von ausgebildetem Personal die Hilfe, ___ er braucht.', 'die', 'die|der|das|denen', 'آنجا از کادر آموزش‌دیده کمکی را که لازم دارد می‌گیرد.', 'brauchen + Akkusativ؛ Hilfe مؤنث ← die.'),
  mk('B1', 'Das Pflegepersonal, ___ im Altersheim arbeitet, geht auch manchmal mit ihm spazieren.', 'das', 'das|die|dem|der', 'کادر پرستاری که در سرای سالمندان کار می‌کند گاهی با او قدم هم می‌زند.', 'Personal خنثی + فاعل ← das.'),
  mk('B2', 'Wir fahren durch den Ort, ___ sich das Altersheim befindet.', 'in dem', 'in dem|in den|in der|in das', 'از میان شهرکی می‌گذریم که سرای سالمندان در آن قرار دارد.', 'sich befinden in + Dativ؛ Ort مذکر ← in dem.', 'wo'),
];

export const SATZ_BANK: Record<SatzTopicId, AdjQ[]> = {
  haupt: HAUPT, klammer: KLAMMER, neben: NEBEN, glieder: GLIEDER, rel: REL,
};

/* ═════════════ تولیدکنندهٔ «فعل در جایگاه دوم» (A1): Inversion + صرف درست ═════════════ */
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const shuf = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

type P = 'ich' | 'du' | 'er' | 'wir' | 'ihr' | 'sie';
interface V { rest: string; f: Record<P, string> }
const VERBS: V[] = [
  { rest: 'nach Berlin', f: { ich: 'fahre', du: 'fährst', er: 'fährt', wir: 'fahren', ihr: 'fahrt', sie: 'fahren' } },
  { rest: 'ins Kino', f: { ich: 'gehe', du: 'gehst', er: 'geht', wir: 'gehen', ihr: 'geht', sie: 'gehen' } },
  { rest: 'ein Buch', f: { ich: 'lese', du: 'liest', er: 'liest', wir: 'lesen', ihr: 'lest', sie: 'lesen' } },
  { rest: 'Pizza', f: { ich: 'esse', du: 'isst', er: 'isst', wir: 'essen', ihr: 'esst', sie: 'essen' } },
  { rest: 'im Büro', f: { ich: 'arbeite', du: 'arbeitest', er: 'arbeitet', wir: 'arbeiten', ihr: 'arbeitet', sie: 'arbeiten' } },
  { rest: 'Fußball', f: { ich: 'spiele', du: 'spielst', er: 'spielt', wir: 'spielen', ihr: 'spielt', sie: 'spielen' } },
  { rest: 'Kaffee', f: { ich: 'trinke', du: 'trinkst', er: 'trinkt', wir: 'trinken', ihr: 'trinkt', sie: 'trinken' } },
  { rest: 'Brot', f: { ich: 'kaufe', du: 'kaufst', er: 'kauft', wir: 'kaufen', ihr: 'kauft', sie: 'kaufen' } },
];
const VOR = ['Heute', 'Morgen', 'Am Wochenende', 'Jeden Tag', 'Danach', 'Leider', 'Oft', 'Am Abend'];
const PRON: P[] = ['ich', 'du', 'er', 'wir', 'ihr']; // «sie» عمداً نیست: مفرد/جمع مبهم است

export function genHauptQ(): AdjQ {
  const v = pick(VERBS), vor = pick(VOR), p = pick(PRON);
  const ans = v.f[p];
  const others = [...new Set(Object.values(v.f))].filter(x => x !== ans);
  const opts = shuf([ans, ...shuf(others).slice(0, 3)]);
  return {
    id: `gh${++_n}_${Math.random().toString(36).slice(2, 6)}`, level: 'A1',
    prompt: `${vor} ___ ${p} ${v.rest}.`, answer: ans, opts,
    fa: `جملهٔ درست: ${vor} ${ans} ${p} ${v.rest}.`,
    rule: `${vor} در جایگاه اول ← فعل دوم (${ans})، بعد فاعل (${p}).`,
  };
}

/** ترکیب بانک + تولیدکننده برای یک مبحث */
export function buildSatzSet(topic: SatzTopicId, levels: Lvl[], count: number): AdjQ[] {
  const bank = SATZ_BANK[topic].filter(q => levels.includes(q.level));
  const picked = shuf(bank);
  const genAble = topic === 'haupt' && levels.includes('A1');
  const out: AdjQ[] = [];
  const bankPart = genAble ? Math.ceil(count / 2) : count;
  for (let i = 0; i < bankPart && i < picked.length; i++) out.push(picked[i]);
  let guard = 0;
  while (genAble && out.length < count && guard++ < count * 10) {
    const q = genHauptQ();
    if (!out.some(o => o.prompt === q.prompt)) out.push(q);
  }
  let k = bankPart;
  while (out.length < count && k < picked.length) out.push(picked[k++]);
  return shuf(out).slice(0, count);
}
