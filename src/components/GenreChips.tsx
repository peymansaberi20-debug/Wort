/** دسته‌بندی نوع کلیپ؛ مستقل از سطح، تا بشود مثلاً «B1 + انیمیشن» را فیلتر کرد */
import React from 'react';
import { chip } from './ui';
import type { ShadowGenre } from '../utils/shadowStore';

const GENRES: [ShadowGenre, string][] = [['film', '🎬 فیلم و سریال'], ['anim', '🧸 انیمیشن'], ['daily', '💬 گفتگوی روزمره'], ['news', '📰 اخبار و مستند'], ['podcast', '🎙 پادکست'], ['exam', '🎧 آزمون Hören']];

/** «hoeren» دستهٔ قدیمی است و با «آزمون Hören» یکی شده؛ داده‌های ذخیره‌شده دست نمی‌خورند */
export const normGenre = (g?: ShadowGenre | '') => (g === 'hoeren' ? 'exam' : g || '');

/** انتخاب دوباره روی گزینهٔ فعال، آن را برمی‌دارد؛ all = گزینهٔ «همه» اول ردیف (برای فیلتر) */
export const GenreChips: React.FC<{ value: ShadowGenre | ''; onChange: (v: ShadowGenre | '') => void; all?: boolean }> = ({ value, onChange, all }) => (
  <div className="flex gap-1.5 flex-wrap" role="group" aria-label="نوع ویدیو">
    {all && <button type="button" aria-pressed={!value} onClick={() => onChange('')} className={chip(!value)}>همه</button>}
    {GENRES.map(([g, label]) => {
      const on = normGenre(value) === g;
      return <button key={g} type="button" aria-pressed={on} onClick={() => onChange(on ? '' : g)} className={chip(on)}>{label}</button>;
    })}
  </div>
);

export const genreLabel = (g?: ShadowGenre | '') => GENRES.find(x => x[0] === normGenre(g))?.[1] || '';
