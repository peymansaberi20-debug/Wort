/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * grammarCategories.ts — تنها منبع «دسته‌بندی تب گرامر» (نمایش و جای تمرین‌ها) + موتور جستجو
 *
 * ساختار سه‌سطحی:  دسته (Category) ← گروه (Group) ← تب (Leaf)
 *   • هر تب نام فارسی (fa) و آلمانی (de) دارد؛ جستجو روی هر دو کار می‌کند.
 *   • تبی که `mode` دارد، تمرین/آموزش واقعی دارد و با کلیک همان تمرین باز می‌شود.
 *   • تبی که `mode` ندارد «تب خالی» است: زیرش فقط بازی‌های ذخیره‌شدهٔ «بازی و گرامر» نشان داده می‌شود.
 *   • `ww` = نام موضوع‌های «بازی و گرامر» (WW_TOPICS) که خودکار در همین تب می‌نشینند.
 *     هر موضوعی که به هیچ تب وصل نباشد، خودکار در تب «متفرقه» (misc) می‌نشیند.
 *
 * ▶ اضافه‌کردن تمرین به یک تب خالی در آینده: فقط کافی است برای همان تب `mode` تمرین را بنویسی.
 * ▶ اضافه‌کردن تب تازه: یک آیتم به `tabs` گروه مناسب اضافه کن (id یکتا، fa، de، و در صورت لزوم kw/ww).
 */

export interface GramLeaf {
  /** شناسهٔ یکتا */
  id: string;
  /** نام فارسی */
  fa: string;
  /** نام آلمانی */
  de: string;
  /** حالت تمرین موجود (ExerciseMode)؛ نبودنش = تب خالی (فقط بازی‌ها) */
  mode?: string;
  /** زیرتب VerbPrep (فقط برای mode = 'vprep') */
  vTab?: 'learn' | 'practice' | 'add';
  /** موضوع‌های «بازی و گرامر» که خودکار در این تب نشان داده می‌شوند */
  ww?: string[];
  /** کلیدواژه‌های اضافهٔ جستجو (فارسی/آلمانی/مترادف) */
  kw?: string[];
  /** فقط برای تب «متفرقه»: همهٔ موضوع‌های بازی که به تب دیگری وصل نیستند */
  rest?: boolean;
  /** تبی که تمرینش در بخش دیگری از برنامه است و از همین‌جا فقط به آن لینک می‌شود (بدون کپیِ تکراری) */
  link?: 'phrases-nvv';
}

export interface GramGroup { id: string; icon: string; fa: string; de: string; tabs: GramLeaf[] }

export interface GramCategory {
  id: string; icon: string; fa: string; de: string; desc: string; groups: GramGroup[];
}

export const GRAM_CATEGORIES: GramCategory[] = [
  // ───────────────────────── ۱) اسم، آرتیکل، حالت‌ها ─────────────────────────
  {
    id: 'nomen', icon: '📍', fa: 'اسم، آرتیکل و حالت‌ها', de: 'Nomen, Artikel & Kasus',
    desc: 'آرتیکل، جمع، ضمایر و چهار حالت دستوری',
    groups: [
      {
        id: 'artikel', icon: '🏷', fa: 'آرتیکل و اسم', de: 'Artikel & Nomen',
        tabs: [
          { id: 'artikel', fa: 'آرتیکل (der / die / das)', de: 'Artikel', mode: 'art', ww: ['Artikel'], kw: ['معین', 'نامعین', 'ein', 'kein', 'bestimmt', 'unbestimmt', 'genus', 'نفی آرتیکل'] },
          { id: 'plural', fa: 'جمع و جنس اسم', de: 'Plural & Genus', mode: 'plural', kw: ['جمع بستن', 'pluralformen', 'مذکر', 'مونث', 'خنثی', 'endungen', 'ung', 'heit', 'keit'] },
          { id: 'pronomen', fa: 'ضمایر', de: 'Pronomen', kw: ['ضمیر شخصی', 'ملکی', 'اشاره', 'انعکاسی', 'personalpronomen', 'possessiv', 'reflexiv', 'demonstrativ', 'indefinit', 'man', 'es'] },
        ],
      },
      {
        id: 'kasus', icon: '📍', fa: 'حالت‌های دستوری', de: 'Kasus',
        tabs: [
          { id: 'kasus_nom', fa: 'حالت فاعلی (نومیناتیو)', de: 'Nominativ', kw: ['wer', 'was', 'فاعل', 'subjekt'] },
          { id: 'kasus_akk', fa: 'حالت مفعولی (اکوزاتیو)', de: 'Akkusativ', ww: ['Akkusativ'], kw: ['wen', 'مفعول مستقیم', 'objekt'] },
          { id: 'kasus_dat', fa: 'حالت داتیو', de: 'Dativ', ww: ['Dativ'], kw: ['wem', 'مفعول غیرمستقیم', 'dativ verben'] },
          { id: 'kasus_gen', fa: 'حالت اضافه (گنتیو)', de: 'Genitiv', kw: ['wessen', 'مالکیت', 'اضافه', 'des', 'der'] },
        ],
      },
    ],
  },

  // ───────────────────────── ۲) فعل ─────────────────────────
  {
    id: 'verb', icon: '🔤', fa: 'فعل', de: 'Verb',
    desc: 'صرف، زمان‌ها و انواع فعل',
    groups: [
      {
        id: 'zeiten', icon: '⏳', fa: 'زمان‌ها و صرف', de: 'Zeiten & Konjugation',
        tabs: [
          { id: 'conj', fa: 'صرف فعل', de: 'Konjugation', mode: 'conj', ww: ['Verben konjugieren'], kw: ['präsens', 'حال', 'ضمایر', 'ich du er', 'verben konjugieren'] },
          { id: 'tense', fa: 'زمان گذشته (Präteritum و Perfekt)', de: 'Vergangenheit', mode: 'tense', ww: ['Perfekt'], kw: ['گذشته', 'perfekt', 'präteritum', 'haben', 'sein', 'partizip', 'تمرین زمان'] },
          { id: 'trennbar', fa: 'فعل‌های جداشدنی', de: 'Trennbare Verben', mode: 'trennbar', kw: ['پیشوند', 'جدا نشدنی', 'جداشدنی و جدانشدنی', 'präfix', 'separable', 'inseparable', 'aufstehen', 'untrennbar', 'be ge er ver zer ent emp miss', 'an auf ab ein aus mit zu'] },
          { id: 'irrverb', fa: 'فعل‌های بی‌قاعده', de: 'Unregelmäßige Verben', mode: 'irrverb', kw: ['starke verben', 'ablaut', 'سه زمان', 'präteritum', 'partizip ii'] },
          { id: 'tstory', fa: 'متن جای‌خالی زمان‌ها', de: 'Zeiten-Lückentext', mode: 'tstory', kw: ['متن', 'جای خالی', 'lückentext', 'zeitformen', 'داستان', 'داستان همه زمان‌ها', 'zeiten geschichte'] },
          { id: 'futur', fa: 'آینده و Plusquamperfekt', de: 'Futur & Plusquamperfekt', kw: ['werden', 'آینده', 'گذشتهٔ کامل', 'hatte', 'war gewesen', 'futur i', 'futur ii'] },
        ],
      },
      {
        id: 'verbarten', icon: '🧩', fa: 'انواع فعل', de: 'Verbarten',
        tabs: [
          { id: 'modal', fa: 'فعل‌های وجهی', de: 'Modalverben', kw: ['können', 'müssen', 'dürfen', 'sollen', 'wollen', 'mögen', 'möchten', 'وجهی'] },
          { id: 'reflexiv', fa: 'فعل‌های انعکاسی', de: 'Reflexive Verben', kw: ['sich', 'reflexivpronomen', 'بازتابی'] },
          { id: 'imperativ', fa: 'امر', de: 'Imperativ', kw: ['فعل امر', 'befehl', 'bitte', 'aufforderung'] },
        ],
      },
    ],
  },

  // ───────────────────────── ۳) صفت و قید ─────────────────────────
  {
    id: 'adj', icon: '🧱', fa: 'صفت و قید', de: 'Adjektive & Adverbien',
    desc: 'پایانه‌ها، درجه، ساخت و کاربرد صفت',
    groups: [
      {
        id: 'adj_formen', icon: '📚', fa: 'پایانه و درجه', de: 'Endungen & Steigerung',
        tabs: [
          { id: 'adjdecl', fa: 'صرف صفت (واژگان من)', de: 'Adjektivdeklination — Meine Wörter', mode: 'adjdecl', kw: ['پایانه', 'endung', 'واژگان من'] },
          { id: 'adj_deklin', fa: 'پایانه‌های صفت', de: 'Adjektivendungen', mode: 'adj_deklin', ww: ['Adjektivdeklination'], kw: ['deklination', 'nach artikel', 'ein-wörter', 'ohne artikel'] },
          { id: 'adj_steig', fa: 'درجهٔ صفت (تفضیلی و عالی)', de: 'Komparativ & Superlativ', mode: 'adj_steig', kw: ['steigerung', 'komparation', 'je desto', 'elativ', 'تفضیلی', 'برتر'] },
        ],
      },
      {
        id: 'adj_bild', icon: '🔨', fa: 'ساخت و انواع', de: 'Bildung & Arten',
        tabs: [
          { id: 'adj_partiz', fa: 'اسم‌فاعل و اسم‌مفعول', de: 'Partizip I & II als Adjektiv', mode: 'adj_partiz', kw: ['partizip', 'صفت فعلی', 'partizipialattribut', 'zu partizip'] },
          { id: 'adj_nomin', fa: 'صفت اسم‌شده', de: 'Substantivierte Adjektive', mode: 'adj_nomin', kw: ['nominalisierung', 'der deutsche', 'etwas neues'] },
          { id: 'adj_wortb', fa: 'ساخت صفت', de: 'Wortbildung (Adjektive)', mode: 'adj_wortb', kw: ['wortbildung', 'پسوند', 'پیشوند', 'bar', 'lich', 'ig', 'los', 'voll'] },
          { id: 'adj_zahl', fa: 'صفت‌های مقداری و عددی', de: 'Mengen- & Zahladjektive', mode: 'adj_zahl', kw: ['viele', 'wenige', 'einige', 'mehrere', 'alle', 'zahlen', 'اعداد', 'ordinal'] },
          { id: 'adj_adv', fa: 'قید و تشدیدکننده‌ها', de: 'Adverbien & Gradpartikeln', mode: 'adj_adv', kw: ['adverb', 'sehr', 'ziemlich', 'äußerst', 'قید', 'گرادپارتیکل'] },
        ],
      },
      {
        id: 'adj_rektion', icon: '🔗', fa: 'صفت + حرف اضافه / حالت', de: 'Rektion der Adjektive',
        tabs: [
          { id: 'adj_praep', fa: 'صفت + حرف اضافه', de: 'Adjektiv + Präposition', mode: 'adj_praep', kw: ['stolz auf', 'abhängig von', 'allergisch gegen', 'dar', 'rektion'] },
          { id: 'adj_kasus', fa: 'صفت + حالت', de: 'Adjektiv + Kasus', mode: 'adj_kasus', kw: ['rektion', 'mir ist kalt', 'es leid', 'bewusst', 'dativ', 'akkusativ', 'genitiv'] },
        ],
      },
    ],
  },

  // ───────────────────────── ۴) حروف اضافه ─────────────────────────
  {
    id: 'prep', icon: '🔗', fa: 'حروف اضافه', de: 'Präpositionen',
    desc: 'فعل + حرف اضافه، حالت‌ها و موضوع‌ها',
    groups: [
      {
        id: 'p_basis', icon: '🔗', fa: 'آموزش پایه و حالت', de: 'Grundlagen & Kasus',
        tabs: [
          { id: 'prep_verb', fa: 'آموزش فعل + حرف اضافه', de: 'Verben mit Präpositionen — Lektion', mode: 'prep_verb', kw: ['قاعده', 'درس', 'warten auf', 'sich freuen auf'] },
          { id: 'prep_kase', fa: 'حالت حروف اضافه (آموزش + تمرین)', de: 'Kasus nach Präpositionen', mode: 'prep_kase', ww: ['Präpositionen'], kw: ['akkusativ', 'dativ', 'genitiv', 'durch für gegen ohne um', 'mit nach von zu'] },
        ],
      },
      {
        id: 'p_verb', icon: '🔗', fa: 'فعل + حرف اضافه', de: 'Verben mit Präpositionen',
        tabs: [
          { id: 'vprepl', fa: 'یادگیری فعل‌ها', de: 'Verben lernen', mode: 'vprep', vTab: 'learn', ww: ['Verben mit Präpositionen'], kw: ['verb präposition', 'فعل با حرف اضافه', 'فهرست', 'لیست', 'verbprep'] },
          { id: 'vprepp', fa: 'تمرین فعل‌ها', de: 'Verben üben', mode: 'vprep', vTab: 'practice', kw: ['تمرین فاصله‌دار', 'srs', 'verbprep'] },
          { id: 'wsh', fa: 'جای‌خالی فعل + حرف اضافه (معلم)', de: 'Lückentext Verb + Präposition', mode: 'wsh', kw: ['برگه', 'worksheet', 'معلم', 'a4'] },
        ],
      },
      {
        id: 'p_kasus', icon: '⚖️', fa: 'جدول و آرتیکل', de: 'Tabelle & Artikel',
        tabs: [
          { id: 'prepcase', fa: 'جدول حروف اضافه و حالت‌ها', de: 'Tabelle: Präposition + Kasus', mode: 'prepcase', kw: ['جدول', 'tabelle', 'a d g', 'wechselpräpositionen'] },
          { id: 'case', fa: 'حرف اضافه + آرتیکل', de: 'Präposition + Artikel', mode: 'case', kw: ['جای خالی', 'آرتیکل', 'artikel'] },
        ],
      },
      {
        id: 'p_thema', icon: '📚', fa: 'موضوعی (A1–C2)', de: 'Nach Thema',
        tabs: [
          { id: 'prep_lokal', fa: 'مکان و جهت', de: 'Lokale Präpositionen', mode: 'prep_lokal', kw: ['wo', 'woher', 'wohin', 'in', 'an', 'auf', 'nach', 'zu', 'مکان'] },
          { id: 'prep_wechsel', fa: 'حروف دوحالته', de: 'Wechselpräpositionen', mode: 'prep_wechsel', kw: ['stellen', 'stehen', 'legen', 'liegen', 'setzen', 'sitzen', 'hängen', 'دوحالته'] },
          { id: 'prep_zeit', fa: 'حروف اضافهٔ زمانی', de: 'Temporale Präpositionen', mode: 'prep_zeit', kw: ['seit', 'vor', 'ab', 'bis', 'während', 'zeit', 'am', 'um', 'im'] },
          { id: 'prep_grund', fa: 'علت، وسیله و روش', de: 'Kausal, Modal & Instrumental', mode: 'prep_grund', kw: ['wegen', 'trotz', 'dank', 'durch', 'mit', 'ohne', 'aufgrund', 'علت'] },
          { id: 'prep_verschm', fa: 'ادغام‌ها و da(r)- / wo(r)-', de: 'Verschmelzungen & Pronominaladverbien', mode: 'prep_verschm', kw: ['zum', 'zur', 'im', 'ins', 'davon', 'worauf', 'darauf', 'daran', 'ادغام'] },
          { id: 'prep_nomen', fa: 'اسم + حرف اضافه', de: 'Nomen + Präposition', mode: 'prep_nomen', kw: ['interesse an', 'angst vor', 'lust auf', 'hoffnung auf'] },
        ],
      },
    ],
  },

  // ───────────────────────── ۵) حروف ربط ─────────────────────────
  {
    id: 'konn', icon: '🪢', fa: 'حروف ربط', de: 'Konnektoren',
    desc: 'حروف ربط و قیدهای ربطی از A1 تا C2',
    groups: [
      {
        id: 'k_uebung', icon: '📝', fa: 'تمرین ترکیبی', de: 'Gemischte Übungen',
        tabs: [
          { id: 'konnektoren', fa: 'متن جای‌خالی حروف ربط', de: 'Lückentext Konnektoren', mode: 'konnektoren', ww: ['Konnektoren'], kw: ['متن', 'lückentext', 'a4', 'جای خالی'] },
          { id: 'kpro', fa: 'تکمیل جمله با حرف ربط', de: 'Satz ergänzen', mode: 'kpro', kw: ['ادامهٔ جمله', 'sätze vervollständigen', 'تصحیح', 'تولید جمله'] },
        ],
      },
      {
        id: 'k_thema', icon: '📚', fa: 'آموزش و تمرین موضوعی', de: 'Nach Thema',
        tabs: [
          { id: 'konn_koord', fa: 'حروف ربط هم‌پایه (und، aber، oder، denn)', de: 'Nebenordnende Konjunktionen', mode: 'konn_koord', kw: ['und', 'aber', 'oder', 'denn', 'sondern', 'position 0', 'جایگاه صفر'] },
          { id: 'konn_subord', fa: 'جملهٔ وابسته (weil، dass، wenn، ob، obwohl)', de: 'Subordinierende Konjunktionen', mode: 'konn_subord', kw: ['weil', 'dass', 'wenn', 'ob', 'obwohl', 'da', 'falls', 'verbendstellung', 'فعل آخر'] },
          { id: 'konn_adv', fa: 'قیدهای ربطی (deshalb، trotzdem، außerdem)', de: 'Konjunktionaladverbien', mode: 'konn_adv', kw: ['deshalb', 'trotzdem', 'außerdem', 'dann', 'folglich', 'zudem', 'dennoch', 'darum'] },
          { id: 'konn_zeit', fa: 'زمانی (als، wenn، bevor، nachdem)', de: 'Temporale Konnektoren', mode: 'konn_zeit', kw: ['als', 'wenn', 'bevor', 'nachdem', 'während', 'bis', 'seit', 'seitdem', 'sobald', 'solange', 'زمان'] },
          { id: 'konn_doppel', fa: 'دوتایی (sowohl … als auch)', de: 'Zweiteilige Konnektoren', mode: 'konn_doppel', kw: ['sowohl als auch', 'weder noch', 'entweder oder', 'nicht nur sondern auch', 'zwar aber', 'je desto', 'einerseits andererseits', 'doppelkonjunktion'] },
          { id: 'konn_zweck', fa: 'هدف، نتیجه و شیوه', de: 'Final, Konsekutiv & Modal', mode: 'konn_zweck', kw: ['damit', 'um zu', 'sodass', 'indem', 'dadurch dass', 'so dass', 'هدف', 'نتیجه'] },
          { id: 'konn_formal', fa: 'سبک رسمی B2–C2', de: 'Formelle Konnektoren', mode: 'konn_formal', kw: ['rasmi', 'رسمی', 'hinsichtlich', 'infolgedessen', 'demzufolge', 'nichtsdestotrotz', 'c1', 'c2'] },
        ],
      },
    ],
  },

  // ───────────────────────── ۶) ساختار جمله ─────────────────────────
  {
    id: 'satz', icon: '🏗', fa: 'ساختار جمله', de: 'Satzbau',
    desc: 'جایگاه فعل، ترتیب اجزا، جملهٔ وابسته و موصولی',
    groups: [
      {
        id: 's_uebung', icon: '🧩', fa: 'تمرین ترکیبی', de: 'Gemischte Übungen',
        tabs: [
          { id: 'puzzle', fa: 'چیدن جمله', de: 'Satzpuzzle', mode: 'puzzle', kw: ['satzbau', 'کلمه‌های درهم', 'ترتیب کلمات', 'wortstellung', 'چیدن'] },
        ],
      },
      {
        id: 's_thema', icon: '📚', fa: 'آموزش و تمرین موضوعی', de: 'Nach Thema',
        tabs: [
          { id: 'satz_haupt', fa: 'جملهٔ اصلی و پرسشی', de: 'Hauptsatz & Fragesatz', mode: 'satz_haupt', kw: ['verbzweitstellung', 'inversion', 'w-frage', 'ja nein frage', 'پرسش', 'امر'] },
          { id: 'satz_klammer', fa: 'چارچوب جمله', de: 'Satzklammer', mode: 'satz_klammer', kw: ['verbklammer', 'modalverb infinitiv', 'perfekt', 'ersatzinfinitiv'] },
          { id: 'satz_neben', fa: 'جملهٔ وابسته', de: 'Nebensatz', mode: 'satz_neben', ww: ['Nebensätze'], kw: ['verbendstellung', 'indirekte frage', 'پرسش غیرمستقیم', 'als ob', 'ohne wenn'] },
          { id: 'satz_glieder', fa: 'ترتیب اجزا و نفی', de: 'Satzglieder & Negation', mode: 'satz_glieder', kw: ['tekamolo', 'nicht', 'kein', 'mittelfeld', 'نفی', 'ترتیب مفعول'] },
          { id: 'satz_rel', fa: 'جملهٔ موصولی، مصدری و Partizip', de: 'Relativsatz, Infinitiv mit zu & Partizip', mode: 'satz_rel', ww: ['Relativsätze'], kw: ['relativsatz', 'relativpronomen', 'موصولی', 'infinitiv mit zu', 'was', 'wer', 'wo'] },
          { id: 'konditional', fa: 'جملهٔ شرطی', de: 'Konditionalsätze', kw: ['wenn', 'falls', 'sollte', 'hätte', 'wäre', 'شرط', 'bedingung', 'irreal'] },
        ],
      },
    ],
  },

  // ───────────────────────── ۷) B2 / C1 ─────────────────────────
  {
    id: 'b2', icon: '🎯', fa: 'B2 / C1 ویژهٔ آزمون', de: 'B2 / C1 Spezifisch',
    desc: 'مهم‌ترین مباحث گرامر برای آزمون B2 و C1',
    groups: [
      {
        id: 'b2_verb', icon: '🌟', fa: 'وجه و مجهول', de: 'Konjunktiv & Passiv',
        tabs: [
          { id: 'konjunktiv', fa: 'وجه التزامی ۲', de: 'Konjunktiv II', mode: 'konjunktiv', ww: ['Konjunktiv II'], kw: ['hätte', 'wäre', 'würde', 'irreal', 'wunsch', 'höflichkeit', 'konjunktiv 2'] },
          { id: 'konj1', fa: 'وجه التزامی ۱ (گفتار غیرمستقیم)', de: 'Konjunktiv I', ww: ['Konjunktiv I'], kw: ['indirekte rede', 'گفتار غیرمستقیم', 'er sei', 'er habe', 'konjunktiv 1', 'nachrichten'] },
          { id: 'passiv', fa: 'مجهول', de: 'Passiv', mode: 'passiv', ww: ['Passiv'], kw: ['werden', 'partizip ii', 'aktiv', 'vorgangspassiv', 'zustandspassiv', 'worden'] },
        ],
      },
      {
        id: 'b2_stil', icon: '🖋', fa: 'سبک نوشتار', de: 'Schriftlicher Stil',
        tabs: [
          { id: 'nvv', fa: 'ترکیب‌های اسم + فعل', de: 'Nomen-Verb-Verbindungen', link: 'phrases-nvv', ww: ['Nomen-Verb-Verbindungen'], kw: ['funktionsverbgefüge', 'in anspruch nehmen', 'zur verfügung stellen', 'entscheidung treffen', 'redemittel'] },
          { id: 'nominalisierung', fa: 'اسم‌سازی و سبک اسمی', de: 'Nominalisierung & Nominalstil', ww: ['Nominalisierung'], kw: ['nominalstil', 'verbalstil', 'اسمی‌سازی', 'نوشتار رسمی', 'ung', 'schreiben'] },
        ],
      },
    ],
  },

  // ───────────────────────── ۸) متفرقه ─────────────────────────
  {
    id: 'sonst', icon: '🗂', fa: 'متفرقه', de: 'Sonstiges',
    desc: 'بازی‌های ذخیره‌شده‌ای که به هیچ تب دیگری نخورده‌اند',
    groups: [
      {
        id: 'misc', icon: '🎮', fa: 'بازی‌های بدون دسته', de: 'Weitere Spiele',
        tabs: [
          { id: 'misc', fa: 'بازی‌های دیگر', de: 'Weitere Themen', rest: true, kw: ['متفرقه', 'سایر', 'sonstiges', 'andere'] },
        ],
      },
    ],
  },
];

// ───────────────────────── ابزارهای کمکی ─────────────────────────

export interface GramHit { cat: GramCategory; group: GramGroup; leaf: GramLeaf }

/** همهٔ تب‌های یک دسته به‌ترتیب گروه‌ها */
export const catLeaves = (c: GramCategory): GramLeaf[] => c.groups.flatMap(g => g.tabs);
/** تب «خالی» = بدون تمرین (فقط بازی) */
export const isEmptyLeaf = (l: GramLeaf): boolean => !l.mode && !l.link;
/** همهٔ تب‌ها به‌صورت تخت با دسته و گروه */
export const ALL_LEAVES: GramHit[] = GRAM_CATEGORIES.flatMap(cat => cat.groups.flatMap(group => group.tabs.map(leaf => ({ cat, group, leaf }))));
/** نام فارسی + آلمانی برای عنوان‌ها */
export const leafTitle = (l: GramLeaf): string => `${l.fa} · ${l.de}`;
/**
 * نام موضوعی که بازی‌های ذخیره‌شده از پنجرهٔ 🎮 همین تب زیرش نگه داشته می‌شوند.
 * تبی که موضوع «بازی و گرامر» دارد از همان استفاده می‌کند (تا با تب اصلی «بازی و گرامر» یکی باشد)؛
 * تبی که ندارد با نام آلمانی خودش ذخیره می‌کند (همین نام در تب اصلی هم به‌عنوان موضوع دیده می‌شود).
 */
export const leafTopic = (l: GramLeaf): string => (l.ww && l.ww[0]) || l.de;
/** موضوع‌های بازی که صریحاً به یک تب وصل شده‌اند (موضوع‌های «بازی و گرامر» + نام موضوع هر تب) */
export const MAPPED_WW_TOPICS: string[] = Array.from(new Set(
  ALL_LEAVES.flatMap(h => (h.leaf.rest ? [] : [...(h.leaf.ww || []), leafTopic(h.leaf)])),
));
/** موضوع‌های بازی یک دسته (برای نمای کل دسته) */
export const catWwTopics = (c: GramCategory): string[] => Array.from(new Set(catLeaves(c).flatMap(l => (l.rest ? [] : [...(l.ww || []), leafTopic(l)]))));

/** پیدا کردن دسته/گروه/تبی که این mode (و vTab) را دارد */
export const findLeafByMode = (mode: string | null | undefined, vTab?: string): GramHit | null => {
  if (!mode) return null;
  const hits = ALL_LEAVES.filter(h => h.leaf.mode === mode);
  if (!hits.length) return null;
  return (mode === 'vprep' ? hits.find(h => h.leaf.vTab === vTab) : undefined) || hits[0];
};

// ───────────────────────── جستجو ─────────────────────────

/** یکسان‌سازی متن فارسی/آلمانی برای جستجو (ی/ك، نیم‌فاصله، اعراب، ä→a، ß→ss، ارقام فارسی) */
export const normQ = (s: string): string => (s || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/ß/g, 'ss')
  .replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u') // Praeposition = Präposition
  .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
  .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[ۀة]/g, 'ه')
  .replace(/[آأإ]/g, 'ا').replace(/ؤ/g, 'و').replace(/ئ/g, 'ی')
  .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
  .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  .replace(/[\u200c\u200d\u200e\u200f]/g, ' ')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();

const editDist = (a: string, b: string, max: number): number => {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (cur[j] < rowMin) rowMin = cur[j];
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
};

/** کیفیت تطابق یک توکن جستجو با یک متن (۰ تا ۱) */
const tokenQuality = (tok: string, fieldNorm: string, words: string[]): number => {
  if (!tok || !fieldNorm) return 0;
  if (words.includes(tok)) return 1;
  if (words.some(w => w.startsWith(tok))) return 0.8;
  if (tok.length >= 3 && fieldNorm.includes(tok)) return 0.55;
  if (tok.length >= 4) {
    const max = tok.length >= 7 ? 2 : 1;
    if (words.some(w => w.length >= 3 && editDist(tok, w, max) <= max)) return 0.45;
  }
  return 0;
};

interface Field { norm: string; words: string[]; weight: number }
const mkField = (text: string, weight: number): Field => { const norm = normQ(text); return { norm, words: norm.split(' ').filter(Boolean), weight }; };

/** فهرست فیلدهای جستجوپذیر هر تب (یک‌بار ساخته می‌شود) */
const INDEX: Map<string, Field[]> = new Map(ALL_LEAVES.map(({ cat, group, leaf }) => [leaf.id, [
  mkField(leaf.fa, 10),
  mkField(leaf.de, 10),
  ...(leaf.kw || []).map(k => mkField(k, 6)),
  ...(leaf.ww || []).map(k => mkField(k, 6)),
  mkField(group.fa, 3), mkField(group.de, 3),
  mkField(cat.fa, 2), mkField(cat.de, 2),
]]));

/**
 * جستجوی تب‌ها: روی نام فارسی و آلمانی، کلیدواژه‌ها، موضوع بازی، گروه و دسته.
 * غلط املایی کوچک تحمل می‌شود و تب‌های هم‌گروه/هم‌دسته با امتیاز کمتر («نزدیک به آن») هم می‌آیند.
 */
export const searchGrammar = (query: string, limit = 14): GramHit[] => {
  const toks = normQ(query).split(' ').filter(Boolean);
  if (!toks.length) return [];
  const scored: { hit: GramHit; score: number; order: number }[] = [];
  ALL_LEAVES.forEach((hit, order) => {
    const fields = INDEX.get(hit.leaf.id) || [];
    let total = 0;
    let matched = 0;
    for (const t of toks) {
      let best = 0;
      for (const f of fields) {
        const q = tokenQuality(t, f.norm, f.words);
        if (q > 0) best = Math.max(best, q * f.weight);
      }
      if (best > 0) { matched++; total += best; }
    }
    if (!matched) return;
    // اگر همهٔ کلمه‌ها جایی پیدا شده‌اند کامل؛ وگرنه نیمه‌امتیاز
    const score = matched === toks.length ? total : total * 0.5;
    scored.push({ hit, score, order });
  });
  scored.sort((a, b) => b.score - a.score || a.order - b.order);
  return scored.slice(0, limit).map(s => s.hit);
};

/** تب‌هایی که با «بازی» تطبیق دارند: عنوان یک بازی ذخیره‌شده را با جستجو می‌سنجد */
export const wwTitleMatches = (query: string, title: string): boolean => {
  const toks = normQ(query).split(' ').filter(Boolean);
  if (!toks.length) return false;
  const f = mkField(title, 1);
  return toks.every(t => tokenQuality(t, f.norm, f.words) > 0);
};

/** تب «بازی‌های دیگر»: موضوع‌هایی که به هیچ تب دیگری وصل نیستند */
export const isMappedWwTopic = (name: string): boolean => MAPPED_WW_TOPICS.includes(name);
