// بانک از سه فایل متنی همین پوشه خوانده می‌شود؛ برای افزودن نمونه فقط فایل‌ها را عوض کنید.
import raw1 from './teil1.txt?raw';
import raw2 from './teil2.txt?raw';
import raw3 from './teil3.txt?raw';

const clean = (s: string) => s.replace(/\r/g, '').replace(/^=+\nPAGE \d+\n=+\n/gm, '');
const blocks = (raw: string, head: RegExp) => clean(raw).split(head).slice(1).map(b => b.trim()).filter(Boolean);

export const TEIL2 = blocks(raw2, /^Teil 2:.*$/m).map(b => {
  const [title = '', ...rest] = b.split('\n').filter(l => !/^(Teilnehmer\/in|Lesen Sie folgenden)/.test(l)).join('\n').trim().split('\n');
  return [title.trim(), rest.join('\n').trim()];
}).filter(([, t]) => t);
export const TEIL3 = blocks(raw3, /^Teil 3:.*$/m);

export const TOPIC_NAMES = ['Reise', 'Buch', 'Film', 'Sportereignis', 'Musikveranstaltung', 'Wichtige Person', 'Wichtige Erfahrung'];
const SAMPLE_HEAD = /^([1-7])\. [^()\n]+$/m; // فهرست صفحهٔ اول پرانتز دارد و حساب نمی‌شود
const t1 = clean(raw1).split(new RegExp(SAMPLE_HEAD, 'm'));
export const TEIL1 = TOPIC_NAMES.map((name, i) => {
  const samples: string[] = [];
  for (let k = 1; k < t1.length; k += 2) if (+t1[k] === i + 1) samples.push(t1[k + 1].replace(/^-{5,}$/gm, '').trim());
  const phrases = (clean(raw1).split(new RegExp(`^${name}:$`, 'm'))[1] || '').split(/\n\s*\n|\n-{5,}/)[0].trim();
  return { name, samples, phrases };
});
