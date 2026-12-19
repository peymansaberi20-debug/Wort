# اصلاح ویکی‌واژه: Hilfsverb در Perfekt + چند باگ

فایل‌ها با همان مسیرهای ریپو در ZIP هستند؛ روی ریشهٔ پروژه کپی کنید.

## فایل‌ها
- src/utils/wiktionary.ts
- src/components/PerfektText.tsx
- src/components/VerbTable.tsx

## اصلاحات
1. **Hilfsverb در Perfekt**: از قالب `Hilfsverb` (و نوع `Hilfsverb*`) خوانده می‌شود؛ حالت دوگانه مثل «haben, sein» → `hat/ist gestanden`؛ اگر Hilfsverb معلوم نبود دیگر `hat` حدس زده نمی‌شود.
2. **فعل بازتابی** (sich freuen …): قبلاً کلاً رد می‌شد؛ حالا اگر Perfekt بدون Hilfsverb بود، `hat sich gefreut` کامل می‌شود.
3. **جدول صرف فعل (VerbTable)**: اگر perf واژهٔ ذخیره‌شده Hilfsverb ندارد، از de.wiktionary گرفته و نمایش داده می‌شود (فقط نمایش؛ داده ذخیره نمی‌شود).
4. **PerfektText**: `hat/ist` هر کدام با رنگ خودش.
5. **باگ wiktTitle**: «warten auf +A» به «warten auf» تبدیل می‌شد و در ویکی‌واژه پیدا نمی‌شد؛ حالا «warten».
6. **کش**: کلید `wb_wikt_v2` (کش قدیمی بدون Hilfsverb نادیده گرفته می‌شود)؛ جواب خالی/خطای API دیگر برای همیشه ذخیره نمی‌شود.
7. **تایم‌اوت** از ۲٫۵ به ۸ ثانیه (روی موبایل اغلب قطع می‌شد و بی‌صدا به حافظهٔ مدل برمی‌گشت).

## تکمیل درجا به ویکی‌واژه وصل شد (بخش دوم)
- src/views/ExercisesView.tsx — «تکمیل» پشت فلش‌کارت: واقعیت‌های ویکی‌واژه به پرامپت می‌رود (برای «کامل» با تعریف/مثال خام) و بعد از پاسخ مدل روی خروجی نوشته می‌شود (آرتیکل، جمع، Präteritum، Perfekt + Hilfsverb، Komparativ/Superlativ).
- src/utils/ai.ts — `processBatchWordsWithGemini` پارامتر اختیاری `useWikt` گرفت (پیش‌فرض false؛ ایمپورت‌های دیگر بدون تغییر).
- src/App.tsx — تکمیل پروفایل واژه و مدیریت گروهی (runBatchEnrich) با `useWikt = true` اجرا می‌شود.
- src/utils/wiktionary.ts — کمکی‌های `wiktKindOf` و `keepAuxFromWikt`.
- نکته: mergeCompletion بار اول فقط جاهای خالی را پر می‌کند؛ برای همین فقط یک استثنا گذاشته شد: اگر perf قدیمیِ واژه Hilfsverb ندارد، با perfِ تازه (دارای Hilfsverb) کامل می‌شود. بقیهٔ فیلدهای پرشده دست‌نخورده می‌مانند.
- مسیر گروهی (پروفایل/مدیریت گروهی) فقط واقعیت‌های دستوری را اصلاح می‌کند و تعریف/مثال ویکی را به پرامپت نمی‌دهد.
