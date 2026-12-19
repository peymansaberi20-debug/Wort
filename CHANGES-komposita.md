# تمرین جدید «واژه‌های مرکب (Komposita)» — تب تمرین‌ها ← Wortschatz

فایل‌ها با همان مسیرهای ریپو در ZIP هستند؛ روی ریشهٔ پروژه کپی کنید (ساختار پوشه‌ها حفظ شود).

- src/data/kompositaBank.ts — (جدید) بانک داخلی: ۱۱ برگهٔ کتاب (۱۱۱ ردیف، ۳۳۴ پاسخ) با آرتیکل.
- src/utils/komposita.ts — (جدید) بانک (کتاب + افزوده‌های من + AI)، داوری پاسخ، پرامپت و پارس AI، بررسی واژهٔ ناشناخته با AI.
- src/components/KompositaTrainer.tsx — (جدید) سه تب: تمرین | بانک | ذخیره‌شده‌ها؛ چاپ A4.
- src/views/ExercisesView.tsx — ثبت حالت `komposita` بعد از «خانوادهٔ واژگان» و «مترادف و متضاد» در گروه «خانوادهٔ واژه‌ها و ارتباطشان».
- src/components/HelpModal.tsx — راهنمای تمرین.
- src/utils/trainerKit.ts — کلیدهای wb_komp_user_v1 / wb_komp_extra_v1 / wb_komp_history_v1 به EXTRA_KEYS (پشتیبان‌گیری/بازیابی).

اصلاح‌های جزئی بانک نسبت به برگه: Tankstelle→Raumstation، Museumführer→Museumsführer، Unterrichtsstunde→Stundenzahl،
Bergsteigen→Bergsteiger، Flugkarte→Eintrittskarte، Rollenkoffer→Rollkoffer، Zugverspätung→die.

تست: `vite build` ✓ ، بدون خطای TS در فایل‌های جدید/تغییریافته.
