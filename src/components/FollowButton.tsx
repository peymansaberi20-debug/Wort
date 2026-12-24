/** دکمهٔ «دنبال کردن» برنامهٔ تلویزیونی (فقط نتیجه‌های Mediathek) */
import React from 'react';
import { BellPlus, BellRing } from 'lucide-react';
import { followed, showId, showOf, toggleFollow, useVideoLib } from '../utils/videoLib';
import type { VideoHit } from '../utils/videoSearch';

export const FollowButton: React.FC<{ hit: VideoHit }> = ({ hit }) => {
  const lib = useVideoLib();
  const show = showOf(hit);
  if (!show) return null;
  const on = followed(lib).some(r => r.id === showId(show));
  return (
    <button data-no-ico type="button" dir="rtl" aria-pressed={on} onClick={() => toggleFollow(show)}
      className={`mt-1 max-w-full flex items-center gap-1.5 min-h-8 px-3 rounded-full text-2xs font-bold ${on ? 'bg-primary-solid text-white' : 'bg-primary-soft text-primary'}`}>
      {on ? <BellRing size={14} className="shrink-0" /> : <BellPlus size={14} className="shrink-0" />}
      <span className="shrink-0">{on ? 'دنبال می‌کنی' : 'دنبال کردن'}</span>
      <span dir="ltr" className="truncate">{show.topic}</span>
    </button>
  );
};
