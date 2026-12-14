/**
 * adjektivTraps.ts — «دام‌ها» و اشتباه‌های رایج فارسی‌زبان‌ها در هر مبحث صفت.
 * به انتهای درس‌های هر تب اضافه می‌شود؛ درس‌های قبلی دست‌نخورده‌اند.
 */
import type { AdjLesson, AdjTopicId } from './adjektivData';
import type { Lvl } from './konnektorenData';

const t = (level: Lvl, title: string, points: string[], ex: [string, string][], warn: string): AdjLesson =>
  ({ level, title: `⚠️ دام‌ها: ${title}`, points, ex, warn });

export const ADJ_TRAPS: Record<AdjTopicId, AdjLesson[]> = {
  deklin: [
    t('A1', 'تفاوت با فارسی', [
      'در فارسی صفت بعد از اسم می‌آید (خانهٔ بزرگ)، در آلمانی قبل از اسم: das große Haus.',
      'فارسی جنس و حالت ندارد. قبل از انتخاب پایانه سه چیز را بپرس: ۱) جنس یا جمع؟ ۲) حالت؟ ۳) قبلش چه حرفی آمده؟',
      'بعد از sein / werden / bleiben پایانه نمی‌گیرد: Das Haus ist groß. (نه große)',
      'ترفند: اگر آرتیکل جنس و حالت را نشان داده، صفت e یا en می‌گیرد؛ اگر نشان نداده، صفت خودش نشان می‌دهد: der gut[e] Wein / ein gut[er] Wein / gut[er] Wein.',
    ], [['ein neu[es] Auto', 'یک ماشین نو'], ['mit einem neu[en] Auto', 'با یک ماشین نو']], 'ein neue Auto غلط است. ein جنس خنثی را نشان نمی‌دهد، پس صفت es می‌گیرد.'),
    t('B1', 'جمع و تغییر املا', [
      'جمع بدون آرتیکل e می‌گیرد، ولی بعد از die / keine / meine / alle / beide می‌شود en.',
      'بعد از viele / einige / wenige / mehrere صفت مثل بدون‌آرتیکل است: viele nett[e] Leute، اما alle nett[en] Leute.',
      'hoch ← hoh-؛ teuer ← teur-؛ dunkel ← dunkl-.',
      'lila و rosa معمولاً پایانه نمی‌گیرند. صفت شهر با er ثابت است و بزرگ نوشته می‌شود: die Wiener U-Bahn.',
      'دو صفت پشت سر هم پایانهٔ یکسان می‌گیرند: ein klein[es], alt[es] Haus.',
    ], [['ein hoh[er] Berg', 'کوه بلند'], ['meine neu[en] Bücher', 'کتاب‌های نو من']], 'گمراه‌کننده: die در مفرد مؤنث صفت e می‌گیرد (die neue Tasche) ولی die جمع en (die neuen Taschen).'),
  ],
  steig: [
    t('A2', 'als یا wie؟', [
      'نابرابری: Komparativ + als. برابری: so / genauso + صفت ساده + wie.',
      'فارسی «تر» و «ترین» دارد؛ «بیشتر جالب» را mehr interessant ترجمه نکن: interessanter.',
      'ترین: بدون اسم am schnellsten، با اسم der schnellste Zug.',
      'بی‌قاعده‌ها: gut-besser-best، viel-mehr-meist، gern-lieber-liebst، hoch-höher، nah-näher-nächst.',
    ], [['Er ist größer als ich.', 'او از من بلندتر است.'], ['Er ist so groß wie ich.', 'او هم‌قد من است.']], 'größer wie در گفتار شنیده می‌شود ولی در امتحان غلط است.'),
    t('B1', 'پایانه روی درجه', [
      'صفت تفضیلی قبل از اسم پایانه هم می‌گیرد: eine besser[e] Stelle.',
      'viel و mehr قبل از اسم معمولاً پایانهٔ تفضیلی ندارند: mehr Geld.',
      '«هر چه… تر، … تر»: je + Komparativ (فعل آخر)، desto + Komparativ + فعل.',
    ], [['Je mehr ich lerne, desto besser spreche ich.', 'هر چه بیشتر بخوانم بهتر حرف می‌زنم.']], '«خیلی بهتر» می‌شود viel besser، نه sehr besser.'),
  ],
  partiz: [
    t('B1', 'فاعلی یا مفعولی؟', [
      'Partizip I (-end): خودش کار را می‌کند. Partizip II: کار روی آن انجام شده یا حالتی پیدا کرده.',
      'interessant / interessiert، spannend / gespannt، aufregend / aufgeregt، langweilig / gelangweilt.',
      'قبل از اسم هر دو پایانه می‌گیرند: das weinend[e] Kind، das repariert[e] Auto.',
    ], [['Mir ist langweilig.', 'حوصله‌ام سر رفته.'], ['Der Film ist spannend.', 'فیلم هیجان‌انگیز است.']], 'Ich bin langweilig یعنی «من آدم کسل‌کننده‌ای هستم».'),
  ],
  praep: [
    t('A2', 'حرف اضافه را ترجمه نکن', [
      'همیشه سه‌تایی حفظ کن: صفت + حرف اضافه + حالت.',
      '«متأهل با» verheiratet mit (D)، «وابسته به» abhängig von (D)، «علاقه‌مند به» interessiert an (D).',
      '«عصبانی از کسی» böse / wütend auf (A)، «راضی از» zufrieden mit (D)، «مغرور به» stolz auf (A).',
      'دربارهٔ چیز: darauf / damit؛ دربارهٔ شخص: auf ihn / mit ihr.',
    ], [['Ich bin stolz auf dich.', 'به تو افتخار می‌کنم.'], ['Ich bin damit zufrieden.', 'از آن راضی‌ام.']], '«به» همیشه zu و «از» همیشه von نیست.'),
  ],
  kasus: [
    t('A2', 'من سردم است', [
      'احساس بدن با Dativ: Mir ist kalt / warm / schlecht.',
      'Dativ: dankbar، ähnlich، bekannt، wichtig، treu.',
      'اندازه و سن با Akkusativ: einen Monat alt، einen Meter breit.',
      'صفت معمولاً بعد از متمم خود می‌آید: Er ist seinem Vater ähnlich.',
    ], [['Mir ist kalt.', 'سردم است.'], ['Ich bin dir dankbar.', 'از تو ممنونم.']], 'Ich bin kalt یعنی «آدم سردی هستم». «از تو ممنونم» هم dir dankbar است، نه von dir.'),
    t('B2', 'Genitiv و Akkusativ خاص', [
      'Genitiv (رسمی): sich einer Sache bewusst sein، fähig، sicher، würdig.',
      'gewohnt بدون حرف اضافه Akkusativ می‌گیرد: Ich bin den Lärm gewohnt. اما: an den Lärm gewöhnt.',
    ], [['Ich bin mir des Problems bewusst.', 'از مشکل آگاهم.']], 'gewohnt و an … gewöhnt را قاطی نکن.'),
  ],
  nomin: [
    t('B1', 'اسم است ولی مثل صفت صرف می‌شود', [
      'حرف اول بزرگ، پایانه مثل صفت: der Deutsche، ein Deutscher، die Deutschen، zwei Deutsche.',
      'همین‌طور: Angestellte، Bekannte، Verwandte، Erwachsene، Jugendliche.',
      'بعد از etwas / nichts / viel / wenig پایانه es: etwas Neu[es]. بعد از alles پایانه e: alles Gut[e].',
    ], [['Er ist ein Angestellt[er].', 'او کارمند است.'], ['der Angestellt[e]', 'آن کارمند']], 'ein Angestellte برای مرد غلط است. استثنا: etwas anderes معمولاً کوچک نوشته می‌شود.'),
  ],
  wortb: [
    t('B1', 'پسوندهای شبیه، معنی متفاوت', [
      'kindlich = کودکانه (خنثی یا مثبت)، kindisch = بچگانه (منفی).',
      '-ig مدت: ein dreistündiger Kurs (سه‌ساعته). -lich تکرار: dreistündlich (هر سه ساعت).',
      '-bar = قابلِ (machbar)، -los = بی (arbeitslos)، -voll = پر از (wertvoll).',
      'نفی با un- همیشه ممکن نیست؛ متضاد را جدا حفظ کن (groß / klein، نه ungroß).',
    ], [['ein zweiwöchig[er] Urlaub', 'مرخصی دوهفته‌ای'], ['eine zweiwöchentlich[e] Sitzung', 'جلسهٔ دو هفته یک‌بار']], 'صفت ملیت کوچک نوشته می‌شود (iranisch)، اسم زبان بزرگ (Persisch).'),
  ],
  adv: [
    t('A1', 'sehr، viel، zu', [
      'sehr با صفت ساده، viel با تفضیلی: sehr teuer، viel teurer.',
      'zu یعنی «بیش از حد» (مشکل‌ساز)، نه «خیلی».',
      'قید پایانه نمی‌گیرد: ein schrecklich teur[es] Auto (فقط صفتِ اسم پایانه دارد).',
      'برای فعل، «خیلی» می‌تواند sehr (شدت) یا viel (مقدار) باشد: Ich liebe dich sehr. / Ich arbeite viel.',
    ], [['Das ist zu teuer.', 'زیادی گران است (نمی‌خرم).']], 'ziemlich یعنی «نسبتاً زیاد»؛ nicht besonders یعنی «نه چندان».'),
  ],
  zahl: [
    t('A2', 'مقدار و عدد', [
      'بعد از عدد و viele اسم جمع می‌شود (برخلاف فارسی «سه کتاب»): drei Bücher.',
      'غیرقابل‌شمارش: viel Zeit؛ قابل‌شمارش: viele Leute.',
      'عدد ترتیبی صفت است و پایانه دارد: der erst[e]، am dritt[en] Mai. بی‌قاعده: erste، dritte، siebte، achte.',
      'ein paar = چند تا؛ ein Paar = یک جفت.',
    ], [['Heute ist der siebt[e] Mai.', 'امروز هفتم مه است.']], 'واحد پول جمع بسته نمی‌شود: zehn Euro.'),
  ],
};
