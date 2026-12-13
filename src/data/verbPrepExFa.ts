/**
 * verbPrepExFa.ts — ترجمهٔ فارسی جملهٔ مثالِ همهٔ فعل‌های «فعل + حرف اضافه» (نوشتهٔ دستی، بدون نیاز به هوش مصنوعی).
 * کلید = خودِ جملهٔ مثال آلمانی. فعل‌هایی که کاربر اضافه/ویرایش کرده و جمله‌شان اینجا نیست،
 * همچنان دکمهٔ «🌐 ترجمهٔ مثال» (معلم) را دارند.
 * در فهرست «یادگیری فعل‌ها» ترجمه همراه جملهٔ مثال نشان داده می‌شود: در حالت خودآزمایی فقط وقتی
 * با آیکن چشم باز شود دیده می‌شود.
 */
const RAW = `
Ich denke oft an meine Familie.|من اغلب به خانواده‌ام فکر می‌کنم.
Er glaubt an das Gute im Menschen.|او به خوبیِ انسان‌ها باور دارد.
Ich erinnere mich gern an unseren Urlaub.|از تعطیلات‌مان با خوشی یاد می‌کنم.
Ich gewöhne mich langsam an das Wetter.|کم‌کم دارم به این آب‌وهوا عادت می‌کنم.
Wenden Sie sich bitte an den Kundenservice.|لطفاً به خدمات مشتریان مراجعه کنید.
Ich schreibe einen Brief an meinen Freund.|من برای دوستم یک نامه می‌نویسم.
Bitte halten Sie sich an die Regeln.|لطفاً به قوانین پایبند باشید.
Ich nehme an einem Deutschkurs teil.|من در یک کلاس آلمانی شرکت می‌کنم.
Er arbeitet an seiner Doktorarbeit.|او روی پایان‌نامهٔ دکترایش کار می‌کند.
Ich zweifle an seiner Ehrlichkeit.|من به صداقت او شک دارم.
Alle beteiligen sich an dem Projekt.|همه در این پروژه مشارکت می‌کنند.
Sie leidet an einer Allergie.|او به یک آلرژی مبتلاست.
Er ist an einer Grippe gestorben.|او بر اثر آنفولانزا فوت کرد.
Es liegt an dem schlechten Wetter.|دلیلش هوای بد است.
Ich warte auf den Bus.|منتظر اتوبوس هستم.
Ich freue mich auf den Urlaub.|مشتاقانه منتظر تعطیلات هستم.
Wir hoffen auf besseres Wetter.|ما به هوای بهتر امید داریم.
Du kannst dich auf mich verlassen.|می‌توانی به من تکیه کنی.
Bitte achte auf die Kinder.|لطفاً حواست به بچه‌ها باشد.
Er passt auf den Hund auf.|او مراقب سگ است.
Ich antworte auf deine E-Mail.|من به ایمیلت پاسخ می‌دهم.
Wie hat sie auf die Nachricht reagiert?|او به این خبر چه واکنشی نشان داد؟
Es kommt auf den Preis an.|بستگی به قیمت دارد.
Ich verzichte auf den Nachtisch.|من از دسر می‌گذرم.
Ich muss mich auf die Prüfung konzentrieren.|باید روی امتحان تمرکز کنم.
Sie bereitet sich auf das Interview vor.|او برای مصاحبه آماده می‌شود.
Ich beziehe mich auf Ihre E-Mail.|به ایمیل شما اشاره می‌کنم.
Ich bin stolz auf meine Tochter.|من به دخترم افتخار می‌کنم.
Ich habe Lust auf ein Eis.|هوس بستنی کرده‌ام.
Er ist auf Hilfe angewiesen.|او به کمک نیاز دارد و به آن وابسته است.
Er besteht auf seinem Recht.|او بر حق خودش اصرار دارد.
Das beruht auf einem Missverständnis.|این بر پایهٔ یک سوءتفاهم است.
Das Team besteht aus fünf Personen.|این تیم از پنج نفر تشکیل شده است.
Sie stammt aus dem Iran.|او اهل ایران است.
Was folgt aus diesem Ergebnis?|از این نتیجه چه برمی‌آید؟
Ich bedanke mich bei meinen Kollegen.|از همکارانم تشکر می‌کنم.
Ich entschuldige mich bei dir.|از تو عذرخواهی می‌کنم.
Er hilft mir bei den Hausaufgaben.|او در انجام تکالیف به من کمک می‌کند.
Sie beschwert sich bei dem Chef.|او نزد رئیس شکایت می‌کند.
Ich bewerbe mich bei einer Bank.|من در یک بانک درخواست کار می‌دهم.
Wir bleiben bei unserer Meinung.|ما سر نظر خودمان می‌مانیم.
Ich sehe dir bei der Arbeit zu.|من موقع کار کردنت تماشایت می‌کنم.
Ich interessiere mich für Geschichte.|من به تاریخ علاقه دارم.
Wir entscheiden uns für das rote Auto.|ما ماشین قرمز را انتخاب می‌کنیم.
Ich danke dir für deine Hilfe.|بابت کمکت از تو تشکر می‌کنم.
Ich bedanke mich für das Geschenk.|بابت هدیه تشکر می‌کنم.
Sie sorgt für die Kinder.|او از بچه‌ها مراقبت می‌کند.
Ich entschuldige mich für die Verspätung.|بابت دیر آمدن عذرخواهی می‌کنم.
Ich halte das für eine gute Idee.|من این را ایدهٔ خوبی می‌دانم.
Dieses Buch eignet sich für Anfänger.|این کتاب برای مبتدی‌ها مناسب است.
Er setzt sich für den Umweltschutz ein.|او برای حفاظت از محیط زیست تلاش می‌کند.
Ich bin für die Buchhaltung verantwortlich.|من مسئول حسابداری هستم.
Ich bin dir für alles dankbar.|بابت همه‌چیز سپاسگزارت هستم.
Diese Regel gilt für alle.|این قانون برای همه صدق می‌کند.
Sie kämpfen gegen die Armut.|آن‌ها با فقر مبارزه می‌کنند.
Die Leute protestieren gegen den Plan.|مردم به این طرح اعتراض می‌کنند.
Man muss sich gegen Unrecht wehren.|باید در برابر بی‌عدالتی ایستادگی کرد.
Er hat gegen das Gesetz verstoßen.|او قانون را نقض کرده است.
Ich stimme gegen den Vorschlag.|من به این پیشنهاد رأی منفی می‌دهم.
Hast du etwas gegen meinen Plan?|آیا با نقشهٔ من مشکلی داری؟
Er hat sich in sie verliebt.|او عاشق او شده است.
Misch dich nicht in meine Sachen ein.|در کارهای من دخالت نکن.
Die Firma investiert in neue Maschinen.|شرکت در ماشین‌آلات جدید سرمایه‌گذاری می‌کند.
Ich habe mich in der Zeit geirrt.|من در مورد زمان اشتباه کردم.
Ich habe mich in ihm getäuscht.|دربارهٔ او اشتباه فکر می‌کردم.
Ich spreche mit meinem Chef.|من با رئیسم صحبت می‌کنم.
Wir fangen mit dem Unterricht an.|ما درس را شروع می‌کنیم.
Er hört mit dem Rauchen auf.|او سیگار کشیدن را ترک می‌کند.
Wir rechnen mit viel Verkehr.|ما انتظار ترافیک زیادی داریم.
Sie beschäftigt sich mit Grammatik.|او با دستور زبان سر و کار دارد.
Ich telefoniere mit meiner Mutter.|من با مادرم تلفنی صحبت می‌کنم.
Ich bin mit dem Ergebnis zufrieden.|من از نتیجه راضی هستم.
Sind Sie mit dem Vorschlag einverstanden?|آیا با این پیشنهاد موافقید؟
Ich treffe mich mit Freunden.|من با دوستانم دیدار می‌کنم.
Wir unterhalten uns mit den Nachbarn.|ما با همسایه‌ها گپ می‌زنیم.
Die Firma arbeitet mit einem Partner zusammen.|شرکت با یک شریک همکاری می‌کند.
Ich setze mich mit dem Thema auseinander.|من به‌طور جدی با این موضوع درگیر می‌شوم.
Er geht gut mit Kindern um.|او با بچه‌ها خوب رفتار می‌کند.
Man kann Wien nicht mit Berlin vergleichen.|نمی‌شود وین را با برلین مقایسه کرد.
Ich verabrede mich mit einer Kollegin.|با یکی از همکارانم قرار می‌گذارم.
Ich frage nach dem Weg.|دربارهٔ مسیر می‌پرسم.
Er erkundigt sich nach dem Preis.|او قیمت را جویا می‌شود.
Wir suchen nach einer Lösung.|ما دنبال راه‌حلی می‌گردیم.
Es riecht nach Kaffee.|بوی قهوه می‌آید.
Die Suppe schmeckt nach Knoblauch.|سوپ مزهٔ سیر می‌دهد.
Sie sehnt sich nach Ruhe.|او دلش آرامش می‌خواهد.
Er strebt nach Erfolg.|او برای موفقیت تلاش می‌کند.
Wir richten uns nach dem Fahrplan.|ما طبق برنامهٔ حرکت عمل می‌کنیم.
Ich freue mich über das Geschenk.|از این هدیه خوشحالم.
Ich ärgere mich über den Lärm.|از سر و صدا عصبانی هستم.
Er beschwert sich über das Essen.|او از غذا شکایت می‌کند.
Wir sprechen über das Wetter.|ما دربارهٔ هوا صحبت می‌کنیم.
Ich denke über deinen Vorschlag nach.|دربارهٔ پیشنهادت فکر می‌کنم.
Sie diskutieren über Politik.|آن‌ها دربارهٔ سیاست بحث می‌کنند.
Ich wundere mich über seine Antwort.|از پاسخ او تعجب می‌کنم.
Alle lachen über den Witz.|همه به این جوک می‌خندند.
Der Lehrer informiert uns über die Prüfung.|معلم دربارهٔ امتحان به ما اطلاع می‌دهد.
Die Zeitung berichtet über den Unfall.|روزنامه دربارهٔ تصادف گزارش می‌دهد.
Reg dich nicht über Kleinigkeiten auf.|به‌خاطر چیزهای کوچک عصبانی نشو.
Das Hotel verfügt über einen Pool.|این هتل استخر دارد.
Sie streiten sich über Geld.|آن‌ها سر پول دعوا می‌کنند.
Ich kümmere mich um den Papierkram.|من به کارهای اداری و کاغذبازی رسیدگی می‌کنم.
Ich bitte dich um Hilfe.|از تو کمک می‌خواهم.
Er bewirbt sich um eine Stelle.|او برای یک شغل درخواست می‌دهد.
Ich sorge mich um meine Mutter.|نگران مادرم هستم.
Es geht um die Miete.|موضوع دربارهٔ اجاره‌بهاست.
Es handelt sich um einen Irrtum.|موضوع یک اشتباه است.
Sie kämpfen um den Sieg.|آن‌ها برای پیروزی می‌جنگند.
Er bemüht sich um eine Wohnung.|او برای پیدا کردن یک خانه تلاش می‌کند.
Sie trauert um ihren Vater.|او برای پدرش سوگواری می‌کند.
Sie träumt von einem Haus am Meer.|او رؤیای خانه‌ای کنار دریا را می‌بیند.
Er erzählt von seiner Reise.|او از سفرش تعریف می‌کند.
Was hältst du von dem Plan?|دربارهٔ این نقشه چه نظری داری؟
Das hängt von deiner Entscheidung ab.|این به تصمیم تو بستگی دارد.
Ich erhole mich von der Arbeit.|از کار استراحت می‌کنم و تجدید قوا می‌کنم.
Der Film handelt von einer Familie.|این فیلم دربارهٔ یک خانواده است.
Sie hat sich von ihrem Freund getrennt.|او از دوست‌پسرش جدا شده است.
Er lebt von seinem Gehalt.|او از حقوقش زندگی می‌کند.
Ich verabschiede mich von meinen Gästen.|از مهمان‌هایم خداحافظی می‌کنم.
Er überzeugt mich von seiner Idee.|او مرا به ایده‌اش متقاعد می‌کند.
Ich gehe von diesen Zahlen aus.|من این اعداد را مبنا قرار می‌دهم.
Das Kind fürchtet sich vor Hunden.|بچه از سگ‌ها می‌ترسد.
Ich habe Angst vor der Prüfung.|من از امتحان می‌ترسم.
Ich warne dich vor dem Hund.|من به تو دربارهٔ آن سگ هشدار می‌دهم.
Man schützt sich vor Kälte.|آدم از سرما محافظت می‌کند.
Sie flüchten vor dem Krieg.|آن‌ها از جنگ فرار می‌کنند.
Ich habe Respekt vor dir.|من به تو احترام می‌گذارم.
Er gehört zu meinen besten Freunden.|او جزو بهترین دوستان من است.
Ich lade dich zu meiner Party ein.|تو را به مهمانی‌ام دعوت می‌کنم.
Das führt zu Problemen.|این به مشکلاتی منجر می‌شود.
Alle tragen zu diesem Erfolg bei.|همه در این موفقیت سهم دارند.
Die Jacke passt gut zu deiner Hose.|این ژاکت با شلوارت خوب می‌خواند.
Ich gratuliere dir zu deinem Geburtstag.|تولدت را تبریک می‌گویم.
Er neigt zu Übertreibungen.|او به اغراق‌گویی تمایل دارد.
Der Arzt rät zu mehr Bewegung.|پزشک تحرک بیشتر را توصیه می‌کند.
Ich habe mich zu einem Umzug entschlossen.|تصمیم گرفته‌ام اسباب‌کشی کنم.
Niemand kann dich zu etwas zwingen.|هیچ‌کس نمی‌تواند تو را به کاری مجبور کند.
Die Kinder bedürfen der Hilfe ihrer Eltern.|بچه‌ها به کمک والدینشان نیاز دارند.
Wir gedenken der Opfer des Krieges.|ما یاد قربانیان جنگ را گرامی می‌داریم.
Er erfreut sich bester Gesundheit.|او از سلامتی کامل برخوردار است.
Sie schämt sich ihrer Worte.|او از حرف‌هایش خجالت می‌کشد.
Er rühmt sich seiner Erfolge.|او به موفقیت‌هایش فخر می‌فروشد.
Man verdächtigt ihn des Diebstahls.|او را به دزدی مظنون می‌دانند.
Der Staatsanwalt klagt ihn des Betrugs an.|دادستان او را به کلاهبرداری متهم می‌کند.
Man bezichtigt ihn der Lüge.|او را به دروغ‌گویی متهم می‌کنند.
Ich entsinne mich jenes Abends.|آن شب را به یاد می‌آورم.
Die Panik bemächtigte sich der Menge.|وحشت بر جمعیت مستولی شد.
`;

export const VP_EX_FA: Record<string, string> = Object.fromEntries(
  RAW.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const i = l.indexOf('|'); return [l.slice(0, i), l.slice(i + 1)]; }),
);
export const exFaStatic = (ex: string): string | undefined => VP_EX_FA[(ex || '').trim()];
