/**
 * shadowDriver.ts — یک رابط واحد برای پخش: فایل/لینک مستقیم (HTMLMediaElement) یا یوتیوب (IFrame API رسمی)
 * تا ShadowingTrainer برای هر دو منبع یک منطق (پخش جمله، توقف خودکار در پایان جمله، سرعت) داشته باشد.
 */

/** سرعت‌های پخش (تمرین شدوئینگ و تماشای ویدیو) */
export const RATES = [0.5, 0.75, 1, 1.25] as const;

export interface MediaDriver {
  play(): Promise<void>;
  pause(): void;
  seek(t: number): void;
  time(): number;
  setRate(r: number): void;
  duration(): number;
  ended(): boolean;
  setMuted(m: boolean): void;
}

export function htmlDriver(m: HTMLMediaElement): MediaDriver {
  return {
    async play() {
      if (m.readyState < 1) {
        await new Promise<void>(res => { m.addEventListener('loadedmetadata', () => res(), { once: true }); setTimeout(res, 4000); });
      }
      await m.play();
    },
    pause: () => m.pause(),
    seek: t => { try { m.currentTime = Math.max(0, t); } catch { /* ignore */ } },
    time: () => m.currentTime,
    setRate: r => {
      m.playbackRate = r;
      (m as any).preservesPitch = true; (m as any).webkitPreservesPitch = true; (m as any).mozPreservesPitch = true;
    },
    duration: () => (Number.isFinite(m.duration) ? m.duration : 0),
    ended: () => m.ended,
    setMuted: v => { m.muted = v; },
  };
}

let ytApi: Promise<any> | null = null;
/** اسکریپت رسمی https://www.youtube.com/iframe_api را فقط یک‌بار بارگذاری می‌کند */
export function loadYouTubeApi(): Promise<any> {
  const w = window as any;
  if (w.YT && w.YT.Player) return Promise.resolve(w.YT);
  if (!ytApi) {
    ytApi = new Promise((resolve, reject) => {
      const prev = w.onYouTubeIframeAPIReady;
      w.onYouTubeIframeAPIReady = () => { try { prev?.(); } catch { /* ignore */ } resolve(w.YT); };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      s.onerror = () => { ytApi = null; reject(new Error('yt-script')); };
      document.head.appendChild(s);
      setTimeout(() => { if (!(w.YT && w.YT.Player)) { ytApi = null; reject(new Error('yt-timeout')); } }, 15000);
    });
  }
  return ytApi;
}

/**
 * getCurrentTime() یوتیوب بعد از seekTo چند ده میلی‌ثانیه همان زمان قبلی را می‌دهد؛
 * بدون این «هدف موقت» حلقهٔ توقف خودکار بلافاصله بعد از «پخش دوباره» دوباره می‌ایستاد.
 */
export function youTubeDriver(p: any): MediaDriver {
  let target: number | null = null;
  let targetAt = 0;
  return {
    async play() { p.playVideo(); },
    pause: () => { try { p.pauseVideo(); } catch { /* ignore */ } },
    seek: t => { target = Math.max(0, t); targetAt = Date.now(); try { p.seekTo(target, true); } catch { /* ignore */ } },
    time: () => {
      let real = 0;
      try { real = Number(p.getCurrentTime()) || 0; } catch { /* ignore */ }
      if (target != null) {
        if (Math.abs(real - target) < 0.4 || Date.now() - targetAt > 1500) target = null;
        else return target;
      }
      return real;
    },
    setRate: r => { try { p.setPlaybackRate(r); } catch { /* ignore */ } },
    duration: () => { try { return Number(p.getDuration()) || 0; } catch { return 0; } },
    setMuted: v => { try { v ? p.mute() : p.unMute(); } catch { /* ignore */ } },
    ended: () => { try { return p.getPlayerState() === 0; } catch { return false; } },
  };
}

export const ytErrorMessage = (code: number): string => {
  if (code === 101 || code === 150) return 'صاحب این ویدیو اجازهٔ پخش در برنامه‌های دیگر را نداده است. ویدیوی دیگری انتخاب کن یا فایلش را مستقیم اضافه کن.';
  if (code === 100) return 'این ویدیو پیدا نشد (حذف یا خصوصی شده).';
  if (code === 2) return 'شناسهٔ ویدیو نامعتبر است.';
  return 'پخش ویدیوی یوتیوب با خطا روبه‌رو شد.';
};
