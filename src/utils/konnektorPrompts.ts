/**
 * konnektorPrompts.ts — پرامت‌های تمرین «ساخت جمله با همهٔ حروف ربط»
 * همهٔ تعامل با هوش مصنوعی از اینجا ساخته می‌شود: تولید تمرین، تصحیح سه‌لایه،
 * ترجمهٔ واژه با کلیک، و چت درون‌خطیِ هر جمله.
 */

import { Lvl, KonnektorItem, LVL_INFO } from '../data/konnektorenData';

/** پیام سیستم مشترک: معلم آلمانی، پاسخ فارسی، مثال آلمانی، JSON تمیز */
export const SYS_AI =
  'Du bist eine erfahrene Deutschlehrkraft (DaF) und korrigierst wie eine muttersprachliche Prüfungskorrektheit (Goethe-Zertifikat / telc / ÖSD). ' +
  'Antworte auf Persisch (Farsi), alle deutschen Beispiele und Sätze bleiben auf Deutsch. ' +
  'Ton: freundlich, konkret, ermutigend, keine langen Vorreden. ' +
  'Wenn JSON gefordert ist, liefere NUR gültiges JSON — ohne Markdown-Codezäune, ohne Einleitung, ohne Erklärung.';

/** توصیف دقیق سطح برای پرامت */
export const lvlSpec = (l: Lvl): string => LVL_INFO[l].spec;

/** پراخت تمرین: N جملهٔ نیمه‌تمام با حروف ربطِ همان سطح (یا حروف ربطِ انتخابیِ کاربر) */
export function buildExercisePrompt(level: Lvl, count: number, topic: string, konns: KonnektorItem[], specOverride?: string): string {
  const list = konns.map(k => k.w).join(' | ');
  const t = topic.trim();
  const spec = specOverride || lvlSpec(level);
  return `Erzeuge ${count} Aufgaben vom Typ „Sätze komplettieren“ für Lerner der Stufe ${level}.

Sprachliche Vorgaben:
${spec}

Erlaubte Leit-Konnektoren (NUR aus dieser Liste, jeder höchstens einmal, wähle abwechslungsreich aus verschiedenen Kategorien):
${list}
${t ? `\nThema der Sätze: „${t}“ — alle Sätze sollen zu diesem Thema passen.` : '\nThema: frei, aber abwechslungsreich (Alltag, Arbeit, Umwelt, Reisen, Technik, Gesellschaft …).'}

Format jeder Aufgabe:
- „first“: der VORGEGEBENE erste Teilsatz. Er MUSS den Leit-Konnektor an der richtigen Position enthalten und mit einem Komma enden (oder bei Konditionalsatz mit „dann“-Nachsatz mit Komma enden).
  Beispiele für die Bauweise:
  {"no":1,"connector":"weil","first":"Weil ich sehr gerne reise,"}
  {"no":2,"connector":"daher","first":"Auf Dosen und Flaschen gibt es 25 Cent Pfand, daher"}
  {"no":3,"connector":"darauf / daran / darüber + dass","first":"Besonders die junge Generation hofft darauf,","hint":"dass …"}
- „hint“: nur wenn der Lernende beim Ergänzen einen Startpunkt braucht (z. B. "dann" bei wenn-Sätzen, "dass …" nach Verb+Präposition). Sonst leerer String "".
- „model“: eine MUSTER-Fortsetzung (NUR der zweite Teilsatz — der Konnektor wird NICHT wiederholt). Wortstellungs-Fokus ist der KERN dieser Übung:
    · Adverb-Konnektoren (darum, deshalb, trotzdem, dennoch, allerdings …) → die Fortsetzung beginnt direkt mit dem Verb (Position 2).
    · Nebensatz-Konnektoren (obwohl, weil, damit, sodass, bevor, nachdem …) → im Nebensatz steht das Verb am Ende; die Fortsetzung beginnt mit dem Subjekt.
  Logisch sinnvoll, Niveau ${level}, natürliche Alltagssprache.
- „fa“: روان‌ترین ترجمهٔ فارسی کل جمله (first + Konnektor + model) — فقط متن ترجمه، بدون توضیح.
- Die Schwierigkeit der Ergänzung (zweiter Teilsatz) muss ${level} entsprechen.
- Vermeide zwei Aufgaben mit demselben Konnektor. Mische Kategorien (kausal, konzessiv, final, temporal …).
- Inhaltlich: logisch ergänzbare, interessante Sätze — keine Nonsens-Sätze.

Antworte NUR mit einem JSON-Array in genau dieser Form:
[{"no":1,"connector":"…","first":"…","hint":"…","model":"…","fa":"…"}]`;
}

/** پراخت تصحیح: سه لایهٔ بازخورد — گرامری، مفهومی، تفکر آلمانی */
export function buildCorrectionPrompt(
  level: Lvl,
  items: { no: number; connector: string; first: string; hint?: string }[],
  answers: Record<number, string>
): string {
  const payload = items.map(it => ({
    no: it.no,
    connector: it.connector,
    first: it.first,
    hint: it.hint || '',
    user: (answers[it.no] || '').trim()
  }));
  return `Korrigiere die Ergänzungen eines Lerners der Stufe ${level} (${lvlSpec(level)}).

Aufgaben und Antworten des Lerners (JSON):
${JSON.stringify(payload, null, 1)}

Prüfe für jede Antwort DREI Dinge und antworte pro Aufgabe:
1) „grammar“ (auf Persisch, MAXIMAL 1 kurzer Satz, höchstens 12 Wörter): Konnektor richtig gesetzt und an richtiger Position? Wortstellung: Verb am Ende im Nebensatz, Position 2 im Hauptsatz? Kommas? Zeitformen stimmig? Nenne den Fachbegriff und zeige die Berichtigung kurz (deutsch).
2) „meaning“ (auf Persisch, MAXIMAL 1 kurzer Satz, höchstens 12 Wörter): Passt der Inhalt logisch zum ersten Teilsatz? Ist die Ergänzung sinnvoll oder widersprüchlich?
3) „thinking“ (auf Persisch, MAXIMAL 1 kurzer Satz, höchstens 12 Wörter): „Deutsches Denken“ — wie würde ein/e Muttersprachler/in das natürlich formulieren? Gib gern eine idiomatischere Alternative (deutsch). Wenn die Antwort schon natürlich ist: sage das und gib einen kleinen Zusatz-Tipp.
4) „userFa“ (auf Persisch): die Übersetzung des Satzes DES LERNERS — erster Teilsatz + Konnektor + seine Ergänzung, GENAU so wie er geschrieben ist (auch wenn er fehlerhaft ist) — nur der Übersetzungstext, ohne Erklärung.
5) „fa“ (auf Persisch): die Übersetzung des GESAMTEN korrigierten Satzes („corrected“) ins Persische — nur der Übersetzungstext, ohne Erklärung.
6) „understanding“ (auf Persisch, MAXIMAL 1 kurzer Satz, höchstens 12 Wörter): was ein/e Muttersprachler/in beim Lesen DES LERNERSATZES tatsächlich versteht (auch wenn er fehlerhaft ist).
7) „good“: die Dinge, die der Lerner RICHTIG gemacht hat (Konnektorwahl, Wortstellung/Jahresposition des Verbs, Kasus, Komma, Zeitform, Wortschatz …) — Liste von Objekten: „text“ = das korrekte Stück (auf Deutsch), „why“ = Erklärung in höchstens 8 Wörtern (auf Persisch). Wenn nichts: leeres Array.
8) „errors“: die Fehler EINS NACH DEM ANDEREN — Liste von Objekten: „bad“ = das Falsche (auf Deutsch), „fix“ = die Korrektur (auf Deutsch), „why“ = Erklärung in höchstens 8 Wörtern (auf Persisch). Wenn es keinen Fehler gibt: leeres Array.

Regeln:
- „corrected“: der komplett korrigierte GESAMTSATZ (erster Teilsatz + korrigierte Ergänzung) auf Deutsch. Wenn die Antwort schon perfekt ist: exakt der Satz des Lerners.
- „ok“: true nur, wenn Ergänzung inhaltlich und grammatisch akzeptabel ist (kleine Rechtschreibfehler: noch ok=true, aber im „grammar“ erwähnen).
- Wenn die Antwort leer ist: ok=false, corrected="", userFa="", fa="", understanding="", good=[], errors=[], grammar="پاسخ ندادی", meaning="", thinking="گزینهٔ نمونه در فیلد corrected خالی است؛ در چت بخواه تا نمونه بدهم."
- Antworte auf Persisch, deutsche Beispiele auf Deutsch. Alle persischen Texte sehr kurz — kein Aufsatz.
- Antworte NUR mit JSON-Array:
[{"no":1,"ok":true,"corrected":"…","userFa":"…","fa":"…","grammar":"…","meaning":"…","thinking":"…","understanding":"…","good":[{"text":"…","why":"…"}],"errors":[{"bad":"…","fix":"…","why":"…"}]}]`;
}

/** پراخت ترجمهٔ واژه با کلیک (متن‌ها AI تولید کرده‌اند، پس واژه‌نامهٔ ثابت کافی نیست) */
export function buildWordPrompt(word: string, sentence: string, level: Lvl): string {
  return `Übersetze das deutsche Wort „${word}“ für einen Lerner der Stufe ${level}.
Kontextsatz: „${sentence}“

Regeln:
- „lemma“: die Grundform des Wortes (Infinitiv bei Verben, Nominativ Singular bei Substantiven, Positiv bei Adjektiven).
- Trennbare Verben: Ist das Wort im Satz der Verbteil oder das abgetrennte Präfix („Ich rufe dich an“), dann ist „lemma“ der ganze Infinitiv („anrufen“) und „fa“ dessen Bedeutung.
- „fa“: die passende Übersetzung ins Persische IM KONTEXT des Satzes (nicht nur Wörterbuch-Bedeutung), kurz.
- „pos“: "noun" | "verb" | "adj" | "adv" | "phrase" | "other".
- „art“: bei Substantiven "der"/"die"/"das", sonst "".
- „ex“: ein kurzer, sehr einfacher neuer Beispielsatz auf Deutsch mit dem LEMMA (nicht das Kontext-Beispiel kopieren).
- „exFa“: Übersetzung des Beispielsatzes ins Persische.

Antworte NUR mit JSON:
{"lemma":"…","fa":"…","pos":"…","art":"…","ex":"…","exFa":"…"}`;
}

/** پرامت چت درون‌خطیِ هر جمله — با حافظهٔ گفتگوی همان جمله */
export interface ChatCtx {
  no: number;
  connector: string;
  first: string;
  userText: string;
  question: string;
  correction?: { ok: boolean; corrected: string; grammar: string; meaning: string; thinking: string } | null;
  history: { role: 'user' | 'ai'; text: string }[];
}

export function buildChatPrompt(ctx: ChatCtx, level: Lvl): string {
  const corr = ctx.correction
    ? `تصحیح پیشین معلم:\n- جملهٔ درست: ${ctx.correction.corrected}\n- گرامری: ${ctx.correction.grammar}\n- مفهومی: ${ctx.correction.meaning}\n- تفکر آلمانی: ${ctx.correction.thinking}`
    : '(هنوز تصحیح نشده — اگر لازم است خودت جملهٔ کامل را در نظر بگیر.)';
  const hist = ctx.history.length
    ? 'گفتگوی پیشین همین جمله:\n' + ctx.history.map(m => (m.role === 'user' ? 'دانش‌آموز: ' : 'معلم: ') + m.text).join('\n')
    : '(شروع گفتگو)';
  return `جملهٔ تمرین شمارهٔ ${ctx.no} (سطح ${level}):
- بخش اول (داده‌شده): ${ctx.first}
- حرف ربط هدف: ${ctx.connector}
- تکمیل دانش‌آموز: ${ctx.userText || '(خالی)'}

${corr}

${hist}

پرسش تازهٔ دانش‌آموز:
«${ctx.question}»

قواعد پاسخ:
- فارسی جواب بده، مثال‌های آلمانی را آلمانی بنویس.
- خیلی کوتاه: حداکثر ۲ جملهٔ چندکلمه‌ای، نه انشا (فقط اگر دانش‌آموز صریحاً توضیح بیشتر خواست، بیشتر).
- اگر گرامر یا جایگاه فعل مطرح است، مثال متضاد (غلط/درست) بده.
- اگر می‌شود با حرف ربط دیگری هم جمله ساخت، یکی دو جایگزین طبیعی پیشنهاد بده و فرق معنایی را بگو.
- بدون تعارف و موعظه.`;
}
