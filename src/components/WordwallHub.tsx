import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, HelpCircle } from 'lucide-react';
import { IconBtn } from '../components/IconBtn';
import { gameQuery } from '../utils/gameQuery';
import type { WwSaved } from '../utils/wordwallStore';

/** شناسهٔ عمومی موتور جست‌وجوی گوگل (محدود به wordwall.net) */
export const cx = '3023d7e33af364cf4';
type Saved = WwSaved;

/** فهرست نتایج گوگل داخل خود برنامه (Programmable Search Element رایگان) */
export function GoogleResults({ cx, query, onPick }: { cx: string; query: string; onPick: (url: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const w = window as any;
    const run = () => {
      const api = w.google?.search?.cse?.element;
      if (!api || !box.current) return;
      box.current.innerHTML = '';
      const div = box.current.appendChild(document.createElement('div'));
      const gname = `ww${Date.now()}`;
      // نتیجه‌ها در همان پنجرهٔ برنامه مدیریت می‌شوند؛ بازی از طریق onPick داخل iframe باز می‌شود.
      api.render({ div, tag: 'searchresults-only', gname, attributes: { linkTarget: '_self' } });
      api.getElement(gname).execute(query);
    };
    if (w.google?.search?.cse?.element) { run(); return; }
    w.__gcse = { parsetags: 'explicit', initializationCallback: run };
    document.getElementById('ww-cse')?.remove();
    const sc = document.createElement('script');
    sc.id = 'ww-cse';
    sc.src = `https://cse.google.com/cse.js?cx=${encodeURIComponent(cx)}`;
    sc.onerror = () => setFailed(true);
    document.head.appendChild(sc);
  }, [cx, query]);
  const click = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    const a = target.closest('a');
    if (!a) return;

    // Google CSE ممکن است لینک اصلی را در یکی از این ویژگی‌ها یا در پارامتر redirect قرار دهد.
    const candidates = [
      a.getAttribute('data-ctorig'),
      a.getAttribute('data-cturl'),
      a.getAttribute('href'),
      (a as HTMLAnchorElement).href,
    ].filter(Boolean) as string[];
    let destination = '';
    for (const candidate of candidates) {
      try {
        let parsed = new URL(candidate.replace(/&amp;/g, '&'), window.location.href);
        for (const key of ['url', 'q', 'u']) {
          const nested = parsed.searchParams.get(key);
          if (nested && /wordwall\.net/i.test(nested)) {
            try { parsed = new URL(nested); } catch { /* ignore */ }
            break;
          }
        }
        if (/(^|\.)wordwall\.net$/i.test(parsed.hostname) && /\/(resource|embed|play|community)\//i.test(parsed.pathname)) {
          destination = parsed.toString();
          break;
        }
      } catch { /* try next candidate */ }
    }
    if (!destination) return;

    e.preventDefault();
    e.stopPropagation();
    onPick(destination);
  };
  return (
    <div dir="ltr" className="rounded-xl bg-white text-black text-left max-h-[55vh] overflow-y-auto" onClickCapture={click}>
      {failed && <p className="p-3 text-xs">Google lädt nicht.</p>}
      <div ref={box} />
    </div>
  );
}

/** لینک‌های Embed را از لینک‌های معمولی Wordwall جدا می‌کند. */
const embedSrc = (s: string) => {
  const match = s.match(/https?:\/\/(?:www\.)?wordwall\.net\/(?:[a-z-]+\/)?embed\/[^"'\s<>]+/i);
  return match?.[0].replace(/&amp;/g, '&') || null;
};

export async function resolve(input: string): Promise<Saved> {
  const cleaned = input.trim().replace(/&amp;/g, '&');
  const direct = embedSrc(cleaned);
  if (direct) return { src: direct.replace(/^http:\/\//i, 'https://'), title: '' };

  let parsed: URL;
  try { parsed = new URL(cleaned); }
  catch { throw new Error('لینک تمرین Wordwall معتبر نیست.'); }
  if (!/(^|\.)wordwall\.net$/i.test(parsed.hostname)) {
    throw new Error('این نتیجه لینک مستقیم Wordwall نیست. روی نتیجهٔ خود تمرین کلیک کن.');
  }
  // لینک‌های resource و play/community را برای oEmbed امتحان می‌کنیم.
  if (!/\/(resource|play|community)\//i.test(parsed.pathname)) {
    throw new Error('لینک تمرین قابل تبدیل به بازی نیست. لینک دیگری را امتحان کن.');
  }
  parsed.protocol = 'https:';
  const url = parsed.toString();
  try {
    const response = await fetch(`https://wordwall.net/api/oembed?format=json&url=${encodeURIComponent(url)}`);
    if (!response.ok) throw new Error(`oEmbed HTTP ${response.status}`);
    const d = await response.json();
    const src = embedSrc(d.html || '');
    if (src) return { src, title: d.title || '' };
  } catch { /* شبکه یا سیاست مرورگر اجازه نداده */ }
  throw new Error('Wordwall لینک Embed این تمرین را برنگرداند. از لینک Share ← Embed همان تمرین استفاده کن.');
}

/** جست‌وجو از طریق گوگل است؛ جست‌وجوی داخلی Wordwall اشتراک پولی می‌خواهد */
export const searchText = (topic: string, level: string) => gameQuery(topic, level);
export const searchUrl = (topic: string, level: string) =>
  `https://www.google.com/search?q=${encodeURIComponent(searchText(topic, level))}`;

/** هدر هم‌شکل بقیهٔ تمرین‌ها: عنوان سمت راست، ابزارها سمت چپ (✕ قرمز در چپ‌ترین جا) */
export function Header({ icon, title, onClose, onHelp }: { icon: string; title: string; onClose: () => void; onHelp?: () => void }) {
  return (
    <div className="bg-card border border-line rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2 shadow-sm">
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-lg flex-shrink-0">{icon}</span>
        <b className="text-sm font-bold truncate">{title}</b>
      </div>
      <div className="flex items-center gap-2" dir="ltr">
        <IconBtn onClick={onClose} title="خروج"><X size={18} className="text-red-500" /></IconBtn>
        {onHelp && <IconBtn onClick={onHelp} title="راهنما"><HelpCircle size={18} className="text-primary" /></IconBtn>}
      </div>
    </div>
  );
}
