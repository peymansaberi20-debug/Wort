/** دکمهٔ تمام‌صفحهٔ خودِ پخش‌کننده را در iframeهایی که اسکریپت بیرونی می‌سازد (YouGlish) از کار می‌اندازد */
export function noNativeFullscreen(root: HTMLElement): () => void {
  const lock = (f: HTMLIFrameElement) => {
    if (f.dataset.noFs) return;
    f.dataset.noFs = '1';
    f.removeAttribute('allowfullscreen');
    f.removeAttribute('webkitallowfullscreen');
    f.removeAttribute('mozallowfullscreen');
    const allow = (f.getAttribute('allow') || 'autoplay; encrypted-media').split(';').map(x => x.trim()).filter(x => x && !x.startsWith('fullscreen'));
    f.setAttribute('allow', [...allow, "fullscreen 'none'"].join('; '));
    // مجوزها فقط هنگام بارگذاری خوانده می‌شوند؛ پس همان نشانی یک بار دوباره بارگذاری می‌شود
    const src = f.getAttribute('src');
    if (src) f.setAttribute('src', src);
  };
  const scan = () => root.querySelectorAll('iframe').forEach(lock);
  scan();
  const mo = new MutationObserver(scan);
  mo.observe(root, { childList: true, subtree: true });
  return () => mo.disconnect();
}
