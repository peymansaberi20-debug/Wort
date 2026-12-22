/** YouGlish: بارگذاری ویجت رسمی (فقط بعد از رضایت کاربر) و آماده‌کردن عبارت جستجو */
const SRC = 'https://youglish.com/public/emb/widget.js';
export const YG_CONSENT_KEY = 'wb_youglish_ok_v1';
export const YG_RECENT_KEY = 'wb_youglish_recent_v1';

let loading: Promise<any> | null = null;

export function loadYouGlish(): Promise<any> {
  const w = window as any;
  if (w.YG?.Widget) return Promise.resolve(w.YG);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    const fail = () => { loading = null; tag.remove(); reject(new Error('youglish')); };
    const timer = window.setTimeout(fail, 15000);
    w.onYouglishAPIReady = () => { window.clearTimeout(timer); resolve(w.YG); };
    tag.src = SRC;
    tag.async = true;
    tag.onerror = () => { window.clearTimeout(timer); fail(); };
    document.head.appendChild(tag);
  });
  return loading;
}

/** «sich freuen (auf +A)» → «sich freuen auf» ؛ علامت‌های دستوری از جستجو حذف می‌شوند */
export const youglishQuery = (s: string): string =>
  (s || '')
    .replace(/\+\s*(Akk|Dat|Gen|[ADG])(?![A-Za-zÄÖÜäöüß])\.?/g, ' ')
    .replace(/(^|\s)(etwas|jemanden|jemandem|etw\.|jdn\.|jdm\.|jmd\.)(?=\s|$)/gi, ' ')
    .replace(/[|·*]/g, '')
    .replace(/[()\[\]{}"„“]/g, ' ')
    .split(/[,;/]/)[0]
    .replace(/\s+/g, ' ')
    .trim();

/** عبارت Redemittel → متن قابل جستجو: بدون جای‌خالی (…) و گزینهٔ دوم (a/b)؛ اولین تکهٔ دست‌کم دوکلمه‌ای */
export const youglishPhrase = (s: string): string => {
  const parts = (s || '')
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/(^|\s)(etw|jdn|jdm|jmd|jds)\./gi, ' ')
    .replace(/(\S+?)(\/[^\s,;.…]+)+/g, '$1')
    .split(/…|\.{2,}|_{2,}|[,;:.!?]/)
    .map(p => youglishQuery(p).replace(/^[\s–-]+|[\s–-]+$/g, ''))
    .filter(Boolean);
  return parts.find(p => p.includes(' ')) || parts.sort((a, b) => b.length - a.length)[0] || youglishQuery(s);
};
