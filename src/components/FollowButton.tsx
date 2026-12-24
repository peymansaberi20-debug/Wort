/** دکمهٔ «دنبال کردن» برنامهٔ تلویزیونی (فقط نتیجه‌های Mediathek) */
import React from 'react';
import { BellPlus, BellRing } from 'lucide-react';
import { followed, showId, showOf, toggleFollow, useVideoLib } from '../utils/videoLib';
import { followedChannels } from '../utils/videoLib';
import { findChannels, toggleChannel } from '../utils/ytChannels';
import type { VideoHit } from '../utils/videoSearch';

export const FollowButton: React.FC<{ hit: VideoHit; compact?: boolean }> = ({ hit, compact }) => {
  const lib = useVideoLib();
  const show = showOf(hit);
  const look = (on: boolean) => `${compact ? 'h-9 min-w-9 px-2 sm:px-3 shrink-0 justify-center text-xs' : 'mt-1 max-w-full min-h-8 px-3 text-2xs'} flex items-center gap-1.5 rounded-full font-bold ${on ? 'bg-primary-solid text-white' : 'bg-primary-soft text-primary'}`;
  const inner = (on: boolean, name: string) => (
    <>
      {on ? <BellRing size={compact ? 16 : 14} className="shrink-0" /> : <BellPlus size={compact ? 16 : 14} className="shrink-0" />}
      <span className={compact ? 'hidden sm:inline' : 'shrink-0'}>{on ? 'دنبال می‌کنی' : 'دنبال کردن'}</span>
      {!compact && <span dir="ltr" className="truncate">{name}</span>}
    </>
  );
  if (hit.channelId) {
    const cid = hit.channelId, on = followedChannels(lib).some(c => c.id === cid);
    // نتیجهٔ جستجو عکس کانال ندارد؛ هنگام دنبال‌کردن گرفته می‌شود
    const flip = async () => toggleChannel((!on && (await findChannels(cid).catch(() => []))[0]) || { id: cid, title: hit.by, art: '' });
    return <button data-no-ico type="button" dir="rtl" aria-pressed={on} aria-label={`${on ? 'دنبال می‌کنی' : 'دنبال کردن'} ${hit.by}`} onClick={flip} className={look(on)}>{inner(on, hit.by)}</button>;
  }
  if (!show) return null;
  const on = followed(lib).some(r => r.id === showId(show));
  return <button data-no-ico type="button" dir="rtl" aria-pressed={on} aria-label={`${on ? 'دنبال می‌کنی' : 'دنبال کردن'} ${show.topic}`} onClick={() => toggleFollow(show)} className={look(on)}>{inner(on, show.topic)}</button>;
};
