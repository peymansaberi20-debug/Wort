/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * prepClozeData.ts — «متن جای‌خالی حروف اضافه» (Präpositionen-Lückentext)
 *
 * الگوی تمرین: متن پیوسته با جای‌خالی حرف اضافه / ادغام (zum, im…) / da(r)- / آرتیکل بعد از حرف اضافه.
 * بانک آفلاین (PC_BANK) همیشه در برنامه است؛ متن‌های تازهٔ AI یا واردشده در آرشیو (localStorage) ذخیره می‌شوند.
 *
 * ▌نشانه‌گذاری متن:   {{پاسخ|پاسخ‌جایگزین ; برچسب ; نکتهٔ فارسی}}
 *    مثال: Ich fahre {{mit;mod;mit + Dativ}} dem Bus {{zur|zu der;kon}} Arbeit.
 *    برچسب و نکته اختیاری‌اند (برچسب پیش‌فرض: kas).
 */
import type { Lvl } from './konnektorenData';

export type PcTag = 'kas' | 'lok' | 'wec' | 'tem' | 'ver' | 'adj' | 'nom' | 'kon' | 'gen' | 'pro' | 'mod' | 'art';

export const PC_TAGS: PcTag[] = ['kas', 'lok', 'wec', 'tem', 'mod', 'ver', 'adj', 'nom', 'kon', 'gen', 'pro', 'art'];

export const PC_TAG_INFO: Record<PcTag, { fa: string; rule: string }> = {
  kas: { fa: 'حالت ثابت حرف اضافه', rule: 'این حرف اضافه همیشه یک حالت ثابت دارد: mit/nach/aus/bei/von/zu/seit/ab + Dativ؛ für/durch/gegen/ohne/um/bis + Akkusativ.' },
  lok: { fa: 'مکان و جهت', rule: 'Wo؟ ← in/an/bei/auf + Dativ؛ Woher؟ ← aus/von؛ Wohin؟ ← nach/in/zu (شهر و کشور بدون آرتیکل: in/nach Wien).' },
  wec: { fa: 'دوحالته (A / D)', rule: 'حروف دوحالته: Wo؟ (جای ثابت) ← Dativ؛ Wohin؟ (حرکت/قرار دادن) ← Akkusativ.' },
  tem: { fa: 'زمانی', rule: 'am + روز/تاریخ/وعده، um + ساعت، im + ماه/فصل، in + دورهٔ زمانی؛ seit/nach/vor/ab/von…bis + Dativ؛ bis بدون آرتیکل.' },
  mod: { fa: 'روش، وسیله و علت', rule: 'mit = با (وسیله/همراهی)، ohne = بدون، durch = از طریق (Akk)، per = از راه، unter + Dativ برای شرایط/نام.' },
  ver: { fa: 'فعل + حرف اضافه', rule: 'فعل، حرف اضافهٔ ثابت خودش را دارد؛ آن را همراه فعل یاد بگیر (warten auf +A، leiden unter +D …).' },
  adj: { fa: 'صفت + حرف اضافه', rule: 'بعضی صفت‌ها حرف اضافهٔ ثابت دارند: bekannt für +A، kritisch gegenüber +D، stolz auf +A.' },
  nom: { fa: 'اسم + حرف اضافه', rule: 'بیشتر اسم‌ها حرف اضافهٔ فعلِ هم‌خانواده را نگه می‌دارند: Interesse an +D، Angst vor +D، Beitrag zu +D، Auszeichnung für +A.' },
  kon: { fa: 'ادغام (zum, zur, im…)', rule: 'حرف اضافه + آرتیکل ادغام می‌شوند: zu dem = zum، zu der = zur، in dem = im، an dem = am، in das = ins.' },
  gen: { fa: 'Genitiv / زبان رسمی', rule: 'wegen، trotz، während، statt، aufgrund، innerhalb، angesichts … + Genitiv (مذکر/خنثی: des + -(e)s؛ مؤنث/جمع: der).' },
  pro: { fa: 'da(r)- / wo(r)-', rule: 'به‌جای حرف اضافه + چیز: da(r)- + حرف اضافه (darauf، dafür، darüber)؛ قبل از حرف صدادار r اضافه می‌شود.' },
  art: { fa: 'آرتیکل بعد از حرف اضافه', rule: 'بعد از حرف اضافه آرتیکل را در حالت درست بگذار (Dativ: dem/der/dem/den؛ Genitiv: des/der/des/der).' },
};

export const PC_LEVELS: Lvl[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export interface PcGap { no: number; ans: string; alts: string[]; tag: PcTag; note: string }
export type PcSeg = { t: 'txt'; x: string } | ({ t: 'gap' } & PcGap);

export interface PcText {
  id: string;
  lvl: Lvl;
  title: string;
  titleFa: string;
  topic: string;
  /** متن با نشانه‌گذاری {{…}} */
  markup: string;
  /** ترجمهٔ فارسی کل متن (بعد از بررسی نشان داده می‌شود) */
  fa: string;
}

/* ───────────────────────── تجزیهٔ نشانه‌گذاری ───────────────────────── */

const GAP_RE = /\{\{([^{}]+)\}\}/g;
const isTag = (s: string): s is PcTag => (PC_TAGS as string[]).includes(s);

export function parsePc(markup: string): PcSeg[] {
  const segs: PcSeg[] = [];
  let last = 0;
  let no = 0;
  GAP_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = GAP_RE.exec(markup))) {
    if (m.index > last) segs.push({ t: 'txt', x: markup.slice(last, m.index) });
    const parts = m[1].split(';').map(s => s.trim());
    const answers = (parts[0] || '').split('|').map(s => s.trim()).filter(Boolean);
    if (answers.length) {
      const tag: PcTag = isTag(parts[1] || '') ? (parts[1] as PcTag) : 'kas';
      const note = parts.slice(isTag(parts[1] || '') ? 2 : 1).join('؛ ').trim();
      segs.push({ t: 'gap', no: ++no, ans: answers[0], alts: answers.slice(1), tag, note });
    }
    last = m.index + m[0].length;
  }
  if (last < markup.length) segs.push({ t: 'txt', x: markup.slice(last) });
  return segs;
}

export const pcGaps = (segs: PcSeg[]): Extract<PcSeg, { t: 'gap' }>[] =>
  segs.filter((s): s is Extract<PcSeg, { t: 'gap' }> => s.t === 'gap');

/** متن کامل با پاسخ‌ها (یا با جای‌خالی) */
export const pcPlain = (segs: PcSeg[], reveal: boolean): string =>
  segs.map(s => (s.t === 'txt' ? s.x : reveal ? s.ans : `(${s.no}) ____`)).join('');

/** جمله‌ای که جای‌خالی در آن است (با پاسخ دلخواه گذاشته می‌شود) */
export function pcSentence(segs: PcSeg[], no: number, fill: string): string {
  const MARK = '\u0001';
  const full = segs.map(s => (s.t === 'txt' ? s.x : s.no === no ? MARK : s.ans)).join('');
  const parts = full.split(/(?<=[.!?])\s+/);
  const hit = parts.find(p => p.includes(MARK)) || '';
  return hit.replace(MARK, fill).trim();
}

/* ───────────────────────── بررسی پاسخ ───────────────────────── */

const CONTR: Record<string, string> = {
  am: 'an dem', im: 'in dem', ans: 'an das', ins: 'in das', aufs: 'auf das', zum: 'zu dem', zur: 'zu der',
  vom: 'von dem', beim: 'bei dem', fürs: 'für das', ums: 'um das', durchs: 'durch das',
  hinterm: 'hinter dem', überm: 'über dem', unterm: 'unter dem', vorm: 'vor dem', übers: 'über das',
  unters: 'unter das', hinters: 'hinter das', aufm: 'auf dem',
};

/** هم‌ارزسازی: حروف کوچک، فاصله، نقطه‌گذاری و ادغام‌ها (zur = zu der) */
export function normPc(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/[.,;:!?„“”"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map(w => CONTR[w] ?? w)
    .join(' ');
}

export function isPcCorrect(given: string, g: { ans: string; alts: string[] }): boolean {
  const x = normPc(given);
  if (!x) return false;
  return [g.ans, ...g.alts].some(a => normPc(a) === x);
}

/** راهنمای کوتاه وقتی جواب نزدیک است (مثلاً حرف اضافه درست ولی ادغام/آرتیکل نه) */
export function pcNearHint(given: string, g: { ans: string; alts: string[] }): string {
  const x = normPc(given);
  if (!x) return '';
  for (const a of [g.ans, ...g.alts]) {
    const full = normPc(a);
    if (full.split(' ')[0] === x && full !== x) return 'حرف اضافه درست است؛ آرتیکل/ادغام را کامل کن.';
    if (x.split(' ')[0] === full.split(' ')[0] && full !== x) return 'حرف اضافه درست است؛ آرتیکلت با حالت دستوری نمی‌خواند.';
  }
  return '';
}

/* ───────────────────────── اعتبارسنجی متن ساخته‌شده ───────────────────────── */

export function validatePc(markup: string, minGaps = 4): { ok: boolean; error?: string; gaps: number } {
  const segs = parsePc(markup);
  const gaps = pcGaps(segs);
  const open = (markup.match(/\{\{/g) || []).length;
  const close = (markup.match(/\}\}/g) || []).length;
  if (open !== close) return { ok: false, error: 'آکولادهای {{ }} جور نیستند.', gaps: gaps.length };
  if (gaps.length < minGaps) return { ok: false, error: `فقط ${gaps.length} جای خالی پیدا شد.`, gaps: gaps.length };
  if (segs.filter(s => s.t === 'txt').join('').length < 40) return { ok: false, error: 'متن خیلی کوتاه است.', gaps: gaps.length };
  for (const g of gaps) if (g.ans.split(' ').length > 3) return { ok: false, error: `پاسخ ${g.no} بیش از حد بلند است.`, gaps: gaps.length };
  return { ok: true, gaps: gaps.length };
}

/* ───────────────────────── بانک آفلاین ───────────────────────── */

const T = (id: string, lvl: Lvl, title: string, titleFa: string, topic: string, markup: string, fa: string): PcText =>
  ({ id, lvl, title, titleFa, topic, markup: markup.replace(/\s*\n\s*/g, ' ').trim(), fa });

export const PC_BANK: PcText[] = [
  T('pc-lamarr', 'B1', 'Hedy Lamarr', 'هدی لامار', 'Biografie',
    `{{Auf;wec;Auf dem Foto: Wo؟ ← Dativ}} dem Foto posiert Hedy Lamarr als junge Schauspielerin {{in;wec;in + Dativ: در لباس}} einem eleganten Abendkleid.
     Hedy Lamarr war nicht nur eine weltberühmte Schauspielerin, sondern auch eine sehr begabte Erfinderin. Sie wurde 1914 {{in;lok}} Wien geboren.
     1930 begann sie ihre Karriere {{am|an einem;wec;am = an dem}} Theater und später {{in;lok}} Hollywood.
     {{Während;gen;während + Genitiv}} des Zweiten Weltkriegs entwickelte sie gemeinsam {{mit;kas}} einem Komponisten ein Funksteuerungssystem {{für;kas;für + Akkusativ: برای}} Torpedos.
     Diese Erfindung gilt als Vorläufer der heutigen WLAN-Technologie.
     {{In;tem;in ihrem Leben: in + Dativ}} ihrem Leben erhielt sie viele Auszeichnungen {{für;nom;Auszeichnung für +A}} ihre Beiträge {{zur;nom;Beitrag zu +D (zu + der = zur)}} Technik und {{zur;nom}} Kunst.`,
    'روی عکس، هدی لامار به‌عنوان بازیگری جوان با لباس شبی شیک ژست گرفته است. او فقط بازیگری مشهور جهانی نبود، مخترعی بسیار با‌استعداد هم بود. در ۱۹۱۴ در وین به دنیا آمد. در ۱۹۳۰ کارش را در تئاتر و بعد در هالیوود شروع کرد. در جنگ جهانی دوم همراه یک آهنگساز سیستم کنترل رادیویی برای اژدر ساخت؛ این اختراع پیش‌درآمد فناوری وای‌فای امروزی شمرده می‌شود. در زندگی‌اش جوایز زیادی برای سهمش در فناوری و هنر گرفت.'),

  T('pc-rosenstein', 'B1', 'Erna Rosenstein', 'ارنا روزنشتاین', 'Biografie',
    `{{Auf;wec}} diesem Bild sieht man die Künstlerin Erna Rosenstein {{in;wec}} ihrem Atelier in Warschau, wo sie lange Zeit lebte.
     Sie wurde 1913 {{in;lok}} Lemberg geboren und wuchs {{in;lok}} Krakau auf. Von 1932 bis 1934 studierte sie {{an;kas;studieren an +D}} der Wiener Frauenakademie.
     Im Zweiten Weltkrieg musste sie {{vor;ver;fliehen vor +D}} den Nationalsozialisten fliehen, um ihr Leben zu retten.
     Später entwickelte sie einen einzigartigen Stil {{in;wec}} der surrealistischen Malerei und Collage. Sie arbeitete oft {{mit;mod}} Materialien, die sie im Alltag fand, und schuf damit bizarre Welten.
     Obwohl sie viel {{unter;ver;leiden unter +D}} dem Krieg litt, blieb sie kreativ und malte {{bis;tem;bis ins hohe Alter}} ins hohe Alter.
     {{Im;tem;im Sommer = in dem Sommer}} Sommer 2026 eröffnete das Untere Belvedere in Wien erstmals in Österreich eine große Retrospektive {{zu;nom;Retrospektive zu +D}} ihrem Werk.`,
    'در این تصویر هنرمند ارنا روزنشتاین را در کارگاهش در ورشو می‌بینیم، جایی که مدت‌ها زندگی کرد. او در ۱۹۱۳ در لمبرگ به دنیا آمد و در کراکوف بزرگ شد. از ۱۹۳۲ تا ۱۹۳۴ در آکادمی زنان وین درس خواند. در جنگ جهانی دوم برای نجات جانش مجبور شد از نازی‌ها فرار کند. بعدها سبکی بی‌همتا در نقاشی و کولاژ سورئالیستی ساخت، اغلب با مصالحی کار می‌کرد که در زندگی روزمره می‌یافت. با وجود رنج بسیار از جنگ، خلاق ماند و تا پیری نقاشی کرد. در تابستان ۲۰۲۶ بلودره پایینی در وین برای نخستین بار در اتریش یک گذشته‌نگر بزرگ از آثارش برگزار کرد.'),

  T('pc-bernhard', 'B2', 'Thomas Bernhard', 'توماس برنهارد', 'Biografie',
    `{{Auf;wec}} dem Foto sieht man Thomas Bernhard im Café Bräunerhof {{in;lok}} Wien. Er wurde 1931 {{in;lok}} Heerlen geboren und wuchs {{in;wec}} einer schwierigen Familie auf.
     Seine Kindheit war geprägt {{von;ver;geprägt sein von +D}} Krankheit und dem Tod seines Großvaters. Später studierte er {{am;kon;am = an dem}} Mozarteum in Salzburg Schauspiel und Regie.
     Er arbeitete zunächst als Gerichtsreporter {{bei|für;lok;bei einer Zeitung}} einer Zeitung, entschied sich dann allerdings {{für;ver;sich entscheiden für +A}} das Schreiben.
     Seine Texte waren oft sehr kritisch {{gegenüber;adj;kritisch gegenüber +D}} der österreichischen Gesellschaft und der Politik.
     Er sprach offen {{über;ver;sprechen über +A}} die Verbrechen der Nationalsozialisten und die Heuchelei {{in;lok}} Österreich.
     Viele Menschen {{in;lok}} seinem Land lehnten ihn {{wegen;gen;wegen + Genitiv}} seiner scharfen Kritik ab, doch international wurde er {{von;mod;Passiv: von + Dativ (Urheber)}} vielen Menschen sehr geschätzt.
     Er starb 1989 {{an;ver;sterben an +D}} einer schweren Krankheit und hinterließ ein großes Werk {{aus;kas;aus + Dativ: تشکیل‌شده از}} Romanen, Erzählungen und Dramen.`,
    'روی عکس توماس برنهارد را در کافهٔ برونرهوف در وین می‌بینیم. او در ۱۹۳۱ در هرلن به دنیا آمد و در خانواده‌ای دشوار بزرگ شد. کودکی‌اش را بیماری و مرگ پدربزرگش رقم زد. بعدها در موتزارتئوم سالزبورگ بازیگری و کارگردانی خواند. ابتدا خبرنگار دادگاه یک روزنامه بود، اما سپس نوشتن را برگزید. متن‌هایش اغلب نسبت به جامعه و سیاست اتریش بسیار انتقادی بود. او آشکارا دربارهٔ جنایات نازی‌ها و ریاکاری در اتریش حرف می‌زد. بسیاری از هم‌وطنانش به‌خاطر انتقاد تندش او را رد کردند، اما در سطح جهانی بسیاری او را بسیار ارج نهادند. او در ۱۹۸۹ بر اثر بیماری درگذشت و اثری بزرگ از رمان، داستان و نمایشنامه به جا گذاشت.'),

  T('pc-firnberg', 'B1', 'Hertha Firnberg', 'هرتا فیرنبرگ', 'Biografie',
    `{{Auf;wec}} diesem Bild sieht man die österreichische Politikerin Hertha Firnberg. 1909 wurde sie {{in;lok}} Wien geboren.
     Sie engagierte sich früh {{in|bei;ver;sich engagieren in/bei +D}} der Sozialistischen Partei Österreichs (SPÖ).
     {{Ab;tem;ab + Dativ: از … به بعد}} 1963 war sie Abgeordnete {{zum;nom;Abgeordnete zu +D (zu dem = zum)}} Nationalrat, und 1970 wurde sie {{zur;ver;zu etwas ernannt werden}} Wissenschaftsministerin ernannt.
     Sie war die erste Frau {{in;wec}} diesem Amt. Sie setzte sich stark {{für;ver;sich einsetzen für +A}} die Rechte der Frauen ein.
     {{Für;nom}} ihre Arbeit erhielt sie viele Ehrungen. Hertha Firnberg starb 1994 {{in;lok}} Wien.`,
    'در این تصویر سیاستمدار اتریشی هرتا فیرنبرگ را می‌بینیم. او در ۱۹۰۹ در وین به دنیا آمد. از جوانی در حزب سوسیالیست اتریش فعال بود. از ۱۹۶۳ نمایندهٔ پارلمان بود و در ۱۹۷۰ به وزارت علوم منصوب شد. او نخستین زن در این مقام بود و قاطعانه برای حقوق زنان تلاش می‌کرد. برای کارش افتخارهای بسیار گرفت. هرتا فیرنبرگ در ۱۹۹۴ در وین درگذشت.'),

  T('pc-ludwig', 'B1', 'Christa Ludwig', 'کریستا لودویگ', 'Biografie',
    `{{Auf;wec}} dem Bild ist die berühmte Opernsängerin Christa Ludwig {{zu;ver;zu sehen sein}} sehen. Die Sängerin wurde 1928 {{in;lok}} Berlin geboren, wuchs aber {{in;lok}} Aachen auf.
     Sie studierte {{an;kas;studieren an +D}} der Musikhochschule {{in;lok}} Frankfurt. Später sang sie {{an|in;lok}} vielen großen Opernhäusern, zum Beispiel {{an;lok}} der Wiener Staatsoper und {{an;lok}} der Metropolitan Opera {{in;lok}} New York.
     Sie war bekannt {{für;adj;bekannt für +A}} ihre kraftvolle Stimme und ihre Darstellung {{von;nom;Darstellung von +D}} Rollen {{in;wec}} Opern {{von;mod;von = اثر (آفریننده)}} Wagner und Strauss.
     {{Für;nom}} ihr Engagement {{für;nom;Engagement für +A}} die Musik erhielt sie viele Auszeichnungen.`,
    'در این تصویر خوانندهٔ اپرای مشهور کریستا لودویگ دیده می‌شود. او در ۱۹۲۸ در برلین به دنیا آمد اما در آخن بزرگ شد. در دانشکدهٔ موسیقی فرانکفورت درس خواند. بعدها در بسیاری از سالن‌های بزرگ اپرا خواند، از جمله اپرای دولتی وین و متروپولیتن نیویورک. او به صدای نیرومندش و ایفای نقش در اپراهای واگنر و اشتراوس شهرت داشت. برای تعهدش به موسیقی جوایز بسیار گرفت.'),

  T('pc-jelinek', 'B1', 'Elfriede Jelinek', 'النفریده یلینک', 'Biografie',
    `Elfriede Jelinek ist eine der wichtigsten Autorinnen Österreichs. {{Auf;wec}} dem Bild steht sie {{auf;wec}} der Bühne, kurz nachdem sie den Nobelpreis {{für;nom;Preis für +A}} Literatur erhalten hatte.
     Sie wurde 1946 {{in;lok}} Mürzzuschlag geboren und studierte später {{an;kas}} der Universität Wien Musik und Theaterwissenschaft.
     Schon früh kritisierte sie {{in;wec}} ihren Werken die Gesellschaft und die Rolle der Frau {{in;wec}} der patriarchalischen Struktur.
     2004 bekam sie den Nobelpreis {{für;nom}} Literatur. Wegen einer Angststörung lehnte sie es jedoch ab, {{zu;lok;zu + Dativ (Veranstaltung)}} der Preisverleihung {{nach;lok;nach + Stadt}} Stockholm zu reisen, und ließ sich {{per|durch;mod;per + Akkusativ: از راه}} Videobotschaft zuschalten.
     Heute lebt sie zurückgezogen {{in;lok}} Wien und schreibt weiterhin.`,
    'النفریده یلینک یکی از مهم‌ترین نویسندگان اتریش است. در این تصویر او روی صحنه ایستاده، اندکی پس از دریافت جایزهٔ نوبل ادبیات. او در ۱۹۴۶ در مورتسوشلاگ به دنیا آمد و بعدها در دانشگاه وین موسیقی و تئاتر خواند. از همان اوایل در آثارش از جامعه و نقش زن در ساختار مردسالار انتقاد می‌کرد. در ۲۰۰۴ نوبل ادبیات گرفت. اما به‌خاطر اختلال اضطراب از سفر به استکهلم برای مراسم خودداری کرد و با پیام ویدیویی حاضر شد. امروز گوشه‌گیر در وین زندگی می‌کند و همچنان می‌نویسد.'),

  T('pc-freud', 'B2', 'Sigmund Freud', 'زیگموند فروید', 'Biografie',
    `{{Auf;wec}} dem Foto sieht man den Begründer der Psychoanalyse Sigmund Freud {{in;wec}} seinem berühmten Arbeitszimmer {{in;lok}} Wien.
     Er wurde 1856 {{in;lok}} Freiberg geboren und wuchs {{in;lok}} Wien auf, wo seine Familie lebte.
     {{Nach;tem}} seinem Medizinstudium {{an;kas}} der Universität Wien spezialisierte er sich {{auf;ver;sich spezialisieren auf +A}} die Behandlung {{von;nom;Behandlung von +D}} Nervenkrankheiten.
     Freud entwickelte eine neue Methode, {{bei|in;kas;bei der = in der}} der Patient:innen {{über;ver;sprechen über +A}} ihre Träume und Erinnerungen sprachen.
     Er glaubte, dass viele Probleme {{im;lok;im = in dem}} Unterbewusstsein {{der;art;Genitiv Plural: der Menschen}} Menschen verborgen lagen.
     Seine Theorien waren oft sehr umstritten {{in;wec}} der wissenschaftlichen Welt, doch er fand viele Anhänger {{auf;lok;auf der ganzen Welt}} der ganzen Welt.
     Als die Nationalsozialisten 1938 Österreich annektierten, musste er {{nach;lok}} London fliehen, weil er jüdischer Herkunft war. Dort starb er 1939 {{an;ver;sterben an +D}} Krebs.
     Seine vier Schwestern blieben {{nach;tem;nach + Dativ}} seiner Flucht {{in;lok}} Wien zurück. 1938 wurden sie {{von;mod;Passiv: von + Dativ}} den Nazis verfolgt und {{im;tem}} Jahr 1942 {{in;lok}} Konzentrationslagern ermordet.
     Sigmund Freuds Einfluss {{auf;nom;Einfluss auf +A}} die moderne Psychologie ist {{bis;tem;bis heute}} heute sehr groß.`,
    'روی عکس بنیان‌گذار روانکاوی، زیگموند فروید، را در اتاق کار معروفش در وین می‌بینیم. او در ۱۸۵۶ در فرایبرگ به دنیا آمد و در وین بزرگ شد. پس از تحصیل پزشکی در دانشگاه وین در درمان بیماری‌های عصبی تخصص گرفت. او روشی نو ساخت که در آن بیماران دربارهٔ رؤیاها و خاطراتشان حرف می‌زدند. باور داشت بسیاری از مشکلات در ناخودآگاه انسان نهفته‌اند. نظریه‌هایش در دنیای علم بحث‌برانگیز بود اما در سراسر جهان پیرو یافت. وقتی نازی‌ها در ۱۹۳۸ اتریش را ضمیمه کردند، چون یهودی بود مجبور به فرار به لندن شد و در ۱۹۳۹ بر اثر سرطان درگذشت. چهار خواهرش پس از فرار او در وین ماندند، نازی‌ها آن‌ها را تعقیب کردند و در ۱۹۴۲ در اردوگاه‌ها کشته شدند. تأثیر فروید بر روان‌شناسی مدرن تا امروز بسیار زیاد است.'),

  T('pc-gerstl', 'B1', 'Elfriede Gerstl', 'النفریده گرشتل', 'Biografie',
    `{{Auf;wec}} dem Foto sieht man Elfriede Gerstl {{bei;lok;bei einer Lesung}} einer Lesung. Elfriede Gerstl war eine österreichische Schriftstellerin und Dichterin. Sie wurde 1932 {{in;lok}} Wien geboren.
     Als Kind überlebte sie den Nationalsozialismus {{in;wec}} Verstecken {{in;lok}} Wien. {{Bis;tem;bis + بدون آرتیکل}} 1972 lebte sie {{in;lok}} Berlin und kehrte dann {{nach;lok}} Wien zurück.
     Ihre Werke handelten oft {{von;ver;handeln von +D}} dem Alltag und den Herausforderungen {{von|der;nom;Herausforderungen von / der Frauen}} Frauen.
     {{Für;nom}} ihre Gedichte erhielt sie 1999 den Erich-Fried-Preis. {{Nach;tem}} ihrem Tod 2009 hinterließ sie ein umfangreiches literarisches Werk, das {{bis;tem}} heute geschätzt wird.`,
    'روی عکس النفریده گرشتل را در یک جلسهٔ شعرخوانی می‌بینیم. او نویسنده و شاعری اتریشی بود و در ۱۹۳۲ در وین به دنیا آمد. در کودکی دورهٔ نازی را در مخفیگاه‌هایی در وین زنده ماند. تا ۱۹۷۲ در برلین زندگی کرد و سپس به وین بازگشت. آثارش اغلب دربارهٔ زندگی روزمره و چالش‌های زنان بود. برای اشعارش در ۱۹۹۹ جایزهٔ اریش فرید را گرفت. پس از مرگش در ۲۰۰۹ اثری گسترده بر جا گذاشت که تا امروز ارج نهاده می‌شود.'),

  T('pc-helfer', 'B2', 'Monika Helfer', 'مونیکا هلفر', 'Biografie',
    `Monika Helfer war eine österreichische Schriftstellerin. Sie wurde 1947 {{in;lok}} Au {{im;lok;im = in dem}} Bregenzerwald (Vorarlberg) geboren und wuchs {{in;wec}} einer Familie {{mit;kas}} mehreren Geschwistern auf.
     Ihre Erfahrungen {{in;wec}} der Familie haben ihr literarisches Werk stark beeinflusst. {{Nach;tem}} ihrer Schulzeit begann sie, sich {{für;ver;sich interessieren für +A}} Literatur und das Schreiben zu interessieren.
     {{In;wec}} ihren Büchern beschäftigte sie sich {{vor;kas;vor allem}} allem {{mit;ver;sich beschäftigen mit +D}} dem Leben der Menschen, mit Familiengeschichten und schwierigen Beziehungen {{zwischen;wec;zwischen + Dativ}} Eltern und Kindern.
     Dabei erzählte sie oft {{von;ver;erzählen von +D}} Menschen {{aus;kas;aus + Dativ}} einfachen Verhältnissen und {{von;ver}} ihren persönlichen Schicksalen.
     Besonders bekannt wurde sie {{durch;mod;durch + Akkusativ}} ihren Roman „Die Bagage“, der 2020 erschien. {{Darin;pro;darin = in diesem Roman}} beschrieb sie das Leben ihrer Großmutter {{während;gen;während + Genitiv}} des Ersten Weltkriegs.
     {{Für;nom}} ihre literarischen Leistungen erhielt sie mehrere Preise. Sie gehörte {{zu;ver;gehören zu +D}} den bedeutendsten österreichischen Autorinnen der Gegenwart.
     Sie starb {{am;tem;am + Datum}} 2. August 2026 {{an;ver;sterben an +D}} den Folgen eines Sturzes.`,
    'مونیکا هلفر نویسنده‌ای اتریشی بود. او در ۱۹۴۷ در آو در برگنتسروالد (فورارلبرگ) به دنیا آمد و در خانواده‌ای با چند خواهر و برادر بزرگ شد. تجربه‌هایش در خانواده بر آثارش به‌شدت اثر گذاشت. پس از دوران مدرسه به ادبیات و نوشتن علاقه‌مند شد. در کتاب‌هایش بیش از همه به زندگی آدم‌ها، داستان خانواده‌ها و رابطه‌های دشوار والدین و فرزندان می‌پرداخت و از آدم‌هایی با شرایط ساده و سرنوشت شخصی‌شان می‌گفت. با رمان «باگاژ» که ۲۰۲۰ منتشر شد شهرت یافت؛ در آن زندگی مادربزرگش را در جنگ جهانی اول روایت کرد. برای دستاوردهای ادبی‌اش جوایز بسیار گرفت و از مهم‌ترین نویسندگان امروز اتریش بود. او در ۲ اوت ۲۰۲۶ بر اثر پیامدهای یک سقوط درگذشت.'),

  T('pc-plaschg', 'B2', 'Anja Plaschg (Soap&Skin)', 'آنیا پلاشگ (سوپ‌اندسکین)', 'Biografie',
    `Anja Plaschg wurde 1990 {{in;lok}} der Steiermark {{in;lok}} Österreich geboren. Schon {{in;tem;in ihrer Jugend}} ihrer Jugend interessierte sie sich {{für;ver;sich interessieren für +A}} Musik und begann {{mit;ver;beginnen mit +D}} dem Klavierspielen.
     {{Unter;mod;unter dem Namen: با نام}} dem Künstlernamen Soap&Skin wurde sie {{in;lok}} Österreich und {{im;lok}} Ausland bekannt.
     {{In;wec}} ihren Liedern verbindet sie klassische Musik {{mit;ver;verbinden mit +D}} modernen Klängen. Großen Einfluss {{auf;nom;Einfluss auf +A}} ihre Musik hatten klassische Komponisten.
     {{Nach;tem}} ersten Konzerten {{in;wec}} kleinen Clubs trat sie später {{auf;wec;auf + Dativ}} großen Bühnen in Europa auf.
     {{Neben;kas;neben + Dativ}} der Musik arbeitete sie auch {{an|bei;ver;mitarbeiten an/bei +D}} Filmen und Theaterprojekten mit.
     {{In;wec}} ihren Texten geht es oft {{um;ver;es geht um +A}} Verlust und Einsamkeit. {{Wegen|Aufgrund;gen}} ihrer besonderen Stimme und ihres ungewöhnlichen Stils erhielt sie viele Preise.
     Heute gehört Anja Plaschg {{zu;ver;gehören zu +D}} den bekanntesten Künstlerinnen {{aus|von;kas}} Österreich.`,
    'آنیا پلاشگ در ۱۹۹۰ در اشتایرمارک اتریش به دنیا آمد. از نوجوانی به موسیقی علاقه داشت و با پیانو شروع کرد. با نام هنری سوپ‌اندسکین در اتریش و خارج شناخته شد. در ترانه‌هایش موسیقی کلاسیک را با صداهای مدرن می‌آمیزد و آهنگسازان کلاسیک بر موسیقی‌اش تأثیر زیاد داشته‌اند. پس از کنسرت‌های اول در کلوپ‌های کوچک، بعدها روی صحنه‌های بزرگ اروپا اجرا کرد. افزون بر موسیقی در فیلم و تئاتر هم همکاری می‌کرد. در متن‌هایش اغلب از فقدان و تنهایی می‌گوید. به‌خاطر صدای ویژه و سبک غیرمعمولش جوایز بسیاری گرفت و امروز از شناخته‌شده‌ترین هنرمندان زن اتریش است.'),

  /* ───────────── متن‌های موضوعی (غیر زندگی‌نامه) ───────────── */

  T('pc-alltag', 'A2', 'Mein Tag in Graz', 'روز من در گراتس', 'Alltag',
    `Ich wohne {{seit;tem;seit + Dativ}} drei Jahren {{in;lok}} Graz. Jeden Morgen stehe ich {{um;tem;um + ساعت}} sieben Uhr auf. {{Nach;tem}} dem Frühstück fahre ich {{mit;mod;mit + Dativ: وسیله}} dem Fahrrad {{zur;kon;zu der = zur}} Arbeit.
     Ich arbeite {{bei;lok;bei + شرکت}} einer kleinen Firma {{in;wec}} der Innenstadt. {{Am;tem;am Mittag}} Mittag esse ich oft {{mit;kas}} meinen Kollegen {{in;wec}} der Kantine.
     {{Nach;tem}} der Arbeit gehe ich {{in;wec;Wohin؟ ← in + Akkusativ}} den Supermarkt und kaufe etwas {{zum;kon;zu dem = zum}} Abendessen ein.
     Am Abend treffe ich mich oft {{mit;ver;sich treffen mit +D}} Freunden, und {{vor;tem;vor + Dativ}} dem Schlafen lese ich noch ein Buch.`,
    'من سه سال است در گراتس زندگی می‌کنم. هر صبح ساعت هفت بیدار می‌شوم. بعد از صبحانه با دوچرخه به سر کار می‌روم. در یک شرکت کوچک در مرکز شهر کار می‌کنم. ظهر اغلب با همکارانم در کافه‌تریا غذا می‌خورم. بعد از کار به سوپرمارکت می‌روم و چیزی برای شام می‌خرم. عصر اغلب با دوستان قرار می‌گذارم و پیش از خواب هم کمی کتاب می‌خوانم.'),

  T('pc-umzug', 'A2', 'Der Umzug', 'اسباب‌کشی', 'Wohnung',
    `Gestern sind wir {{in;wec;Wohin؟ ← in + Akkusativ}} eine neue Wohnung gezogen. Die Möbel stehen noch {{auf;wec;Wo؟ ← auf + Dativ}} dem Flur.
     Zuerst stellen wir den Tisch {{in;wec}} die Küche und die Stühle {{um;kas;um + Akkusativ}} den Tisch. Das Sofa kommt {{an;wec;Wohin؟ ← an + Akkusativ}} die Wand, und das Bild hängen wir {{über;wec}} das Sofa.
     {{Neben;wec;Wo؟ ← neben + Dativ}} dem Fenster steht schon eine Lampe. Die Katze sitzt {{auf;wec}} dem Sofa und schaut {{aus;kas;aus + Dativ}} dem Fenster.
     Mein Bruder legt den Teppich {{unter;wec;Wohin؟ ← unter + Akkusativ}} den Tisch. Meine Schlüssel liegen {{zwischen;wec}} den Kartons {{hinter;wec;Wo؟ ← hinter + Dativ}} der Tür.`,
    'دیروز به یک آپارتمان جدید نقل مکان کردیم. اثاثیه هنوز روی راهرو است. اول میز را به آشپزخانه می‌بریم و صندلی‌ها را دور میز می‌گذاریم. مبل به کنار دیوار می‌رود و تابلو را بالای مبل آویزان می‌کنیم. کنار پنجره یک چراغ ایستاده. گربه روی مبل نشسته و از پنجره نگاه می‌کند. برادرم فرش را زیر میز می‌گذارد. کلیدهایم بین کارتن‌ها، پشت در، است.'),

  T('pc-urlaub', 'B1', 'Urlaub in Italien', 'تعطیلات در ایتالیا', 'Reise',
    `Wir freuen uns schon seit Wochen {{auf;ver;sich freuen auf +A (آینده)}} unseren Urlaub. {{Im;tem}} August fahren wir {{nach;lok}} Italien, genauer gesagt {{an;lok;an die Adria (Akk)}} die Adria.
     Mein Mann kümmert sich {{um;ver;sich kümmern um +A}} die Hotelbuchung, und ich sorge {{für;ver;sorgen für +A}} die Reiseroute. Wir rechnen {{mit;ver;rechnen mit +D}} viel Verkehr, deshalb fahren wir schon {{vor;tem}} Sonnenaufgang los.
     {{Bei;mod;bei + Dativ: در شرایط}} schönem Wetter liegen wir den ganzen Tag {{am;wec;am = an dem}} Strand, und bei Regen besuchen wir Museen {{in;wec}} der Umgebung.
     {{Trotz;gen;trotz + Genitiv}} der hohen Preise wollen wir nicht {{auf;ver;verzichten auf +A}} gutes Essen verzichten.
     {{Nach;tem}} dem Urlaub müssen wir uns {{bei;ver;sich bedanken bei +D}} unseren Nachbarn {{für;ver;sich bedanken für +A}} ihre Hilfe bedanken, denn sie gießen {{während;gen}} unserer Abwesenheit die Blumen.`,
    'از هفته‌ها پیش برای تعطیلاتمان ذوق داریم. در اوت به ایتالیا، دقیق‌تر به کنار دریای آدریاتیک، می‌رویم. شوهرم رزرو هتل را انجام می‌دهد و من مسیر سفر را. منتظر ترافیک زیاد هستیم و برای همین قبل از طلوع آفتاب راه می‌افتیم. در هوای خوب تمام روز کنار ساحل دراز می‌کشیم و در باران به موزه‌های اطراف می‌رویم. با وجود قیمت‌های بالا نمی‌خواهیم از غذای خوب بگذریم. بعد از تعطیلات باید از همسایه‌هایمان برای کمکشان تشکر کنیم، چون در غیاب ما گل‌ها را آب می‌دهند.'),

  T('pc-bewerbung', 'B1', 'Die Bewerbung', 'درخواست کار', 'Arbeit',
    `Sehr geehrte Frau Berger, {{mit;mod;mit großem Interesse}} großem Interesse habe ich Ihre Anzeige {{in;wec}} der Zeitung gelesen. Ich bewerbe mich {{um;ver;sich bewerben um +A}} die Stelle als Projektleiter {{bei;lok;bei + شرکت}} Ihrer Firma.
     {{Seit;tem}} fünf Jahren arbeite ich {{in;wec}} einem Softwareunternehmen in Linz. {{Während;gen;während + Genitiv}} dieser Zeit habe ich viel Erfahrung {{in;nom;Erfahrung in +D (حوزه)}} der Teamleitung gesammelt.
     {{Nach;tem}} meinem Studium an der Universität Linz habe ich mich {{auf;ver;sich spezialisieren auf +A}} Datenanalyse spezialisiert. Ich interessiere mich {{für;ver;sich interessieren für +A}} neue Technologien und habe großes Interesse {{an;nom;Interesse an +D}} internationalen Projekten.
     Zu meinen Stärken gehört die Fähigkeit {{zur;nom;Fähigkeit zu +D (zu der = zur)}} Zusammenarbeit. {{Über;ver;sich freuen über +A (حال)}} eine Einladung {{zu;nom;Einladung zu +D}} einem Gespräch würde ich mich sehr freuen. Mit freundlichen Grüßen`,
    'خانم برگر گرامی، با علاقهٔ زیاد آگهی شما را در روزنامه خواندم. برای پست مدیر پروژه در شرکت شما درخواست می‌دهم. پنج سال است در یک شرکت نرم‌افزاری در لینتس کار می‌کنم و در این مدت تجربهٔ زیادی در رهبری تیم کسب کرده‌ام. پس از تحصیلاتم در دانشگاه لینتس در تحلیل داده تخصص گرفتم. به فناوری‌های نو علاقه دارم و به پروژه‌های بین‌المللی علاقهٔ زیادی نشان می‌دهم. توانایی همکاری از نقاط قوت من است. از دعوت به مصاحبه بسیار خوشحال می‌شوم. با احترام.'),

  T('pc-arzt', 'B1', 'Beim Arzt', 'پیش دکتر', 'Gesundheit',
    `{{Seit;tem}} zwei Wochen leide ich {{unter;ver;leiden unter +D}} starken Kopfschmerzen. Deshalb gehe ich heute {{zu;lok;Wohin؟ zu + شخص}} meiner Hausärztin.
     Sie fragt mich {{nach;ver;fragen nach +D}} meinen Beschwerden, und ich antworte {{auf;ver;antworten auf +A}} ihre Fragen. Sie rät mir {{zu;ver;raten zu +D}} mehr Bewegung {{an;lok;an der frischen Luft}} der frischen Luft.
     Außerdem soll ich {{auf;ver;achten auf +A}} meine Ernährung achten und {{vor;tem;vor + Dativ}} dem Schlafen nicht mehr auf das Handy schauen.
     {{Gegen;mod;gegen + Akkusativ}} die Schmerzen verschreibt sie mir Tabletten, die ich zweimal {{am;tem;am Tag}} Tag nehmen soll.
     {{Trotz;gen}} meiner Sorgen fühle ich mich {{nach;tem}} dem Gespräch schon besser. Ich bedanke mich {{bei;ver;sich bedanken bei +D}} der Ärztin {{für;ver;sich bedanken für +A}} ihre Hilfe.`,
    'دو هفته است از سردرد شدید رنج می‌برم. برای همین امروز پیش پزشک خانوادگی‌ام می‌روم. او از شکایت‌هایم می‌پرسد و من به سؤال‌هایش جواب می‌دهم. به من حرکت بیشتر در هوای آزاد را توصیه می‌کند. گفته مواظب تغذیه‌ام باشم و پیش از خواب دیگر به گوشی نگاه نکنم. برای درد قرص می‌نویسد که باید روزی دو بار بخورم. با وجود نگرانی‌هایم بعد از گفتگو حالم بهتر است. از دکتر بابت کمکش تشکر می‌کنم.'),

  T('pc-klima', 'B2', 'Klimaschutz im Alltag', 'حفاظت از اقلیم در زندگی روزمره', 'Umwelt',
    `{{Angesichts;gen;angesichts + Genitiv}} der steigenden Temperaturen fordern viele Experten mehr Engagement {{für;nom;Engagement für +A}} den Klimaschutz. {{Laut;kas;laut + Dativ (یا Genitiv)}} einer aktuellen Studie haben viele Menschen Angst {{vor;nom;Angst vor +D}} den Folgen des Klimawandels.
     {{Dank;kas;dank + Dativ/Genitiv}} moderner Technik lässt sich der Energieverbrauch {{in;wec}} Gebäuden deutlich senken. {{Innerhalb;gen;innerhalb + Genitiv}} des nächsten Jahrzehnts soll der Anteil erneuerbarer Energien {{auf;ver;steigen auf +A (رسیدن به)}} 80 Prozent steigen.
     Viele Bürger interessieren sich {{dafür;pro;sich interessieren für → dafür}}, ihren Alltag nachhaltiger zu gestalten, und denken {{darüber;pro;nachdenken über → darüber}} nach, weniger Auto zu fahren.
     Ob das {{zum|zu dem;kon;führen zu: zu dem = zum}} Erfolg führt, hängt {{von;ver;abhängen von +D}} der Politik ab. {{Aufgrund;gen}} der Dringlichkeit sollte man nicht länger {{auf;ver;warten auf +A}} perfekte Lösungen warten.`,
    'با توجه به افزایش دما، بسیاری از کارشناسان تعهد بیشتر برای حفاظت از اقلیم می‌خواهند. طبق یک پژوهش تازه، بسیاری از مردم از پیامدهای تغییر اقلیم می‌ترسند. به لطف فناوری مدرن می‌توان مصرف انرژی ساختمان‌ها را بسیار کم کرد. در دههٔ آینده سهم انرژی‌های تجدیدپذیر باید به ۸۰ درصد برسد. بسیاری از شهروندان به این علاقه دارند که زندگی‌شان را پایدارتر کنند و به کمتر رانندگی کردن فکر می‌کنند. اینکه این به موفقیت می‌انجامد به سیاست بستگی دارد. به‌دلیل فوریت موضوع نباید بیش از این منتظر راه‌حل‌های کامل ماند.'),

  T('pc-verkehr', 'B2', 'Neues Verkehrskonzept', 'طرح جدید ترافیک', 'Stadt',
    `{{Gemäß;kas;gemäß + Dativ}} dem neuen Verkehrskonzept soll die Innenstadt {{ab;tem;ab + Dativ}} dem nächsten Jahr autofrei werden. {{Infolge;gen;infolge + Genitiv}} der Bauarbeiten bleibt die Hauptstraße {{bis;tem}} Ende März gesperrt.
     {{Anhand;gen;anhand + Genitiv}} einer Zählung konnte die Stadt zeigen, dass täglich rund 40 000 Fahrzeuge {{durch;kas;durch + Akkusativ}} die Innenstadt fahren. {{Mithilfe;gen;mithilfe + Genitiv}} neuer Sensoren sollen Staus künftig früher erkannt werden.
     {{Entgegen;kas;entgegen + Dativ}} den Befürchtungen vieler Händler sind die Umsätze {{trotz;gen}} der Sperrung nicht gesunken. {{Hinsichtlich;gen}} der Parkplätze gibt es jedoch noch offene Fragen.
     {{Statt;gen;statt + Genitiv}} neuer Garagen fordern Anwohner mehr Radwege. {{Außerhalb;gen;außerhalb + Genitiv}} des Zentrums werden zusätzliche Park-and-ride-Plätze gebaut.`,
    'طبق طرح جدید ترافیک، مرکز شهر از سال آینده بدون خودرو می‌شود. به‌دلیل عملیات ساختمانی خیابان اصلی تا پایان مارس بسته می‌ماند. با یک شمارش نشان داده شد که روزانه حدود ۴۰ هزار خودرو از مرکز شهر می‌گذرند. با کمک حسگرهای نو قرار است ترافیک زودتر شناسایی شود. برخلاف نگرانی بسیاری از مغازه‌داران، فروش با وجود بستن خیابان کم نشده است. دربارهٔ پارکینگ‌ها هنوز پرسش‌های باز هست. ساکنان به‌جای پارکینگ‌های جدید مسیر دوچرخهٔ بیشتر می‌خواهند. بیرون از مرکز، جاهای پارک و سوار شدن اضافه ساخته می‌شود.'),

  T('pc-medien', 'C1', 'Fernsehen im Wandel', 'تلویزیون در حال تغییر', 'Medien',
    `Immer mehr Menschen verzichten {{auf;ver;verzichten auf +A}} das klassische Fernsehen. Dieser Verzicht {{auf;nom;Verzicht auf +A}} lineare Programme beruht {{auf;ver;beruhen auf +D}} einer grundlegenden Veränderung der Gewohnheiten.
     Studien weisen {{darauf;pro;hinweisen auf → darauf}} hin, dass viele Nutzer {{an;ver;festhalten an +D}} ihren Abonnements festhalten, auch wenn die Preise steigen.
     Kritiker warnen {{vor;ver;warnen vor +D}} einer Fragmentierung der Öffentlichkeit und plädieren {{für;ver;plädieren für +A}} stärkere Regeln. Die Debatte {{um;nom;Debatte um +A}} den öffentlich-rechtlichen Rundfunk wird {{seit;tem}} Jahren {{mit;mod}} großer Schärfe geführt.
     Man sollte sich dennoch {{vor;ver;sich hüten vor +D}} vorschnellen Urteilen hüten. {{Zugunsten;gen;zugunsten + Genitiv}} der Meinungsvielfalt braucht es einen offenen Austausch.
     {{Ungeachtet;gen;ungeachtet + Genitiv}} der Debatte bleibt das Fernsehen {{für;kas}} viele ältere Menschen ein wichtiges Medium.`,
    'افراد بیشتری از تلویزیون سنتی دست می‌کشند. این کناره‌گیری از برنامه‌های خطی بر تغییری بنیادین در عادت‌ها استوار است. پژوهش‌ها نشان می‌دهند بسیاری از کاربران حتی با گران شدن قیمت‌ها به اشتراک‌هایشان چسبیده‌اند. منتقدان از پاره‌پاره شدن عرصهٔ عمومی هشدار می‌دهند و برای قوانین سخت‌گیرانه‌تر می‌کوشند. بحث دربارهٔ رادیو و تلویزیون عمومی سال‌هاست با تندی بسیار جریان دارد. با این حال باید از قضاوت‌های شتاب‌زده پرهیز کرد. برای تنوع دیدگاه‌ها به گفتگوی باز نیاز است. با وجود این بحث، تلویزیون برای بسیاری از سالمندان رسانه‌ای مهم می‌ماند.'),
];
