// ساختار رسمی telc Deutsch B2 – Mündlicher Ausdruck (متن‌ها تمرینی و غیررسمی)
const TEIL2 = [
  ['Homeoffice für alle?', 'Immer mehr Firmen erlauben Homeoffice. Befürworter sagen: Man spart den Arbeitsweg und kann Beruf und Familie besser verbinden. Kritiker warnen: Der Kontakt im Team geht verloren, und Arbeit und Freizeit vermischen sich. Manche Betriebe holen ihre Angestellten deshalb wieder ins Büro zurück.'],
  ['Handyverbot an Schulen?', 'Einige Schulen verbieten Handys auch in den Pausen. Lehrkräfte berichten, dass die Kinder konzentrierter sind und mehr miteinander sprechen. Viele Jugendliche und Eltern halten das Verbot für übertrieben: Man müsse den richtigen Umgang lernen, statt die Geräte zu verbannen.'],
  ['Autofreie Innenstadt?', 'In vielen Städten wird über autofreie Zentren diskutiert. Die einen erwarten bessere Luft, weniger Lärm und mehr Platz für Menschen. Händler befürchten dagegen, dass Kundschaft ausbleibt, und Pendler vom Land fragen, wie sie ohne gute Busverbindungen in die Stadt kommen sollen.'],
];
const TEIL3 = [
  'Eine Kollegin verlässt nach zehn Jahren die Firma. Planen Sie gemeinsam eine Abschiedsfeier.\n• Wann und wo?\n• Essen und Getränke\n• Geschenk und Programm\n• Wer übernimmt was?',
  'Ihr Deutschkurs möchte ein Wochenende zusammen verreisen. Planen Sie gemeinsam.\n• Ziel und Termin\n• Anreise und Unterkunft\n• Programm\n• Kosten und Aufgaben',
  'In Ihrem Wohnhaus soll ein Nachbarschaftsfest stattfinden. Planen Sie gemeinsam.\n• Ort und Zeit\n• Einladung\n• Essen, Musik, Spiele\n• Wer macht was?',
];
const TOPICS = '• Ein Buch, das Sie gelesen haben\n• Ein Film, den Sie gesehen haben\n• Eine Reise\n• Eine Musikveranstaltung\n• Ein Sportereignis\n• Eine wichtige Person in Ihrem Leben\n• Eine wichtige Erfahrung';
const PARTNER = 'Du bist jetzt NICHT Prüfer, sondern Alex, die zweite Person in der Prüfung (Teilnehmer/in B), Niveau B2. Sprich natürlich, kurz (1-3 Sätze), ohne zu korrigieren.';

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export const telcB2Parts = () => {
  const [t2, text] = pick(TEIL2);
  return [
    { type: 'dialog' as const, title_de: 'Einander kennenlernen (ohne Bewertung)', title_fa: 'آشنایی (بدون نمره)', minutes: 1, points: [], task_de: 'Stellen Sie sich Ihrem Partner vor (Deutschlernen, Hobbys, Prüfungsvorbereitung).', task_fa: 'خودت را به هم‌آزمون معرفی کن.', role: `${PARTNER} Reagiere auf die Vorstellung und stell dich auch kurz vor.`, opening: 'Willkommen zur mündlichen Prüfung. Sie hat drei Teile. Bitte stellen Sie sich zuerst kurz vor.' },
    { type: 'monolog' as const, title_de: 'Teil 1A: Über Erfahrungen sprechen – Ihr Thema', title_fa: 'بخش ۱ الف: ارائهٔ شما', minutes: 3, points: [], task_de: `Wählen Sie ein Thema und sprechen Sie ca. 1½ Minuten. Danach beantworten Sie Fragen.\n${TOPICS}`, task_fa: 'یک موضوع انتخاب کن، حدود ۹۰ ثانیه صحبت کن، بعد به سؤال‌ها جواب بده.', role: `${PARTNER} Der Kandidat hat über sein Thema gesprochen. Stell genau EINE Anschlussfrage zum Inhalt.`, opening: 'Teil 1: Über Erfahrungen sprechen. Nennen Sie bitte Ihr Thema und beginnen Sie.' },
    { type: 'dialog' as const, title_de: 'Teil 1B: Anschlussfragen an Ihren Partner', title_fa: 'بخش ۱ ب: سؤال از پارتنر', minutes: 2, points: [], task_de: 'Hören Sie Ihrem Partner zu und stellen Sie danach 2–3 Fragen zu seinem Thema.', task_fa: 'به ارائهٔ پارتنر گوش بده و ۲ تا ۳ سؤال بپرس.', role: `${PARTNER} Beantworte die Frage des Kandidaten zu deinem Beitrag. Stell selbst keine Fragen.`, opening: `Danke. Nun spricht Ihr Partner. — Alex: „${pick(['Ich erzähle von einer Reise nach Portugal im letzten Sommer. Ich war zwei Wochen mit Freunden in Lissabon und an der Küste. Besonders gefallen haben mir die Altstadt und die offenen Menschen. Allerdings war es sehr heiß und ziemlich voll.', 'Ich möchte über ein Konzert sprechen, das ich im Herbst besucht habe. Es war eine Jazzband in einem kleinen Club. Die Stimmung war wunderbar, weil man die Musiker ganz nah erlebt hat. Nur die Karten waren ziemlich teuer.'])}“ — Bitte stellen Sie jetzt Ihre Fragen.` },
    { type: 'dialog' as const, title_de: `Teil 2: Diskussion – ${t2}`, title_fa: 'بخش ۲: بحث', minutes: 5, points: [], task_de: 'Geben Sie zuerst kurz den Text wieder (max. 1 Minute). Diskutieren Sie dann: Meinung, Argumente, Erfahrungen, Lösungen.', task_fa: 'اول متن را خلاصه کن، بعد نظر، دلیل، تجربه و راه‌حل.', sheet: text, role: `${PARTNER} Diskutiert über den Text: "${text}". Vertritt eine eigene Meinung, widersprich manchmal höflich, begründe und frag nach.`, opening: 'Teil 2: Diskussion. Bitte sagen Sie zuerst kurz, worum es im Text geht.' },
    { type: 'dialog' as const, title_de: 'Teil 3: Gemeinsam etwas planen', title_fa: 'بخش ۳: برنامه‌ریزی مشترک', minutes: 5, points: [], task_de: 'Machen Sie Vorschläge, reagieren Sie auf Ihren Partner und einigen Sie sich.', task_fa: 'پیشنهاد بده، واکنش نشان بده و به توافق برسید.', sheet: pick(TEIL3), role: `${PARTNER} Plant gemeinsam. Mach Vorschläge, äußere auch mal Bedenken und überlass dem Kandidaten genug Redeanteil.`, opening: 'Teil 3: Gemeinsam etwas planen. Fangen Sie bitte an: Welche Vorschläge haben Sie?' },
  ];
};

/** A/B/C/D → نمرهٔ رسمی هر Teil (Aussprache از متن قابل سنجش نیست؛ ۲۱ به ۲۵ تبدیل می‌شود) */
export const telcPoints = (g: string[]) => Math.round(g.reduce((s, x) => s + ({ A: 7, B: 5, C: 3, D: 0 }[x?.trim().toUpperCase()[0] as 'A'] ?? 0), 0) * 25 / 21);
