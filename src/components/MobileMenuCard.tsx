/** تنظیم «نحوهٔ نمایش منو در گوشی» — زیر «پوسته و تم‌ها» */
import React from 'react';

type Value = 'simple' | 'tree';

const OPTS: { id: Value; icon: string; title: string; desc: string }[] = [
  { id: 'tree', icon: '🌳', title: 'درختی (پله‌کانی — پیش‌فرض)', desc: 'تب‌های پایین می‌مانند؛ با لمس دوبارهٔ تب فعال، زیرشاخه‌هایش از پایین باز می‌شوند' },
  { id: 'simple', icon: '📱', title: 'ساده', desc: 'همان تب‌های پایین صفحه، مثل قبل' },
];

export const MobileMenuCard: React.FC<{ value: Value; onChange: (v: Value) => void }> = ({ value, onChange }) => (
  <div className="bg-card border border-line rounded-2xl p-6 shadow-sm space-y-4">
    <div className="flex items-center gap-3.5 border-b border-line pb-4">
      <div className="w-10 h-10 rounded-2xl bg-primary-soft text-primary flex items-center justify-center text-xl shadow-inner">📲</div>
      <div>
        <h3 className="font-extrabold text-base md:text-lg text-ink">نحوهٔ نمایش منو در گوشی</h3>
        <p className="text-xs text-muted mt-0.5">در کامپیوتر منوی درختی همیشه کنار صفحه است</p>
      </div>
    </div>
    <div className="flex flex-col" role="radiogroup" aria-label="نحوهٔ نمایش منو در گوشی">
      {OPTS.map(o => {
        const on = value === o.id;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.id)}
            className={`w-full min-h-[3.5rem] flex items-center gap-3 px-2 py-2 text-right transition !border-x-0 !border-t-0 border-b border-line !rounded-none !shadow-none ${on ? 'bg-primary-soft' : 'bg-transparent'}`}
          >
            <span className="text-2xl leading-none mt-0.5">{o.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-extrabold text-ink">{o.title}</span>
              <span className="mt-1 block text-xs text-muted leading-6">{o.desc}</span>
            </span>
            <span aria-hidden="true" className={`mt-1 h-5 w-5 flex-shrink-0 rounded-full border-2 flex items-center justify-center ${on ? 'border-primary' : 'border-line'}`}>
              {on && <span className="h-2.5 w-2.5 rounded-full bg-primary-solid" />}
            </span>
          </button>
        );
      })}
    </div>
  </div>
);
