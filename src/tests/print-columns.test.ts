import test from 'node:test';
import assert from 'node:assert/strict';
import { packColumns, pagesFromColumns } from '../utils/printLayout';

test('packColumns fills columns sequentially up to the cap', () => {
  const h = Array(10).fill(10);
  assert.deepEqual(packColumns(h, 40), [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9]]);
  assert.deepEqual(packColumns([50], 40), [[0]]); // oversize row still gets its own column
  assert.deepEqual(packColumns([], 40), []);
});

test('pagesFromColumns: two columns per page, last page balanced', () => {
  const h = Array(6).fill(10);
  // 6 rows fit in one column (cap 100) → single page must be split into two balanced columns
  const one = pagesFromColumns(packColumns(h, 100), h);
  assert.equal(one.length, 1);
  assert.deepEqual(one[0].map(c => c.length), [3, 3]);
  // 10 rows, cap 40 → 3 columns → page1: 2 full columns, page2: balanced remainder
  const h2 = Array(10).fill(10);
  const pages = pagesFromColumns(packColumns(h2, 40), h2);
  assert.equal(pages.length, 2);
  assert.deepEqual(pages[0].map(c => c.length), [4, 4]);
  assert.deepEqual(pages[1].flat(), [8, 9]);
  // a single row never produces an empty column
  assert.deepEqual(pagesFromColumns(packColumns([10], 100), [10])[0], [[0]]);
});
