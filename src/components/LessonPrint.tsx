/**
 * LessonPrint.tsx — دکمهٔ چاپ بخش «آموزش» همهٔ تمرین‌ها.
 * عنوان‌های اکاردئونی (<details>) داخل نزدیک‌ترین [data-lessons] را فهرست می‌کند؛ کاربر یکی، چندتا یا همه را
 * انتخاب می‌کند و چاپ از لایهٔ سراسری (PrintPreview + runPrint) انجام می‌شود.
 */
import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import { PrintPreview } from './trainerUI';

type Item = { title: string; html: string };

const readItem = (d: HTMLDetailsElement): Item => {
  const sum = d.querySelector(':scope > summary');
  const parts = sum ? Array.from(sum.childNodes).map(n => (n.textContent || '').trim()).filter(Boolean) : [];
  const c = d.cloneNode(true) as HTMLDetailsElement;
  c.open = true;
  c.querySelectorAll('button, input, select').forEach(e => e.remove());
  // جدول‌های اسکرولی در چاپ بریده نشوند
  c.querySelectorAll<HTMLElement>('[class*="overflow"]').forEach(e => { e.style.overflow = 'visible'; });
  const s = c.querySelector<HTMLElement>(':scope > summary');
  if (s) { s.style.listStyle = 'none'; s.style.display = 'flex'; s.style.gap = '8px'; s.style.breakAfter = 'avoid'; }
  return { title: parts.join(' — '), html: c.outerHTML };
};

export const LessonPrint: React.FC<{ title: string }> = ({ title }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [sel, setSel] = useState<number[]>([]);
  const [preview, setPreview] = useState(false);
  // درسِ تو در تو (مثلاً داخل «حرف اضافه + آرتیکل»): فقط دکمهٔ بیرونی نمایش داده می‌شود
  const [nested, setNested] = useState(false);
  useLayoutEffect(() => {
    setNested(!!ref.current?.closest('[data-lessons]')?.parentElement?.closest('[data-lessons]'));
  }, []);

  const openPicker = () => {
    const box = ref.current?.closest('[data-lessons]');
    const list = Array.from(box?.querySelectorAll('details') || [])
      .filter(d => !d.parentElement?.closest('details')) // فقط سطح اول
      .map(readItem);
    setItems(list);
    setSel(list.map((_, i) => i));
  };
  const close = () => { setItems(null); setPreview(false); };
  const all = !!items && sel.length === items.length;
  const toggle = (i: number) => setSel(s => s.includes(i) ? s.filter(x => x !== i) : [...s, i].sort((a, b) => a - b));
  const row = 'flex items-center gap-2 p-2.5 rounded-xl border border-line cursor-pointer text-sm';

  return (
    <div ref={ref} className={nested ? 'hidden' : 'flex justify-end'}>
      <button type="button" onClick={openPicker} title="چاپ آموزش" aria-label="print" className="w-9 h-9 rounded-xl border border-line bg-slate-50 dark:bg-slate-800 flex items-center justify-center">
        <Printer size={17} />
      </button>
      {items && !preview && createPortal(
        <div className="fixed inset-0 z-[900] bg-black/50 flex items-center justify-center p-3" dir="rtl" onClick={close}>
          <div className="bg-card border border-line rounded-2xl p-4 w-full max-w-md max-h-[85vh] flex flex-col gap-2" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <b className="text-sm">کدام بخش‌ها چاپ شوند؟</b>
              <button type="button" onClick={close} aria-label="close"><X size={18} /></button>
            </div>
            <label className={`${row} font-bold`}>
              <input type="checkbox" checked={all} onChange={() => setSel(all ? [] : items.map((_, i) => i))} /> همه
            </label>
            <div className="overflow-y-auto space-y-1.5">
              {items.map((it, i) => (
                <label key={i} className={row}>
                  <input type="checkbox" checked={sel.includes(i)} onChange={() => toggle(i)} />
                  <bdi>{it.title}</bdi>
                </label>
              ))}
            </div>
            <button type="button" disabled={!sel.length} onClick={() => setPreview(true)} className="h-11 rounded-xl bg-primary-solid text-white text-sm font-bold disabled:opacity-40">
              🖨 پیش‌نمایش چاپ ({sel.length.toLocaleString('fa-IR')})
            </button>
          </div>
        </div>,
        document.body
      )}
      {items && (
        <PrintPreview
          open={preview}
          onClose={() => setPreview(false)}
          title={title}
          docTitle={title}
          questions={<div className="space-y-3">{sel.map(i => <div key={i} dangerouslySetInnerHTML={{ __html: items[i].html }} />)}</div>}
        />
      )}
    </div>
  );
};
