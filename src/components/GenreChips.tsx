/** گزینه‌های «فیلم» و «انیمیشن»؛ مستقل از سطح، تا بشود مثلاً «B1 + انیمیشن» را فیلتر کرد */
import React from 'react';
import { chip } from './ui';
import type { ShadowGenre } from '../utils/shadowStore';

const GENRES: [ShadowGenre, string][] = [['film', '🎬 فیلم'], ['anim', '🧸 انیمیشن'], ['exam', '📝 آزمون'], ['hoeren', '🎧 HÖREN']];

/** انتخاب دوباره روی گزینهٔ فعال، آن را برمی‌دارد */
export const GenreChips: React.FC<{ value: ShadowGenre | ''; onChange: (v: ShadowGenre | '') => void }> = ({ value, onChange }) => (
  <div className="flex gap-1.5 flex-wrap" role="group" aria-label="نوع ویدیو">
    {GENRES.map(([g, label]) => (
      <button key={g} type="button" aria-pressed={value === g} onClick={() => onChange(value === g ? '' : g)} className={chip(value === g)}>{label}</button>
    ))}
  </div>
);

export const genreLabel = (g?: ShadowGenre | '') => GENRES.find(x => x[0] === g)?.[1] || '';
