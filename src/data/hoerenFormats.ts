/**
 * قالب رسمی بخش Hören — تعداد بخش‌ها، نوع سؤال، تعداد دفعات پخش و امتیازدهی.
 * فقط آزمون‌هایی ثبت شده‌اند که ساختارشان با مدل‌تست رسمی تطبیق داده شده:
 *  - Goethe B2 (Modellsatz Erwachsene)        - Goethe / ÖSD B1 (Zertifikat B1، آزمون مشترک)
 *  - telc Deutsch B1 (Übungstest 1)            - telc Deutsch B2
 * طول متن‌ها تقریبی است. برای افزودن آزمون تازه فقط یک رکورد به FORMATS اضافه کن.
 */
export type TaskKind = 'tf' | 'mc' | 'who';
export interface HoerenPartSpec {
  plays: 1 | 2;
  /** امتیاز رسمی هر سؤال */
  points: number;
  /** عنوان آلمانی بخش */
  name: string;
  instruction: string;
  /** تعداد متن‌های جدا در این بخش */
  texts: number;
  /** سؤال‌های هر متن، به ترتیب */
  tasks: { kind: TaskKind; count: number }[];
  words: string;
  genre: string;
}
export interface HoerenFormat { label: string; minutes: number; parts: HoerenPartSpec[] }

const goetheB1: Omit<HoerenFormat, 'label'> = {
  minutes: 40,
  parts: [
    { name: 'Kurze Texte', instruction: 'Sie hören fünf kurze Texte, jeden zweimal. Zu jedem Text lösen Sie zwei Aufgaben.', plays: 2, points: 1, texts: 5, tasks: [{ kind: 'tf', count: 1 }, { kind: 'mc', count: 1 }], words: '60-90', genre: 'announcements, answering-machine messages or short radio information' },
    { name: 'Vortrag / Führung', instruction: 'Sie hören den Text einmal. Wählen Sie a, b oder c.', plays: 1, points: 1, texts: 1, tasks: [{ kind: 'mc', count: 5 }], words: '300-380', genre: 'one longer monologue such as a guided tour or an introduction for new participants' },
    { name: 'Gespräch', instruction: 'Sie hören ein Gespräch einmal. Richtig oder falsch?', plays: 1, points: 1, texts: 1, tasks: [{ kind: 'tf', count: 7 }], words: '400-480', genre: 'an informal conversation between two people' },
    { name: 'Diskussion im Radio', instruction: 'Sie hören die Diskussion zweimal. Wer sagt das?', plays: 2, points: 1, texts: 1, tasks: [{ kind: 'who', count: 8 }], words: '520-650', genre: 'a radio discussion between a moderator and two guests' }
  ]
};

const telcParts = (second: 1 | 2, third: 1 | 2, level: 'B1' | 'B2'): HoerenPartSpec[] => [
  { name: 'Globalverstehen', instruction: 'Sie hören fünf kurze Texte nur einmal. Richtig oder falsch?', plays: 1, points: 5, texts: 5, tasks: [{ kind: 'tf', count: 1 }], words: level === 'B2' ? '80-110' : '60-90', genre: level === 'B2' ? 'items of one radio news programme (politics, economy, culture, sport)' : 'short spoken statements of different people about one shared everyday topic' },
  { name: 'Detailverstehen', instruction: `Sie hören ein ${level === 'B2' ? 'Rundfunk-Interview' : 'Gespräch'} ${second === 1 ? 'nur einmal' : 'zweimal'}. Richtig oder falsch?`, plays: second, points: 2.5, texts: 1, tasks: [{ kind: 'tf', count: 10 }], words: level === 'B2' ? '650-800' : '450-550', genre: level === 'B2' ? 'a radio interview with one guest' : 'an interview between a journalist and a guest' },
  { name: 'Selektives Verstehen', instruction: `Sie hören fünf kurze Texte ${third === 1 ? 'nur einmal' : 'zweimal'}. Richtig oder falsch?`, plays: third, points: 5, texts: 5, tasks: [{ kind: 'tf', count: 1 }], words: '45-70', genre: 'public announcements, radio tips, traffic or weather information, answering-machine messages' }
];

const FORMATS: Record<string, HoerenFormat> = {
  'Goethe|B1': { label: 'Goethe-Zertifikat B1', ...goetheB1 },
  'OESD|B1': { label: 'ÖSD Zertifikat B1', ...goetheB1 },
  'Telc|B1': { label: 'telc Deutsch B1', minutes: 30, parts: telcParts(2, 2, 'B1') },
  'Telc|B2': { label: 'telc Deutsch B2', minutes: 20, parts: telcParts(1, 1, 'B2') },
  'Goethe|B2': {
    label: 'Goethe-Zertifikat B2', minutes: 40, parts: [
      { name: 'Gespräche und Äußerungen', instruction: 'Sie hören fünf Gespräche und Äußerungen, jeden Text einmal. Zu jedem Text lösen Sie zwei Aufgaben.', plays: 1, points: 1, texts: 5, tasks: [{ kind: 'tf', count: 1 }, { kind: 'mc', count: 1 }], words: '90-130', genre: 'everyday conversations and short statements' },
      { name: 'Radiointerview', instruction: 'Sie hören ein Interview mit einer Person aus der Wissenschaft zweimal. Wählen Sie a, b oder c.', plays: 2, points: 1, texts: 1, tasks: [{ kind: 'mc', count: 6 }], words: '550-700', genre: 'a radio interview with a scientist' },
      { name: 'Gespräch im Radio', instruction: 'Sie hören ein Gespräch mit mehreren Personen einmal. Wer sagt das?', plays: 1, points: 1, texts: 1, tasks: [{ kind: 'who', count: 6 }], words: '600-700', genre: 'a radio conversation between a moderator and two guests' },
      { name: 'Vortrag', instruction: 'Sie hören einen kurzen Vortrag zweimal. Wählen Sie a, b oder c.', plays: 2, points: 1, texts: 1, tasks: [{ kind: 'mc', count: 8 }], words: '550-700', genre: 'a short lecture by one speaker' }
    ]
  }
};

export const getHoerenFormat = (examType: string, level: string): HoerenFormat | null => FORMATS[`${examType}|${level}`] || null;
export const questionCount = (f: HoerenFormat) =>
  f.parts.reduce((n, p) => n + p.texts * p.tasks.reduce((a, t) => a + t.count, 0), 0);
