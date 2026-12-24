/** گوشی (به‌خصوص آیکون صفحهٔ اصلی) نسخهٔ قدیمی را نگه می‌دارد؛ اگر نسخهٔ تازه منتشر شده بود، یک بار بازخوانی می‌شود */
declare const __BUILD__: string;

export function autoUpdate() {
  if (!import.meta.env.PROD) return;
  const check = async () => {
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' });
      const { v } = await r.json();
      if (!v || v === __BUILD__ || sessionStorage.getItem('wb_updated') === v) return;
      if (Array.from(document.querySelectorAll('video, audio')).some(m => !(m as HTMLMediaElement).paused && !(m as HTMLMediaElement).muted)) return;
      sessionStorage.setItem('wb_updated', v);
      const url = new URL(location.href);
      url.searchParams.set('v', v);
      location.replace(url);
    } catch { /* آفلاین */ }
  };
  check();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
}
