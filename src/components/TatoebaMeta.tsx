/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * TatoebaMeta.tsx — ذکر منبع جملهٔ واقعی (Tatoeba، CC BY 2.0 FR) + ترجمهٔ فارسی «به‌درخواست»
 * لینک هر جمله به صفحهٔ خودش در Tatoeba می‌رود (نام نویسنده همان‌جاست).
 */
import React, { useState } from 'react';
import { generateText, hasApiKey, describeAiError } from '../utils/aiProvider';

interface TatoebaMetaProps {
  /** شناسهٔ جمله در Tatoeba */
  id?: number;
  text: string;
  /** ترجمهٔ فارسی اگر از قبل هست */
  fa?: string;
  /** وقتی ترجمه گرفته شد (تا والد آن را نگه دارد) */
  onTranslated?: (fa: string) => void;
  onShowToast: (m: string, e?: boolean) => void;
}

export const TatoebaMeta: React.FC<TatoebaMetaProps> = ({ id, text, fa, onTranslated, onShowToast }) => {
  const [localFa, setLocalFa] = useState('');
  const [busy, setBusy] = useState(false);
  const shown = fa || localFa;

  const translate = async () => {
    if (busy) return;
    if (!hasApiKey()) { onShowToast('برای ترجمه، کلید هوش مصنوعی را در تنظیمات وارد کن.', true); return; }
    setBusy(true);
    try {
      const raw = await generateText(
        `Translate this German sentence into natural Persian (Farsi). Return ONLY the Persian translation, nothing else.\n\n${text}`,
        { timeoutMs: 30000, retries: 1 }
      );
      const out = String(raw || '').trim().replace(/^["«“]+|["»”]+$/g, '');
      if (!out) throw new Error('ترجمه‌ای برنگشت.');
      setLocalFa(out);
      onTranslated?.(out);
    } catch (e) {
      onShowToast(describeAiError ? describeAiError(e) : String(e), true);
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-1.5 text-right">
      {shown && <div className="text-sm md:text-base leading-7 text-[#5d6676] dark:text-[#a3adbd]">{shown}</div>}
      <div className="flex items-center justify-between gap-2 text-[10px] text-[#5d6676] dark:text-[#a3adbd]">
        <span dir="ltr">
          🌍{' '}
          {id ? (
            <a href={`https://tatoeba.org/sentences/show/${id}`} target="_blank" rel="noopener noreferrer" className="underline text-[#1f5fbf] dark:text-[#7fb0ff]">Tatoeba #{id}</a>
          ) : 'Tatoeba'}{' '}
          · CC BY 2.0 FR
        </span>
        {!shown && (
          <button type="button" onClick={() => void translate()} disabled={busy}
            className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 font-bold text-[11px] disabled:opacity-50">
            {busy ? '…' : '🌐 ترجمهٔ فارسی'}
          </button>
        )}
      </div>
    </div>
  );
};
