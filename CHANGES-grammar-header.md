# سربرگ تمرین‌های تب گرامر: فلش برگشت + پرینتر، و پرینتر در همهٔ ردیف‌های آرشیو/بانک

پایه: آخرین نسخهٔ گیت‌هاب (`615a2d8`). فایل‌ها با همان مسیرهای ریپو در ZIP هستند؛ روی ریشهٔ پروژه کپی کنید (ساختار پوشه‌ها حفظ شود).

## ۱) آیکون پرینتر
- **هر ردیف** در «تمرین‌های ذخیره‌شده» و «بانک آفلاین» آیکون پرینتر دارد. ردیف‌هایی که نداشتند:
  - B2GrammarHub (Passiv / Konjunktiv / Trennbare Verben)
  - DialogTrainer
  - SatzPuzzle (چیدن جمله)
  - بانک آفلاینِ PrepClozeTrainer (قبلاً فقط «شروع» داشت)
- **داخل تمرین** پرینتر در سربرگ، کنار راهنما قرار گرفت و دکمه‌های چاپِ پایین صفحه حذف شدند:
  GrammarTopicHub (صفت/حروف اضافه/حروف ربط/جمله‌سازی)، B2GrammarHub، DialogTrainer، KonnektorTrainer (پنجرهٔ تمرین)،
  KonnektorProTrainer، TenseStoryTrainer، WorksheetTrainer، PrepClozeTrainer، IrregularVerbsTrainer، VerbPrep، PrepCaseTable.
- **تمرین‌هایی که اصلاً چاپ نداشتند و حالا دارند** (برگهٔ A4 با صفحهٔ سؤال + پاسخنامه):
  - SatzPuzzle — جمله‌های درهم‌ریخته + خط نوشتن + پاسخنامه
  - Artikel / جمع / صرف / زمان‌ها / صفت‌صرف / حالت‌ها (`ExercisesView` + `OldGramPrint.tsx`) — از صفِ همان جلسه
  - کوییز «انتخاب فرم» در KonjPassivHub

## ۲) فلش برگشت به‌جای ✕
- در سربرگ همهٔ تمرین‌های گرامر ✕ با فلش برگشت (همان ↩ قرمز اپ، چپ‌ترین آیکون) عوض شد.
- **داخل تمرین/نتیجه** → برگشت به صفحهٔ شروع همان تمرین (جایی که سطح/تعداد/موضوع را تنظیم می‌کنید). تمرین نیمه‌کاره قبل از خروج تأیید می‌گیرد.
- **روی صفحهٔ شروع** → برگشت به لیست اصلی تب گرامر.
- تمرین‌های قدیمی (`GramStart` + جلسه) و هدر `nvv` هم همین رفتار را دارند.

## سازوکار (برای توسعهٔ بعدی)
- `GameTab.tsx`: `useGramHeader({ back, print })` — هر تمرین حالتش را به سربرگ مشترک `GramPanel` اعلام می‌کند.
  اگر چیزی ثبت نشود فلش به لیست اصلی می‌رود. خروجی هوک `true` است وقتی سربرگ مشترک وجود دارد؛
  تمرین‌هایی که بیرون از GramPanel هم استفاده می‌شوند (`PraepHub` در حالت case، DialogTrainer در Sprechen، PrepCaseTable داخل GramStart)
  در این حالت دکمه‌های داخل صفحهٔ قبلی را نگه می‌دارند.
- `ExerciseHeader.tsx`: props جدید `onBack` و `onPrint`. `IconBtn.tsx`: prop `exit`. `iconLayer.ts`: پشتیبانی از `data-back-exit`.
- `VerbPrepHub.tsx`: `VerbPrepVisibleCtx` تا VerbPrepِ پنهان آیکون‌های سربرگ را ثبت نکند.
- تست جدید: `src/tests/gram-header.test.tsx`.

## فایل‌های تغییریافته
components: GameTab، ExerciseHeader، IconBtn، GramStart، OldGramPrint (جدید)، GrammarTopicHub، B2GrammarHub، DialogTrainer،
KonnektorTrainer، KonnektorProTrainer، PrepClozeTrainer، WorksheetTrainer، SentenceDrills، VerbPrep، VerbPrepHub، PrepCaseTable، KonjPassivHub
views: ExercisesView، TenseStoryTrainer، IrregularVerbsTrainer — utils: iconLayer — tests: gram-header.test.tsx

## وضعیت بررسی
- `vite build` ✓ — `tsc --noEmit`: همان ۴۸ خطای قبلی ریپو، بدون خطای جدید.
- تست‌ها (`npx tsx --test src/tests/*.test.ts*`): ۱۹۴ تست، ۱ ردی (`phrases.test.ts` — روی نسخهٔ اصلی هم دقیقاً همین‌طور است و به این تغییر ربطی ندارد) + تست جدید سربرگ ✓.
- **در مرورگر واقعی دیده نشده**: ترتیب بصری آیکون‌ها (فلش چپ‌ترین، پرینتر کنار راهنما) بر پایهٔ قواعد `icons.css` است. لطفاً یک‌بار روی موبایل/دسکتاپ چک شود.
- مواردی که عمداً دست نخورد: تمرین‌های خارج از تب گرامر (واژگان، Komposita، Hören و …).
