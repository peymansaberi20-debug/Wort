import React, { useEffect, useRef, useState } from 'react';
import { AppState } from '../types';
import { User } from 'firebase/auth';
import {
  signInWithGoogle, signInWithEmail, registerWithEmail, signOutCloud,
  uploadStateToCloud, fetchCloudMeta, downloadStateFromCloud, downloadCloudBundle,
  getTombstones, mergeTombstones, type CloudMeta
} from '../utils/cloud';
import { mergeStates } from '../utils/cloudSync';
import { IconBtn } from './IconBtn';
import { Upload, Download, LogOut, HelpCircle, Check, RefreshCw } from 'lucide-react';
import { SheetWindow } from './SheetWindow';
import { CURRENT_SCHEMA_VERSION } from '../utils/migrations';

interface CloudAccountModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  state: AppState;
  onApplyState: (s: AppState) => void;
  onShowToast?: (msg: string, isErr?: boolean) => void;
  onSyncEnabled?: (uid: string) => void;
  /** نام ذخیره‌شدهٔ کاربر (از تنظیمات — روی همهٔ دستگاه‌های این حساب یکسان) */
  userName?: string;
  onSaveName?: (name: string) => void;
  /** نمایش درون‌صفحه‌ای (تب «فضای ابری» در تنظیمات) به‌جای پنجرهٔ تمام‌صفحه */
  embedded?: boolean;
}

const CloudShell: React.FC<{ embedded?: boolean; onClose: () => void; helpBtn: React.ReactNode; children: React.ReactNode }> = ({ embedded, onClose, helpBtn, children }) => embedded ? (
  <div className="bg-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4 text-right" dir="rtl">
    <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
      <span className="text-lg leading-none" aria-hidden="true">☁️</span>
      <h2 className="text-sm font-extrabold flex-1 min-w-0 truncate text-ink">حساب ابری</h2>
      <div dir="ltr" className="flex items-center gap-1.5 flex-shrink-0">{helpBtn}</div>
    </div>
    {children}
  </div>
) : (
  <SheetWindow title="حساب ابری" icon="☁️" onClose={onClose} actions={helpBtn}>
    {children}
  </SheetWindow>
);

export const CloudAccountModal: React.FC<CloudAccountModalProps> = ({
  open: openProp, onClose, user, state, onApplyState, onShowToast, onSyncEnabled, userName, onSaveName, embedded
}) => {
  const open = embedded ? true : openProp;
  const [nameDraft, setNameDraft] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ text: string; err: boolean } | null>(null);
  const [meta, setMeta] = useState<CloudMeta | null>(null);
  const [metaLoading, setMetaLoading] = useState(false);
  const [confirmUpload, setConfirmUpload] = useState(false);
  const [confirmDownload, setConfirmDownload] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [advOpen, setAdvOpen] = useState(false);
  // آخرین state برای همگام‌سازی دستی (بعد از await هم تازه می‌ماند)
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    if (!open) return;
    setMsg(null); setConfirmUpload(false); setConfirmDownload(false);
    setNameDraft(userName || (user?.displayName ? String(user.displayName).split(' ')[0] : ''));
    if (user) {
      setMetaLoading(true);
      fetchCloudMeta(user)
        .then(setMeta)
        .catch(e => setMsg({ text: e?.message || 'خطا در خواندن وضعیت ابر.', err: true }))
        .finally(() => setMetaLoading(false));
    } else { setMeta(null); }
  }, [open, user]);

  if (!open) return null;

  const run = async (name: string, fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(name); setMsg(null);
    try { await fn(); } catch (e: any) { setMsg({ text: e?.friendly || e?.message || 'عملیات ناموفق بود.', err: true }); }
    finally { setBusy(''); }
  };

  const doGoogle = () => run('google', async () => { await signInWithGoogle(); onShowToast?.('ورود با گوگل موفق بود.', false); });

  const doEmail = () => run(mode, async () => {
    if (!email.trim() || pw.length < 6) throw { friendly: 'ایمیل و رمز (حداقل ۶ کاراکتر) را کامل کن.' };
    if (mode === 'register') await registerWithEmail(email, pw);
    else await signInWithEmail(email, pw);
    onShowToast?.(mode === 'register' ? 'حساب ساخته و وارد شدی.' : 'ورود موفق بود.', false);
  });

  const saveBackupFile = (data: unknown, prefix: string) => {
    try {
      const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${prefix}-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
    } catch { /* backup is best-effort */ }
  };

  const doUpload = () => run('upload', async () => {
    if (!user) return;
    // safety net: آپلود محتوای ابر را جایگزین می‌کند → اول از نسخهٔ فعلی ابر فایل پشتیبان بگیر
    try {
      const cloudNow = await downloadStateFromCloud(user);
      if (cloudNow) saveBackupFile(cloudNow, 'wortbuch-cloud-backup');
    } catch { /* best-effort */ }
    await uploadStateToCloud(user, state);
    setMeta(await fetchCloudMeta(user));
    setConfirmUpload(false);
        if (onSyncEnabled) onSyncEnabled(user.uid);
    setMsg({ text: `☁️ آپلود کامل شد (${state.words.length} واژه). از این به بعد تغییرات خودکار همگام می‌شوند.`, err: false });
    onShowToast?.('کتابخانه به فضای ابری آپلود شد؛ sync خودکار فعال شد.', false);
  });

  const doDownload = () => run('download', async () => {
    if (!user) return;
    const cloud = await downloadStateFromCloud(user);
    if (!cloud) throw { friendly: 'ابر خالی است؛ اول «آپلود» را بزن.' };
    // safety net: automatic local backup file before replacing
    try {
      const blob = new Blob([JSON.stringify(state)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `wortbuch-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
    } catch { /* backup is best-effort */ }
    onApplyState(cloud);
    setConfirmDownload(false);
    setMsg({ text: `⬇️ دریافت کامل شد (${cloud.words.length} واژه). نسخهٔ قبلی به‌صورت فایل پشتیبان ذخیره شد.`, err: false });
    onShowToast?.('داده‌ها از فضای ابری بازیابی شد.', false);
  });

  /** همگام‌سازی دستی و بدون اتلاف: دانلود ابر ← ادغام با این دستگاه (با «سنگ‌قبر»ِ حذف‌ها) ← آپلود نتیجه.
   *  همان منطق AutoCloudSync است؛ هیچ واژه‌ای از هیچ طرف پاک نمی‌شود (جز حذف‌های ثبت‌شده). */
  const doSyncNow = () => run('sync', async () => {
    if (!user) return;
    const bundle = await downloadCloudBundle(user);
    let merged = stateRef.current;
    if (bundle) {
      mergeTombstones(user.uid, bundle.del);
      const deletedIds = new Set(Object.keys(getTombstones(user.uid)));
      merged = mergeStates(stateRef.current, bundle.state, { deletedIds });
      onApplyState(merged);
    }
    if (merged.words.length > 0) await uploadStateToCloud(user, merged);
    setMeta(await fetchCloudMeta(user));
    setMsg({ text: `🔄 همگام‌سازی کامل شد (${merged.words.length} واژه در این دستگاه و ابر).`, err: false });
    onShowToast?.('همگام‌سازی با ابر انجام شد.', false);
  });

  const input = 'w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 text-sm outline-none';

  const nameSaved = (userName || '').trim();
  const nameDirty = nameDraft.trim() !== nameSaved;

  const helpBtn = <button type="button" data-ico="help" onClick={() => setHelpOpen(v => !v)} aria-label="help"><HelpCircle /></button>;

  return (
    <CloudShell embedded={embedded} onClose={onClose} helpBtn={helpBtn}>
       {helpOpen && (
          <div>
            <div className="rounded-2xl border border-sky-200 dark:border-sky-900 bg-sky-50 dark:bg-sky-950/30 p-3.5 text-xs md:text-sm leading-7 text-slate-700 dark:text-slate-200 space-y-2">
              <div className="font-extrabold text-sky-700 dark:text-sky-300">☁️ این بخش چیست؟</div>
              <p>اینجا می‌توانی کتابخانهٔ واژگان و کل سابقهٔ یادگیری‌ات را در فضای ابری امن ذخیره کنی — تا از هر دستگاهی که وارد حساب‌ات شوی، همان داده‌ها را داشته باشی و اگر مرورگر یا گوشی عوض شد، هیچ‌چیز از دست نرود.</p>
              <ul className="space-y-1">
                <li>• <b>همگام‌سازی خودکار:</b> بعد از ورود، هر تغییر چند ثانیه بعد به ابر می‌رود و تغییرات دستگاه‌های دیگر هم هر چند لحظه ادغام می‌شود. هیچ واژه‌ای از هیچ طرف پاک نمی‌شود. معمولاً دکمه‌ای لازم نیست؛ «همگام‌سازی اکنون» فقط برای اطمینان است.</li>
                <li>• <b>پیشرفته — آپلود به ابر:</b> نسخهٔ فعلی این دستگاه در ابر ذخیره می‌شود (محتوای قبلی ابر جایگزین می‌شود و قبلش از آن فایل پشتیبان گرفته می‌شود؛ داده‌های دستگاه دست‌نخورده می‌ماند).</li>
                <li>• <b>پیشرفته — دریافت از ابر:</b> نسخهٔ ابری روی این دستگاه بازیابی می‌شود؛ قبل از جایگزینی، به‌طور خودکار از داده‌های فعلی پشتیبان می‌گیرد.</li>
                <li>• <b>حریم خصوصی:</b> هر حساب فقط به دیتای خودش دسترسی دارد — هیچ‌کس دیگر، حتی ما.</li>
                <li>• <b>بدون اینترنت / بدون حساب:</b> برنامه کامل کار می‌کند؛ ابر فقط یک کپی امنِ اضافه است.</li>
                <li>• <b>ذخیره‌سازی داده‌ها:</b> تمام داده‌ها روی مرورگر شما ذخیره می‌شود و کلیدهای هوش مصنوعی فقط روی دستگاه می‌مانند.</li>
                <li>• <b>دربارهٔ برنامه:</b> WörterBuch — پلتفرم هوشمند یادگیری آلمانی · نسخهٔ {CURRENT_SCHEMA_VERSION}.۰ · طراحی: پیمان صابری</li>
              </ul>
              <button type="button" onClick={() => setHelpOpen(false)} className="text-2xs font-bold text-sky-700 dark:text-sky-300 underline">
                   فهمیدم، بستن    
              </button>
            </div>
          </div>
        )}
        <div className="space-y-4">
          {msg && (
            <div className={`p-3 rounded-xl text-sm border ${msg.err ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300' : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300'}`}>
              {msg.text}
            </div>
          )}

          {!user ? (
            <>
              <button
                type="button"
                onClick={doGoogle}
                disabled={!!busy}
                className="w-full h-11 bg-card dark:bg-white border border-slate-300 rounded-xl font-bold text-slate-800 shadow-sm hover:bg-slate-50 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {busy === 'google'
                  ? <span className="inline-block animate-spin">⏳</span>
                  : <span className="font-sans font-extrabold text-lg" style={{ color: '#4285F4' }}>G</span>}
                <span>ورود با Google</span>
              </button>

              <div className="flex items-center gap-2 text-2xs text-muted">
                <span className="flex-1 border-t border-slate-200 dark:border-slate-800" /> یا با ایمیل <span className="flex-1 border-t border-slate-200 dark:border-slate-800" />
              </div>

              <input type="email" dir="ltr" placeholder="email@example.com" value={email} onChange={e => setEmail(e.target.value)} className={input} />
              <input type="password" dir="ltr" placeholder="رمز عبور (حداقل ۶ کاراکتر)" value={pw} onChange={e => setPw(e.target.value)} className={input} />

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={doEmail}
                  disabled={!!busy}
                  className={`h-11 rounded-xl text-xs font-bold text-white transition flex items-center justify-center gap-1.5 disabled:opacity-50 ${mode === 'signin' ? 'bg-primary-solid hover:bg-primary-strong' : 'border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'}`}
                >
                  {busy === 'signin' ? <span className="inline-block animate-spin">⏳</span> : '📥 ورود'}
                </button>
                <button
                  type="button"
                  onClick={() => { setMode(mode === 'signin' ? 'register' : 'signin'); }}
                  className={`h-11 rounded-xl text-xs font-bold transition border ${mode === 'register' ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 dark:border-slate-700 bg-card dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                >
                  🆕 ساخت حساب جدید
                </button>
              </div>
              {mode === 'register' && (
                <p className="text-2xs text-amber-600 dark:text-amber-400">
                  بعد از ساخت حساب، «ثبت‌نام» را دوباره نزن؛ حساب ساخته می‌شود و وارد می‌شوی.
                </p>
              )}
              <p className="text-2xs text-muted leading-6">
                داده‌های تو فقط با این حساب به فضای ابری وصل می‌شوند و هیچ‌کس جز خودت به آن‌ها دسترسی ندارد. بدون ورود هم برنامه کاملاً کار می‌کند.
              </p>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-xl p-3">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span className="text-sm font-bold text-emerald-800 dark:text-emerald-200 flex-1 truncate" dir="ltr">{user.email}</span>
              </div>

              <div className={`rounded-xl border p-3 space-y-2 ${nameSaved ? 'border-line' : 'border-primary/50 bg-primary-50/50 dark:bg-primary-950/20'}`}>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  {nameSaved ? 'نام تو' : 'اسمت چیست؟ معلم با همین اسم صدایت می‌زند'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={nameDraft}
                    maxLength={30}
                    onChange={e => setNameDraft(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter' && nameDraft.trim() && nameDirty) { onSaveName?.(nameDraft.trim()); onShowToast?.('نام ذخیره شد؛ روی همهٔ دستگاه‌های این حساب یکسان می‌شود.', false); } }}
                    placeholder="مثلاً پیمان"
                    className={input}
                  />
                  <button
                    type="button"
                    data-ico="generic"
                    disabled={!nameDraft.trim() || !nameDirty}
                    onClick={() => { onSaveName?.(nameDraft.trim()); onShowToast?.('نام ذخیره شد؛ روی همهٔ دستگاه‌های این حساب یکسان می‌شود.', false); }}
                    aria-label="save"
                  ><Check /></button>
                </div>
                <p className="text-2xs text-muted leading-5">با همگام‌سازی ابری، این نام روی هر دستگاهی که با همین ایمیل وارد شوی یکسان است.</p>
              </div>

              <div className="rounded-xl border border-line p-3 text-sm space-y-1">
                <div className="flex justify-between"><span>📚 واژه‌های محلی:</span><b>{state.words.length}</b></div>
                <div className="flex justify-between">
                  <span>☁️ واژه‌های ابری:</span>
                  <b>{metaLoading ? '…' : meta ? meta.words : 'ابر خالی'}</b>
                </div>
                {meta && (
                  <div className="text-2xs text-muted">
                    آخرین همگام‌سازی ابر: {new Date(meta.updatedAt).toLocaleString('de-AT')}
                  </div>
                )}
              </div>

              {confirmUpload || confirmDownload ? (
                <div className="rounded-xl border-2 border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-3 space-y-2.5">
                  <div className="text-xs font-bold text-amber-900 dark:text-amber-200 leading-6">
                    {confirmUpload
                      ? <>تأیید آپلود به ابر: <b dir="ltr">{state.words.length}</b> واژه از این دستگاه <b dir="ltr">→</b> ابر. محتوای قبلیِ ابر پاک می‌شود؛ داده‌های این دستگاه دست‌نخورده می‌ماند.{meta && state.words.length < meta.words && (
                          <span className="block mt-1 text-red-700 dark:text-red-300">⚠️ ابر {meta.words} واژه دارد ولی این دستگاه فقط {state.words.length}؛ آپلود {meta.words - state.words.length} واژه را از ابر پاک می‌کند. بهتر است «انصراف» و بعد «همگام‌سازی اکنون» را بزنی.</span>
                        )}</>
                      : <>تأیید دریافت از ابر: <b dir="ltr">{meta ? meta.words : 0}</b> واژه از ابر <b dir="ltr">→</b> این دستگاه. داده‌های فعلی این دستگاه جایگزین می‌شوند (پشتیبان خودکار می‌گیرد).</>}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={confirmUpload ? doUpload : doDownload}
                      disabled={!!busy}
                      className="h-11 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold transition disabled:opacity-50"
                    >
                      {busy ? '⏳ در حال اجرا…' : 'بله، اجرا کن'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setConfirmUpload(false); setConfirmDownload(false); }}
                      disabled={!!busy}
                      className="h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-card dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-bold transition"
                    >
                      انصراف
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-2xs text-emerald-700 dark:text-emerald-300 leading-5">✅ همگام‌سازی خودکار فعال است — معمولاً هیچ دکمه‌ای لازم نیست.</p>
                  <button type="button" onClick={doSyncNow} disabled={!!busy}
                    className="w-full h-11 rounded-xl bg-primary-solid hover:bg-primary-strong text-white text-sm font-bold transition flex items-center justify-center gap-2 disabled:opacity-50">
                    {busy === 'sync' ? <span className="inline-block animate-spin">⏳</span> : <RefreshCw size={16} />} همگام‌سازی اکنون
                  </button>
                  <button type="button" onClick={() => setAdvOpen(v => !v)}
                    className="w-full h-9 rounded-xl border border-line text-xs font-bold text-muted transition">
                    {advOpen ? '▲ بستن' : '▼ پیشرفته: جایگزینی کامل (آپلود / دریافت)'}
                  </button>
                  {advOpen && (
                    <div className="rounded-xl border border-line p-3 space-y-2">
                      <p className="text-2xs text-muted leading-5">فقط برای بازیابی یا وقتی می‌خواهی یک طرف دقیقاً مثل طرف دیگر شود. برخلاف همگام‌سازی، این‌ها «جایگزین» می‌کنند، نه ادغام.</p>
                      <button type="button" onClick={() => { setConfirmDownload(false); setConfirmUpload(true); }} disabled={!!busy}
                        className="w-full h-11 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold transition flex items-center justify-center gap-2 disabled:opacity-50">
                        <Upload size={16} /> آپلود کتابخانهٔ این دستگاه به ابر
                      </button>
                      <button type="button" onClick={() => { setConfirmUpload(false); setConfirmDownload(true); }} disabled={!!busy}
                        className="w-full h-11 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold transition flex items-center justify-center gap-2 disabled:opacity-50">
                        <Download size={16} /> دریافت از ابر روی این دستگاه
                      </button>
                    </div>
                  )}
                </>
              )}

                            {confirmSignOut ? (
                <div className="rounded-xl border-2 border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-3 space-y-2.5">
                  <div className="text-xs font-bold text-amber-900 dark:text-amber-200 leading-6">
                    ⚠️ مطمئنی که می‌خواهی خارج شوی؟ (داده‌های این دستگاه محلی می‌مانند؛ فقط ارتباط با حساب ابری قطع می‌شود — با ورود دوباره همه‌چیز برمی‌گردد.)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => run('out', async () => { await signOutCloud(); setConfirmSignOut(false); })}
                      disabled={!!busy}
                      className="h-10 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold transition disabled:opacity-50"
                    >
                      {busy === 'out' ? '⏳ …' : 'بله، خارج شو'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmSignOut(false)}
                      disabled={!!busy}
                      className="h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-card dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-bold transition"
                    >
                      انصراف
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirmSignOut(true)}
                  className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition flex items-center justify-center gap-1.5">
                  <LogOut size={14} /> خروج از حساب
                </button>
              )}
            </>
          )}
        </div>
    </CloudShell>
  );
};

export default CloudAccountModal;
