/** کادر عنوان صفحهٔ پادکست: هالهٔ رنگی از خود کاور + نوارهای اُریب و برق نور */
import React from 'react';
import { Star } from 'lucide-react';
import { Art } from './Art';
import type { Show } from '../../utils/podcasts';
import './showHero.css';

export const ShowHero: React.FC<{ show: Show; fav: boolean; onFav: () => void; tv?: boolean }> = ({ show, fav, onFav, tv }) => (
  <div className="pod-hero rounded-3xl p-4 text-white flex items-center gap-4 shadow-lg">
    <div aria-hidden className="pod-hero-fx">
      {show.art && <img src={show.art} alt="" className="pod-hero-blur" />}
      <span className="pod-hero-halo" />
      <span className="pod-hero-beams" />
      <span className="pod-hero-glint" />
    </div>
    <Art src={show.art} tv={tv} className="relative w-28 h-28 rounded-2xl shrink-0 shadow-xl ring-1 ring-white/40" />
    <div className="relative min-w-0 flex-1">
      <h2 dir="ltr" className="text-lg font-extrabold leading-snug text-left line-clamp-3">{show.title}</h2>
      <p dir="ltr" className="text-xs opacity-90 text-left truncate">{show.by}</p>
      <button data-no-ico type="button" onClick={onFav} className="mt-2 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/20 ring-1 ring-white/30 backdrop-blur text-xs font-bold"><Star size={14} fill={fav ? 'currentColor' : 'none'} />{fav ? 'دنبال می‌کنی' : 'دنبال کردن'}</button>
    </div>
  </div>
);
