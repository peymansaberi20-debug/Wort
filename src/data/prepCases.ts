/**
 * prepCases.ts — جدول داخلی حروف اضافهٔ آلمانی و حالت دستوری‌شان.
 *
 * درخواست کاربر: واژه‌ای که حرف اضافه است (mit، für، während، an …) مثل فعل‌ها در همهٔ نمایش‌ها
 * (فهرست واژگان، پروفایل واژه، فلش‌کارت، تمرین‌ها) علامت حالت بگیرد:
 *   mit +D (سبز) · für +A (نارنجی) · während +G (آبی) · an +A/D (نارنجی و سبز).
 * رنگ‌ها همان کلاس‌های موجود .vp-case-a/d/g هستند (رنگ تازه‌ای وارد نشده).
 *
 * علامت هنگام نمایش از روی این جدول ساخته می‌شود و چیزی در دادهٔ ذخیره‌شدهٔ واژه تغییر نمی‌کند؛
 * پس واژه‌های قدیمی کتابخانه هم بدون ویرایش دستی علامت می‌گیرند.
 */
import type { VP } from './verbPrep';
import { LEVELS } from './verbPrep';

export type PrepKase = 'A' | 'D' | 'G' | 'A/D';

export interface PrepEntry {
  prep: string;
  kase: PrepKase;
  /** معنی فارسی */
  fa: string;
  /** مثال (برای دوحالته‌ها: مثال اکوزاتیو = Wohin؟) */
  ex: string;
  exFa: string;
  /** فقط دوحالته‌ها: مثال داتیو (Wo؟) */
  ex2?: string;
  ex2Fa?: string;
  /** نکتهٔ کوتاه فارسی (کاربرد ویژه، حالت دوم کم‌کاربرد، …) */
  note?: string;
  /** سطح پیشنهادی، از همان فهرست LEVELS فعل‌ها */
  lvl: string;
  /** حرف اضافهٔ افزودهٔ کاربر (در wb_prepcase_custom) */
  custom?: boolean;
  /** نسخهٔ ویرایش‌شدهٔ کاربر از یک ردیف پایه — برابر با نام اصلی حرف اضافه در دیتاست */
  editOf?: string;
}

const [A12, B1, B2, C1] = [LEVELS[0], LEVELS[1], LEVELS[2], LEVELS[3]];

export const PREP_CASES: PrepEntry[] = [
  /* ───── Akkusativ ───── */
  { prep: 'durch', kase: 'A', fa: 'از میان، از طریق', ex: 'Wir gehen durch den Park.', exFa: 'از میان پارک می‌رویم.', lvl: A12 },
  { prep: 'für', kase: 'A', fa: 'برای', ex: 'Das Geschenk ist für meinen Bruder.', exFa: 'این هدیه برای برادرم است.', lvl: A12 },
  { prep: 'gegen', kase: 'A', fa: 'علیه، به (برخورد)، حدود (زمان)', ex: 'Das Auto fuhr gegen einen Baum.', exFa: 'ماشین به درخت خورد.', lvl: A12 },
  { prep: 'ohne', kase: 'A', fa: 'بدون', ex: 'Er geht ohne seinen Hund spazieren.', exFa: 'او بدون سگش قدم می‌زند.', lvl: A12 },
  { prep: 'um', kase: 'A', fa: 'دور، حدود (ساعت)', ex: 'Wir sitzen um den Tisch.', exFa: 'دور میز نشسته‌ایم.', lvl: A12 },
  { prep: 'bis', kase: 'A', fa: 'تا', ex: 'Wir bleiben bis nächsten Freitag.', exFa: 'تا جمعهٔ آینده می‌مانیم.', note: 'اغلب بدون آرتیکل می‌آید؛ با مکان معمولاً با حرف اضافهٔ دیگر (bis zu +D، bis nach +D).', lvl: A12 },
  { prep: 'entlang', kase: 'A', fa: 'در امتداد', ex: 'Wir gehen den Fluss entlang.', exFa: 'در امتداد رودخانه می‌رویم.', note: 'معمولاً بعد از اسم می‌آید (den Fluss entlang).', lvl: B1 },
  { prep: 'per', kase: 'A', fa: 'با، از طریق (وسیله)', ex: 'Wir schicken das Paket per Einschreiben.', exFa: 'بسته را با پست سفارشی می‌فرستیم.', note: 'اغلب بدون آرتیکل (per E-Mail، per Post).', lvl: B1 },
  { prep: 'pro', kase: 'A', fa: 'به‌ازای، در هر', ex: 'Das kostet fünf Euro pro Stunde.', exFa: 'ساعتی پنج یورو هزینه دارد.', note: 'بدون آرتیکل.', lvl: B1 },
  { prep: 'wider', kase: 'A', fa: 'برخلاف، ضد', ex: 'Er handelte wider besseres Wissen.', exFa: 'او برخلاف آگاهی بهترش عمل کرد.', note: 'رسمی/ادبی؛ در عبارت‌های ثابت (wider Willen، wider Erwarten).', lvl: C1 },

  /* ───── Dativ ───── */
  { prep: 'aus', kase: 'D', fa: 'از (درون/مبدأ)', ex: 'Er kommt aus dem Haus.', exFa: 'او از خانه بیرون می‌آید.', lvl: A12 },
  { prep: 'außer', kase: 'D', fa: 'به‌جز', ex: 'Alle außer dem Chef sind da.', exFa: 'همه به‌جز رئیس آنجا هستند.', lvl: A12 },
  { prep: 'bei', kase: 'D', fa: 'نزدِ، پیشِ، هنگامِ', ex: 'Ich wohne bei meinen Eltern.', exFa: 'پیش پدر و مادرم زندگی می‌کنم.', lvl: A12 },
  { prep: 'mit', kase: 'D', fa: 'با', ex: 'Ich fahre mit dem Bus.', exFa: 'با اتوبوس می‌روم.', lvl: A12 },
  { prep: 'nach', kase: 'D', fa: 'بعد از، به (شهر/کشور)', ex: 'Nach dem Essen gehen wir spazieren.', exFa: 'بعد از غذا قدم می‌زنیم.', lvl: A12 },
  { prep: 'seit', kase: 'D', fa: 'از (زمان گذشته تا حالا)', ex: 'Ich lerne seit einem Jahr Deutsch.', exFa: 'یک سال است آلمانی می‌خوانم.', lvl: A12 },
  { prep: 'von', kase: 'D', fa: 'از، متعلق به', ex: 'Das Buch ist von meinem Lehrer.', exFa: 'این کتاب از معلم من است.', lvl: A12 },
  { prep: 'zu', kase: 'D', fa: 'به (سمتِ شخص/مکان)', ex: 'Ich gehe zu meinem Freund.', exFa: 'پیش دوستم می‌روم.', lvl: A12 },
  { prep: 'ab', kase: 'D', fa: 'از (نقطهٔ شروع)', ex: 'Ab nächstem Monat arbeite ich in Wien.', exFa: 'از ماه آینده در وین کار می‌کنم.', lvl: B1 },
  { prep: 'gegenüber', kase: 'D', fa: 'روبه‌رو، نسبت به', ex: 'Er sitzt mir gegenüber.', exFa: 'او روبه‌رویِ من نشسته است.', note: 'با ضمیر معمولاً بعد از آن می‌آید (mir gegenüber).', lvl: B1 },
  { prep: 'gemäß', kase: 'D', fa: 'طبق، مطابق', ex: 'Gemäß dem Vertrag zahlen wir monatlich.', exFa: 'طبق قرارداد ماهانه می‌پردازیم.', lvl: B2 },
  { prep: 'entsprechend', kase: 'D', fa: 'مطابقِ', ex: 'Entsprechend dem Plan beginnen wir um acht.', exFa: 'طبق برنامه ساعت هشت شروع می‌کنیم.', lvl: B2 },
  { prep: 'zufolge', kase: 'D', fa: 'طبقِ، بنا بر', ex: 'Dem Bericht zufolge steigen die Preise.', exFa: 'طبق گزارش، قیمت‌ها بالا می‌روند.', note: 'معمولاً بعد از اسم می‌آید.', lvl: B2 },
  { prep: 'laut', kase: 'D', fa: 'طبق (گفتهٔ …)', ex: 'Laut dem Wetterbericht regnet es morgen.', exFa: 'طبق گزارش هوا فردا باران می‌بارد.', note: 'گاهی با G هم می‌آید.', lvl: B2 },
  { prep: 'dank', kase: 'D', fa: 'به لطفِ', ex: 'Dank deiner Hilfe habe ich es geschafft.', exFa: 'به لطف کمک تو موفق شدم.', note: 'گاهی با G هم می‌آید.', lvl: B2 },
  { prep: 'entgegen', kase: 'D', fa: 'برخلاف، به‌سوی', ex: 'Entgegen meinem Rat ist er gegangen.', exFa: 'برخلاف توصیهٔ من رفت.', lvl: B2 },
  { prep: 'binnen', kase: 'D', fa: 'ظرفِ (مدت)', ex: 'Binnen einer Woche bekommen Sie Antwort.', exFa: 'ظرف یک هفته پاسخ می‌گیرید.', note: 'در سبک رسمی گاهی با G.', lvl: B2 },
  { prep: 'samt', kase: 'D', fa: 'همراه با، به‌همراه', ex: 'Er kam samt seiner Familie.', exFa: 'او با خانواده‌اش آمد.', lvl: C1 },
  { prep: 'nebst', kase: 'D', fa: 'به‌علاوهٔ، همراه با', ex: 'Das Haus nebst Garten wird verkauft.', exFa: 'خانه همراه با باغ فروخته می‌شود.', note: 'رسمی/قدیمی.', lvl: C1 },
  { prep: 'zuliebe', kase: 'D', fa: 'به‌خاطرِ (کسی)', ex: 'Ich tue es dir zuliebe.', exFa: 'این کار را به‌خاطر تو می‌کنم.', note: 'بعد از اسم/ضمیر می‌آید.', lvl: C1 },

  /* ───── Genitiv ───── */
  { prep: 'während', kase: 'G', fa: 'در طولِ', ex: 'Während des Unterrichts darf man nicht telefonieren.', exFa: 'در طول درس نباید تلفن زد.', note: 'در گفتار روزمره گاهی با D.', lvl: B1 },
  { prep: 'wegen', kase: 'G', fa: 'به‌خاطرِ', ex: 'Wegen des Regens bleiben wir zu Hause.', exFa: 'به‌خاطر باران در خانه می‌مانیم.', note: 'در گفتار روزمره گاهی با D.', lvl: B1 },
  { prep: 'trotz', kase: 'G', fa: 'با وجودِ', ex: 'Trotz des Regens gehen wir spazieren.', exFa: 'با وجود باران قدم می‌زنیم.', note: 'در گفتار روزمره گاهی با D.', lvl: B1 },
  { prep: 'statt', kase: 'G', fa: 'به‌جایِ', ex: 'Statt eines Autos kaufte er ein Fahrrad.', exFa: 'به‌جای ماشین دوچرخه خرید.', note: 'در گفتار روزمره گاهی با D.', lvl: B1 },
  { prep: 'anstatt', kase: 'G', fa: 'به‌جایِ', ex: 'Anstatt eines Briefes schickte sie eine E-Mail.', exFa: 'به‌جای نامه یک ایمیل فرستاد.', lvl: B1 },
  { prep: 'anstelle', kase: 'G', fa: 'به‌جایِ', ex: 'Anstelle des Chefs kam sein Stellvertreter.', exFa: 'به‌جای رئیس، معاونش آمد.', lvl: B2 },
  { prep: 'außerhalb', kase: 'G', fa: 'بیرونِ، خارجِ', ex: 'Außerhalb der Stadt ist es ruhiger.', exFa: 'بیرون از شهر آرام‌تر است.', lvl: B1 },
  { prep: 'innerhalb', kase: 'G', fa: 'درونِ، ظرفِ', ex: 'Innerhalb eines Monats muss man zahlen.', exFa: 'ظرف یک ماه باید پرداخت.', lvl: B1 },
  { prep: 'bezüglich', kase: 'G', fa: 'در موردِ، دربارهٔ', ex: 'Bezüglich Ihres Antrags melden wir uns.', exFa: 'در مورد درخواست شما با شما تماس می‌گیریم.', note: 'سبک رسمی (نامهٔ اداری).', lvl: B2 },
  { prep: 'hinsichtlich', kase: 'G', fa: 'از نظرِ، با توجه بهِ', ex: 'Hinsichtlich der Kosten gibt es keine Probleme.', exFa: 'از نظر هزینه مشکلی نیست.', note: 'سبک رسمی.', lvl: B2 },
  { prep: 'aufgrund', kase: 'G', fa: 'به‌دلیلِ', ex: 'Aufgrund des Staus kam ich zu spät.', exFa: 'به‌دلیل ترافیک دیر رسیدم.', note: 'هم‌معنی: auf Grund، wegen.', lvl: B2 },
  { prep: 'infolge', kase: 'G', fa: 'در پیِ، بر اثرِ', ex: 'Infolge eines Unfalls blieb die Straße gesperrt.', exFa: 'در پی یک تصادف، جاده بسته ماند.', lvl: B2 },
  { prep: 'angesichts', kase: 'G', fa: 'با توجه بهِ، در برابرِ', ex: 'Angesichts der Lage bleiben wir ruhig.', exFa: 'با توجه به وضعیت آرام می‌مانیم.', lvl: B2 },
  { prep: 'anlässlich', kase: 'G', fa: 'به‌مناسبتِ', ex: 'Anlässlich seines Geburtstags gab es eine Feier.', exFa: 'به‌مناسبت تولدش جشنی برگزار شد.', lvl: B2 },
  { prep: 'anhand', kase: 'G', fa: 'با استفاده از، بر پایهٔ', ex: 'Anhand der Daten sieht man den Trend.', exFa: 'با استفاده از داده‌ها روند دیده می‌شود.', note: 'با اسم بی‌آرتیکل جمع معمولاً anhand von + D.', lvl: B2 },
  { prep: 'zugunsten', kase: 'G', fa: 'به نفعِ', ex: 'Zugunsten der Kinder wurde gespendet.', exFa: 'به نفع کودکان کمک مالی شد.', lvl: B2 },
  { prep: 'seitens', kase: 'G', fa: 'از سوی', ex: 'Seitens der Firma gibt es keine Einwände.', exFa: 'از طرف شرکت اعتراضی نیست.', lvl: B2 },
  { prep: 'mithilfe', kase: 'G', fa: 'به‌کمکِ', ex: 'Mithilfe eines Wörterbuchs verstehe ich den Text.', exFa: 'با کمک یک فرهنگ لغت متن را می‌فهمم.', note: 'با اسم بی‌آرتیکل جمع معمولاً mithilfe von + D.', lvl: B2 },
  { prep: 'mittels', kase: 'G', fa: 'به‌وسیلهٔ', ex: 'Mittels eines Schlüssels öffnet man die Tür.', exFa: 'با یک کلید در باز می‌شود.', lvl: B2 },
  { prep: 'oberhalb', kase: 'G', fa: 'بالاترِ از', ex: 'Oberhalb des Dorfes liegt eine Burg.', exFa: 'بالای روستا قلعه‌ای هست.', lvl: B2 },
  { prep: 'unterhalb', kase: 'G', fa: 'پایین‌ترِ از', ex: 'Unterhalb der Brücke liegt ein kleiner See.', exFa: 'زیر پل دریاچهٔ کوچکی هست.', lvl: B2 },
  { prep: 'diesseits', kase: 'G', fa: 'این‌سوی', ex: 'Diesseits der Grenze gelten andere Regeln.', exFa: 'این‌سوی مرز قوانین دیگری حاکم است.', lvl: C1 },
  { prep: 'jenseits', kase: 'G', fa: 'آن‌سوی', ex: 'Jenseits des Flusses beginnt der Wald.', exFa: 'آن‌سوی رودخانه جنگل شروع می‌شود.', lvl: C1 },
  { prep: 'abseits', kase: 'G', fa: 'دور از', ex: 'Abseits der Straße gibt es einen Weg.', exFa: 'دور از جاده راهی هست.', lvl: C1 },
  { prep: 'inmitten', kase: 'G', fa: 'در میانِ', ex: 'Inmitten der Menge fühlte er sich allein.', exFa: 'در میان جمعیت احساس تنهایی می‌کرد.', lvl: C1 },
  { prep: 'unweit', kase: 'G', fa: 'نزدیکِ', ex: 'Unweit des Bahnhofs liegt unser Hotel.', exFa: 'نزدیک ایستگاه هتل ما قرار دارد.', lvl: C1 },
  { prep: 'längs', kase: 'G', fa: 'در امتدادِ', ex: 'Längs des Ufers stehen alte Bäume.', exFa: 'در امتداد ساحل درختان کهن ایستاده‌اند.', note: 'گاهی با D.', lvl: C1 },
  { prep: 'einschließlich', kase: 'G', fa: 'با احتسابِ', ex: 'Einschließlich der Nebenkosten kostet es 800 Euro.', exFa: 'با احتساب هزینه‌های جانبی ۸۰۰ یورو می‌شود.', lvl: C1 },
  { prep: 'mangels', kase: 'G', fa: 'به‌دلیلِ نبودِ', ex: 'Mangels eines Beweises wurde er freigesprochen.', exFa: 'به‌دلیل نبود مدرک تبرئه شد.', lvl: C1 },
  { prep: 'ungeachtet', kase: 'G', fa: 'علی‌رغمِ', ex: 'Ungeachtet der Warnung fuhr er weiter.', exFa: 'علی‌رغم هشدار به رانندگی ادامه داد.', lvl: C1 },
  { prep: 'kraft', kase: 'G', fa: 'به‌مَدَدِ، به‌اتکای', ex: 'Kraft seines Amtes darf er das entscheiden.', exFa: 'به‌اتکای مقامش می‌تواند تصمیم بگیرد.', note: 'رسمی/حقوقی.', lvl: C1 },
  { prep: 'zwecks', kase: 'G', fa: 'به‌منظورِ', ex: 'Zwecks eines Treffens rief er an.', exFa: 'برای هماهنگی یک دیدار تماس گرفت.', note: 'رسمی.', lvl: C1 },

  /* ───── Wechselpräpositionen (A یا D) ───── */
  { prep: 'an', kase: 'A/D', fa: 'به، کنارِ، (چسبیده) به', ex: 'Ich hänge das Bild an die Wand.', exFa: 'عکس را به دیوار آویزان می‌کنم.', ex2: 'Das Bild hängt an der Wand.', ex2Fa: 'عکس به دیوار آویزان است.', lvl: A12 },
  { prep: 'auf', kase: 'A/D', fa: 'روی', ex: 'Ich lege das Buch auf den Tisch.', exFa: 'کتاب را روی میز می‌گذارم.', ex2: 'Das Buch liegt auf dem Tisch.', ex2Fa: 'کتاب روی میز است.', lvl: A12 },
  { prep: 'hinter', kase: 'A/D', fa: 'پشتِ', ex: 'Er stellt das Auto hinter das Haus.', exFa: 'او ماشین را پشت خانه می‌گذارد.', ex2: 'Das Auto steht hinter dem Haus.', ex2Fa: 'ماشین پشت خانه است.', lvl: A12 },
  { prep: 'in', kase: 'A/D', fa: 'در، به (درون)', ex: 'Wir gehen in die Stadt.', exFa: 'به شهر می‌رویم.', ex2: 'Wir sind in der Stadt.', ex2Fa: 'ما در شهر هستیم.', lvl: A12 },
  { prep: 'neben', kase: 'A/D', fa: 'کنارِ', ex: 'Ich setze mich neben meine Schwester.', exFa: 'کنار خواهرم می‌نشینم.', ex2: 'Ich sitze neben meiner Schwester.', ex2Fa: 'کنار خواهرم نشسته‌ام.', lvl: A12 },
  { prep: 'über', kase: 'A/D', fa: 'بالای، دربارهٔ', ex: 'Er hängt die Lampe über den Tisch.', exFa: 'او چراغ را بالای میز آویزان می‌کند.', ex2: 'Die Lampe hängt über dem Tisch.', ex2Fa: 'چراغ بالای میز آویزان است.', note: 'به معنی «دربارهٔ» (Thema) همیشه +A است: sprechen über +A.', lvl: A12 },
  { prep: 'unter', kase: 'A/D', fa: 'زیرِ، میانِ', ex: 'Die Katze läuft unter den Tisch.', exFa: 'گربه زیر میز می‌دود.', ex2: 'Die Katze liegt unter dem Tisch.', ex2Fa: 'گربه زیر میز خوابیده است.', lvl: A12 },
  { prep: 'vor', kase: 'A/D', fa: 'جلوی، پیش از', ex: 'Er stellt sich vor die Tür.', exFa: 'او جلوی در می‌ایستد.', ex2: 'Er steht vor der Tür.', ex2Fa: 'او جلوی در ایستاده است.', note: 'برای زمان («پیش از») همیشه +D: vor dem Essen.', lvl: A12 },
  { prep: 'zwischen', kase: 'A/D', fa: 'میانِ، بینِ', ex: 'Ich lege das Heft zwischen die Bücher.', exFa: 'دفتر را بین کتاب‌ها می‌گذارم.', ex2: 'Das Heft liegt zwischen den Büchern.', ex2Fa: 'دفتر بین کتاب‌هاست.', lvl: A12 },
];

/** حافظه‌ی کمکی (واقعیت‌های آموزشی): فهرست‌های معروف برای یادسپاری */
export const PREP_MNEMONICS: { kase: PrepKase; title: string; list: string; tip: string }[] = [
  { kase: 'A', title: 'Akkusativ', list: 'durch · für · gegen · ohne · um · bis · entlang · wider', tip: 'یادآور: «FUDGEBOW» (für, um, durch, gegen, entlang, bis, ohne, wider)' },
  { kase: 'D', title: 'Dativ', list: 'aus · außer · bei · mit · nach · seit · von · zu · gegenüber', tip: 'یادآور: «aus-außer-bei-mit-nach-seit-von-zu» (همه همیشه +D)' },
  { kase: 'G', title: 'Genitiv', list: 'während · wegen · trotz · statt (+ بسیاری از حروف رسمی B2)', tip: 'در گفتار روزمره wegen/trotz/während/statt گاهی با D می‌آیند؛ در آزمون و نوشتار رسمی G درست است.' },
  { kase: 'A/D', title: 'Wechselpräpositionen', list: 'an · auf · hinter · in · neben · über · unter · vor · zwischen', tip: 'Wohin? (حرکت) → A · Wo? (مکان/وضعیت) → D' },
];

/* ───────── جستجوی حرف اضافه ───────── */

/** «ä→a، ö→o، ü→u، ß→ss» و نوشتار ae/oe/ue (waehrend، fuer) برای تطبیق بی‌حساس به املای جایگزین */
const fold = (s: string): string =>
  s.toLowerCase()
    .replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss')
    .replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');

/* ───────── افزودن / ویرایش / حذف حروف اضافه (درخواست کاربر) ─────────
 * مثل «فعل + حرف اضافه»:
 *   - افزودهٔ کاربر → wb_prepcase_custom
 *   - ویرایش ردیف پایه → نسخهٔ جایگزین در wb_prepcase_edits با کلید «نام اصلی»
 *   - حذف ردیف پایه → فقط پنهان (wb_prepcase_deleted) و قابل بازیابی؛ دیتاست سورس دست‌نخورده می‌ماند.
 * allPrepCases() همهٔ مصرف‌کننده‌ها (جدول، علامت حالت در واژگان) را هم‌گام نگه می‌دارد. */
const CUSTOM_KEY = 'wb_prepcase_custom';
const EDITS_KEY = 'wb_prepcase_edits';
const DELETED_KEY = 'wb_prepcase_deleted';

const readJSON = <T,>(k: string, d: T): T => {
  try { const v = JSON.parse(localStorage.getItem(k) || ''); return v ?? d; } catch { return d; }
};
const writeJSON = (k: string, v: unknown): void => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };

let _cache: Map<string, PrepEntry> | null = null;
const invalidate = (): void => { _cache = null; };

export const loadPrepCustom = (): PrepEntry[] => {
  const v = readJSON<unknown>(CUSTOM_KEY, []);
  return Array.isArray(v) ? (v as PrepEntry[]).filter(x => x && typeof x.prep === 'string' && x.prep && x.kase) : [];
};
export const savePrepCustom = (list: PrepEntry[]): void => { writeJSON(CUSTOM_KEY, list); invalidate(); };

export const loadPrepEdits = (): Record<string, PrepEntry> => {
  const v = readJSON<unknown>(EDITS_KEY, {});
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, PrepEntry>) : {};
};
export const loadPrepDeleted = (): string[] => {
  const v = readJSON<unknown>(DELETED_KEY, []);
  return Array.isArray(v) ? (v as unknown[]).filter((x): x is string => typeof x === 'string') : [];
};

/** ثبت ویرایش ردیف پایه — کلید = نام اصلی حرف اضافه */
export const upsertPrepEdit = (origPrep: string, e: PrepEntry): Record<string, PrepEntry> => {
  const m = loadPrepEdits();
  m[origPrep] = { ...e, custom: false, editOf: origPrep };
  writeJSON(EDITS_KEY, m); invalidate();
  return m;
};
export const removePrepEdit = (origPrep: string): Record<string, PrepEntry> => {
  const m = loadPrepEdits();
  delete m[origPrep];
  writeJSON(EDITS_KEY, m); invalidate();
  return m;
};
export const deletePrepCase = (origPrep: string): string[] => {
  const ids = [...new Set([...loadPrepDeleted(), origPrep])];
  writeJSON(DELETED_KEY, ids); invalidate();
  return ids;
};
export const restorePrepCase = (origPrep: string): string[] => {
  const ids = loadPrepDeleted().filter(x => x !== origPrep);
  writeJSON(DELETED_KEY, ids); invalidate();
  return ids;
};

/** ردیف‌های پایه با اعمال حذف/ویرایش کاربر */
export const effectivePrepBase = (): PrepEntry[] => {
  const del = new Set(loadPrepDeleted());
  const ed = loadPrepEdits();
  return PREP_CASES.filter(e => !del.has(e.prep)).map(e => ed[e.prep] || e);
};
/** همهٔ حروف اضافه: پایه (با ویرایش/حذف‌ها) + افزودهٔ کاربر */
export const allPrepCases = (): PrepEntry[] => [
  ...effectivePrepBase(),
  ...loadPrepCustom().map(e => ({ ...e, custom: true })),
];

const INDEX = (): Map<string, PrepEntry> => {
  if (_cache) return _cache;
  const m = new Map<string, PrepEntry>();
  for (const e of allPrepCases()) m.set(fold(e.prep), e);
  _cache = m;
  return m;
};

/** برچسب نقش «حرف اضافه» (فارسی/آلمانی/انگلیسی) — مثل «Präposition (حرف اضافه)» */
export const isPrepPos = (pos?: string): boolean =>
  /pr[äa]e?position|preposition|حرف\s*اضافه|^prep\.?$/i.test(String(pos || '').trim());

/** پسوندهای «+A» / «(Akk)» / «+A/D» را از سر واژه برمی‌دارد: «mit +D» → «mit» */
const stripAnn = (de: string): string =>
  String(de || '').trim().replace(/\s*(?:\+|\().*$/, '').replace(/[.,;:!?]+$/, '').trim();

/** ردیف جدول برای این واژه؛ فقط وقتی واژه تک‌کلمه‌ای باشد و در جدول باشد */
export const prepEntryOf = (de: string): PrepEntry | null => {
  const t = stripAnn(de);
  if (!t || /\s/.test(t)) return null;
  return INDEX().get(fold(t)) || null;
};

/**
 * برای نمایش: اگر این واژه حرف اضافه است، یک VP (فعل=خودِ واژه، بدون حرف اضافه، با حالت) برمی‌گرداند
 * تا VerbPhrase همان علامت رنگی A/D/G را کنار آن بگذارد؛ در غیر این صورت null.
 *
 * شرط: برچسب نقش «حرف اضافه» باشد، یا نقش خالی باشد (واژه‌های وارد‌شده بدون pos).
 * اگر نقش چیز دیگری باشد (حرف ربط، قید، فعل، اسم …) دست نمی‌زنیم — مثلاً seit/bis/während
 * می‌توانند حرف ربط هم باشند و حالتی ندارند.
 */
export const prepVPFor = (w: { de: string; pos?: string }): VP | null => {
  const pos = String(w.pos || '').trim();
  if (pos && !isPrepPos(pos)) return null;
  const e = prepEntryOf(w.de);
  if (!e) return null;
  return { id: `${e.prep}|prep`, verb: stripAnn(w.de), prep: '', kase: e.kase, fa: e.fa, ex: e.ex };
};

export const kaseName = (k: PrepKase): string =>
  k === 'A' ? 'Akkusativ' : k === 'D' ? 'Dativ' : k === 'G' ? 'Genitiv' : 'Akkusativ / Dativ';
