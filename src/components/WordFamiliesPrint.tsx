/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * WordFamiliesPrint.tsx — پیش‌نمایش و چاپ «خانواده واژگان»
 *
 * - ابتدا پیش‌نمایش (تمام‌صفحه) باز می‌شود؛ بالای آن آیکن «چاپ» و «بستن» است.
 * - جدول افقی (A4 landscape) با ۴ ستون: سرشاخه | فعل | اسم | صفت
 * - ترجمهٔ هر واژه زیر خودش نوشته می‌شود.
 * - اگر یک خانواده چند فعل دارد، اسم‌ها و صفت‌های هر فعل در سطرِ همان فعل می‌آیند.
 * - صفحهٔ چاپ همیشه سفید و بی‌رنگ است (مستقل از تم برنامه) و پیش‌نمایش دقیقاً همان چیدمان کاغذ A4 افقی را نشان می‌دهد.
 * - چیدمان روان است (واحد cqw): با هر عرض کاغذ (A4 افقی، عمودی، آیفون) همه‌چیز متناسب می‌شود و چیزی بریده نمی‌شود.
 * - واژهٔ بلند هرگز دو خطی نمی‌شود؛ اندازهٔ حرف‌ها خودکار کوچک می‌شود تا در یک خط جا شود.
 * - ستون فعل هیچ‌وقت خالی نمی‌ماند: اگر سطر فعلِ مشخصی ندارد، فعل سرشاخه در آن تکرار می‌شود.
 * - روی iOS Safari هم کار می‌کند: پیش‌نمایش با Portal به <body> می‌رود و هنگام چاپ
 *   بقیهٔ برنامه با CSS پنهان و پیش‌نمایش از حالت fixed به حالت عادی (چندصفحه‌ای) برمی‌گردد.
 *
 * هیچ بخش دیگری از برنامه را تغییر نمی‌دهد؛ فقط از داده‌های موجود خانواده‌ها می‌خواند.
 */
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { WordFamily, FamilyMember } from '../utils/wordFamily';
import { parseFamily } from '../utils/storage';

interface Props {
  families: WordFamily[];
  /** توضیح کوتاه فیلتر فعال، مثلاً «سطح B1 — دستهٔ Arbeit» */
  subtitle?: string;
  onClose: () => void;
}

/* ───────────── کمکی‌های نمایش ───────────── */

const mainFa = (m: FamilyMember): string => {
  const fa = (m.fa || '').trim();
  if (!fa) return '';
  const parts = fa.split(/[،,؛;\/|،]\s*|\s+یا\s+/).map(s => s.trim()).filter(s => s.length > 1);
  return parts.length > 0 ? parts[0] : fa;
};

const formatWord = (m: FamilyMember): string => {
  const de = m.word.de || '';
  const art = m.word.art || '';
  if (art && de.toLowerCase().startsWith(art.toLowerCase() + ' ')) return de;
  return art ? `${art} ${de}` : de;
};

/* ───────────── کلید یکدست واژه (مثل لِمّای wordFamily) ───────────── */

const LEAD_RE = /^(?:etw\.?|etwas|jdn\.?|jmdn\.?|jdm\.?|jmdm\.?|jemanden|jemandem|jemand|sich|der|die|das)\s+/i;

const norm = (de: string): string => {
  let s = (de || '').replace(/\s*[（(][^)）]*[)）]?/g, ' ').replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 4; i++) {
    const n = s.replace(LEAD_RE, '').trim();
    if (n === s) break;
    s = n;
  }
  return s.replace(/[.,;:!?]+$/g, '').toLowerCase().replace(/ß/g, 'ss');
};

const vKey = (de: string): string => norm(de).split(' ')[0] || '';

const stemOf = (k: string): string => k.replace(/(?:eln|ern|en|n)$/, '');

/* ───────────── ساخت سطرها: هر فعل یک سطر، اسم/صفتِ همان فعل کنارش ───────────── */

interface PrintRow {
  verb: FamilyMember | null; // null = سطرِ اسم/صفت‌هایی که مستقیم به سرشاخه برمی‌گردند (ستون فعل = خودِ فعل سرشاخه)
  nouns: FamilyMember[];
  adjs: FamilyMember[];
}

const buildRows = (f: WordFamily): PrintRow[] => {
  const head = f.members.find(m => m.role === 'head') || null;
  const verbs = f.members.filter(m => m.role === 'verb');
  const nouns = f.members.filter(m => m.role === 'noun');
  const adjs = f.members.filter(m => m.role === 'adj');

  const headKey = head ? vKey(head.word.de) : '';
  const verbRows = new Map<string, PrintRow>();
  for (const v of verbs) {
    const k = vKey(v.word.de);
    if (!k || k === headKey || verbRows.has(k)) continue;
    verbRows.set(k, { verb: v, nouns: [], adjs: [] });
  }
  const headRow: PrintRow = { verb: null, nouns: [], adjs: [] };

  // ۱) مالکِ اسم/صفت بر پایهٔ یادداشت «خانواده واژگانی» خودِ واژه‌ها (فعل‌ها اول، بعد اسم/صفت‌های واقعی)
  const owner = new Map<string, string>();
  const setOwner = (role: 'noun' | 'adj', de: string, v: string) => {
    const id = `${role}:${norm(de)}`;
    if (!owner.has(id)) owner.set(id, v);
  };
  const readNotes = (m: FamilyMember, ownV: string) => {
    if (m.isGhost) return; // ghost یادداشتِ واژهٔ دیگری را به ارث برده؛ معتبر نیست
    let fam: any;
    try { fam = parseFamily(m.word.notes); } catch { return; }
    if (!fam) return;
    (fam.nounsFa || []).forEach((e: any) => setOwner('noun', e.de, ownV));
    (fam.adjsFa || []).forEach((e: any) => setOwner('adj', e.de, ownV));
  };
  if (head) readNotes(head, '');
  verbRows.forEach((row, k) => { if (row.verb) readNotes(row.verb, k); });
  for (const m of [...nouns, ...adjs]) {
    if (m.isGhost) continue;
    let fam: any;
    try { fam = parseFamily(m.word.notes); } catch { fam = null; }
    if (!fam) continue;
    let ownV: string | null = null;
    for (const e of (fam.verbsFa || [])) {
      const k = vKey(e.de);
      if (k && k === headKey) { ownV = ''; break; }
      if (k && verbRows.has(k)) { ownV = k; break; }
    }
    if (ownV === null) continue;
    setOwner(m.role as 'noun' | 'adj', m.word.de, ownV);
    readNotes(m, ownV);
  }

  // ۲) شباهت ریشه (Verbrauch ← verbrauchen) قوی‌تر از یادداشت؛ بعد یادداشت؛ در نهایت سطرِ سرشاخه
  const candidates: { k: string; stem: string }[] = [
    { k: '', stem: stemOf(headKey) },
    ...Array.from(verbRows.keys()).map(k => ({ k, stem: stemOf(k) }))
  ];
  const pick = (role: 'noun' | 'adj', de: string): PrintRow => {
    const k = norm(de);
    let best: { k: string; stem: string } | null = null;
    for (const c of candidates) {
      if (c.stem.length >= 4 && k.startsWith(c.stem) && (!best || c.stem.length > best.stem.length)) best = c;
    }
    const ownerKey = best ? best.k : (owner.get(`${role}:${k}`) ?? '');
    return (ownerKey && verbRows.get(ownerKey)) || headRow;
  };
  for (const m of nouns) pick('noun', m.word.de).nouns.push(m);
  for (const m of adjs) pick('adj', m.word.de).adjs.push(m);

  const rows: PrintRow[] = [];
  const headHas = headRow.nouns.length > 0 || headRow.adjs.length > 0;
  if (headHas || verbRows.size === 0) rows.push(headRow);
  verbRows.forEach(r => rows.push(r));
  return rows;
};

/* ───────────── اندازهٔ ثابت کاغذ و ستون‌ها (پیش‌نمایش = چاپ) ───────────── */

const PAPER_W = 1060;          // عرض محتوای جدول بر حسب px (≈ A4 افقی با حاشیه ۸mm)
const PAPER_PAD = 16;          // حاشیهٔ داخلی کاغذ در پیش‌نمایش
const CELL_PAD = 8;            // padding افقی هر خانه
const COLS = { head: 0.16, verb: 0.24, noun: 0.30, adj: 0.30 };
const innerW = (frac: number) => Math.floor(PAPER_W * frac) - 2 * CELL_PAD - 2;

/* ───────────── جاکردن واژه در یک خط (بدون شکستن به خط دوم) ───────────── */

const FitCtx = createContext<string>('sans-serif');
let _ctx: CanvasRenderingContext2D | null = null;

const measure = (text: string, weight: number, px: number, family: string): number => {
  try {
    if (!_ctx) _ctx = document.createElement('canvas').getContext('2d');
    if (_ctx) {
      _ctx.font = `${weight} ${px}px ${family}`;
      // اگر مرورگر رشتهٔ فونت را نپذیرفت، اندازه‌گیری معتبر نیست → تخمین محافظه‌کارانه
      if (_ctx.font.indexOf(`${px}px`) === -1) return text.length * px * 0.66;
      return _ctx.measureText(text).width;
    }
  } catch { /* ignore */ }
  return text.length * px * 0.66;
};

/** بزرگ‌ترین اندازه (≤ base) که متن در maxW جا شود؛ حداقل 7px */
const fitSize = (text: string, base: number, maxW: number, family: string): number => {
  // ۸٪ حاشیهٔ ایمنی: تفاوت جزئی رندر فونت هرگز باعث بریده‌شدن واژه نشود
  const w = measure(text, 700, base, family) * 1.08;
  if (w <= maxW) return base;
  return Math.max(7, Math.floor((base * maxW / w) * 10) / 10);
};

/* ───────────── آیکن‌ها ───────────── */

const PrinterIcon: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="6 9 6 2 18 2 18 9" />
    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
    <rect x="6" y="14" width="12" height="8" />
  </svg>
);

const CloseIcon: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

/* ───────────── CSS (صفحه + چاپ) — کاملاً سفید و بی‌رنگ، مستقل از تم برنامه ───────────── */

const CSS = `
@page { size: A4 landscape; margin: 8mm; }

.wf-print-root{-webkit-text-size-adjust:100%;text-size-adjust:100%;position:fixed;top:0;right:0;bottom:0;left:0;z-index:2000;background:#fff;color:#111;color-scheme:light;overflow:auto;-webkit-overflow-scrolling:touch;font-family:inherit}
.wf-print-root *{box-sizing:border-box}
.wf-bar{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:8px;padding:10px 12px;padding-top:calc(10px + env(safe-area-inset-top, 0px));background:#fff;color:#111;border-bottom:1px solid #cfcfcf}
.wf-bar-title{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.4;text-align:right}
.wf-bar-title b{font-size:15px;color:#111}
.wf-bar-title span{font-size:12px;color:#666;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wf-btn{display:inline-flex;align-items:center;gap:6px;height:42px;padding:0 14px;border-radius:10px;border:1px solid #9a9a9a;background:#fff;color:#111;font-size:14px;font-weight:700;cursor:pointer;-webkit-tap-highlight-color:transparent;font-family:inherit}
.wf-btn-primary{background:#111;border-color:#111;color:#fff}
.wf-btn:disabled{opacity:.4}
.wf-stage{padding:12px 8px 24px;background:#fff}
.wf-scaler{margin:0 auto;overflow:visible}
.wf-paper{--u:1px;container-type:inline-size;width:${PAPER_W + 2 * PAPER_PAD}px;transform-origin:top left;margin:0;padding:${PAPER_PAD}px;background:#fff;color:#111;border:1px solid #d9d9d9}
@supports (width:1cqw){.wf-paper{--u:calc(100cqw / ${PAPER_W})}}
.wf-title{display:flex;justify-content:space-between;align-items:baseline;gap:calc(8 * var(--u));margin-bottom:calc(10 * var(--u));font-size:calc(15 * var(--u));font-weight:800;color:#111}
.wf-title small{font-weight:400;font-size:calc(11 * var(--u));color:#666}
.wf-table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:calc(11 * var(--u));direction:ltr;background:#fff}
.wf-table th{background:#f0f0f0;border:1px solid #8c8c8c;padding:calc(6 * var(--u)) calc(${CELL_PAD} * var(--u));font-size:calc(12 * var(--u));font-weight:800;text-align:center;color:#111}
.wf-table th small{display:block;font-weight:400;color:#666;font-size:calc(10 * var(--u));margin-top:1px}
.wf-table td{border:1px solid #8c8c8c;padding:calc(6 * var(--u)) calc(${CELL_PAD} * var(--u));vertical-align:top;text-align:left;color:#111;background:#fff;overflow:hidden}
.wf-fam>tr:first-child>td{border-top:2px solid #333}
.wf-table td.wf-head{text-align:center;vertical-align:middle}
.wf-it{margin-bottom:calc(6 * var(--u));break-inside:avoid;page-break-inside:avoid}
.wf-it:last-child{margin-bottom:0}
.wf-w{display:block;font-weight:700;line-height:1.3;white-space:nowrap;overflow:hidden;color:#111;font-size:calc(var(--s, 13) * var(--u))}
.wf-fa{display:block;margin-top:1px;font-size:calc(11 * var(--u));color:#555;line-height:1.4;text-align:left;overflow-wrap:anywhere}
.wf-meta{display:inline-block;margin-top:calc(5 * var(--u));border:1px solid #8c8c8c;border-radius:4px;padding:0 calc(5 * var(--u));font-size:calc(10 * var(--u));color:#333}
.wf-empty{padding:24px;text-align:center;color:#666;font-size:14px}

@media print{
  html,body{height:auto!important;min-height:0!important;overflow:visible!important;position:static!important;background:#fff!important;color:#000!important}
  body>*:not(.wf-print-root){display:none!important}
  .wf-print-root{position:static!important;top:auto!important;right:auto!important;bottom:auto!important;left:auto!important;overflow:visible!important;height:auto!important;background:#fff!important;z-index:auto!important}
  .wf-bar{display:none!important}
  .wf-stage{padding:0!important}
  .wf-scaler{width:auto!important;height:auto!important;margin:0!important}
  .wf-paper{transform:none!important;width:100%!important;margin:0!important;padding:0!important;border:0!important}
  thead{display:table-header-group}
  tr,.wf-fam{break-inside:avoid;page-break-inside:avoid}
  *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}
`;

/* ───────────── یک واژه + ترجمه‌اش زیرش ───────────── */

const Entry: React.FC<{ m: FamilyMember; w: number; isHead?: boolean }> = ({ m, w, isHead }) => {
  const family = useContext(FitCtx);
  const text = formatWord(m);
  const size = fitSize(text, isHead ? 14 : 13, w, family);
  const fa = mainFa(m);
  return (
    <div className="wf-it">
      <b className="wf-w" dir="ltr" style={{ ['--s' as any]: size } as React.CSSProperties}>{text}</b>
      {fa && <span className="wf-fa" dir="rtl">{fa}</span>}
    </div>
  );
};

const PlainHead: React.FC<{ f: WordFamily; w: number; isHead?: boolean }> = ({ f, w, isHead }) => {
  const family = useContext(FitCtx);
  const size = fitSize(f.head, isHead ? 14 : 13, w, family);
  return (
    <div className="wf-it">
      <b className="wf-w" dir="ltr" style={{ ['--s' as any]: size } as React.CSSProperties}>{f.head}</b>
      {f.headFa && <span className="wf-fa" dir="rtl">{f.headFa}</span>}
    </div>
  );
};

/* ───────────── پیش‌نمایش ───────────── */

export const FamilyPrintOverlay: React.FC<Props> = ({ families, subtitle, onClose }) => {
  const items = useMemo(
    () => families.map(f => ({
      f,
      head: f.members.find(m => m.role === 'head') || null,
      rows: buildRows(f)
    })),
    [families]
  );

  const fontFamily = useMemo(() => {
    try { return getComputedStyle(document.body).fontFamily || 'sans-serif'; } catch { return 'sans-serif'; }
  }, []);

  // مقیاس پیش‌نمایش: کاغذ همیشه با همان چیدمان A4 افقی ساخته می‌شود و فقط روی صفحه‌های کوچک کوچک نمایش داده می‌شود
  const calcScale = () => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : PAPER_W;
    return Math.min(1, Math.max(0.2, (vw - 16) / (PAPER_W + 2 * PAPER_PAD)));
  };
  const [scale, setScale] = useState<number>(calcScale);
  useEffect(() => {
    const onResize = () => setScale(calcScale());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  // ارتفاع واقعی کاغذ (بدون اثر transform) تا ارتفاع قابِ مقیاس‌شده درست تنظیم شود
  const paperRef = useRef<HTMLDivElement>(null);
  const [paperH, setPaperH] = useState(0);
  useEffect(() => {
    const el = paperRef.current;
    if (!el) return;
    const update = () => setPaperH(el.offsetHeight);
    update();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(update);
      ro.observe(el);
    }
    return () => { if (ro) ro.disconnect(); };
  }, [items, scale]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  // مستقیم داخل کلیک صدا زده می‌شود تا Safari آیفون اجازهٔ چاپ بدهد
  const doPrint = () => {
    try { window.print(); } catch { /* ignore */ }
  };

  const today = (() => {
    try { return new Date().toLocaleDateString('de-AT'); } catch { return ''; }
  })();

  const wHead = innerW(COLS.head);
  const wVerb = innerW(COLS.verb);
  const wNoun = innerW(COLS.noun);
  const wAdj = innerW(COLS.adj);
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

  return createPortal(
    <div className="wf-print-root" dir="rtl">
      <style>{CSS}</style>

      <div className="wf-bar">
        <div className="wf-bar-title">
          <b>پیش‌نمایش چاپ</b>
          <span>{items.length} خانواده{subtitle ? ` — ${subtitle}` : ''}</span>
        </div>
        <button type="button" className="wf-btn wf-btn-primary" onClick={doPrint} aria-label="چاپ" title="چاپ" disabled={items.length === 0}>
          <PrinterIcon /> چاپ
        </button>
        <button type="button" className="wf-btn" onClick={onClose} aria-label="بستن" title="بستن">
          <CloseIcon /> بستن
        </button>
      </div>

      <div className="wf-stage">
        <FitCtx.Provider value={fontFamily}>
          <div
            className="wf-scaler"
            style={{ width: (PAPER_W + 2 * PAPER_PAD) * scale, height: paperH ? paperH * scale : undefined }}
          >
          <div className="wf-paper" ref={paperRef} style={{ transform: `scale(${scale})` }}>
            <div className="wf-title" dir="ltr">
              <span>Wortfamilien{subtitle ? ` · ${subtitle}` : ''}</span>
              <small>{items.length} · {today}</small>
            </div>

            {items.length === 0 ? (
              <div className="wf-empty">خانواده‌ای برای چاپ وجود ندارد.</div>
            ) : (
              <table className="wf-table" dir="ltr">
                <colgroup>
                  <col style={{ width: pct(COLS.head) }} />
                  <col style={{ width: pct(COLS.verb) }} />
                  <col style={{ width: pct(COLS.noun) }} />
                  <col style={{ width: pct(COLS.adj) }} />
                </colgroup>
                <thead>
                  <tr>
                    <th>سرشاخه<small>Stamm</small></th>
                    <th>فعل<small>Verb</small></th>
                    <th>اسم<small>Nomen</small></th>
                    <th>صفت<small>Adjektiv</small></th>
                  </tr>
                </thead>
                {items.map(({ f, head, rows }) => (
                  <tbody className="wf-fam" key={f.id}>
                    {rows.map((r, i) => (
                      <tr key={i}>
                        {i === 0 && (
                          <td className="wf-head" rowSpan={rows.length}>
                            {head ? <Entry m={head} w={wHead} isHead /> : <PlainHead f={f} w={wHead} isHead />}
                            {f.level && <span className="wf-meta">{f.level}</span>}
                          </td>
                        )}
                        <td>
                          {r.verb
                            ? <Entry m={r.verb} w={wVerb} />
                            : head
                              ? <Entry m={head} w={wVerb} />
                              : <PlainHead f={f} w={wVerb} />}
                        </td>
                        <td>{r.nouns.map((m, j) => <Entry key={`n${j}`} m={m} w={wNoun} />)}</td>
                        <td>{r.adjs.map((m, j) => <Entry key={`a${j}`} m={m} w={wAdj} />)}</td>
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            )}
          </div>
          </div>
        </FitCtx.Provider>
      </div>
    </div>,
    document.body
  );
};
