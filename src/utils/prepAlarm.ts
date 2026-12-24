/** یک فایل صوتی «سکوت + بوق» می‌سازد؛ پخش صدا با صفحهٔ قفل هم ادامه دارد، برخلاف تایمر جاوااسکریپت. */
export const startPrepAlarm = (secs: number) => {
  const R = 8000, n = R * (secs + 8), v = new DataView(new ArrayBuffer(44 + n));
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, R, true); v.setUint32(28, R, true);
  v.setUint16(32, 1, true); v.setUint16(34, 8, true); str(36, 'data'); v.setUint32(40, n, true);
  new Uint8Array(v.buffer, 44).fill(128);
  for (let i = R * secs; i < n; i++) if (i % 5600 < 3200) v.setUint8(44 + i, 128 + Math.round(110 * Math.sin(2 * Math.PI * 880 * i / R)));
  const url = URL.createObjectURL(new Blob([v], { type: 'audio/wav' }));
  const audio = new Audio(url);
  const ok = audio.play().then(() => true, () => false);
  return { end: Date.now() + secs * 1000, ok, stop: () => { audio.pause(); URL.revokeObjectURL(url); } };
};
export type PrepAlarm = ReturnType<typeof startPrepAlarm>;
