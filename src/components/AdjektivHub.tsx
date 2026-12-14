/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * AdjektivHub.tsx — تب‌های آموزش و تمرین صفت (۹ مبحث؛ هر مبحث یک تب).
 * منطق و ظاهر در GrammarTopicHub.tsx (مشترک با حروف اضافه) است؛ این فایل فقط داده‌های صفت را وصل می‌کند.
 */
import React, { useMemo } from 'react';
import { ADJ_BY_MODE, type AdjTopicId } from '../data/adjektivData';
import { ADJ_TRAPS } from '../data/adjektivTraps';
import { DEKLIN_PLUS } from '../data/adjektivDeklinPlus';
import { buildSet } from '../data/adjektivBank';
import type { AppSettings } from '../types';
import { GrammarTopicHub, type HubConfig } from './GrammarTopicHub';

interface Props {
  mode: string;
  settings?: AppSettings;
  onUpdateSettings?: (patch: Partial<AppSettings>) => void;
  onShowToast: (m: string, e?: boolean) => void;
}

export const AdjektivHub: React.FC<Props> = ({ mode, settings, onUpdateSettings, onShowToast }) => {
  const cfg = useMemo<HubConfig>(() => {
    const base = ADJ_BY_MODE[mode];
    const lessons = [...base.lessons, ...(base.id === 'deklin' ? DEKLIN_PLUS : []), ...ADJ_TRAPS[base.id]]
      .sort((a, b) => a.level.localeCompare(b.level));
    const topic = { ...base, lessons };
    return {
      topic,
      buildSet: (levels, count) => buildSet(topic.id as AdjTopicId, levels, count),
      archKey: 'wb_adjektiv_arch_v1',
      bankKey: 'adjektiv',
      errType: 'صفت',
      docTag: 'Adjektive',
    };
  }, [mode]);
  return <GrammarTopicHub cfg={cfg} settings={settings} onUpdateSettings={onUpdateSettings} onShowToast={onShowToast} />;
};
