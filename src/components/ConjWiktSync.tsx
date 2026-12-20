/**
 * همگام‌سازی Präsens فعل‌های واژگان با de.wiktionary:
 *   • فعل‌هایی که conj ندارند → از ویکی‌واژه پر می‌شوند
 *   • فعل‌هایی که conj دارند ولی با ویکی‌واژه فرق دارد (یا ناقص است) → اصلاح می‌شوند
 *   • فعل جداشدنی/بازتابی فقط با شکل کامل و سازگار؛ وگرنه دست‌نخورده می‌ماند (حدس نمی‌زنیم)
 * نتیجه اول فقط نمایش داده می‌شود؛ تغییر فقط پس از تأیید کاربر ذخیره می‌شود.
 */
import React, { useRef, useState } from 'react';
import type { Word } from '../types';
import { isVerbPos } from '../utils/storage';
import { conjDiffers, wiktConjFor, wiktEntry } from '../utils/wiktionary';
import { showToast } from '../utils/feedback';

interface Item {
  word: Word;
  to: string;
  sep: string;
  kind: 'fill' | 'fix';
  on: boolean;
}

const CONCURRENCY = 4;
const shown = (c: string) => c.split('|').join(' · ');

export const ConjWiktSync: React.FC<{ words: Word[]; onCompleteWord?: (updated: Word) => void }> = ({ words, onCompleteWord }) => {
  const [phase, setPhase] = useState<'idle' | 'scanning' | 'ready'>('idle');
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [items, setItems] = useState<Item[]>([]);
  const [stats, setStats] = useState({ same: 0, noWikt: 0, skipped: 0 });
  const cancelRef = useRef(false);

  const scan = async () => {
    const verbs = words.filter(w => isVerbPos(w.pos) || !!w.conj);
    cancelRef.current = false;
    setPhase('scanning');
    setItems([]);
    setProgress({ done: 0, total: verbs.length });
    const found: Item[] = [];
    let same = 0, noWikt = 0, skipped = 0, done = 0, next = 0;
    const worker = async () => {
      while (!cancelRef.current) {
        const i = next++;
        if (i >= verbs.length) return;
        const w = verbs[i];
        try {
          const e = await wiktEntry(w.de, { kind: 'verb' });
          if (!e || e.kind !== 'verb') noWikt++;
          else {
            const cur = String(w.conj || '').trim();
            const to = wiktConjFor(e, w.de, w.sep || '', !cur);
            if (!to) skipped++;
            else if (!cur) found.push({ word: w, to, sep: e.sep || '', kind: 'fill', on: true });
            else if (conjDiffers(cur, to)) found.push({ word: w, to, sep: e.sep || '', kind: 'fix', on: true });
            else same++;
          }
        } catch { noWikt++; }
        done++;
        if (done % 5 === 0 || done === verbs.length) setProgress({ done, total: verbs.length });
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    found.sort((a, b) => a.word.de.localeCompare(b.word.de, 'de'));
    setItems(found);
    setStats({ same, noWikt, skipped });
    setProgress(p => ({ ...p, done }));
    setPhase('ready');
  };

  const apply = () => {
    const chosen = items.filter(x => x.on);
    if (!chosen.length || !onCompleteWord) return;
    chosen.forEach(x => onCompleteWord({ ...x.word, conj: x.to, sep: x.word.sep || x.sep || '' } as Word));
    showToast(`✅ Präsens ${chosen.length} فعل طبق ویکی‌واژه به‌روز شد.`);
    setItems(items.filter(x => !x.on));
  };

  const fills = items.filter(x => x.kind === 'fill');
  const fixes = items.filter(x => x.kind === 'fix');
  const chosenCount = items.filter(x => x.on).length;

  const list = (title: string, rows: Item[]) => rows.length > 0 && (
    <div className="space-y-1.5">
      <div className="text-xs font-bold text-muted">{title} ({rows.length})</div>
      <div className="max-h-64 overflow-y-auto space-y-1.5 pr-0.5">
        {rows.map(x => (
          <label key={x.word.id} className="flex items-start gap-2 p-2 rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer">
            <input type="checkbox" className="mt-1" checked={x.on} onChange={() => setItems(it => it.map(y => (y === x ? { ...y, on: !y.on } : y)))} />
            <span className="min-w-0 flex-1 text-xs leading-5" dir="ltr">
              <b className="font-sans text-sm">{x.word.de}</b>
              {x.kind === 'fix' && <span className="block text-red-600 dark:text-red-400 line-through break-words">{shown(String(x.word.conj))}</span>}
              <span className="block text-emerald-700 dark:text-emerald-400 break-words">{shown(x.to)}</span>
            </span>
          </label>
        ))}
      </div>
    </div>
  );

  return (
    <details className="bg-card border border-line rounded-2xl p-4 text-right">
      <summary className="cursor-pointer text-sm font-bold">🔄 همگام‌سازی Präsens فعل‌ها با ویکی‌واژه</summary>
      <div className="mt-3 space-y-3" dir="rtl">
        <p className="text-xs text-muted leading-6">
          صرف Präsens فعل‌های خالی را از de.wiktionary پر می‌کند و صرف‌هایی را که با ویکی‌واژه فرق دارند اصلاح می‌کند. افعال جداشدنی و بازتابی فقط وقتی تغییر می‌کنند که ویکی‌واژه شکل کامل بدهد.
          قبل از ذخیره، فهرست تغییرات را می‌بینی و می‌توانی هر مورد را رد کنی.
        </p>

        {phase !== 'scanning' && (
          <button type="button" onClick={() => void scan()} className="w-full py-2.5 rounded-xl text-sm font-bold bg-primary text-white">
            {phase === 'ready' ? 'بررسی دوباره' : 'بررسی فعل‌ها'}
          </button>
        )}

        {phase === 'scanning' && (
          <div className="space-y-2">
            <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div className="h-full bg-primary transition-all" style={{ width: `${progress.total ? Math.round((progress.done / progress.total) * 100) : 0}%` }} />
            </div>
            <div className="flex items-center justify-between text-xs text-muted">
              <span>در حال خواندن از ویکی‌واژه… {progress.done} از {progress.total}</span>
              <button type="button" onClick={() => { cancelRef.current = true; }} className="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 font-bold">توقف</button>
            </div>
          </div>
        )}

        {phase === 'ready' && (
          <div className="space-y-3">
            <div className="text-xs leading-6">
              {items.length === 0
                ? 'همه‌چیز با ویکی‌واژه یکی است؛ چیزی برای تغییر نیست.'
                : `${fills.length} فعل بدون صرف و ${fixes.length} فعل با صرف متفاوت پیدا شد.`}
              <span className="block text-muted">
                بدون تغییر: {stats.same} · در ویکی‌واژه نبود/شکل کامل نداشت: {stats.noWikt + stats.skipped}
              </span>
            </div>
            {list('پر کردن صرفِ خالی', fills)}
            {list('اصلاح صرف متفاوت', fixes)}
            {items.length > 0 && (
              <button type="button" onClick={apply} disabled={!chosenCount || !onCompleteWord} className="w-full py-2.5 rounded-xl text-sm font-bold bg-emerald-600 text-white disabled:opacity-50">
                اعمال {chosenCount} تغییر
              </button>
            )}
          </div>
        )}
      </div>
    </details>
  );
};
