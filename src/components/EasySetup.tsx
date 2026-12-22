/** راه‌اندازی ساده: یک کلید Google برای جستجوی یوتیوب و Gemini؛ Supadata اختیاری */
import React, { useState } from 'react';
import { btnPrimary, card, inp } from './ui';
import { getApiKey, setApiKey, testConnection } from '../utils/aiProvider';
import { getSubKey, setSubKey } from '../utils/shadowFetchSubs';

const YT = 'shadow_yt_key';
const has = () => { try { return { yt: !!localStorage.getItem(YT), ai: !!getApiKey('gemini'), sub: !!getSubKey() }; } catch { return { yt: false, ai: false, sub: false }; } };

export const EasySetup: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState('');
  const [sub, setSub] = useState('');
  const [msg, setMsg] = useState<string[]>([]);
  const s = has();
  const save = async () => {
    setMsg(['در حال بررسی…']);
    const out: string[] = [];
    if (sub.trim()) { setSubKey(sub); out.push('کلید Supadata ذخیره شد (آزمایش نشد).'); }
    const k = key.trim();
    if (k) {
      const ai = await testConnection('gemini', k);
      if (ai.ok) setApiKey('gemini', k);
      out.push(ai.ok ? '✅ Gemini وصل شد.' : `❌ Gemini: ${ai.message}`);
      const yt = await fetch(`https://www.googleapis.com/youtube/v3/videoCategories?part=snippet&regionCode=DE&key=${encodeURIComponent(k)}`).then(r => r.ok).catch(() => false);
      if (yt) localStorage.setItem(YT, k);
      out.push(yt ? '✅ جستجوی یوتیوب فعال شد.' : '❌ یوتیوب: در Google Cloud گزینهٔ YouTube Data API v3 را برای همین کلید فعال کن.');
    }
    setMsg(out);
  };
  const mark = (v: boolean) => v ? '✅' : '⚪';
  return (
    <div className={`${card} space-y-2 text-xs leading-6`}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className="w-full text-right font-bold">⚙️ راه‌اندازی ساده　{mark(s.ai)} Gemini　{mark(s.yt)} یوتیوب</button>
      {open && (<>
        <p>فایل، لینک مستقیم و مسیر روزانه کلید نمی‌خواهند. برای بقیه، <a className="underline text-primary" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">یک کلید Google بساز</a> و اینجا بچسبان. برای جستجوی یوتیوب، <a className="underline text-primary" href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noreferrer">YouTube Data API</a> را هم در همان پروژه فعال کن.</p>
        <input dir="ltr" type="password" className={inp} value={key} onChange={e => setKey(e.target.value)} placeholder="Google API key" />
        <input dir="ltr" type="password" className={inp} value={sub} onChange={e => setSub(e.target.value)} placeholder="Supadata key (اختیاری)" />
        <button type="button" className={btnPrimary} disabled={!key.trim() && !sub.trim()} onClick={save}>ذخیره و آزمایش</button>
        {msg.map(m => <div key={m}>{m}</div>)}
      </>)}
    </div>
  );
};
