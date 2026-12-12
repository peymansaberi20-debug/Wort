/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * KonnHub.tsx — تب‌های آموزش و تمرین حروف ربط (۷ مبحث؛ هر مبحث یک تب).
 * منطق و ظاهر در GrammarTopicHub.tsx (مشترک با تب‌های صفت و حروف اضافه) است؛ این فایل فقط داده‌ها را وصل می‌کند.
 */
import React, { useMemo } from 'react';
import { KONN_BY_MODE } from '../data/konnData';
import { buildKonnSet } from '../data/konnBank';
import type { AppSettings } from '../types';
import { GrammarTopicHub, type HubConfig } from './GrammarTopicHub';

interface Props {
  mode: string;
  settings?: AppSettings;
  onUpdateSettings?: (patch: Partial<AppSettings>) => void;
  onShowToast: (m: string, e?: boolean) => void;
}

export const KonnHub: React.FC<Props> = ({ mode, settings, onUpdateSettings, onShowToast }) => {
  const cfg = useMemo<HubConfig>(() => {
    const topic = KONN_BY_MODE[mode];
    return {
      topic,
      buildSet: (levels, count) => buildKonnSet(topic.id, levels, count),
      archKey: 'wb_konn_arch_v1',
      bankKey: 'konn',
      errType: 'حرف ربط',
      docTag: 'Konnektoren',
    };
  }, [mode]);
  return <GrammarTopicHub cfg={cfg} settings={settings} onUpdateSettings={onUpdateSettings} onShowToast={onShowToast} />;
};
