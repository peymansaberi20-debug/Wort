/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * GrammarComingSoon.tsx — صفحهٔ تبِ گرامری که هنوز تمرین ندارد.
 * بازی‌ها جدا هستند: از آیکون 🎮 کنار تب یا دکمهٔ پایین همین صفحه باز می‌شوند.
 */
import React from 'react';
import { PageOverlay } from './PageOverlay';
import type { GramLeaf } from '../data/grammarCategories';

interface Props {
  leaf: GramLeaf;
  onClose: () => void;
  onOpenGames: () => void;
}

export default function GrammarComingSoon({ leaf, onClose, onOpenGames }: Props) {
  return (
    <PageOverlay icon="🛠️" title={leaf.fa} subtitle="تمرین در دست آماده‌سازی" onClose={onClose}>
      <article className="bg-card border border-line rounded-2xl shadow-sm p-5 space-y-4 text-right">
        <header className="space-y-1 text-center border-b border-line pb-4">
          <span className="text-4xl block" aria-hidden>📚</span>
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">این تمرین به‌زودی اضافه می‌شود</h2>
          <p className="text-xs text-muted font-sans" dir="ltr">{leaf.de}</p>
        </header>

        <p className="text-sm leading-7 text-slate-800 dark:text-slate-100">
          برای مبحث «{leaf.fa}» هنوز تمرینی در برنامه قرار نگرفته است. این بخش در به‌روزرسانی‌های بعدی تکمیل می‌شود.
        </p>

        <p className="text-sm leading-7 text-muted">
          تا آن زمان می‌توانید همین مبحث را با «بازی و گرامر» تمرین کنید: یک بازی جستجو و ذخیره کنید تا همیشه زیر همین موضوع در دسترس باشد.
        </p>

        <div className="space-y-2 pt-1">
          <button onClick={onOpenGames} className="w-full h-12 rounded-xl bg-primary-solid text-white text-sm font-bold shadow-sm">
            🎮 بازی‌های این مبحث
          </button>
          <button data-back onClick={onClose} className="w-full rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-3 text-xs font-bold">
            بازگشت به فهرست گرامر
          </button>
        </div>
      </article>
    </PageOverlay>
  );
}
