/**
 * telcB2Models.ts — نمونه‌متن‌ها و ایده‌های کامل برای telc B2 (Schreiben + Sprechen)
 * برای حفظ‌کردن و سپس ویرایش در آزمون. هر خط = یک بند/یک ایده‌ی کامل، نه عبارت کوتاه.
 * قالب هر خط مثل phrasebank.ts: «آلمانی | خلاصه‌ی فارسی». کلمه‌ی بین *ستاره* در تمرین «جای‌خالی» پنهان می‌شود.
 * این دسته‌ها در تب Redemittel (بخش Redemittel) نمایش داده می‌شوند و با همان لایتنر، تمرین، چاپ و ویرایش کار می‌کنند.
 */
export const TELC_CATS: { id: string; label: string; use?: 'S' | 'M' | 'SM' }[] = [
  { id: 'telc_s_aufbau', label: 'telc ✍️ ساختار و چک‌لیست', use: 'S' },
  { id: 'telc_s_beschwerde', label: 'telc ✍️ شکایت (Heizung)', use: 'S' },
  { id: 'telc_s_anfrage', label: 'telc ✍️ درخواست اطلاعات (Kurs)', use: 'S' },
  { id: 'telc_s_absage', label: 'telc ✍️ لغو + پیشنهاد (du)', use: 'S' },
  { id: 'telc_s_termin', label: 'telc ✍️ جابه‌جایی قرار', use: 'S' },
  { id: 'telc_m_ablauf', label: 'telc 🗣️ روند و ترفندها', use: 'M' },
  { id: 'telc_m_homeoffice', label: 'telc 🗣️ Präsentation: Homeoffice', use: 'M' },
  { id: 'telc_m_medien', label: 'telc 🗣️ Präsentation: Soziale Medien', use: 'M' },
  { id: 'telc_m_sprachen', label: 'telc 🗣️ Präsentation: Fremdsprachen', use: 'M' },
  { id: 'telc_m_vierTage', label: 'telc 🗣️ Diskussion: ۴ روز کاری', use: 'M' },
  { id: 'telc_m_handy', label: 'telc 🗣️ Diskussion: موبایل کودکان', use: 'M' },
  { id: 'telc_m_reaktion', label: 'telc 🗣️ واکنش به پارتنر', use: 'M' },
  { id: 'telc_m_verkehr', label: 'telc 🗣️ Präsentation: Verkehr/Umwelt', use: 'M' },
  { id: 'telc_m_ehrenamt', label: 'telc 🗣️ Präsentation: Ehrenamt', use: 'M' },
  { id: 'telc_m_stadtland', label: 'telc 🗣️ Präsentation: Stadt/Land', use: 'M' },
  { id: 'telc_m_online', label: 'telc 🗣️ Diskussion: خرید آنلاین', use: 'M' },
  { id: 'telc_m_auto', label: 'telc 🗣️ Diskussion: ممنوعیت خودرو', use: 'M' },
  { id: 'telc_m_fernstudium', label: 'telc 🗣️ Diskussion: Fernstudium', use: 'M' },
  { id: 'telc_s_reklamation', label: 'telc ✍️ Reklamation (سفارش آنلاین)', use: 'S' },
  { id: 'telc_s_bewerbung', label: 'telc ✍️ Bewerbung (Teilzeit)', use: 'S' },
  { id: 'telc_s_rat', label: 'telc ✍️ نصیحت به دوست (du)', use: 'S' },
  { id: 'telc_s_nachbar', label: 'telc ✍️ درخواست از همسایه', use: 'S' },
  { id: 'telc_s_meinung', label: 'telc ✍️ Stellungnahme (Leserbrief)', use: 'S' },
  { id: 'telc_m_gesundheit', label: 'telc 🗣️ Präsentation: Gesundheit/Sport', use: 'M' },
  { id: 'telc_m_balance', label: 'telc 🗣️ Präsentation: Work-Life-Balance', use: 'M' },
  { id: 'telc_m_technik', label: 'telc 🗣️ Präsentation: Technik/KI', use: 'M' },
  { id: 'telc_m_fleisch', label: 'telc 🗣️ Diskussion: مصرف گوشت', use: 'M' },
  { id: 'telc_m_ausland', label: 'telc 🗣️ Diskussion: Auslandssemester', use: 'M' },
  { id: 'telc_m_ausflug', label: 'telc 🗣️ Problemlösung: گردش گروهی', use: 'M' },
  { id: 'telc_m_umzug', label: 'telc 🗣️ Problemlösung: کمک به اسباب‌کشی', use: 'M' },
  { id: 'telc_m_teamevent', label: 'telc 🗣️ Problemlösung: Teamevent', use: 'M' },
  { id: 'telc_m_planung', label: 'telc 🗣️ Problemlösung: جشن خداحافظی', use: 'M' }
];

export const TELC_RAW: Record<string, string> = {
  'redemittel:telc_s_aufbau': `
Aufbau in fünf Schritten: Anrede, Grund des Schreibens, ein Absatz pro *Leitpunkt*, Schlusssatz mit Bitte oder Wunsch, Gruß mit Name. | ساختار: سلام، دلیل نوشتن، یک بند برای هر Leitpunkt، جمله‌ی پایانی، خداحافظی و نام
Vor dem Schreiben nehme ich mir drei Minuten: Ich unterstreiche alle Leitpunkte, notiere zu jedem eine Idee und entscheide, ob ich Sie oder *du* schreibe. | قبل از نوشتن ۳ دقیقه: Leitpunktها را خط بکشید، برای هرکدام ایده بنویسید، Sie یا du را تعیین کنید
Beim Schreiben gebe ich zu jedem Leitpunkt mindestens zwei Sätze mit einem Grund oder Beispiel, damit der Text *vollständig* ist und die verlangte Länge erreicht. | هنگام نوشتن: برای هر Leitpunkt حداقل دو جمله با دلیل یا مثال (طول را از متن آزمون بررسی کنید)
Zum Schluss kontrolliere ich fünf Minuten lang die Verbposition im Nebensatz, Artikel, Kasus, Groß- und Kleinschreibung sowie Anrede und *Grußformel*. | در پایان ۵ دقیقه بازبینی: جایگاه فعل، artikel، حالت، حروف بزرگ و کوچک، سلام و خداحافظی`,

  'redemittel:telc_s_beschwerde': `
Sehr geehrte Frau Berger, ich schreibe Ihnen, weil in meiner Wohnung seit zwei Wochen die *Heizung* nicht richtig funktioniert und ich mich deshalb an Sie wenden möchte. | سلام و دلیل نوشتن: خرابی شوفاژ از دو هفته پیش
Zuerst möchte ich erklären, was passiert ist: Die Heizung wird nur *lauwarm*, und nachts sinkt die Temperatur im Schlafzimmer auf unter 16 Grad. Ich habe das Problem schon letzte Woche telefonisch gemeldet, aber bisher hat sich niemand bei mir gemeldet. | Leitpunkt ۱: شرح مشکل و اینکه قبلاً تلفنی گزارش داده‌اید
Außerdem bitte ich Sie, so schnell wie möglich einen Handwerker zu schicken. Ich bin diese Woche nur montags und mittwochs vormittags zu Hause, deshalb wäre ich Ihnen *dankbar*, wenn der Termin an einem dieser Tage stattfinden könnte. | Leitpunkt ۲: درخواست اعزام تعمیرکار و زمان حضور شما
Sollte das Problem nicht bis Ende der Woche gelöst sein, müsste ich leider prüfen, ob ich die Miete anteilig *mindern* darf. Ich hoffe aber, dass wir eine einfache Lösung finden. | Leitpunkt ۳: پیامد در صورت حل نشدن، با لحن مؤدبانه
Für Rückfragen erreichen Sie mich jederzeit unter dieser E-Mail-Adresse. Ich bedanke mich im Voraus für Ihre schnelle *Hilfe* und verbleibe mit freundlichen Grüßen, Name. | پایان: امکان تماس، تشکر پیشاپیش، خداحافظی`,

  'redemittel:telc_s_anfrage': `
Sehr geehrte Damen und Herren, auf Ihrer Internetseite habe ich gelesen, dass Sie im Januar einen *Abendkurs* für Deutsch auf dem Niveau C1 anbieten, und würde mich gern genauer darüber informieren. | سلام و دلیل نوشتن: دیدن آگهی دوره‌ی شبانه
Zunächst möchte ich wissen, wie viele Unterrichtsstunden pro Woche stattfinden und ob der Kurs auch am Samstag angeboten wird, da ich unter der Woche bis 18 Uhr *arbeite*. | Leitpunkt ۱: ساعت‌ها و امکان کلاس شنبه، با دلیل
Außerdem interessiert mich, wie hoch die *Kursgebühr* ist und ob Lehrmaterial und Prüfungsgebühr darin enthalten sind. | Leitpunkt ۲: هزینه و اینکه کتاب و امتحان شامل است یا نه
Schließlich möchte ich fragen, ob ich vor der Anmeldung an einer Probestunde teilnehmen oder einen *Einstufungstest* machen kann, damit ich sicher bin, dass das Niveau zu mir passt. | Leitpunkt ۳: کلاس آزمایشی یا آزمون تعیین سطح
Ich wäre Ihnen sehr verbunden, wenn Sie mir die Unterlagen per E-Mail *zuschicken* könnten. Vielen Dank im Voraus und freundliche Grüße, Name. | پایان: درخواست ارسال مدارک، تشکر`,

  'redemittel:telc_s_absage': `
Liebe Katrin, vielen Dank für deine Einladung zur *Einweihungsfeier* am Samstag, ich habe mich sehr darüber gefreut! | سلام و تشکر برای دعوت جشن خانه‌ی جدید
Leider kann ich nicht kommen, weil ich an diesem Tag schon einen Termin habe, den ich nicht *verschieben* kann: Meine Schwester besucht mich aus dem Ausland, und wir haben schon lange einen Ausflug geplant. | Leitpunkt ۱: لغو با دلیل قانع‌کننده
Damit wir uns trotzdem sehen, schlage ich vor, dass wir uns nächste Woche auf einen Kaffee treffen. Wie wäre es am Mittwoch nach der Arbeit? Ich kenne ein nettes *Café* in deiner Nähe. | Leitpunkt ۲: پیشنهاد جایگزین با روز و مکان مشخص
Ich möchte dir außerdem gern etwas zur Feier mitgeben; sag mir bitte, ob du dir etwas *Bestimmtes* wünschst. | Leitpunkt ۳: هدیه و پرسیدن علاقه‌ی او
Ich hoffe, dass du nicht enttäuscht bist, und freue mich auf deine Antwort. Liebe Grüße, Name | پایان: امید به درک و منتظر پاسخ`,

  'redemittel:telc_s_termin': `
Sehr geehrter Herr Huber, ich schreibe Ihnen, weil ich den Termin am Donnerstag, dem 14., leider nicht *wahrnehmen* kann, und möchte Sie bitten, ihn zu verschieben. | سلام و دلیل نوشتن: نمی‌توانم قرار پنجشنبه را بیایم
Der Grund ist, dass ich an diesem Tag eine Prüfung habe, die ich schon vor Monaten angemeldet habe. Ich habe leider erst gestern bemerkt, dass sich die beiden Termine *überschneiden*. | Leitpunkt ۱: دلیل (امتحان از قبل ثبت‌شده) و اینکه دیر متوجه شدید
Ich könnte stattdessen am Dienstag oder Freitag der gleichen Woche kommen, jeweils nach 14 Uhr. Falls Ihnen keiner dieser Tage passt, richte ich mich gern nach Ihrem *Vorschlag*. | Leitpunkt ۲: دو زمان جایگزین و انعطاف
Ich entschuldige mich für die Unannehmlichkeiten und danke Ihnen für Ihr *Verständnis*. | عذرخواهی و تشکر برای درک
Bitte bestätigen Sie mir kurz den neuen Termin. Mit freundlichen Grüßen, Name | پایان: درخواست تأیید قرار جدید`,

  'redemittel:telc_m_ablauf': `
So läuft die Prüfung: Zuerst habe ich 20 Minuten Vorbereitungszeit, danach folgen Präsentation, Diskussion und Problemlösung mit meinem Partner, insgesamt etwa 15 *Minuten* bei zwei Kandidaten. | روند: ۲۰ دقیقه آماده‌سازی، سپس سه بخش با پارتنر (حدود ۱۵ دقیقه برای دو نفر)
Meine Notizen bestehen nur aus Stichwörtern und Beispielen, denn ich lese nie *ganze* Sätze ab und schaue meinen Partner und die Prüfer an. | یادداشت‌ها فقط کلیدواژه و مثال؛ جمله‌ی کامل نخوانید و به طرف‌ها نگاه کنید
Wenn mir ein Wort fehlt, umschreibe ich es ruhig: Das ist so etwas wie ..., man braucht es, wenn man ... *möchte*. | اگر لغتی یادتان نیامد توصیفش کنید و بحث را ادامه دهید
Wenn ich etwas nicht verstanden habe, frage ich höflich nach: Könnten Sie das bitte noch einmal *wiederholen*? | اگر نفهمیدید مؤدبانه بپرسید
Ich lasse meinen Partner nicht allein reden, sondern reagiere auf seine Ideen, stelle Fragen und *ergänze* meine eigenen Punkte. | پارتنر را تنها نگذارید؛ واکنش، سؤال و ایده‌ی خودتان`,

  'redemittel:telc_m_homeoffice': `
Ich möchte Ihnen heute etwas über das *Homeoffice* erzählen, ein Thema, das seit einigen Jahren immer wichtiger wird und über das viele Menschen sehr unterschiedlich denken. | مقدمه: معرفی موضوع و اهمیت آن
Zuerst berichte ich von meiner Erfahrung: Ich habe viele Jahre im Büro gearbeitet, und einige Monate durfte ich von zu Hause aus arbeiten. Am Anfang war das ungewohnt, aber später habe ich sehr *konzentriert* gearbeitet. | بخش ۱: تجربه‌ی شخصی (را با تجربه‌ی خودتان عوض کنید)
In meinem Heimatland ist Homeoffice noch nicht so *verbreitet* wie hier, weil viele Firmen Angst haben, dass die Mitarbeiter weniger arbeiten. Während der Pandemie hat sich das teilweise geändert. | بخش ۲: وضعیت در کشور خودتان
Der größte Vorteil ist, dass man keine Zeit im Verkehr verliert und den Tag flexibel planen kann. Ein Nachteil ist, dass der Kontakt zu den Kollegen fehlt und man Arbeit und *Freizeit* schwer trennen kann. | بخش ۳: مزایا و معایب
Meiner Meinung nach ist eine Mischung die beste Lösung: zwei oder drei Tage zu Hause, die übrigen im Büro. Vielen Dank für Ihre Aufmerksamkeit, ich beantworte gern Ihre *Fragen*. | بخش ۴: نظر شخصی و پایان`,

  'redemittel:telc_m_medien': `
In meiner Präsentation geht es um die Rolle der *sozialen* Medien im Alltag, denn fast jeder von uns benutzt sie täglich, oft mehrere Stunden. | مقدمه: نقش شبکه‌های اجتماعی در زندگی روزمره
Ich nutze soziale Medien vor allem, um mit meiner Familie und meinen Freunden im Ausland in Kontakt zu bleiben. Seit ich in Wien lebe, ist das für mich besonders *wichtig* geworden. | بخش ۱: تجربه‌ی شخصی
In meinem Heimatland sind Messenger-Dienste sehr beliebt, und viele informieren sich nur noch über das Handy, während die Zeitung immer weniger gelesen wird. Das hat Folgen für die *Meinungsbildung*. | بخش ۲: وضعیت در کشور خودتان
Positiv ist, dass man schnell Informationen bekommt und Menschen auf der ganzen Welt verbinden kann. Negativ ist, dass falsche Nachrichten sich schnell verbreiten und manche zu viel Zeit damit *verbringen*. | بخش ۳: مزایا و معایب
Ich bin der Ansicht, dass man soziale Medien nutzen soll, aber bewusst: mit festen Zeiten und kritischem Blick. Zum *Schluss* möchte ich Sie fragen, wie Sie das handhaben. | بخش ۴: نظر و پایان با سؤال به شنونده`,

  'redemittel:telc_m_sprachen': `
Ich habe das Thema *Fremdsprachen* gewählt, weil ich selbst gerade Deutsch lerne und weiß, wie viel Zeit und Geduld dazu nötig sind. | مقدمه: چرا این موضوع را انتخاب کردم
Meine Erfahrung ist, dass man am schnellsten lernt, wenn man die Sprache täglich benutzt. Ich lese Texte, höre Podcasts und spreche mit Nachbarn, auch wenn ich manchmal Fehler *mache*. | بخش ۱: تجربه‌ی شخصی
In meinem Heimatland lernt man Fremdsprachen meist in der Schule, aber dort wird viel Grammatik und wenig *Sprechen* geübt. Deshalb besuchen viele zusätzlich private Kurse. | بخش ۲: وضعیت در کشور خودتان
Ein Vorteil ist, dass man bessere Chancen im Beruf hat und neue Kulturen kennenlernt. Ein Nachteil ist der hohe Aufwand und dass man am Anfang oft unsicher und *frustriert* ist. | بخش ۳: مزایا و معایب
Meiner Meinung nach sollte man keine Angst vor Fehlern haben, denn nur so kommt man weiter. Vielen Dank für Ihre *Aufmerksamkeit*. | بخش ۴: نظر و پایان`,

  'redemittel:telc_m_vierTage': `
Ich bin dafür, die Arbeitswoche auf vier Tage zu verkürzen, denn ausgeruhte Mitarbeiter arbeiten *konzentrierter* und werden seltener krank. Das nützt am Ende auch dem Unternehmen. | موضع و استدلال اول
Ein Beispiel dafür sind Firmen, die das schon ausprobiert haben: Die Mitarbeiter waren zufriedener, und die Leistung ist gleich geblieben. Außerdem hat man mehr Zeit für Familie, Weiterbildung und *Ehrenamt*. | مثال و استدلال دوم
Ich verstehe Ihr Argument, dass nicht alle Berufe dafür geeignet sind, zum Beispiel im Krankenhaus oder im Verkauf. Das stimmt, aber dort könnte man mit *Schichtmodellen* trotzdem genug Personal einplanen. | پذیرش بخشی از استدلال طرف مقابل و ردّ آن
Wir könnten uns vielleicht darauf einigen, das Modell zuerst in Büroberufen zu testen und danach zu entscheiden. So bleibt das Risiko *klein*. | پیشنهاد سازش و جمع‌بندی`,

  'redemittel:telc_m_handy': `
Meiner Meinung nach sollten Kinder erst ab etwa zwölf Jahren ein eigenes Handy haben, weil jüngere Kinder die Risiken im Internet noch nicht *einschätzen* können. | موضع و استدلال اول
Ein wichtiger Punkt ist außerdem, dass Kinder sich bewegen und mit Freunden spielen sollen, statt stundenlang auf den Bildschirm zu schauen. Das fördert Gesundheit und *Konzentration*. | استدلال دوم
Natürlich muss man bedenken, dass Eltern erreichbar sein wollen und dass Kinder sonst ausgegrenzt werden. Da haben Sie recht, aber dafür reicht ein einfaches Handy ohne *Internet*. | پذیرش و ردّ استدلال مخالف
Ich schlage vor, dass Eltern klare Regeln aufstellen: feste Zeiten, Filter und regelmäßige Gespräche darüber, was die Kinder online *erleben*. | پیشنهاد سازش و جمع‌بندی`,

  'redemittel:telc_m_reaktion': `
Das war eine sehr interessante Präsentation, besonders Ihr Beispiel mit ... hat mich überzeugt. Ich habe aber eine Frage: Wie ist das bei Ihnen im *Heimatland*, ist die Situation dort ähnlich? | واکنش به ارائه‌ی پارتنر: تعریف، سؤال
Ich stimme Ihnen in einem Punkt zu, nämlich dass ..., aber ich sehe einen anderen *Aspekt*: ... Was würden Sie dazu sagen? | موافقت جزئی، نکته‌ی دیگر، پرسیدن نظر`,

  'redemittel:telc_m_planung': `
Wir sollen also gemeinsam eine Abschiedsfeier für unseren Kursleiter *planen*. Ich schlage vor, dass wir zuerst über Ort, Zeit, Essen und Geschenk sprechen. Womit möchten Sie anfangen? | شروع: تعیین موضوع‌ها و پرسیدن ترجیح پارتنر
Was den Ort betrifft, fände ich ein Restaurant zu teuer; wie wäre es, wenn wir die Feier im Kursraum machen? Dort sind wir unter uns, und es kostet *nichts*. | پیشنهاد مکان با دلیل
Das ist ein guter Punkt, aber der Raum ist am Abend vielleicht geschlossen. Dann könnten wir direkt nach dem Unterricht feiern, das ist für alle *bequemer*. | واکنش به پیشنهاد و راه‌حل جایگزین
Beim Essen schlage ich vor, dass jeder etwas mitbringt, zum Beispiel Salate, Kuchen oder Getränke. So gibt es eine große Auswahl, und wir können auf *Vegetarier* Rücksicht nehmen. | پیشنهاد غذا
Für das Geschenk könnten wir Geld sammeln, jeder gibt fünf Euro, und wir kaufen ein Buch oder einen Gutschein. Wer *übernimmt* das Einkaufen? | هدیه و تقسیم کار
Dann fasse ich zusammen: Wir feiern am letzten Kurstag im Kursraum, jeder bringt etwas zu essen mit, und ich *kümmere* mich um das Geschenk. Sind Sie damit einverstanden? | جمع‌بندی و گرفتن تأیید`,

  'redemittel:telc_m_verkehr': `
Ich möchte heute darüber sprechen, wie wir den *Verkehr* in Städten umweltfreundlicher machen können, denn Staus und schlechte Luft betreffen fast jeden von uns. | مقدمه: ترافیک شهری و محیط‌زیست
Ich selbst fahre in Wien fast nur mit der U-Bahn und der Straßenbahn, weil das schnell und günstig ist. Mit der Jahreskarte spare ich Geld und muss keinen *Parkplatz* suchen. | بخش ۱: تجربه‌ی شخصی
In meinem Heimatland sind die öffentlichen Verkehrsmittel oft überfüllt oder unpünktlich, deshalb fahren viele lieber mit dem eigenen Auto. Das führt zu *Staus* und stark belasteter Luft. | بخش ۲: وضعیت در کشور خودتان
Ein Vorteil von Bus und Bahn ist, dass sie weniger Abgase verursachen und billiger sind. Ein Nachteil ist, dass man an Fahrpläne gebunden ist und bei schlechtem Wetter oft länger *wartet*. | بخش ۳: مزایا و معایب
Meiner Meinung nach sollten Städte mehr Geld in Busse, Bahnen und Radwege investieren. Vielen Dank, ich freue mich auf Ihre *Meinung* dazu. | بخش ۴: نظر و پایان`,

  'redemittel:telc_m_ehrenamt': `
In meiner Präsentation geht es um das *Ehrenamt*, also um Menschen, die freiwillig und ohne Bezahlung anderen helfen, und um die Frage, warum das für die Gesellschaft so wichtig ist. | مقدمه: کار داوطلبانه و اهمیت آن
Ich habe selbst einmal bei einer Hilfsaktion für Familien mitgeholfen, wir haben Kleidung und Lebensmittel verteilt. Das war anstrengend, aber ich habe nette Menschen kennengelernt und mich *nützlich* gefühlt. | بخش ۱: تجربه‌ی شخصی (با تجربه‌ی خودتان عوض کنید)
In meinem Heimatland helfen sich Nachbarn und Verwandte sehr stark gegenseitig, aber organisierte Vereine sind seltener. In Österreich gibt es dagegen viele *Vereine* und Freiwilligendienste. | بخش ۲: مقایسه‌ی کشور خودتان و اتریش
Der Vorteil ist, dass man Erfahrung sammelt, Kontakte knüpft und seine Sprachkenntnisse verbessert. Ein Nachteil ist, dass es Zeit kostet und man dafür kein *Geld* bekommt. | بخش ۳: مزایا و معایب
Ich bin der Meinung, dass jeder zumindest einmal im Leben ehrenamtlich helfen sollte. Vielen Dank für Ihre *Aufmerksamkeit*. | بخش ۴: نظر و پایان`,

  'redemittel:telc_m_stadtland': `
Ich möchte Ihnen etwas über das Leben in der Stadt und auf dem *Land* erzählen, denn viele Menschen müssen sich irgendwann entscheiden, wo sie wohnen möchten. | مقدمه: شهر یا روستا
Ich habe lange in einer Großstadt gelebt und lebe jetzt wieder in einer, weil es dort viele Arbeitsplätze, Kurse und Geschäfte gibt. Trotzdem sehne ich mich manchmal nach *Ruhe*. | بخش ۱: تجربه‌ی شخصی
In meinem Heimatland ziehen viele junge Menschen in die Stadt, weil es auf dem Land weniger Arbeit und weniger Bildungsangebote gibt. Dadurch entleeren sich manche *Dörfer*. | بخش ۲: وضعیت در کشور خودتان
In der Stadt hat man kurze Wege und viele Möglichkeiten, aber Wohnungen sind teuer und es ist laut. Auf dem Land ist die Natur schöner und die Miete niedriger, aber man braucht oft ein *Auto*. | بخش ۳: مزایا و معایب
Für mich ist ein Wohnort am Stadtrand ideal, weil man beides verbinden kann. Danke fürs Zuhören, was *bevorzugen* Sie? | بخش ۴: نظر و سؤال از شنونده`,

  'redemittel:telc_m_online': `
Ich finde es praktisch, vieles im Internet zu bestellen, denn man spart Zeit, kann Preise *vergleichen* und bekommt die Ware bis nach Hause. Gerade für Berufstätige ist das eine große Erleichterung. | موضع و استدلال اول
Ein weiteres Argument ist, dass man online eine viel größere Auswahl hat als in einem kleinen Geschäft vor Ort, und das oft zu *günstigeren* Preisen. | استدلال دوم
Ich gebe zu, dass kleine Läden darunter leiden und die vielen Pakete die Umwelt belasten. Das ist ein berechtigter Einwand, aber man kann Rücksendungen vermeiden, indem man *bewusster* einkauft. | پذیرش و ردّ استدلال مخالف
Ich würde vorschlagen, dass jeder Dinge des täglichen Bedarfs im Viertel kauft und nur Spezielles online bestellt. So unterstützen wir beide *Seiten*. | پیشنهاد سازش و جمع‌بندی`,

  'redemittel:telc_m_auto': `
Ich bin dafür, Privatautos aus der Innenstadt zu verbannen, weil das weniger Lärm, bessere Luft und mehr Platz für Fußgänger und Radfahrer *bedeutet*. | موضع و استدلال اول
Einige Städte haben das schon teilweise eingeführt, und die Geschäfte hatten danach nicht weniger Kunden, sondern die Straßen wurden *lebendiger*. Außerdem sinkt die Zahl der Unfälle. | مثال و استدلال دوم
Ihr Einwand, dass ältere oder kranke Menschen auf das Auto angewiesen sind, ist richtig. Dafür sollte es Ausnahmen und genug *Parkplätze* am Stadtrand mit guter Anbindung geben. | پذیرش و ردّ استدلال مخالف
Wir könnten uns darauf einigen, zuerst einzelne Straßen autofrei zu machen und nach einem Jahr zu prüfen, ob die Maßnahme *wirkt*. | پیشنهاد سازش و جمع‌بندی`,

  'redemittel:telc_m_fernstudium': `
Ich halte ein Fernstudium für eine gute Möglichkeit, denn man kann *flexibel* lernen und neben dem Beruf oder der Familie einen Abschluss machen. | موضع و استدلال اول
Außerdem spart man Fahrtkosten und Miete für eine Wohnung in der Universitätsstadt. Das macht ein Studium auch für Menschen *möglich*, die sich sonst keines leisten könnten. | استدلال دوم
Sie haben recht, dass der persönliche Kontakt zu Lehrenden und Kommilitonen fehlt und man viel Selbstdisziplin braucht. Das kann man aber durch *Lerngruppen* und regelmäßige Online-Treffen ausgleichen. | پذیرش و ردّ استدلال مخالف
Vielleicht ist eine Kombination am besten: Vorlesungen online, aber Seminare, Prüfungen und Praktika vor *Ort*. Was halten Sie davon? | پیشنهاد سازش و پرسش از پارتنر`,

  'redemittel:telc_s_reklamation': `
Sehr geehrte Damen und Herren, am 3. Dezember habe ich bei Ihnen einen Staubsauger bestellt, aber die Lieferung war leider nicht in Ordnung, und deshalb möchte ich mich bei Ihnen *beschweren*. | سلام و دلیل نوشتن: شکایت از سفارش آنلاین
Erstens ist das Gerät erst nach drei Wochen angekommen, obwohl auf Ihrer Internetseite eine Lieferzeit von höchstens fünf Tagen *angegeben* war. | Leitpunkt ۱: تأخیر در تحویل
Zweitens funktioniert der Staubsauger nicht richtig: Er schaltet sich nach wenigen Minuten von selbst aus, und der Behälter ist an einer Stelle *gerissen*. | Leitpunkt ۲: عیب کالا
Ich bitte Sie deshalb, mir entweder ein neues Gerät zu schicken oder den Kaufpreis zu *erstatten*. Bitte teilen Sie mir bis zum 20. Dezember mit, wie Sie vorgehen möchten. | Leitpunkt ۳: خواسته و مهلت
Die Bestellnummer und Fotos des Schadens habe ich im Anhang beigefügt. Ich hoffe auf eine schnelle Lösung und verbleibe mit freundlichen *Grüßen*, Name. | پایان: پیوست و خداحافظی`,

  'redemittel:telc_s_bewerbung': `
Sehr geehrte Frau Weber, mit großem Interesse habe ich Ihre Anzeige für eine Teilzeitstelle im Büro gelesen und möchte mich hiermit um diese *Stelle* bewerben. | سلام و دلیل نوشتن: درخواست کار پاره‌وقت
Ich habe mehrere Jahre Berufserfahrung in der Verwaltung, kann sicher mit dem Computer und mit Excel umgehen und arbeite sehr *zuverlässig* und genau. | Leitpunkt ۱: تجربه و توانایی‌ها
Ich spreche Deutsch auf gutem Niveau und verbessere es weiterhin in einem Kurs. Ich bin teamfähig und lerne schnell neue *Aufgaben* kennen. | Leitpunkt ۲: زبان و کار تیمی
Ich könnte ab Januar bis zu zwanzig Stunden pro Woche arbeiten, am liebsten vormittags. Über eine Einladung zu einem *Vorstellungsgespräch* würde ich mich sehr freuen. | Leitpunkt ۳: زمان کاری و درخواست مصاحبه
Meinen Lebenslauf und meine Zeugnisse finden Sie im Anhang. Vielen Dank für Ihre Mühe, mit freundlichen *Grüßen*, Name. | پایان: پیوست‌ها و تشکر`,

  'redemittel:telc_s_rat': `
Lieber Tom, danke für deine Nachricht, ich habe mich gefreut, von dir zu hören, aber es tut mir leid, dass du so viel *Stress* hast. | سلام و همدردی
An deiner Stelle würde ich einen genauen Lernplan machen und jeden Tag zur gleichen Zeit lernen. So behältst du den Überblick und wirst nicht so *nervös*. | نصیحت ۱: برنامه‌ی مطالعه
Außerdem solltest du genug schlafen und dir jeden Tag Zeit für Bewegung nehmen, zum Beispiel für einen Spaziergang. Das hilft, den Kopf *freizubekommen*. | نصیحت ۲: خواب و ورزش
Wenn du magst, können wir uns am Wochenende treffen und zusammen lernen, ich helfe dir gern beim *Wiederholen*. Ich bin sicher, dass du die Prüfung schaffst! | پیشنهاد کمک و دلگرمی
Melde dich bald wieder und sag mir, wie es läuft. Liebe Grüße, Name | پایان`,

  'redemittel:telc_s_nachbar': `
Sehr geehrter Herr Novak, ich schreibe Ihnen, weil ich Sie freundlich auf ein kleines Problem *aufmerksam* machen möchte, das mich in den letzten Tagen beschäftigt. | سلام و دلیل نوشتن
Seit etwa einer Woche höre ich abends nach 22 Uhr laute Musik aus Ihrer Wohnung. Da ich früh aufstehen muss, kann ich dann nur schwer *einschlafen*. | Leitpunkt ۱: شرح مشکل و دلیل
Ich verstehe, dass man gern Musik hört und vielleicht Besuch hat, deshalb möchte ich Sie bitten, nach 22 Uhr die Lautstärke zu *reduzieren*. | Leitpunkt ۲: درک او و درخواست مؤدبانه
Wenn Sie einmal feiern wollen, sagen Sie mir bitte vorher Bescheid, dann kann ich mich darauf *einstellen*. Ich bin sicher, dass wir das unkompliziert klären können. | Leitpunkt ۳: پیشنهاد راه‌حل
Vielen Dank für Ihr *Verständnis*. Mit freundlichen Grüßen, Name | پایان`,

  'redemittel:telc_s_meinung': `
Sehr geehrte Redaktion, in Ihrem Artikel über das Handyverbot in Schulen haben Sie ein wichtiges Thema angesprochen, und ich möchte dazu meine *Meinung* äußern. | سلام و دلیل نوشتن: واکنش به مقاله
Einerseits stimme ich zu, dass Handys im Unterricht stören und Schüler leicht ablenken. Ein Verbot während der Stunden ist daher sinnvoll und *hilfreich*. | Leitpunkt ۱: موافقت جزئی با دلیل
Andererseits finde ich ein komplettes Verbot übertrieben, denn Handys können auch beim Lernen helfen, zum Beispiel beim Nachschlagen von Wörtern oder bei der *Recherche*. | Leitpunkt ۲: مخالفت جزئی با دلیل
Mein Vorschlag ist, dass die Lehrer klare Regeln aufstellen: Handy aus während des Unterrichts, aber erlaubt in der Pause und für Lernzwecke. So lernen die Kinder einen verantwortungsvollen *Umgang*. | Leitpunkt ۳: پیشنهاد خودتان
Ich würde mich freuen, wenn Sie meine Gedanken in Ihrer nächsten Ausgabe berücksichtigen. Mit freundlichen *Grüßen*, Name | پایان`,

  'redemittel:telc_m_gesundheit': `
Ich möchte heute über *Gesundheit* und Sport sprechen, denn immer mehr Menschen sitzen den ganzen Tag und bewegen sich zu wenig. | مقدمه: سلامت و ورزش
Ich gehe seit einiger Zeit regelmäßig spazieren und mache zu Hause kleine Übungen. Seitdem schlafe ich besser und fühle mich viel *fitter*. | بخش ۱: تجربه‌ی شخصی
In meinem Heimatland treiben viele Menschen Sport in Gruppen oder im Park, aber ein Fitnessstudio ist für viele zu *teuer*. Hier gibt es mehr günstige Angebote der Stadt. | بخش ۲: وضعیت در کشور خودتان
Sport ist gut für Herz und Psyche und hilft gegen Stress. Der Nachteil ist, dass es Zeit kostet und man sich am Anfang immer wieder *motivieren* muss. | بخش ۳: مزایا و معایب
Meiner Meinung nach reichen dreißig Minuten Bewegung am Tag. Vielen Dank, haben Sie noch *Fragen*? | بخش ۴: نظر و پایان`,

  'redemittel:telc_m_balance': `
Mein Thema ist die *Work-Life-Balance*, also das Gleichgewicht zwischen Arbeit und Freizeit, das für viele Menschen immer schwieriger wird. | مقدمه: تعادل کار و زندگی
Früher habe ich oft zehn Stunden am Tag gearbeitet und kaum Zeit für meine Familie gehabt. Heute versuche ich, nach der Arbeit bewusst *abzuschalten*. | بخش ۱: تجربه‌ی شخصی
In meinem Heimatland sind lange Arbeitszeiten üblich, und viele haben nebenbei noch einen zweiten Job. In Österreich wird mehr auf *Freizeit* und Urlaub geachtet. | بخش ۲: مقایسه‌ی کشور خودتان و اتریش
Ein Vorteil eines ausgeglichenen Lebens ist weniger Stress und mehr Zufriedenheit. Ein Nachteil kann sein, dass man weniger verdient und beruflich langsamer *vorankommt*. | بخش ۳: مزایا و معایب
Ich finde, dass Gesundheit und Familie wichtiger sind als Karriere. Danke für Ihre *Aufmerksamkeit*. | بخش ۴: نظر و پایان`,

  'redemittel:telc_m_technik': `
Ich möchte über die künstliche *Intelligenz* im Alltag sprechen, ein Thema, das uns alle betrifft, auch wenn wir es nicht immer bemerken. | مقدمه: هوش مصنوعی در زندگی روزمره
Ich benutze sie zum Beispiel beim Deutschlernen, um Texte zu verbessern und Wörter zu erklären. Das spart mir viel Zeit, aber ich überprüfe die *Ergebnisse* immer selbst. | بخش ۱: تجربه‌ی شخصی
In meinem Heimatland wird die Technik immer beliebter, besonders bei jungen Menschen, aber manche Berufsgruppen haben Angst um ihre *Arbeitsplätze*. | بخش ۲: وضعیت در کشور خودتان
Vorteile sind Zeitersparnis und schnelle Hilfe bei vielen Aufgaben. Nachteile sind der Datenschutz und die Gefahr, dass man sich zu sehr auf die Technik *verlässt*. | بخش ۳: مزایا و معایب
Meiner Meinung nach sollte man KI als Hilfe nutzen, aber das eigene Denken nicht *aufgeben*. Vielen Dank fürs Zuhören. | بخش ۴: نظر و پایان`,

  'redemittel:telc_m_fleisch': `
Ich finde, dass wir weniger Fleisch essen sollten, denn die Tierhaltung belastet das Klima stark und eine *pflanzliche* Ernährung ist oft gesünder. | موضع و استدلال اول
Außerdem gibt es heute viele leckere Alternativen, und viele Restaurants bieten *vegetarische* Gerichte an. Man muss also nicht auf Genuss verzichten. | استدلال دوم
Ich verstehe, dass Fleisch für viele zur Tradition gehört und manche es aus gesundheitlichen Gründen brauchen. Das stimmt, aber schon zwei oder drei fleischfreie Tage pro Woche würden viel *bewirken*. | پذیرش و ردّ استدلال مخالف
Ich schlage vor, dass wir weniger, aber dafür besseres Fleisch von regionalen Betrieben *kaufen*. So unterstützen wir die Landwirte und schützen das Klima. | پیشنهاد سازش و جمع‌بندی`,

  'redemittel:telc_m_ausland': `
Ich bin dafür, dass Studenten ein Semester im Ausland *verbringen*, weil sie dort eine Sprache lernen, neue Kulturen kennenlernen und selbstständiger werden. | موضع و استدلال اول
Außerdem ist die Erfahrung später im Beruf ein großer Vorteil, denn viele Firmen suchen Mitarbeiter mit *internationaler* Erfahrung. | استدلال دوم
Sie haben recht, dass ein Auslandssemester teuer ist und nicht jeder es sich leisten kann. Dafür gibt es aber *Stipendien* und Programme wie Erasmus, die die Kosten senken. | پذیرش و ردّ استدلال مخالف
Wir könnten uns darauf einigen, dass das Auslandssemester freiwillig bleibt, die Universitäten aber mehr *Unterstützung* anbieten. Was halten Sie davon? | پیشنهاد سازش و پرسش از پارتنر`,

  'redemittel:telc_m_ausflug': `
Wir möchten also einen Ausflug für unsere Kursgruppe *organisieren*. Ich würde vorschlagen, dass wir uns zuerst auf das Ziel, den Termin und das Budget einigen. Was meinen Sie? | شروع: تعیین موضوع‌ها
Als Ziel fände ich einen Tagesausflug in die Wachau schön, denn dort gibt es Natur, Kultur und gutes Essen. Bei schlechtem Wetter könnten wir stattdessen ein *Museum* in der Stadt besuchen. | پیشنهاد مقصد با جایگزین
Als Termin wäre ein Samstag am besten, weil die meisten dann frei haben. Mit dem Zug ist es zwar teurer, aber viel *entspannter* als mit dem Auto. | زمان و وسیله‌ی رفت‌وآمد
Beim Budget sollten wir darauf achten, dass der Ausflug für alle bezahlbar ist. Ich schlage vor, dass wir höchstens dreißig Euro pro Person *einplanen* und ein Gruppenticket kaufen. | بودجه
Gut, dann fasse ich zusammen: Wir fahren an einem Samstag mit dem Zug in die Wachau, das Budget liegt bei dreißig Euro, und ich *informiere* die anderen in der Gruppe. Passt das für Sie? | جمع‌بندی و تأیید`,

  'redemittel:telc_m_umzug': `
Ein Freund zieht um, und wir wollen ihm *helfen*. Ich schlage vor, dass wir erst klären, wer wann Zeit hat, was wir mitbringen und wie wir die Arbeit verteilen. Womit fangen wir an? | شروع: کمک به دوست
Wegen des Termins wäre der Samstagvormittag ideal, da die meisten dann nicht arbeiten. Wenn es bei Ihnen nicht geht, könnten wir auch am Freitagabend die *Kartons* packen. | زمان با جایگزین
Für den Transport brauchen wir einen Transporter. Ich kenne eine Firma, bei der man ihn stundenweise mieten kann, und das ist viel *günstiger* als ein Umzugsunternehmen. | حمل‌ونقل
Die Aufgaben könnten wir so verteilen: Sie kümmern sich um das Auto, ich um das Packmaterial, und die anderen tragen Möbel. Danach laden wir alle zum *Pizzaessen* ein. | تقسیم کار
Dann sind wir uns einig: Samstag um neun Uhr treffen wir uns, ich besorge die Kartons, Sie mieten den Transporter, und wir geben unserem Freund *Bescheid*. Einverstanden? | جمع‌بندی و تأیید`,

  'redemittel:telc_m_teamevent': `
Unsere Firma möchte ein Teamevent *veranstalten*, und wir sollen den Ablauf planen. Ich würde vorschlagen, dass wir über Art der Veranstaltung, Ort und Kosten sprechen. Was halten Sie davon? | شروع: برنامه‌ریزی رویداد تیمی
Ich könnte mir ein gemeinsames Kochen oder einen Minigolf-Nachmittag vorstellen, denn dabei kommen die Kollegen ins Gespräch. Eine *Wanderung* wäre auch schön, hängt aber vom Wetter ab. | پیشنهاد فعالیت
Sie haben recht, dass nicht jeder gern sportlich aktiv ist. Dann wäre das Kochen die bessere Wahl, denn dabei kann jeder *mitmachen* und am Ende gibt es etwas Gutes zu essen. | واکنش و انتخاب بهتر
Wegen der Kosten sollten wir die Chefin fragen, ob die Firma die Veranstaltung bezahlt. Falls nicht, könnten wir einen kleinen *Beitrag* von zehn Euro pro Person vorschlagen. | هزینه
Dann halten wir fest: Wir kochen gemeinsam an einem Freitagnachmittag, ich frage die Chefin nach dem Budget, und Sie *erstellen* eine Einladung für die Kollegen. Sind Sie einverstanden? | جمع‌بندی و تأیید`
};
