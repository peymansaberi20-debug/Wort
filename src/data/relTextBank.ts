/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * relTextBank.ts — تمرین متنی «Relativsätze» (دیالوگ و متن با چند جای‌خالی)
 *   هر «تمرین» (RelSet) چند متن دارد؛ هر متن چند خط و در هر خط صفر یا چند جای‌خالی «___».
 *   blanks به ترتیب ظهور «___» در کل متن (از خط اول تا آخر) مرتب است.
 *   جای‌خالی فقط ضمیر موصولی است؛ اگر حرف اضافه مستقیماً قبل از ضمیر باشد، داخل جای‌خالی می‌آید (mit dem، an dem، in der).
 */

export interface RelBlank {
  answer: string;
  /** گزینه‌های حالت چندگزینه‌ای (شامل پاسخ درست) */
  opts?: string[];
  /** پاسخ‌های پذیرفتهٔ دیگر (مثلاً wo) */
  alts?: string[];
  /** توضیح فارسی قاعده */
  rule: string;
}

export interface RelPassage {
  id: string;
  kind: 'dialog' | 'text';
  title: string;
  lines: string[];
  blanks: RelBlank[];
  /** ترجمهٔ فارسی کل متن */
  fa?: string;
}

export interface RelSet {
  id: string;
  ts: number;
  level: string;
  src: 'ai' | 'bank';
  title: string;
  passages: RelPassage[];
}

/** تعداد «___» در یک خط */
export const gapsIn = (line: string): number => line.split('___').length - 1;

/** تمرین کتاب: «Relativsätze (in allen Kasus und mit Präpositionen)» — الف دیالوگ، ب و ج متن */
export const REL_TEXT_BANK: RelSet = {
  id: 'bank-rel-text-1',
  ts: 0,
  level: 'B2',
  src: 'bank',
  title: 'Relativsätze (in allen Kasus und mit Präpositionen)',
  passages: [
    {
      id: 'bank-rel-a',
      kind: 'dialog',
      title: 'Das Auto vor dem Haus',
      lines: [
        'A: Wem gehört das Auto, ___ dort vorne steht?',
        'B: Ich weiß leider nicht, wem dieses Auto gehört. Vielleicht dem neuen Nachbarn?',
        'A: Welchen neuen Nachbarn meinst du? Wir haben mehrere neue Nachbarn! Meinst du den, ___ die Bäckerei an der Ecke gehört? Oder meinst du den, ___ wir uns am Wochenende im Stiegenhaus unterhalten haben?',
        'B: Ich meine keinen von beiden! Ich habe an den gedacht, ___ Ehefrau Opernsängerin ist.',
        'A: Ach so, den meinst du! Das könnte die Person sein, ___ das Auto gehört.',
      ],
      blanks: [
        { answer: 'das', opts: ['das', 'dem', 'der', 'was'], rule: 'Bezugswort: das Auto (خنثی)؛ ضمیر فاعل جملهٔ وابسته است ← Nominativ: das.' },
        { answer: 'dem', opts: ['dem', 'den', 'der', 'dessen'], rule: 'Bezugswort: der Nachbar (مذکر)؛ gehören + Dativ ← dem.' },
        { answer: 'mit dem', opts: ['mit dem', 'mit den', 'mit der', 'mit dessen'], rule: 'sich unterhalten mit + Dativ؛ Nachbar مذکر ← mit dem.' },
        { answer: 'dessen', opts: ['dessen', 'deren', 'dem', 'den'], rule: 'مالکیت: همسرِ او ← Genitiv مذکر: dessen؛ بعد از آن اسم بدون آرتیکل می‌آید.' },
        { answer: 'der', opts: ['der', 'die', 'deren', 'den'], rule: 'Bezugswort: die Person (مؤنث)؛ gehören + Dativ ← der.' },
      ],
      fa: 'الف: این ماشین که آنجا جلو ایستاده مال کیست؟ — ب: متأسفانه نمی‌دانم. شاید مال همسایهٔ جدید؟ — الف: کدام همسایهٔ جدید؟ چند همسایهٔ جدید داریم! منظورت کسی است که نانوایی سر چهارراه مال اوست؟ یا کسی که آخر هفته در راه‌پله با او صحبت کردیم؟ — ب: منظورم هیچ‌کدام نیست! به کسی فکر می‌کردم که همسرش خوانندهٔ اپراست. — الف: آها، او را می‌گویی! می‌تواند کسی باشد که ماشین مال اوست.',
    },
    {
      id: 'bank-rel-b',
      kind: 'text',
      title: 'Mein Deutschkurs',
      lines: [
        'Ich freue mich schon auf den Tag, ___ ich mein Studium abschließen werde. Aktuell besuche ich ja noch einen Deutschkurs, ___ sehr intensiv ist. Jeden Tag lernen meine Kolleg*innen, ___ dasselbe Ziel wie ich haben, nämlich ein Studium in Österreich, fleißig Deutsch. Der Kurs, ___ wir besuchen, ist manchmal herausfordernd, aber meistens komme ich gut mit. Am wichtigsten ist, dass man den Stoff, ___ man im Kurs bespricht, zu Hause wiederholt. Die Klasse, ___ der Kurs stattfindet, ist sehr modern und schön und wir fühlen uns dort wohl. Meine Lehrerin ist aber mit dem Buch, ___ wir im Kurs arbeiten, unzufrieden, deshalb bringt sie uns viele Kopien mit.',
      ],
      blanks: [
        { answer: 'an dem', opts: ['an dem', 'an den', 'auf dem', 'in dem'], rule: 'قید زمان: am Tag ← an + Dativ ← an dem (نه wo).' },
        { answer: 'der', opts: ['der', 'den', 'dem', 'dessen'], rule: 'Bezugswort: der Deutschkurs (مذکر)؛ فاعل ← Nominativ: der.' },
        { answer: 'die', opts: ['die', 'denen', 'der', 'deren'], rule: 'Bezugswort: die Kolleg*innen (جمع)؛ فاعل ← Nominativ: die.' },
        { answer: 'den', opts: ['den', 'der', 'dem', 'dessen'], rule: 'besuchen + Akkusativ؛ der Kurs مذکر ← den.' },
        { answer: 'den', opts: ['den', 'der', 'dem', 'das'], rule: 'besprechen + Akkusativ؛ der Stoff مذکر ← den.' },
        { answer: 'in der', opts: ['in der', 'in die', 'in dem', 'in den'], alts: ['wo'], rule: 'in (کجا؟) + Dativ؛ die Klasse مؤنث ← in der (یا wo).' },
        { answer: 'mit dem', opts: ['mit dem', 'mit den', 'mit der', 'mit das'], rule: 'arbeiten mit + Dativ؛ das Buch خنثی ← mit dem.' },
      ],
      fa: 'از حالا به روزی که تحصیلم را تمام می‌کنم خوشحالم. فعلاً هنوز در یک کلاس آلمانی هستم که خیلی فشرده است. هر روز همکلاسی‌هایم که همان هدف مرا دارند، یعنی تحصیل در اتریش، پرتلاش آلمانی می‌خوانند. کلاسی که می‌رویم گاهی چالش‌برانگیز است ولی بیشتر وقت‌ها خوب پیش می‌روم. مهم‌ترین چیز این است که مطلبی را که در کلاس بحث می‌شود در خانه مرور کنی. کلاسی که دوره در آن برگزار می‌شود بسیار مدرن و زیباست و آنجا احساس راحتی می‌کنیم. اما معلمم از کتابی که در کلاس با آن کار می‌کنیم راضی نیست، برای همین کپی‌های زیادی برایمان می‌آورد.',
    },
    {
      id: 'bank-rel-c',
      kind: 'text',
      title: 'Mein Großvater',
      lines: [
        'Mein Großvater ist schon sehr alt und braucht im täglichen Leben Unterstützung. Deshalb wohnt er in einem Altersheim, ___ wirklich sehr schön ist. Dort bekommt er von ausgebildetem Personal die Hilfe, ___ er braucht. Er wird gewaschen und gefüttert und das Pflegepersonal, ___ im Altersheim arbeitet, geht auch manchmal mit ihm spazieren. Zu Hause könnten wir ihn nicht so professionell versorgen. Meine Schwester und ich besuchen unseren Opa, wenn wir Zeit haben. Dann setzen wir unseren Großvater in seinen Rollstuhl und fahren durch den Ort, ___ sich das Altersheim befindet.',
      ],
      blanks: [
        { answer: 'das', opts: ['das', 'dem', 'der', 'was'], rule: 'Bezugswort: das Altersheim (خنثی)؛ فاعل ← Nominativ: das.' },
        { answer: 'die', opts: ['die', 'der', 'das', 'denen'], rule: 'brauchen + Akkusativ؛ die Hilfe مؤنث ← die.' },
        { answer: 'das', opts: ['das', 'die', 'dem', 'der'], rule: 'Bezugswort: das Pflegepersonal (خنثی)؛ فاعل ← Nominativ: das.' },
        { answer: 'in dem', opts: ['in dem', 'in den', 'in der', 'in das'], alts: ['wo'], rule: 'sich befinden in + Dativ؛ der Ort مذکر ← in dem (یا wo).' },
      ],
      fa: 'پدربزرگم دیگر خیلی پیر است و در زندگی روزمره به کمک نیاز دارد. برای همین در سرای سالمندانی زندگی می‌کند که واقعاً خیلی زیباست. آنجا از کادر آموزش‌دیده کمکی را که لازم دارد می‌گیرد. او را می‌شویند و غذا می‌دهند و کادر پرستاری که در سرای سالمندان کار می‌کند گاهی با او قدم هم می‌زند. در خانه نمی‌توانستیم این‌قدر حرفه‌ای از او مراقبت کنیم. من و خواهرم وقتی وقت داریم به دیدن پدربزرگمان می‌رویم. بعد او را روی ویلچرش می‌نشانیم و از میان شهرکی می‌گذریم که سرای سالمندان در آن قرار دارد.',
    },
  ],
};
