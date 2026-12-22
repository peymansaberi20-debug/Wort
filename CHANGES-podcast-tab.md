# تب «پادکست» — پخش‌کنندهٔ کامل + یادگیری

فایل‌ها را با همین مسیرها در ریپو جایگزین/اضافه کنید.

## جدید
- src/utils/podPlayer.ts — موتور پخش سراسری، صفحهٔ قفل (Media Session)، صف، تایمر خواب، ادامهٔ پخش
- src/views/PodcastView.tsx — صفحهٔ پادکست‌ها
- src/components/pod/Art.tsx, PodPlayer.tsx, PodTranscript.tsx

## تغییرکرده
- src/App.tsx, src/components/Navigation.tsx, src/data/navTree.ts — تب تازه
- src/utils/podcasts.ts — کاور، بررسی «متن دارد»، فرستادن به تمرین
- src/utils/whisper.ts — متن‌سازی فقط بعد از تأیید (در همهٔ بخش‌ها)
- src/components/ShadowingTrainer.tsx, HoerenTrainer.tsx, PodcastPicker.tsx

پکیج تازه‌ای اضافه نشده است.

## روی گوشی آزمایش شود
1. پخش، قفل کردن صفحه، کنترل از صفحهٔ قفل و هدفون (به‌خصوص iOS نصب‌شده روی Home Screen)
2. رفتن خودکار به قسمت بعدیِ صف با صفحهٔ قفل
3. هماهنگی متن ناشر و Whisper با صدا (دکمه‌های − و +)
