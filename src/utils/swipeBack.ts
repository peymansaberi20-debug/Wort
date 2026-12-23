/**
 * «برگشت یک صفحه» برای سوایپ: همان دکمهٔ بازگشت/بستنی را می‌زند که بالاترین صفحهٔ باز دارد،
 * تا هر صفحه با منطق خودش بسته شود.
 */
const BACK_BUTTONS = [
  '[data-back-exit]', '[data-back]',
  'button[title="بازگشت"]', 'button[title="بازگشت به پروفایل قبلی"]', 'button[title="خروج از تمرین"]',
  'button[title^="بستن"]', 'button[aria-label^="بستن"]'
].join(',');

/** پخش‌کنندهٔ کوچک و پیام‌ها «صفحه» نیستند */
const IGNORE = '[data-pod-dock], [role="status"], [role="alert"]';

const isVisible = (el: Element) => {
  for (let n: Element | null = el; n; n = n.parentElement) {
    const s = getComputedStyle(n);
    if (s.display === 'none' || s.visibility === 'hidden' || n.hasAttribute('hidden') || n.classList.contains('hidden')) return false;
  }
  return true;
};

/** بالاترین پنجرهٔ باز (بیشترین z-index؛ در تساوی، آخرین در DOM) */
function topDialog(): HTMLElement | null {
  let top: HTMLElement | null = null;
  let topZ = -Infinity;
  document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"]').forEach(d => {
    if (!isVisible(d)) return;
    const z = Number(getComputedStyle(d).zIndex) || 0;
    if (z >= topZ) { top = d; topZ = z; }
  });
  return top;
}

/** true = یک لایه بسته شد؛ false = چیزی روی صفحه نبود و App باید خودش برگردد */
export function pressBack(): boolean {
  const dialog = topDialog();
  const click = (root: ParentNode) => {
    const list = Array.from(root.querySelectorAll<HTMLButtonElement>(BACK_BUTTONS))
      .filter(b => !b.disabled && !b.closest(IGNORE) && isVisible(b));
    const btn = list[list.length - 1];
    btn?.click();
    return !!btn;
  };
  if (dialog && click(dialog)) return true;
  // پنل‌هایی که با history باز می‌شوند (منوی درختی، پخش‌کننده، پنجرهٔ پادکست)
  const st = window.history.state;
  if (st?.wbSheet || st?.wbPod || st?.wbPodLvl) { window.history.back(); return true; }
  if (dialog) {
    // پنجرهٔ بدون دکمهٔ بستن: همان رفتار کلید Escape. صفحهٔ زیرین هرگز عوض نمی‌شود.
    dialog.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    return true;
  }
  return click(document);
}
