# رفع کندی تب «مدیریت گروهی» (واژگان)

## علت
1. `sortWords` / `getCategories` با `localeCompare(..., 'de'|'fa', opts)` مرتب می‌کردند؛ این کار در هر مقایسه یک Collator تازه می‌سازد (حدود ۱۸ برابر کندتر).
2. همهٔ واژه‌ها (هزاران ردیف) یک‌جا رندر می‌شدند و با هر تیک، همه‌شان دوباره رندر می‌شدند.
3. جستجو با هر کلید کل واژه‌ها را دوباره lowercase می‌کرد؛ شمارش «بدون دسته» و بررسی دکمهٔ «تکمیل نیمه» در هر رندر تکرار می‌شد.

## تغییرات
- `src/utils/wordSort.ts`، `src/utils/storage.ts`: Intl.Collator کش‌شده.
- `src/components/WordManagerModal.tsx`:
  - ردیف واژه → کامپوننت `React.memo` (با تیک فقط همان ردیف رندر می‌شود)
  - رندر تدریجی (۸۰ ردیف، با اسکرول بیشتر) + `content-visibility: auto`
  - `useDeferredValue` برای جستجو و ایندکس متنِ قابل‌جستجو
  - memo برای گزینه‌های دسته، `anyMidPending` و `withFa`
