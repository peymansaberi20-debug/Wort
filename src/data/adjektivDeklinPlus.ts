/**
 * adjektivDeklinPlus.ts — دورهٔ کامل صرف صفت (۴ حالت × ۳ جنس + جمع، A1 تا C2).
 * نکته‌های مرزی: IDS (Kubczak 2015) و Duden. [..] = پایانهٔ مهم
 */
import type { AdjLesson } from './adjektivData';

const head = ['حالت', 'مذکر', 'مؤنث', 'خنثی', 'جمع'];

export const DEKLIN_PLUS: AdjLesson[] = [
  {
    level: 'A1', title: 'نقشهٔ راه: چهار حالت',
    points: [
      'Nominativ (فاعل و بعد از sein): wer? was?',
      'Akkusativ (مفعول مستقیم؛ بعد از für, ohne, durch, gegen, um): wen? was?',
      'Dativ (گیرنده؛ بعد از mit, nach, bei, von, zu, aus, seit): wem?',
      'Genitiv (مالکیت؛ بعد از wegen, trotz, während): wessen?',
      'an, auf, in, über و مانند آن‌ها: wohin? ← Akkusativ، wo? ← Dativ.',
      'سه مدل صرف: ضعیف (بعد از der)، مختلط (بعد از ein/kein/mein)، قوی (بدون آرتیکل).',
    ],
    ex: [['Ich gehe in den groß[en] Park.', 'به پارک بزرگ می‌روم.'], ['Ich bin im groß[en] Park.', 'در پارک بزرگ هستم.']],
  },
  {
    level: 'A2', title: 'جدول کامل ۱: ضعیف (der, dieser, jeder, jener, welcher, alle)',
    points: ['فقط -e یا -en. پنج خانهٔ -e: سه Nominativ مفرد + Akkusativ مؤنث و خنثی.'],
    table: { caption: 'صرف ضعیف', head, rows: [
      ['Nom', 'der gut[e] Mann', 'die gut[e] Frau', 'das gut[e] Kind', 'die gut[en] Leute'],
      ['Akk', 'den gut[en] Mann', 'die gut[e] Frau', 'das gut[e] Kind', 'die gut[en] Leute'],
      ['Dat', 'dem gut[en] Mann', 'der gut[en] Frau', 'dem gut[en] Kind', 'den gut[en] Leuten'],
      ['Gen', 'des gut[en] Mannes', 'der gut[en] Frau', 'des gut[en] Kindes', 'der gut[en] Leute'],
    ] },
  },
  {
    level: 'A2', title: 'جدول کامل ۲: مختلط (ein, kein, mein, dein, sein, ihr, unser, euer)',
    points: ['فقط در سه جا با مدل ضعیف فرق دارد: Nom مذکر -er، Nom و Akk خنثی -es.', 'ein جمع ندارد؛ جمع با keine نشان داده شده.'],
    table: { caption: 'صرف مختلط', head, rows: [
      ['Nom', 'ein gut[er] Mann', 'eine gut[e] Frau', 'ein gut[es] Kind', 'keine gut[en] Leute'],
      ['Akk', 'einen gut[en] Mann', 'eine gut[e] Frau', 'ein gut[es] Kind', 'keine gut[en] Leute'],
      ['Dat', 'einem gut[en] Mann', 'einer gut[en] Frau', 'einem gut[en] Kind', 'keinen gut[en] Leuten'],
      ['Gen', 'eines gut[en] Mannes', 'einer gut[en] Frau', 'eines gut[en] Kindes', 'keiner gut[en] Leute'],
    ] },
  },
  {
    level: 'B1', title: 'جدول کامل ۳: قوی (بدون آرتیکل)',
    points: [
      'صفت خودش پایانهٔ der/die/das را می‌گیرد؛ استثنا: Genitiv مذکر و خنثی -en.',
      'در Dativ جمع اسم هم n می‌گیرد (اگر جمع به n یا s ختم نشده باشد).',
    ],
    table: { caption: 'صرف قوی', head, rows: [
      ['Nom', 'gut[er] Wein', 'gut[e] Milch', 'gut[es] Bier', 'gut[e] Weine'],
      ['Akk', 'gut[en] Wein', 'gut[e] Milch', 'gut[es] Bier', 'gut[e] Weine'],
      ['Dat', 'gut[em] Wein', 'gut[er] Milch', 'gut[em] Bier', 'gut[en] Weinen'],
      ['Gen', 'gut[en] Weines', 'gut[er] Milch', 'gut[en] Bieres', 'gut[er] Weine'],
    ] },
  },
  {
    level: 'B2', title: 'کدام کلمه، کدام مدل؟',
    points: [
      'ضعیف: der, dieser, jener, jeder, derselbe, derjenige, welcher؛ و در جمع: alle, beide, sämtliche.',
      'قوی (جمع): viele, wenige, einige, mehrere, andere، عددها، ein paar.',
      'قوی: بعد از dessen, deren و بعد از viel, wenig, etwas, mehr بدون پایانه.',
      'manche و solche در جمع: هر دو صورت دیده می‌شود؛ معمول‌تر ضعیف است.',
    ],
    ex: [['beide neu[en] Kollegen', 'هر دو همکار جدید'], ['einige neu[e] Kollegen', 'چند همکار جدید'], ['der Mann, dessen alt[es] Auto …', 'مردی که ماشین قدیمی‌اش …']],
    warn: 'alle و viele را قاطی نکن: alle gut[en] Freunde، اما viele gut[e] Freunde.',
  },
  {
    level: 'C2', title: 'موارد مرزی و نوسان در کاربرد',
    points: [
      'معیار استاندارد برای دو صفت هم‌ارز، پایانهٔ یکسان است: mit gut[em] alt[em] Wein. در Dativ مفرد مذکر و خنثی گاهی صفت دوم -en هم دیده می‌شود.',
      'بعد از ضمیر در Dativ و جمع نوسان هست: wir Deutsch[en] / wir Deutsch[e].',
      'بعد از all- در مفرد، صفت ضعیف است: trotz allem gut[en] Willen.',
    ],
    ex: [['mit schön[em] neu[em] Ausblick', 'با چشم‌انداز زیبای جدید']],
    warn: 'در امتحان همیشه صورت منظم (پایانهٔ یکسان) را بنویس.',
  },
];
