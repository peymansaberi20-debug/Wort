محتویات این ZIP را روی ریشهٔ پروژه Wort (کنار package.json) کپی و جایگزین کنید.
(بر پایهٔ آخرین نسخهٔ گیت‌هاب؛ هیچ قابلیت موجودی حذف نشده.)
- src/utils/familyBuilder.ts  (جدید)  ساخت خانواده: de.wiktionary ← هوش مصنوعی ← فقط هوش مصنوعی
- src/components/WordFamiliesView.tsx
    • دکمهٔ «ساخت خانواده» در جست‌وجوی بدون نتیجه + پنجرهٔ پیش‌نمایش با برچسب منبع
    • آیکون چاپِ لیست (بدون نوشته) کنار آیکون راهنما در سربرگ تب
    • دکمهٔ «چاپ (n)» و «پاک‌کردن فیلتر» حذف شد
- src/tests/family-builder.test.ts  (جدید)  تست parser: npx tsx src/tests/family-builder.test.ts
