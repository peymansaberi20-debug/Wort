import React, { useEffect, useRef, useState } from 'react';
import { EyeOffG, EyeOn } from './EyeGlyph';
import {
  PROVIDERS,
  PROVIDER_IDS,
  ProviderId,
  clearApiKey,
  getActiveProvider,
  getApiKey,
  getModel,
  isKeyPersisted,
  setActiveProvider,
  setApiKey,
  setModel,
  testConnection
} from '../utils/aiProvider';

interface Draft {
  key: string;
  model: string;
  persist: boolean;
}

/** انتخاب مدل: نام مدل پیش‌فرض در کادر نوشته است و با کلیک روی کادر یا فلش، فهرست شناور همهٔ مدل‌ها باز می‌شود */
const ModelPicker: React.FC<{ value: string; options: string[]; onChange: (v: string) => void }> = ({ value, options, onChange }) => {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);
  const list = value && !options.includes(value) ? [value, ...options] : options;
  return (
    <div ref={box} className="relative">
      <input
        value={value}
        onChange={e => onChange(e.target.value)}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={e => { if (e.key === 'Escape') setOpen(false); }}
        dir="ltr"
        spellCheck={false}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-label="مدل هوش مصنوعی"
        className="w-full pl-3 pr-9 py-2 rounded-xl border border-line bg-card dark:bg-page text-sm font-mono"
      />
      <button
        type="button"
        data-no-ico
        aria-label="نمایش فهرست مدل‌ها"
        onClick={() => setOpen(o => !o)}
        className="absolute right-0 top-0 h-full w-9 flex items-center justify-center text-muted"
      >
        <span aria-hidden="true" className={`text-xs transition-transform ${open ? 'rotate-180' : ''}`}>▾</span>
      </button>
      {open && list.length > 0 && (
        <ul
          role="listbox"
          dir="ltr"
          className="absolute z-50 left-0 right-0 mt-1 max-h-60 overflow-auto rounded-xl border border-line bg-card dark:bg-page shadow-lg py-1"
        >
          {list.map(m => (
            <li key={m} role="option" aria-selected={m === value}>
              <button
                type="button"
                data-no-ico
                onClick={() => { onChange(m); setOpen(false); }}
                className={`w-full text-left px-3 py-2 text-sm font-mono hover:bg-slate-100 dark:hover:bg-slate-800 ${m === value ? 'font-bold text-primary' : ''}`}
              >
                {m}{m === value ? ' ✓' : ''}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const loadDraft = (p: ProviderId): Draft => ({
  key: getApiKey(p),
  model: getModel(p),
  persist: isKeyPersisted(p)
});

/**
 * Settings card of the AI providers (Gemini, Groq, OpenRouter).
 * (The file/export name is kept for compatibility with the settings screen.)
 */
export function GeminiKeyCard({ bare = false }: { bare?: boolean } = {}) {
  const [active, setActive] = useState<ProviderId>(() => getActiveProvider());
  const [selected, setSelected] = useState<ProviderId>(() => getActiveProvider());
  const [drafts, setDrafts] = useState<Record<ProviderId, Draft>>(() => ({
    gemini: loadDraft('gemini'),
    groq: loadDraft('groq'),
    openrouter: loadDraft('openrouter')
  }));
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const info = PROVIDERS[selected];
  const d = drafts[selected];
  const patch = (v: Partial<Draft>) => setDrafts(prev => ({ ...prev, [selected]: { ...prev[selected], ...v } }));

  const test = async () => {
    setBusy(true);
    setStatus(null);
    // The test only uses the typed key; nothing is saved or changed by it.
    const r = await testConnection(selected, d.key);
    setStatus({ ok: r.ok, msg: r.message });
    setBusy(false);
  };

  const save = () => {
    if (!d.key.trim()) {
      setStatus({ ok: false, msg: 'ابتدا کلید API را وارد کنید.' });
      return;
    }
    setApiKey(selected, d.key, d.persist);
    setModel(selected, d.model);
    setActiveProvider(selected);
    setActive(selected);
    setStatus({
      ok: true,
      msg: d.persist
        ? `«${info.label}» فعال شد و کلید در این مرورگر ذخیره شد.`
        : `«${info.label}» فعال شد. کلید فقط تا بستن یا بازخوانی صفحه نگه داشته می‌شود.`
    });
  };

  const remove = () => {
    clearApiKey(selected);
    patch({ key: '', persist: false });
    setStatus({ ok: true, msg: `کلید «${info.label}» از این مرورگر پاک شد.` });
  };

  return (
    <div
      dir="rtl"
      className={bare ? 'space-y-4' : 'bg-card border border-line rounded-2xl p-5 space-y-4'}
    >
      {!bare && (
        <h3 className="text-lg font-bold flex items-center gap-2">
          <span>🤖</span>
          <span>اتصال به هوش مصنوعی</span>
        </h3>
      )}

      <p className="text-sm text-muted leading-7">
        یکی از سه سرویس را انتخاب و کلید API خودتان را وارد کنید. محدودیت و سهمیهٔ رایگان را خود هر سرویس تعیین می‌کند
        و ممکن است تغییر کند؛ برنامه هیچ مدل پولی را به‌صورت خودکار فعال نمی‌کند. بدون کلید هم می‌توانید از «کپی دستور
        برای هوش مصنوعی خارجی» (ChatGPT، Claude و…) استفاده کنید.
      </p>

      <div className="grid grid-cols-3 gap-2" role="tablist">
        {PROVIDER_IDS.map(id => (
          <button
            key={id}
            role="tab"
            aria-selected={selected === id}
            onClick={() => {
              setSelected(id);
              setStatus(null);
              setShow(false);
            }}
            className={`px-2 py-2 rounded-xl text-sm font-bold border transition ${
              selected === id
                ? 'bg-primary-solid text-white border-primary'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
            }`}
          >
            {PROVIDERS[id].label}
            {active === id && <span className="block text-2xs font-normal opacity-90">فعال</span>}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-page p-4 text-sm leading-7 space-y-1">
        <div className="font-bold">راهنمای گرفتن کلید «{info.label}»</div>
        <ol className="list-decimal pr-5 space-y-0.5">
          <li>
            وارد{' '}
            <a href={info.keyUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline" dir="ltr">
              {info.keyUrl.replace('https://', '')}
            </a>{' '}
            شوید.
          </li>
          <li>یک کلید جدید بسازید و آن را کپی کنید.</li>
          <li>آن را در کادر زیر بچسبانید و «ذخیره و فعال‌سازی» را بزنید.</li>
        </ol>
      </div>

      <label className="block space-y-1">
        <span className="text-sm font-semibold">کلید API</span>
        <div className="flex gap-2">
          <input
            type={show ? 'text' : 'password'}
            value={d.key}
            onChange={e => patch({ key: e.target.value })}
            autoComplete="off"
            spellCheck={false}
            dir="ltr"
            placeholder="API key"
            className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-line bg-card dark:bg-page text-sm font-mono"
          />
          <button
            onClick={() => setShow(s => !s)}
            className="px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm"
            aria-label={show ? 'پنهان کردن کلید' : 'نمایش کلید'}
          >
            {show ? <EyeOffG size={16} /> : <EyeOn size={16} />}
          </button>
        </div>
      </label>

      <div className="block space-y-1">
        <span className="text-sm font-semibold">مدل</span>
        <ModelPicker
          value={d.model}
          options={info.modelExamples}
          onChange={m => patch({ model: m })}
        />
        <span className="block text-2xs text-muted leading-5">
          نام مدل‌های پیشنهادی فقط نمونه است و ممکن است دیگر در دسترس یا رایگان نباشد؛ نام مدل را از مستندات «{info.label}»
          بررسی کنید. اگر مدل دیگری می‌خواهید، نامش را همین‌جا تایپ کنید.
        </span>
      </div>

      <label className="flex items-start gap-2 text-sm leading-6">
        <input
          type="checkbox"
          checked={d.persist}
          onChange={e => patch({ persist: e.target.checked })}
          className="mt-1.5"
        />
        <span>
          کلید در این مرورگر ذخیره بماند
          <span className="block text-2xs text-muted">
            پیش‌فرض: کلید فقط در حافظهٔ همین نشست می‌ماند. ذخیره در مرورگر کاملاً امن نیست؛ اسکریپت یا افزونهٔ مخرب مرورگر
            ممکن است به آن دسترسی پیدا کند. کلید هرگز در فایل پشتیبان قرار نمی‌گیرد و فقط به «{info.label}» فرستاده
            می‌شود. روی رایانه‌های مشترک ذخیره نکنید.
          </span>
        </span>
      </label>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={save}
          className="bg-primary-solid text-white px-4 py-2 rounded-xl text-sm font-bold"
        >
          ذخیره و فعال‌سازی
        </button>
        <button
          onClick={test}
          disabled={busy}
          className="bg-slate-100 dark:bg-slate-800 px-4 py-2 rounded-xl text-sm font-bold disabled:opacity-60"
        >
          {busy ? 'در حال آزمون…' : 'آزمون اتصال'}
        </button>
        <button
          onClick={remove}
          className="bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300 px-4 py-2 rounded-xl text-sm font-bold"
        >
          پاک کردن کلید
        </button>
      </div>

      {status && (
        <div
          className={`rounded-xl px-3 py-2 text-sm ${
            status.ok
              ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200'
          }`}
        >
          {status.ok ? '✅' : '❌'} {status.msg}
        </div>
      )}
    </div>
  );
}
