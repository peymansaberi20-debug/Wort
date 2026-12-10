import React from 'react';
import { Printer, X } from 'lucide-react';

/**
 * نوار بالای هر پیش‌نمایش چاپ — فقط دو ایکون، بدون هیچ متن فارسی:
 * پرینتر و ضربدر (ضربدر طبق لایهٔ ایکون‌ها گوشهٔ چپ می‌نشیند). همهٔ پیش‌نمایش‌ها باید از همین استفاده کنند.
 * دکمهٔ پرینتر باید مستقیم داخل onClick چاپ را صدا بزند (runPrint) تا Safari اجازه دهد.
 */
export const PrintBar: React.FC<{ onPrint: () => void; onClose: () => void; printDisabled?: boolean }> = ({ onPrint, onClose, printDisabled }) => (
  <div className="wpr-bar">
    <button type="button" data-ico="print" onClick={onPrint} disabled={printDisabled} aria-label="print"><Printer /></button>
    <button type="button" data-ico="close" onClick={onClose} aria-label="close"><X /></button>
  </div>
);
