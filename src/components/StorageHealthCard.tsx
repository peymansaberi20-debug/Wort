import React, { useCallback, useEffect, useState } from 'react';
import { kvReport, requestPersistent, clearRebuildableCaches, KvReport } from '../utils/kvStore';

const mb = (b: number) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');

const NAMES: Record<string, string> = {
  deutschlab_pro_fa_v1: 'کتابخانهٔ اصلی (واژه‌ها و تاریخچه)',
  wb_aicache_v1: 'کش هوش مصنوعی (قابل‌پاک‌کردن)',
  wb_xpl_cache_v1: 'کش توضیح‌های معلم (قابل‌پاک‌کردن)',
  wb_aibank_outbox_v1: 'صندوق ارسال بانک ابری (قابل‌پاک‌کردن)',
  wb_error_book: 'دفتر خطا',
  wb_fullexam_history_v1: 'تاریخچهٔ آزمون‌ها',
  hoeren_trainer_archive_list_v3: 'آرشیو تمرین‌های Hören',
  wb_lesen_exam_archive_v1: 'آرشیو Lesen',
  wb_komp_history_v1: 'تاریخچهٔ Komposita',
  wb_komp_extra_v1: 'برگه‌های Komposita',
  wb_komp_user_v1: 'Komposita شخصی',
  wb_phrase_srs_v1: 'مرور عبارت‌ها',
  wb_phrase_user_v1: 'عبارت‌های شخصی'
};

/** کارت «فضای ذخیره‌سازی»: حجم واقعی، وضعیت ذخیرهٔ دائمی، بزرگ‌ترین‌ها و پاک‌کردن کش‌های قابل‌بازسازی */
export const StorageHealthCard: React.FC<{ onShowToast: (m: string, e?: boolean) => void }> = ({ onShowToast }) => {
  const [r, setR] = useState<KvReport | null>(null);
  const refresh = useCallback(() => { void kvReport().then(setR).catch(() => setR(null)); }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const pct = r?.quota && r.usage ? Math.min(100, (r.usage / r.quota) * 100) : 0;
  const warn = !!r && (r.broken || pct > 80 || (!r.ready && r.lsBytes > 3.5 * 1048576));

  const persist = async () => {
    const ok = await requestPersistent();
    onShowToast(ok ? '✅ ذخیرهٔ دائمی فعال شد.' : 'مرورگر ذخیرهٔ دائمی را نپذیرفت. اپ را به صفحهٔ اصلی گوشی اضافه کن (PWA) و دوباره امتحان کن.', !ok);
    refresh();
  };
  const clear = () => {
    const freed = clearRebuildableCaches();
    onShowToast(freed ? `🧹 ${mb(freed)} کش پاک شد (داده‌های شخصی دست‌نخورده ماند).` : 'کشی برای پاک‌کردن نبود.');
    refresh();
  };

  return (
    <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 space-y-2.5">
      <div className="flex items-center justify-between">
        <b className="text-xs md:text-sm text-slate-900 dark:text-slate-100">💾 فضای ذخیره‌سازی مرورگر</b>
        {r?.usage !== undefined && (
          <span className="text-2xs text-slate-500 dark:text-slate-400" dir="ltr">{mb(r.usage)}{r.quota ? ` / ${mb(r.quota)}` : ''}</span>
        )}
      </div>
      {pct > 0 && (
        <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
          <div className={`h-full transition-all ${pct > 80 ? 'bg-red-500' : pct > 60 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} />
        </div>
      )}
      {r && (
        <ul className="text-2xs leading-6 text-slate-600 dark:text-slate-300 space-y-0.5">
          <li>
            {r.ready ? '✅ ذخیره‌گاه بزرگ (IndexedDB) فعال است — تمرین‌ها و آرشیوها دیگر به سقف ۵MB نمی‌خورند.'
              : '⚠️ ذخیره‌گاه بزرگ فعال نیست؛ برنامه با حافظهٔ کوچک‌تر (حدود ۵MB) کار می‌کند.'}
          </li>
          {r.broken && <li className="text-red-600 dark:text-red-400">⚠️ نوشتن در IndexedDB شکست خورده؛ همین حالا یک پشتیبان بگیر.</li>}
          <li>
            {r.persisted === true ? '🔒 ذخیرهٔ دائمی: فعال (مرورگر داده‌ها را خودکار پاک نمی‌کند).'
              : r.persisted === false ? '🔓 ذخیرهٔ دائمی: غیرفعال — مرورگر ممکن است در کمبود فضا (یا روی iPhone بعد از مدتی بی‌استفادگی) داده‌ها را پاک کند.'
              : 'ذخیرهٔ دائمی: نامعلوم (مرورگر پشتیبانی نمی‌کند).'}
          </li>
          <li dir="ltr" className="text-right">ذخیره‌گاه بزرگ: {mb(r.kvBytes)} · localStorage: {mb(r.lsBytes)}</li>
        </ul>
      )}
      {r && r.top.length > 0 && (
        <div className="rounded-xl border border-line p-2 space-y-1">
          <div className="text-2xs font-bold text-muted">بزرگ‌ترین داده‌ها</div>
          {r.top.map(t => (
            <div key={t.key} className="flex items-center justify-between gap-2 text-2xs">
              <span className="truncate">{NAMES[t.key] || t.key}</span>
              <span dir="ltr" className="text-muted flex-shrink-0">{mb(t.bytes)}</span>
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {r && r.persisted !== true && (
          <button type="button" onClick={() => void persist()} className="px-3 py-2 rounded-xl border border-primary text-primary dark:text-primary-300 text-2xs font-bold">🔒 درخواست ذخیرهٔ دائمی</button>
        )}
        <button type="button" onClick={clear} disabled={!!r && r.clearableBytes === 0}
          className="px-3 py-2 rounded-xl border border-line text-2xs font-bold disabled:opacity-40">
          🧹 پاک‌کردن کش‌ها{r && r.clearableBytes > 0 ? ` (${mb(r.clearableBytes)})` : ''}
        </button>
        <button type="button" onClick={refresh} className="px-3 py-2 rounded-xl border border-line text-2xs font-bold">🔄 بروزرسانی</button>
      </div>
      <p className="text-2xs text-slate-400 dark:text-slate-500 leading-5">
        {warn ? '⚠️ فضا رو به اتمام است — پشتیبان بگیر و کش‌ها را پاک کن. ' : ''}
        پاک‌کردن کش‌ها فقط پاسخ‌های ذخیره‌شدهٔ هوش مصنوعی را حذف می‌کند (دوباره ساخته می‌شوند)؛ واژه‌ها، تمرین‌ها و تاریخچه دست نمی‌خورند.
        روی گوشی، اپ را به صفحهٔ اصلی اضافه کن (PWA) تا داده‌ها پایدارتر بمانند.
      </p>
    </div>
  );
};
