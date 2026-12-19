import React from 'react';
import { Printer, RectangleHorizontal, RectangleVertical, Scaling, X, ZoomIn, ZoomOut } from 'lucide-react';
import {
  PRINT_SCALE_MAX, PRINT_SCALE_MIN, cyclePrintFit, stepPrintScale, togglePrintLandscape,
  usePrintFit, usePrintLandscape, usePrintScale,
} from '../utils/printLayer';

/**
 * نوار بالای هر پیش‌نمایش چاپ — فقط ایکون، بدون هیچ متن فارسی:
 * پرینتر، جهت برگه (عمودی ⇄ افقی)، «جاکردن در صفحه» (↔ پهنا / 1 یک صفحه / × خاموش، مثل Adjust to در اکسل)،
 * کوچک‌کردن/بزرگ‌کردن فونت (سراسری برای همهٔ چاپ‌ها، ماندگار) و ضربدر (گوشهٔ چپ). همهٔ پیش‌نمایش‌ها باید از همین استفاده کنند.
 * دکمهٔ پرینتر باید مستقیم داخل onClick چاپ را صدا بزند (runPrint) تا Safari اجازه دهد.
 */
const FIT_BADGE = { width: '↔', page: '1', off: '×' } as const;
const FIT_TITLE = {
  width: 'جاکردن در صفحه: فقط پهنا',
  page: 'جاکردن در صفحه: پهنا و ارتفاع (یک صفحه)',
  off: 'جاکردن در صفحه: خاموش',
} as const;

export const PrintBar: React.FC<{ onPrint: () => void; onClose: () => void; printDisabled?: boolean }> = ({ onPrint, onClose, printDisabled }) => {
  const scale = usePrintScale();
  const landscape = usePrintLandscape();
  const fit = usePrintFit();
  return (
    <div className="wpr-bar">
      <button type="button" data-ico="print" onClick={onPrint} disabled={printDisabled} aria-label="print"><Printer /></button>
      <button type="button" data-ico="orient" onClick={togglePrintLandscape} aria-label={landscape ? 'landscape' : 'portrait'} title={landscape ? 'افقی ← عمودی' : 'عمودی ← افقی'}>
        {landscape ? <RectangleHorizontal /> : <RectangleVertical />}
      </button>
      <button type="button" data-ico="fit" onClick={cyclePrintFit} aria-label={`fit ${fit}`} title={FIT_TITLE[fit]} aria-pressed={fit !== 'off'} style={{ position: 'relative' }}>
        <Scaling />
        <span aria-hidden style={{ position: 'absolute', bottom: 1, right: 3, fontSize: 10, fontWeight: 700, lineHeight: 1 }}>{FIT_BADGE[fit]}</span>
      </button>
      <button type="button" data-ico="zoomOut" onClick={() => stepPrintScale(-1)} disabled={scale <= PRINT_SCALE_MIN} aria-label="smaller font"><ZoomOut /></button>
      <button type="button" data-ico="zoomIn" onClick={() => stepPrintScale(1)} disabled={scale >= PRINT_SCALE_MAX} aria-label="larger font"><ZoomIn /></button>
      <button type="button" data-ico="close" onClick={onClose} aria-label="close"><X /></button>
    </div>
  );
};
