import React, { useState } from 'react';
import { Header } from './WordwallHub';
import { GRAM_CATEGORIES, leafTopic, type GramLeaf } from '../data/grammarCategories';

import { ModalBackdrop } from './ModalBackdrop';
/** فهرست آبشاری همهٔ تمرین‌های گرامر: دسته ← گروه ← تب؛ برای انتخاب مقصد انتقال بازی‌ها */
export default function GrammarMovePicker({ count, fromTopic, onPick, onClose }: { count: number; fromTopic: string; onPick: (leaf: GramLeaf) => void; onClose: () => void }) {
  const [cat, setCat] = useState('');
  const [group, setGroup] = useState('');
  const row = 'w-full rounded-xl border border-line px-3 py-3 text-right text-sm font-bold flex items-center justify-between gap-2';
  const de = (t: string) => <span dir="ltr" className="block font-sans text-2xs font-semibold text-muted">{t}</span>;
  return (<ModalBackdrop layer="top" onClose={onClose} closeOnBackdrop={false} className="overflow-y-auto bg-card text-slate-900 dark:text-slate-100 text-right" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="max-w-none mx-auto p-3 space-y-2">
        <Header icon="✂️" title={`انتقال ${count} بازی به…`} onClose={onClose} />
        {GRAM_CATEGORIES.map(c => (
          <div key={c.id} className="space-y-1.5">
            <button className={row} aria-expanded={cat === c.id} onClick={() => { setCat(cat === c.id ? '' : c.id); setGroup(''); }}>
              <span>{c.icon} {c.fa}{de(c.de)}</span><span>{cat === c.id ? '▾' : '◂'}</span>
            </button>
            {cat === c.id && (
              <div className="ms-3 ps-2 border-s-2 border-line space-y-1.5">
                {c.groups.map(g => (
                  <div key={g.id} className="space-y-1.5">
                    <button className={row} aria-expanded={group === g.id} onClick={() => setGroup(group === g.id ? '' : g.id)}>
                      <span>{g.icon} {g.fa}{de(g.de)}</span><span>{group === g.id ? '▾' : '◂'}</span>
                    </button>
                    {group === g.id && (
                      <div className="ms-3 ps-2 border-s-2 border-line space-y-1.5">
                        {g.tabs.map(t => (
                          <button key={t.id} disabled={leafTopic(t) === fromTopic} className={`${row} bg-slate-100 dark:bg-slate-800 disabled:opacity-40`} onClick={() => onPick(t)}>
                            <span>{t.fa}{de(t.de)}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </ModalBackdrop>);
}
