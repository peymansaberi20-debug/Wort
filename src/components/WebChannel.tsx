/** کانال‌هایی که API باز ندارند (TOGGO، Nick): فهرست برنامه‌ها در برنامه، قسمت‌ها و پخش در سایت رسمی */
import React, { useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { ChannelLogo } from './TvArt';

type Show = [name: string, path: string];
export interface WebSite { base: string; all: string; host: string; shows: Show[] }

export const WEB_SITES: Record<string, WebSite> = {
  TOGGO: {
    base: 'https://www.toggo.de/', all: 'sammlung/alle-formate', host: 'toggo.de',
    shows: [
      ['Woozle Goozle', 'woozle-goozle'], ['PAW Patrol', 'paw-patrol'], ['SpongeBob Schwammkopf', 'spongebob-schwammkopf'],
      ['Grizzy & die Lemminge', 'grizzy--die-lemminge'], ['Ninjago', 'ninjago'], ['Pokémon', 'pokemon'],
      ['Angelo!', 'angelo'], ['Willkommen bei den Louds', 'willkommen-bei-den-louds'], ['Tom und Jerry', 'tom-und-jerry'],
      ['ALVINNN!!!', 'alvinnn-und-die-chipmunks'], ['Barbie', 'barbie'], ['Friends', 'friends'],
      ['Unicorn Academy', 'unicorn-academy-pty562'], ['Die Thundermans', 'die-thundermans-pty625'], ['Weihnachtsmann & Co. KG', 'weihnachtsmann--co-kg-pty220'],
      ['geolino', 'geolino'], ['Voll zu spät!', 'voll-zu-spaet'], ['Naruto', 'naruto-pty606'],
      ['Beyblade X', 'beyblade-x-pty605'], ['Zig & Sharko', 'zig--sharko'], ['City Abenteuer', 'city--abenteuer'],
      ['Ninja Warrior Germany Kids', 'ninja-warrior-germany-kids'], ['Wild Kat', 'serien/wild-kat-vse460'], ['Witch Detectives', 'serien/witch-detectives-vse450'],
    ],
  },
  Nick: {
    base: 'https://www.joyn.de/', all: 'mediatheken/nickelodeon', host: 'joyn.de',
    shows: [
      ['SpongeBob Schwammkopf', 'serien/spongebob-schwammkopf-dp0ir10nosnf'], ['PAW Patrol', 'serien/paw-patrol-helfer-auf-vier-pfoten'],
      ['Willkommen bei den Louds', 'serien/willkommen-bei-den-louds'], ['Die Patrick Star Show', 'serien/die-patrick-star-show'],
      ['Kamp Koral', 'serien/kamp-koral-spongebobs-kinderjahre'], ['Avatar', 'serien/avatar-der-herr-der-elemente'],
      ['Hey Arnold!', 'serien/hey-arnold'], ['iCarly', 'serien/icarly'], ['DORA', 'serien/dora-dpdg4ipzw38y'],
      ['Blaze und die Monster-Maschinen', 'serien/blaze-und-die-monster-maschinen'], ['Schere, Stein, Papier', 'serien/schere-stein-papier'],
      ['Tim Rex im All', 'serien/tim-rex-im-all'], ['Wylde Pak', 'serien/wylde-pak'],
    ],
  },
};

/** همان ساختار صفحهٔ شبکه‌ها: سربرگ، جستجو، شبکهٔ کاشی ۱۶:۹ با عنوان زیر آن */
export const WebChannel: React.FC<{ name: string; color: string; site: WebSite }> = ({ name, color, site }) => {
  const [q, setQ] = useState('');
  const shows = site.shows.filter(([title]) => title.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div dir="ltr" className="space-y-5">
      <header style={{ background: color }} className="rounded-2xl p-4 flex items-center gap-3 text-white">
        <ChannelLogo name={name} size="h-12" />
        <h1 className="text-lg font-extrabold min-w-0">{name}</h1>
      </header>
      <div className="flex items-center gap-2 bg-card border border-line rounded-2xl px-3">
        <Search size={16} aria-hidden className="text-muted" />
        <input dir="auto" value={q} onChange={e => setQ(e.target.value)} aria-label="جستجو" placeholder={`جستجو در ${name}`} className="flex-1 min-w-0 bg-transparent py-2.5 text-sm outline-none" />
      </div>
      <p dir="rtl" className="text-xs text-muted">قسمت‌ها در سایت رسمی <bdi>{site.host}</bdi> باز و پخش می‌شوند.</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {shows.map(([title, path]) => (
          <a key={path} href={site.base + path} target="_blank" rel="noopener noreferrer" className="flex flex-col min-w-0">
            <span style={{ background: color }} className="relative flex items-center justify-center w-full aspect-video rounded-xl p-2 text-center text-xs font-extrabold text-white/90">
              <ExternalLink size={14} aria-hidden className="absolute top-2 right-2 opacity-70" />
              <span lang="de" className="line-clamp-2">{title}</span>
            </span>
            <span lang="de" className="block mt-1.5 text-xs font-bold leading-snug line-clamp-2">{title}</span>
          </a>
        ))}
      </div>
      {!shows.length && <p dir="rtl" className="text-xs text-muted">چیزی پیدا نشد.</p>}
      <a href={site.base + site.all} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center min-h-11 rounded-2xl bg-primary-soft text-primary text-xs font-bold">همهٔ برنامه‌ها در <bdi className="mx-1">{site.host}</bdi></a>
    </div>
  );
};
