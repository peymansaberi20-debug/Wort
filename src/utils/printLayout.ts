/** printLayout.ts — چینش خالص ستون/برگه برای چاپ دوستونهٔ واژه‌ها (بدون وابستگی به DOM؛ قابل تست) */
/** ردیف‌ها را پشت‌سرهم در ستون‌هایی با ارتفاع حداکثر cap می‌چیند → فهرست اندیس‌ها به‌ازای هر ستون */
export const packColumns = (heights: number[], cap: number): number[][] => {
  const cols: number[][] = [];
  let cur: number[] = [];
  let h = 0;
  heights.forEach((ht, i) => {
    if (h + ht > cap && cur.length) { cols.push(cur); cur = []; h = 0; }
    cur.push(i); h += ht;
  });
  if (cur.length) cols.push(cur);
  return cols;
};
/** برگه‌ها: هر دو ستون یک برگه؛ آخرین برگه بالانس می‌شود (ستون‌ها هم‌قد) */
export const pagesFromColumns = (cols: number[][], heights: number[]): number[][][] => {
  const pages: number[][][] = [];
  for (let i = 0; i < cols.length; i += 2) pages.push(cols.slice(i, i + 2));
  const last = pages[pages.length - 1];
  if (last) {
    const idxs = last.flat();
    const total = idxs.reduce((a, i) => a + heights[i], 0);
    let acc = 0, split = idxs.length;
    for (let k = 0; k < idxs.length; k++) {
      if (acc + heights[idxs[k]] / 2 >= total / 2) { split = k; break; }
      acc += heights[idxs[k]];
    }
    split = Math.max(1, Math.min(idxs.length - (idxs.length > 1 ? 1 : 0), split));
    pages[pages.length - 1] = idxs.length > 1 ? [idxs.slice(0, split), idxs.slice(split)] : [idxs];
  }
  return pages;
};
