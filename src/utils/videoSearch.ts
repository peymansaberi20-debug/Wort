/** جستجوی مشترک ویدیو. هیچ محتوایی ذخیره یا کپی نمی‌شود؛ همه از سرور اصلی پخش می‌شود. */
export type Source = 'mediathek' | 'youtube';
export interface VideoHit { src: Source; id: string; title: string; by: string; video?: string; subs?: string; page: string; channel?: string; channelId?: string; topic?: string; ts?: number; mins?: number; secs?: number }
export interface Cue { start: number; end: number; text: string }

export const ytKey = () => { try { return localStorage.getItem('shadow_yt_key') || ''; } catch { return ''; } };

/** یک درخواست به MediathekViewWeb (مشترک بین جستجو و «دنبال‌شده‌ها») */
export const queryMediathek = async (queries: { fields: string[]; query: string }[], size = 40) => (await queryMediathekPage(queries, size)).hits;

/** یک صفحه از نتایج؛ more یعنی هنوز قسمت قدیمی‌تر هست */
export async function queryMediathekPage(queries: { fields: string[]; query: string }[], size = 40, offset = 0, minMins = 0): Promise<{ hits: VideoHit[]; more: boolean }> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch('https://mediathekviewweb.de/api/query', {
      method: 'POST', headers: { 'Content-Type': 'text/plain' }, signal: ctl.signal,
      body: JSON.stringify({ queries, sortBy: 'timestamp', sortOrder: 'desc', future: false, offset, size, ...(minMins ? { duration_min: minMins * 60 } : {}) }),
    });
    if (!r.ok) throw new Error('mediathek');
    const list: any[] = (await r.json())?.result?.results || [];
    return { more: list.length >= size, hits: list.filter(x => /^https?:/.test(x.url_video || '')).map(x => ({
      src: 'mediathek' as const, id: x.url_video, title: x.title, by: `${x.channel} · ${x.topic}`,
      video: x.url_video.replace(/^http:/, 'https:'), subs: (x.url_subtitle || '').replace(/^http:/, 'https:'), page: x.url_website || x.url_video,
      channel: x.channel, topic: x.topic, ts: Number(x.timestamp) || 0, mins: Math.round((Number(x.duration) || 0) / 60), secs: Number(x.duration) || 0,
    })) };
  } finally { clearTimeout(t); }
}

export const searchMediathek = (q: string, channel?: string) =>
  queryMediathek([{ fields: ['title', 'topic'], query: q }, ...(channel ? [{ fields: ['channel'], query: channel }] : [])]);

export async function searchYouTube(q: string, anyCaption = false): Promise<VideoHit[]> {
  const p = new URLSearchParams({ part: 'snippet', type: 'video', maxResults: anyCaption ? '50' : '25', q, relevanceLanguage: 'de', videoEmbeddable: 'true', videoCaption: anyCaption ? 'any' : 'closedCaption', key: ytKey() });
  const r = await fetch(`https://www.googleapis.com/youtube/v3/search?${p}`);
  if (!r.ok) throw new Error('youtube');
  const plain = (s: string) => new DOMParser().parseFromString(s, 'text/html').body.textContent || s;
  const hits: VideoHit[] = ((await r.json()).items || []).map((i: any) => ({
    src: 'youtube', id: i.id.videoId, title: plain(i.snippet.title), by: plain(i.snippet.channelTitle), channelId: i.snippet.channelId, page: `https://www.youtube.com/watch?v=${i.id.videoId}`,
  }));
  // نتایج جستجو مدت ندارند؛ با یک درخواست کم‌هزینه (۱ واحد) گرفته می‌شود و نبودنش خطا نیست
  try {
    const d = await fetch(`https://www.googleapis.com/youtube/v3/videos?${new URLSearchParams({ part: 'contentDetails', id: hits.map(h => h.id).join(','), key: ytKey() })}`);
    for (const v of (await d.json()).items || []) {
      const m = String(v.contentDetails?.duration || '').match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
      const h = hits.find(x => x.id === v.id);
      if (m && h) { h.secs = (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0); h.mins = Math.round(h.secs / 60); }
    }
  } catch { /* بدون مدت */ }
  return hits;
}

const secs = (t: string) => t.replace(',', '.').split(':').reduce((a, v) => a * 60 + parseFloat(v), 0);

/** زیرنویس TTML/EBU-TT یا VTT/SRT */
export function parseSubs(raw: string): Cue[] {
  let cues: Cue[] = [];
  if (raw.trimStart().startsWith('<')) {
    const doc = new DOMParser().parseFromString(raw, 'text/xml');
    cues = Array.from(doc.getElementsByTagNameNS('*', 'p')).map(p => {
      const c = p.cloneNode(true) as Element;
      Array.from(c.getElementsByTagNameNS('*', 'br')).forEach(b => b.replaceWith(' '));
      return { start: secs(p.getAttribute('begin') || ''), end: secs(p.getAttribute('end') || ''), text: (c.textContent || '').replace(/\s+/g, ' ').trim() };
    });
  } else {
    cues = raw.replace(/\r/g, '').split(/\n\n+/).map(b => {
      const lines = b.split('\n'); const i = lines.findIndex(l => l.includes('-->'));
      if (i < 0) return { start: NaN, end: NaN, text: '' };
      const [a, z] = lines[i].split('-->');
      return { start: secs(a.trim()), end: secs(z.trim().split(' ')[0]), text: lines.slice(i + 1).join(' ').replace(/<[^>]+>/g, '').trim() };
    });
  }
  cues = cues.filter(c => c.text && Number.isFinite(c.start) && Number.isFinite(c.end));
  // برخی فایل‌های پخش تلویزیونی از ساعت 10:00:00 شروع می‌شوند
  const off = cues.length && cues[0].start >= 36000 ? 36000 : 0;
  return cues.map(c => ({ ...c, start: c.start - off, end: c.end - off }));
}