import React, { useState } from 'react';
import { AppSettings } from '../types';
import { PALETTES, DEFAULT_PALETTE, isDarkOnlyPalette, getDefaultPaletteInfo, PaletteId } from '../utils/palettes';

/** پیش‌نمایش زنده: با data-palette همان توکن‌های واقعی پالت را می‌گیرد */
const Swatch: React.FC<{ id: PaletteId }> = ({ id }) => (
  <span data-palette={id} dir="ltr" className="shrink-0 w-20 h-14 rounded-lg bg-page border border-line p-1.5 flex flex-col justify-between">
    <span className="block h-6 rounded-lg bg-card border border-line shadow-sm px-1.5 flex items-center gap-1">
      <span className="w-3 h-3 rounded-full bg-primary-solid" />
      <span className="w-3 h-3 rounded-full bg-accent-solid" />
      <span className="flex-1 h-1 rounded-full bg-line" />
    </span>
    <span className="block h-1.5 w-10 rounded-full bg-ink/70" />
  </span>
);

const FS_MIN = 85;
const FS_MAX = 140;
const FS_STEP = 5;

interface Props {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}

/** بخش «پوسته و تم‌ها» در تنظیمات — همهٔ تم‌ها در یک لیست آبشاری (باز/بسته) */
export const ThemeSettingsSection: React.FC<Props> = ({ settings, onUpdateSettings }) => {
  const [open, setOpen] = useState(false);
  const currentId: PaletteId = (settings.palette || DEFAULT_PALETTE) as PaletteId;
  const current = PALETTES.find(p => p.id === currentId) || getDefaultPaletteInfo();
  const fs = Math.min(FS_MAX, Math.max(FS_MIN, Number(settings.fontScale) || 100));
  const setFs = (v: number) => onUpdateSettings({ fontScale: Math.min(FS_MAX, Math.max(FS_MIN, v)) });

  return (
    <div className="bg-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5 transition-all">
      <div className="wb-dup-head flex items-center gap-3.5 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div className="w-10 h-10 rounded-2xl bg-primary-50 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 flex items-center justify-center text-xl shadow-inner">🎨</div>
        <div>
          <h3 className="font-extrabold text-base md:text-lg text-slate-900 dark:text-slate-100">پوسته و تم‌ها</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">حالت روشن/تیره و تم رنگی برنامه</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* حالت روشن / تیره / سبز — بدون تغییر */}
        <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 space-y-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            پوستهٔ برنامه:
          </label>
          <select
            value={settings.theme || 'light'}
            onChange={e => onUpdateSettings({ theme: e.target.value as 'light' | 'dark' | 'green' })}
            className="w-full bg-card border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs md:text-sm outline-none font-medium transition focus:ring-2 focus:ring-primary-500/20"
          >
            <option value="light">☀️ روشن (پیش‌فرض)</option>
            <option value="dark">🌙 تیره (Dark Mode)</option>
            <option value="green">🌿 مطالعهٔ سبز (تیره + ته سبز — آرامش چشم در شب)</option>
          </select>
          {isDarkOnlyPalette(currentId) && (
            <p className="text-2xs text-slate-500 dark:text-slate-400 leading-5">
              تم «{current.fa}» همیشه تیره است و از این گزینه تأثیر نمی‌گیرد. با انتخاب تم دیگر، همین حالت دوباره اعمال می‌شود.
            </p>
          )}
        </div>

        {/* لیست آبشاریِ همهٔ تم‌ها */}
        <div className="sm:col-span-2 p-4 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 space-y-3">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            تم رنگی برنامه:
          </label>

          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={open}
            onClick={() => setOpen(o => !o)}
            className="w-full text-right rounded-xl border-2 border-primary bg-primary-soft p-2.5 transition flex items-center gap-3"
          >
            <Swatch id={current.id} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-extrabold text-ink">{current.fa}</span>
              <span dir="ltr" className="block text-xs text-subtle font-sans text-right">{current.de}</span>
            </span>
            <span aria-hidden="true" className={`text-lg text-muted transition-transform ${open ? 'rotate-180' : ''}`}>▾</span>
          </button>

          {open && (
            <div role="listbox" aria-label="تم رنگی" className="flex flex-col">
              {PALETTES.map(pal => {
                const active = currentId === pal.id;
                return (
                  <button
                    key={pal.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => { onUpdateSettings({ palette: pal.id }); setOpen(false); }}
                    className={`w-full text-right px-2 py-2.5 transition flex items-center gap-3 !border-x-0 !border-t-0 border-b border-line !rounded-none !shadow-none ${active ? 'bg-primary-soft' : 'bg-transparent'}`}
                  >
                    <Swatch id={pal.id} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm font-extrabold text-ink">
                        {pal.fa}
                        {active && <span className="text-2xs font-bold text-primary">✓ فعال</span>}
                      </span>
                      <span dir="ltr" className="block text-xs text-subtle font-sans text-right">{pal.de}</span>
                      <span className="block text-xs text-muted leading-5 mt-0.5">{pal.desc}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* اندازهٔ کلی فونت — فقط فونت‌ها عوض می‌شوند، نه پنجره‌ها و فاصله‌ها */}
      <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300">🔠 اندازهٔ فونت کل برنامه</label>
          <span dir="ltr" className="text-sm font-extrabold text-primary tabular-nums">{fs}%</span>
        </div>
        <div className="flex items-center gap-3" dir="ltr">
          <button
            type="button"
            aria-label="کوچک‌تر"
            disabled={fs <= FS_MIN}
            onClick={() => setFs(fs - FS_STEP)}
            className="w-12 h-12 shrink-0 rounded-xl border border-line bg-card text-2xl font-extrabold text-ink flex items-center justify-center transition active:scale-95 disabled:opacity-35"
          >−</button>
          <div className="flex-1 h-2 rounded-full bg-line overflow-hidden" aria-hidden="true">
            <div className="h-full rounded-full bg-primary-solid transition-all" style={{ width: `${((fs - FS_MIN) / (FS_MAX - FS_MIN)) * 100}%` }} />
          </div>
          <button
            type="button"
            aria-label="بزرگ‌تر"
            disabled={fs >= FS_MAX}
            onClick={() => setFs(fs + FS_STEP)}
            className="w-12 h-12 shrink-0 rounded-xl border border-line bg-card text-2xl font-extrabold text-ink flex items-center justify-center transition active:scale-95 disabled:opacity-35"
          >+</button>
        </div>
        <p className="text-xs text-muted leading-6">
          حداقل {FS_MIN}٪ و حداکثر {FS_MAX}٪ (پیش‌فرض ۱۰۰٪). فقط اندازهٔ نوشته‌ها تغییر می‌کند.
        </p>
        {fs !== 100 && (
          <button type="button" onClick={() => setFs(100)} className="text-xs font-bold text-primary underline">بازگشت به پیش‌فرض (۱۰۰٪)</button>
        )}
      </div>
    </div>
  );
};
