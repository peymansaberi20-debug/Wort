وضعیت پیاده‌سازی DeutschWort
مرجع «چه شده / چه مانده» — پس از هر تغییر، این فایل به‌روز می‌شود.آخرین بازبینی: بر اساس مخزن main (commit cb867c2)

فاز ۱ — هوش مصنوعی و داده‌ها
✅ انجام‌شده:

سه پروایدر Gemini/Groq/OpenRouter + کلید امن + خطاهای نرمال + retry (src/utils/aiProvider.ts)
گروه‌های ۵/۱۰/۱۵ (پیش‌فرض ۱۰) + ادامه از وسط + کپی پرامپت + اعتبارسنجی جواب (src/utils/extractSession.ts)
جلوگیری از import تکراری با skip/update/merge و حفظ id و پیشرفت یادگیری (src/utils/duplicates.ts, vocabMerge.ts)
قوانین آلمانی: بزرگ‌نویسی اسم‌ها، مترادف‌ها، افعال جداشدنی/بازتابی (src/utils/german.ts)❌ مانده:
فیلد ترجمه انگلیسی در ساختار داده و همه مسیرها
تست خودکار برای duplicates.ts و vocabMerge.ts
فاز ۲ — تمرین‌ها، PWA و صدا
✅ انجام‌شده:

هسته صدای آلمانی: getVoices/voiceschanged/cleanup/fallback (src/utils/audio.ts)
زیرساخت تایمر هر تمرین (types.ts → AppSettings.timers)❌ مانده (تأیید شده با تست دستی):
تب‌های «Wortschatz üben» و «Grammatik üben»
حفظ تمرین نیمه‌کاره هنگام رفتن به بخش دیگر
باگ تایمر: موقع ویرایش، عدد ۳ پاک/کم نمی‌شود
پیام تأیید خروج PWA («آیا می‌خواهید از برنامه خارج شوید؟»)⚠️ محدودیت: iOS/Safari صداهای دانلودشده سیستم را به وب نشان نمی‌دهد (محدودیت اپل)
فاز ۳ — پروفایل واژه
✅ انجام‌شده (بازبینی 2026-11-22 روی کد و رابط؛ در WordDetailModal.tsx و VocabularyView.tsx):

تعریف آلمانی قبل از مثال (بلوک def پیش از «Bedeutung & Praxisbeispiel»)
ترجمه انگلیسی (فیلد en: نمایش در پروفایل + فرم افزودن/ویرایش + جستجو)
جمع اسم با قرمزی (renderPluralBlock با هایلایت پایانه‌ها در هیروی پروفایل)
دکمه افزودن در جستجوی خالی (پیشنهاد ساخت واژه از خود عبارت جستجو)

فاز ۴ — مقایسه واژگان (Wortvergleich)
✅ انجام‌شده — مودال native (WordCompareModal، تب «⚖️ مقایسه لغت‌ها» واژگان): مقایسهٔ ۲ تا ۴ واژه با AI (ترجمه، کاربرد، لحن، گرامر، تفاوت‌ها، مثال) + افزودن واژه‌های کتابخانه با تکمیل هوشمند. تقویت این بازبینی (2026-11-22): پیشنهاد حین تایپ از کتابخانهٔ خود کاربر (datalist)، دکمهٔ «🧩 از خوشهٔ مترادف» برای پر کردن یک‌کلیک جاها از خوشه‌های synCluster، بخش جدید «🏆 جمع‌بندی: کِی کدام را بگویم؟» (bottomline_fa) و نشان وضعیت تسلط واژه‌های موجود در کتابخانه.

کارهای اعمال‌شده پس از ایجاد این فایل
تاریخ	فاز	فایل‌ها	توضیح	نتیجه تست
2026-11-21	گرامر — یکدست‌سازی و رفع باگ	trainerUI.tsx (جدید)، FreeSentencePractice.tsx (جدید)، WorksheetTrainer، KonnektorProTrainer، KonnektorTrainer، VerbPrep، SentenceDrills، ExercisesView، App.tsx، TenseStoryTrainer، konnektorPrompts.ts، HelpModal.tsx	۱) باگ بسته‌شدن کیبورد چت با معلم (ChatBox داخل رندر → رندر مستقیم) ۲) تمرین‌های گرامر با جابجایی تب‌ها باز می‌مانند (لایهٔ keep-alive در App + منومود) ۳) پوستهٔ یکدست پیکربندی/آرشیو/دکمهٔ «ساخت تمرین» (trainerUI) ۴) kpro → «حرف ربط انتخابی» + انتخاب حرف ربط از همهٔ سطوح + آرشیو با «آزمون دوباره» ۵) برگهٔ فعل+حرف اضافه → «جای‌خالی فعل + حرف اضافه (AI)» + چاپ کل برگه + آیکن جملهٔ آزاد ۶) برگهٔ کلاس → «تکمیل جمله» (فقط ادامهٔ جمله با حرف ربط) + دکمهٔ بعدی زیر نتیجه ۷) VerbPrep: جستجو فارسی/آلمانی + سورت بر اساس معنی + اکوزاتیو نارنجی + تمرین جمله با دو جاخالی (حرف اضافه + آرتیکل) ۸) چیدن جمله: انتخاب سطح/تعداد + ساخت با AI ۹) ترجمهٔ فارسی پنهان تا زمان بررسی در همهٔ تمرین‌های AI ۱۰) تأییدیه برای همهٔ حذف‌ها ۱۱) تب‌های اصلی/فرعی فیکس هنگام اسکرول	vite build ✓ — بدون خطای TS جدید
2026-11-21	گرامر — راند دوم اصلاحات (بازخورد ۱۷ تصویر)	trainerUI.tsx، PageOverlay.tsx، WordDetailModal.tsx، WorksheetTrainer، KonnektorProTrainer، KonnektorTrainer، VerbPrep، FreeSentencePractice، TenseStoryTrainer، ExercisesView، VocabularyView، konnektorPrompts.ts	۱) PrintPreview مشترک چاپ برای همهٔ تمرین‌ها: اورلی با «🖨 چاپ/PDF + ✕ بستن» بالا، صفحهٔ ۱ سؤال‌ها با خطِ جای نوشتن، صفحهٔ ۲ پاسخنامه، آلمانی LTR/فارسی RTL خط مستقل، بدون صفحهٔ خالی، بدون chrome برنامه در خروجی چاپ ۲) دکمهٔ چاپ فقط در پایان تمرین (پایان برگه/بعد از تصحیح/صفحهٔ نتیجه) ۳) «تکمیل جمله»: رد کردن بدون جواب + جریان تصحیح جدید (ترجمهٔ جملهٔ کاربر → برداشت آلمانی → باکس سبز درست‌ها → باکس قرمز ایرادها) ۴) «جای‌خالی فعل+حرف اضافه»: ضدباگ جملهٔ بی‌فعل (پرامت + اعتبارسنجی) + «پایان» → آیکن ✕ ۵) «داستان زمان‌ها»: متن آلمانی LTR + حذف پرینت از ردیف بالا ۶) «حرف ربط انتخابی»: پیام «هیچ جمله‌ای بررسی نکردی» برای خلاصهٔ خالی + ترجمهٔ جملهٔ کاربر (userFa) + حذف چاپ وسط تمرین ۷) «متن جای‌خالی»: چاپ فقط بعد از تصحیح + خروجی تمیز ۸) VerbPrep: «افزودن فعل» از ردیف بالا حذف → دکمهٔ پایین فهرست + پاپ‌آپ با بازگشت به همان‌جا؛ ردیف‌های یادگیری (فعل چپ LTR، چیپ‌ها/بلندگو/چت راست، مثال LTR)؛ ماسک‌شدن آرتیکل جاخالی دوم از همان اول ۹) «تولید جملهٔ آزاد»: اسکیمای تصحیح جدید + مودال‌ها با portal/z-1000 تا زیر هدر نرود (WordDetailModal، PageOverlay، ConfirmDialog) + حذف backdrop-blur نوارهای sticky (باگ iOS)	vite build ✓ — ۲۳ خطای TS قدیمیِ فایل‌های دست‌نخورده (۱ خطای قدیمی هم رفع شد)، صفر خطا در فایل‌های تغییر‌یافته
2026-11-22	تمرین دوگانهٔ فعال/دریافتی	types.ts، utils/storage.ts، utils/wordStatus.ts، views/ExercisesView.tsx، App.tsx، components/WordDetailModal.tsx	آمار دوگانهٔ تسلط (تولیدی pOk/pBad — شناختی rOk/rBad + زنجیرهٔ rStreak) + کارت «تمرین دوگانه» در Wortschatz (فعال/کاندید: تایپ معادل آلمانی؛ دریافتی: انتخاب معنی از ۴ گزینه) + پیشنهاد ارتقای دریافتی→کاندید پس از ۳ برداشت پیاپی شناختی: بنر کهربایی در پاپ‌اپ «تنظیمات واژه» + دکمهٔ ارتقا + پیام جشن. کد عکس‌ها (image.ts/imageStore.ts) دست‌نخورده ماند.	vite build ✓ — تست مرورگر: MC + تایپ + ذخیرهٔ آمار + ارتقا→کاندید ✓ (سپس در مخزن اعمال شد، Actions سبز)
2026-11-22	فعال‌سازی کاندید→فعال + به‌روزرسانی همین سند	types.ts، utils/storage.ts، utils/wordStatus.ts، views/ExercisesView.tsx، App.tsx، components/WordDetailModal.tsx، IMPLEMENTATION_STATE.md	حلقهٔ آخر سیستم تسلط: کارت «🚀 فعال‌سازی (کاندید → فعال)» در Wortschatz — فقط واژه‌های کاندید، تمرین تولیدی (معنی → تایپ معادل)، کهنه‌ترین اول + زنجیرهٔ تولیدی pStreak + پیشنهاد ارتقای کاندید→فعال پس از ۳ تولید پیاپی درست (حداقل ۴ موفقیت تولیدی کل): بنر سبز در پاپ‌اپ + دکمهٔ «ارتقا به فعال» + پیام جشن + رفع شرط پیام جشن به «لحظهٔ گذار به آماده» (قبلاً اگر واژه بدون غلط از آستانه می‌گذشت پیام نمی‌آمد — هر دو ارتقا). ممیزی فاز ۳ سند (پروفایل واژه): هر ۴ قلم در کد موجود بود و در رابط تأیید شد — بخش بالا به ✅ تغییر کرد.	vite build ✓ — تست مرورگر ✓
2026-11-22	فاز ۴ + هفت درخواست کاربر (نمایش فعل+حرف اضافه، عنوان، آیکن‌ها، هدر، Präteritum، تریک، فلش‌کارت)	data/verbPrep.ts، components/VerbPhrase.tsx (جدید)، components/WordDetailModal.tsx، views/VocabularyView.tsx، views/ExercisesView.tsx، utils/ai.ts، utils/german.ts، components/WordCompareModal.tsx، IMPLEMENTATION_STATE.md	۱) حرف اضافهٔ خودکار فعل: واژهٔ فعل موجود در دیتاست Verben mit Präpositionen (یا فهرست سفارشی VerbPrep) در ردیف فهرست واژگان و هیروی پروفایل به شکل «warten auf (A) / sich entscheiden für (A)» رندر می‌شود — فعل bold، sich و حرف اضافه/حالت یک شماره کوچکتر و غیرbold (کامپوننت VerbPhrase؛ تطبیق مستقیم یا بدون sich) ۲) عنوان طولانی هیروی پروفایل خودکار کوچک می‌شود تا یک خط بماند (اندازهٔ اولیه بر اساس طول + حلقهٔ اندازه‌گیری تا 13px، فراتر از آن شکستن خط) ۳) آیکن‌های بلندگو و چشم از ردیف واژه‌ها حذف شدند (در هدر پروفایل موجودند) + state مردهٔ visFa حذف شد ۴) هدر چسبان پروفایل (نوار واژه هنگام اسکرول) از زمینهٔ آبیِ گرادیانی به سطح روشن (سفید/تیره با خط زیرین) با فونت serif تغییر کرد؛ پالت نوار هیرو هم از آبی کارت واژه به گرادیان تِال-سرمه‌ای-بنفش جدید تغییر کرد ۵) رنگ فونت صرف Präteritum خنثی شد (قبلاً amber روی زمینهٔ amber بود و قرمزیِ پایانه‌ها دیده نمی‌شد) — در پروفایل و تمرین‌ها؛ تمرین‌ها از PratText مشترک با هایلایت قرمز استفاده می‌کنند ۶) پرامت نکات هر سه مسیر (تکمیل خودکار تک/گروهی + استخراج) خط پایانی الزامی «🎯 تریک:» گرفت — تریک صوتی/تصویری فارسی برای پیوند تلفظ واژهٔ آلمانی با معنی؛ در پروفایل به شکل کارت کهربایی برجسته رندر می‌شود ۷) پشت فلش‌کارت زیر ترجمه و مثال دوم، خط «🎯 تریک» واژه (trickOf از notes) می‌آید	vite build ✓ — تست مرورگر: ردیف warten auf (A) ✓، هیرو/هدر/پالت ✓، FitText (24px برای واژهٔ ۲۲حرفی) ✓، ging قرمز ✓، کارت تریک در پروفایل ✓، خط تریک پشت کارت روزانه ✓، خوشهٔ مترادف مقایسه (gehen/fahren) ✓، بدون کلید AI → پیام خطای مهربان ✓، ۰ خطای کنسول
2026-11-24	درخواست کاربر — سرِ واژهٔ فعل با sich + حرف اضافه/حالت دستوری پس از «تکمیل»	utils/conjugation.ts (stripHeadAnnotation جدید)، data/verbPrep.ts (annotatedHeadword/bareHead/prepCaseFromNotes جدید)، utils/ai.ts، views/VocabularyView.tsx، utils/storage.ts، utils/wordStatus.ts، views/ExercisesView.tsx، utils/audio.ts، App.tsx، components/HelpModal.tsx، IMPLEMENTATION_STATE.md	بعد از هر مسیر «تکمیل» (تکی 💎⚡⚙️، گروهی، عکس، مقایسه، Excel/JSON) سرِ واژهٔ فعل در باکس واژه با «sich» و حرف اضافه/حالت دستوری کامل می‌شود: warten auf +A / sich freuen auf +A / gratulieren zu +D. اولویت منبع: فهرست سفارشی کاربر در VerbPrep ← دیتاست پایه ← خط «ساختار:» در notes هوش مصنوعی؛ idempotent، فقط فعل‌ها (اسم/صفت دست‌نخورده) و با پیام «باکس واژه کامل شد». امن‌سازی‌ها تا هیچ قابلیتی از دست نرود: تلفظ پسوند را نمی‌خواند (speak)، پاسخ‌های املا/تولید فرم برهنه و بدون sich را هم قبول می‌کنند (verbForms/checkWord)، تطبیق واژه در جمله و رنگ‌بندی صرف با سرِ پسونددار درست کار می‌کنند (findWordInSentence/baseInfinitive)، پیشنهاد وضعیت فعال/دریافتی با لِمّای برهنه (lemmaOf) و prewarm TTS با متن برهنه.	tsx تست منطقی ۳۷/۳۷ ✓ — tsc: صفر خطای جدید (۲۵ خطای قدیمیِ مخزن دست‌نخورده) — vite build ✓
2026-11-30	فلش‌کارت/جلسهٔ روزانه — پایان‌پذیری + حلقهٔ «لغت جدید»	utils/storage.ts (doneToday جدید)، App.tsx، views/ExercisesView.tsx، views/DashboardView.tsx، tests/daily-session.test.ts (جدید)	۱) صف «جلسهٔ روزانه» و «فلش‌کارت» حالا از سهمیهٔ «باقی‌ماندهٔ امروز» ساخته می‌شود (nw−sn و rv−sr)، نه کل سهمیه؛ قبلاً هر ورود دوباره ۱۰ لغت جدید + ۲۰ مرور تازه می‌ساخت و هیچ‌وقت تمام نمی‌شد ۲) واژه‌ای که امروز پاسخ درست گرفته (doneToday) دوباره «سررسید» حساب نمی‌شود — مرحله‌های ۶/۱۰ دقیقه‌ای یادگیری باعث بازگشت همان کارت می‌شدند؛ صف، «مرور سررسیدها» و داشبورد از همین تعریف مشترک استفاده می‌کنند ۳) نمایش دوباره‌ٔ کارتِ ناموفق در همان جلسه دیگر به‌عنوان مرور جدید شمرده نمی‌شود (retry) ۴) باگ حلقهٔ «لغت جدید» همیشه ۰٪: sn فقط در مود daily شمرده می‌شد و فلش‌کارت/مرور اصلاً به آن نمی‌رسید؛ واژه‌ای که اول در تمرین دیگری دیده می‌شد هم از استخر جدید جلسه خارج می‌شد. حالا sn = «اولین بار دیده شدن واژه» در هر تمرین (به‌جز adjdecl)، و sr برای فلش‌کارت/روزانه/مرور سررسیدها ۵) پیام پایان: «✅ مرور امروز تمام شد» با توضیح سهمیه	tsx تست ۴/۴ جدید + ۱۳۴/۱۳۴ کل ✓ — (تصحیح: بررسی tsc آن دور به‌خاطر نبودن node_modules عملاً فقط نحو را می‌سنجید؛ در دور بعد با types:[] دوباره سنجیده شد و خطای نوعِ جدیدی نداشت)
2026-11-30	هدف آزمون + Prüfung hub + Redemittel/Nomen-Verb/Kollokationen	types.ts، utils/examPlan.ts(جدید)، utils/phrases.ts(جدید)، data/phrasebank.ts(جدید)، components/ExamGoalCard.tsx(جدید)، components/ExamHub.tsx(جدید)، components/PhraseTrainer.tsx(جدید)، views/ExercisesView.tsx، App.tsx، views/DashboardView.tsx، utils/trainerKit.ts، utils/gamification.ts، tests(جدید ×2)	۱) کارت «هدف آزمون» (تاریخ/نوع/سطح/هدف واژه) در داشبورد و تب Prüfung: شمارش معکوس، فاز، سهمیهٔ پیشنهادی nw/rv با دکمهٔ اعمال، ریتم آزمون کامل، تمرکز روی ضعیف‌ترین مهارت ۲) FullExam که کاملاً نوشته شده بود ولی به هیچ تبی وصل نبود، حالا از تب Prüfung باز می‌شود و در لایهٔ keep-alive App می‌ماند (با عوض‌کردن تب از بین نمی‌رود)؛ تب «آزمون جامع» → «Prüfung» با سه بخش (هدف / آزمون کامل / آزمون جامع قبلی بدون تغییر) ۳) تب جدید Redemittel: ۲۳۱ عبارت (Redemittel/Nomen-Verb/Kollokationen)، یادگیری + تمرین بازیابی با لایتنر (کلید wb_phrase_srs_v1 در EXTRA_KEYS) ۴) اصلاح کلید شمارش آزمون‌ها در gamification (wb_fullexam_history_v1)	tsx: تست‌های جدید exam-plan ۷ + phrases ۶؛ همهٔ تست‌ها سبز
2026-12-02	ردیاب پوشش واژگان «wichtige B2» + واردکردن فهرست Werkstatt B2	data/refB2.ts(جدید، تولیدشده)، utils/vocabCoverage.ts(جدید)، components/VocabCoverage.tsx(جدید)، components/ExamHub.tsx، views/ExercisesView.tsx، App.tsx، tests/vocab-coverage.test.ts(جدید)	۱) فهرست ۲۰۷۶ واژهٔ Wortliste کتاب Werkstatt B2 (Lesen، تست ۱–۱۰) با ترجمهٔ فارسی (نوشتهٔ Claude؛ نیازمند بازبینی)، آرتیکل/جمع/جداشدنی/+A/+D ‎ پاک‌سازی‌شده، دستهٔ «wichtige B2»، سطح B2؛ دو راه ورود: فایل wichtige-B2-import.xlsx (واردکردن معمولی) یا دکمهٔ ردیاب ۲) ردیاب پوشش در تب Prüfung ← «📚 پوشش واژگان»: درصد کلی، پوشش ۴۹ بخش (Test/Teil)، نمایش بخش‌های خالی، فیلتر ضعیف/خالی، دیدن نداشته‌ها، دکمهٔ «اضافه کردن واژه‌های نداشته‌ام به برنامه» (کلی و برای هر بخش) ۳) تطبیق: بدون آرتیکل/sich/+A/umlaut؛ فعل+حرف‌اضافه با خودِ فعل هم تطبیق می‌خورد؛ در handleAddWords دستهٔ جدید به activeCats (اگر فیلتر فعال باشد) اضافه می‌شود	tsx: ۱۵۴ تست سبز؛ type check بدون خطای جدید (فقط نویز @types/node فایل‌های تست)
2026-12-08	علامت حالت (A/D/G) کنار حروف اضافه + تب «جدول حروف اضافه و حالت‌ها»	data/prepCases.ts (جدید)، components/PrepCaseTable.tsx (جدید)، components/VerbPhrase.tsx (headVPFor)، components/WordDetailModal.tsx، views/VocabularyView.tsx، views/ExercisesView.tsx، App.tsx، tests/prep-cases.test.ts (جدید)	۱) جدول داخلی حدود ۷۰ حرف اضافه با حالت: mit +D (سبز)، für +A (نارنجی)، während/bezüglich +G (آبی)، دوحالته‌ها (an، auf، in، über …) +A/D با A نارنجی و D سبز؛ رنگ‌ها همان کلاس‌های موجود .vp-case-a/d/g ۲) علامت هنگام نمایش از روی جدول ساخته می‌شود (headVPFor در VerbPhrase.tsx، مرجع واحد فعل‌ها و حروف اضافه) — بنابراین واژه‌های قدیمی کتابخانه هم بدون ویرایش دستی و بدون تغییر دادهٔ ذخیره‌شده علامت می‌گیرند؛ جاهای نمایش: فهرست واژگان، چاپ، پروفایل (هیرو و نوار چسبان)، فلش‌کارت (جلو/پشت)، تمرین‌ها ۳) شرط: برچسب نقش «حرف اضافه» یا خالی؛ نقش دیگر (مثلاً seit/bis/während به‌عنوان حرف ربط) دست‌نخورده ۴) تب جدید زیر دستهٔ «حروف اضافه» (بعد از «تمرین فعل‌ها»): فیلتر حالت و سطح، جستجوی آلمانی/فارسی، مثال Wohin?/Wo? برای دوحالته‌ها، نکتهٔ یادسپاری هر حالت، و حالت خودآزمایی با چشم	tsx تست prep-cases ۴/۴ ✓ — vite build ✓ — tsc بدون خطای جدید
2026-12-09	یکدست‌سازی «تمرین‌های ذخیره‌شده» (آرشیو)	components/trainerUI.tsx (ArcBtn، SharedMark، ArchiveRow)، ExamArchive، HoerenTrainer، LesenTrainer، SchreibenCorrector، SentenceDrills، B2GrammarHub، DialogTrainer، KonnektorTrainer، KonnektorProTrainer، WorksheetTrainer، WordFamilyTrainer، views/TenseStoryTrainer	همهٔ ردیف‌های آرشیو یک شکل (ArchiveRow: عنوان + چیپ‌های اطلاعاتی + دکمه‌ها). تمرین‌هایی که در بانک مشترک ابری ذخیره می‌شوند فقط آیکون ابر (بدون متن فارسی) می‌گیرند. اجرا/مشاهده، آزمون دوباره، چاپ، مقایسه و حذف همه فقط آیکون هم‌سبک آیکون‌های اصلی (lucide، اندازهٔ ۱۸، ضخامت ۱٫۷۵) با توضیح فارسی فقط در tooltip/aria-label؛ حذف همچنان با تأییدیه. منطق ذخیره‌سازی، بانک مشترک و تنظیمات بدون تغییر.	بررسی نحو tsc روی فایل‌های تغییرکرده بدون خطا
2026-12-13	تب گرامر — اکاردئون پله‌کانی، آیکون بازی برای هر تب، انتقال آرتیکل/جمع، ظاهر افعال بی‌قاعده	components/GrammarAccordion.tsx (جدید)، components/GrammarGamesModal.tsx (جدید)، components/GrammarCategoryPage.tsx، components/WordwallHub.tsx، components/WordwallCategoryTab.tsx، components/IrrLearnGuide.tsx، components/HelpModal.tsx، data/grammarCategories.ts، views/ExercisesView.tsx، views/TenseStoryTrainer.tsx، views/IrregularVerbsTrainer.tsx، tests/grammar-categories.test.ts	۱) هر دسته با کلیک در همان صفحه اکاردئونی باز می‌شود (دسته ← گروه ← تب)؛ هر سطح کمی جلوتر از سطح بالاتر (پله‌کانی) و حالت باز/بسته در sessionStorage می‌ماند ۲) «داستان همهٔ زمان‌ها» → «متن جای‌خالی زمان‌ها» (Zeiten-Lückentext) و انتخاب زمان به لیست آبشاری (select) ۳) «تمرین آرتیکل» و «تمرین جمع» از Wortschatz برداشته و زیر گرامر ← «آرتیکل و اسم» (leafهای artikel/plural با mode art/plural) گذاشته شد ۴) افعال بی‌قاعده: سوئیچ ۳تایی «آموزش | تمرین | جدول مرور» + کارت تنظیمات با Section و دکمهٔ شروع مثل تمرین‌های صفت؛ توضیح بلند بالا خلاصه شد ۵) «ترکیب‌های اسم + فعل» همان تمرین تب Redemittel است: leaf با link='phrases-nvv' به همان PhraseTrainer می‌رود (بدون کپی)؛ «اسم‌سازی و سبک اسمی» فقط در گرامر (در Redemittel معادل ندارد) ۶) جلوی همهٔ تب‌های گرامر آیکون 🎮 (حتی بدون بازی): پنجرهٔ سطح + «جستجوی جدید» + فهرست بازی‌های ذخیره‌شده با حذف؛ ذخیره در همان ذخیرهٔ مشترک «بازی و گرامر» زیر leafTopic(leaf) (موضوع بازی یا نام آلمانی تب)	vite build ✓ — tsc بدون خطای جدید — تست‌ها ۱۷۹/۱۸۰ (یک شکست قدیمی phrasebank، نامرتبط)

## 2026-12-13 — خانوادهٔ واژگان: افزودن واژهٔ نبوده
- پنجرهٔ افزودن: انتخاب دسته + سریع / نیمه / کامل؛ کارت خانواده باز می‌ماند (بدون کلید AI: فرم دستی).
- فایل‌ها: src/components/WordFamiliesView.tsx, src/views/VocabularyView.tsx
- vite build موفق؛ در برنامه آزمایش دستی نشده. دو خطای tsc در ThemeSettingsSection.tsx و ExercisesView.tsx (خارج از این تغییر).

## 2026-12-14 — دکمهٔ ضربدر پنجره‌ها و پیش‌نمایش چاپ
- `src/utils/iconLayer.ts`: تبدیل خودکار ✕ به فلش برگشت حذف شد.
- `src/utils/printLayer.ts`: بستن پیش‌نمایش در پنجرهٔ تازه (وب‌اپ iOS) اصلاح شد.
- روی آیفون واقعی آزمایش نشده است.

## 2026-12-18 — تب «جستجو» + انتخاب سطح خطی
- تب اصلی جدید «🔍 جستجو» کنار داشبورد/تمرین‌ها/واژگان/تنظیمات (نوار پایین + سایدبار + ترتیب سوایپ): `src/views/SearchView.tsx` (جدید)، `src/components/Navigation.tsx`، `src/App.tsx`.
- جستجو در: واژه‌های کاربر (آلمانی/فارسی/انگلیسی/مترادف/متضاد/مثال/یادداشت/دسته)، بانک مترادف و متضاد، افعال بی‌قاعده، عبارت‌ها (Redemittel/Nomen-Verb/Kollokationen)، همهٔ تمرین‌ها (EXERCISE_NAMES)، تب‌های گرامر، و بخش‌های برنامه (تایمر، پشتیبان، بازیابی، صدا، AI، Hören، Schreiben، …). هر نتیجه همان بخش را باز می‌کند.
- باز کردن مستقیم زیرتب واژگان: کلید sessionStorage `wb_lib_open_tab` در `src/views/VocabularyView.tsx`؛ تب اصلی تمرین‌ها: کلید موجود `wb_main_tab`.
- انتخاب سطح در «لیست واژگان» و «خانواده واژگان» حالا کاملاً تک‌خطی است (برچسب «سطح» و چیپ‌ها در یک ردیف، عرض برابر، بدون شکستن خط): `src/components/LevelChips.tsx` (حالت grid).
- vite build موفق؛ tsc: همان ۴۷ خطای قدیمی، بدون خطای جدید. در مرورگر/آیفون واقعی آزمایش نشده است.

## 2026-12-19 — «متن جای‌خالی حروف اضافه» (Präpositionen-Lückentext)
- بررسی: در برنامه ۸ تب حروف اضافه (جمله‌های تک‌جای‌خالی) + جدول + VerbPrep بود، ولی تمرین «متن پیوستهٔ چندجای‌خالی» (مثل ۱۰ تمرین بیوگرافی کاربر) وجود نداشت → ساخته شد.
- جدید: `src/data/prepClozeData.ts` (نشانه‌گذاری `{{پاسخ|جایگزین;برچسب;نکته}}`، بررسی هم‌ارز zur = zu der، ۱۲ دستهٔ گرامری، بانک آفلاین ۱۸ متن: ۱۰ متن کاربر + ۸ متن موضوعی A2–C1)، `src/utils/prepClozePrompts.ts` (پرامپت ساخت + تجزیهٔ خروجی AI)، `src/components/PrepClozeTrainer.tsx`، `src/tests/prep-cloze.test.ts`.
- امکانات: تایپی / بانک کلمه، تحلیل ضعف به‌تفکیک دسته، «چرا؟» با معلم، ترجمهٔ فارسی بعد از بررسی، دفتر خطاها، چاپ A4، آرشیو (`wb_prepcloze_archive_v1`) + بانک مشترک ابری (skill `prepcloze`)، دکمهٔ «ساخت جدید» (AI)، «بانک آفلاین»، «کپی پرامپت» و «وارد کردن».
- اتصال: ExercisesView (mode + meta)، App.tsx (GramPanel)، grammarCategories (زیر «حروف اضافه ← موضوعی»)، HelpModal، gamification (شمارش آرشیو).
- اصلاح محتوا (بر پایهٔ منابع): Firnberg (Hertha، ۱۹۰۹–۱۹۹۴، وزیر علوم)، Rosenstein (زادهٔ لمبرگ، بزرگ‌شده در کراکوف)، Ludwig (بزرگ‌شده در آخن، تحصیل در فرانکفورت)، Bernhard (Heerlen، Mozarteum)، Gerstl، Jelinek (پیام ویدیویی نوبل).
- تست: tsx ۱۴/۱۴ ✓ — tsc: ۴۸ خطای قدیمی، بدون خطای جدید — vite build ✓. در مرورگر/آیفون واقعی آزمایش نشده است.

## 2026-12-20 — Präsens (conj) از de.wiktionary + صرف فعل مستقیم از ویکی‌واژه
- `src/utils/wiktionary.ts`: `WiktEntry.conj/sep` (ich/du/er از قالب، wir/sie از مصدر، ihr از Imperativ Plural یا ریشه+t/et؛ شکل ناقص/چندمدخلیِ متفاوت ← conj نمی‌سازد)، `wiktConjFor`، `conjDiffers`، `applyWiktFacts` و `wiktFactsPrompt` و `keepAuxFromWikt` گسترش یافتند؛ کش `wb_wikt_v4`.
- جداشدنی/بازتابی محافظه‌کار (فقط شکل کامل/سازگار؛ بازتابی با `healReflexiveConj`).
- `src/components/ConjSearch.tsx`: جدول از ویکی‌واژه (بدون «تکمیل»)، پیشنهاد افزودن با `QuickTranslatePopup` برای فعل ناموجود، هشدار/اصلاح صرف متفاوت، ذخیرهٔ صرف خالی.
- `src/components/ConjWiktSync.tsx` (جدید): همگام‌سازی گروهی با پیش‌نمایش؛ `VerbTable`: نمایش Präsens از ویکی‌واژه برای conj خالی.
- تست: `npx tsx scripts/test-wikt-conj.ts` ✓ — tsc: ۴۸ خطای قدیمی (یکی کمتر)، بدون خطای جدید — vite build ✓. در مرورگر/آیفون واقعی و روی ویکی‌واژهٔ زنده آزمایش نشده است.
- (همان روز) Prät/Perfekt ۶ شخصه (`pastForms.ts`, `PastTables.tsx`)، آیکون راهنمای رنگ، جمع‌شدن موبایل، «فرم‌های بیشتر» (Konjunktiv I/II، Imperativ از ویکی‌واژه، Partizip I/II، zu-Inf.، Futur)؛ تست‌ها و build ✓.
- (همان روز) چک ثانویهٔ Rektion با ویکی‌واژه (`rektionFromLines`/`compareRektion` در wiktionary.ts، `WiktRektionCheck.tsx` در پروفایل فعل): فقط تأیید/هشدار/پیشنهاد، بدون تغییر خودکار؛ کش `wb_wikt_v6`.


## 2026-12-20 — یکسان‌سازی تصحیح، ایرادگیری و نمره‌دهی (فاز ۱: هسته + ۳ گروه تمرین)
- هستهٔ جدید: `src/utils/feedbackKit.ts` (منطق) و `src/components/FeedbackKit.tsx` (ظاهر). الگو: «متن جای‌خالی حروف اضافه».
- قاعده: تصحیح/نمره محلی و فوری (بدون توکن) ← اول «پاسخ پایه» (پاسخ درست + دسته + قاعدهٔ آماده، پاسخ چندکلمه‌ای با خط‌زدن کلمهٔ غلط) ← فقط با «🧠 چرا؟» معلم توضیح می‌دهد (حالت lean، کش در `wb_fb_why_v1` تا ۲۰۰ مورد) ← بعد از آن چت درون‌صفحه‌ای (InlineTeacherChat).
- نمره‌دهی واحد: درست = ۱، تقریباً درست = ۰٫۵؛ درصد و برچسب (عالی ≥۹۰ · خیلی خوب ≥۷۵ · خوب ≥۶۰ · قابل‌قبول ≥۵۰ · نیاز به تمرین).
- منتقل‌شده: PrepClozeTrainer، GrammarTopicHub (همهٔ هابهای صفت/حروف اضافه/جمله/حروف ربط)، B2GrammarHub (Konjunktiv II، Passiv، Trennbare Verben). مودال‌های چت تکراری این‌ها حذف و با چت درون‌صفحه‌ای واحد جایگزین شد.
- ❌ مانده برای فازهای بعد: WorksheetTrainer، KonnektorTrainer، KonnektorProTrainer، SentenceDrills، VerbPrep، TenseStoryTrainer، IrregularVerbsTrainer، KompositaTrainer، SynAntTrainer، PhraseTrainer، DialogTrainer، TatoebaLuecke، WordFamilyTrainer و حالت‌های داخلی ExercisesView.
- تست: `src/tests/feedback-kit.test.ts` ✓ — tsc: ۵۰ خطای قدیمی بدون افزایش — vite build ✓.

## 2026-12-20 — یکسان‌سازی تصحیح (فاز ۲) + چت مستقیم + متن کوتاه
- هر ایراد دو دکمهٔ روشن دارد: «🧠 چرا؟ — توضیح کوتاه» (یک توضیح ≤۲ جمله، کش در `wb_fb_why_v2`، بعدش چت باز می‌شود) و «💬 چت — سؤال خودت» (مستقیم؛ تا چیزی نفرستی توکن مصرف نمی‌شود). برای پاسخ درست فقط «چت».
- سیاست متن: هیچ‌جای برنامه توضیح بلند/انشا نباشد — توضیح معلم و چت حداکثر ۲ جملهٔ کوتاه (پرامپت‌های FeedbackKit، InlineTeacherChat، Dialog و Konnektor).
- منتقل‌شده در این فاز: DialogTrainer (تصحیح با AI، نمره ۰–۱۰۰ → ok/close/bad، فقط چت)، SentenceDrills (چیدن جمله: چت پایین با بلوک واحد؛ صفحهٔ پایان با نمره/برچسب واحد، املا هم)، KonnektorTrainer (نمره + ایرادها بعد از تصحیح؛ چت ذخیره‌شده در آرشیو دست‌نخورده).
- ❌ مانده: WorksheetTrainer، KonnektorProTrainer، VerbPrep، TenseStoryTrainer، IrregularVerbsTrainer، KompositaTrainer، SynAntTrainer، PhraseTrainer (چت عبارت‌ها)، TatoebaLuecke، WordFamilyTrainer، حالت‌های ExercisesView.

## 2026-12-21 — یکسان‌سازی تصحیح (فاز ۳)
- WorksheetTrainer: بازخورد هر جمله با `FbInstant` (نمره/پاسخ/قاعده/«چرا؟»)، «🤖 چرا این جواب؟»ی جدا حذف شد (جایش «🧠 چرا؟»ی واحد)؛ چت ذخیره‌شده در آرشیو سر جایش (QUICK_QS و پرامپت کوتاه شد). صفحهٔ پایان با `FbResults` (نمره + دسته + ایرادها) و دکمهٔ «تکرار غلط‌ها».
- KonnektorProTrainer: در بازخورد AI اول چیزهای اصلی (جملهٔ خط‌خورده/درست، گرامری، ایرادها) و بقیه (ترجمه‌ها، برداشت، مفهومی، تفکر آلمانی، نقاط قوت) زیر «جزئیات» جمع شد؛ نمرهٔ پایان با `FbScoreBar`. متن‌های AI در `konnektorPrompts.ts` کوتاه شد (≤۱ جمله / ۱۲ کلمه، توضیح ایراد ≤۸ کلمه؛ چت ≤۲ جمله).
- ❌ مانده: VerbPrep، TenseStoryTrainer، IrregularVerbsTrainer، KompositaTrainer، SynAntTrainer، PhraseTrainer (چت عبارت‌ها)، TatoebaLuecke، WordFamilyTrainer، حالت‌های ExercisesView.

## 2026-12-21 — یکسان‌سازی تصحیح (فاز ۴)
- TenseStoryTrainer: نوار نمره با `FbScoreBar`؛ زیر متن فقط جاهای غلط می‌آیند، با `FbMistakeCard` (پاسخ تو/درست، قاعدهٔ آماده یا گرامر AI، «🧠 چرا؟»)؛ «معنا» و «تفکر آلمانی» زیر «جزئیات»؛ چت ذخیره‌شدهٔ هر جای خالی با دکمهٔ «💬 چت — سؤال خودت». کارت‌های جاهای درست از صفحهٔ بازی برداشته شد (در «پاسخنامهٔ کامل» همچنان هست). پاسخنامه هم نوار نمرهٔ واحد دارد. پرامپت تصحیح و چت کوتاه شد (هر فیلد ≤۱۰ کلمه؛ چت ≤۲ جمله).
- IrregularVerbsTrainer: صفحهٔ نتیجه با `FbScoreBar` (کمکی جدید `fbSummaryFrom`)؛ متن‌های توضیحی حین بازی کوتاه شد. مقایسهٔ حرف‌به‌حرف «پاسخ تو/شکل درست» قبلاً هم‌سبک بود و دست‌نخورده ماند.
- ❌ مانده: VerbPrep، KompositaTrainer، SynAntTrainer، PhraseTrainer (چت عبارت‌ها)، TatoebaLuecke، WordFamilyTrainer، حالت‌های ExercisesView.

## 2026-12-21 — یکسان‌سازی تصحیح (فاز ۵)
- VerbPrep (فعل + حرف اضافه): دکمه‌های «🧠 چرا؟ — توضیح کوتاه» و «💬 چت — سؤال خودت» هم‌شکل بقیهٔ تمرین‌ها (هر دو حالت جمله‌ای و کلاسیک)؛ صفحهٔ پایان جلسه با `FbScoreBar`؛ پرامپت توضیح و چت ≤۲ جمله؛ سؤال‌های آمادهٔ چت کوتاه. منطق SRS/دفتر خطاها و کش `vpwhy`/`vpq` دست‌نخورده.
- KompositaTrainer: نمرهٔ برگه با `FbScoreBar` (نیم‌نمره حفظ شد)؛ راهنمای بالای برگه و یادداشت نیم‌نمره کوتاه؛ پرامپت چت ≤۲ جمله؛ سؤال‌های آماده کوتاه.
- ❌ مانده: SynAntTrainer، PhraseTrainer (چت عبارت‌ها)، TatoebaLuecke، WordFamilyTrainer، حالت‌های ExercisesView.

## 2026-12-21 — یکسان‌سازی تصحیح (فاز ۶)
- SynAntTrainer (مترادف/متضاد) و TatoebaLuecke (جای خالی با جملهٔ واقعی): پایان تمرین با `FbScoreBar`؛ بعد از پاسخ، بلوک واحد `FbWhy` (غلط/تقریباً: «🧠 چرا؟ — توضیح کوتاه» + «💬 چت — سؤال خودت»؛ درست: فقط «چت»). هیچ فراخوانی AI خودکار نیست — فقط با دکمه (کش `wb_fb_why_v2`). تصحیح محلی و بدون توکن مثل قبل.
- ❌ مانده: PhraseTrainer (چت عبارت‌ها)، WordFamilyTrainer، حالت‌های ExercisesView.

## 2026-12-21 — یکسان‌سازی تصحیح (فاز ۷ — پایان)
- ExercisesView: همهٔ حالت‌های درون‌صفحه‌ای (آرتیکل، جمع، صرف صفت، Prät/Perf، مترادف/متضاد، صرف فعل، خانوادهٔ واژه، حرف اضافه+آرتیکل، معنی واژه) بنر نتیجهٔ هم‌سبک (✅ درست! / ❌ پاسخ درست…) + `FbWhy` واحد (چرا؟/چت) دارند. مقایسهٔ MistakeComparison و کارت واژه دست‌نخورده. پرامپت بررسی جمله کوتاه شد (توضیح ≤۱۰ کلمه).
- PhraseTrainer: تمرین جای‌خالی/تایپ عبارت و تمرین اصطلاحات با `FbWhy` و نمرهٔ پایان `FbScoreBar`؛ مودال چت عبارت‌ها با `InlineTeacherChat` واحد جایگزین شد (کد چت تکراری حذف).
- WordFamilyTrainer: نمرهٔ پایان `FbScoreBar`؛ زیر هر جای خالی غلط `FbWhy`.
- PrepCaseTable: پرامپت چت و سؤال‌های آماده کوتاه (≤۲ جمله).
- ✅ همهٔ تمرین‌های فهرست‌شده منتقل شد. باقی‌مانده فقط چت‌های «مرجع» (WordChatPopup واژه‌ها) که تمرین نیستند.

## YouGlish در Redemittel (2026-12-22)
- آیکون «در ویدیو بشنو» کنار آیکون‌های هر عبارت (یادگیری) و بعد از پاسخ (تمرین).
- پیام «این عبارت در YouGlish نبود» وقتی ویدیویی نیست.

## پادکست (2026-12-23)
- کادر عنوان با هالهٔ رنگی/برق اُریب (`ShowHero`).
- جستجو تا ۲۰۰ نتیجه؛ قسمت‌ها = Apple + کل RSS (`allEpisodes`)؛ جستجوی داخل قسمت‌ها؛ بررسی «متن‌دار» ۴۰تایی.
- متن Whisper (از هر بخش) قسمت را «متن‌دار» می‌کند (`utils/podTx.ts`)؛ متن‌های قبلی از کش بازیابی می‌شوند.
- آکاردئون «ادامه» و «تازه‌ها»؛ ردیف افقی هر سطح + پنجرهٔ دوستونه (`PodLevels`).


## پادکست: ترجمهٔ فارسی (۲۳ دسامبر ۲۰۲۶)
✅ ترجمهٔ جمله‌به‌جمله زیر متن پادکست، ترجمهٔ کل متن در پس‌زمینه، حافظهٔ ترجمه‌ها (جزئیات: CHANGES-podcast-translate.md)
❌ مانده: آزمایش با کلید واقعی روی گوشی

## Hören: قالب رسمی آزمون
انجام شد (جزئیات: CHANGES-hoeren-official.md). تست: src/tests/hoeren-format.test.ts. باقی‌مانده: C1، A1/A2، ÖSD B2.
