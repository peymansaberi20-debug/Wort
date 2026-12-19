/**
 * prepClozePrompts.ts — پرامپت‌های ساخت «متن جای‌خالی حروف اضافه» با هوش مصنوعی
 * هم برای ساخت مستقیم داخل برنامه (aiProvider) و هم برای «کپی پرامپت» و استفاده در هر AI بیرونی.
 * خروجی مورد انتظار: JSON با فیلد text که از نشانه‌گذاری {{پاسخ|جایگزین;برچسب;نکته}} استفاده می‌کند.
 */
import { PC_TAGS, PC_TAG_INFO, type PcTag, validatePc } from '../data/prepClozeData';
import type { Lvl } from '../data/konnektorenData';

export const PC_STYLES: { id: string; fa: string; de: string }[] = [
  { id: 'free', fa: 'آزاد', de: 'frei (zum Thema passend)' },
  { id: 'story', fa: 'داستان کوتاه', de: 'kurze Erzählung' },
  { id: 'mail', fa: 'ایمیل / نامه', de: 'E-Mail oder Brief' },
  { id: 'report', fa: 'گزارش / خبر', de: 'Zeitungsbericht oder Mitteilung' },
  { id: 'dialog', fa: 'گفتگو', de: 'Dialog zwischen zwei Personen' },
  { id: 'bio', fa: 'زندگی‌نامه', de: 'kurze Biografie (nur gesicherte Fakten)' },
  { id: 'info', fa: 'متن اطلاع‌رسانی', de: 'Informationstext / Anzeige' },
];

export const PC_TOPIC_CHIPS = ['Alltag', 'Reise', 'Arbeit', 'Wohnung', 'Gesundheit', 'Umwelt', 'Stadt', 'Medien', 'Schule', 'Freizeit'];

const LEVEL_HINT: Record<Lvl, string> = {
  A1: 'sehr einfache Sätze; nur in/an/auf/mit/nach/zu/aus/von/bei/um/für; Wortschatz A1',
  A2: 'einfache Sätze; Lokal- und Temporalpräpositionen, Wechselpräpositionen, zum/zur/im/am; Wortschatz A2',
  B1: 'Verb+Präposition, Nomen+Präposition, während/wegen/trotz, Passiv mit von; Wortschatz B1',
  B2: 'Genitivpräpositionen (aufgrund, innerhalb, angesichts), da(r)-/wo(r)-Verbindungen, Adjektiv+Präposition; Wortschatz B2',
  C1: 'gehobene Präpositionen (ungeachtet, zugunsten, hinsichtlich, mithilfe), feste Verb-/Nomenverbindungen; Wortschatz C1',
  C2: 'kraft, seitens, mangels, zuzüglich, unbeschadet, inmitten; Amts- und Literatursprache; Wortschatz C2',
};

export interface PcPromptOpts {
  lvl: Lvl;
  count: number;
  topic?: string;
  style?: string;
  tags?: PcTag[];
  /** عنوان‌هایی که قبلاً ساخته شده‌اند → تکرار نشوند */
  avoid?: string[];
}

export function buildPrepClozePrompt(o: PcPromptOpts): string {
  const tags = (o.tags && o.tags.length ? o.tags : PC_TAGS);
  const style = PC_STYLES.find(s => s.id === o.style) || PC_STYLES[0];
  const tagLines = tags.map(t => `- ${t} = ${PC_TAG_INFO[t].fa}`).join('\n');
  const words = Math.round(o.count * 11 + 30);
  return `Du bist Deutschlehrer für persischsprachige Lernende. Erstelle einen zusammenhängenden Lückentext, in dem NUR Präpositionen (und damit verbundene Formen) fehlen — genau wie in einer Prüfungs-Übung „Ergänzen Sie die passenden Präpositionen / Artikel!“.

Niveau: ${o.lvl} — ${LEVEL_HINT[o.lvl]}
Textsorte: ${style.de}
Thema: ${o.topic && o.topic.trim() ? o.topic.trim() : 'frei wählen (kein Lebenslauf nötig)'}
Anzahl der Lücken: genau ${o.count}
Länge: ca. ${words} Wörter, sinnvoller Anfang und Schluss, kurze klare Sätze.
${o.avoid && o.avoid.length ? `Diese Titel schon vorhanden — anderes Thema/Szenario wählen: ${o.avoid.slice(0, 12).join('; ')}\n` : ''}
Was eine Lücke sein darf (Kategorie-Tag in Klammern, nur diese Tags verwenden):
${tagLines}
Mische die Kategorien abwechslungsreich. Mindestens 3 verschiedene Tags. Keine zwei Lücken direkt nebeneinander.

Strenge Regeln:
1) Markiere jede Lücke im Text exakt so:  {{Lösung|alternative Lösung;tag;kurze persische Regel}}
   Beispiel: Ich fahre {{mit;mod;mit + Dativ: وسیله}} dem Bus {{zur|zu der;kon;zu der = zur}} Arbeit.
2) Die Lösung ist EIN Wort (oder bei Alternativen 2 Wörter wie „zu der“). Verschmelzungen (zum, zur, im, am, ins, ans, beim, vom) als Lösung, wenn sie im Text stehen; „zu dem“ als Alternative zulassen.
3) Pro Lücke muss die Lösung eindeutig sein; nenne zusätzliche korrekte Lösungen als Alternativen (z. B. in|bei).
4) Die Regel nach dem zweiten Semikolon ist kurz (max. 8 Wörter), auf Persisch, mit Kasus-Angabe (+D / +A / +G). Bei Verb-/Nomen-/Adjektiv+Präposition die feste Verbindung nennen (z. B. sich freuen auf +A).
5) Alles Deutsche muss grammatisch einwandfrei sein, Fakten über reale Personen/Orte nur, wenn sie sicher stimmen.
6) „fa“ = vollständige persische Übersetzung des fertigen Textes (ohne Markierungen).
7) „title“ = kurzer deutscher Titel, „titleFa“ = persischer Titel.

Antworte NUR mit gültigem JSON, ohne Markdown und ohne Zusatztext:
{"title":"…","titleFa":"…","fa":"…","text":"…{{…}}…"}`;
}

export interface PcParsed { title: string; titleFa: string; fa: string; markup: string }

/** تبدیل پاسخ AI (JSON یا متن خام نشانه‌گذاری‌شده) به ساختار تمرین */
export function parsePrepClozeReply(raw: string, minGaps = 4): PcParsed {
  let s = String(raw || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  let title = '', titleFa = '', fa = '', markup = '';
  const tryJson = (x: string) => { try { return JSON.parse(x) as Record<string, unknown>; } catch { return null; } };
  let j = tryJson(s);
  if (!j) { const a = s.indexOf('{"'), b = s.lastIndexOf('}'); if (a >= 0 && b > a) j = tryJson(s.slice(a, b + 1)); }
  if (j && typeof j.text === 'string') {
    markup = j.text; title = String(j.title || ''); titleFa = String(j.titleFa || ''); fa = String(j.fa || '');
  } else {
    markup = s;
  }
  markup = markup.trim();
  const v = validatePc(markup, minGaps);
  if (!v.ok) throw new Error(v.error || 'ساختار متن معتبر نبود.');
  return { title: title.trim() || 'Präpositionen-Lückentext', titleFa: titleFa.trim(), fa: fa.trim(), markup };
}
