/**
 * shadowScore.ts — تطبیق گفتار تشخیص‌داده‌شده با جملهٔ هدف، واژه‌به‌واژه (برای رنگ‌آمیزی در تب Shadowing)
 *
 * هر واژهٔ جملهٔ هدف یکی از سه وضعیت را می‌گیرد:
 *   ok   = درست شنیده شد (سبز)
 *   near = نزدیک بود (یک حرف اختلاف) (نارنجی)
 *   miss = شنیده نشد / جای دیگری گفته شد (قرمز)
 * امتیاز ۰–۱۰۰ = (ok + ۰٫۵·near − ۰٫۲۵·واژهٔ اضافه) / تعداد واژهٔ هدف
 *
 * (ShadowingModal و pronunciationScore.ts دست‌نخورده‌اند؛ این فایل فقط برای نمایش رنگی لازم بود.)
 */

export type WordMark = 'ok' | 'near' | 'miss';
export interface TokenMark { raw: string; mark: WordMark }
export interface MarkResult { tokens: TokenMark[]; score: number; extra: string[] }

export const normToken = (w: string): string =>
  (w || '').toLowerCase()
    .replace(/[.,!?;:"„“”«»'’()[\]…—–-]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
    .trim();

const lev = (a: string, b: string): number => {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  const dp: number[] = new Array(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;
  for (let i = 1; i <= m; i++) {
    let prev = dp[0]; dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[n];
};

/** 2 = دقیق، 1 = نزدیک، 0 = نامرتبط */
const similarity = (t: string, s: string): 0 | 1 | 2 => {
  if (!t || !s) return 0;
  if (t === s) return 2;
  if (t.length >= 4 && s.length >= 4 && lev(t, s) <= 1) return 1;
  if (t.length >= 9 && s.length >= 9 && lev(t, s) <= 2) return 1;
  return 0;
};

export function markTokens(target: string, spoken: string): MarkResult {
  const rawTokens = (target || '').split(/\s+/).filter(Boolean);
  const tgt = rawTokens.map(normToken);
  const spk = (spoken || '').split(/\s+/).map(normToken).filter(Boolean);
  const m = tgt.length, n = spk.length;

  // LCS روی تطبیق دقیق یا نزدیک
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = similarity(tgt[i], spk[j]) > 0
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const marks: WordMark[] = new Array(m).fill('miss');
  const usedSpoken = new Set<number>();
  let i = 0, j = 0;
  while (i < m && j < n) {
    const sim = similarity(tgt[i], spk[j]);
    if (sim > 0 && dp[i][j] === dp[i + 1][j + 1] + 1) {
      marks[i] = sim === 2 ? 'ok' : 'near';
      usedSpoken.add(j); i++; j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  // واژه‌های بی‌صدا (فقط نشانه‌گذاری) در امتیاز حساب نمی‌شوند
  const real = tgt.map(t => t.length > 0);
  const total = real.filter(Boolean).length;
  const extra = spk.filter((_, k) => !usedSpoken.has(k));
  let raw = 0;
  marks.forEach((mk, k) => { if (real[k]) raw += mk === 'ok' ? 1 : mk === 'near' ? 0.5 : 0; });
  const score = total ? Math.max(0, Math.min(100, Math.round(((raw - 0.25 * extra.length) / total) * 100))) : 0;
  return { tokens: rawTokens.map((r, k) => ({ raw: r, mark: marks[k] })), score, extra };
}
