import React, { useEffect, useState } from 'react';
import { Copy, Volume2, X } from 'lucide-react';
import { generateText, unwrapChatText } from '../utils/aiProvider';
import { getExplain, saveExplain } from '../utils/aiCache';
import { speak } from '../utils/audio';
import { copyText } from '../utils/clipboard';
import { showToast } from '../utils/feedback';
import { ModalBackdrop } from './ModalBackdrop';

/**
 * ترجمهٔ جمله یا چند کلمهٔ پشت‌سرهم (انتخاب با موس در کامپیوتر / انتخاب لمسی در گوشی).
 *  • فقط یک پرسش کوچک و متن ساده (نه JSON)؛ نتیجه کش می‌شود (دفعهٔ بعد بدون توکن)
 *  • اگر جمله از یک متن بزرگ‌تر آمده، متنِ اطراف (context) به مدل داده می‌شود تا معنی دقیق‌تر شود
 */
export const MAX_PHRASE_CHARS = 600;

const MEM = new Map<string, string>();

const clean = (s: string): string => s.replace(/\s+/g, ' ').trim();

async function translatePhrase(text: string, context?: string): Promise<string> {
  const key = text.toLocaleLowerCase('de');
  const hit = MEM.get(key);
  if (hit) return hit;
  const saved = await getExplain<string>('phr1', [text]);
  if (saved) { MEM.set(key, saved); return saved; }

  const ctx = context && context !== text
    ? `\nContext (the sentence/paragraph it comes from, only for disambiguation; do NOT translate it): "${context.slice(0, 500)}"`
    : '';
  const prompt = `Translate this German text into natural, fluent Persian (Farsi) for a Persian-speaking German learner.
Text: "${text}"${ctx}
Rules: translate the meaning, not word by word; keep idioms natural; keep the tone. If it is a fragment, translate the fragment. Reply with ONLY the Persian translation as plain text: no quotes, no explanation, no JSON, no transliteration.`;
  const raw = await generateText(prompt, { json: false, timeoutMs: 20000, retries: 1, lean: true });
  const out = clean(unwrapChatText(raw).replace(/^["«“]+|["»”]+$/g, ''));
  if (!out) throw new Error('ترجمه‌ای دریافت نشد؛ دوباره امتحان کنید.');
  MEM.set(key, out);
  saveExplain('phr1', [text], out);
  return out;
}

interface Props {
  text: string;
  context?: string;
  onClose: () => void;
}

export const PhraseTranslatePopup: React.FC<Props> = ({ text, context, onClose }) => {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [fa, setFa] = useState('');
  const [err, setErr] = useState('');
  const [attempt, setAttempt] = useState(0);
  const de = clean(text);

  useEffect(() => {
    let alive = true;
    setStatus('loading');
    setErr('');
    translatePhrase(de, context)
      .then(r => { if (alive) { setFa(r); setStatus('ready'); } })
      .catch((e: any) => { if (alive) { setErr(e?.message || 'ترجمه ناموفق بود.'); setStatus('error'); } });
    return () => { alive = false; };
  }, [de, context, attempt]);

  return (
    <ModalBackdrop
      layer="top"
      className="flex items-end sm:items-center justify-center bg-black/60 p-3"
      role="dialog"
      aria-modal="true"
      aria-label="ترجمه جمله"
      onClose={onClose}
    >
      <div
        dir="rtl"
        data-no-lookup
        onClick={e => e.stopPropagation()}
        className="relative w-full max-w-md max-h-[90vh] overflow-y-auto bg-card border border-line rounded-2xl p-5 pt-14 shadow-lg space-y-3"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="بستن"
          className="absolute top-3 left-3 w-9 h-9 rounded-full flex items-center justify-center bg-slate-100 dark:bg-sunken text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-sunken"
        >
          <X size={18} />
        </button>

        <div className="rounded-2xl border border-line bg-slate-50 dark:bg-sunken p-4 space-y-3">
          <div dir="ltr" className="text-lg font-bold font-sans leading-7 text-slate-900 dark:text-slate-50 break-words select-text">{de}</div>
          <div className="h-px bg-line" />
          {status === 'loading' && (
            <div className="text-sm text-muted text-center"><span className="inline-block animate-spin mr-1">⏳</span> در حال ترجمه…</div>
          )}
          {status === 'error' && (
            <div className="space-y-2 text-center">
              <div className="text-sm text-red-600 dark:text-red-400">{err}</div>
              <button type="button" onClick={() => setAttempt(a => a + 1)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-200 dark:bg-sunken text-slate-800 dark:text-slate-100">🔄 تلاش دوباره</button>
            </div>
          )}
          {status === 'ready' && (
            <div dir="rtl" className="text-lg font-bold leading-8 text-slate-800 dark:text-slate-100 break-words select-text">{fa}</div>
          )}
        </div>

        <div className="flex gap-2">
          <button type="button" onClick={() => void speak(de)}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-slate-200 dark:bg-sunken text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5">
            <Volume2 size={15} /> گوش دادن
          </button>
          <button type="button" disabled={status !== 'ready'}
            onClick={async () => { const ok = await copyText(`${de}\n${fa}`); showToast(ok ? 'کپی شد.' : 'کپی انجام نشد.', !ok); }}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-slate-200 dark:bg-sunken text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5 disabled:opacity-40">
            <Copy size={15} /> کپی
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
};
