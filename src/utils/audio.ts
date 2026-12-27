
import { stripHeadAnnotation } from '../data/verbPrep';

export interface SpeakOptions {
  rate?: number;
  vreg?: string;
  voiceName?: string;
  /** true = ausschließlich Browser-Stimme (kein Cloud-Worker) */
  forceBrowser?: boolean;
  onEnd?: () => void;
  onErr?: (msg: string) => void;
}

function getSpeechSynthesis(): SpeechSynthesis | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }
  return window.speechSynthesis;
}

/** Registry of HTMLAudio elements created for cloud playback — all stopped on stopSpeaking(). */
const liveAudios = new Set<HTMLAudioElement>();
function stopAllAudio(): void {
  liveAudios.forEach(a => { try { a.pause(); a.currentTime = 0; } catch { /* ignore */ } });
  liveAudios.clear();
}
function trackAudio(a: HTMLAudioElement): HTMLAudioElement {
  liveAudios.add(a);
  const cleanup = () => { liveAudios.delete(a); };
  a.addEventListener('ended', cleanup, { once: true });
  a.addEventListener('error', cleanup, { once: true });
  return a;
}

function isGermanVoice(voice: SpeechSynthesisVoice): boolean {
  return /^de(?:-|$)/i.test(voice.lang.trim());
}

export function getGermanVoices(): SpeechSynthesisVoice[] {
  const synth = getSpeechSynthesis();
  if (!synth) return [];

  try {
    return synth.getVoices().filter(isGermanVoice);
  } catch (e) {
    console.warn('Failed to get German voices:', e);
    return [];
  }
}

/**
 * Wait for Safari to expose its available voices.
 * Resolves with the available German voices, even if the list stays empty.
 */
export function getGermanVoicesAsync(
  maxWaitMs = 2500
): Promise<SpeechSynthesisVoice[]> {
  const synth = getSpeechSynthesis();
  if (!synth) return Promise.resolve([]);

  return new Promise(resolve => {
    let finished = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = () => {
      if (finished) return;
      finished = true;

      if (timer !== undefined) clearTimeout(timer);
      synth.removeEventListener('voiceschanged', checkVoices);

      resolve(getGermanVoices());
    };

    const checkVoices = () => {
      if (getGermanVoices().length > 0) {
        finish();
      }
    };

    synth.addEventListener('voiceschanged', checkVoices);

    timer = setTimeout(finish, maxWaitMs);

    // Safari may already have voices available.
    checkVoices();
  });
}

export function stopSpeaking(): void {
  speakGeneration++;
  endLong();
  stopAllAudio();
  const synth = getSpeechSynthesis();
  if (!synth) return;

  try {
    synth.cancel();
  } catch (e) {
    console.warn('Failed to stop speech:', e);
  }
}

/** Worker address for cloud TTS (set in Settings); cached per session. */
let ttsWorkerBase: string | null | undefined;

/**
 * شمارندهٔ نسل پخش: هر بار stopSpeaking یا speak جدید، زنجیرهٔ onEndِ پخش قبلی باطل می‌شود
 * تا مثالِ کارت قبلی هنگام رفتن به کارت بعدی به‌اشتباه پخش نشود.
 */
let speakGeneration = 0;

export function getTtsWorkerBase(): string | null {
  if (ttsWorkerBase !== undefined) return ttsWorkerBase;
  try { ttsWorkerBase = (localStorage.getItem('wort.ttsWorker') || '').trim().replace(/\/+$/, '') || null; }
  catch { ttsWorkerBase = null; }
  return ttsWorkerBase;
}
export function setTtsWorkerBase(url: string): void {
  try {
    const v = (url || '').trim().replace(/\/+$/, '');
    if (v) localStorage.setItem('wort.ttsWorker', v); else localStorage.removeItem('wort.ttsWorker');
    ttsWorkerBase = v || null;
  } catch { /* ignore */ }
}

/** پایان/قطعِ پخش متن بلند — تا دکمهٔ «توقف» همیشه به حالت اول برگردد. */
let longEnd: (() => void) | null = null;
function endLong(): void { const f = longEnd; longEnd = null; f?.(); }

/** تکه کردن متن در مرز جمله (و در صورت نیاز کلمه) */
function splitLong(text: string, max = 180): string[] {
  const out: string[] = [];
  let cur = '';
  const push = () => { if (cur) out.push(cur); cur = ''; };
  for (const sentence of text.replace(/\s+/g, ' ').trim().split(/(?<=[.!?…:;])\s/)) {
    if (cur && cur.length + sentence.length + 1 > max) push();
    for (const w of sentence.split(' ')) {
      if (cur && cur.length + w.length + 1 > max) push();
      cur = cur ? `${cur} ${w}` : w;
    }
  }
  push();
  return out;
}

/**
 * پخش متن بلند (مثلاً متن Lesen): تکه‌تکه، چون نه Worker و نه صدای مرورگر متن طولانی را
 * یک‌جا پخش نمی‌کنند. بدون await تا iOS اجازهٔ پخش را از همان لمس دکمه بگیرد.
 */
export function speakLong(rawText: string, opts: { onEnd?: () => void; onErr?: (msg: string) => void } = {}): void {
  stopSpeaking();
  const chunks = splitLong(String(rawText || ''));
  if (!chunks.length) { opts.onEnd?.(); return; }
  const gen = speakGeneration;
  longEnd = opts.onEnd || null;
  const alive = () => gen === speakGeneration;
  const fail = (msg: string) => { if (!alive()) return; opts.onErr?.(msg); stopSpeaking(); };

  const browser = (from: number) => {
    const synth = getSpeechSynthesis();
    if (!synth) return fail('مرورگر شما از پخش صدا پشتیبانی نمی‌کند.');
    const voices = getGermanVoices();
    const voice = voices.find(v => /^de-DE$/i.test(v.lang)) || voices[0];
    synth.cancel();
    const queue = chunks.slice(from).map((c, i, all) => {
      const u = new SpeechSynthesisUtterance(c);
      u.lang = 'de-DE';
      u.rate = 0.85;
      if (voice) u.voice = voice;
      u.onerror = e => { if (e.error !== 'interrupted' && e.error !== 'canceled') fail(`خطا در پخش صدا: ${e.error}`); };
      if (i === all.length - 1) u.onend = () => { if (alive()) endLong(); };
      return u;
    });
    // نگه‌داشتن ارجاع: بعضی مرورگرها utterance بی‌ارجاع را حذف می‌کنند و onend نمی‌آید
    longQueue = queue;
    queue.forEach(u => synth.speak(u));
  };

  const base = getTtsWorkerBase();
  if (!base) return browser(0);

  // یک عنصر Audio برای همهٔ تکه‌ها (iOS فقط همان عنصرِ فعال‌شده با لمس را ادامه می‌دهد)
  const audio = new Audio();
  let i = 0;
  let fellBack = false;
  const fallback = () => { if (!alive() || fellBack) return; fellBack = true; audio.pause(); browser(i); };
  const play = () => {
    audio.src = `${base}/?lang=de&text=${encodeURIComponent(chunks[i])}`;
    liveAudios.add(audio);
    void audio.play().catch(() => fallback());
  };
  audio.addEventListener('ended', () => {
    if (!alive() || fellBack) return;
    if (++i < chunks.length) play(); else endLong();
  });
  audio.addEventListener('error', fallback);
  play();
}
let longQueue: SpeechSynthesisUtterance[] = [];

/** Tries the cloud worker (fast CDN-cached mp3). Resolves true if played. */
function speakCloud(text: string, opts: SpeakOptions): boolean {
  const base = getTtsWorkerBase();
  if (!base) return false;
  try {
    const url = `${base}/?lang=de&text=${encodeURIComponent(text)}`;
    const audio = trackAudio(new Audio(url));
    audio.lang = 'de-DE';
    if (opts.rate) audio.playbackRate = Math.min(1.4, Math.max(0.5, opts.rate));
    if (opts.onEnd) audio.addEventListener('ended', opts.onEnd, { once: true });
    if (opts.onErr) audio.addEventListener('error', () => opts.onErr!('پخش صدای ابری ناموفق بود.'), { once: true });
    void audio.play().catch(() => { if (opts.onErr) opts.onErr('مرورگر اجازهٔ پخش نداد.'); liveAudios.delete(audio); });
    return true;
  } catch { return false; }
}

export async function speak(
  rawText: string,
  options?: SpeakOptions | ((msg: string) => void)
): Promise<void> {
  // پسوند «حرف اضافه + حالت» سرِ واژه (warten auf +A) تلفظ نمی‌شود — فقط واژهٔ خودش خوانده می‌شود
  const text = stripHeadAnnotation(String(rawText || '').replace(/\s*\|\s*/g, ', '));
  const synth = getSpeechSynthesis();
  const forceBrowser =
    typeof options === 'object' && options !== null && options.forceBrowser === true;

  // هر پخش جدید نسل قبلی را باطل می‌کند (زنجیرهٔ onEnd پخش پیشین دیگر اجرا نمی‌شود)
  speakGeneration++;
  endLong();

  // Cloud first: if a worker is configured, prefer the high-quality mp3 (works identically on iOS).
  // Skipped when the caller explicitly wants the browser voice.
  if (!forceBrowser && getTtsWorkerBase()) {
    const optsCloud: SpeakOptions = typeof options === 'object' && options !== null ? options : {};
    stopSpeaking();
    const gen = speakGeneration;
    const cloudOpts: SpeakOptions = optsCloud.onEnd
      ? { ...optsCloud, onEnd: () => { if (gen === speakGeneration) optsCloud.onEnd!(); } }
      : optsCloud;
    if (speakCloud(text, cloudOpts)) return;
    // cloud failed → fall through to browser TTS below
  }

  const opts: SpeakOptions =
    typeof options === 'object' && options !== null ? options : {};

  const reportError = (msg: string) => {
    if (typeof options === 'function') {
      options(msg);
    } else {
      opts.onErr?.(msg);
    }
  };

  if (!synth || !text?.trim()) {
    if (!synth) reportError('مرورگر شما از پخش صدا پشتیبانی نمی‌کند.');
    return;
  }

  try {
    // On iOS, the voice list may not be ready immediately.
    let voices = getGermanVoices();

    if (voices.length === 0) {
      voices = await getGermanVoicesAsync();
    }

    // Do not interrupt a newer utterance while waiting for voices.
    synth.cancel();

    // نسل این پخش — اگر تا لحظهٔ پایان، stopSpeaking یا پخش تازه‌ای بیاید، onEnd اجرا نمی‌شود
    const gen = speakGeneration;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = opts.vreg || 'de-DE';
    utterance.rate =
      opts.rate != null && Number.isFinite(opts.rate)
        ? Math.max(0.1, Math.min(10, opts.rate))
        : 0.85;

    let selectedVoice: SpeechSynthesisVoice | undefined;

    if (opts.voiceName) {
      selectedVoice = voices.find(v => v.name === opts.voiceName);
    }

    if (!selectedVoice && opts.vreg) {
      const requestedLang = opts.vreg.toLowerCase();

      selectedVoice = voices.find(
        v => v.lang.toLowerCase() === requestedLang
      );
    }

    if (!selectedVoice) {
      selectedVoice = voices.find(
        v => /^de-DE$/i.test(v.lang)
      );
    }

    if (!selectedVoice) {
      selectedVoice = voices[0];
    }

    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }

    if (opts.onEnd) {
      utterance.onend = () => { if (gen === speakGeneration) opts.onEnd!(); };
    }

    utterance.onerror = event => {
      // قطعِ عمدی صدا (stopSpeaking هنگام رد کردن کارت) خطا نیست — پیام خطا فقط برای خطای واقعی
      if (event.error === 'interrupted' || event.error === 'canceled') return;
      opts.onErr?.(`خطا در پخش تلفظ: ${event.error}`);
    };

    synth.speak(utterance);
  } catch (e) {
    console.error('Speech synthesis error:', e);
    reportError('پخش تلفظ با خطا مواجه شد.');
  }
}

/** Pre-warms the cloud TTS cache for the given texts (skips failures silently). */
export async function prewarmTts(texts: string[], onProgress?: (done: number, total: number) => void): Promise<void> {
  const base = getTtsWorkerBase();
  if (!base) throw new Error('آدرس Worker ثبت نشده است.');
  let done = 0;
  for (const t of texts) {
    const s = t.trim();
    if (!s) { done++; continue; }
    try { await fetch(`${base}/?lang=de&text=${encodeURIComponent(s)}`); } catch { /* skip */ }
    done++;
    if (onProgress && done % 10 === 0) onProgress(done, texts.length);
  }
  if (onProgress) onProgress(texts.length, texts.length);
}
