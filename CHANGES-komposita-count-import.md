# Komposita: تعداد دقیق + سطح + ساخت دستی با هوش مصنوعی بیرونی

فایل‌ها با همان مسیرهای ریپو در ZIP هستند؛ روی ریشهٔ پروژه کپی کنید (ساختار پوشه‌ها حفظ شود). مبنا: آخرین نسخهٔ GitHub (abf4197).

- src/utils/komposita.ts
  - `buildKompPrompt`: تعداد «دقیقاً N» و شمارش قبل از پاسخ؛ راهنمای سطح (A1…C2)، «همه» = پخش‌شده روی چند سطح.
  - `generateKompItems`: ردیف‌های نامعتبر/تکراری که حذف می‌شدند دیگر تعداد را کم نمی‌کنند؛ تا ۴ دور مابقی خواسته می‌شود و در پایان دقیقاً N ردیف برمی‌گردد.
  - `parseKompImport` (جدید): خواندن JSON از هوش مصنوعی بیرونی (با/بدون ```json یا متن اضافه)، حذف تکراری، حداقل ۱ پاسخ معتبر برای هر ردیف.
- src/components/KompositaTrainer.tsx
  - `startFromMade`: مسیر مشترک ساخت با معلم و ورود دستی ← بانک ← برگه ← «آزمون‌های ذخیره‌شده» ← بانک ابری.
  - اکاردئون «ساخت دستی (هوش مصنوعی بیرونی)»: پرامپت با سطح/تعداد/موضوع انتخابی، دکمهٔ کپی، کادر چسباندن جواب، «📥 چسباندن» و «▶ ساخت آزمون از متن» (بدون نیاز به کلید معلم).
  - اگر AI در ۴ دور هم به تعداد کامل نرسد، پیام می‌گوید چند ردیف ساخته شد.

تست: `vite build` ✓ ؛ خطاهای TS همان ۵۰ مورد قبلی ریپو (هیچ خطای جدید).

## Nachtrag: robuster manueller Import
- src/utils/komposita.ts — `parseKompReport`/`parseKompImport`: toleriert geschweifte Anführungszeichen, Komma am Ende, Text/```json drumherum, Objekte ohne [ ]; ein kaputtes Objekt kippt nicht mehr alles (nur diese Zeile wird abgelehnt); Bericht mit Ablehnungsgrund pro Zeile.
- src/components/KompositaTrainer.tsx — Meldung unter dem Textfeld mit Grund, Toast „N Zeilen importiert, M abgelehnt“.
- src/main.tsx — ErrorBoundary um die App (statt weißer Seite eine Fehlerkarte).

## Nachtrag 2: gespeicherte Übungen gingen verloren + Import-Buttons
- Ursache: Bei vollem Browser-Speicher (localStorage, u. a. durch den Cloud-Ausgangskorb mit bis zu 120 Dokumenten) schlug das Speichern still fehl → in der Liste sichtbar, nach dem Verlassen wieder weg.
- src/utils/trainerKit.ts — `saveList`: bei Fehler Platz schaffen (Ausgangskorb auf die neuesten 12 kürzen) und einmal erneut speichern.
- src/utils/aiBank.ts — `aiBankTrimOutbox`.
- src/components/KompositaTrainer.tsx — `saveHist` prüft wirklich Geschriebenes, schafft Platz, entschlackt alte Blätter (Chat/Notizen), warnt per Toast; neuer Button „🗑 پاک کردن“ (leert das Einfügefeld); „▶ ساخت آزمون“ ohne „از متن“.
