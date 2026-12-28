import { createPortal } from 'react-dom';
import { dayStart } from './utils/dates';
import { setTrEngine } from './utils/faTranslate';
import { VIP_MAX, VIP_EVENT } from './components/VipStar';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { isMidFilled } from './utils/completion';
import { applyPalette, isDarkOnlyPalette } from './utils/palettes';
import React, { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { setKnownWords } from './utils/knownWords';
import { EXTRAS_EVENT, extrasSig, extrasMissingIn, restoreExtras } from './utils/extrasStore';
import { STORAGE_ERROR_EVENT } from './utils/kvStore';
import { onCloudUserChanged, uploadStateToCloud, downloadCloudBundle, fetchCloudMeta, deviceId, getTombstones, addTombstones, mergeTombstones } from './utils/cloud';
import { mergeStates } from './utils/cloudSync';
import { shrinkImageForStorage } from './utils/image';
import { imgGetAll, imgDel, imgDelNotIn } from './utils/imageStore';
import { type User } from 'firebase/auth';
import { CloudAccountModal } from './components/CloudAccountModal';
import { GroupImportView } from './views/GroupImportView';
import { processBatchWordsWithGemini } from './utils/ai';
import { useSwipeNav, SwipeDir } from './utils/useSwipeNav';
import { pressBack } from './utils/swipeBack';
import { usePageTransition } from './utils/usePageTransition';
import { AppState, Word, CaseQuestion } from './types';
import {
  loadState,
  saveState,
  getLastSaveError,
  getExtData,
  saveExtData,
  sched,
  norm,
  fullWord,
  clearReviewHistory,
  clearAllVocabulary,
  auditWord,
  recordRecent
} from './utils/storage';
// درخواست کاربر ۲/۸: tracker تمرین‌های روزانه + چالش روزانه
import { recordPractice } from './utils/practiceTracker';
import { advanceDailyQuest } from './utils/dailyQuest';
import { isWeak as isWeakWord, isLeech as isLeechWord, doneToday } from './utils/storage';
import { applyModeResult, promotionReady, activationReady } from './utils/wordStatus';
import { stripHeadAnnotation } from './data/verbPrep';
import { lev as levDist } from './utils/storage';
// درخواست کاربر ۱۶: پشتیبان‌گیری خودکار هفتگی
import { maybeAutoSnapshot } from './utils/autoBackup';
// درخواست کاربر ۱۸: یادآور روزانه با PWA Notifications
import { startNotificationWatcher } from './utils/notifications';
// درخواست کاربر ۱۱: Widget صفحهٔ قفل گوشی
import { startLockWidgetWatcher } from './utils/lockScreenWidget';
import { Header } from './components/Header';
import { Navigation, NavTab } from './components/Navigation';
import { PodcastView } from './views/PodcastView';
import { ShadowingTrainer } from './components/ShadowingTrainer';
import { PodDock } from './components/pod/PodPlayer';
import { usePod } from './utils/podPlayer';
import { setHandoff } from './utils/podcasts';
import type { NavAction } from './data/navTree';
import { navSend } from './utils/navBus';
import { PageOverlay } from './components/PageOverlay';
import { SheetWindow } from './components/SheetWindow';
import { setUserName } from './utils/userName';
import { BackupPanel, RestorePanel } from './components/BackupModal';
import { Toast } from './components/Toast';
import { WordDetailModal } from './components/WordDetailModal';
// درخواست کاربر ۹: Code splitting — مودال‌های کم‌استفاده با React.lazy بارگذاری می‌شوند
const QualityControlModal = lazy(() => import('./components/QualityControlModal').then(m => ({ default: m.QualityControlModal })));
const WordManagerModal = lazy(() => import('./components/WordManagerModal').then(m => ({ default: m.WordManagerModal })));
const HelpModal = lazy(() => import('./components/HelpModal').then(m => ({ default: m.HelpModal })));
const ImageExtractModal = lazy(() => import('./components/ImageExtractModal').then(m => ({ default: m.ImageExtractModal })));
import { AboutModal } from './components/AboutModal';
const DuplicateDetectorModal = lazy(() => import('./components/DuplicateDetectorModal').then(m => ({ default: m.DuplicateDetectorModal })));
// درخواست‌های کاربر جدید (دورهٔ دوم): مرور سریع ۶۰ ثانیه‌ای، گزارش هفتگی، آزمون شفاهی
const QuickReview60 = lazy(() => import('./components/QuickReview60').then(m => ({ default: m.QuickReview60 })));
const WeeklyReportModal = lazy(() => import('./components/WeeklyReportModal').then(m => ({ default: m.WeeklyReportModal })));
import { VerbPrep } from './components/VerbPrep';
import { PrepCaseTable } from './components/PrepCaseTable';
import { IdiomTrainer } from './components/IdiomTrainer';
import { KonjPassivHub } from './components/KonjPassivHub';
import { TrennbarHub } from './components/TrennbarHub';
import { AdjektivHub } from './components/AdjektivHub';
import { ADJ_TOPICS, ADJ_MODES } from './data/adjektivData';
import { VerbPrepHub, type VPrepTab } from './components/VerbPrepHub';
import { PraepHub } from './components/PraepHub';
import { PRAEP_TOPICS, PRAEP_MODES } from './data/praepData';
import { KonnHub } from './components/KonnHub';
import { KONN_TOPICS, KONN_MODES } from './data/konnData';
import { SatzHub } from './components/SatzHub';
import { SATZ_TOPICS, SATZ_MODES } from './data/satzData';
import { KasusHub } from './components/KasusHub';
import { KASUS_TOPICS, KASUS_MODES } from './data/kasusData';
import { DialogTrainer } from './components/DialogTrainer';
import { WorksheetTrainer } from './components/WorksheetTrainer';
import { KonnektorTrainer } from './components/KonnektorTrainer';
import { KonnektorProTrainer } from './components/KonnektorProTrainer';
import { SatzPuzzle } from './components/SentenceDrills';
import { TenseStoryTrainer } from './views/TenseStoryTrainer';
import { PrepClozeTrainer } from './components/PrepClozeTrainer';
import { IrregularVerbsTrainer } from './views/IrregularVerbsTrainer';

/** fallback یکدست برای همهٔ Suspenseها در App */
const AppLazyFallback: React.FC = () => (
  <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/40">
    <div className="bg-card rounded-2xl px-6 py-4 text-sm text-muted flex items-center gap-2">
      <span className="inline-block animate-pulse">⏳</span>
      <span>در حال بارگذاری…</span>
    </div>
  </div>
);

/** تمرین‌های خودگردان گرامر — بدنه‌شان در لایهٔ keep-alive زیر رندر می‌شود تا با
 *  جابجایی تب‌ها (اصلی یا زیرتب‌های گرامر) باز بمانند؛ بستن فقط با ضربدرِ خود تمرین. */
const GRAM_SELF_MODES: string[] = ['vprep', 'prepcase', 'wsh', 'konnektoren', 'kpro', 'tstory', 'prepcloze', 'puzzle', 'irrverb', 'idioms', 'idioms_p', 'konjunktiv', 'passiv', 'trennbar', 'dialog', 'fullexam', 'synant', ...ADJ_MODES, ...PRAEP_MODES, ...KONN_MODES, ...SATZ_MODES, ...KASUS_MODES];
/** آزمون کامل ۴ مهارت — سنگین است؛ lazy و فقط بعد از اولین باز شدن mount می‌شود (و تا بستنش زنده می‌ماند) */
const FullExam = lazy(() => import('./components/FullExam').then(m => ({ default: m.FullExam })));

import { DashboardView } from './views/DashboardView';
import { ExercisesView, ExerciseMode, EXERCISE_NAMES } from './views/ExercisesView';
import { VocabularyView } from './views/VocabularyView';
import { GramPanel } from './components/GameTab';
import { IconBtn } from './components/IconBtn';
import { FreeSentencePractice } from './components/FreeSentencePractice';
import { AddWordHost } from './components/AddWordHost';
import { classifyAdd } from './utils/vocabAdd';
import { GlobalWordLookup } from './components/GlobalWordLookup';
import { MoreExamplesHost } from './components/MoreExamples';
import { ImportExportView } from './views/ImportExportView';
import { SettingsView } from './views/SettingsView';
import { SettingsDrawer } from './components/SettingsDrawer';
import { SearchView, mainTabForMode } from './views/SearchView';
import { BookOpen, Clapperboard, Dumbbell, Home, Layers, Podcast } from 'lucide-react';
import { LeitnerBox } from './components/LeitnerBox';
import { HomeLock } from './components/HomeLock';
import { HomeBackContext } from './components/PageTabs';
import { SearchFab } from './components/TabExtras';
import { findLeafByMode } from './data/grammarCategories';
import { today } from './utils/dates';
import { applyGermanQuality } from './utils/german';
import { SynAntTrainer } from './components/SynAntTrainer';
import { isDuplicateEntry } from './utils/duplicates';
import { ImportDecision, applyImportPlan, mergeWordUpdate, mergeCompletion } from './utils/vocabMerge';
import { keepAuxFromWikt } from './utils/wiktionary';
import { getTtsWorkerBase } from './utils/audio';
import { wordFamilyOf } from './utils/wordFamily';
import { FamilyPicker, pinToFamily } from './components/FamilyPicker';


import { ModalBackdrop } from './components/ModalBackdrop';
const isDuplicateVocabularyEntry = isDuplicateEntry;

export default function App() {
  const [state, setStateRaw] = useState<AppState>(() => loadState());
  // هر تغییر تنظیمات توسط کاربر مهر زمان می‌گیرد تا روی دستگاه‌های دیگر هم اعمال شود.
  // ادغام ابری باید از setStateRaw استفاده کند (مهر زمان نزند).
  const setState = React.useCallback((action: React.SetStateAction<AppState>) => {
    setStateRaw(prev => {
      const next = typeof action === 'function' ? action(prev) : action;
      if (next.set === prev.set || JSON.stringify(next.set) === JSON.stringify(prev.set)) return next;
      return { ...next, set: { ...next.set, setAt: Date.now() } };
    });
  }, []);
  useEffect(() => { setUserName(state.set.userName); }, [state.set.userName]);
  setTrEngine(state.set.trEngine); // پیش از رندر فرزندها تا انتخاب فوراً اعمال شود
  const [extData, setExtData] = useState(() => getExtData());
  const [currentTab, setCurrentTab] = useState<NavTab>(() => state.set.homeLayout === 'classic' ? 'dash' : 'home');
  const tiles = state.set.homeLayout !== 'classic';
  const rootTab: NavTab = tiles ? 'home' : 'dash';
  const mainRef = usePageTransition(currentTab === rootTab);
  useEffect(() => { if (!tiles && currentTab === 'home') setCurrentTab('dash'); }, [tiles, currentTab]);
  // تنظیمات از منوی ☰ روی همان صفحه باز می‌شود؛ صفحهٔ قبلی زنده می‌ماند تا برگشت دقیقاً همان‌جا باشد
  const [menuOpen, setMenuOpen] = useState(false);
  const [, setDockTick] = useState(0); // رندر دوباره تا آیکن فعالِ نوار پایین درست بماند
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuScroll = useRef(0);
  const openMenu = (section = 'home') => {
    setSettingsSection(section);
    if (currentTab === 'set' && !activeExercise) return;
    if (!menuOpen) menuScroll.current = window.scrollY;
    setSearchOpen(false);
    setMenuOpen(true);
    window.scrollTo({ top: 0 });
  };
  const closeMenu = () => {
    setMenuOpen(false);
    requestAnimationFrame(() => window.scrollTo({ top: menuScroll.current }));
  };
  // تنظیمات دیگر پوشش تمام‌صفحه نیست — یک تب واقعی است تا منوی تب‌های پایین موقع تنظیمات هم دیده شود
  const [settingsSection, setSettingsSection] = useState<string>('home');
  const [overlay, setOverlay] = useState<null | { kind: 'backup' | 'restore' | 'io' }>(null);
  const [historyStack, setHistoryStack] = useState<NavTab[]>([]);
  const [cloudUser, setCloudUser] = useState<any>(null);
  const [showGroupImport, setShowGroupImport] = useState(false);
  const [cloudOpen, setCloudOpen] = useState(false);
  useEffect(() => onCloudUserChanged((u: any) => setCloudUser(u)), []);

  // عکس‌های واژه‌ها در IndexedDB ذخیره می‌شوند (باگ «عکس بعد از بستن برنامه پاک می‌شد») — بارگذاری در شروع
  const imgWordsRef = useRef<Word[]>(state.words);
  imgWordsRef.current = state.words;
  useEffect(() => {
    void imgGetAll().then(map => {
      const keys = Object.keys(map);
      if (keys.length === 0) return;
      setState(prev => {
        let changed = false;
        const words = prev.words.map(w => {
          const img = map[w.id];
          if (img && w.img !== img) { changed = true; return { ...w, img }; }
          return w;
        });
        return changed ? { ...prev, words } : prev;
      });
      // کلیدهای عکسِ واژه‌های حذف‌شده پاک می‌شوند
      const known = new Set(imgWordsRef.current.map(w => w.id));
      void imgDelNotIn(known);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // درخواست کاربر ۱۶: پشتیبان‌گیری خودکار هفتگی — هنگام mount بررسی می‌کند
  // اگر ۷ روز از آخرین snapshot گذشته، یک snapshot جدید می‌سازد (silent)
  const stateRef = useRef<AppState>(state);
  stateRef.current = state;
  useEffect(() => {
    // کمی تأخیر تا state اولیه بارگذاری شود
    const t = setTimeout(() => { void maybeAutoSnapshot(stateRef.current); }, 5000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // درخواست کاربر ۱۸: یادآور روزانه — watcher هر ۶۰ ثانیه چک می‌کند
  useEffect(() => {
    const cleanup = startNotificationWatcher();
    return cleanup;
  }, []);

  // درخواست کاربر ۱۱: Widget صفحهٔ قفل — ارسال Notification هر بازه با ۳ واژهٔ روزانه
  useEffect(() => {
    const cleanup = startLockWidgetWatcher(() => stateRef.current.words);
    return cleanup;
  }, []);

  // درخواست کاربر ۱۱: مدیریت ?action=... از URL (PWA Shortcuts)
  // درخواست کاربر ۶: اکشن view-word برای باز کردن پروفایل واژهٔ Widget
  useEffect(() => {
    const url = new URL(window.location.href);
    const action = url.searchParams.get('action');
    if (!action) return;
    const wordId = url.searchParams.get('wordId');
    // حذف پارامتر از URL (تکرار نشود)
    url.searchParams.delete('action');
    url.searchParams.delete('wordId');
    window.history.replaceState({}, '', url.toString());
    // اجرای اکشن با کمی تأخیر برای mount شدن
    const t = setTimeout(() => {
      if (action === 'view-word' && wordId) {
        const w = state.words.find(x => x.id === wordId);
        if (w) setSelectedWord(w);
        else showToast('واژهٔ مربوط به یادآور پیدا نشد — شاید حذف شده.', true);
        return;
      }
      if (action === 'weekly-report') {
        setWeeklyReportOpen(true);
        return;
      }
      handleQuickActionRef.current(action);
    }, 600);
    return () => clearTimeout(t);
  }, []);

  // Active exercise mode if inside practice
  const [activeExercise, setActiveExercise] = useState<ExerciseMode | null>(null);
  const [practiceWordIds, setPracticeWordIds] = useState<string[] | null>(null);
  const [lastTargetedMode, setLastTargetedMode] = useState<ExerciseMode | null>(null);

  /** منوی تمرین‌ها به‌جای تمرین باز نمایش داده شود (جابجایی تب‌های اصلی بدون بستن تمرین‌های گرامر) */
  const [exMenuMode, setExMenuMode] = useState(false);
  /** تب فعال VerbPrep (یادگیری/تمرین/افزودن) — بیرون از ExercisesView تا تمرین باز بماند */
  const [wshFree, setWshFree] = useState(false);
  const [vprepTab, setVprepTab] = useState<VPrepTab>('practice');
  /** شمارندهٔ ریست هر تمرین گرامر — با ضربدر، همان تمرین از نو (config) شروع می‌شود */
  const [gramResets, setGramResets] = useState<Record<string, number>>({});
  const [fullExamLive, setFullExamLive] = useState(false);
  // درخواست‌های کاربر ۱۰/۱۲/۴ — مودال‌های جدید
  const [quickReviewOpen, setQuickReviewOpen] = useState(false);
  const [weeklyReportOpen, setWeeklyReportOpen] = useState(false);
  /** intent برای تمرین واژگان فراموش‌شده (درخواست کاربر ۶) */
  const [forgottenWordIds, setForgottenWordIds] = useState<string[] | null>(null);
  /** پنجرهٔ «افزودن واژه» (از پاپ‌آپ ترجمه) باز است؟ — ثانیه‌شمار تمرین در این مدت متوقف می‌ماند */
  /** پاپ‌آپ سراسری ترجمهٔ واژه باز است؟ — ثانیه‌شمار تمرین در این مدت متوقف می‌ماند */
  const [lookupOpen, setLookupOpen] = useState(false);
  const { open: podOpen } = usePod();
  const [addWordOpen, setAddWordOpen] = useState(false);

  /**
   * عملگر یکپارچهٔ اکشن‌های سریع داشبورد (درخواست کاربر ۷/۸/۱۰/۴/۶/۲)
   * نوع‌های پشتیبانی‌شده:
   *   - 'quick-review' → باز کردن مودال مرور ۶۰ ثانیه‌ای
   *   - 'schreiben' / 'hoeren' / 'konnektoren' / 'cloze' / 'art' / 'conj' / 'tense' / 'plural' /
   *     'synant' / 'prod' / 'flash' / 'case' / 'adjdecl' / 'vprep' / 'hoeren_new'
   *     → شروع مستقیم همان تمرین در ExercisesView
   *   - 'oral-exam' → باز کردن SprechenTrainer با mainTab sprechen
   *   - 'forgotten' → باز کردن تمرین مرور فقط با واژه‌های فراموش‌شده
   */
  const handleQuickActionRef = useRef<(action: string) => void>(() => {});
  const handleQuickAction = useCallback((action: string) => {
    handleQuickActionRef.current(action);
  }, []);

  // Active Modals
  useEffect(() => { setKnownWords(state.words); }, [state.words]);
  // پروفایل‌ها لایه‌لایه باز می‌شوند؛ بستن هر لایه به قبلی برمی‌گردد (null = بستن لایهٔ بالا)
  const [wordStack, setWordStack] = useState<Word[]>([]);
  const selectedWord = wordStack[wordStack.length - 1] ?? null;
  const setSelectedWord = useCallback((v: React.SetStateAction<Word | null>) => setWordStack(s => {
    const top = s[s.length - 1] ?? null;
    const next = typeof v === 'function' ? v(top) : v;
    if (next === top) return s;
    if (!next) return s.slice(0, -1);
    return top?.id === next.id ? [...s.slice(0, -1), next] : [...s, next];
  }), []);
  const [pendingDeletion, setPendingDeletion] = useState<{ words: Word[]; kind: 'single' | 'bulk'; source: string } | null>(null);
  const [isDeletionInProgress, setIsDeletionInProgress] = useState(false);
  const deletionLockRef = useRef(false);

  useEffect(() => {
    if (!pendingDeletion) deletionLockRef.current = false;
  }, [pendingDeletion]);
  const [editingWordId, setEditingWordId] = useState<string | null>(null);
  // True while a word is edited from inside an exercise: the exercise stays alive (hidden) and is shown again afterwards
  const [exerciseSuspended, setExerciseSuspended] = useState(false);
  const [exerciseHidden, setExerciseHidden] = useState(false);
  const [exerciseReturnTab, setExerciseReturnTab] = useState<NavTab>('dash');
  // خانوادهٔ واژگان از دل تمرین باز شده؛ برای نمایش چیپ «بازگشت به تمرین»
  const [familyFromExercise, setFamilyFromExercise] = useState(false);

  useEffect(() => {
    if (exerciseSuspended && !editingWordId) {
      setExerciseSuspended(false);
      setCurrentTab(exerciseReturnTab);
      window.scrollTo({ top: 0 });
    }
  }, [exerciseSuspended, editingWordId, exerciseReturnTab]);
  const [isQualityModalOpen, setIsQualityModalOpen] = useState(false);
  const [isWordManagerOpen, setIsWordManagerOpen] = useState(false);
  const [catMgrSignal, setCatMgrSignal] = useState(0);
  const [dupSignal, setDupSignal] = useState(0);
  const [isDuplicateModalOpen, setIsDuplicateModalOpen] = useState(false);
  const [isImageExtractOpen, setIsImageExtractOpen] = useState(false);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'success' | 'error'>('idle');
  useEffect(() => onCloudUserChanged((u: any) => setCloudUser(u)), []);
  // CloudAccountModal enabling flag → App-level (kept simple: modal writes directly)
  const [activeHelpTopic, setActiveHelpTopic] = useState<string | null>(null);

  // Toast
  const [toastMsg, setToastMsg] = useState('');
const [toastIsError, setToastIsError] = useState(false);
  const toastSeqRef = useRef(0); // هر پیام جدید، تایمر بستن پیام قبلی را بی‌اثر می‌کند

  const showToast = useCallback((msg: string, isErr = false) => {
    setToastMsg(msg);
    setToastIsError(isErr);
    const toastId = ++toastSeqRef.current;
    setTimeout(() => {
      if (toastSeqRef.current === toastId) setToastMsg('');
    }, 4000);
  }, []);

  /**
   * عملکرد واقعی handleQuickAction — بعد از showToast تعریف می‌شود چون به آن وابسته است.
   * یک ref به این پیاده‌سازی نگه‌داری می‌شود تا handleQuickAction بدون وابستگی در همان ابتدا تعریف شود.
   */
  handleQuickActionRef.current = (action: string) => {
    if (action === 'quick-review') {
      setQuickReviewOpen(true);
      return;
    }
    if (action === 'forgotten') {
      const now = Date.now();
      const ids = state.words
        .filter(w => w.last && (now - w.last) > 60 * 86400000)
        .sort((a, b) => (b.last || 0) - (a.last || 0))
        .slice(0, 30)
        .map(w => w.id);
      if (ids.length === 0) {
        showToast('هیچ واژهٔ فراموش‌شده‌ای وجود ندارد — عالی!');
        return;
      }
      setForgottenWordIds(ids);
      setPracticeWordIds(ids);
      setExerciseHidden(false);
      setExMenuMode(false);
      setActiveExercise('review');
      return;
    }
    if (action === 'oral-exam') {
      // شروع آزمون شفاهی: رفتن به تب تمرین‌ها و سپس dispatch event برای ExercisesView
      navigateToTab('prac');
      setTimeout(() => {
        const ev = new CustomEvent('wb-start-oral-exam');
        window.dispatchEvent(ev);
      }, 100);
      return;
    }
    // تمرین‌های معمول ExercisesView
    // 'vmc' زیرمد تمرین دوگانه است و مستقیم باز نمی‌شود → همان vmix
    const exMode = (action === 'vmc' ? 'vmix' : action) as ExerciseMode;
    const validModes: ExerciseMode[] = ['flash', 'cloze', 'art', 'conj', 'tense', 'plural', 'synant', 'prod', 'case', 'adjdecl',
      'vprep', 'prepcase', 'konnektoren', 'schreiben', 'schreiben_exam', 'freesent', 'dikt', 'hoeren', 'hoeren_new', 'hoeren_archive',
      'idioms', 'idioms_p', 'konjunktiv', 'passiv', 'trennbar', 'dialog', 'puzzle', 'kpro', 'tstory', 'prepcloze', 'irrverb', 'wsh', ...ADJ_MODES, ...PRAEP_MODES, ...KONN_MODES, ...SATZ_MODES, ...KASUS_MODES];
    // هر تمرینی که در EXERCISE_NAMES تعریف شده (مثل word_family, act, review, daily, n2v, v2n, hard, sent …) هم مجاز است
    if (validModes.includes(exMode) || Object.prototype.hasOwnProperty.call(EXERCISE_NAMES, exMode)) {
      // درخواست کاربر ۹: ترتیب مهم است — اول به تب prac برو، سپس تمرین را باز کن
      // (navigateToTab در شاخه «بدون activeExercise» قبلی، setActiveExercise(null) را صدا می‌زد
      //  که تمرین جدید ما را override می‌کرد)
      navigateToTab('prac');
      setActiveExercise(exMode);
      setExerciseHidden(false);
      setExMenuMode(false); // اگر از تمرین قبلی در حالت منو مانده بودیم، تمرین جدید باید واقعاً باز شود
    } else {
      showToast(`عملیات «${action}» پشتیبانی نمی‌شود.`, true);
    }
  };

  // درخواست کاربر: افزودن دسته‌ای اعضای نبودهٔ خانواده واژگان با هوش مصنوعی (از WordFamiliesView با رویداد wb-add-words می‌رسد)
  useEffect(() => {
    const onAddWords = (e: Event) => {
      const ws = ((e as CustomEvent).detail || []) as Word[];
      if (!Array.isArray(ws) || ws.length === 0) return;
      setState(prev => {
        const fresh = ws.filter(w => w && w.de && !isDuplicateVocabularyEntry(w, prev.words));
        if (fresh.length === 0) return prev;
        return { ...prev, words: [...prev.words, ...fresh.map(w => ({ ...w, added: w.added || Date.now() }))] };
      });
    };
    window.addEventListener('wb-add-words', onAddWords);
    return () => window.removeEventListener('wb-add-words', onAddWords);
  }, []);

  // حذف عضو از خانواده واژگان (از WordFamiliesView با رویداد wb-hide-family-member)
  useEffect(() => {
    const onHide = (e: Event) => {
      const { ids, key } = (e as CustomEvent).detail as { ids: string[]; key: string };
      const target = new Set(ids);
      setState(prev => ({
        ...prev,
        words: prev.words.map(w =>
          target.has(w.id) && !w.famHidden?.includes(key)
            ? { ...w, famHidden: [...(w.famHidden || []), key] }
            : w
        )
      }));
    };
    window.addEventListener('wb-hide-family-member', onHide);
    return () => window.removeEventListener('wb-hide-family-member', onHide);
  }, []);

  // جابه‌جایی/افزودن دستی واژه به یک خانواده (رویداد wb-pin-family)
  useEffect(() => {
    const onPin = (e: Event) => {
      const { id, root } = (e as CustomEvent).detail as { id: string; root: string };
      setState(prev => ({
        ...prev,
        words: prev.words.map(w => (w.id === id ? { ...w, famPin: root, famPinAt: Date.now() } : w))
      }));
    };
    window.addEventListener('wb-pin-family', onPin);
    return () => window.removeEventListener('wb-pin-family', onPin);
  }, []);
  const [familyPickWord, setFamilyPickWord] = useState<Word | null>(null);
  useEffect(() => {
    const onPick = (e: Event) => setFamilyPickWord((e as CustomEvent).detail as Word);
    window.addEventListener('wb-pick-family', onPick);
    return () => window.removeEventListener('wb-pick-family', onPick);
  }, []);

  // Sync state to localStorage on state changes
  useEffect(() => {
    if (!saveState(state)) {
      showToast(getLastSaveError() || 'ذخیرهٔ خودکار ناموفق بود — حافظهٔ مرورگر پر است یا مرورگر ذخیره را مسدود کرده. همین حالا از تنظیمات ← پشتیبان‌گیری خروجی بگیر.', true);
    }
  }, [state]);

  // خطاهای ذخیره‌سازی بقیهٔ داده‌ها (تمرین‌های ذخیره‌شده، ابر، IndexedDB) — دیگر بی‌صدا نیستند
  useEffect(() => {
    const onErr = (e: Event) => showToast(String((e as CustomEvent).detail || 'ذخیره‌سازی با مشکل روبه‌رو شد.'), true);
    window.addEventListener(STORAGE_ERROR_EVENT, onErr);
    return () => window.removeEventListener(STORAGE_ERROR_EVENT, onErr);
  }, [showToast]);

  // مقیاس کلی فونت (تنظیمات ← اندازهٔ فونت) — فقط متغیر --fs-scale را عوض می‌کند
  useEffect(() => {
    const pct = Math.min(140, Math.max(85, Number(state.set.fontScale) || 100));
    document.documentElement.style.setProperty('--fs-scale', String(pct / 100));
  }, [state.set.fontScale]);

  // Sync and directly enforce theme independent of mobile OS
  useEffect(() => {
    const t0 = state.set.theme || 'light';
    // تم‌های فقط‌تیره (مثل OLED) حتی در حالت «روشن» تیره نمایش داده می‌شوند؛ مقدار ذخیره‌شدهٔ حالت تغییر نمی‌کند
    const t = (t0 === 'light' && isDarkOnlyPalette(state.set.palette)) ? 'dark' : t0;
    document.documentElement.dataset.theme = t;
    document.documentElement.setAttribute('data-theme', t);
    document.body.setAttribute('data-theme', t);
    document.documentElement.style.setProperty('color-scheme', t);
    document.body.style.setProperty('color-scheme', t);

    let meta = document.querySelector('meta[name="color-scheme"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'color-scheme');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', t === 'green' ? 'dark' : t);
    
    if (t === 'dark' || t === 'green') {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
    }
    document.body.classList.toggle('green-tint', t === 'green');
    applyPalette(state.set.palette, t === 'dark' || t === 'green');
  }, [state.set.theme, state.set.palette]);

  const [searchOpen, setSearchOpen] = useState(false);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  useEffect(() => setSearchOpen(false), [currentTab]);
  const openShadowing = () => handleTreeGo({ tab: 'prac', main: 'shadowing' });

  // Handle Tab Navigation with bugfix for Request #5
  const navigateToTab = (tab: NavTab) => {
    if (tab === 'io') { setOverlay({ kind: 'io' }); return; }
    setMenuOpen(false);
    setSearchOpen(false);
    setFamilyFromExercise(false);
    forwardRef.current = [];
    if (tab !== currentTab || activeExercise) {
      setHistoryStack(prev => [...prev.slice(-25), currentTab]);
    }
    // Closing the word edit form when leaving the vocabulary tab
    if (editingWordId && tab !== 'lib') {
      setEditingWordId(null);
    }
    setExerciseSuspended(false);
    setIsQualityModalOpen(false);
    setIsWordManagerOpen(false);
    setIsDuplicateModalOpen(false);

    if (activeExercise) {
      // Keep the running exercise alive: hide it instead of destroying it.
      // Leaving the exercise happens only through the exercise's own exit action.
      setExerciseHidden(tab !== 'prac');
      setCurrentTab(tab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setExerciseHidden(false);
    setCurrentTab(tab);
    setActiveExercise(null);
    setPracticeWordIds(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBack = () => {
    if (overlay) { setOverlay(null); return; }
    if (menuOpen) { closeMenu(); return; }
    // Word edit form opened from the quality control list: close it and show the list again
    if (editingWordId && (isQualityModalOpen || isDuplicateModalOpen)) {
      setEditingWordId(null);
      return;
    }
    // If modal is open, close modal first
    if (selectedWord) {
      setSelectedWord(null);
      return;
    }
    if (isQualityModalOpen) {
      setIsQualityModalOpen(false);
      return;
    }
    if (isWordManagerOpen) {
      setIsWordManagerOpen(false);
      return;
    }
    if (isDuplicateModalOpen) {
      setIsDuplicateModalOpen(false);
      return;
    }
    if (isImageExtractOpen) {
      setIsImageExtractOpen(false);
      return;
    }
    if (isAboutModalOpen) {
      setIsAboutModalOpen(false);
      return;
    }
    if (activeHelpTopic) {
      setActiveHelpTopic(null);
      return;
    }

    // Editing a word that was opened from an exercise: close the form and go back to the exercise
    if (exerciseSuspended) {
      setEditingWordId(null);
      return;
    }

    // If inside exercise, exit exercise
    if (activeExercise) {
      setActiveExercise(null);
      setPracticeWordIds(null);
      return;
    }

    // Otherwise navigate back in stack
    if (historyStack.length > 0) {
      const prev = historyStack[historyStack.length - 1];
      setHistoryStack(historyStack.slice(0, -1));
      setCurrentTab(prev);
      if (editingWordId) setEditingWordId(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };
// سوایپ: راست = یک صفحه برگشت، چپ = جلو
const forwardRef = useRef<{ from: NavTab; to: NavTab }[]>([]);

const goToTabFromSwipe = (tab: NavTab) => {
  setExerciseHidden(!!activeExercise && tab !== 'prac');
  setCurrentTab(tab);
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

const handleSwipe = (dir: SwipeDir) => {
  if (dir === 'forward') {
    const step = forwardRef.current[forwardRef.current.length - 1];
    // فقط وقتی هنوز همان‌جایی هستیم که برگشت ما را آورده و پنجره‌ای باز نیست
    if (!step || step.from !== currentTab || document.querySelector('[aria-modal="true"]')) return;
    forwardRef.current.pop();
    setHistoryStack(prev => [...prev.slice(-25), currentTab]);
    goToTabFromSwipe(step.to);
    return;
  }
  if (pendingDeletion) { setPendingDeletion(null); return; }
  if (menuOpen && !overlay) { closeMenu(); return; }
  if (pressBack()) return;
  if (overlay || exerciseSuspended) { handleBack(); return; }
  if (editingWordId) { setEditingWordId(null); return; }
  if (activeExercise && !exerciseHidden && !exMenuMode) { handleSelectExercise(null); return; }

  const prev = historyStack[historyStack.length - 1] ?? (currentTab !== rootTab ? rootTab : undefined);
  if (!prev) return;
  setHistoryStack(historyStack.slice(0, -1));
  if (prev !== currentTab) forwardRef.current.push({ from: prev, to: currentTab });
  goToTabFromSwipe(prev);
};

useSwipeNav(handleSwipe, !isDeletionInProgress);

  const handleToggleTheme = () => {
    // cycle: light → dark → green (night reading) → light
    const nextTheme: 'light' | 'dark' | 'green' =
      state.set.theme === 'light' ? 'dark' :
      state.set.theme === 'dark' ? 'green' : 'light';
    setState(prev => ({
      ...prev,
      set: { ...prev.set, theme: nextTheme }
    }));
  };

  /** مسیر یکدست باز/بستن تمرین‌ها: ضربدرِ تمرین گرامر همان تمرین را ریست می‌کند (فقط ضربدر بسته می‌بندد) */
  const handleSelectExercise = (mode: ExerciseMode | null) => {
    if (mode === 'fullexam') setFullExamLive(true);
    if (mode === null && activeExercise === 'fullexam') setFullExamLive(false);
    if (mode === null && activeExercise && GRAM_SELF_MODES.includes(activeExercise)) {
      setGramResets(prev => ({ ...prev, [activeExercise]: (prev[activeExercise] || 0) + 1 }));
    }
    setExMenuMode(false);
    setExerciseHidden(false);
    setActiveExercise(mode);
    if (mode === null) setPracticeWordIds(null);
  };
  
  /** باز کردن «تمرین‌ها»؛ در نمای کاشی، صفحهٔ فلش‌کارت فقط از جعبهٔ لایتنر باز می‌شود */
  const openPractice = () => {
    let last: string | null = 'flash';
    try { last = sessionStorage.getItem('wb_main_tab') || 'flash'; } catch { /* ignore */ }
    if (tiles && last === 'flash') handleTreeGo({ tab: 'prac', main: 'wortschatz' });
    else navigateToTab('prac');
  };

  /** کلیک در منوی درختی دسکتاپ — از همان مسیرهای ناوبری خود برنامه استفاده می‌کند */
  const handleTreeGo = (a: NavAction) => {
    if (a.tab === 'pod' || a.tab === 'video') { navigateToTab(a.tab); return; }
    if (a.tab === 'set') { setSettingsSection((a.sub || 'home') as typeof settingsSection); navigateToTab('set'); return; }
    if (a.tab === 'dash' || a.tab === 'lib') {
      navigateToTab(a.tab);
      if (a.sub) navSend(a.tab, a.sub);
      return;
    }
    if (a.main) {
      try { sessionStorage.setItem('wb_main_tab', a.main); } catch { /* ignore */ }
    }
    navigateToTab('prac');
    if (a.main) navSend('prac', a.main);
    const mode = a.mode;
    if (mode) {
      if (a.vTab) setVprepTab(a.vTab);
      if (activeExercise && activeExercise !== mode) {
        // تمرین قبلی تازه بسته می‌شود تا حالتش به تمرین جدید نشت نکند
        setActiveExercise(null);
        setPracticeWordIds(null);
        window.setTimeout(() => handleSelectExercise(mode), 0);
      } else {
        handleSelectExercise(mode);
      }
      return;
    }
    // فهرست/زیربخش خواسته شده: تمرین باز بسته نمی‌شود، فقط منو نشان داده می‌شود
    if (activeExercise) setExMenuMode(true);
    if (a.channel && a.value) navSend(a.channel, a.value);
  };

  const handleSaveAndExit = () => {
    saveState(state);
    showToast('همه اطلاعات با موفقیت ذخیره شد. می‌توانید با آسودگی خارج شوید.');
  };

  // Add / Edit Word. Duplicate checks here are a final guard in addition to the form-level check.
  const handleSaveWord = (wordData: Partial<Word>, isEdit: boolean) => {
    if (!isEdit && isDuplicateVocabularyEntry(wordData, state.words)) {
      showToast('این واژه قبلاً در کتابخانه وجود دارد؛ واژهٔ تکراری ذخیره نشد.', true);
      return;
    }

    // Phase 3: build the new word up front so its profile can be opened after save
    const newWord = isEdit ? null : (norm({ ...wordData, added: Date.now() }) as Word);

    setState(prev => {
      // Recheck against the latest state immediately before insertion to avoid stale-state duplicates.
      if (!isEdit && isDuplicateVocabularyEntry(wordData, prev.words)) {
        return prev;
      }

      const nextWords = [...prev.words];
      if (isEdit && editingWordId) {
        const idx = nextWords.findIndex(w => w.id === editingWordId);
        if (idx >= 0) {
          const old = nextWords[idx];
          nextWords[idx] = norm({
            ...old,
            ...wordData,
            id: old.id
          }) as Word;
        }
      } else {
        if (newWord) nextWords.push(newWord);
      }
      return { ...prev, words: nextWords };
    });
// حذف تصویر در فرم ویرایش باید از IndexedDB هم پاک شود، وگرنه بعد از باز کردن دوباره برمی‌گردد
    if (isEdit && editingWordId && wordData.img === '') void imgDel(editingWordId);
showToast(isEdit ? 'تغییرات واژه ذخیره شد.' : 'واژه با موفقیت به کتابخانه افزوده شد.');
    // Phase 3: after adding or editing a word, open its profile; closing it returns to the vocabulary view
    if (newWord) {
      setSelectedWord(newWord);
      // Pre-warm cloud TTS for the new word in the background (no user wait)
      if (getTtsWorkerBase()) {
        const texts = [stripHeadAnnotation(fullWord(newWord)), newWord.ex, newWord.ex2].filter(Boolean) as string[];
        void Promise.all(texts.map(t => fetch(`https://${getTtsWorkerBase()!.replace(/^https?:\/\//, '')}/?lang=de&text=${encodeURIComponent(t)}`).catch(() => null)));
      }
    } else if (isEdit) {
      const updated = state.words.find(w => w.id === editingWordId);
      if (updated) {
        const merged = norm({ ...updated, ...wordData, id: updated.id }) as Word;
        setSelectedWord(merged);
        // Pre-warm cloud TTS for edited words too (only what is missing)
        if (getTtsWorkerBase()) {
          const texts = [stripHeadAnnotation(fullWord(merged)), merged.ex, merged.ex2].filter(Boolean) as string[];
          void Promise.all(texts.map(t => fetch(`https://${getTtsWorkerBase()!.replace(/^https?:\/\//, '')}/?lang=de&text=${encodeURIComponent(t)}`).catch(() => null)));
        }
      }
    }
    setEditingWordId(null);
  };

  // Quick add from exercises (e.g. Lesen): adds a word without leaving the exercise. Returns true on success.
  const handleQuickAddWord = (data: Partial<Word>): boolean => {
    if (!data.de) return false;
    if (isDuplicateVocabularyEntry(data, state.words)) { showToast('این واژه قبلاً در کتابخانه وجود دارد.', true); return false; }
    const nw = norm({ ...data, added: Date.now() }) as Word;
    setState(prev => ({ ...prev, words: [...prev.words, nw] }));
    showToast('واژه به کتابخانه افزوده شد.');
    return true;
  };

  /** افزودن دسته‌ایِ واژه‌ها (ردیاب پوشش واژگان): بدون تکراری، یک‌جا، و دسته به «دسته‌های فعال» اضافه می‌شود تا در تمرین‌ها دیده شود */
  const handleAddWords = (list: Partial<Word>[]): number => {
    const pool: Word[] = [...state.words];
    const fresh: Word[] = [];
    list.forEach(d => {
      if (!d || !d.de || isDuplicateVocabularyEntry(d, pool)) return;
      const w = applyGermanQuality(norm({ ...d, added: Date.now() }) as Word);
      fresh.push(w); pool.push(w);
    });
    if (fresh.length === 0) { showToast('همهٔ این واژه‌ها از قبل در کتابخانه هستند.', true); return 0; }
    setStateRaw(prev => {
      const ac = prev.set.activeCats;
      const cats = Array.from(new Set(fresh.map(w => w.cat).filter(Boolean))) as string[];
      const set = ac && ac.length > 0 && cats.some(c => !ac.includes(c)) ? { ...prev.set, activeCats: [...ac, ...cats.filter(c => !ac.includes(c))] } : prev.set;
      return { ...prev, set, words: [...prev.words, ...fresh] };
    });
    showToast(`${fresh.length} واژه به کتابخانه اضافه شد.`);
    return fresh.length;
  };

  /** واژه‌های انتخابی از ویدیو: همان افزودن دسته‌ای، بدون Partizip تکراری */
  const addVideoRef = useRef<(l: Partial<Word>[]) => void>(() => {});
  addVideoRef.current = list => {
    const fresh = list.filter(w => classifyAdd(w, state.words).kind !== 'partizip');
    if (fresh.length) handleAddWords(fresh);
    else showToast('همهٔ این واژه‌ها از قبل در کتابخانه هستند.', true);
  };
  useEffect(() => {
    const f = (e: Event) => addVideoRef.current((e as CustomEvent<Partial<Word>[]>).detail);
    window.addEventListener('wb-add-video-words', f);
    return () => window.removeEventListener('wb-add-video-words', f);
  }, []);

  // Centralized deletion request: no record is removed until the user confirms.
  const handleDeleteWord = (word: Word) => {
    const current = state.words.find(w => w.id === word.id);
    if (!current) {
      showToast('این واژه دیگر در کتابخانه وجود ندارد.', true);
      return;
    }
    setPendingDeletion({ words: [current], kind: 'single', source: 'واژه' });
  };

  const handleBatchDeleteWords = (wordIds: string[], source = 'مدیریت گروهی') => {
    const ids = new Set(wordIds);
    const selected = state.words.filter(w => ids.has(w.id));
    if (selected.length === 0) return;
    setPendingDeletion({ words: selected, kind: 'bulk', source });
  };

  // تکمیل گروهی (نیمه/کامل) — امن: فقط فیلدهای «خالی» پر می‌شوند، دسته/id/de/آمار یادگیری هرگز تغییر نمی‌کنند،
  // هر نتیجهٔ AI فقط به واژهٔ هم‌نام خودش وصل می‌شود، و هر دسته بلافاصله ذخیره می‌شود (قطع شدن وسط کار چیزی خراب نمی‌کند).
  const enrichBusyRef = useRef(false);
  const runBatchEnrich = async (wordIds: string[], depth: 'full' | 'mid') => {
    if (enrichBusyRef.current) { showToast('یک تکمیل گروهی در حال اجراست؛ صبر کن تمام شود.', true); return; }
    const idSet = new Set(wordIds);
    const selectedWords = state.words.filter(w => idSet.has(w.id) && (depth !== 'mid' || !isMidFilled(w)));
    if (selectedWords.length === 0) return;
    enrichBusyRef.current = true;

    // نسخهٔ پشتیبان سبک (بدون عکس) از واژه‌های انتخابی، پیش از شروع
    try {
      localStorage.setItem('wort.preEnrichBackup', JSON.stringify({ t: Date.now(), words: selectedWords.map(w => ({ ...w, img: '' })) }));
    } catch { /* best-effort */ }

    const bare = (x: string) => stripHeadAnnotation(x || '').replace(/^sich\s+/i, '').replace(/^(der|die|das)\s+/i, '').trim().toLocaleLowerCase('de');
    const total = selectedWords.length;
    const label = depth === 'full' ? 'تکمیل کامل' : 'تکمیل نیمه';
    const chunkSize = 10;
    let totalUpdated = 0;
    let firstErr = '';

    try {
      for (let i = 0; i < total; i += chunkSize) {
        const chunk = selectedWords.slice(i, i + chunkSize);
        showToast(`در حال ${label} (${Math.min(i + chunkSize, total)} از ${total} واژه)…`);
        const { ws, errs } = await processBatchWordsWithGemini(
          chunk.map(w => stripHeadAnnotation(w.de).trim()),
          state.words, undefined, () => {}, depth, true // true = ویکی‌واژه
        );
        if (!firstErr && errs.length) firstErr = errs[0];

        // هر نتیجه فقط به نزدیک‌ترین واژهٔ هم‌نام (فاصلهٔ ≤ ۲) در همین دسته وصل می‌شود
        const free = new Set(chunk.map(w => w.id));
        const updates = new Map<string, Word>();
        for (const got of ws) {
          let best: Word | null = null; let bd = 99;
          for (const w of chunk) {
            if (!free.has(w.id)) continue;
            const d = levDist(bare(got.de), bare(w.de));
            if (d < bd) { bd = d; best = w; }
          }
          if (best && bd <= 2) { updates.set(best.id, got); free.delete(best.id); }
        }
        if (updates.size > 0) {
          totalUpdated += updates.size;
          setState(prev => ({
            ...prev,
            words: prev.words.map(w => {
              const got = updates.get(w.id);
              if (!got) return w;
              const m = mergeCompletion(w, got, depth);
              return { ...keepAuxFromWikt(m, got), id: w.id, de: w.de, cat: w.cat }; // دسته و هویت واژه هرگز عوض نمی‌شود
            })
          }));
        }
      }
      if (totalUpdated === 0) showToast(firstErr || `${label}: هیچ واژه‌ای تغییر نکرد.`, true);
      else showToast(`${totalUpdated} از ${total} واژه با موفقیت ${label} شدند.${totalUpdated < total ? ' بقیه بدون تغییر ماندند.' : ''}`);
    } catch (e: any) {
      showToast((totalUpdated ? `${totalUpdated} واژه تکمیل شد؛ ` : '') + (e?.message || 'خطا در ارتباط با هوش مصنوعی.'), true);
    } finally {
      enrichBusyRef.current = false;
    }
  };

  const handleBatchFullProcess = (wordIds: string[]) => runBatchEnrich(wordIds, 'full');
  const handleBatchMidProcess = (wordIds: string[]) => runBatchEnrich(wordIds, 'mid');
  
  const confirmPendingDeletion = () => {
    if (!pendingDeletion || deletionLockRef.current) return;
    deletionLockRef.current = true;
    setIsDeletionInProgress(true);
    const ids = new Set(pendingDeletion.words.map(w => w.id));
    const count = ids.size;
    setState(prev => ({ ...prev, words: prev.words.filter(w => !ids.has(w.id)) }));
    setSelectedWord(prev => (prev && ids.has(prev.id) ? null : prev));
    setEditingWordId(prev => (prev && ids.has(prev) ? null : prev));
    setPendingDeletion(null);
    setIsDeletionInProgress(false);
    showToast(count === 1
      ? `واژهٔ «${pendingDeletion.words[0].de}» حذف شد.`
      : `${count} واژه با موفقیت حذف شدند.`);
  };

  const handleEditWord = (word: Word) => {
    setWordStack([]);
    setEditingWordId(word.id);
    if (isQualityModalOpen || isDuplicateModalOpen) {
      // Opened from the quality control / duplicate list (which stays open, hidden, behind the form)
      setCurrentTab('lib');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (activeExercise) {
      // Opened from inside an exercise: keep the exercise alive (hidden) so it can be resumed afterwards
      setExerciseReturnTab(currentTab);
      setExerciseSuspended(true);
      setCurrentTab('lib');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    // Keep a route back to the previous context.
    if (currentTab !== 'lib') {
      setHistoryStack(prev => [...prev.slice(-25), currentTab]);
    }
    setCurrentTab('lib');
    setActiveExercise(null);
    setPracticeWordIds(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Word Image Change — قبل از ذخیره فشرده می‌شود تا هم زیر سقف norm() بماند هم localStorage را پر نکند (باگ «عکس ذخیره نمیشه»)
  // تکمیل درجای واژه (نیمه/کامل) پشت فلش‌کارت — واژهٔ ادغام‌شده جایگزین می‌شود
  const handleCompleteWord = (updated: Word) => {
    setState(prev => ({ ...prev, words: prev.words.map(w => (w.id === updated.id ? updated : w)) }));
    if (selectedWord?.id === updated.id) setSelectedWord(updated);
  };

  const handleImageChange = (word: Word, newImg: string) => {
    if (!newImg) {
      setState(prev => ({
        ...prev,
        words: prev.words.map(w => (w.id === word.id ? { ...w, img: '' } : w))
      }));
      if (selectedWord?.id === word.id) {
        setSelectedWord(prev => (prev ? { ...prev, img: '' } : null));
      }
      void imgDel(word.id); // کلید عکس از IndexedDB هم پاک می‌شود
      showToast('تصویر واژه حذف شد.');
      return;
    }
    showToast('در حال آماده‌سازی تصویر…');
    void shrinkImageForStorage(newImg).then(finalImg => {
      setState(prev => ({
        ...prev,
        words: prev.words.map(w => (w.id === word.id ? { ...w, img: finalImg } : w))
      }));
      if (selectedWord?.id === word.id) {
        setSelectedWord(prev => (prev ? { ...prev, img: finalImg } : null));
      }
      showToast(finalImg.length !== newImg.length
        ? 'تصویر واژه فشرده و ذخیره شد.'
        : 'تصویر واژه به‌روز شد.');
    });
  };

  // فاز ۱: تغییر وضعیت/رجیستر/خوشهٔ مترادف از کارت وضعیت در پروفایل واژه
  const handlePatchWord = (word: Word, patch: Partial<Word>) => {
    setState(prev => ({
      ...prev,
      words: prev.words.map(w => (w.id === word.id ? { ...w, ...patch } : w))
    }));
    if (selectedWord?.id === word.id) {
      setSelectedWord(prev => (prev ? { ...prev, ...patch } : null));
    }
    if ('status' in patch) {
      showToast(`سطح تسلط واژه روی «${patch.status === 'aktiv' ? 'فعال' : patch.status === 'passiv' ? 'دریافتی' : 'کاندید فعال‌سازی'}» تنظیم شد.`);
    } else if ('register' in patch) {
      showToast('رجیستر واژه ذخیره شد.');
    } else if ('synCluster' in patch) {
      showToast('خوشهٔ مترادف ذخیره شد.');
    }
  };

  // درخواست کاربر: آیکن «خانواده واژگان» در فلش‌کارت و پروفایل واژه → باز کردن برگهٔ خانوادهٔ همان واژه
  // خروجی true یعنی خانواده پیدا شد و باز شد (فراخواننده می‌تواند پروفایل خودش را ببندد)
  const handleOpenWordFamily = (word: Word): boolean => {
    const fam = wordFamilyOf(word, state.words);
    if (!fam) {
      setFamilyPickWord(word); // خانواده ندارد → انتخاب دستی
      return false;
    }
    try { sessionStorage.setItem('wb_open_family', fam.id); } catch { /* ignore */ }
    setWordStack([]);
    navigateToTab('lib');
    setFamilyFromExercise(!!activeExercise);
    setTimeout(() => window.dispatchEvent(new CustomEvent('wb-open-family', { detail: fam.id })), 0);
    return true;
  };

  // Category Operations
  const handleRenameCategory = (oldCat: string, newCat: string) => {
    setState(prev => ({
      ...prev,
      words: prev.words.map(w => (w.cat === oldCat ? { ...w, cat: newCat } : w))
    }));
    showToast(`نام دسته به «${newCat}» تغییر یافت.`);
  };

  const handleDeleteCategory = (cat: string) => {
    setState(prev => ({
      ...prev,
      words: prev.words.map(w => (w.cat === cat ? { ...w, cat: '' } : w))
    }));
    showToast(`دستهٔ «${cat}» حذف شد و واژه‌های آن بدون دسته شدند.`);
  };

  // Batch operations from WordManagerModal
  useEffect(() => {
    const onVip = (e: Event) => {
      const { ids, vip } = (e as CustomEvent<{ ids: string[]; vip: boolean }>).detail;
      const set = new Set(ids);
      setState(prev => {
        let room = VIP_MAX - prev.words.filter(w => w.vip).length;
        let full = false;
        const words = prev.words.map(w => {
          if (!set.has(w.id) || !!w.vip === vip) return w;
          if (vip && room <= 0) { full = true; return w; }
          room--;
          return { ...w, vip, vipDirs: undefined };
        });
        if (full) setTimeout(() => showToast(`سقف ${VIP_MAX} واژهٔ حیاتی پر است؛ اول ستارهٔ چند واژه را بردارید.`, true), 0);
        return { ...prev, words };
      });
    };
    window.addEventListener(VIP_EVENT, onVip);
    return () => window.removeEventListener(VIP_EVENT, onVip);
  }, []);

  const handleBatchMoveWords = (wordIds: string[], targetCat: string) => {
    const idSet = new Set(wordIds);
    setState(prev => ({
      ...prev,
      words: prev.words.map(w => (idSet.has(w.id) ? { ...w, cat: targetCat } : w))
    }));
    showToast(`${wordIds.length} واژه به دستهٔ «${targetCat || 'بدون دسته'}» منتقل شدند.`);
  };

  const handleMergeWords = (canonicalId: string, mergedData: Partial<Word>, removedIds: string[]) => {
    const removedSet = new Set(removedIds);
    setState(prev => {
      const updatedWords = prev.words
        .filter(w => !removedSet.has(w.id))
        .map(w => {
          if (w.id === canonicalId) {
            return norm({ ...w, ...mergedData, id: canonicalId }) as Word;
          }
          return w;
        });

      // Safely remap review history from deleted IDs to the canonical ID
      const updatedHist = prev.hist.map(h => {
        if (removedSet.has(h.id)) {
          return { ...h, id: canonicalId };
        }
        return h;
      });

      return {
        ...prev,
        words: updatedWords,
        hist: updatedHist
      };
    });
    showToast('ادغام واژگان با موفقیت انجام شد.');
  };

  // Quality Control operations
  const qualityIssueCount = state.words.filter(w => !(extData.ok || {})[w.id] && auditWord(w).length > 0).length;

  const handleIgnoreQualityWord = (wordId: string) => {
    const updated = { ...extData, ok: { ...(extData.ok || {}), [wordId]: 1 } };
    setExtData(updated);
    saveExtData(updated);
    showToast('واژه نادیده گرفته شد.');
  };

  // Record practice result
  const handleRecordResult = (
    item: Word | CaseQuestion,
    mode: string,
    grade: number,
    isRetry: boolean,
    source?: 'daily'
  ) => {
    const isWord = !('cs' in item);
    // درخواست کاربر: تمرین صرف صفت (adjdecl) مستقل از هدف روزانه است — شمارندهٔ روزانه
    // (n/r و sn/sr) و پنجرهٔ اخیر (recordRecent) برای این مود به‌روز نمی‌شود تا آمار روزانه
    // تحت تأثیر تمرین گرامر صرف صفت قرار نگیرد. سایر تمرین‌ها مانند قبل رفتار می‌کنند.
    const isAdjDecl = mode === 'adjdecl';
    // رویداد برای چالش روزانه: درست/غلط، جدید بودن و ضعیف بودن واژه (پیش از اعمال نتیجه)
    const questWord = isWord ? state.words.find(x => x.id === item.id) : undefined;
    const questEvent = {
      ok: grade > 0,
      isNew: !!questWord && !questWord.last,
      wasWeak: !!questWord && !!questWord.last && (isWeakWord(questWord) || isLeechWord(questWord, state.set.leechN || 4))
    };
    setState(prev => {
      const nextWords = [...prev.words];
      let nextDaily = prev.daily.d === today()
        ? { ...prev.daily }
        : { d: today(), n: 0, r: 0, sn: 0, sr: 0 };

      if (isWord) {
        const w = item as Word;
        const targetIdx = nextWords.findIndex(x => x.id === w.id);
        if (targetIdx >= 0) {
          const clone = { ...nextWords[targetIdx] };
          const isFirstTime = sched(clone, grade, prev.set.ivlMod || 1.0, prev.set.leechN || 4);
          // واژهٔ حیاتی: تا هر دو جهت درست جواب داده نشده، فاصله از ۱ روز بیشتر نمی‌شود
          const vipDir = (item as any).vipDir as string | undefined;
          if (clone.vip) {
            if (grade === 0) clone.vipDirs = '';
            else if (grade >= 2 && vipDir && !(clone.vipDirs || '').includes(vipDir)) clone.vipDirs = (clone.vipDirs || '') + vipDir;
            if (vipDir && (clone.vipDirs || '').length < 4 && clone.stage === 0) { clone.ivl = 1; clone.due = dayStart(1); }
          }
          // فاز ۵: ثبت پاسخ در پنجرهٔ اخیر + زنجیرهٔ موفقیت — پایهٔ خروج علمی از لیست واژهٔ سخت (🩸)
          // درخواست کاربر: برای adjdecl این فراخوانی skip می‌شود تا مستقل از هدف روزانه باشد
          if (!isAdjDecl) recordRecent(clone, grade > 0);
          // فاز ۲: آمار دوگانهٔ تسلط (تولیدی/شناختی) — از نتیجهٔ تمرین؛ ارتقای دریافتی → کاندید
          const ok = grade > 0;
          // وضعیت آمادگی «قبل از» اعمال نتیجه — برای تشخیص لحظهٔ گذار (toast فقط یک‌بار می‌آید)
          const prePatch = { status: clone.status, rOk: clone.rOk, rStreak: clone.rStreak, pOk: clone.pOk, pStreak: clone.pStreak };
          const modePatch = applyModeResult(clone, mode, ok);
          Object.assign(clone, modePatch);
          // فاز ۲: دریافتی که تازه واجد شرایط ارتقا به کاندید شد
          const promoNow = ok && !promotionReady(prePatch) && promotionReady(clone);
          // فاز ۳: کاندید که تازه واجد شرایط فعال‌سازی شد (۳ تولید پیاپی درست)
          const actNow = ok && !activationReady(prePatch) && activationReady(clone);
          nextWords[targetIdx] = clone;

          if (!isRetry && !isAdjDecl) {
            if (isFirstTime) nextDaily.n = (nextDaily.n || 0) + 1;
            else nextDaily.r = (nextDaily.r || 0) + 1;
            // لغت جدید امروز: «اولین بار دیده شدن» واژه در هر تمرینی. قبلاً sn فقط در جلسهٔ روزانه شمرده می‌شد؛
            // ولی واژه‌ای که اول در تمرین دیگری (مثلاً cloze/prod) دیده می‌شد از استخر «جدید» جلسه بیرون می‌رفت
            // و حلقهٔ «لغت جدید» داشبورد برای همیشه ۰٪ می‌ماند.
            if (isFirstTime) nextDaily.sn = (nextDaily.sn || 0) + 1;
            // مرور: فقط پیشرفت فلش‌کارت‌ها/جلسهٔ روزانه/مرور سررسیدها (source === 'daily') به حلقهٔ مرور می‌رود؛
            // تمرین‌های دیگر فقط شمارندهٔ سراسری r و نمودار فعالیت را پر می‌کنند.
            else if (source === 'daily') nextDaily.sr = (nextDaily.sr || 0) + 1;
          }

          if (promoNow) {
            setTimeout(() => {
              showToast(`🎉 «${fullWord(clone)}» ۳ بار پیاپی در تشخیص درست بود — در پروفایلش می‌توانی به «کاندید فعال‌سازی» ارتقایش بدهی.`);
            }, 50);
          }

          if (actNow) {
            setTimeout(() => {
              showToast(`🎉 «${fullWord(clone)}» ۳ بار پیاپی در تولید درست بود — در پروفایلش می‌توانی به «فعال» ارتقایش بدهی.`);
            }, 50);
          }
        }
      }

      const nextHist = [
        ...prev.hist,
        {
          id: item.id,
          t: Date.now(),
          type: mode,
          exp: isWord ? fullWord(item as Word) : (item as CaseQuestion).ans,
          ok: grade > 0 ? 1 : 0
        }
      ];
      if (nextHist.length > 5000) nextHist.splice(0, nextHist.length - 5000);

      return {
        ...prev,
        words: nextWords,
        hist: nextHist,
        daily: nextDaily
      };
    });

    // درخواست کاربر ۲/۸: ثبت تمرین در tracker + پیشرفت چالش روزانه
    // درخواست کاربر ۴: فقط تمرین‌های مرتبط با نوع چالش پیشرفت می‌دهند
    if (!isRetry) {
      recordPractice(1);
      advanceDailyQuest(1, mode, questEvent);
    }
  };

  // Import operations
  const handleImportWords = (newWords: Word[], overwrite: boolean) => {
    let added = 0;
    let updated = 0;

    setState(prev => {
      const existing = [...prev.words];
      const normDe = (s: string) => (s || '').trim().toLowerCase();
      const normFull = (w: Word) => (w.art ? `${w.art.toLowerCase()} ${normDe(w.de)}` : normDe(w.de));

      newWords.forEach(w => {
        if (!w || !w.de) return;
        let idx = existing.findIndex(x => x.id === w.id);
        if (idx < 0) idx = existing.findIndex(x => normFull(x) === normFull(w));
        if (idx < 0) idx = existing.findIndex(x => normDe(x.de) === normDe(w.de));

        if (idx < 0) {
          existing.push(w);
          added++;
        } else if (overwrite) {
          // safe merge: identity, category and learning progress stay; empty values never erase data
          existing[idx] = mergeWordUpdate(existing[idx], w);
          updated++;
        }
      });

      return { ...prev, words: existing };
    });

    if (overwrite && updated > 0) {
      showToast(`${added} واژه افزوده شد و ${updated} واژه بازنویسی شد.`);
    } else {
      showToast(`${added} واژه با موفقیت به کتابخانه افزوده شد.`);
    }
  };

  /** Applies a reviewed import plan: new words + per-entry update/keep decisions (one atomic state change). */
  const handleApplyImportPlan = (fresh: Word[], decisions: ImportDecision[], updateCategory = false) => {
    const current = state.words;
    const preview = applyImportPlan(current, fresh, decisions, { updateCategory });
    setState(prev => {
      const r = applyImportPlan(prev.words, fresh, decisions, { updateCategory });
      return { ...prev, words: r.words };
    });
    const parts: string[] = [];
    if (preview.added) parts.push(`${preview.added} واژهٔ جدید افزوده شد`);
    if (preview.updated) parts.push(`${preview.updated} واژه به‌روزرسانی شد`);
    if (preview.skipped) parts.push(`${preview.skipped} واژه بدون تغییر ماند`);
    showToast(parts.length ? parts.join('، ') + '.' : 'تغییری اعمال نشد.');
  };

  /** Updates ONE existing word with imported data (single-word JSON import). */
  const handleUpdateExistingWord = (id: string, incoming: Word, updateCategory = false) => {
    if (!state.words.some(w => w.id === id)) {
      showToast('این واژه دیگر در کتابخانه وجود ندارد.', true);
      return;
    }
    setState(prev => ({
      ...prev,
      words: prev.words.map(w => (w.id === id ? mergeWordUpdate(w, incoming, { updateCategory }) : w))
    }));
    showToast('واژهٔ موجود به‌روزرسانی شد (شناسه، دسته و پیشرفت یادگیری حفظ شد).');
  };

  const handleRestoreBackup = (backupState: AppState) => {
    setState(backupState);
    showToast('نسخه پشتیبان با موفقیت بازیابی شد.');
  };

  const backupDue = (() => {
    try {
      const days = state.set.bkDays || 0;
      if (!days || !state.words.length) return false;
      const last = Number(localStorage.getItem('wb_last_backup') || 0);
      return !last || Date.now() - last > days * 86400000;
    } catch { return false; }
  })();

  const settingsView = (onClose?: () => void, single = false) => (
    <SettingsView
                  topTabs={tiles && !single}
                  single={single}
                  onClose={onClose}
                  section={settingsSection}
                  onNavigateSection={setSettingsSection}
                  settings={state.set}
                  words={state.words}
                  onUpdateSettings={newSet => {
                    setState(prev => ({
                      ...prev,
                      set: { ...prev.set, ...newSet }
                    }));
                    showToast('تنظیمات ذخیره شد.');
                  }}
                  onClearHistory={() => {
                    setState(prev => clearReviewHistory(prev));
                    showToast('سابقه مرور با موفقیت پاک شد.');
                  }}
                  onClearAllWords={() => {
                    setState(prev => clearAllVocabulary(prev));
                    showToast('کلیهٔ واژگان پاک شدند.', true);
                  }}
                  onShowToast={showToast}
                  onOpenOverlay={kind => setOverlay({ kind })}
                  onOpenCloud={() => setCloudOpen(true)}
                  onAbout={() => setIsAboutModalOpen(true)}
                  onSaveAndExit={handleSaveAndExit}
                  cloudEmail={cloudUser?.email || null}
                  backupDue={backupDue}
                  renderCloud={() => (
                    <CloudAccountModal
                      embedded
                      open
                      onClose={() => {}}
                      user={cloudUser}
                      state={state}
                      onApplyState={s => setStateRaw(s)}
                      onShowToast={showToast}
                      userName={state.set.userName}
                      onSaveName={name => setState(prev => ({ ...prev, set: { ...prev.set, userName: name.trim().slice(0, 30) } }))}
                    />
                  )}
                  renderBackup={() => <BackupPanel state={state} words={state.words} />}
                  renderRestore={() => <RestorePanel state={state} onRestore={s => handleRestoreBackup(s)} />}
                  renderImport={() => (
                    <ImportExportView
                      state={state}
                      words={state.words}
                      onImportWords={handleImportWords}
                      onRestoreBackup={handleRestoreBackup}
                      onOpenImageExtract={() => setIsImageExtractOpen(true)}
                      onOpenHelp={setActiveHelpTopic}
                    />
                  )}
                />
  );

  document.documentElement.classList.toggle('wb-home-layout', tiles);

  // صفحهٔ اول کاشی: بدون اسکرول، همه‌چیز در یک قاب
  const isHome = tiles && currentTab === 'home' && !menuOpen && (!activeExercise || exerciseHidden || exerciseSuspended);

  // نوار پایین ۵ آیکنی (نمای کاشی): در چهار تب اصلی و صفحهٔ فلش‌کارت
  const showDock = tiles && !menuOpen && (['lib', 'prac', 'pod', 'video'] as NavTab[]).includes(currentTab);
  let savedMain = '';
  try { savedMain = sessionStorage.getItem('wb_main_tab') || 'flash'; } catch { /* ignore */ }
  const dockActive = currentTab !== 'prac' ? currentTab : savedMain === 'flash' ? 'flash' : 'prac';
  const goDock = (id: 'flash' | 'lib' | 'prac' | 'pod' | 'video') => {
    setDockTick(n => n + 1);
    if (id === 'flash') handleTreeGo({ tab: 'prac', main: 'flash' });
    else if (id === 'prac') handleTreeGo({ tab: 'prac', main: savedMain === 'flash' ? 'wortschatz' : savedMain as NavAction['main'] });
    else navigateToTab(id);
  };

  return (
    <div className={`${isHome ? 'fixed inset-0 overflow-hidden' : 'min-h-screen'} bg-page text-ink flex flex-col font-sans transition-colors duration-200`}>
      {isHome && <HomeLock />}
      {/* Top Application Header */}
      <Header
        onBack={handleBack}
        onNavigate={(t: string) => {
          if (t === 'backup' || t === 'restore' || t === 'io') setOverlay({ kind: t });
          else if (t.startsWith('set')) {
            if (tiles) { openMenu(t.split(':')[1] || 'cloud'); return; }
            setSettingsSection(t.split(':')[1] || 'cloud');
            navigateToTab('set');
          }
        }}
        backupDue={backupDue}
        onMenu={tiles ? () => { setSearchOpen(false); setDrawerOpen(true); } : undefined}
        wordCount={state.words.length}
        canGoBack={
          !!overlay ||
          historyStack.length > 0 ||
          !!activeExercise ||
          !!selectedWord ||
          isQualityModalOpen ||
          isDuplicateModalOpen ||
          isWordManagerOpen
        }
        isLoggedIn={!!cloudUser}
        // کلمات جدید امروز (انجام شده / سهمیه روزانه)
        newWordsToday={state.daily.d === today() ? (state.daily.sn ?? state.daily.n) : 0}
        newWordsTarget={state.set.nw || 20}
        // مرورهای امروز (انجام شده / سهمیه مرور روزانه)
        dueReviewsToday={state.daily.d === today() ? (state.daily.sr ?? state.daily.r) : 0}
        totalReviewsToday={state.set.rv || 40}
        onOpenCloudModal={() => setCloudOpen(true)}
        cloudSyncStatus={cloudSyncStatus}
      />
      {showGroupImport && (
        <GroupImportView
          words={state.words}
          onAddEnrichedWords={ws => setState(prev => ({ ...prev, words: [...prev.words, ...ws] }))}
          onClose={() => setShowGroupImport(false)}
        />
      )}
      <CloudAccountModal
        open={cloudOpen}
        onClose={() => setCloudOpen(false)}
        user={cloudUser}
        state={state}
        onApplyState={s => setStateRaw(s)}
        onShowToast={showToast}
        userName={state.set.userName}
        onSaveName={name => setState(prev => ({ ...prev, set: { ...prev.set, userName: name.trim().slice(0, 30) } }))}
      />
      <AutoCloudSync
        user={cloudUser}
        state={state}
        showToast={showToast}
        onSyncStatusChange={setCloudSyncStatus}
        onApplyState={fn => setStateRaw(fn)}
      />

      {/* Main Container */}
      <div className={`flex-1 max-w-none w-full mx-auto overflow-x-clip p-3.5 md:p-6 ${isHome ? 'min-h-0 flex flex-col !py-3' : 'grid grid-cols-1'} ${tiles ? '' : 'md:grid-cols-[var(--wb-nav-w,270px)_minmax(0,1fr)]'} gap-5 ${isHome ? '' : tiles ? 'pb-8 md:pb-12' : 'pb-24 md:pb-12'}`}>
        {/* Desktop Sidebar / Mobile Nav */}
        {!tiles && <Navigation
          currentTab={currentTab}
          tree={{
            settingsSection,
            vprepTab,
            runningMode: activeExercise && !exerciseHidden && !exerciseSuspended && !exMenuMode ? activeExercise : null,
            onGo: handleTreeGo,
          }}
          mobileTree={state.set.mobileMenu !== 'simple'}
          onSelectTab={tab => {
            // باز شدن تب تنظیمات همیشه با منوی اصلی تنظیمات شروع می‌شود
            if (tab === 'set') setSettingsSection('home');
            navigateToTab(tab);
          }}
        />}

        {/* Dynamic Tab View */}
        <main ref={mainRef} className={isHome ? 'flex-1 min-h-0 flex flex-col' : 'min-w-0'}>
          <HomeBackContext.Provider value={tiles ? () => navigateToTab('home') : null}>
          <div className={menuOpen ? 'hidden' : 'contents'}>
          {activeExercise && (
            <div className={(exerciseSuspended || exerciseHidden) ? 'hidden' : ''}>
            <ExercisesView
              onOpenWordFamily={handleOpenWordFamily}
              onCompleteWord={handleCompleteWord}
              onAddWords={handleAddWords}
              onSaveWord={handleSaveWord}
              paused={drawerOpen || menuOpen || exerciseSuspended || exerciseHidden || !!activeHelpTopic || addWordOpen || lookupOpen}
              words={state.words}
              settings={state.set}
              activeMode={activeExercise}
              onQuickAddWord={handleQuickAddWord}
              onViewWord={setSelectedWord}
              practiceWordIds={practiceWordIds}
              dailyProgress={state.daily.d === today() ? state.daily : { d: today(), n: 0, r: 0, sn: 0, sr: 0 }}
              menuMode={exMenuMode}
              onEnterMenu={() => setExMenuMode(true)}
              vprepTab={vprepTab}
              onSetVprepTab={setVprepTab}
              onSelectMode={handleSelectExercise}
              onStartHard={ids => { setPracticeWordIds(ids); setExerciseHidden(false); setExMenuMode(false); setActiveExercise('hard'); }}
              onRecordResult={handleRecordResult}
              onOpenHelp={setActiveHelpTopic}
              onEditWord={handleEditWord}
              onDeleteWord={handleDeleteWord}
              onImageChange={handleImageChange}
              onUpdateSettings={patch => setState(prev => ({ ...prev, set: { ...prev.set, ...patch } }))}
            />
            </div>
          )}
          {(!activeExercise || exerciseSuspended || exerciseHidden) && (
            <>
              {currentTab === 'home' && (
                <div className="max-w-3xl w-full mx-auto flex-1 min-h-0 flex flex-col gap-3">
                  <button type="button" data-no-ico onClick={() => navigateToTab('dash')} className="rounded-2xl border border-line bg-card p-4 font-extrabold shadow-sm flex items-center justify-center gap-2 active:scale-[.98]"><Home size={20} strokeWidth={1.75} className="text-primary" aria-hidden="true" />داشبورد</button>
                  <p className="flex-none text-center text-base font-extrabold leading-7 text-muted px-2">سوپراپلیکیشن جامع یادگیری آلمانی<br /><span className="text-sm font-medium">واژگان، گرامر، تمرین، پادکست و ویدیو، همه در یک‌جا</span></p>
                  {/* کاشی‌ها همیشه مربع: ضلع شبکه = کوچک‌ترینِ عرض و ارتفاع آزاد */}
                  <div className="flex-1 min-h-0 flex flex-col items-center justify-start gap-2 [container-type:size]">
                  <div className="flex-none w-[min(100cqw,calc(100cqh-6rem))] aspect-square grid grid-cols-2 grid-rows-2 gap-3">
                    {([['lib', BookOpen, 'واژگان'], ['prac', Dumbbell, 'تمرین‌ها'], ['pod', Podcast, 'پادکست'], ['video', Clapperboard, 'ویدیو']] as const).map(([id, Icon, label]) => (
                      <button key={id} type="button" data-no-ico onClick={() => (id === 'prac' ? openPractice() : navigateToTab(id))} className="min-h-0 min-w-0 rounded-3xl border border-line bg-card shadow-sm flex flex-col items-center justify-center gap-2 active:scale-[.98]">
                        <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-current text-primary"><Icon size={34} strokeWidth={1.75} aria-hidden="true" /></span>
                        <b className="text-lg">{label}</b>
                      </button>
                    ))}
                  </div>
                  <LeitnerBox onOpen={() => handleTreeGo({ tab: 'prac', main: 'flash' })} />
                  </div>
                </div>
              )}

              {currentTab === 'dash' && (
                <DashboardView
                  state={state}
                  onUpdateSettings={patch => setState(prev => ({ ...prev, set: { ...prev.set, ...patch } }))}
                  ignoredQualityIds={extData.ok || {}}
                  onOpenQualityModal={() => setIsQualityModalOpen(true)}
                  onNavigate={tab => {
                    if (tab === 'daily') {
                      setExerciseHidden(false);
                      setExMenuMode(false);
                      setActiveExercise('daily');
                    } else if (tab === 'prac') {
                      openPractice();
                    } else if (tab === 'lib') {
                      navigateToTab('lib');
                    }
                  }}
                  onPracticeWords={(ids, intent = 'targeted') => {
                    const selectedIds = new Set(ids);
                    if (intent === 'hard') {
                      const hardIds = state.words.filter(w => selectedIds.has(w.id)).map(w => w.id);
                      if (hardIds.length === 0) {
                        showToast('واژهٔ مناسبی برای تمرین اختصاصی پیدا نشد.', true);
                        return;
                      }
                      setPracticeWordIds(hardIds);
                      setExerciseHidden(false);
                      setExMenuMode(false);
                      setActiveExercise('hard');
                      return;
                    }
                    if (intent === 'review') {
                      // skip words already reviewed today in this dashboard list (no repeat on re-entry)
                      const dueIds = state.words
                        .filter(w => selectedIds.has(w.id) && w.last && w.due <= Date.now() && !doneToday(w))
                        .sort((a, b) => a.due - b.due)
                        .map(w => w.id);
                      if (dueIds.length === 0) {
                        showToast('در حال حاضر واژهٔ سررسیدشده‌ای برای مرور وجود ندارد.');
                        return;
                      }
                      setPracticeWordIds(dueIds);
                      setExerciseHidden(false);
                      setExMenuMode(false);
                      setActiveExercise('review');
                      return;
                    }

                    const selectedWords = state.words.filter(w => selectedIds.has(w.id));
                    // NOTE: the annotation must sit on the array literal itself — applying it to
                    // the result of .filter() widens the mode literals to `string` (TS2322).
                    const allCandidates: { mode: ExerciseMode; ids: string[] }[] = [
                      { mode: 'art', ids: selectedWords.filter(w => !!w.art).map(w => w.id) },
                      { mode: 'cloze', ids: selectedWords.filter(w => !!w.cloze || !!w.ans).map(w => w.id) },
                      { mode: 'plural', ids: selectedWords.filter(w => !!w.pl).map(w => w.id) },
                      { mode: 'conj', ids: selectedWords.filter(w => !!w.conj).map(w => w.id) },
                      { mode: 'tense', ids: selectedWords.filter(w => !!w.prat || !!w.perf).map(w => w.id) },
                      { mode: 'dict', ids: selectedWords.map(w => w.id) },
                      { mode: 'prod', ids: selectedWords.map(w => w.id) },
                      { mode: 'synant', ids: selectedWords.filter(w => !!w.syn || !!w.ant).map(w => w.id) }
                    ];
                    const candidates = allCandidates.filter(candidate => candidate.ids.length > 0 && candidate.ids.length === selectedWords.length);

                    if (candidates.length === 0 || selectedWords.length === 0) {
                      showToast('واژهٔ مناسبی برای تمرین اختصاصی پیدا نشد.', true);
                      return;
                    }
                    const alternatives = candidates.filter(candidate => candidate.mode !== lastTargetedMode);
                    const choices = alternatives.length > 0 ? alternatives : candidates;
                    const selected = choices[Math.floor(Math.random() * choices.length)];
                    setLastTargetedMode(selected.mode);
                    setPracticeWordIds(selected.ids);
                    setExerciseHidden(false);
                    setExMenuMode(false);
                    setActiveExercise(selected.mode);
                  }}
                  onUpdateDailyNewTarget={target => {
                    setState(prev => ({
                      ...prev,
                      set: { ...prev.set, nw: target }
                    }));
                    showToast(`سهمیه جدید روزانه (${target} واژه) اعمال شد.`);
                  }}
                  onSelectWord={setSelectedWord}
                  onQuickAction={handleQuickAction}
                  onOpenWeeklyReport={() => setWeeklyReportOpen(true)}
                />
              )}

              {currentTab === 'prac' && (
                <ExercisesView
                  onOpenWordFamily={handleOpenWordFamily}
                  onCompleteWord={handleCompleteWord}
                  onAddWords={handleAddWords}
                  onSaveWord={handleSaveWord}
                  words={state.words}
                  settings={state.set}
                  activeMode={null}
                  onQuickAddWord={handleQuickAddWord}
                  onViewWord={setSelectedWord}
                  vprepTab={vprepTab}
                  onSetVprepTab={setVprepTab}
                  onSelectMode={handleSelectExercise}
                  onStartHard={ids => { setPracticeWordIds(ids); setExerciseHidden(false); setExMenuMode(false); setActiveExercise('hard'); }}
                  onRecordResult={handleRecordResult}
                  onOpenHelp={setActiveHelpTopic}
                  onEditWord={handleEditWord}
                  onDeleteWord={handleDeleteWord}
                  onImageChange={handleImageChange}
                  onUpdateSettings={patch => setState(prev => ({ ...prev, set: { ...prev.set, ...patch } }))}
                />
              )}

              {currentTab === 'lib' && (
                <VocabularyView
                  words={state.words}
                  leechN={state.set.leechN || 4}
                  editingWordId={editingWordId}
                  onSetEditingWordId={setEditingWordId}
                  onSaveWord={handleSaveWord}
                  onCompleteWord={handleCompleteWord}
                  onDeleteWord={handleDeleteWord}
                  onRenameCategory={handleRenameCategory}
                  onDeleteCategory={handleDeleteCategory}
                  onSelectWord={setSelectedWord}
                  isWordProfileOpen={!!selectedWord}
                  onOpenWordManager={() => setIsWordManagerOpen(true)}
                  openCatMgrSignal={catMgrSignal}
                  openDupSignal={dupSignal}
                  onDupSignalHandled={() => setDupSignal(0)}
                  onAddWords={handleAddWords}
                  renderGroupImport={close => (
                    <GroupImportView
                      words={state.words}
                      onAddEnrichedWords={ws => setState(prev => ({ ...prev, words: [...prev.words, ...ws] }))}
                      onClose={close}
                      embedded
                    />
                  )}
                  renderManager={close => (
                    <WordManagerModal
                      words={state.words}
                      onOpenCategoryManager={() => { close(); setCatMgrSignal(n => n + 1); }}
                      onClose={close}
                      onMoveWords={handleBatchMoveWords}
                      onBatchDelete={handleBatchDeleteWords}
                      onBatchFull={handleBatchFullProcess}
                      onBatchMid={handleBatchMidProcess}
                      onOpenDuplicateDetector={() => { close(); setDupSignal(n => n + 1); }}
                      onOpenQualityControl={() => setIsQualityModalOpen(true)}
                      qualityIssueCount={qualityIssueCount}
                      embedded
                    />
                  )}
                  renderQuality={close => (
                    <QualityControlModal
                      words={state.words}
                      ignoredIds={extData.ok || {}}
                      onClose={close}
                      onEditWord={handleEditWord}
                      onIgnoreWord={handleIgnoreQualityWord}
                      onDeleteWord={handleDeleteWord}
                      embedded
                    />
                  )}
                  renderDuplicates={close => (
                    <Suspense fallback={<AppLazyFallback />}>
                    <DuplicateDetectorModal
                      words={state.words}
                      onClose={close}
                      onDeleteWord={handleDeleteWord}
                      onDeleteWords={ws => handleBatchDeleteWords(ws.map(x => x.id), 'تکراری‌ها')}
                      onMergeWords={handleMergeWords}
                      onEditWord={handleEditWord}
                      onImageChange={handleImageChange}
                      onShowToast={showToast}
                      embedded
                    />
                    </Suspense>
                  )}
                  onOpenGroupImport={() => setShowGroupImport(true)}
                  onOpenQualityModal={() => setIsQualityModalOpen(true)}
                  onOpenDuplicateDetector={() => setDupSignal(n => n + 1)}                  
                  onOpenHelp={setActiveHelpTopic}
                  onShowToast={showToast}
                />
              )}

              {currentTab === 'video' && <ShadowingTrainer videoTab words={state.words} onShadowing={openShadowing} />}
              {currentTab === 'pod' && <PodcastView onShadowing={openShadowing} />}

              {(currentTab === 'dash' || currentTab === 'lib' || currentTab === 'prac' || currentTab === 'set') && (<>
                <SearchFab open={searchOpen} onToggle={() => setSearchOpen(o => !o)} />
                {searchOpen && createPortal(
                  <div className="fixed inset-0 z-[38] overflow-y-auto overscroll-contain bg-page px-4 pb-40 pt-[env(safe-area-inset-top)] md:right-[var(--wb-nav-w,270px)]">
                    <SearchView
                      scope={currentTab}
                      onClose={closeSearch}
                      words={state.words}
                      onSelectWord={setSelectedWord}
                      onOpenDash={sub => { closeSearch(); handleTreeGo({ tab: 'dash', sub }); }}
                      onOpenSettings={sub => { closeSearch(); handleTreeGo({ tab: 'set', sub }); }}
                      onOpenLib={sub => { closeSearch(); handleTreeGo({ tab: 'lib', sub }); }}
                      onOpenExMain={main => { closeSearch(); handleTreeGo({ tab: 'prac', main }); }}
                      onOpenExercise={(mode, vTab) => {
                        closeSearch();
                        handleTreeGo({ tab: 'prac', main: mainTabForMode(mode, !!findLeafByMode(mode, vTab)), mode, vTab: vTab as NavAction['vTab'] });
                      }}
                    />
                  </div>,
                  document.body,
                )}
              </>)}

              {/* تنظیمات به‌جای پوشش تمام‌صفحه، یک تب واقعی است —
                  تا منوی تب‌های اصلی پایین صفحه در تنظیمات هم دیده بماند */}
                     {currentTab === 'set' && !menuOpen && settingsView()}
            </>
          )}
          {/* ── لایهٔ keep-alive تمرین‌های گرامر ──
              بدنهٔ همهٔ تمرین‌های خودگردان گرامر اینجا (بیرون از چرخهٔ باز/بستن تمرین) mount می‌ماند؛
              با جابجایی تب اصلی یا زیرتب‌های گرامر فقط نمایش عوض می‌شود و تمرین باز می‌ماند.
              بستن واقعی فقط با ضربدرِ تمرین است (handleSelectExercise → ریست همان تمرین). */}
          <div className={(!activeExercise || exerciseSuspended || exerciseHidden || exMenuMode) ? 'hidden' : ''}>
            {/* تمرین‌های گرامر: تمام‌عرض — همه زیر یک پوسته */}
            <div className="max-w-none mx-auto">
              <GramPanel mode="vprep" vTab={vprepTab} active={activeExercise === 'vprep'} onClose={() => handleSelectExercise(null)} onHelp={setActiveHelpTopic}>
                <VerbPrepHub tab={vprepTab} onTab={setVprepTab}
                  worksheet={<div className="space-y-2">
                    <button type="button" onClick={() => setWshFree(true)} className="text-xs font-bold text-emerald-600">✨ تولید جملهٔ آزاد</button>
                    <WorksheetTrainer key={`wsh-tab-${gramResets.vprep || 0}`} kind="prep" words={state.words} onQuickAddWord={handleQuickAddWord} onViewWord={setSelectedWord} />
                  </div>}
                  lesson={<PraepHub key={`prep_verb-${gramResets.vprep || 0}`} mode="prep_verb" settings={state.set} />}
                  renderVerbs={t => <VerbPrep key={`vprep-${gramResets.vprep || 0}`} initialTab={t} showTabBar={false} onQuickAddWord={handleQuickAddWord} words={state.words} onViewWord={setSelectedWord} />} />
              </GramPanel>
              <GramPanel mode="prepcase" active={activeExercise === 'prepcase'} onClose={() => handleSelectExercise(null)} onHelp={setActiveHelpTopic}>
                <PrepCaseTable key={`prepcase-${gramResets.prepcase || 0}`} />
              </GramPanel>
              <GramPanel mode="wsh" extra={<IconBtn onClick={() => setWshFree(true)} title="تولید جملهٔ آزاد"><span className="text-emerald-600 text-base leading-none">✨</span></IconBtn>} active={activeExercise === 'wsh'} onClose={() => handleSelectExercise(null)} onHelp={setActiveHelpTopic}>
                <WorksheetTrainer key={`wsh-${gramResets.wsh || 0}`} kind="prep" words={state.words} onQuickAddWord={handleQuickAddWord} onViewWord={setSelectedWord} />
              </GramPanel>
              {/* تمرین «تکمیل جمله» (wsh2 / WorksheetTrainer kind=klasse) حذف شد — با «حرف ربط انتخابی»
                  (kpro / KonnektorProTrainer) ادغام شد و حالا زیر دستهٔ حروف ربط با عنوان «تکمیل جمله» است
                  (درخواست کاربر: حذف تکراری، نگه‌داشتن کامل‌ترین با همهٔ امکانات هر دو) */}
              {wshFree && (activeExercise === 'wsh' || activeExercise === 'vprep') && (
                <PageOverlay icon="✒️" title="تولید جملهٔ آزاد" onClose={() => setWshFree(false)}>
                  <FreeSentencePractice onQuickAddWord={handleQuickAddWord} words={state.words} onViewWord={setSelectedWord} />
                </PageOverlay>
              )}
              <GramPanel mode="konnektoren" active={activeExercise === 'konnektoren'} onClose={() => handleSelectExercise(null)} onHelp={setActiveHelpTopic}>
                <KonnektorTrainer key={`konn-${gramResets.konnektoren || 0}`} onClose={() => handleSelectExercise(null)} words={state.words} onQuickAddWord={handleQuickAddWord} onViewWord={setSelectedWord} />
              </GramPanel>
              <GramPanel mode="kpro" active={activeExercise === 'kpro'} onClose={() => handleSelectExercise(null)} onHelp={setActiveHelpTopic}>
                <KonnektorProTrainer key={`kpro-${gramResets.kpro || 0}`} settings={state.set} onQuickAddWord={handleQuickAddWord} words={state.words} onViewWord={setSelectedWord} onClose={() => handleSelectExercise(null)} />
              </GramPanel>
              <GramPanel mode="tstory" active={activeExercise === 'tstory'} onClose={() => handleSelectExercise(null)} onHelp={setActiveHelpTopic}>
                <TenseStoryTrainer key={`tstory-${gramResets.tstory || 0}`} settings={state.set} onQuickAddWord={handleQuickAddWord} words={state.words} onViewWord={setSelectedWord} onClose={() => handleSelectExercise(null)} />
              </GramPanel>
              <GramPanel mode="prepcloze" active={activeExercise === 'prepcloze'} onClose={() => handleSelectExercise(null)} onHelp={setActiveHelpTopic}>
                <PrepClozeTrainer key={`prepcloze-${gramResets.prepcloze || 0}`} settings={state.set} onShowToast={showToast} onClose={() => handleSelectExercise(null)} />
              </GramPanel>
              <GramPanel mode="irrverb" active={activeExercise === 'irrverb'} onClose={() => handleSelectExercise(null)} onHelp={setActiveHelpTopic}>
                <IrregularVerbsTrainer key={`irrverb-${gramResets.irrverb || 0}`} settings={state.set} words={state.words} onQuickAddWord={handleQuickAddWord} onSaveWord={handleSaveWord} onViewWord={setSelectedWord} onClose={() => handleSelectExercise(null)} />
              </GramPanel>
              <GramPanel mode="puzzle" active={activeExercise === 'puzzle'} onClose={() => handleSelectExercise(null)} onHelp={setActiveHelpTopic}>
                <SatzPuzzle key={`puzzle-${gramResets.puzzle || 0}`} words={state.words} onQuickAddWord={handleQuickAddWord} onViewWord={setSelectedWord} />
              </GramPanel>
              {/* B2 Spezifisch: اصطلاحات + Konjunktiv II + Passiv + Trennbare Verben — هدف: آمادگی آزمون B2 */}
              <GramPanel mode="idioms" active={activeExercise === 'idioms'} onClose={() => handleSelectExercise(null)} onHelp={setActiveHelpTopic}>
                <IdiomTrainer key={`idioms-${gramResets.idioms || 0}`} vTab="learn" />
              </GramPanel>
              <GramPanel mode="idioms_p" active={activeExercise === 'idioms_p'} onClose={() => handleSelectExercise(null)} onHelp={setActiveHelpTopic}>
                <IdiomTrainer key={`idioms_p-${gramResets.idioms_p || 0}`} vTab="practice" />
              </GramPanel>
              <GramPanel mode="konjunktiv" active={activeExercise === 'konjunktiv'} onClose={() => handleSelectExercise(null)} onHelp={setActiveHelpTopic}>
                <KonjPassivHub key={`konj-${gramResets.konjunktiv || 0}`} mode="konjunktiv" />
              </GramPanel>
              <GramPanel mode="passiv" active={activeExercise === 'passiv'} onClose={() => handleSelectExercise(null)} onHelp={setActiveHelpTopic}>
                <KonjPassivHub key={`passiv-${gramResets.passiv || 0}`} mode="passiv" />
              </GramPanel>
              <GramPanel mode="trennbar" active={activeExercise === 'trennbar'} onClose={() => handleSelectExercise(null)} onHelp={setActiveHelpTopic}>
                <TrennbarHub key={`trenn-${gramResets.trennbar || 0}`} />
              </GramPanel>
              {/* حروف اضافه (Präpositionen): ۷ تب آموزش + تمرین موضوعی A1–C2 — PraepHub (همان موتور تب‌های صفت) */}
              {PRAEP_TOPICS.map(t => (
                <GramPanel key={t.mode} mode={t.mode} active={activeExercise === t.mode} onClose={() => handleSelectExercise(null)} onHelp={setActiveHelpTopic}>
                  <PraepHub key={`${t.mode}-${gramResets[t.mode] || 0}`} mode={t.mode} settings={state.set} onUpdateSettings={patch => setState(prev => ({ ...prev, set: { ...prev.set, ...patch } }))} />
                </GramPanel>
              ))}
              {/* صفت (Adjektive): ۹ تب آموزش + تمرین، هر مبحث یک تب — AdjektivHub */}
              {ADJ_TOPICS.map(t => (
                <GramPanel key={t.mode} mode={t.mode} active={activeExercise === t.mode} onClose={() => handleSelectExercise(null)} onHelp={setActiveHelpTopic}>
                  <AdjektivHub key={`${t.mode}-${gramResets[t.mode] || 0}`} mode={t.mode} settings={state.set} onUpdateSettings={patch => setState(prev => ({ ...prev, set: { ...prev.set, ...patch } }))} />
                </GramPanel>
              ))}
              {/* حروف ربط (Konnektoren): ۷ تب آموزش + تمرین موضوعی A1–C2 — KonnHub (همان موتور تب‌های صفت) */}
              {KONN_TOPICS.map(t => (
                <GramPanel key={t.mode} mode={t.mode} active={activeExercise === t.mode} onClose={() => handleSelectExercise(null)} onHelp={setActiveHelpTopic}>
                  <KonnHub key={`${t.mode}-${gramResets[t.mode] || 0}`} mode={t.mode} settings={state.set} onUpdateSettings={patch => setState(prev => ({ ...prev, set: { ...prev.set, ...patch } }))} />
                </GramPanel>
              ))}
              {/* جمله‌سازی (Satzbau): ۵ تب آموزش + تمرین موضوعی A1–C2 — SatzHub */}
              {SATZ_TOPICS.map(t => (
                <GramPanel key={t.mode} mode={t.mode} active={activeExercise === t.mode} onClose={() => handleSelectExercise(null)} onHelp={setActiveHelpTopic}>
                  <SatzHub key={`${t.mode}-${gramResets[t.mode] || 0}`} mode={t.mode} settings={state.set} onUpdateSettings={patch => setState(prev => ({ ...prev, set: { ...prev.set, ...patch } }))} />
                </GramPanel>
              ))}
              {/* حالت‌های دستوری (Kasus): ۴ تب، فعلاً خالی — KasusHub */}
              {KASUS_TOPICS.map(t => (
                <GramPanel key={t.mode} mode={t.mode} active={activeExercise === t.mode} onClose={() => handleSelectExercise(null)} onHelp={setActiveHelpTopic}>
                  <KasusHub mode={t.mode} />
                </GramPanel>
              ))}
              <GramPanel mode="dialog" active={activeExercise === 'dialog'} onClose={() => handleSelectExercise(null)} onHelp={setActiveHelpTopic}>
                <DialogTrainer key={`dialog-${gramResets.dialog || 0}`} />
              </GramPanel>
              <div className={activeExercise === 'synant' ? '' : 'hidden'}>
                <SynAntTrainer
                  key={`synant-${gramResets.synant || 0}`}
                  words={state.words}
                  focusIds={practiceWordIds && practiceWordIds.length > 0 ? practiceWordIds : undefined}
                  onRecord={(id, g) => { const w = state.words.find(x => x.id === id); if (w) handleRecordResult(w, 'synant', g, false); }}
                  onClose={() => handleSelectExercise(null)}
                  onHelp={() => setActiveHelpTopic('synant')}
                />
              </div>
              {fullExamLive && (
                <div className={activeExercise === 'fullexam' ? '' : 'hidden'}>
                  <Suspense fallback={<AppLazyFallback />}>
                    <FullExam key={`fullexam-${gramResets.fullexam || 0}`} onQuickAddWord={handleQuickAddWord} onExit={() => handleSelectExercise(null)} onHelp={() => setActiveHelpTopic('fullexam')} />
                  </Suspense>
                </div>
              )}
            </div>
          </div>
          </div>
          {menuOpen && settingsView(closeMenu, true)}
          </HomeBackContext.Provider>
        </main>
      </div>

      {drawerOpen && (
        <SettingsDrawer
          userName={state.set.userName}
          cloudEmail={cloudUser?.email || null}
          backupDue={backupDue}
          onClose={() => setDrawerOpen(false)}
          onPick={section => {
            setDrawerOpen(false);
            // اگر همین حالا در تب تنظیمات هستیم openMenu فقط بخش را عوض می‌کند
            openMenu(section);
          }}
        />
      )}

      {overlay && (() => {
        // تنظیمات دیگر از این مسیر باز نمی‌شود (تب واقعی است) — overlay فقط برای پشتیبان/بازیابی/ورود واژگان
        const meta: [string, string] =
          overlay.kind === 'backup' ? ['💾', 'ذخیره و پشتیبان‌گیری'] :
          overlay.kind === 'restore' ? ['♻️', 'بازیابی پشتیبان'] :
          ['📥', 'ورود واژگان'];
        return (
          <SheetWindow icon={meta[0]} title={meta[1]} size="lg" onClose={() => setOverlay(null)}>
            {overlay.kind === 'backup' && <BackupPanel state={state} words={state.words} />}
            {overlay.kind === 'restore' && <RestorePanel state={state} onRestore={s => { handleRestoreBackup(s); setOverlay(null); }} />}
            {overlay.kind === 'io' && (
                <ImportExportView
                  state={state}
                  words={state.words}
                  onImportWords={handleImportWords}
                  onRestoreBackup={handleRestoreBackup}
                  onOpenImageExtract={() => { setOverlay(null); setIsImageExtractOpen(true); }}
                  onOpenHelp={setActiveHelpTopic}
                />
            )}
          </SheetWindow>
        );
      })()}

      {showDock && (
        <nav aria-label="بخش‌های اصلی" data-no-swipe className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-card pb-[env(safe-area-inset-bottom)]">
          {([['flash', Layers, 'فلش‌کارت'], ['lib', BookOpen, 'واژگان'], ['prac', Dumbbell, 'تمرین‌ها'], ['pod', Podcast, 'پادکست'], ['video', Clapperboard, 'ویدیو']] as const).map(([id, Icon, label]) => (
            <button key={id} type="button" data-no-ico aria-current={dockActive === id ? 'page' : undefined} onClick={() => goDock(id)} className={`h-16 min-w-0 flex flex-col items-center justify-center gap-1 text-2xs font-bold ${dockActive === id ? 'text-primary' : 'text-muted'}`}>
              <Icon size={22} strokeWidth={1.75} aria-hidden="true" />{label}
            </button>
          ))}
        </nav>
      )}

      {/* Footer */}
      <footer className={`border-t border-line px-4 text-center text-xs text-muted mt-auto ${isHome ? 'flex-none pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] space-y-0.5' : `pt-5 ${showDock ? 'pb-[calc(6.25rem+env(safe-area-inset-bottom))]' : tiles ? 'pb-6' : 'pb-[calc(6.25rem+env(safe-area-inset-bottom))] md:pb-6'} space-y-1.5`}`}>
        <p dir="ltr" className="font-sans font-extrabold text-sm text-primary tracking-wide">WörterBuch</p>
        <p>پلتفرم هوشمند یادگیری، تثبیت و مرور واژگان زبان آلمانی</p>
        <p className="flex items-center justify-center gap-3 flex-wrap">
          <span>طراحی و توسعه: <b>پیمان صابری</b></span>
          <span aria-hidden="true">•</span>
          <a href="mailto:peymansaberi20@gmail.com" dir="ltr" className="text-primary font-sans hover:underline">peymansaberi20@gmail.com</a>
        </p>
        <p className="text-2xs opacity-80">© 2025 Peyman Saberi — تمام حقوق این برنامه محفوظ است.<br />استفادهٔ تجاری بدون اجازهٔ کتبی مجاز نیست.</p>
      </footer>

      {/* Modals */}
      {wordStack.map((layer, level) => (
      <WordDetailModal
        key={level}
        word={layer}
        words={state.words}
        leechN={state.set.leechN || 4}
        onPatchWord={handlePatchWord}
        onClose={() => setSelectedWord(null)}
        onEdit={handleEditWord}
        onDelete={handleDeleteWord}
        onImageChange={handleImageChange}
        onOpenFamily={handleOpenWordFamily}
        onCompleteWord={(w, depth) => runBatchEnrich([w.id], depth)}
      />
      ))}

      {/* Popups below stay mounted (but hidden) while a word is edited from the quality list */}
      <div className={editingWordId ? 'hidden' : ''}>
        {isWordManagerOpen && (
          <WordManagerModal
            words={state.words}
            onOpenCategoryManager={() => { setIsWordManagerOpen(false); setCatMgrSignal(n => n + 1); }}
            onClose={() => setIsWordManagerOpen(false)}
            onMoveWords={handleBatchMoveWords}
            onBatchDelete={handleBatchDeleteWords}
            onBatchFull={handleBatchFullProcess}
            onBatchMid={handleBatchMidProcess}
            onOpenDuplicateDetector={() => { setIsWordManagerOpen(false); setCurrentTab('lib'); setDupSignal(n => n + 1); }}
            onOpenQualityControl={() => setIsQualityModalOpen(true)}
            qualityIssueCount={qualityIssueCount}
          />
        )}

        {isQualityModalOpen && (
          <Suspense fallback={<AppLazyFallback />}>
          <QualityControlModal
            words={state.words}
            ignoredIds={extData.ok || {}}
            onClose={() => setIsQualityModalOpen(false)}
            onEditWord={handleEditWord}
            onIgnoreWord={handleIgnoreQualityWord}
            onDeleteWord={handleDeleteWord}
          />
          </Suspense>
        )}
      </div>

      {isDuplicateModalOpen && (
        <Suspense fallback={<AppLazyFallback />}>
        <DuplicateDetectorModal
          words={state.words}
          onClose={() => setIsDuplicateModalOpen(false)}
          onDeleteWord={handleDeleteWord}
          onDeleteWords={ws => handleBatchDeleteWords(ws.map(x => x.id), 'تکراری‌ها')}
          onMergeWords={handleMergeWords}
          onEditWord={handleEditWord}
          onImageChange={handleImageChange}
          hidden={!!editingWordId}
          onShowToast={showToast}
        />
        </Suspense>
      )}

      {isImageExtractOpen && (
        <Suspense fallback={<AppLazyFallback />}>
        <ImageExtractModal
          words={state.words}
          onClose={() => setIsImageExtractOpen(false)}
          onAddEnrichedWords={enrichedWords => {
            handleImportWords(enrichedWords, false);
          }}
          onApplyImportPlan={(fresh, decisions) => handleApplyImportPlan(fresh, decisions)}
        />
        </Suspense>
      )}

      {isAboutModalOpen && (
        <AboutModal onClose={() => setIsAboutModalOpen(false)} />
      )}

      {activeHelpTopic && (
        <Suspense fallback={<AppLazyFallback />}>
        <HelpModal
          topicKey={activeHelpTopic}
          onClose={() => setActiveHelpTopic(null)}
        />
        </Suspense>
      )}

      {pendingDeletion && (
        <ModalBackdrop
          className="bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          role="presentation"
          onClose={() => setPendingDeletion(null)}
          closeOnEscape={!isDeletionInProgress}
          closeOnBackdrop={!isDeletionInProgress}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-confirm-title"
            className="w-full max-w-md rounded-2xl border border-red-200 dark:border-red-900 bg-card p-5 shadow-lg text-right"
            dir="rtl"
          >
            <h2 id="delete-confirm-title" className="text-lg font-extrabold text-red-700 dark:text-red-300 mb-2">تأیید حذف واژه</h2>
            {pendingDeletion.kind === 'single' ? (
              <p className="text-sm leading-7 text-slate-700 dark:text-slate-200">آیا از حذف واژهٔ «<strong>{pendingDeletion.words[0].de}</strong>» اطمینان دارید؟ این عملیات فقط همین واژه را حذف می‌کند و قابل بازگشت نیست.</p>
            ) : (
              <div className="text-sm leading-7 text-slate-700 dark:text-slate-200">
                <p>آیا از حذف کامل <strong>{pendingDeletion.words.length} واژه</strong> انتخاب‌شده از بخش «{pendingDeletion.source}» مطمئن هستید؟ {pendingDeletion.source === 'تشخیص واژه‌های تکراری' ? 'این‌ها رکوردهای تکراری/منبع هستند؛ واژه‌های انتخاب‌شده حذف می‌شوند و فقط نسخه‌هایی که در این فهرست انتخاب نشده‌اند باقی می‌مانند.' : ''} این عملیات قابل بازگشت نیست.</p>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">نمونه: {pendingDeletion.words.slice(0, 3).map(w => w.de).join('، ')}{pendingDeletion.words.length > 3 ? ' و موارد دیگر' : ''}</p>
              </div>
            )}
            <div className="mt-5 flex justify-start gap-2">
              <button type="button" disabled={isDeletionInProgress} onClick={() => setPendingDeletion(null)} className="rounded-xl px-4 py-2 text-sm font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-50">انصراف</button>
              <button type="button" disabled={isDeletionInProgress} onClick={confirmPendingDeletion} className="rounded-xl px-4 py-2 text-sm font-bold bg-red-600 hover:bg-red-700 text-white disabled:opacity-50">بله، حذف شود</button>
            </div>
          </section>
        </ModalBackdrop>
      )}


      {/* بعد از دیدن خانواده واژگان از دل تمرین: بازگشت یک‌لمسی به همان کارت تمرین */}
      {activeExercise && exerciseHidden && currentTab === 'lib' && familyFromExercise && (
        <button
          type="button"
          onClick={() => navigateToTab('prac')}
          className="fixed left-4 bottom-24 md:bottom-6 z-[900] bg-primary-solid text-white px-4 py-2.5 rounded-2xl text-xs md:text-sm font-bold shadow-lg active:scale-[.97] transition"
        >
          ↩ بازگشت به تمرین
        </button>
      )}

      {/* پنجرهٔ سراسری «افزودن واژه» — از پاپ‌آپ ترجمهٔ هر صفحه باز می‌شود */}
      <AddWordHost
        words={state.words}
        leechN={state.set.leechN || 4}
        onSaveWord={handleSaveWord}
        onDeleteWord={handleDeleteWord}
        onSelectWord={setSelectedWord}
        onOpenHelp={setActiveHelpTopic}
        onOpenChange={setAddWordOpen}
      />

      {/* لایهٔ سراسری ترجمهٔ واژه با یک لمس — برای همهٔ صفحه‌ها و تمرین‌های فعلی و آینده */}
      <GlobalWordLookup
        words={state.words}
        onSaveWord={handleSaveWord}
        onSelectWord={setSelectedWord}
        onOpenChange={setLookupOpen}
      />

      {/* پخش‌کنندهٔ پادکست: روی همهٔ تب‌ها می‌ماند */}
      <PodDock onShow={() => navigateToTab('pod')} onSend={(to, ep, range) => {
        setHandoff(to, ep, range);
        handleTreeGo(to === 'shadow'
          ? { tab: 'prac', main: 'shadowing', channel: 'shadowing', value: 'add' }
          : { tab: 'prac', main: 'hoeren', mode: 'hoeren_new' });
      }} />

      {/* لایهٔ سراسری «مثال‌های بیشتر» — کنار مثال ۱ و ۲ در همهٔ صفحه‌ها */}
      <MoreExamplesHost words={state.words} onPatchWord={handlePatchWord} />

      {/* Floating Notification Toast */}
      <Toast message={toastMsg} isError={toastIsError} />

      {/* درخواست کاربر ۱۰: مرور سریع ۶۰ ثانیه‌ای */}
      <Suspense fallback={<AppLazyFallback />}>
        <QuickReview60
          open={quickReviewOpen}
          words={state.words}
          onClose={() => setQuickReviewOpen(false)}
        />
      </Suspense>

      {/* درخواست کاربر ۱۲: گزارش هفتگی با AI */}
      <Suspense fallback={<AppLazyFallback />}>
        <WeeklyReportModal
          open={weeklyReportOpen}
          state={state}
          onClose={() => setWeeklyReportOpen(false)}
        />
      </Suspense>
      {familyPickWord && (
        <FamilyPicker
          word={familyPickWord}
          words={state.words}
          onClose={() => setFamilyPickWord(null)}
          onPick={(root, label) => {
            pinToFamily(familyPickWord.id, root);
            showToast(`«${familyPickWord.de}» به خانوادهٔ «${label}» اضافه شد.`);
            setFamilyPickWord(null);
          }}
        />
      )}
    </div>
  );
}

/** امضای سبک از محتوای واژه‌ها (بدون خودِ عکس) — تا ویرایش متن/یادداشت هم همگام‌سازی ابری را راه بیندازد */
const wordsSignature = (ws: Word[]): number => {
  let h = 0;
  for (const w of ws) {
    const s = [w.id, w.de, w.art, w.fa, w.cat, w.pos, w.notes, w.ex, w.exFa, w.ex2, w.ex2Fa, w.syn, w.ant, w.pl, w.conj, w.status, w.last, w.due, w.famPin, w.famPinAt, w.famHidden, w.vip, w.vipDirs, w.ok, w.bad, (w.img || '').length].join('|');
    for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  }
  return h;
};

/**
 * Silent two-way cloud sync.
 * 1) On sign-in (and whenever another device uploads) the cloud is DOWNLOADED and losslessly MERGED
 *    into the local library — nothing is uploaded before this first reconcile succeeds.
 * 2) Only then are local changes uploaded (debounced). Deleted words are tracked (tombstones) so
 *    they don't come back after a merge. A shrink-guard in uploadStateToCloud is the last safety net.
 */
function AutoCloudSync({ user, state, showToast, onSyncStatusChange, onApplyState }: { user: any; state: any; showToast: (m: string, e?: boolean) => void; onSyncStatusChange?: (status: 'idle' | 'syncing' | 'success' | 'error') => void; onApplyState: (fn: (prev: any) => any) => void }) {
  const timerRef = useRef<any>(null);
  const savingRef = useRef(false);
  const reconcilingRef = useRef(false);
  const lastSigRef = useRef<string>('');
  const readyRef = useRef(false);
  const lastSeenRef = useRef(0);
  const prevIdsRef = useRef<Set<string> | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const userRef = useRef(user);
  userRef.current = user;
  const [ready, setReady] = useState(false);
  const uid: string | undefined = user?.uid;

  const sigOf = (s: any) => JSON.stringify([s.words.length, s.hist.length, s.daily, wordsSignature(s.words), s.set, extrasSig()]);
  // تغییر در فهرست‌های جانبی (تمرین‌ها و …) هم همگام‌سازی را راه می‌اندازد
  const [xTick, setXTick] = useState(0);
  useEffect(() => {
    const h = () => setXTick(t => t + 1);
    window.addEventListener(EXTRAS_EVENT, h);
    return () => window.removeEventListener(EXTRAS_EVENT, h);
  }, []);

  const reconcile = async () => {
    const u = userRef.current;
    if (!u || savingRef.current || reconcilingRef.current) return;
    reconcilingRef.current = true;
    onSyncStatusChange?.('syncing');
    try {
      const bundle = await downloadCloudBundle(u);
      if (bundle) {
        mergeTombstones(u.uid, bundle.del);
        // فهرست‌های جانبی اول ادغام می‌شوند تا امضای همگام‌سازی پایین روی وضعیت نهایی حساب شود
        try { restoreExtras(bundle.extras); } catch { /* ignore */ }
        const deletedIds = new Set(Object.keys(getTombstones(u.uid)));
        const base = stateRef.current;
        const merged = mergeStates(base, bundle.state, { deletedIds });
        const sigMerged = sigOf(merged);
        if (sigMerged === sigOf(bundle.state)) lastSigRef.current = sigMerged; // cloud already identical → no re-upload
        // ادغام فقط یک‌بار محاسبه می‌شود؛ اگر state بین این دو لحظه عوض شده بود، دوباره روی نسخهٔ تازه
        if (sigMerged !== sigOf(base)) onApplyState(prev => (prev === base ? merged : mergeStates(prev, bundle.state, { deletedIds })));
        lastSeenRef.current = bundle.updatedAt;
        // فهرست‌های جانبی: اتحاد با ابر (چیزی حذف نمی‌شود)؛ اگر چیزی فقط این‌جاست، آپلود دوباره
        try { if (extrasMissingIn(bundle.extras)) lastSigRef.current = ''; } catch { /* ignore */ }
      }
      readyRef.current = true;
      setReady(true);
      onSyncStatusChange?.('success');
      setTimeout(() => onSyncStatusChange?.('idle'), 3000);
    } catch (e: any) {
      onSyncStatusChange?.('error'); // no upload happens; will retry on focus / online / timer
      setTimeout(() => onSyncStatusChange?.('idle'), 3000);
    } finally {
      reconcilingRef.current = false;
    }
  };
  const reconcileRef = useRef(reconcile);
  reconcileRef.current = reconcile;

  // sign-in / account switch → fresh reconcile (download + merge) BEFORE any upload
  useEffect(() => {
    readyRef.current = false; setReady(false);
    lastSigRef.current = ''; prevIdsRef.current = null; lastSeenRef.current = 0;
    if (!uid) return;
    void reconcileRef.current();
  }, [uid]);

  // pick up changes made on other devices (focus / back online / every 60 s)
  useEffect(() => {
    if (!uid) return;
    const poll = async () => {
      const u = userRef.current;
      if (!u || savingRef.current || reconcilingRef.current) return;
      if (!readyRef.current) { await reconcileRef.current(); return; }
      try {
        const meta = await fetchCloudMeta(u);
        if (!meta) return;
        if (meta.by === deviceId()) { lastSeenRef.current = Math.max(lastSeenRef.current, meta.updatedAt); return; }
        if (meta.updatedAt > lastSeenRef.current) await reconcileRef.current();
      } catch { /* offline — try again later */ }
    };
    const onVis = () => { if (document.visibilityState === 'visible') void poll(); };
    window.addEventListener('focus', poll);
    window.addEventListener('online', poll);
    document.addEventListener('visibilitychange', onVis);
    const iv = setInterval(poll, 60000);
    return () => {
      window.removeEventListener('focus', poll);
      window.removeEventListener('online', poll);
      document.removeEventListener('visibilitychange', onVis);
      clearInterval(iv);
    };
  }, [uid]);

  // همگام‌سازی دوره‌ای هر ۵ دقیقه: دانلود/ادغام + ارسال تغییراتِ هنوز ارسال‌نشده (ابر در هدر می‌چرخد)
  useEffect(() => {
    if (!uid) return;
    const cycle = async () => {
      const u = userRef.current;
      if (!u || savingRef.current || reconcilingRef.current) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      // کل ابر فقط وقتی دانلود می‌شود که دستگاه دیگری چیزی آپلود کرده (مثل poll)؛ قبلاً هر ۵ دقیقه کامل دانلود+ادغام می‌شد
      if (!readyRef.current) await reconcileRef.current();
      else {
        let meta: Awaited<ReturnType<typeof fetchCloudMeta>> = null;
        try { meta = await fetchCloudMeta(u); } catch { /* offline */ }
        if (meta && meta.by !== deviceId() && meta.updatedAt > lastSeenRef.current) await reconcileRef.current();
      }
      const s = stateRef.current;
      const sig = sigOf(s);
      if (!readyRef.current || savingRef.current || reconcilingRef.current) return;
      if (sig === lastSigRef.current || s.words.length === 0) return;
      savingRef.current = true;
      onSyncStatusChange?.('syncing');
      try {
        await uploadStateToCloud(u, s);
        lastSigRef.current = sig;
        onSyncStatusChange?.('success');
      } catch {
        onSyncStatusChange?.('error');
      } finally {
        savingRef.current = false;
        setTimeout(() => onSyncStatusChange?.('idle'), 3000);
      }
    };
    const iv = setInterval(() => { void cycle(); }, 5 * 60 * 1000);
    return () => clearInterval(iv);
  }, [uid]);

  // debounced upload — only after the first successful reconcile
  useEffect(() => {
    if (!user || !readyRef.current) return;
    const ids = new Set<string>(state.words.map((w: Word) => w.id));
    if (prevIdsRef.current) {
      const removed = [...prevIdsRef.current].filter(id => !ids.has(id));
      if (removed.length) addTombstones(user.uid, removed);
    }
    prevIdsRef.current = ids;

    const sig = sigOf(state);
    if (sig === lastSigRef.current) return;
    if (savingRef.current || reconcilingRef.current) return;
    if (state.words.length === 0) return; // never auto-push an empty library
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      savingRef.current = true;
      onSyncStatusChange?.('syncing');
      try {
        await uploadStateToCloud(user, state);
        lastSigRef.current = sig;
        onSyncStatusChange?.('success');
        setTimeout(() => onSyncStatusChange?.('idle'), 3000);
      } catch (e: any) {
        onSyncStatusChange?.('error');
        showToast(e?.friendly || e?.message || 'خطا در همگام‌سازی ابری.', true);
        setTimeout(() => onSyncStatusChange?.('idle'), 3000);
      } finally {
        savingRef.current = false;
      }
    }, 3000);
    return () => clearTimeout(timerRef.current);
  }, [state, user, ready, xTick]);

  return null;
}