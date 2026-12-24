/** Cloudflare Worker: عکس رسمی قسمت‌ها. ‎GET /?url=<صفحهٔ قسمت>  ←  { image } */
const HOSTS = /(^|\.)(zdf\.de|3sat\.de|ardmediathek\.de|daserste\.de|dw\.com|arte\.tv|kika\.de)$/;
const ORIGINS = ['https://peymansaberi20-debug.github.io', 'http://localhost:3000', 'http://localhost:5173'];
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; WortArt/1.0)' };

const allowed = u => u.protocol === 'https:' && HOSTS.test(u.hostname);

/** ریدایرکت فقط بین همین دامنه‌ها دنبال می‌شود */
async function get(url) {
  for (let i = 0; i < 4; i++) {
    if (!allowed(url)) return null;
    const r = await fetch(url, { headers: UA, redirect: 'manual', signal: AbortSignal.timeout(8000) });
    const next = r.status >= 300 && r.status < 400 && r.headers.get('location');
    if (!next) return r.ok ? r : null;
    url = new URL(next, url);
    url.protocol = 'https:';
  }
  return null;
}

const meta = html => (html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)/i)
  || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i))?.[1]?.replace(/&amp;/g, '&') || '';

async function findImage(page) {
  // صفحه‌های ARD با جاوااسکریپت ساخته می‌شوند؛ عکس از API خودشان
  const ard = /ardmediathek\.de$/.test(page.hostname) && page.pathname.match(/\/video\/(?:.*\/)?([\w-]{20,})\/?$/)?.[1];
  if (ard) {
    const r = await get(new URL(`https://api.ardmediathek.de/page-gateway/pages/ard/item/${ard}?embedded=false&mcV6=true`));
    const src = r && (await r.json()).widgets?.[0]?.image?.src;
    if (src) return src.replace('{width}', '640');
  }
  const r = await get(page);
  if (!r) return '';
  const html = await r.text();
  const og = meta(html);
  if (og.startsWith('https:') && !/_logo_|logo_\d/i.test(og)) return og;
  return html.match(/https:\/\/www\.zdf\.de\/assets\/[^"'\s?]+~(?:768x432|1280x720|1920x1080)(?:\?cb=\d+)?/)?.[0] || '';
}

export default {
  async fetch(req, _env, ctx) {
    const origin = req.headers.get('Origin') || '';
    const headers = { 'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], Vary: 'Origin' };
    const raw = new URL(req.url).searchParams.get('url');
    let page;
    try { page = new URL(raw); page.protocol = 'https:'; } catch { return Response.json({ image: '' }, { status: 400, headers }); }
    if (!allowed(page)) return Response.json({ image: '' }, { status: 403, headers });
    const key = new Request(`https://tv-art.cache/?u=${encodeURIComponent(page.href)}`);
    const hit = await caches.default.match(key);
    let image = hit ? (await hit.json()).image : null;
    if (image === null) {
      image = await findImage(page).catch(() => '');
      // نتیجهٔ خالی کوتاه‌تر می‌ماند تا دوباره امتحان شود
      ctx.waitUntil(caches.default.put(key, Response.json({ image }, { headers: { 'Cache-Control': `max-age=${image ? 604800 : 3600}` } })));
    }
    return Response.json({ image }, { headers: { ...headers, 'Cache-Control': 'public, max-age=3600' } });
  },
};
