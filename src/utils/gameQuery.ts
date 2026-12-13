/**
 * متن جست‌وجوی هر موضوع بازی.
 * کلید = نام موضوع (همان نامی که بازی‌ها زیر آن ذخیره می‌شوند؛ پس بازی‌های قبلی دست نمی‌خورند).
 * q = کلمه‌هایی که باید پیدا شوند، not = کلمه‌هایی که نتیجهٔ دارای آن‌ها حذف شود.
 */
const ADJ = ['Adjektiv', 'Adjektive', 'Adjektivendungen', 'Adjektivdeklination'];
const PRAEP = ['Präposition', 'Präpositionen'];

const QUERIES: Record<string, { q: string; not?: string[] }> = {
  // اسم، آرتیکل، حالت‌ها
  'Artikel': { q: 'Artikel der die das Nomen', not: [...ADJ, 'Akkusativ', 'Dativ', 'Genitiv'] },
  'Plural & Genus': { q: 'Plural Nomen', not: ADJ },
  'Pronomen': { q: 'Pronomen', not: [...ADJ, 'Relativpronomen'] },
  'Nominativ': { q: 'Nominativ Artikel', not: [...ADJ, 'Akkusativ', 'Dativ', 'Genitiv'] },
  'Akkusativ': { q: 'Akkusativ Artikel', not: [...ADJ, ...PRAEP, 'Dativ'] },
  'Dativ': { q: 'Dativ Artikel', not: [...ADJ, ...PRAEP, 'Akkusativ'] },
  'Genitiv': { q: 'Genitiv', not: [...ADJ, ...PRAEP] },

  // فعل
  'Verben konjugieren': { q: 'Verben konjugieren Präsens', not: ['Perfekt', 'Präteritum'] },
  'Perfekt': { q: 'Perfekt Partizip haben sein', not: ['Plusquamperfekt', 'Passiv'] },
  'Unregelmäßige Verben': { q: 'unregelmäßige Verben' },
  'Zeiten-Lückentext': { q: 'Zeitformen Verben Lückentext' },
  'Futur & Plusquamperfekt': { q: 'Futur Plusquamperfekt' },
  'Trennbare Verben': { q: 'trennbare Verben' },
  'Modalverben': { q: 'Modalverben' },
  'Reflexive Verben': { q: 'reflexive Verben sich' },
  'Imperativ': { q: 'Imperativ' },

  // صفت
  'Adjektivdeklination — Meine Wörter': { q: 'Adjektivdeklination' },
  'Adjektivdeklination': { q: 'Adjektivdeklination Adjektivendungen' },
  'Komparativ & Superlativ': { q: 'Komparativ Superlativ Adjektive' },
  'Partizip I & II als Adjektiv': { q: 'Partizip als Adjektiv' },
  'Substantivierte Adjektive': { q: 'substantivierte Adjektive' },
  'Wortbildung (Adjektive)': { q: 'Wortbildung Adjektive Suffixe' },
  'Mengen- & Zahladjektive': { q: 'Zahladjektive viele wenige einige' },
  'Adverbien & Gradpartikeln': { q: 'Adverbien Gradpartikeln' },
  'Adjektiv + Präposition': { q: 'Adjektive mit Präpositionen', not: ['Verben'] },
  'Adjektiv + Kasus': { q: 'Adjektive mit Dativ Akkusativ Genitiv', not: ['Adjektivendungen', 'Adjektivdeklination'] },

  // حروف اضافه
  'Verben mit Präpositionen — Lektion': { q: 'Verben mit Präpositionen' },
  'Verben mit Präpositionen': { q: 'Verben mit Präpositionen', not: ['Adjektive', 'Nomen'] },
  'Verben üben': { q: 'Verben mit Präpositionen', not: ['Adjektive', 'Nomen'] },
  'Lückentext Verb + Präposition': { q: 'Verben mit Präpositionen Lückentext' },
  'Präpositionen': { q: 'Präpositionen Akkusativ Dativ', not: ['Verben', ...ADJ] },
  'Tabelle: Präposition + Kasus': { q: 'Präpositionen Kasus zuordnen', not: ['Verben', ...ADJ] },
  'Präposition + Artikel': { q: 'Präpositionen mit Artikel', not: ['Verben', ...ADJ] },
  'Lokale Präpositionen': { q: 'lokale Präpositionen' },
  'Wechselpräpositionen': { q: 'Wechselpräpositionen' },
  'Temporale Präpositionen': { q: 'temporale Präpositionen' },
  'Kausal, Modal & Instrumental': { q: 'kausale modale Präpositionen wegen trotz' },
  'Verschmelzungen & Pronominaladverbien': { q: 'Pronominaladverbien darauf worauf' },
  'Nomen + Präposition': { q: 'Nomen mit Präpositionen', not: ['Verben', 'Adjektive'] },

  // حروف ربط و جمله
  'Konnektoren': { q: 'Konnektoren' },
  'Satz ergänzen': { q: 'Konnektoren Sätze ergänzen' },
  'Nebenordnende Konjunktionen': { q: 'Konjunktionen Position 0 und aber oder denn' },
  'Subordinierende Konjunktionen': { q: 'subordinierende Konjunktionen weil dass obwohl' },
  'Konjunktionaladverbien': { q: 'Konjunktionaladverbien deshalb trotzdem' },
  'Temporale Konnektoren': { q: 'temporale Konnektoren als wenn bevor nachdem' },
  'Zweiteilige Konnektoren': { q: 'zweiteilige Konnektoren' },
  'Final, Konsekutiv & Modal': { q: 'damit um zu sodass indem' },
  'Formelle Konnektoren': { q: 'Konnektoren formell' },
  'Satzpuzzle': { q: 'Satzbau Sätze ordnen' },
  'Hauptsatz & Fragesatz': { q: 'Satzbau Hauptsatz Fragesatz' },
  'Satzklammer': { q: 'Satzklammer' },
  'Nebensätze': { q: 'Nebensätze Satzbau', not: ['Relativsätze'] },
  'Satzglieder & Negation': { q: 'Satzglieder tekamolo nicht kein' },
  'Relativsätze': { q: 'Relativsätze Relativpronomen' },
  'Konditionalsätze': { q: 'Konditionalsätze wenn falls' },

  // B2 / C1
  'Konjunktiv II': { q: 'Konjunktiv 2' },
  'Konjunktiv I': { q: 'Konjunktiv 1 indirekte Rede' },
  'Passiv': { q: 'Passiv' },
  'Nomen-Verb-Verbindungen': { q: 'Nomen Verb Verbindungen' },
  'Nominalisierung': { q: 'Nominalisierung Nominalstil', not: ['Adjektivendungen'] },
  'Weitere Themen': { q: 'Grammatik' },
};

export const gameQuery = (topic: string, level: string): string => {
  const e = QUERIES[topic] || { q: topic };
  return [`Wordwall Deutsch ${e.q}`, level, ...(e.not || []).map(w => `-${w}`)].filter(Boolean).join(' ');
};
