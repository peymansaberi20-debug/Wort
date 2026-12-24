import { wordPool } from './QuickAddPopup';
import React, { useEffect, useState } from 'react';
import type { Word } from '../types';
import { VocabularyView } from '../views/VocabularyView';

import { ModalBackdrop } from './ModalBackdrop';
import { showToast } from '../utils/feedback';
import { QuickAddPopup, type QuickAddTarget } from './QuickAddPopup';
/**
 * پنجرهٔ سراسری «افزودن واژه»
 *
 * وقتی در پاپ‌آپ ترجمهٔ هر جای برنامه «افزودن به واژه‌نامه» زده شود، WordLookupModal رویداد
 * `wb-open-add-word` را پخش می‌کند و این کامپوننت همان فرم کامل افزودنِ تب «واژگان»
 * (با تکمیل خودکار، کنترل املا، تکراری‌یاب و …) را روی همان صفحه باز می‌کند — بدون عوض‌کردن تب،
 * پس تمرین یا صفحه‌ای که کاربر در آن بود دست‌نخورده زیرش می‌ماند.
 *
 * بعد از ذخیره، handleSaveWord (در App) پروفایل واژه را باز می‌کند؛ با بستن پروفایل
 * کاربر دقیقاً به همان جایی برمی‌گردد که بود.
 */
interface Props {
  words: Word[];
  leechN: number;
  onSaveWord: (data: Partial<Word>, isEdit: boolean) => void;
  onDeleteWord: (word: Word) => void;
  onSelectWord: (word: Word) => void;
  onOpenHelp: (topic: string) => void;
  /** با باز/بسته شدن پنجره صدا زده می‌شود (App از آن برای توقف ثانیه‌شمار تمرین استفاده می‌کند) */
  onOpenChange?: (open: boolean) => void;
}

export const AddWordHost: React.FC<Props> = ({
  words,
  leechN,
  onSaveWord,
  onDeleteWord,
  onSelectWord,
  onOpenHelp,
  onOpenChange
}) => {
  const [draft, setDraft] = useState<Partial<Word> | null>(null);
  // با هر بار باز شدن، فرم از نو ساخته می‌شود (حالت قبلی فرم باقی نمی‌ماند)
  const [session, setSession] = useState(0);

  useEffect(() => {
    const onEvt = (e: Event) => {
      const d = (e as CustomEvent<Partial<Word>>).detail;
      if (!d || !d.de) return;
      setDraft(d);
      setSession(s => s + 1);
    };
    window.addEventListener('wb-open-add-word', onEvt);
    return () => window.removeEventListener('wb-open-add-word', onEvt);
  }, []);

  // افزودن سریع (دسته + سبک/نیمه/کامل) از هر صفحه؛ onSaved فقط بعد از ذخیره
  const [quick, setQuick] = useState<(QuickAddTarget & { onSaved?: () => void }) | null>(null);
  useEffect(() => {
    const onQuick = (e: Event) => setQuick((e as CustomEvent<QuickAddTarget & { onSaved?: () => void }>).detail);
    window.addEventListener('wb-quick-add', onQuick);
    return () => window.removeEventListener('wb-quick-add', onQuick);
  }, []);

  // پروفایل واژهٔ موجود (مثلاً از زیرنویس ویدیو)
  useEffect(() => {
    const onProfile = (e: Event) => onSelectWord((e as CustomEvent<Word>).detail);
    window.addEventListener('wb-open-word-profile', onProfile);
    return () => window.removeEventListener('wb-open-word-profile', onProfile);
  }, [onSelectWord]);

  useEffect(() => {
    onOpenChange?.(!!draft || !!quick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, quick]);

  wordPool.current = words;

  if (quick) return (
    <QuickAddPopup
      target={quick}
      words={words}
      onSaveWord={(data, isEdit) => { onSaveWord(data, isEdit); quick.onSaved?.(); }}
      onOpenForm={() => { const t = quick; setQuick(null); setDraft({ de: t.de }); setSession(s => s + 1); }}
      onClose={() => setQuick(null)}
    />
  );
  if (!draft) return null;
  const close = () => setDraft(null);

  return (
    <ModalBackdrop onClose={close} closeOnBackdrop={false} className="overflow-y-auto bg-black/60" aria-label="افزودن واژه">
      <div className="max-w-none mx-auto px-3 md:px-6 pt-4 pb-24">
        <VocabularyView
          key={session}
          addOnly
          initialDraft={draft}
          onAddClose={close}
          words={words}
          leechN={leechN}
          editingWordId={null}
          onSetEditingWordId={() => {}}
          onSaveWord={onSaveWord}
          onDeleteWord={onDeleteWord}
          onRenameCategory={() => {}}
          onDeleteCategory={() => {}}
          // «مشاهدهٔ پروفایل واژهٔ موجود» (تکراری / کنترل املا): پنجرهٔ افزودن بسته و پروفایل باز می‌شود
          onSelectWord={w => { close(); onSelectWord(w); }}
          onOpenWordManager={() => {}}
          onOpenGroupImport={() => {}}
          onOpenHelp={onOpenHelp}
          onShowToast={showToast}
        />
      </div>
    </ModalBackdrop>
  );
};
