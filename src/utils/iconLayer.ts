import cfg from '../styles/icon-config.json';

/**
 * لایهٔ سراسری ایکون‌ها (کنار src/styles/icons.css)
 *
 * هر دکمه‌ای که فقط ایکون دارد — چه ایموجی (🔊 ✏️ 🗑 …) و چه lucide — خودکار علامت data-ico می‌گیرد؛
 * سپس icons.css آن را بدون پس‌زمینه، هم‌اندازه، هم‌وزن و با ترتیب ثابت نشان می‌دهد و ✕ را سمت چپ می‌گذارد.
 * ایموجی‌ها با ایکون هم‌خانوادهٔ lucide جایگزین می‌شوند و برچسب فارسی اضافی کنار ایکون (بستن، چاپ، …)
 * پنهان و به tooltip تبدیل می‌شود. هیچ تمرین یا صفحهٔ تازه‌ای نیاز به تنظیم ندارد.
 * استثنا: data-keep-bg یا data-no-ico روی دکمه.
 */
type IconCfg = { order: number; emojis: string[]; classes: string[] };
const ICONS = cfg.icons as Record<string, IconCfg>;
const LABELS = new Set<string>(cfg.redundantLabels);

const EMOJI = new Map<string, string>();
const CLASS = new Map<string, string>();
for (const [name, c] of Object.entries(ICONS)) {
  c.emojis.forEach(e => EMOJI.set(e.replace(/\uFE0F/g, ''), name));
  c.classes.forEach(k => CLASS.set(k, name));
}

/** متن‌های «بازگشت / بازگشت به …» (با یا بدون ←/↩) → فقط ایکون ↩ */
const BACK_TEXT = /^(?:[←→↩⬅]\s*)?بازگشت(?:\s+به\s+(?!پیش‌فرض|حالت|نسخه|اصل|داده).+?)?(?:\s*🔄)?$/;
const norm = (s: string) => s.replace(/\uFE0F/g, '').replace(/\s+/g, ' ').trim();

function nameFromSvg(svg: Element): string {
  for (const k of Array.from(svg.classList)) { const n = CLASS.get(k); if (n) return n; }
  return 'generic';
}

/** آیا این ✕ پنجره/صفحه را می‌بندد (نه پاک‌کردن ورودی یا حذف یک چیپ کوچک)؟ */
function isWindowExit(btn: HTMLElement): boolean {
  const par = btn.parentElement;
  if (par && par.querySelector(':scope > input, :scope > textarea, :scope > select')) return false;
  if (btn.closest('[role="alert"], [role="status"], .toast, [data-chip]')) return false;
  if (/(^|\s)(w|h)-(3|4|5|6)(\s|$)/.test(btn.className || '')) return false;
  return true;
}

function classify(btn: HTMLElement): void {
  btn.removeAttribute('data-ico');
  btn.removeAttribute('data-ico-emoji');
  btn.removeAttribute('data-ico-label');
  btn.removeAttribute('data-ico-dir');
  btn.removeAttribute('data-ico-list');
  btn.removeAttribute('data-ico-exit');
  if (btn.hasAttribute('data-keep-bg') || btn.hasAttribute('data-no-ico')) return;
  // دکمه‌های ناوبری/تب‌ها (نوار پایین، سایدبار، tablist) نام فارسی دارند و نباید به ایکون خالی تبدیل شوند
  if (btn.closest('nav, [role="tablist"], [role="tab"]') || btn.hasAttribute('aria-current')) return;

  const svgs = btn.querySelectorAll('svg');
  const text = norm(btn.textContent || '');

  let name = '';
  let emoji = false;
  let label = '';

  let backByText = false;
  if (svgs.length === 1) {
    if (!text) name = nameFromSvg(svgs[0]);
    else if (BACK_TEXT.test(text)) { name = 'back'; label = text; backByText = true; }
    else if (LABELS.has(text)) { name = nameFromSvg(svgs[0]); label = text; }
  } else if (svgs.length === 0 && text) {
    const whole = EMOJI.get(text);
    if (BACK_TEXT.test(text)) { name = 'back'; emoji = true; label = text; backByText = true; }
    else if (whole) { name = whole; emoji = true; }
    else {
      const parts = text.split(' ');
      if (parts.length === 2) {
        const [a, b] = parts;
        if (EMOJI.has(a) && LABELS.has(b)) { name = EMOJI.get(a)!; emoji = true; label = b; }
        else if (EMOJI.has(b) && LABELS.has(a)) { name = EMOJI.get(b)!; emoji = true; label = a; }
      }
    }
  }
  if (!name) return;
  // دکمهٔ شناور بزرگ (FAB) دست‌نخورده می‌ماند؛ فقط ضربدر استثناست
  if (name === 'generic' && btn.classList.contains('fixed')) return;

  // هر ✕ی که پنجره/صفحه را می‌بندد در واقع «یک صفحه برگشت» است → ایکون بازگشت ↩ (قرمز). ✕ِ پاک‌کردنِ فیلد و چیپ‌های کوچک دست‌نخورده می‌مانند.
  let exit = false;
  if (name === 'close' && isWindowExit(btn)) { name = 'back'; exit = true; label = label || 'بازگشت'; }
  if (backByText) exit = true;

  btn.setAttribute('data-ico', name);
  if (exit) btn.setAttribute('data-ico-exit', '');
  if (name === 'back' && !btn.getAttribute('aria-label')) btn.setAttribute('aria-label', 'بازگشت');
  if (name === 'back' && (!btn.getAttribute('title') || /^(بستن|خروج|بازگشت.*)$/.test(btn.getAttribute('title') || ''))) btn.setAttribute('title', 'بازگشت');
  // داخل لیست‌ها (واژگان، مدیریت گروهی، …) ایکون‌ها بدون کادر، کوچک‌تر و نزدیک‌تر
  if (name !== 'close' && name !== 'back' && btn.closest('.divide-y, ul, ol, table, [data-list]')) btn.setAttribute('data-ico-list', '');
  // جهت ردیف والد: در ردیف‌های dir=ltr ترتیب ایکون‌ها در CSS برعکس می‌شود تا ✕ همیشه چپ و ترتیب همه‌جا یکسان بماند
  const par = btn.parentElement;
  if (par && getComputedStyle(par).direction === 'ltr') btn.setAttribute('data-ico-dir', 'ltr');
  if (emoji) btn.setAttribute('data-ico-emoji', '');
  if (label) {
    btn.setAttribute('data-ico-label', '');
    if (!btn.getAttribute('aria-label')) btn.setAttribute('aria-label', label);
    if (!btn.getAttribute('title')) btn.setAttribute('title', label);
  } else if (name === 'close' && !btn.getAttribute('aria-label')) {
    btn.setAttribute('aria-label', 'بستن');
  }
}

let installed = false;
export function installIconLayer(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;

  const pending = new Set<Node>();
  let scheduled = false;
  const flush = () => {
    scheduled = false;
    const nodes = Array.from(pending);
    pending.clear();
    const seen = new Set<HTMLElement>();
    for (const n of nodes) {
      const el = n.nodeType === 1 ? (n as Element) : n.parentElement;
      if (!el) continue;
      const self = el.closest('button');
      if (self && !seen.has(self as HTMLElement)) { seen.add(self as HTMLElement); classify(self as HTMLElement); }
      if (n.nodeType === 1) el.querySelectorAll('button').forEach(b => { if (!seen.has(b)) { seen.add(b); classify(b); } });
    }
  };
  const queue = (n: Node) => {
    pending.add(n);
    if (!scheduled) { scheduled = true; requestAnimationFrame(flush); }
  };

  new MutationObserver(muts => {
    for (const m of muts) {
      if (m.type === 'childList') {
        m.addedNodes.forEach(queue);
        if (m.target.nodeType === 1) queue(m.target);
      } else queue(m.target);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true });

  queue(document.body);
}
