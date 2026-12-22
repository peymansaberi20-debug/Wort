import { Buffer } from 'node:buffer';
const ORIGIN = /^(https:\/\/peymansaberi20-debug\.github\.io|http:\/\/localhost(:\d+)?)$/;
const IP_MIN = 20, ALL_MIN = 180, CHUNK = 90, OVER = 5; // دقیقه در روز / ثانیه
const QUOTA = 'سهمیهٔ امروزِ متن‌سازی تمام شده است. فردا (بعد از ساعت ۰۰:۰۰ UTC) دوباره امتحان کن.';
const BR1 = [0,32,40,48,56,64,80,96,112,128,160,192,224,256,320], BR2 = [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160];
class Fail extends Error { constructor(m, s = 422) { super(m); this.status = s; } }

/** سرآیند فریم MPEG Layer III */
export function frame(b, i) {
  if (b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) return null;
  const v = (b[i + 1] >> 3) & 3, br = b[i + 2] >> 4, s = (b[i + 2] >> 2) & 3;
  if (v === 1 || ((b[i + 1] >> 1) & 3) !== 1 || !br || br === 15 || s === 3) return null;
  const sr = [44100, 48000, 32000][s] / (v === 3 ? 1 : v === 2 ? 2 : 4), kbps = (v === 3 ? BR1 : BR2)[br], spf = v === 3 ? 1152 : 576;
  return { len: Math.floor(spf / 8 * kbps * 1000 / sr) + ((b[i + 2] >> 1) & 1), dur: spf / sr, kbps, mono: b[i + 3] >> 6 === 3, v1: v === 3 };
}
export const sync = (b, i = 0) => { for (; i + 4 < b.length; i++) { const f = frame(b, i); if (f && frame(b, i + f.len)) return i; } return -1; };

async function range(url, a, z) {
  const r = await fetch(url, { headers: { Range: `bytes=${a}-${z}`, 'User-Agent': 'WortApp/1.0' } });
  if (r.status !== 206) { await r.body?.cancel(); throw new Fail(r.status === 200 ? 'سرور این پادکست دانلود بخشی (HTTP Range) را پشتیبانی نمی‌کند.' : `فایل صوتی باز نشد (کد ${r.status}).`); }
  return { url: r.url || url, total: +(r.headers.get('content-range') || '').split('/')[1] || 0, b: new Uint8Array(await r.arrayBuffer()) };
}

/** بایت‌های بازه، بریده‌شده روی مرز فریم */
export async function slice(src, from, dur) {
  const head = await range(src, 0, 9), url = head.url, h = head.b;
  const start = h[0] === 73 && h[1] === 68 && h[2] === 51 ? 10 + (h[6] << 21 | h[7] << 14 | h[8] << 7 | h[9]) + (h[5] & 16 ? 10 : 0) : 0;
  const probe = (await range(url, start, start + 65535)).b, p = sync(probe);
  if (p < 0) throw new Fail('این فایل MP3 نیست یا ساختارش خوانده نشد.');
  const f = frame(probe, p), x = p + 4 + (f.v1 ? (f.mono ? 17 : 32) : (f.mono ? 9 : 17));
  const tag = String.fromCharCode(...probe.slice(x, x + 4)), dv = new DataView(probe.buffer);
  let bps = f.kbps * 125, at = start + p + Math.floor(from * bps);
  if (tag === 'Xing' || tag === 'Info') { // VBR: جدول جستجوی Xing
    const fl = dv.getUint32(x + 4); let q = x + 8, n = 0, size = head.total - start;
    if (fl & 1) { n = dv.getUint32(q); q += 4; }
    if (fl & 2) { size = dv.getUint32(q); q += 4; }
    if (n) {
      const total = n * f.dur; bps = size / total;
      if (from >= total) throw new Fail('شروع بازه بعد از پایان قسمت است.');
      if (fl & 4 && tag === 'Xing') {
        const pc = from / total * 100, i = Math.floor(pc), a = probe[q + i], c = i < 99 ? probe[q + i + 1] : 256;
        at = start + p + Math.floor((a + (c - a) * (pc - i)) / 256 * size);
      } else at = start + p + Math.floor(from * bps);
    }
  }
  if (head.total && at >= head.total) throw new Fail('شروع بازه بعد از پایان قسمت است.');
  const want = Math.min(Math.ceil(dur * bps * 1.3) + 65536, 26e6);
  const { b } = await range(url, at, at + want);
  const first = sync(b);
  if (first < 0) throw new Fail('مرز فریم MP3 پیدا نشد.');
  const marks = []; let i = first, t = 0, g;
  while (t < dur && (g = frame(b, i)) && i + g.len <= b.length) { marks.push([t, i]); i += g.len; t += g.dur; }
  return { bytes: b.subarray(first, i), marks: marks.map(([s, o]) => [s, o - first]), seconds: t };
}

export function chunks({ bytes, marks, seconds }) {
  const off = s => (marks.find(m => m[0] >= s) || [0, bytes.length])[1];
  const out = [];
  for (let s = 0; s < seconds; s += CHUNK - OVER) {
    out.push({ start: (marks.find(m => m[0] >= s) || [s])[0], data: bytes.subarray(off(s), off(s + CHUNK)) });
    if (s + CHUNK >= seconds) break;
  }
  return out;
}

/** هر جمله از تکه‌ای برداشته می‌شود که وسطش در آن است؛ تکرار مرزی حذف می‌شود */
export function merge(parts) {
  const out = [], norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  parts.forEach((p, n) => {
    const lo = n ? p.start + OVER / 2 : 0, hi = parts[n + 1] ? parts[n + 1].start + OVER / 2 : Infinity;
    for (const s of p.segments) {
      const a = p.start + s.start, z = p.start + s.end, mid = (a + z) / 2, text = s.text.trim(), prev = out.at(-1);
      if (!text || mid < lo || mid >= hi || (prev && a < prev.z + 1 && norm(prev.text).includes(norm(text)))) continue;
      out.push({ a, z, text });
    }
  });
  return out;
}
const stamp = s => new Date(Math.round(s * 1000)).toISOString().slice(11, 23).replace('.', ',');
export const srt = l => l.map((s, i) => `${i + 1}\n${stamp(s.a)} --> ${stamp(s.z)}\n${s.text}\n`).join('\n');

/** شمارندهٔ اتمی سهمیه */
export class Quota {
  constructor(state) { this.s = state.storage; }
  async fetch(req) {
    const { ip, min } = await req.json(), day = new Date().toISOString().slice(0, 10);
    let d = await this.s.get('d');
    if (d?.day !== day) d = { day, all: 0, ip: {} };
    const used = d.ip[ip] || 0;
    if (min > 0 && (d.all + min > ALL_MIN || used + min > IP_MIN)) return new Response('', { status: 429 });
    d.all += min; d.ip[ip] = used + min; await this.s.put('d', d);
    return Response.json({ left: Math.max(0, Math.min(IP_MIN - (d.ip[ip] || 0), ALL_MIN - d.all)), max: IP_MIN });
  }
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const cors = { 'Access-Control-Allow-Origin': ORIGIN.test(origin) ? origin : 'null', Vary: 'Origin' };
    const json = (error, status) => Response.json({ error }, { status, headers: cors });
    let charged;
    try {
      if (!ORIGIN.test(origin)) return json('مبدأ مجاز نیست.', 403);
      const q = new URL(req.url).searchParams;
      const quota = env.QUOTA.get(env.QUOTA.idFromName('global'));
      const ip = req.headers.get('CF-Connecting-IP') || '?';
      const count = min => quota.fetch('https://q/', { method: 'POST', body: JSON.stringify({ ip, min }) });
      if (q.has('quota')) return Response.json(await (await count(0)).json(), { headers: { ...cors, 'Cache-Control': 'no-store' } });
      const u = new URL(q.get('url') || '');
      const from = Math.max(0, +q.get('from') || 0), dur = Math.min(600, Math.max(30, +q.get('dur') || 300));
      if (u.protocol !== 'https:' || /^[\d.]+$|^\[|localhost|\.local$/.test(u.hostname)) return json('لینک نامعتبر است.', 400);
      const min = Math.ceil(dur / 60);
      if (!(await count(min)).ok) return json(QUOTA, 429);
      charged = () => count(-min);
      const audio = await slice(u.href, from, dur);
      const parts = [];
      for (const c of chunks(audio)) {
        const r = await env.AI.run('@cf/openai/whisper-large-v3-turbo', { audio: Buffer.from(c.data).toString('base64'), language: 'de', vad_filter: true, condition_on_previous_text: false });
        parts.push({ start: c.start, segments: r.segments || [] });
      }
      const text = srt(merge(parts));
      if (!text) throw new Fail('در این بازه گفتاری پیدا نشد.');
      const form = new FormData();
      form.set('srt', text);
      form.set('audio', new Blob([audio.bytes], { type: 'audio/mpeg' }), 'clip.mp3');
      return new Response(form, { headers: cors });
    } catch (e) {
      if (charged) await charged();
      if (/neurons|4006|allocation|429/i.test(e.message)) return json(QUOTA, 429);
      return json(e instanceof Fail ? e.message : 'متن‌سازی ناموفق بود. دوباره امتحان کن.', e.status || 502);
    }
  },
};
