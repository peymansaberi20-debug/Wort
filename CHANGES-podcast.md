# پادکست در Wort
فایل‌ها را با همین مسیرها در ریپو جایگزین/اضافه کن:
- جدید: src/utils/podcasts.ts
- جدید: src/components/PodcastPicker.tsx
- تغییر: src/components/ShadowingTrainer.tsx (تب «پادکست»)
- تغییر: src/components/HoerenTrainer.tsx (دکمهٔ «ساخت از پادکست»)

## اصلاح: «ساخت تمرین» از پادکست
- صدا دیگر برای متن‌نویسی به هوش مصنوعی فرستاده نمی‌شود.
- متن از خود ناشر گرفته می‌شود: podcast:transcript در RSS، سپس متن کامل توضیحات قسمت.
- اگر متنی نبود، لینک و عنوان آماده می‌شود تا متن دستی چسبانده شود.
