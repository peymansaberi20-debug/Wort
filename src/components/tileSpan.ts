/** عرض هر کاشی در شبکهٔ شش‌ستونه: اولی بزرگ، بقیه سه‌تایی؛ باقیمانده دوتایی تا جای خالی نماند */
export const tileSpan = (i: number, n: number, big = true): number => {
  if (big && i === 0) return 6;
  const rest = big ? n - 1 : n;
  const k = big ? i - 1 : i;
  if (!big) return rest % 2 === 1 && k === rest - 1 ? 6 : 3;
  const wide = rest % 3 === 1 ? Math.min(4, rest) : rest % 3 === 2 ? 2 : 0;
  if (rest === 1) return 6;
  return k >= rest - wide ? 3 : 2;
};
