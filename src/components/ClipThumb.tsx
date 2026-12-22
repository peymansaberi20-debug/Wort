/** ClipThumb — تصویر بندانگشتی کلیپ: یوتیوب، لینک ویدیو یا فایل ویدیوی روی دستگاه */
import React, { useEffect, useState } from 'react';
import { mediaGet, type ShadowClip } from '../utils/shadowStore';

const box = 'w-24 aspect-video rounded-lg flex-shrink-0';

export const ClipThumb: React.FC<{ clip: Pick<ShadowClip, 'id' | 'kind' | 'source'> }> = ({ clip }) => {
  const { id, kind, source } = clip;
  const url = source?.type === 'url' ? source.url : '';
  const [local, setLocal] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (source?.type === 'youtube' || url || kind !== 'video') return;
    let dead = false, made = '';
    void mediaGet(id).then(b => { if (b && !dead) { made = URL.createObjectURL(b); setLocal(made); } });
    return () => { dead = true; if (made) URL.revokeObjectURL(made); };
  }, [id, kind, url, source?.type]);
  if (source?.type === 'youtube') return <img src={`https://i.ytimg.com/vi/${source.id}/mqdefault.jpg`} alt="" loading="lazy" className={`${box} object-cover bg-sunken`} />;
  const src = url || local;
  if (kind === 'video' && src && !failed) return <video src={`${src}#t=1`} preload="metadata" muted playsInline onError={() => setFailed(true)} className={`${box} object-cover bg-sunken pointer-events-none`} />;
  return <span className={`${box} bg-primary-soft flex items-center justify-center text-xl`}>{kind === 'video' ? '🎬' : '🎧'}</span>;
};
