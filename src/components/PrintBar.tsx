import React from 'react';
import { Printer, X, ZoomIn, ZoomOut } from 'lucide-react';
import { PRINT_SCALE_MAX, PRINT_SCALE_MIN, stepPrintScale, usePrintScale } from '../utils/printLayer';

/**
 * نوار بالای هر پیش‌نمایش چاپ — فقط ایکون، بدون هیچ متن فارسی:
 * پرینتر، کوچک‌کردن/بزرگ‌کردن فونت (سراسری برای همهٔ چاپ‌ها، ماندگار) و ضربدر (گوشهٔ چپ). همهٔ پیش‌نمایش‌ها باید از همین استفاده کنند.
 * دکمهٔ پرینتر باید مستقیم داخل onClick چاپ را صدا بزند (runPrint) تا Safari اجازه دهد.
 */
export const PrintBar: React.FC<{ onPrint: () => void; onClose: () => void; printDisabled?: boolean }> = ({ onPrint, onClose, printDisabled }) => {
  const scale = usePrintScale();
  return (
    <div className="wpr-bar">
      <button type="button" data-ico="print" onClick={onPrint} disabled={printDisabled} aria-label="print"><Printer /></button>
      <button type="button" data-ico="zoomOut" onClick={() => stepPrintScale(-1)} disabled={scale <= PRINT_SCALE_MIN} aria-label="smaller font"><ZoomOut /></button>
      <button type="button" data-ico="zoomIn" onClick={() => stepPrintScale(1)} disabled={scale >= PRINT_SCALE_MAX} aria-label="larger font"><ZoomIn /></button>
      <button type="button" data-ico="close" onClick={onClose} aria-label="close"><X /></button>
    </div>
  );
};
