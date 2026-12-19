/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * WordFamiliesPrint.tsx — پیش‌نمایش و چاپ «خانواده واژگان»
 *
 * - ابتدا پیش‌نمایش (تمام‌صفحه) باز می‌شود؛ بالای آن آیکن «چاپ» و «بستن» است.
 * - جدول عمودی (A4 portrait، مثل بقیهٔ برگه‌های برنامه) با ۴ ستون: سرشاخه | فعل | اسم | صفت
 * - ترجمهٔ هر واژه زیر خودش نوشته می‌شود.
 * - اگر یک خانواده چند فعل دارد، اسم‌ها و صفت‌های هر فعل در سطرِ همان فعل می‌آیند.
 * - صفحهٔ چاپ همیشه سفید و بی‌رنگ است (مستقل از تم برنامه) و پیش‌نمایش دقیقاً همان چیدمان کاغذ A4 عمودی را نشان می‌دهد.
 * - چیدمان روان است (واحد cqw): با هر عرض کاغذ (A4، آیفون) همه‌چیز متناسب می‌شود و چیزی بریده نمی‌شود.
 * - واژهٔ بلند هرگز دو خطی نمی‌شود؛ اندازهٔ حرف‌ها خودکار کوچک می‌شود تا در یک خط جا شود.
 * - ستون فعل هیچ‌وقت خالی نمی‌ماند: اگر سطر فعلِ مشخصی ندارد، فعل سرشاخه در آن تکرار می‌شود.
 * - روی iOS Safari هم کار می‌کند: پیش‌نمایش با Portal به <body> می‌رود و هنگام چاپ
 *   بقیهٔ برنامه با CSS پنهان و پیش‌نمایش از حالت fixed به حالت عادی (چندصفحه‌ای) برمی‌گردد.
 *
 * هیچ بخش دیگری از برنامه را تغییر نمی‌دهد؛ فقط از داده‌های موجود خانواده‌ها می‌خواند.
 */
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { lockScroll, unlockScroll } from './ModalBackdrop';
import { WordFamily, FamilyMember } from '../utils/wordFamily';
import { parseFamily } from '../utils/storage';
import { PrintBar } from './PrintBar';
import { PRINT_PAPER_PX, runPrint, usePrintLandscape, usePrintScale, watchPrintDirections, watchPrintFit } from '../utils/printLayer';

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

const PAPER_W = PRINT_PAPER_PX.portrait;   // عرض محتوای جدول بر حسب px (= A4 عمودی منهای حاشیهٔ ۱۳mm ← 184mm)؛ افقی: PRINT_PAPER_PX.landscape
const PAPER_PAD = 16;          // حاشیهٔ داخلی کاغذ در پیش‌نمایش
const CELL_PAD = 8;            // padding افقی هر خانه
const COLS = { head: 0.17, verb: 0.24, noun: 0.295, adj: 0.295 };
const innerW = (frac: number, paperW: number = PAPER_W) => Math.floor(paperW * frac) - 2 * CELL_PAD - 2;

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

/* ───────────── CSS (صفحه + چاپ) — کاملاً سفید و بی‌رنگ، مستقل از تم برنامه ───────────── */

const CSS = `
.wf-print-root{-webkit-text-size-adjust:100%;text-size-adjust:100%;position:fixed;top:0;right:0;bottom:0;left:0;z-index:2000;background:#fff;color:#000;color-scheme:light;overflow:auto;-webkit-overflow-scrolling:touch;font-family:inherit}
.wf-print-root *{box-sizing:border-box}
.wf-stage{padding:12px 8px 24px;background:#fff}
.wf-scaler{margin:0 auto;overflow:visible}
.wf-paper{--u:1px;--v:calc(1px * var(--wpr-fs, 1));width:${PAPER_W + 2 * PAPER_PAD}px;transform-origin:top left;margin:0;padding:${PAPER_PAD}px;background:#fff;color:#000;border:1px solid #000}
.wf-title{display:flex;justify-content:space-between;align-items:baseline;gap:calc(8 * var(--u));margin-bottom:calc(10 * var(--u));font-size:calc(14 * var(--v));font-weight:700;color:#000}
.wf-title small{font-weight:400;font-size:calc(11 * var(--v));color:#000}
.wf-table{zoom:var(--wpr-fit,1);width:100%;border-collapse:collapse;table-layout:fixed;font-size:calc(11 * var(--v));direction:ltr;background:#fff}
.wf-table th{background:#fff;border:1px solid #000;padding:calc(6 * var(--u)) calc(${CELL_PAD} * var(--u));font-size:calc(12 * var(--v));font-weight:800;text-align:center;color:#000}
.wf-table th small{display:block;font-weight:400;color:#000;font-size:calc(10 * var(--v));margin-top:1px}
.wf-table td{border:1px solid #000;padding:calc(6 * var(--u)) calc(${CELL_PAD} * var(--u));vertical-align:top;text-align:left;color:#000;background:#fff;overflow:hidden}
.wf-table .wf-title-row th{border:0;padding:0;text-align:left}
.wf-fam>tr:first-child>td{border-top:2px solid #000}
.wf-table td.wf-head{text-align:center;vertical-align:middle}
.wf-it{margin-bottom:calc(6 * var(--u));break-inside:avoid;page-break-inside:avoid}
.wf-it:last-child{margin-bottom:0}
.wf-w{display:block;font-weight:700;line-height:1.3;overflow-wrap:anywhere;word-break:break-word;color:#000;font-size:calc(var(--s, 13) * var(--u))}
.wf-fa{display:block;margin-top:1px;font-size:calc(11 * var(--v));color:#000;line-height:1.4;text-align:right;overflow-wrap:anywhere}
.wf-meta{display:inline-block;margin-top:calc(5 * var(--u));border:1px solid #000;border-radius:4px;padding:0 calc(5 * var(--u));font-size:calc(10 * var(--v));color:#000}
.wf-empty{padding:24px;text-align:center;color:#000;font-size:14px}

@media print{
  html,body{height:auto!important;min-height:0!important;overflow:visible!important;position:static!important;background:#fff!important;color:#000!important}
    .wf-print-root{position:static!important;top:auto!important;right:auto!important;bottom:auto!important;left:auto!important;overflow:visible!important;height:auto!important;background:#fff!important;z-index:auto!important}
  .wpr-bar{display:none!important}
  .wf-paper{border:0!important}
  .wf-stage{padding:0!important}
  .wf-scaler{width:auto!important;height:auto!important;margin:0!important}
  .wf-paper{transform:none!important;width:100%!important;margin:0!important;padding:0!important;border:0!important}
  thead{display:table-header-group;break-inside:avoid;page-break-inside:avoid}
  .wf-paper{zoom:.9}
  tr,.wf-fam{break-inside:avoid;page-break-inside:avoid}
  .wf-group[data-brk]{break-before:page;page-break-before:always}
  thead{display:table-header-group!important}
  *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}
`;

/* ───────────── یک واژه + ترجمه‌اش زیرش ───────────── */

const Entry: React.FC<{ m: FamilyMember; w: number; isHead?: boolean }> = ({ m, w, isHead }) => {
  const family = useContext(FitCtx);
  const sc = usePrintScale();
  const text = formatWord(m);
  const size = fitSize(text, (isHead ? 14 : 13) * sc, w, family);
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
  const sc = usePrintScale();
  const size = fitSize(f.head, (isHead ? 14 : 13) * sc, w, family);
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

  // اگر خانواده‌ها چند سطح زبانی دارند: هر سطح یک جدول جدا (سرصفحهٔ خودش) و از صفحهٔ تازه شروع می‌شود
  const groups = useMemo(() => {
    const order = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
    const lv = (x: string) => { const i = order.indexOf((x || '').toUpperCase()); return i < 0 ? 99 : i; };
    const levels = Array.from(new Set(items.map(i => i.f.level || '')));
    if (levels.length <= 1) return [{ level: levels[0] || '', list: items }];
    return levels.sort((a, b) => lv(a) - lv(b) || a.localeCompare(b)).map(level => ({ level, list: items.filter(i => (i.f.level || '') === level) }));
  }, [items]);

  const fontFamily = useMemo(() => {
    try { return getComputedStyle(document.body).fontFamily || 'sans-serif'; } catch { return 'sans-serif'; }
  }, []);

  // مقیاس پیش‌نمایش: کاغذ همیشه با همان چیدمان A4 عمودی ساخته می‌شود و فقط روی صفحه‌های کوچک کوچک نمایش داده می‌شود
  const landscape = usePrintLandscape();
  const paperW = landscape ? PRINT_PAPER_PX.landscape : PRINT_PAPER_PX.portrait;
  const calcScale = () => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : paperW;
    return Math.min(1, Math.max(0.2, (vw - 16) / (paperW + 2 * PAPER_PAD)));
  };
  const [scale, setScale] = useState<number>(calcScale);
  useEffect(() => {
    setScale(calcScale());
    const onResize = () => setScale(calcScale());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [paperW]);

  // ارتفاع واقعی کاغذ (بدون اثر transform) تا ارتفاع قابِ مقیاس‌شده درست تنظیم شود
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => (rootRef.current ? watchPrintDirections(rootRef.current) : undefined), [items]);
  useEffect(() => (rootRef.current ? watchPrintFit(rootRef.current) : undefined), []);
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
  }, [items, scale, paperW]);

  useEffect(() => {
    lockScroll();
    // capture + stopPropagation: Escape فقط پیش‌نمایش چاپ را می‌بندد، نه پنجرهٔ زیرین
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => {
      unlockScroll();
      window.removeEventListener('keydown', onKey, true);
    };
  }, [onClose]);

  // مستقیم داخل کلیک صدا زده می‌شود تا Safari آیفون اجازهٔ چاپ بدهد
  const doPrint = () => {
    runPrint('Wortfamilien');
  };

  const today = (() => {
    try { return new Date().toLocaleDateString('de-AT'); } catch { return ''; }
  })();

  const wHead = innerW(COLS.head, paperW);
  const wVerb = innerW(COLS.verb, paperW);
  const wNoun = innerW(COLS.noun, paperW);
  const wAdj = innerW(COLS.adj, paperW);
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

  return createPortal(
    <div className="wf-print-root" data-print-root dir="rtl" ref={rootRef}>
      <style>{CSS}</style>

      <PrintBar onPrint={doPrint} onClose={onClose} printDisabled={items.length === 0} />

      <div className="wf-stage">
        <FitCtx.Provider value={fontFamily}>
          <div
            className="wf-scaler"
            style={{ width: (paperW + 2 * PAPER_PAD) * scale, height: paperH ? paperH * scale : undefined }}
          >
          <div className="wf-paper" ref={paperRef} style={{ width: paperW + 2 * PAPER_PAD, transform: `scale(${scale})` }}>
            {items.length === 0 ? (
              <div className="wf-empty">خانواده‌ای برای چاپ وجود ندارد.</div>
            ) : (
              groups.map((g, gi) => (
                <div className="wf-group" key={g.level || `g${gi}`}>
                  <table className="wf-table" dir="ltr">
                    <colgroup>
                      <col style={{ width: pct(COLS.head) }} />
                      <col style={{ width: pct(COLS.verb) }} />
                      <col style={{ width: pct(COLS.noun) }} />
                      <col style={{ width: pct(COLS.adj) }} />
                    </colgroup>
                    <thead>
                      <tr className="wf-title-row">
                        <th colSpan={4}>
                          <div className="wf-title" dir="ltr">
                            <span>Wortfamilien{subtitle ? ` · ${subtitle}` : ''}{groups.length > 1 && g.level ? ` · ${g.level}` : ''}</span>
                            <small>{g.list.length} · {today}</small>
                          </div>
                        </th>
                      </tr>
                      <tr>
                        <th>سرشاخه<small>Stamm</small></th>
                        <th>فعل<small>Verb</small></th>
                        <th>اسم<small>Nomen</small></th>
                        <th>صفت<small>Adjektiv</small></th>
                      </tr>
                    </thead>
                {g.list.map(({ f, head, rows }) => (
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
                </div>
              ))
            )}
          </div>
          </div>
        </FitCtx.Provider>
      </div>
    </div>,
    document.body
  );
};
