/**
 * phrasebank.ts — بانک عبارت‌های B2/C1 برای Schreiben و Sprechen
 *  • Redemittel (الگوهای آمادهٔ نوشتار/گفتار)  • Nomen-Verb-Verbindungen  • Kollokationen
 * قالب هر خط: «آلمانی | فارسی | (مثال اختیاری)». واژه‌ای که بین *ستاره* باشد همان است که در تمرین جای‌خالی می‌شود.
 */
import { IDIOMS, IDIOM_CATS } from './idioms';
import { TELC_CATS, TELC_RAW } from './telcB2Models';
export type PhraseKind = 'redemittel' | 'nvv' | 'kolloc' | 'idiom';
export interface Phrase { id: string; kind: PhraseKind; cat: string; de: string; fa: string; ex?: string; exFa?: string; level?: string; literal?: string; use?: 'S' | 'M' | 'SM' }

export const KIND_LABEL: Record<PhraseKind, string> = { redemittel: 'Redemittel', nvv: 'Nomen-Verb', kolloc: 'Kollokationen', idiom: 'Redewendungen' };

export const CATS: Record<PhraseKind, { id: string; label: string; use?: 'S' | 'M' | 'SM' }[]> = {
  redemittel: [
    { id: 'meinung', label: 'نظر دادن', use: 'SM' },
    { id: 'zustimmung', label: 'موافقت / مخالفت', use: 'SM' },
    { id: 'argument', label: 'استدلال و مثال', use: 'SM' },
    { id: 'vorteil', label: 'مزایا و معایب', use: 'SM' },
    { id: 'forum', label: 'Forumsbeitrag', use: 'S' },
    { id: 'brief', label: 'نامهٔ رسمی', use: 'S' },
    { id: 'beschwerde', label: 'شکایت', use: 'S' },
    { id: 'vortrag', label: 'Vortrag', use: 'M' },
    { id: 'diskussion', label: 'Diskussion', use: 'M' },
    { id: 'grafik', label: 'نمودار و آمار', use: 'SM' },
    { id: 'ueberleitung', label: 'پیوند و جمع‌بندی', use: 'SM' },
    ...TELC_CATS
  ],
  nvv: [{ id: 'nvv', label: 'همه' }],
  idiom: IDIOM_CATS.map(c => ({ id: c, label: c })),
  kolloc: [
    { id: 'vn', label: 'فعل + اسم' },
    { id: 'an', label: 'صفت + اسم' },
    { id: 'np', label: 'اسم + حرف اضافه' }
  ]
};

const RAW: Record<string, string> = {
  'redemittel:meinung': `
*Meiner* Meinung nach ... | به نظر من ...
Ich bin der *Ansicht*, dass ... | من معتقدم که ...
Ich vertrete die *Auffassung*, dass ... | من این دیدگاه را دارم که ... (رسمی)
Ich bin davon *überzeugt*, dass ... | من متقاعد شده‌ام که ...
Aus meiner *Sicht* ... | از دید من ...
Ich habe den *Eindruck*, dass ... | این تصور را دارم که ...
Ich finde es *wichtig*, dass ... | مهم می‌دانم که ...
*Persönlich* denke ich, dass ... | شخصاً فکر می‌کنم که ...
Ich stehe der Idee eher *skeptisch* gegenüber. | به این ایده نسبتاً بدبینم.
Meiner *Erfahrung* nach ... | طبق تجربهٔ من ...`,
  'redemittel:zustimmung': `
Da stimme ich Ihnen *völlig* zu. | با شما کاملاً موافقم.
Das sehe ich *genauso*. | من هم همین‌طور می‌بینم.
Da haben Sie *recht*. | حق با شماست.
Ich teile Ihre Meinung nur *teilweise*. | فقط تا حدی با نظر شما موافقم.
Da muss ich Ihnen leider *widersprechen*. | متأسفانه باید مخالفت کنم.
Das sehe ich *anders*, weil ... | من متفاوت می‌بینم، چون ...
Ich bin da *anderer* Meinung. | نظرم فرق دارد.
Das mag *stimmen*, aber ... | شاید درست باشد، اما ...
*Einerseits* stimmt das, andererseits ... | از یک طرف درست است، از طرف دیگر ...
Ich kann Ihrem Argument nicht ganz *folgen*. | نمی‌توانم کاملاً استدلال شما را دنبال کنم.`,
  'redemittel:argument': `
Ein *wichtiges* Argument dafür ist, dass ... | استدلال مهم له این است که ...
Ein *weiterer* Punkt ist, dass ... | نکتهٔ دیگر این است که ...
Das lässt sich damit *begründen*, dass ... | این را می‌توان با این توضیح داد که ...
*Beispielsweise* ... | برای مثال ...
Ein *Beispiel* dafür wäre ... | مثالی برای آن ... خواهد بود
Das hat zur *Folge*, dass ... | نتیجه‌اش این است که ...
Es *spricht* vieles dafür, dass ... | چیزهای زیادی له این است که ...
Es spricht nichts *dagegen*, dass ... | چیزی علیه این نیست که ...
Man darf nicht *vergessen*, dass ... | نباید فراموش کرد که ...
*Hinzu* kommt, dass ... | به این اضافه می‌شود که ...
*Entscheidend* ist dabei, dass ... | تعیین‌کننده این است که ...
*Studien* zeigen, dass ... | مطالعات نشان می‌دهند که ...`,
  'redemittel:vorteil': `
Für ... *spricht*, dass ... | له ... این است که ...
Ein großer *Vorteil* ist, dass ... | مزیت بزرگ این است که ...
Ein *Nachteil* besteht darin, dass ... | عیب در این است که ...
Auf der einen *Seite* ..., auf der anderen Seite ... | از یک سو ... از سوی دیگر ...
Man muss das Für und *Wider* abwägen. | باید موافق‌ها و مخالف‌ها را سنجید.
Die Vorteile *überwiegen* die Nachteile. | مزایا بر معایب غلبه دارند.
Im *Vergleich* dazu ... | در مقایسه با آن ...
Das hat allerdings auch seine *Schattenseiten*. | البته جنبهٔ تاریک هم دارد.
*Unterm* Strich ... | در مجموع ...`,
  'redemittel:forum': `
Zu diesem Thema möchte ich *Stellung* nehmen. | دربارهٔ این موضوع می‌خواهم موضع بگیرم.
Das Thema ... ist aktueller *denn* je. | موضوع ... از همیشه به‌روزتر است.
In der Diskussion um ... *geht* es darum, ob ... | در بحث دربارهٔ ... مسئله این است که آیا ...
*Zusammenfassend* lässt sich sagen, dass ... | در مجموع می‌توان گفت که ...
*Abschließend* möchte ich betonen, dass ... | در پایان می‌خواهم تأکید کنم که ...
Ich würde mich freuen, wenn andere ihre Erfahrungen *teilen*. | خوشحال می‌شوم دیگران تجربه‌هایشان را به اشتراک بگذارند.`,
  'redemittel:brief': `
Sehr *geehrte* Damen und Herren, | با احترام (آغاز نامهٔ رسمی)
Ich *schreibe* Ihnen, weil ... | برایتان می‌نویسم چون ...
Ich *beziehe* mich auf Ihre Anzeige vom ... | اشاره می‌کنم به آگهی شما از تاریخ ...
*Hiermit* möchte ich mich um ... bewerben. | بدین‌وسیله می‌خواهم برای ... درخواست دهم.
Ich wäre Ihnen *dankbar*, wenn Sie ... | سپاسگزار می‌شوم اگر ...
Könnten Sie mir bitte *mitteilen*, ... | می‌توانید لطفاً به من اطلاع دهید ...
Ich möchte mich nach ... *erkundigen*. | می‌خواهم دربارهٔ ... پرس‌وجو کنم.
Für *Rückfragen* stehe ich Ihnen gern zur Verfügung. | برای سؤالات بیشتر در خدمتم.
Ich freue mich auf Ihre *Antwort*. | منتظر پاسخ شما هستم.
Vielen Dank im *Voraus*. | پیشاپیش سپاسگزارم.
Mit freundlichen *Grüßen* | با احترام (پایان نامه)
Im *Anhang* finden Sie ... | در پیوست ... را می‌یابید.
Leider muss ich Ihnen *mitteilen*, dass ... | متأسفانه باید به شما اطلاع دهم که ...`,
  'redemittel:beschwerde': `
Leider bin ich mit ... nicht *zufrieden*. | متأسفانه از ... راضی نیستم.
Ich möchte mich über ... *beschweren*. | می‌خواهم از ... شکایت کنم.
Die Ware war *beschädigt*. | کالا آسیب‌دیده بود.
Ich fordere Sie auf, den Mangel zu *beheben*. | از شما می‌خواهم نقص را برطرف کنید.
Ich erwarte eine *Erstattung* des Betrags. | انتظار دارم مبلغ بازپرداخت شود.
*Andernfalls* sehe ich mich gezwungen, ... | در غیر این صورت ناچارم ...
Ich setze Ihnen eine *Frist* bis zum ... | تا تاریخ ... به شما مهلت می‌دهم.
Ich bitte um eine schriftliche *Stellungnahme*. | درخواست توضیح کتبی دارم.`,
  'redemittel:vortrag': `
In meinem Vortrag *geht* es um ... | موضوع سخنرانی من ... است.
*Zunächst* möchte ich ... vorstellen. | ابتدا می‌خواهم ... را معرفی کنم.
*Anschließend* gehe ich auf ... ein. | سپس به ... می‌پردازم.
Ich möchte kurz auf ... *eingehen*. | می‌خواهم کوتاه به ... بپردازم.
Zum Schluss *fasse* ich die wichtigsten Punkte zusammen. | در پایان نکات مهم را خلاصه می‌کنم.
Das Thema habe ich *gewählt*, weil ... | موضوع را انتخاب کردم چون ...
Ich komme nun zu meinem *nächsten* Punkt. | حالا به نکتهٔ بعدی می‌رسم.
Vielen Dank für Ihre *Aufmerksamkeit*. | از توجه شما سپاسگزارم.`,
  'redemittel:diskussion': `
Ich *schlage* vor, dass wir ... | پیشنهاد می‌کنم که ...
Wie *wäre* es, wenn wir ...? | چطور است اگر ...؟
Was *halten* Sie davon? | نظرتان دربارهٔ آن چیست؟
Könnten Sie das bitte genauer *erklären*? | لطفاً دقیق‌تر توضیح می‌دهید؟
Darf ich kurz etwas dazu *sagen*? | اجازه هست کوتاه نظری بدهم؟
Lassen Sie mich bitte *ausreden*. | بگذارید حرفم را تمام کنم.
Wir könnten einen *Kompromiss* finden. | می‌توانیم به سازشی برسیم.
Ich bin bereit, Ihnen *entgegenzukommen*. | حاضرم به شما امتیاز بدهم.
Da sind wir uns also *einig*. | پس در این مورد توافق داریم.
Das ist ein guter *Punkt*, aber bedenken Sie auch, dass ... | نکتهٔ خوبی است، اما این را هم در نظر بگیرید که ...`,
  'redemittel:grafik': `
Die Grafik *zeigt*, dass ... | نمودار نشان می‌دهد که ...
Aus der Statistik geht *hervor*, dass ... | از آمار برمی‌آید که ...
... ist um ... Prozent *gestiegen*. | ... به اندازهٔ ... درصد افزایش یافته است.
Den größten *Anteil* machen ... aus. | بیشترین سهم را ... دارد.
Im Vergleich zum *Vorjahr* ... | در مقایسه با سال قبل ...
Es *fällt* auf, dass ... | قابل توجه است که ...
Die Zahl der ... hat sich *verdoppelt*. | تعداد ... دو برابر شده است.
Die *Mehrheit* der Befragten ... | اکثریت پاسخ‌دهندگان ...`,
  'redemittel:ueberleitung': `
*Kommen* wir nun zu ... | حالا به ... می‌رسیم.
*Abgesehen* davon ... | جدا از آن ...
Im *Gegensatz* dazu ... | در مقابل آن ...
*Dennoch* ... | با این حال ...
*Folglich* ... | در نتیجه ...
Zusammenfassend lässt sich *festhalten*, dass ... | در جمع‌بندی باید گفت که ...`,
  'nvv:nvv': `
in *Betracht* ziehen | در نظر گرفتن | Wir sollten alle Möglichkeiten in Betracht ziehen.
in *Erwägung* ziehen | مدنظر قرار دادن | Er zieht einen Umzug in Erwägung.
zur *Verfügung* stellen | در اختیار گذاشتن | Die Firma stellt einen Dienstwagen zur Verfügung.
in *Anspruch* nehmen | استفاده کردن از (خدمت) | Viele nehmen eine Beratung in Anspruch.
*Rücksicht* nehmen auf (+A) | رعایت کردن | Man sollte auf andere Rücksicht nehmen.
*Stellung* nehmen zu (+D) | موضع گرفتن نسبت به | Der Minister nahm zu den Vorwürfen Stellung.
in *Kauf* nehmen | تاب آوردن / به جان خریدن | Sie nehmen lange Wartezeiten in Kauf.
zur *Kenntnis* nehmen | مطلع شدن / اذعان کردن | Bitte nehmen Sie die Änderung zur Kenntnis.
zur *Sprache* bringen | مطرح کردن | Er brachte das Problem in der Sitzung zur Sprache.
in *Frage* stellen | زیر سؤال بردن | Die Studie stellt die bisherigen Ergebnisse in Frage.
unter *Beweis* stellen | اثبات کردن | Sie stellte ihr Können unter Beweis.
zum *Ausdruck* bringen | بیان کردن | Er brachte seine Dankbarkeit zum Ausdruck.
*Einfluss* nehmen auf (+A) | تأثیر گذاشتن بر | Medien nehmen Einfluss auf die Meinung.
*Kontakt* aufnehmen mit (+D) | تماس گرفتن | Bitte nehmen Sie mit uns Kontakt auf.
*Maßnahmen* ergreifen | اقدام کردن | Die Stadt ergreift Maßnahmen gegen Lärm.
eine *Entscheidung* treffen | تصمیم گرفتن | Wir müssen bald eine Entscheidung treffen.
*Kritik* üben an (+D) | انتقاد کردن از | Viele üben Kritik an dem Plan.
*Bilanz* ziehen | جمع‌بندی / ارزیابی کردن | Am Jahresende zieht er Bilanz.
*Fortschritte* machen | پیشرفت کردن | Sie macht große Fortschritte im Deutschen.
*Erfahrungen* sammeln | تجربه کسب کردن | Im Ausland sammelte er Erfahrungen.
von etw. *Gebrauch* machen | استفاده کردن از | Von diesem Recht machte sie Gebrauch.
einer Sache *Rechnung* tragen | در نظر گرفتن / لحاظ کردن | Das Gesetz trägt der Entwicklung Rechnung.
*Verantwortung* übernehmen für (+A) | مسئولیت پذیرفتن | Er übernimmt Verantwortung für das Team.
in *Kraft* treten | به اجرا درآمدن | Das Gesetz tritt nächstes Jahr in Kraft.
in *Vergessenheit* geraten | به فراموشی سپرده شدن | Der Name geriet in Vergessenheit.
unter *Druck* stehen | تحت فشار بودن | Er steht unter großem Druck.
unter Druck *setzen* | تحت فشار گذاشتن | Man darf Kinder nicht unter Druck setzen.
zur *Folge* haben | به دنبال داشتن | Das hat hohe Kosten zur Folge.
zum *Einsatz* kommen | به کار رفتن | Neue Technik kommt zum Einsatz.
ins *Leben* rufen | راه‌اندازی کردن / بنیان نهادن | Sie riefen ein Projekt ins Leben.
ums *Leben* kommen | جان باختن | Bei dem Unfall kamen zwei Menschen ums Leben.
auf dem *Laufenden* halten | در جریان گذاشتن | Bitte halten Sie mich auf dem Laufenden.
in *Rechnung* stellen | صورتحساب کردن | Die Firma stellt die Reparatur in Rechnung.
*Widerstand* leisten | مقاومت کردن | Die Bewohner leisteten Widerstand gegen den Abriss.
einen *Beitrag* leisten zu (+D) | سهم داشتن در | Jeder kann einen Beitrag zum Umweltschutz leisten.
*Abschied* nehmen von (+D) | خداحافظی کردن | Sie nahm Abschied von ihrer Heimat.
*Beachtung* schenken (+D) | توجه کردن به | Man sollte den Details Beachtung schenken.
*Einspruch* erheben gegen (+A) | اعتراض کردن | Er erhob Einspruch gegen den Bescheid.
*Zweifel* hegen an (+D) | شک داشتن به | Ich hege Zweifel an dieser Theorie.
in *Erfüllung* gehen | برآورده شدن | Ihr Traum ging in Erfüllung.
zur *Diskussion* stellen | به بحث گذاشتن | Der Vorschlag wurde zur Diskussion gestellt.
außer *Acht* lassen | نادیده گرفتن | Man darf diesen Aspekt nicht außer Acht lassen.
in *Gang* setzen | به راه انداختن | Die Reform setzte einen Prozess in Gang.
auf den *Markt* bringen | روانهٔ بازار کردن | Die Firma bringt ein neues Produkt auf den Markt.
in *Schwierigkeiten* geraten | به مشکل برخوردن | Das Unternehmen geriet in Schwierigkeiten.
in *Zweifel* ziehen | به تردید انداختن | Man zog seine Aussage in Zweifel.
*Wert* legen auf (+A) | اهمیت دادن به | Ich lege Wert auf Pünktlichkeit.
*Bedeutung* beimessen (+D) | اهمیت قائل شدن | Man misst der Bildung große Bedeutung bei.
in *Betrieb* nehmen | راه‌اندازی کردن (دستگاه) | Das Kraftwerk wird im Mai in Betrieb genommen.
unter *Kontrolle* bringen | کنترل کردن | Die Feuerwehr brachte den Brand unter Kontrolle.
die *Konsequenzen* ziehen | عواقب را پذیرفتن / نتیجه عملی گرفتن | Er zog die Konsequenzen und kündigte.
*Hilfe* leisten | کمک کردن | Die Nachbarn leisteten schnell Hilfe.
eine *Rolle* spielen | نقش داشتن | Geld spielt dabei keine große Rolle.`,
  'kolloc:vn': `
einen *Vorschlag* unterbreiten | پیشنهاد دادن (رسمی) | Wir unterbreiten Ihnen ein Angebot.
einen *Antrag* stellen | درخواست دادن | Sie stellt einen Antrag auf Elterngeld.
eine *Beschwerde* einreichen | شکایت ثبت کردن
eine *Bewerbung* einreichen | درخواست استخدام ارسال کردن
einen *Termin* vereinbaren | قرار گذاشتن | Wir vereinbaren einen Termin für nächste Woche.
eine *Frist* einhalten | مهلت را رعایت کردن
eine Frist *verlängern* | مهلت را تمدید کردن
einen *Vertrag* abschließen | قرارداد بستن
einen Vertrag *kündigen* | قرارداد را فسخ کردن
eine *Rechnung* begleichen | صورتحساب را پرداخت کردن
*Schaden* anrichten | خسارت وارد کردن | Der Sturm richtete großen Schaden an.
einen *Fehler* begehen | مرتکب اشتباه شدن
einen Fehler *beheben* | اشتباه را رفع کردن
ein Problem *bewältigen* | از پس مشکلی برآمدن
eine *Lösung* finden | راه‌حلی یافتن
ein *Ziel* erreichen | به هدف رسیدن
ein Ziel *verfolgen* | هدفی را دنبال کردن
*Interesse* wecken | علاقه برانگیختن
*Aufmerksamkeit* erregen | توجه جلب کردن
*Zweifel* äußern | شک ابراز کردن
*Bedenken* haben | نگرانی داشتن
*Kritik* äußern | انتقاد بیان کردن
ein *Argument* vorbringen | استدلالی مطرح کردن
einen *Standpunkt* vertreten | موضعی داشتن / از موضعی دفاع کردن
einen *Eindruck* hinterlassen | تأثیری به جا گذاشتن
einen *Kompromiss* eingehen | به سازش رسیدن
eine *Verbindung* herstellen | ارتباط برقرار کردن
einen *Zusammenhang* herstellen | پیوند / ارتباط برقرار کردن
*Ergebnisse* erzielen | به نتایج رسیدن
*Erfolg* haben | موفق شدن
*Zeit* einsparen | در زمان صرفه‌جویی کردن
ein *Risiko* eingehen | ریسک کردن
eine *Prüfung* ablegen | امتحان دادن | Er legt die Prüfung im Mai ab.
eine Prüfung *bestehen* | امتحان را قبول شدن
ein *Studium* abschließen | تحصیل را به پایان رساندن
einen *Kurs* belegen | در دوره ثبت‌نام کردن
*Abstand* nehmen von (+D) | صرف‌نظر کردن از | Er nahm von dem Plan Abstand.`,
  'kolloc:an': `
*starker* Regen | باران شدید
*tiefe* Enttäuschung | ناامیدی عمیق
*hohe* Arbeitslosigkeit | بیکاری بالا
*schwere* Krankheit | بیماری سخت
*dringende* Notwendigkeit | ضرورت فوری
*enge* Zusammenarbeit | همکاری نزدیک
eine *entscheidende* Rolle | نقش تعیین‌کننده
ein *bitterer* Beigeschmack | طعم تلخ (تلویحاً)
ein *reger* Austausch | تبادل فعال
eine *hitzige* Debatte | بحث داغ
ein *breites* Angebot | طیف گستردهٔ پیشنهادها
ein hohes *Maß* an ... | میزان زیادی از ...
ein *reibungsloser* Ablauf | روند بی‌مشکل
eine *bleibende* Erinnerung | خاطرهٔ ماندگار
ein *spürbarer* Unterschied | تفاوت محسوس
ein *erheblicher* Anstieg | افزایش چشمگیر
ein starker *Rückgang* | کاهش شدید
eine *rasante* Entwicklung | توسعهٔ پرشتاب
eine *wachsende* Nachfrage | تقاضای رو‌به‌رشد
eine *klare* Absage | رد قاطع`,
  'kolloc:np': `
*Interesse* an (+D) | علاقه به
*Verständnis* für (+A) | درک نسبت به
*Angst* vor (+D) | ترس از
*Einfluss* auf (+A) | تأثیر بر
*Zweifel* an (+D) | شک به
*Voraussetzung* für (+A) | پیش‌شرط برای
*Grund* für (+A) | دلیل برای
*Wunsch* nach (+D) | آرزو / خواست برای
*Anspruch* auf (+A) | حق / مطالبه برای
*Hoffnung* auf (+A) | امید به
*Streit* um (+A) | نزاع بر سر
*Beschwerde* über (+A) | شکایت از
*Kritik* an (+D) | انتقاد از
*Bedarf* an (+D) | نیاز به
*Mangel* an (+D) | کمبود
Interesse *an* (+D) | حرف اضافهٔ «علاقه»
Angst *vor* (+D) | حرف اضافهٔ «ترس»
Verständnis *für* (+A) | حرف اضافهٔ «درک»
Hoffnung *auf* (+A) | حرف اضافهٔ «امید»
Streit *um* (+A) | حرف اضافهٔ «نزاع»
Wunsch *nach* (+D) | حرف اضافهٔ «آرزو»`
};

const slug = (s: string) => s.toLowerCase().replace(/\*/g, '').replace(/[^a-zäöüß0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

function parse(): Phrase[] {
  const out: Phrase[] = [];
  const seen = new Set<string>();
  Object.entries({ ...RAW, ...TELC_RAW }).forEach(([key, body]) => {
    const [kind, cat] = key.split(':') as [PhraseKind, string];
    const use = CATS[kind].find(c => c.id === cat)?.use;
    body.split('\n').map(l => l.trim()).filter(Boolean).forEach(line => {
      const [de, fa, ex] = line.split('|').map(x => x.trim());
      if (!de || !fa) return;
      let id = `${kind[0]}:${cat}:${slug(de)}`;
      if (seen.has(id)) id += '-' + (seen.size);
      seen.add(id);
      out.push({ id, kind, cat, de, fa, ex: ex || undefined, use });
    });
  });
  return out;
}

export const PHRASES: Phrase[] = [
  ...parse(),
  // اصطلاحات (Redewendungen) — قبلاً در گرامر ← B2 Spezifisch؛ شناسه‌ها همان‌اند تا پیشرفت قبلی حفظ شود
  ...IDIOMS.map((i): Phrase => ({
    id: i.id, kind: 'idiom', cat: i.cat, de: i.idiom, fa: i.meaningFa,
    ex: i.example || undefined, exFa: i.exampleFa || undefined, level: i.level, literal: i.literalFa || undefined
  }))
];
