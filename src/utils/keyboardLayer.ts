/**
 * keyboardLayer.ts — خاموش‌کردن تصحیح خودکار کیبورد در همهٔ کادرهای نوشتن برنامه
 * (کادرهای فعلی و آینده؛ مثل iconLayer و printLayer یک بار در main.tsx نصب می‌شود)
 */
const FIELDS =
  'textarea, [contenteditable]:not([contenteditable="false"]), input:not([type]), input[type="text"], input[type="search"]';

const apply = (el: Element): void => {
  el.setAttribute('autocorrect', 'off');
  el.setAttribute('spellcheck', 'false');
};

const scan = (root: Element): void => {
  if (root.matches(FIELDS)) apply(root);
  root.querySelectorAll(FIELDS).forEach(apply);
};

export function installKeyboardLayer(): void {
  scan(document.body);
  new MutationObserver(records => {
    records.forEach(r => r.addedNodes.forEach(n => { if (n instanceof Element) scan(n); }));
  }).observe(document.body, { childList: true, subtree: true });
}
