import React, { useState, useEffect, useMemo } from 'react';
import { AppSettings, Word } from '../types';
import { getCategories, fullWord } from '../utils/storage';
import { getGermanVoices, speak, stopSpeaking, getTtsWorkerBase, setTtsWorkerBase, prewarmTts } from '../utils/audio';
import { GeminiKeyCard } from '../components/GeminiKeyCard';
import { PROVIDERS, describeAiError, getActiveProvider, getApiKey, getModel, testConnection } from '../utils/aiProvider';
// درخواست کاربر ۱۸: یادآور روزانه با PWA Notifications
import { loadNotificationSettings, enableNotifications, disableNotifications, updateNotificationTime, notificationsSupported, notificationPermission, nextReminderText, formatTime } from '../utils/notifications';
// نسخهٔ schema برای نمایش در فوتر تنظیمات
import { CURRENT_SCHEMA_VERSION } from '../utils/migrations';
import { PALETTES, DEFAULT_PALETTE } from '../utils/palettes';

/** کارت منوی تنظیمات — هم برای بخش‌های اصلی و هم آیتم‌های منتقل‌شده از منوی سه‌نقطهٔ هدر */
const MenuCard: React.FC<{ icon: string; title: string; desc?: string; badge?: string; danger?: boolean; onClick: () => void }> = ({ icon, title, desc, badge, danger, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full flex items-center gap-3 rounded-2xl border p-4 text-right shadow-sm transition active:scale-[0.99] ${
      danger
        ? 'border-red-200 dark:border-red-900/60 bg-card hover:border-red-300 hover:bg-red-50/60 dark:hover:bg-red-950/30'
        : 'border-slate-200 dark:border-slate-800 bg-card hover:border-primary-300 hover:bg-primary-50/60 dark:hover:bg-sunken'
    }`}
  >
    <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl ${danger ? 'bg-red-50 dark:bg-red-950/50' : 'bg-primary-50 dark:bg-primary-950/50'}`}>{icon}</span>
    <span className="min-w-0 flex-1">
      <span className={`block text-sm font-extrabold ${danger ? 'text-red-700 dark:text-red-300' : 'text-slate-900 dark:text-slate-100'}`}>{title}</span>
      {desc && <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{desc}</span>}
    </span>
    {badge && (
      <span className="text-2xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200 flex-shrink-0 shadow-sm">{badge}</span>
    )}
    {!badge && <span className="text-slate-400" aria-hidden="true">‹</span>}
  </button>
);

interface SettingsViewProps {
  section?: string;
  onNavigateSection: (section: string) => void;
  settings: AppSettings;
  words: Word[];
  onUpdateSettings: (newSettings: Partial<AppSettings>) => void;
  onClearHistory: () => void;
  onClearAllWords: () => void;
  onShowToast: (msg: string, isErr?: boolean) => void;
  // درخواست کاربر: بخش‌های باقی‌ماندهٔ منوی سه‌نقطهٔ هدر به تب تنظیمات منتقل شدند
  onOpenOverlay?: (kind: 'backup' | 'restore' | 'io') => void;
  onOpenCloud?: () => void;
  onAbout?: () => void;
  onSaveAndExit?: () => void;
  cloudEmail?: string | null;
  backupDue?: boolean;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  section,
  onNavigateSection,
  settings,
  words,
  onUpdateSettings,
  onClearHistory,
  onClearAllWords,
  onShowToast,
  onOpenOverlay,
  onOpenCloud,
  onAbout,
  onSaveAndExit,
  cloudEmail,
  backupDue
}) => {
  // Server-side Gemini AI status check
  const [testStatus, setTestStatus] = useState('');
  const [testing, setTesting] = useState(false);

  // Available German voices
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  // Destructive delete confirmation step
  const [deleteStep, setDeleteStep] = useState<number>(0);
  // Cloud TTS worker settings
  const [ttsWorkerDraft, setTtsWorkerDraft] = useState<string>(() => getTtsWorkerBase() || '');
  const [prewarmBusy, setPrewarmBusy] = useState(false);
  const [prewarmDone, setPrewarmDone] = useState(0);
  const [prewarmTotal, setPrewarmTotal] = useState(0);
  const [prewarmError, setPrewarmError] = useState('');

  const handlePrewarmAll = async () => {
    if (prewarmBusy) return;
    setPrewarmBusy(true); setPrewarmError('');
    try {
      const texts: string[] = [];
      words.forEach(w => {
        texts.push(fullWord(w));
        if (w.ex) texts.push(w.ex);
        if (w.ex2) texts.push(w.ex2);
      });
      setPrewarmTotal(texts.length);
      await prewarmTts(texts, (d, t) => setPrewarmDone(d));
      onShowToast?.(`🎙 پیش‌تولید صدا برای ${texts.length} مورد کامل شد.`);
    } catch (e: any) {
      setPrewarmError(e?.message || 'پیش‌تولید ناموفق بود.');
    } finally { setPrewarmBusy(false); }
  };
  const [isVoiceGuideOpen, setIsVoiceGuideOpen] = useState(false);

  // Load voices asynchronously
  useEffect(() => {
    const updateVoices = () => {
      const v = getGermanVoices();
      setAvailableVoices(v);
    };
    updateVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = updateVoices;
    }
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isVoiceGuideOpen) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setIsVoiceGuideOpen(false); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isVoiceGuideOpen]);

  const categories = useMemo(() => getCategories(words), [words]);

  const handleTestAi = async () => {
    setTesting(true);
    setTestStatus('در حال بررسی هوش مصنوعی انتخاب‌شده...');
    try {
      const p = getActiveProvider();
      const key = getApiKey(p);
      if (!key) {
        setTestStatus(`⚠️ برای «${PROVIDERS[p].label}» هنوز کلیدی وارد نشده است.`);
        onShowToast('ابتدا کلید API را وارد کنید.', true);
      } else {
        const r = await testConnection(p, key);
        setTestStatus(`${r.ok ? '✅' : '❌'} ${r.message} (مدل: ${getModel(p)})`);
        onShowToast(r.message, !r.ok);
      }
    } catch (err: any) {
      setTestStatus(`❌ ${describeAiError(err)}`);
      onShowToast('خطا در آزمون اتصال', true);
    } finally {
      setTesting(false);
    }
  };

  const handleTestVoice = () => {
    stopSpeaking();
    speak('Guten Tag! Ich lerne Deutsch in Wien.', {
      rate: settings.rate,
      vreg: settings.vreg,
      voiceName: settings.voice,
      onErr: msg => onShowToast(msg, true)
    });
  };

  const toggleCategory = (catName: string) => {
    const current = settings.activeCats || [];
    let updated: string[];
    if (current.includes(catName)) {
      updated = current.filter(c => c !== catName);
    } else {
      updated = [...current, catName];
    }
    onUpdateSettings({ activeCats: updated });
  };

  const handleClearHistoryClick = () => {
    if (window.confirm('آیا از پاک کردن کامل تاریخچهٔ مرور و ریست شدن فواصل لایتنر مطمئن هستید؟ واژگان شما دست‌نخورده باقی خواهند ماند.')) {
      onClearHistory();
    }
  };

  const handleDeleteAllWordsClick = () => {
    if (deleteStep === 0) {
      setDeleteStep(1);
    } else if (deleteStep === 1) {
      if (window.confirm('⚠️ اخطار نهایی: کلیه واژگان، ترجمه‌ها، مثال‌ها و دسته‌بندی‌ها برای همیشه حذف خواهند شد. این عملیات قابل بازگشت نیست. آیا کاملاً مطمئن هستید؟')) {
        onClearAllWords();
        setDeleteStep(0);
      }
    }
  };

  const show = (k: string) => !section || section === k;

  return (
    <div className="space-y-6 text-right max-w-3xl mx-auto pb-12" dir="rtl">
      {/* نوار بازگشت به منوی تنظیمات وقتی یک بخشِ خاص باز است (حالت تب واقعی) */}
      {section && section !== 'menu' && (
        <button
          type="button"
          onClick={() => onNavigateSection('menu')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-card border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-sunken transition shadow-sm"
        >
          <span aria-hidden="true">→</span>
          بازگشت به منوی تنظیمات
        </button>
      )}
      {section === 'menu' && (
        <div className="space-y-4" dir="rtl">
          <div className="px-1 pt-1 pb-2">
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">تنظیمات برنامه</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">بخش موردنظرت را انتخاب کن.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { id: 'appearance', icon: '🎨', title: 'ظاهر و فلش‌کارت', desc: 'پوسته و جهت نمایش کارت‌ها' },
              { id: 'learning', icon: '🎓', title: 'یادگیری و مرور', desc: 'سهمیه روزانه، ترتیب و فیلترها' },
              { id: 'audio', icon: '🔊', title: 'صدا و تلفظ', desc: 'صدا، سرعت و لهجه' },
              { id: 'goal', icon: '🎯', title: 'هدف روزانه و یادآوری', desc: 'هدف‌ها و اعلان‌ها' },
              { id: 'ai', icon: '🤖', title: 'اتصال به هوش مصنوعی', desc: 'ارائه‌دهنده و کلید API' },
              { id: 'data', icon: '⚠️', title: 'مدیریت داده‌ها', desc: 'تاریخچه و واژگان' }
            ].map(item => (
              <MenuCard key={item.id} icon={item.icon} title={item.title} desc={item.desc} onClick={() => onNavigateSection(item.id)} />
            ))}
          </div>

          {/* درخواست کاربر: بخش‌های باقی‌ماندهٔ منوی سه‌نقطهٔ هدر — حالا همه در تب تنظیمات */}
          <div className="px-1 pt-2">
            <h3 className="text-2xs font-extrabold text-slate-400 dark:text-slate-500 tracking-wider">حساب و داده‌ها</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <MenuCard icon="☁️" title="فضای ابری" desc={cloudEmail || 'ورود و همگام‌سازی'} onClick={() => onOpenCloud?.()} />
            <MenuCard icon="💾" title="ذخیره و پشتیبان‌گیری" desc="پشتیبان کامل، CSV، Anki" badge={backupDue ? 'یادآوری' : undefined} onClick={() => onOpenOverlay?.('backup')} />
            <MenuCard icon="♻️" title="بازیابی پشتیبان" desc="برگرداندن از فایل JSON" onClick={() => onOpenOverlay?.('restore')} />
            <MenuCard icon="📥" title="ورود واژگان" desc="Excel، CSV یا JSON" onClick={() => onOpenOverlay?.('io')} />
          </div>

          <div className="px-1 pt-2">
            <h3 className="text-2xs font-extrabold text-slate-400 dark:text-slate-500 tracking-wider">برنامه</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <MenuCard icon="ℹ️" title="درباره برنامه" desc="نسخه و سازنده" onClick={() => onAbout?.()} />
            <MenuCard icon="🚪" title="ذخیره و خروج" desc="خروج امن از اپلیکیشن" danger onClick={() => onSaveAndExit?.()} />
          </div>
        </div>
      )}
      {show('appearance') && (
        <div className="bg-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5 transition-all">
          <div className="flex items-center gap-3.5 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="w-10 h-10 rounded-2xl bg-primary-50 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 flex items-center justify-center text-xl shadow-inner">🎨</div>
            <div>
              <h3 className="font-extrabold text-base md:text-lg text-slate-900 dark:text-slate-100">پوسته و جهت فلش‌کارت‌ها</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">شخصی‌سازی ظاهر برنامه و نحوه نمایش کارت‌های یادگیری</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            </div>

            {/* انتخابگر پالت رنگی — مقادیر رنگ فقط در src/styles/tokens.css تعریف شده‌اند */}
            <div className="sm:col-span-2 p-4 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 space-y-3">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                تم رنگی برنامه:
              </label>
              <div role="radiogroup" aria-label="تم رنگی" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PALETTES.map(pal => {
                  const active = (settings.palette || DEFAULT_PALETTE) === pal.id;
                  return (
                    <button
                      key={pal.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => onUpdateSettings({ palette: pal.id })}
                      className={`text-right rounded-xl border-2 p-2.5 transition flex items-center gap-3 ${active ? 'border-primary bg-primary-soft' : 'border-line bg-card hover:border-primary/50'}`}
                    >
                      {/* پیش‌نمایش زنده: با data-palette همان توکن‌های واقعی پالت را می‌گیرد */}
                      <span data-palette={pal.id} dir="ltr" className="shrink-0 w-20 h-14 rounded-lg bg-page border border-line p-1.5 flex flex-col justify-between">
                        <span className="block h-6 rounded-lg bg-card border border-line shadow-sm px-1.5 flex items-center gap-1">
                          <span className="w-3 h-3 rounded-full bg-primary-solid" />
                          <span className="w-3 h-3 rounded-full bg-accent-solid" />
                          <span className="flex-1 h-1 rounded-full bg-line" />
                        </span>
                        <span className="block h-1.5 w-10 rounded-full bg-ink/70" />
                      </span>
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
            </div>

            <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                جهت پیش‌فرض نمایش فلش‌کارت‌ها:
              </label>
              <select
                value={settings.dir || 'de'}
                onChange={e => onUpdateSettings({ dir: e.target.value as 'de' | 'fa' | 'rand' })}
                className="w-full bg-card border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs md:text-sm outline-none font-medium transition focus:ring-2 focus:ring-primary-500/20"
              >
                <option value="de">🇩🇪 آلمانی ← فارسی</option>
                <option value="fa">🇮🇷 فارسی ← آلمانی</option>
                <option value="rand">🔀 جهت تصادفی برای هر کارت (مستقل)</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {show('learning') && (
        <>
          <div className="bg-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5 transition-all">
            <div className="flex items-center gap-3.5 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="w-10 h-10 rounded-2xl bg-primary-50 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 flex items-center justify-center text-xl shadow-inner">📊</div>
              <div>
                <h3 className="font-extrabold text-base md:text-lg text-slate-900 dark:text-slate-100">محدودیت‌های روزانه و ترتیب جلسه</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">تنظیم سهمیه لغات جدید، سقف مرور و چینش کارت‌ها</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  سهمیه کلمه جدید در روز:
                </label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={settings.nw ?? 10}
                  onChange={e => onUpdateSettings({ nw: Math.max(0, Math.min(500, parseInt(e.target.value) || 0)) })}
                  className="w-full bg-card border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs md:text-sm outline-none font-medium text-center transition focus:ring-2 focus:ring-primary-500/20"
                />
                <span className="text-2xs text-slate-500 dark:text-slate-400 block text-center mt-1">۰ تا ۵۰۰ (۰ = بدون لغت جدید)</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  حداکثر مرور در روز:
                </label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={settings.rv ?? 20}
                  onChange={e => onUpdateSettings({ rv: Math.max(0, Math.min(500, parseInt(e.target.value) || 0)) })}
                  className="w-full bg-card border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs md:text-sm outline-none font-medium text-center transition focus:ring-2 focus:ring-primary-500/20"
                />
                <span className="text-2xs text-slate-500 dark:text-slate-400 block text-center mt-1">۰ تا ۵۰۰ (۰ = بدون محدودیت مرور)</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  ترتیب چینش کارت‌ها:
                </label>
                <select
                  value={settings.order || 'due'}
                  onChange={e => onUpdateSettings({ order: e.target.value as any })}
                  className="w-full bg-card border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs md:text-sm outline-none font-medium transition focus:ring-2 focus:ring-primary-500/20"
                >
                  <option value="due">🔁 اول سررسیدها، سپس جدیدها</option>
                  <option value="new">🌟 اول واژگان جدید</option>
                  <option value="mix">🔀 ترکیب یکی‌درمیان (سررسید و جدید)</option>
                  <option value="rand">🎲 چینش کاملاً تصادفی</option>
                  <option value="randnew">🎲 چینش تصادفی واژه‌های جدید (سررسیدها اول)</option>
                </select>
              </div>
            </div>

            {/* Category Filter for Study Session */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div>
                <label className="block text-xs md:text-sm font-bold text-slate-800 dark:text-slate-200">
                  فیلتر دسته‌های فعال در جلسات روزانه:
                </label>
                <p className="text-2xs text-slate-500 dark:text-slate-400 mt-0.5">
                  در صورت عدم انتخاب، واژگان تمامی دسته‌ها در مطالعه روزانه شرکت می‌کنند.
                </p>
              </div>

              <div className="flex flex-wrap gap-2 max-h-44 overflow-y-auto p-3.5 bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 rounded-2xl">
                {categories.length === 0 ? (
                  <span className="text-xs text-slate-400">هنوز دسته‌ای ایجاد نشده است.</span>
                ) : (
                  categories.map(([catName, count]) => {
                    const isSelected = (settings.activeCats || []).includes(catName);
                    return (
                      <button
                        key={catName}
                        type="button"
                        onClick={() => toggleCategory(catName)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 shadow-sm ${
                          isSelected
                            ? 'bg-primary-600 text-white hover:bg-primary-700'
                            : 'bg-card dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        <span className="text-2xs">{isSelected ? '✓' : '+'}</span>
                        <span>{catName}</span>
                        <span className="opacity-70 text-2xs">({count})</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Review Algorithm & Difficult Words */}
          <div className="bg-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5 transition-all">
            <div className="flex items-center gap-3.5 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center text-xl shadow-inner">🧠</div>
              <div>
                <h3 className="font-extrabold text-base md:text-lg text-slate-900 dark:text-slate-100">الگوریتم تکرار فاصله‌دار و واژه‌های دشوار</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">تنظیم ضرایب لایتنر و مدیریت لغات سخت (Leeches)</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  ضریب فاصلهٔ مرور (ivlMod):
                </label>
                <select
                  value={settings.ivlMod ?? 1}
                  onChange={e => onUpdateSettings({ ivlMod: parseFloat(e.target.value) || 1 })}
                  className="w-full bg-card border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs md:text-sm outline-none font-medium transition focus:ring-2 focus:ring-primary-500/20"
                >
                  <option value="0.8">0.8 (حالت سخت‌گیرانه - فواصل کوتاه‌تر)</option>
                  <option value="1">1.0 (حالت عادی استاندارد)</option>
                  <option value="1.25">1.25 (حالت آسان‌تر - فواصل طولانی‌تر)</option>
                </select>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  آستانهٔ خطای واژهٔ دشوار (leechN):
                </label>
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={settings.leechN ?? 4}
                  onChange={e => onUpdateSettings({ leechN: Math.max(2, Math.min(20, parseInt(e.target.value) || 4)) })}
                  className="w-full bg-card border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs md:text-sm outline-none font-medium text-center transition focus:ring-2 focus:ring-primary-500/20"
                />
                <span className="text-2xs text-slate-500 dark:text-slate-400 block text-center mt-1">تعداد خطاهای مکرر (۲ تا ۲۰)</span>
                <span className="text-2xs text-slate-500 dark:text-slate-400 block text-center mt-0.5">خروج از لیست سخت: ۳ پاسخ درستِ پیاپی + دقت اخیر ≥ ۷۰٪، یا افت نرخ خطای کل زیر ۴۰٪</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  واکنش به واژه‌های دشوار:
                </label>
                <select
                  value={settings.leechAct || 'mark'}
                  onChange={e => onUpdateSettings({ leechAct: e.target.value as 'mark' | 'suspend' })}
                  className="w-full bg-card border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs md:text-sm outline-none font-medium transition focus:ring-2 focus:ring-primary-500/20"
                >
                  <option value="mark">فقط نشانه‌گذاری با 🩸 (بدون تعلیق)</option>
                  <option value="suspend">نشانه‌گذاری و تعلیق از جلسات روزانه</option>
                </select>
                <span className="text-2xs text-slate-500 dark:text-slate-400 block text-center mt-1">واژهٔ تعلیق‌شده با «تمرین ترکیبی واژه‌های سخت» در داشبورد قابل بازیابی است و پس از خروج از لیست 🩸 به جلسه‌ها برمی‌گردد</span>
              </div>
            </div>
          </div>

          {/* Flashcard Timer */}
          <div className="bg-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4 transition-all">
            <div className="flex items-center gap-3.5 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-xl shadow-inner">⏱️</div>
              <div>
                <h3 className="font-extrabold text-base md:text-lg text-slate-900 dark:text-slate-100">تایمر تمرین‌ها و نمایش خودکار</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">راهنمای زمان‌سنج اختصاصی هر بخش + تنظیمات نمایش خودکار</p>
              </div>
            </div>

            <p className="text-xs md:text-sm leading-8 text-slate-600 dark:text-slate-300 bg-slate-50/80 dark:bg-sunken/70 p-4.5 rounded-2xl border border-slate-100 dark:border-slate-800">
              تایمر هر تمرین جداگانه تنظیم می‌شود: داخل هر تمرین، آیکن ⏱ را در نوار بالا (قبل از آیکن شناسنامهٔ واژه) بزنید، تایمر را روشن یا خاموش کنید و مدت آن را تعیین کنید. تنظیم هر تمرین ذخیره می‌ماند. «تمرین ترکیبی واژه‌های سخت» از تایمر همان تمرین اصلی هر سؤال پیروی می‌کند.
            </p>

            {/* نمایش خودکار ترجمه پس از X ثانیه (revealSec) */}
            <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                نمایش خودکار ترجمه پس از: {(settings.revealSec ?? 0) === 0 ? 'غیرفعال' : `${settings.revealSec ?? 0} ثانیه`}
              </label>
              <input
                type="range"
                min={0}
                max={120}
                step={5}
                value={settings.revealSec ?? 0}
                onChange={e => onUpdateSettings({ revealSec: parseInt(e.target.value) || 0 })}
                className="w-full accent-emerald-600 cursor-pointer pt-2"
              />
              <div className="flex justify-between text-2xs text-slate-400">
                <span>۰ (غیرفعال)</span>
                <span>۳۰s</span>
                <span>۶۰s</span>
                <span>۱۲۰s</span>
              </div>
              <span className="text-2xs text-slate-500 dark:text-slate-400 block text-center mt-1">در فلش‌کارت، پس از این مدت ترجمه خودکار نمایش داده می‌شود (۰ = فقط با کلیک)</span>
            </div>

            {/* نمایش تایمر به‌صورت پیش‌فرض در تمرین‌ها */}
            <label className="flex items-center gap-3 cursor-pointer text-xs md:text-sm font-semibold select-none p-3.5 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition">
              <input
                type="checkbox"
                checked={!!settings.showTimer}
                onChange={e => onUpdateSettings({ showTimer: e.target.checked })}
                className="w-4 h-4 rounded-lg text-emerald-600 accent-emerald-600 cursor-pointer"
              />
              <span className="text-slate-800 dark:text-slate-200">نمایش تایمر به‌صورت پیش‌فرض در تمرین‌ها (می‌توانی داخل هر تمرین جداگانه خاموش/روشن کنی)</span>
            </label>
          </div>
        </>
      )}

      {show('audio') && (
        <div className="bg-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5 transition-all">
          <div className="flex items-center gap-3.5 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="w-10 h-10 rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center text-xl shadow-inner">🔊</div>
            <div>
              <h3 className="font-extrabold text-base md:text-lg text-slate-900 dark:text-slate-100">تلفظ و تنظیمات صوتی آلمانی</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">مدیریت صداهای ابری، لهجه و سرعت گفتار</p>
            </div>
          </div>

          <div className="rounded-2xl border border-sky-200 dark:border-sky-900/60 bg-sky-50/40 dark:bg-sky-950/20 p-5 space-y-3.5 shadow-inner">
            <div className="flex items-center gap-2">
              <b className="text-sm text-sky-900 dark:text-sky-200">☁️ صدای ابری باکیفیت (پیشنهادی — مخصوصاً برای iOS)</b>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-6">
              آدرس سرویس TTS خودت را وارد کن؛ در صورت فعال بودن، همهٔ تلفظ‌ها با کیفیت یکسان و طبیعی از CDN پخش می‌شوند (حتی روی آیفون). اگر خالی بماند، صدای مرورگر استفاده می‌شود.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="url"
                dir="ltr"
                placeholder="https://wort-tts.peymansaberi20.workers.dev"
                value={ttsWorkerDraft}
                onChange={e => setTtsWorkerDraft(e.target.value)}
                className="flex-1 min-w-[240px] bg-card border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs outline-none font-mono transition focus:ring-2 focus:ring-primary-500/20"
              />
              <button
                type="button"
                onClick={() => {
                  setTtsWorkerBase(ttsWorkerDraft);
                  onShowToast?.(ttsWorkerDraft.trim() ? 'آدرس صوت ابری ذخیره شد.' : 'صدای ابری خاموش شد؛ صدای مرورگر فعال است.');
                }}
                className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition shadow-sm"
              >
                ذخیره
              </button>
              <button
                type="button"
                onClick={handleTestVoice}
                className="border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 transition"
              >
                🔊 تست با این آدرس
              </button>
            </div>
            <button
              type="button"
              onClick={() => void handlePrewarmAll()}
              disabled={prewarmBusy || !getTtsWorkerBase()}
              className="w-full bg-primary-50 hover:bg-primary-100 dark:bg-primary-950/40 dark:hover:bg-primary-900/60 text-primary-800 dark:text-primary-300 border border-primary-200 dark:border-primary-800/80 py-2.5 rounded-xl text-xs font-bold transition disabled:opacity-40 flex items-center justify-center gap-2 shadow-sm"
              title="تمام واژه‌ها و مثال‌ها را یک‌بار از Worker می‌گیرد تا کش CDN داغ شود"
            >
              {prewarmBusy
                ? <span>⏳ پیش‌تولید… {prewarmDone}/{prewarmTotal}</span>
                : <span>🎙 پیش‌تولید صدا برای همهٔ واژه‌ها (یک‌بار)</span>}
            </button>
            {prewarmError && <div className="text-2xs text-red-600 dark:text-red-400">{prewarmError}</div>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                لهجهٔ آلمانی (منطقه):
              </label>
              <select
                value={settings.vreg || ''}
                onChange={e => onUpdateSettings({ vreg: e.target.value })}
                className="w-full bg-card border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs md:text-sm outline-none font-medium transition focus:ring-2 focus:ring-primary-500/20"
              >
                <option value="">خودکار / پیش‌فرض سیستم</option>
                <option value="de-DE">آلمانی آلمان (de-DE)</option>
                <option value="de-AT">آلمانی اتریش (de-AT)</option>
                <option value="de-CH">آلمانی سوئیس (de-CH)</option>
              </select>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                صدای گوینده (Speech Voice):
              </label>
              <select
                value={settings.voice || ''}
                onChange={e => onUpdateSettings({ voice: e.target.value })}
                className="w-full bg-card border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs md:text-sm outline-none font-medium transition focus:ring-2 focus:ring-primary-500/20"
              >
                <option value="">انتخاب خودکار صدای آلمانی</option>
                {availableVoices.map(v => (
                  <option key={v.name} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                سرعت گفتار: {settings.rate ?? 0.85}x
              </label>
              <input
                type="range"
                min={0.5}
                max={1.1}
                step={0.05}
                value={settings.rate ?? 0.85}
                onChange={e => onUpdateSettings({ rate: parseFloat(e.target.value) || 0.85 })}
                className="w-full accent-primary-600 cursor-pointer pt-2"
              />
              <div className="flex justify-between text-2xs text-slate-400">
                <span>0.5x (آهسته)</span>
                <span>0.85x</span>
                <span>1.1x (سریع)</span>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <label className="flex items-center gap-3 cursor-pointer text-xs md:text-sm font-semibold select-none p-3.5 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition">
              <input
                type="checkbox"
                checked={!!settings.auto}
                onChange={e => onUpdateSettings({ auto: e.target.checked })}
                className="w-4 h-4 rounded-lg text-primary-600 accent-primary-600 cursor-pointer"
              />
              <span className="text-slate-800 dark:text-slate-200">پخش خودکار تلفظ کلمه هنگام باز شدن کارت</span>
            </label>

            <label className="flex items-center gap-3 cursor-pointer text-xs md:text-sm font-semibold select-none p-3.5 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition">
              <input
                type="checkbox"
                checked={!!settings.autoEx}
                onChange={e => onUpdateSettings({ autoEx: e.target.checked })}
                className="w-4 h-4 rounded-lg text-primary-600 accent-primary-600 cursor-pointer"
              />
              <span className="text-slate-800 dark:text-slate-200">خواندن جملهٔ مثال پس از پایان تلفظ واژه (در صورت وجود مثال)</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleTestVoice}
                className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 px-4 py-2.5 rounded-xl text-xs md:text-sm font-bold flex items-center gap-2 transition shadow-sm"
              >
                <span>🔊</span>
                <span>تست صدا (Test Voice)</span>
              </button>
              <button
                type="button"
                onClick={() => setIsVoiceGuideOpen(true)}
                className="bg-primary-50 hover:bg-primary-100 text-primary-700 dark:bg-primary-950/50 dark:hover:bg-primary-900/60 dark:text-primary-300 border border-primary-200 dark:border-primary-800 px-4 py-2.5 rounded-xl text-xs md:text-sm font-bold transition shadow-sm"
              >
                راهنمای نصب و طبیعی کردن صدا
              </button>
            </div>
            <span className="text-2xs text-slate-500 dark:text-slate-400">
              عبارت تستی: «Guten Tag! Ich lerne Deutsch in Wien.»
            </span>
          </div>
        </div>
      )}

      {show('goal') && (
        <div className="bg-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5 transition-all">
          <div className="flex items-center gap-3.5 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="w-10 h-10 rounded-2xl bg-primary-50 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 flex items-center justify-center text-xl shadow-inner">🎯</div>
            <div>
              <h3 className="font-extrabold text-base md:text-lg text-slate-900 dark:text-slate-100">هدف روزانه و یادآوری پشتیبان‌گیری</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">تنظیم تعداد کارت‌های هدف و دوره‌های پشتیبان‌گیری از داده‌ها</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                هدف مطالعه روزانه (تعداد کارت):
              </label>
              <input
                type="number"
                min={0}
                max={500}
                value={settings.goal ?? 20}
                onChange={e => onUpdateSettings({ goal: Math.max(0, Math.min(500, parseInt(e.target.value) || 0)) })}
                className="w-full bg-card border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs md:text-sm outline-none font-medium text-center transition focus:ring-2 focus:ring-primary-500/20"
              />
              <span className="text-2xs text-slate-500 dark:text-slate-400 block text-center mt-1">۰ تا ۵۰۰ (۰ = غیرفعال)</span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                دوره یادآوری پشتیبان‌گیری:
              </label>
              <select
                value={settings.bkDays ?? 7}
                onChange={e => onUpdateSettings({ bkDays: parseInt(e.target.value) || 0 })}
                className="w-full bg-card border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs md:text-sm outline-none font-medium transition focus:ring-2 focus:ring-primary-500/20"
              >
                <option value="0">غیرفعال</option>
                <option value="3">هر ۳ روز یک‌بار</option>
                <option value="7">هر ۷ روز یک‌بار (پیش‌فرض)</option>
                <option value="14">هر ۱۴ روز یک‌بار</option>
                <option value="30">هر ۳۰ روز یک‌بار</option>
              </select>
            </div>
          </div>

          {/* تنظیمات «تولید جملهٔ آزاد» — freeCat / freeDir / freeRnd (در AppSettings موجود ولی در UI نبود) */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div>
              <label className="block text-xs md:text-sm font-bold text-slate-800 dark:text-slate-200">
                ⚙️ تنظیمات پیش‌فرض «تولید جملهٔ آزاد»:
              </label>
              <p className="text-2xs text-slate-500 dark:text-slate-400 mt-0.5">
                این تنظیمات روی تمرین «تولید جملهٔ آزاد» (در بخش Wortschatz) اعمال می‌شود.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 space-y-1.5">
                <label className="block text-2xs font-bold text-slate-700 dark:text-slate-300">دستهٔ پیش‌فرض برای جملهٔ آزاد:</label>
                <select
                  value={settings.freeCat ?? ''}
                  onChange={e => onUpdateSettings({ freeCat: e.target.value })}
                  className="w-full bg-card border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs outline-none font-medium"
                >
                  <option value="">خودکار (واژهٔ روز)</option>
                  {categories.map(([catName]) => (
                    <option key={catName} value={catName}>{catName}</option>
                  ))}
                </select>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800 space-y-1.5">
                <label className="block text-2xs font-bold text-slate-700 dark:text-slate-300">جهت پیش‌فرض:</label>
                <select
                  value={settings.freeDir ?? 'de'}
                  onChange={e => onUpdateSettings({ freeDir: e.target.value as 'de' | 'fa' })}
                  className="w-full bg-card border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs outline-none font-medium"
                >
                  <option value="de">🇩🇪 آلمانی ← فارسی</option>
                  <option value="fa">🇮🇷 فارسی ← آلمانی</option>
                </select>
              </div>
            </div>
            <label className="flex items-center gap-3 cursor-pointer text-xs font-semibold select-none p-3 rounded-xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800">
              <input
                type="checkbox"
                checked={!!settings.freeRnd}
                onChange={e => onUpdateSettings({ freeRnd: e.target.checked })}
                className="w-4 h-4 rounded-lg text-primary-600 accent-primary-600 cursor-pointer"
              />
              <span className="text-slate-800 dark:text-slate-200">انتخاب تصادفی واژه برای جملهٔ آزاد (هر بار یک واژهٔ متفاوت)</span>
            </label>
          </div>
        </div>
      )}

      {isVoiceGuideOpen && (
        <div
          className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onMouseDown={event => { if (event.target === event.currentTarget) setIsVoiceGuideOpen(false); }}
        >
          <section role="dialog" aria-modal="true" aria-labelledby="voice-guide-title" dir="rtl" className="w-full max-w-2xl max-h-[85dvh] overflow-y-auto bg-card text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 shadow-lg">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-700 pb-3 mb-4">
              <div>
                <h2 id="voice-guide-title" className="text-base sm:text-lg font-extrabold">راهنمای نصب و طبیعی کردن صدا</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">نام منوها بسته به نسخهٔ سیستم‌عامل و دستگاه ممکن است کمی متفاوت باشد.</p>
              </div>
              <button type="button" autoFocus onClick={() => setIsVoiceGuideOpen(false)} aria-label="بستن راهنما" className="shrink-0 rounded-xl px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold transition">✕ بستن</button>
            </div>
            <p className="text-xs sm:text-sm leading-7 mb-4 text-slate-700 dark:text-slate-300">برنامه از صداهای آلمانی نصب‌شده روی دستگاه استفاده می‌کند. کیفیت و دسترسی به صداها به سیستم‌عامل، مرورگر و صداهایی که مرورگر در اختیار برنامه می‌گذارد بستگی دارد؛ برنامه نمی‌تواند صدایی را که مرورگر ارائه نمی‌کند مستقیماً انتخاب کند.</p>
            <div className="space-y-3 text-xs sm:text-sm leading-7">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 p-4 bg-slate-50/60 dark:bg-sunken/50"><b>📱 آیفون و آیپد</b><p className="text-slate-600 dark:text-slate-400 mt-1">Settings → Accessibility → Spoken Content → Voices → German. اگر گزینهٔ Enhanced یا Premium موجود بود، آن را دانلود کنید.</p></div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 p-4 bg-slate-50/60 dark:bg-sunken/50"><b>🤖 اندروید</b><p className="text-slate-600 dark:text-slate-400 mt-1">Settings → System → Languages &amp; input → Text-to-speech output. موتور گفتار Google را انتخاب کنید و در تنظیمات آن، دادهٔ صدای آلمانی را نصب کنید.</p></div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 p-4 bg-slate-50/60 dark:bg-sunken/50"><b>🪟 ویندوز</b><p className="text-slate-600 dark:text-slate-400 mt-1">Microsoft Edge ممکن است در صورت پشتیبانی، صداهای آنلاین با کیفیت بالاتر ارائه کند. در Windows 11 مسیر Settings → Time &amp; language → Speech → Manage voices → Add voices → German را بررسی کنید.</p></div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 p-4 bg-slate-50/60 dark:bg-sunken/50"><b>🍎 macOS</b><p className="text-slate-600 dark:text-slate-400 mt-1">System Settings → Accessibility → Spoken Content → System voice → Manage Voices. در صورت وجود، صدای آلمانی با کیفیت بالاتر را دانلود کنید.</p></div>
            </div>
            <div className="mt-5 rounded-2xl bg-primary-50 dark:bg-primary-950/40 border border-primary-200 dark:border-primary-900/60 p-4 text-xs sm:text-sm leading-7 text-primary-900 dark:text-primary-200">
              برای صدای طبیعی‌تر، سرعت را حدود <b dir="ltr">0.8–0.9</b> تنظیم کنید، از دکمهٔ «تست صدا» استفاده کنید و پس از نصب صدای جدید، صفحهٔ برنامه را تازه‌سازی کنید. نام یا کیفیت مشخصی از صدا در همهٔ دستگاه‌ها تضمین‌شده نیست.
            </div>
          </section>
        </div>
      )}

      {/* درخواست کاربر ۱۸: یادآور روزانه با PWA Notifications */}
      {show('goal') && (
        <div className="bg-card border border-amber-200/90 dark:border-amber-900/50 rounded-2xl p-6 shadow-sm space-y-5 transition-all">
          <div className="flex items-center gap-3.5 border-b border-amber-100 dark:border-amber-950 pb-4">
            <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center text-xl shadow-inner">🔔</div>
            <div>
              <h3 className="font-extrabold text-base md:text-lg text-slate-900 dark:text-slate-100">یادآور روزانه</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">هر روز در ساعت مشخص، یادت می‌آید که تمرین کنی</p>
            </div>
          </div>
          <NotificationsSettingsCard onShowToast={onShowToast} />
        </div>
      )}

      {show('ai') && <GeminiKeyCard />}

      {show('data') && (
        <div className="bg-card border border-red-200/90 dark:border-red-900/50 rounded-2xl p-6 shadow-sm space-y-5 transition-all">
          <div className="flex items-center gap-3.5 border-b border-red-100 dark:border-red-950 pb-4">
            <div className="w-10 h-10 rounded-2xl bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center text-xl shadow-inner">⚠️</div>
            <div>
              <h3 className="font-extrabold text-base md:text-lg text-red-700 dark:text-red-400">مدیریت داده‌ها و عملیات حساس</h3>
              <p className="text-xs text-red-600/80 dark:text-red-400/80 mt-0.5">بخش مدیریت سوابق و حذف اطلاعات (نیازمند دقت)</p>
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            لطفاً پیش از انجام این عملیات، در صورت نیاز از «حساب و داده‌ها ← ذخیره و پشتیبان‌گیری» در منوی تنظیمات یک فایل پشتیبان دریافت کنید.
          </p>

          <div className="space-y-3.5 pt-1">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800">
              <div>
                <b className="text-xs md:text-sm text-slate-900 dark:text-slate-100 block">
                  پاک کردن سابقهٔ مرور (Reset Review History)
                </b>
                <span className="text-2xs text-slate-500 dark:text-slate-400 mt-0.5 block">
                  واژه‌ها حفظ می‌شوند؛ فواصل، آمار درست/غلط و مراحل یادگیری صفر می‌شوند.
                </span>
              </div>
              <button
                onClick={handleClearHistoryClick}
                className="bg-amber-100 hover:bg-amber-200 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 px-4 py-2.5 rounded-xl text-xs font-bold transition flex-shrink-0 shadow-sm"
              >
                🔄 پاک کردن سابقه مرور
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-red-50/50 dark:bg-red-950/20 border border-red-200/90 dark:border-red-900/40">
              <div>
                <b className="text-xs md:text-sm text-red-800 dark:text-red-300 block">
                  حذف کامل واژگان (Delete All Vocabulary)
                </b>
                <span className="text-2xs text-red-600/80 dark:text-red-400/80 mt-0.5 block">
                  کلیه لغات، دسته‌ها و سوابق به طور برگشت‌ناپذیر حذف می‌شوند. نیازمند دو مرحله تأیید.
                </span>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                {deleteStep === 1 && (
                  <button
                    onClick={() => setDeleteStep(0)}
                    className="bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-3 py-2.5 rounded-xl text-xs font-semibold transition"
                  >
                    انصراف
                  </button>
                )}
                <button
                  onClick={handleDeleteAllWordsClick}
                  className="bg-red-600 hover:bg-red-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition"
                >
                  {deleteStep === 0 ? '🗑 حذف کامل واژگان' : '⚠️ تأیید مرحله دوم: کاملاً مطمئنم'}
                </button>
              </div>
            </div>
          </div>

          {/* درخواست کاربر: ارتقای تنظیمات — نمایش فضای ذخیره‌سازی + بازنشانی تنظیمات به حالت پیش‌فرض */}
          <StorageInfoAndReset onShowToast={onShowToast} onResetSettings={() => onUpdateSettings({})} />
        </div>
      )}

      {/* فوتر اطلاعات نسخه و راهنمای سریع */}
      <div className="bg-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-2 text-center">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          <b className="text-slate-700 dark:text-slate-200">WörterBuch</b> — پلتفرم هوشمند یادگیری آلمانی · نسخهٔ {CURRENT_SCHEMA_VERSION}.۰
        </div>
        <div className="text-2xs text-slate-400 dark:text-slate-500 leading-5">
          تمام داده‌ها روی مرورگر شما ذخیره می‌شود · کلیدهای هوش مصنوعی فقط روی دستگاه · طراحی: پیمان صابری
        </div>
        <div className="text-2xs text-slate-400 dark:text-slate-500 pt-1">
          برای دسترسی سریع به بخش‌های تنظیمات، از منوی ⚙️ در هدر استفاده کن: ظاهر · یادگیری · صدا · هدف · هوش مصنوعی · داده‌ها
        </div>
      </div>
    </div>
  );
};

/** کارت اطلاعات فضای ذخیره‌سازی + بازنشانی تنظیمات به حالت پیش‌فرض */
const StorageInfoAndReset: React.FC<{ onShowToast: (m: string, e?: boolean) => void; onResetSettings: () => void }> = ({ onShowToast, onResetSettings }) => {
  const [usage, setUsage] = useState<{ bytes: number; percent: number; quotaMB?: number } | null>(null);
  useEffect(() => {
    const calc = () => {
      try {
        let total = 0;
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k) total += (localStorage.getItem(k) || '').length + k.length;
        }
        const bytes = total * 2; // هر کاراکتر UTF-16 ≈ ۲ بایت
        // تخمین سهمیه: معمولاً ۵MB در iOS Safari، ۱۰MB در Chrome
        const quotaMB = (navigator as any).storage?.estimate ? undefined : 5;
        setUsage({ bytes, percent: quotaMB ? Math.min(100, (bytes / (quotaMB * 1024 * 1024)) * 100) : 0, quotaMB });
      } catch { setUsage(null); }
    };
    calc();
    // اگر navigator.storage.estimate در دسترس باشد، سهمیهٔ واقعی را بگیر
    if ((navigator as any).storage?.estimate) {
      (navigator as any).storage.estimate().then((est: any) => {
        setUsage(prev => prev ? { ...prev, quotaMB: est.quota ? Math.round(est.quota / (1024 * 1024)) : undefined, percent: est.quota ? Math.min(100, (prev.bytes / est.quota) * 100) : 0 } : prev);
      }).catch(() => { /* ignore */ });
    }
  }, []);
  const handleReset = () => {
    if (!window.confirm('⚠️ همهٔ تنظیمات به حالت پیش‌فرض برگردانده شود؟ واژگان و تاریخچه دست‌نخورده می‌مانند، فقط تنظیمات (پوسته، صدا، سهمیه، …) ریست می‌شوند.')) return;
    onResetSettings();
    onShowToast('✅ تنظیمات به حالت پیش‌فرض برگردانده شد — صفحه تازه می‌شود…');
    setTimeout(() => window.location.reload(), 1000);
  };
  return (
    <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
      {/* فضای ذخیره‌سازی */}
      <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-sunken/70 border border-slate-100 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <b className="text-xs md:text-sm text-slate-900 dark:text-slate-100">💾 فضای ذخیره‌سازی مرورگر</b>
          {usage && (
            <span className="text-2xs text-slate-500 dark:text-slate-400" dir="ltr">
              {(usage.bytes / 1024).toFixed(1)} KB{usage.quotaMB ? ` / ${usage.quotaMB} MB` : ''}
            </span>
          )}
        </div>
        {usage && usage.percent > 0 && (
          <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden mt-2">
            <div className={`h-full transition-all ${usage.percent > 80 ? 'bg-red-500' : usage.percent > 60 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${usage.percent}%` }} />
          </div>
        )}
        <p className="text-2xs text-slate-400 dark:text-slate-500 mt-1.5 leading-5">
          {usage && usage.percent > 80
            ? '⚠️ فضای ذخیره‌سازی نزدیک به پر شده — یک پشتیبان بگیر و تاریخچه‌های قدیمی را پاک کن.'
            : 'این شامل همهٔ داده‌های localStorage است: واژگان، تاریخچه، تنظیمات، کلیدهای AI.'}
        </p>
      </div>

      {/* بازنشانی تنظیمات */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/90 dark:border-amber-900/40">
        <div>
          <b className="text-xs md:text-sm text-amber-900 dark:text-amber-200 block">🔄 بازنشانی تنظیمات به حالت پیش‌فرض</b>
          <span className="text-2xs text-amber-700/80 dark:text-amber-400/80 mt-0.5 block">فقط تنظیمات ریست می‌شوند — واژگان و تاریخچهٔ مرور دست‌نخورده می‌مانند</span>
        </div>
        <button onClick={handleReset} className="bg-amber-100 hover:bg-amber-200 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200 px-4 py-2.5 rounded-xl text-xs font-bold transition flex-shrink-0 shadow-sm">
          🔄 بازنشانی تنظیمات
        </button>
      </div>
    </div>
  );
};

/** کارت تنظیمات یادآور روزانه (درخواست کاربر ۱۸) */
const NotificationsSettingsCard: React.FC<{ onShowToast: (m: string, e?: boolean) => void }> = ({ onShowToast }) => {
  const [settings, setSettings] = useState(loadNotificationSettings());
  const [perm, setPerm] = useState(notificationPermission());
  const [nextText, setNextText] = useState(nextReminderText());
  const supported = notificationsSupported();

  useEffect(() => {
    const t = setInterval(() => {
      setPerm(notificationPermission());
      setNextText(nextReminderText());
    }, 30000);
    return () => clearInterval(t);
  }, []);

  const handleToggle = async () => {
    if (settings.enabled) {
      disableNotifications();
      setSettings(loadNotificationSettings());
      onShowToast('یادآور روزانه غیرفعال شد.');
    } else {
      const r = await enableNotifications(settings.hour, settings.minute);
      if (r.ok) {
        setSettings(loadNotificationSettings());
        setPerm(notificationPermission());
        onShowToast('🔔 یادآور روزانه فعال شد — هر روز ساعت ' + formatTime(settings.hour, settings.minute) + ' یادت می‌آیم.');
      } else {
        onShowToast(r.error || 'فعال‌سازی یادآور ناموفق بود.', true);
      }
    }
  };

  const handleTime = (h: number, m: number) => {
    updateNotificationTime(h, m);
    setSettings(loadNotificationSettings());
    setNextText(nextReminderText());
  };

  if (!supported) {
    return (
      <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3 text-xs text-amber-700 dark:text-amber-300 leading-6">
        ⚠️ مرورگر شما از Notification پشتیبانی نمی‌کند. برای یادآور روزانه از Chrome، Edge یا Safari ۱۶.۴+ استفاده کن.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* toggle اصلی */}
      <label className="flex items-center gap-3 cursor-pointer select-none">
        <input type="checkbox" checked={settings.enabled} onChange={() => void handleToggle()} className="w-5 h-5 accent-amber-600" />
        <div className="flex-1">
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">یادآور روزانه فعال</div>
          <div className="text-2xs text-slate-500 dark:text-slate-400">هر روز در ساعت زیر، یک نوتیفیکیشن نشان داده می‌شود</div>
        </div>
        {perm === 'denied' && (
          <span className="text-2xs text-red-600 dark:text-red-400 font-bold">اجازه داده نشد</span>
        )}
      </label>

      {/* ساعت */}
      <div className="flex items-center gap-2">
        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">ساعت یادآور:</label>
        <select value={settings.hour} onChange={e => handleTime(Number(e.target.value), settings.minute)} disabled={!settings.enabled}
          className="bg-card border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-bold">
          {Array.from({ length: 24 }, (_, i) => <option key={i} value={i}>{String(i).padStart(2, '0')}</option>)}
        </select>
        <span>:</span>
        <select value={settings.minute} onChange={e => handleTime(settings.hour, Number(e.target.value))} disabled={!settings.enabled}
          className="bg-card border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-bold">
          {[0, 15, 30, 45].map(m => <option key={m} value={m}>{String(m).padStart(2, '0')}</option>)}
        </select>
        <span className="text-xs text-slate-500 dark:text-slate-400">({formatTime(settings.hour, settings.minute)})</span>
      </div>

      {/* متن یادآور بعدی */}
      {settings.enabled && nextText && (
        <div className="text-2xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 p-2 rounded-lg flex items-center gap-1.5">
          <span>⏰</span><span>{nextText}</span>
        </div>
      )}

      {/* توضیح */}
      <p className="text-2xs text-slate-400 dark:text-slate-500 leading-5">
        نوتیفیکیشن فقط وقتی برنامه باز است یا در background tab فعال است نشان داده می‌شود. برای یادآور همیشگی (حتی وقتی برنامه بسته)، باید برنامه را به‌عنوان PWA نصب کنی.
      </p>
    </div>
  );
};
