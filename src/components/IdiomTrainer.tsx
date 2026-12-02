/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * IdiomTrainer.tsx — دیگر تمرین مستقل نیست؛ اصطلاحات (Redewendungen) به تب «Redemittel» رفتند
 * (PhraseTrainer، نوع Redewendungen) با همهٔ امکانات: جست‌وجو، ویرایش، حذف، افزودن، پرینت، چت با معلم، تمرین.
 *
 * این پوسته فقط برای مسیرهای قدیمی (modeهای idioms / idioms_p) مانده تا هیچ میان‌بری نشکند؛
 * همان صفحهٔ یکپارچه را روی نوع Redewendungen باز می‌کند. پیشرفت قبلی کاربر (wb_idioms_srs_v1) حفظ شده است.
 */
import React from 'react';
import { PhraseTrainer } from './PhraseTrainer';

interface Props {
  vTab: 'learn' | 'practice';
  onShowToast: (m: string, isErr?: boolean) => void;
}

export const IdiomTrainer: React.FC<Props> = ({ vTab, onShowToast }) => (
  <PhraseTrainer onShowToast={onShowToast} initialKind="idiom" initialView={vTab === 'practice' ? 'practice' : 'learn'} />
);
