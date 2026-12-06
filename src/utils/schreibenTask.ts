/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * schreibenTask.ts — صورت‌سوال‌های Schreiben را از متن خام به قالب ساخت‌یافته تبدیل می‌کند
 * تا همه‌جا (ایمیل/نامه، گوته/ÖSD/telc/EPD، آزمون کامل، بایگانی) مثل «تمرین آزاد» نمایش داده شوند:
 *   عنوان → Aufgabe → کادر موقعیت (ایتالیک) → دستور پررنگ (تعداد واژه) → خطوط جدا (Leitpunkte a) b) c))
 *
 * فقط روی تمرین‌هایی کار می‌کند که هنوز `structured` ندارند (opinion / Argumentation / forum
 * خودشان قالب ساخت‌یافته دارند و دست‌نخورده می‌مانند).
 */

export interface ParsedTask {
  title: string;
  aufgabe: string;
  intro: string;
  quote: string;
  instrBold: string;
  instrRest: string[];
}

export interface TaskCtx {
  title: string;
  aufgabe: string;
  /** تعداد واژهٔ رسمی Teil، مثل 'ca. 80' — فقط وقتی در متن سؤال نیامده باشد */
  wr?: string;
  /** اگر true باشد، خط «Aufgabe …» که AI نوشته کنار گذاشته و aufgabe بالا استفاده می‌شود */
  force?: boolean;
}

/** عنوان و فعل آلمانی هر موضوع تمرین آزاد */
export const TOPIC_DE: Record<string, { title: string; verb: string }> = {
  zus: { title: 'Zusammenfassung', verb: 'Text zusammenfassen' },
  work: { title: 'E-Mail im Beruf', verb: 'E-Mail schreiben' },
  bewerbung: { title: 'Bewerbung', verb: 'Bewerbungsschreiben verfassen' },
  haus: { title: 'Wohnung und Hausverwaltung', verb: 'E-Mail schreiben' },
  insurance: { title: 'Versicherung und Amt', verb: 'Brief schreiben' },
  doctor: { title: 'Arztpraxis und Termin', verb: 'E-Mail schreiben' },
  opinion: { title: 'Meinung', verb: 'Stellungnahme schreiben' },
  friend: { title: 'Nachricht an Freunde', verb: 'Nachricht schreiben' },
  report: { title: 'Erfahrungsbericht', verb: 'Bericht schreiben' },
  school: { title: 'Schule und Ausbildung', verb: 'Nachricht schreiben' },
  travel: { title: 'Reisen und Buchung', verb: 'E-Mail schreiben' },
  complaint: { title: 'Beschwerde', verb: 'Beschwerde schreiben' },
  shopping: { title: 'Bestellung und Einkauf', verb: 'E-Mail schreiben' },
  rent: { title: 'Mängel in der Wohnung', verb: 'Mängelanzeige schreiben' },
  apology: { title: 'Entschuldigung', verb: 'Entschuldigung schreiben' },
  invitation: { title: 'Einladung', verb: 'Einladung schreiben' },
  thesis: { title: 'Wissenschaftlicher Text', verb: 'Text schreiben' },
  argument: { title: 'Argumentation', verb: 'Text schreiben' }
};

const MARK = '\u0001';
const ABBR = /\b(?:ca|z\. ?B|bzw|usw|Nr|d\. ?h|Dr|Prof|u\. ?a|inkl|evtl|ggf|etc|max|min|Str|vgl)\./gi;
const BUL = /^\s*(?:\(?([a-fA-F])\)|[-–•*·]|\d{1,2}[.)])\s+(.+)$/;
const IMP = /^(?:\p{Lu}\p{Ll}+en Sie\b|Schreib\p{Ll}*\b|Verfass\p{Ll}*\b)/u;

/** جمله‌ها را جدا می‌کند، بدون شکستن اختصارها (ca. / z. B.) و عددها (14.30 / am 3. Mai) */
const splitSentences = (line: string): string[] => {
  const p = line
    .replace(ABBR, m => m.replace(/\./g, MARK))
    .replace(/(\d)\.(\d)/g, `$1${MARK}$2`)
    .replace(/(\d)\.(?=\s+\p{L})/gu, `$1${MARK}`);
  const out = p.match(/[^.!?]+(?:[.!?]+["”“)]*|$)/g) || [p];
  return out.map(s => s.split(MARK).join('.').trim()).filter(Boolean);
};

const isInstr = (s: string): boolean =>
  IMP.test(s) || (/\d/.test(s) && /W[öo]rter/i.test(s)) || /^(?:Beachten|Achten) Sie\b/.test(s) || /^Für eine gute Bewertung/.test(s);

export const structureTask = (taskDe: string, ctx: TaskCtx): ParsedTask => {
  let t = String(taskDe || '').replace(/\r/g, '').replace(/\*\*/g, '').replace(/^#+\s*/gm, '').trim();

  // Leitpunkte که پشت‌سرهم در یک خط آمده‌اند (a) … b) … c) …) → هرکدام یک خط
  if (/(^|\s)a\)\s/.test(t) && /\sb\)\s/.test(t)) {
    t = t.replace(/([^\n])[ \t]+(?=[a-f]\)\s)/g, '$1\n');
  }

  const units: string[] = [];
  for (const l of t.split('\n').map(x => x.trim()).filter(Boolean)) {
    if (BUL.test(l)) units.push(l); else units.push(...splitSentences(l));
  }

  let aufgabe = ctx.aufgabe;
  const aufgabeRe = /^(?:Aufgabe|Teil)\b[^:]{0,24}:/i;
  const pre: string[] = [];
  const bullets: string[] = [];
  const post: string[] = [];
  let seenBullet = false;
  for (const u of units) {
    const m = u.match(BUL);
    if (m) {
      seenBullet = true;
      const lab = m[1] ? m[1].toLowerCase() : String.fromCharCode(97 + bullets.length);
      bullets.push(`${lab}) ${m[2]}`);
      continue;
    }
    if (!seenBullet && pre.length === 0 && aufgabeRe.test(u)) {
      if (!ctx.force) aufgabe = u;
      continue;
    }
    (seenBullet ? post : pre).push(u);
  }

  const sit: string[] = [];
  const ins: string[] = [];
  for (const s of pre) (isInstr(s) ? ins : sit).push(s);

  // خط پررنگ: جمله‌ای که تعداد واژه دارد؛ وگرنه اولین دستور (نه مقدمهٔ «…ein:»)
  let bi = ins.findIndex(s => /\d/.test(s) && /W[öo]rter/i.test(s));
  if (bi < 0) bi = ins.findIndex(s => !s.endsWith(':'));
  let bold = bi >= 0 ? ins[bi] : '';
  const before = bi >= 0 ? ins.slice(0, bi) : [];
  const after = bi >= 0 ? ins.slice(bi + 1) : ins.slice();
  if (!bold && ctx.wr) bold = `Schreiben Sie ${ctx.wr} Wörter.`;

  let quote = sit.join(' ');
  let intro = before.join(' ');
  if (!quote) { quote = intro; intro = ''; }
  if (!quote) { quote = bold; bold = ''; }
  if (!quote) quote = t;

  return { title: ctx.title, aufgabe, intro, quote, instrBold: bold, instrRest: [...after, ...bullets, ...post] };
};
