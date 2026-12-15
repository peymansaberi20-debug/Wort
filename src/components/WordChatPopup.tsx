import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MessageCircle, SendHorizontal, X } from 'lucide-react';
import type { Word } from '../types';
import { generateText, hasApiKey, unwrapChatText } from '../utils/aiProvider';
import { greetFirst } from '../utils/userName';

/**
 * پاپ‌آپ «چت با معلم» دربارهٔ یک واژه (پشت فلش‌کارت).
 *  - ورودی باکس چندخطی است (Enter = خط جدید؛ ارسال با دکمه یا Ctrl/⌘+Enter)
 *  - گفتگو تا بستن پاپ‌آپ در حافظه می‌ماند و در هر پرسش به معلم داده می‌شود
 *  - ضربدر سمت چپ؛ بدون نوشتهٔ فارسی کنار ایکون‌ها (لایهٔ ایکون)
 */
type Msg = { role: 'user' | 'ai'; text: string };

const wordContext = (w: Word): string => {
  const head = `${w.art ? w.art + ' ' : ''}${w.de}`.trim();
  const lines = [`واژه: ${head}`, w.fa ? `معنی فارسی: ${w.fa}` : '', w.def ? `تعریف آلمانی: ${w.def}` : '',
    w.ex ? `مثال: ${w.ex}${w.exFa ? ' — ' + w.exFa : ''}` : '', w.ex2 ? `مثال دوم: ${w.ex2}${w.ex2Fa ? ' — ' + w.ex2Fa : ''}` : ''].filter(Boolean);
  return lines.join('\n');
};

export const WordChatPopup: React.FC<{ word: Word; onClose: () => void; onShowToast?: (m: string, err?: boolean) => void }> = ({ word, onClose, onShowToast }) => {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [msgs, busy]);

  const send = async () => {
    const q = draft.trim();
    if (!q || busy) return;
    if (!hasApiKey()) { onShowToast?.('هوش مصنوعی در تنظیمات فعال نیست.', true); return; }
    const history = [...msgs, { role: 'user' as const, text: q }];
    setMsgs(history);
    setDraft('');
    setBusy(true);
    try {
      const convo = history.slice(-8).map(m => `${m.role === 'user' ? 'زبان‌آموز' : 'معلم'}: ${m.text}`).join('\n');
      const sys = `تو معلم مهربان و دقیق زبان آلمانی هستی و با یک زبان‌آموز فارسی‌زبان دربارهٔ همین واژه گفتگو می‌کنی.\n${wordContext(word)}\n` +
        `قواعد: پاسخ را فارسی بده (نمونه‌جمله‌ها آلمانی با ترجمه)، کوتاه و روشن (حداکثر ۶ جمله)، فقط دربارهٔ پرسش فعلی.`;
      const out = await generateText(`${sys}\n\nگفتگو تا اینجا:\n${convo}\n\nمعلم:`, { json: false, timeoutMs: 60000, retries: 1 });
      setMsgs(m => [...m, { role: 'ai', text: greetFirst(unwrapChatText(out), msgs) }]);
    } catch (e: any) {
      setMsgs(m => [...m, { role: 'ai', text: 'خطا: ' + (e?.message || 'پاسخ دریافت نشد.') }]);
    } finally { setBusy(false); }
  };

  return createPortal(
    <div className="fixed inset-0 z-[1100] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-3" role="presentation"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div dir="rtl" role="dialog" aria-modal="true" className="bg-card w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-line shadow-lg max-h-[85dvh] flex flex-col"
        onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-2 px-3 py-2 border-b border-line">
          <MessageCircle size={18} aria-hidden="true" className="text-muted flex-shrink-0" />
          <b className="text-sm font-bold flex-1 min-w-0 truncate" dir="ltr" style={{ textAlign: 'right' }}>{`${word.art ? word.art + ' ' : ''}${word.de}`}</b>
          <button type="button" data-ico="close" onClick={onClose} aria-label="close"><X /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2 min-h-[140px]">
          {msgs.length === 0 && <p className="text-xs text-muted leading-6">دربارهٔ این واژه بپرس: کاربرد، مثال بیشتر، تفاوت با واژه‌های مشابه، ترفند حفظ…</p>}
          {msgs.map((m, i) => (
            <div key={i} className={`max-w-[90%] rounded-2xl px-3 py-2 text-xs leading-6 whitespace-pre-wrap ${m.role === 'user' ? 'bg-primary-solid text-white mr-auto' : 'bg-slate-100 dark:bg-slate-800'}`}>{m.text}</div>
          ))}
          {busy && <p className="text-2xs text-muted animate-pulse">…</p>}
          <div ref={endRef} />
        </div>
        <div className="p-3 border-t border-line flex items-end gap-2">
          <textarea
            dir="rtl" rows={3} value={draft} onChange={e => setDraft(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void send(); }}
            placeholder="پرسشت را بنویس…"
            className="flex-1 min-w-0 border-2 border-line rounded-xl px-3 py-2 text-sm leading-6 bg-card dark:bg-sunken outline-none focus:border-primary resize-none"
          />
          <button type="button" data-ico="generic" onClick={() => void send()} disabled={busy || !draft.trim()} aria-label="send"><SendHorizontal /></button>
        </div>
      </div>
    </div>,
    document.body
  );
};
