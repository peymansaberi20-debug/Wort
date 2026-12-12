/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * SatzHub.tsx — تب‌های آموزش و تمرین جمله‌سازی (۵ مبحث؛ هر مبحث یک تب).
 * منطق و ظاهر در GrammarTopicHub.tsx (مشترک با تب‌های صفت و حروف اضافه) است؛ این فایل فقط داده‌ها را وصل می‌کند.
 */
import React, { useMemo } from 'react';
import { SATZ_BY_MODE } from '../data/satzData';
import { buildSatzSet } from '../data/satzBank';
import type { AppSettings } from '../types';
import { GrammarTopicHub, type HubConfig } from './GrammarTopicHub';

interface Props {
  mode: string;
  settings?: AppSettings;
  onUpdateSettings?: (patch: Partial<AppSettings>) => void;
  onShowToast: (m: string, e?: boolean) => void;
}

export const SatzHub: React.FC<Props> = ({ mode, settings, onUpdateSettings, onShowToast }) => {
  const cfg = useMemo<HubConfig>(() => {
    const topic = SATZ_BY_MODE[mode];
    return {
      topic,
      buildSet: (levels, count) => buildSatzSet(topic.id, levels, count),
      archKey: 'wb_satz_arch_v1',
      bankKey: 'satz',
      errType: 'جمله‌سازی',
      docTag: 'Satzbau',
    };
  }, [mode]);
  return <GrammarTopicHub cfg={cfg} settings={settings} onUpdateSettings={onUpdateSettings} onShowToast={onShowToast} />;
};
