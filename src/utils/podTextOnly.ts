/** فیلتر سراسری «فقط متن‌دارها»: وضعیت هر پادکست و قسمت یک بار بررسی و نگه داشته می‌شود */
import { useEffect, useState } from 'react';
import { showHasText, textKinds, type Episode, type Show } from './podcasts';
import { hasOwnText } from './podTx';

const shows = new Map<number, boolean>();
const eps = new Map<number, boolean>();

export function useTextOnly(on: boolean, showList: Show[], epList: Episode[]) {
  const [, bump] = useState(0);
  const sKey = showList.map(s => s.id).join(), eKey = epList.map(e => e.id).join();
  useEffect(() => {
    if (!on) return;
    let live = true;
    const redraw = () => bump(x => x + 1);
    (async () => {
      const feeds = new Map<string, Episode[]>();
      epList.filter(e => !eps.has(e.id)).forEach(e => feeds.set(e.feed || '', [...(feeds.get(e.feed || '') || []), e]));
      for (const l of feeds.values()) {
        const k = await textKinds(l).catch(() => null);
        if (!live) return;
        l.forEach(e => { const v = k?.[e.id]; if (v && v !== 'unknown') eps.set(e.id, v !== 'none'); else if (k) eps.set(e.id, false); });
        redraw();
      }
      const todo = showList.filter(s => !shows.has(s.id));
      for (let i = 0; i < todo.length && live; i += 4) {
        await Promise.all(todo.slice(i, i + 4).map(async s => { shows.set(s.id, (await showHasText(s.feed).catch(() => null)) === true); }));
        if (live) redraw();
      }
    })();
    return () => { live = false; };
  }, [on, sKey, eKey]);
  return {
    show: (s?: Show) => !on || (!!s && shows.get(s.id) === true),
    ep: (e: Episode) => !on || hasOwnText(e) || eps.get(e.id) === true,
    busy: on && (showList.some(s => !shows.has(s.id)) || epList.some(e => !eps.has(e.id))),
  };
}
