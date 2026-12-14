/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * PraepHub.tsx — تب‌های آموزش و تمرین حروف اضافه (۷ مبحث؛ هر مبحث یک تب).
 * منطق و ظاهر در GrammarTopicHub.tsx (مشترک با تب‌های صفت) است؛ این فایل فقط داده‌های حروف اضافه را وصل می‌کند.
 */
import React, { useMemo } from 'react';
import { PRAEP_BY_MODE } from '../data/praepData';
import { buildPraepSet } from '../data/praepBank';
import type { AppSettings } from '../types';
import { GrammarTopicHub, type HubConfig } from './GrammarTopicHub';

interface Props {
  mode: string;
  settings?: AppSettings;
  onUpdateSettings?: (patch: Partial<AppSettings>) => void;
  onShowToast: (m: string, e?: boolean) => void;
  only?: 'learn' | 'practice';
}

export const PraepHub: React.FC<Props> = ({ mode, settings, onUpdateSettings, onShowToast, only }) => {
  const cfg = useMemo<HubConfig>(() => {
    const topic = PRAEP_BY_MODE[mode];
    return {
      topic,
      buildSet: (levels, count) => buildPraepSet(topic.id, levels, count),
      archKey: 'wb_praep_arch_v1',
      bankKey: 'praep',
      errType: 'حرف اضافه و حالت دستوری',
      docTag: 'Präpositionen',
    };
  }, [mode]);
  return <GrammarTopicHub cfg={cfg} settings={settings} onUpdateSettings={onUpdateSettings} onShowToast={onShowToast} only={only} />;
};
