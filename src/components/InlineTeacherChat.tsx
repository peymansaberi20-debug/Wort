import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, SendHorizontal } from 'lucide-react';
import { generateText, hasApiKey, unwrapChatText } from '../utils/aiProvider';
import { showToast } from '../utils/feedback';

/**
 * «چت با معلم» به‌صورت باکس درون‌صفحه‌ای (نه پاپ‌آپ) — ادامهٔ توضیح معلم زیر یک تمرین.
 *  - ورودی چندخطی مثل بقیهٔ جاها (Enter = خط جدید؛ ارسال با دکمه یا Ctrl/⌘+Enter)
 *  - گفتگو تا بستن تمرین در حافظه می‌ماند و در هر پرسش به معلم داده می‌شود
 *  - context = موقعیت (جمله، پاسخ درست، پاسخ شاگرد، توضیح قبلی معلم) که به معلم داده می‌شود
 */
type Msg = { role: 'user' | 'ai'; text: string };

interface Props {
  context: string;
  hint?: string;
  placeholder?: string;
}

export const InlineTeacherChat: React.FC<Props> = ({ context, hint, placeholder }) => {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el && msgs.length) el.scrollTop = el.scrollHeight;
  }, [msgs, busy]);

  const send = async () => {
    const q = draft.trim();
    if (!q || busy) return;
    if (!hasApiKey()) { showToast('هوش مصنوعی در تنظیمات فعال نیست.', true); return; }
    const history = [...msgs, { role: 'user' as const, text: q }];
    setMsgs(history);
    setDraft('');
    setBusy(true);
    try {
      const convo = history.slice(-8).map(m => `${m.role === 'user' ? 'زبان‌آموز' : 'معلم'}: ${m.text}`).join('\n');
      const sys = `تو معلم مهربان و دقیق زبان آلمانی هستی و با یک زبان‌آموز فارسی‌زبان دربارهٔ همین تمرین گفتگو می‌کنی.\n${context}\n` +
        'قواعد: فارسی، خیلی کوتاه (حداکثر ۲ جملهٔ چندکلمه‌ای، نه انشا)، نمونه‌جملهٔ آلمانی با ترجمه، فقط دربارهٔ پرسش فعلی.';
      const out = await generateText(`${sys}\n\nگفتگو تا اینجا:\n${convo}\n\nمعلم:`, { json: false, timeoutMs: 60000, retries: 1 });
      setMsgs(m => [...m, { role: 'ai', text: unwrapChatText(out) }]);
    } catch (e: any) {
      setMsgs(m => [...m, { role: 'ai', text: 'خطا: ' + (e?.message || 'پاسخ دریافت نشد.') }]);
    } finally { setBusy(false); }
  };

  return (
    <div dir="rtl" className="rounded-xl border border-line bg-card dark:bg-sunken overflow-hidden">
      <div className="flex items-center gap-2 px-3 py-1.5 border-b border-line">
        <MessageCircle size={16} aria-hidden="true" className="text-muted flex-shrink-0" />
        <b className="text-xs font-bold text-ink">چت با معلم</b>
      </div>
      {(msgs.length > 0 || busy) && (
        <div ref={listRef} className="max-h-72 overflow-y-auto px-3 py-2 space-y-2">
          {msgs.map((m, i) => (
            <div key={i} className={`max-w-[92%] rounded-2xl px-3 py-2 text-xs leading-6 whitespace-pre-wrap ${m.role === 'user' ? 'bg-primary-solid text-white mr-auto' : 'bg-slate-100 dark:bg-slate-800 text-ink'}`}>{m.text}</div>
          ))}
          {busy && <p className="text-2xs text-muted animate-pulse">…</p>}
        </div>
      )}
      {msgs.length === 0 && !busy && hint && <p className="text-2xs text-muted leading-5 px-3 pt-2">{hint}</p>}
      <div className="p-2.5 flex items-end gap-2">
        <textarea
          dir="rtl" rows={3} value={draft} onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void send(); }}
          placeholder={placeholder || 'پرسشت را بنویس…'}
          className="flex-1 min-w-0 border-2 border-line rounded-xl px-3 py-2 text-sm leading-6 bg-card dark:bg-page outline-none focus:border-primary resize-none"
        />
        <button type="button" data-ico="generic" onClick={() => void send()} disabled={busy || !draft.trim()} aria-label="send"><SendHorizontal /></button>
      </div>
    </div>
  );
};
