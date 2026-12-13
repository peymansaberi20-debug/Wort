// درس‌ها و بانک تمرین Passiv / Konjunktiv — هر مثال: «آلمانی|فارسی»؛ [..] = بخش مهم
export type KPMode = 'konjunktiv' | 'passiv';
export type KPSec = [title: string, note: string, rows: string];

export const LESSONS: Record<KPMode, KPSec[]> = {
  passiv: [
    ['۱) مفهوم و ساخت', 'در Passiv خودِ کار مهم است نه انجام‌دهنده. ساخت: werden + Partizip II. مفعول Akkusativ فاعل (Nominativ) می‌شود. انجام‌دهنده: von + Dativ (شخص/عامل)، durch + Akkusativ (وسیله/علت). man در مجهول حذف می‌شود.', 'Aktiv: Der Koch kocht [die Suppe].|آشپز سوپ می‌پزد.\nPassiv: [Die Suppe wird] vom Koch [gekocht].|سوپ توسط آشپز پخته می‌شود.\nDie Stadt wurde [durch ein Erdbeben] zerstört.|شهر بر اثر زلزله ویران شد.'],
    ['۲) صرف werden', 'Präsens: ich werde, du wirst, er wird, wir werden, ihr werdet, sie werden. Präteritum: ich wurde, du wurdest, er wurde, wir wurden, ihr wurdet, sie wurden. در مجهول Partizip II فعل werden برابر worden است (نه geworden).', 'Ich [werde] abgeholt.|دنبالم می‌آیند.\nDu [wurdest] eingeladen.|تو دعوت شدی.\nWir [sind] informiert [worden].|به ما اطلاع داده شده.'],
    ['۳) همهٔ زمان‌ها', 'Präsens / Präteritum / Perfekt / Plusquamperfekt / Futur I / Futur II', 'Das Haus [wird gebaut].|خانه ساخته می‌شود.\nDas Haus [wurde gebaut].|خانه ساخته شد.\nDas Haus [ist gebaut worden].|خانه ساخته شده است.\nDas Haus [war gebaut worden].|خانه ساخته شده بود.\nDas Haus [wird gebaut werden].|خانه ساخته خواهد شد.\nDas Haus [wird gebaut worden sein].|خانه (تا آن زمان) ساخته شده خواهد بود.'],
    ['۴) مجهول با Modalverb', 'Modalverb + Partizip II + werden. در Perfekt و Plusquamperfekt: haben + Partizip II + werden + مصدر مدال.', 'Das Auto [muss] repariert [werden].|ماشین باید تعمیر شود.\nDas Auto [musste] repariert [werden].|ماشین باید تعمیر می‌شد.\nDas Auto [hat] repariert [werden müssen].|ماشین باید تعمیر می‌شده.\nDas Auto [hatte] repariert [werden müssen].|ماشین باید تعمیر شده می‌بود.\nDas Auto [wird] repariert [werden müssen].|ماشین باید تعمیر شود (آینده).\nDas Auto [muss] repariert [worden sein].|حتماً ماشین تعمیر شده است.\nHier [darf] nicht geraucht [werden].|اینجا سیگار کشیدن ممنوع است.'],
    ['۵) جملهٔ پیرو، سؤال و zu', 'در جملهٔ پیرو فعل صرف‌شده آخر است؛ ولی با دو مصدر، haben/werden قبل از مصدرها می‌آید.', 'Ich weiß, dass das Haus [gebaut wird].|می‌دانم خانه ساخته می‌شود.\n…, weil er operiert [worden ist].|چون عمل شده است.\n…, weil er [hat] operiert werden müssen.|چون باید عمل می‌شد.\n[Wann wurde] die Brücke gebaut?|پل کی ساخته شد؟\nEr hofft, eingeladen [zu werden].|امیدوار است دعوت شود.'],
    ['۶) Dativ و مجهول بدون فاعل', 'مفعول Dativ در مجهول Dativ می‌ماند. فعل لازم هم مجهول بی‌شخص دارد؛ es فقط در ابتدای جمله می‌آید.', '[Mir] wird geholfen.|به من کمک می‌شود.\n[Es] wird heute viel gearbeitet.|امروز زیاد کار می‌شود.\nHeute wird viel gearbeitet.|امروز زیاد کار می‌شود.'],
    ['۷) Zustandspassiv (sein)', 'sein + Partizip II = نتیجه و حالت، نه جریان کار.', 'Die Tür [wird] geschlossen.|در دارد بسته می‌شود.\nDie Tür [ist] geschlossen.|در بسته است.\nDie Tür [war] geschlossen.|در بسته بود.\nDie Tür [ist] geschlossen [gewesen].|در بسته بوده است.\nDie Tür [war] geschlossen [gewesen].|در بسته بوده بود.\nDie Tür [wird] geschlossen [sein].|در بسته خواهد بود.\nDie Tür [wäre] geschlossen.|در بسته می‌بود.'],
    ['۸) Passiv در Konjunktiv', 'Konjunktiv II برای غیرواقعی، Konjunktiv I برای نقل‌قول.', 'Das Problem [würde] gelöst.|مشکل حل می‌شد.\nDas Problem [wäre] gelöst [worden].|مشکل حل شده بود (ولی نشد).\nDas Problem [könnte] gelöst [werden].|مشکل می‌توانست حل شود.\nDas Problem [hätte] gelöst [werden können].|مشکل می‌توانست حل شده باشد.\nEr sagt, das Problem [werde] gelöst.|می‌گوید مشکل حل می‌شود.\nEr sagt, das Problem [sei] gelöst [worden].|می‌گوید مشکل حل شده.'],
    ['۹) جایگزین‌های مجهول (B2)', 'man / sich lassen + Infinitiv / sein + zu + Infinitiv / پسوند -bar, -lich / bekommen + Partizip II', '[Man] repariert das Rad.|دوچرخه را تعمیر می‌کنند.\nDas Rad [lässt sich] reparieren.|دوچرخه قابل تعمیر است.\nDas Formular [ist] bis Montag [abzugeben].|فرم باید تا دوشنبه تحویل شود.\nDer Text ist [lesbar] und [verständlich].|متن خوانا و قابل فهم است.\nEr [bekommt] das Buch [geschenkt].|کتاب به او هدیه داده می‌شود.'],
  ],
  konjunktiv: [
    ['۱) ساخت Konjunktiv II (حال/آینده)', 'برای آرزو، شرط غیرواقعی و ادب. بیشتر فعل‌ها: würde + مصدر. برای sein، haben، مدال‌ها و چند فعل پرکاربرد شکل خودشان: از Präteritum + Umlaut.', 'Ich [würde] mehr reisen.|بیشتر سفر می‌کردم.\nIch [wäre] gern dort.|دوست داشتم آنجا باشم.\nIch [hätte] gern Zeit.|کاش وقت داشتم.\nEr [käme / ginge / wüsste / fände / gäbe / bräuchte / ließe]|می‌آمد / می‌رفت / می‌دانست / …'],
    ['۲) صرف کامل', 'ich / du / er / wir / ihr / sie', 'wäre, wär(e)st, wäre, wären, wär(e)t, wären|sein\nhätte, hättest, hätte, hätten, hättet, hätten|haben\nwürde, würdest, würde, würden, würdet, würden|werden\nkönnte, könntest, könnte, könnten, könntet, könnten|können (müsste, dürfte, möchte با Umlaut؛ sollte و wollte بدون Umlaut)'],
    ['۳) گذشته و مدال', 'همهٔ گذشته‌ها یک شکل دارند: hätte/wäre + Partizip II. با مدال: hätte + مصدر + مصدر مدال.', 'Ich [hätte] dich [angerufen].|به تو زنگ می‌زدم / زده بودم.\nIch [wäre gekommen].|می‌آمدم.\nDu [hättest] früher [kommen sollen].|باید زودتر می‌آمدی.\n…, weil ich [hätte] helfen können.|چون می‌توانستم کمک کنم.'],
    ['۴) شرط غیرواقعی', 'حال، گذشته، ترکیبی و بدون wenn (فعل اول جمله).', 'Wenn ich Geld [hätte], [würde] ich reisen.|اگر پول داشتم سفر می‌کردم.\nWenn ich gelernt [hätte], [hätte] ich bestanden.|اگر خوانده بودم قبول می‌شدم.\nWenn ich Arzt studiert [hätte], [wäre] ich jetzt reich.|اگر پزشکی خوانده بودم الان پولدار بودم.\n[Hätte] ich Zeit, käme ich.|وقت داشتم می‌آمدم.'],
    ['۵) آرزو، ادب، پیشنهاد', 'آرزو با nur/doch/bloß.', 'Wenn er [doch] hier [wäre]!|کاش اینجا بود!\n[Hätte] ich [bloß] nichts gesagt!|کاش چیزی نگفته بودم!\n[Könnten] Sie mir helfen?|می‌شود کمکم کنید؟\nAn deiner Stelle [würde] ich warten.|جای تو بودم صبر می‌کردم.\nDu [solltest] mehr schlafen.|بهتر است بیشتر بخوابی.\nWir [könnten] ins Kino gehen.|می‌توانیم برویم سینما.'],
    ['۶) ساختارهای B2', 'als ob / als، fast/beinahe، sonst، ohne … zu + Adjektiv: zu …, als dass', 'Er tut, [als ob] er alles [wüsste].|طوری رفتار می‌کند انگار همه‌چیز را می‌داند.\nEr sieht aus, [als hätte] er nicht geschlafen.|انگار نخوابیده.\n[Fast wäre] ich gefallen.|نزدیک بود بیفتم.\nBeeil dich, [sonst] [kämen] wir zu spät.|عجله کن وگرنه دیر می‌رسیم.\nEs ist zu kalt, [als dass] man baden [könnte].|سردتر از آن است که شنا کرد.'],
    ['۷) Konjunktiv I: نقل‌قول غیرمستقیم', 'ریشهٔ مصدر + e. er habe، er sei، er komme، er werde، er könne. اگر با Indikativ یکی شد (sie haben) → Konjunktiv II (sie hätten).', 'Er sagt, er [sei] krank.|می‌گوید مریض است.\nEr sagt, er [habe] gearbeitet.|می‌گوید کار کرده.\nSie sagt, sie [sei] gekommen.|می‌گوید آمده.\nEr sagt, er [werde] kommen.|می‌گوید خواهد آمد.\nEr sagt, er [werde] das bis Mai erledigt haben.|می‌گوید تا مه انجامش داده خواهد بود.\nSie sagen, sie [hätten] keine Zeit.|می‌گویند وقت ندارند.\nEr sagt, er [habe] arbeiten müssen.|می‌گوید مجبور بوده کار کند.'],
    ['۸) سؤال، امر و عبارت‌های ثابت', 'سؤال با ob/کلمهٔ پرسشی؛ امر با solle/möge.', 'Er fragt, [ob] ich Zeit [hätte].|می‌پرسد وقت دارم یا نه.\nSie sagt, ich [solle] warten.|می‌گوید صبر کنم.\nEs [lebe] die Freiheit!|زنده باد آزادی!\nMan [nehme] zwei Eier.|دو تخم‌مرغ بردارید.'],
  ],
};

/** انتخاب فرم: [سؤال، درست، غلط۱، غلط۲، توضیح] */
export const QUIZ: Record<KPMode, string[][]> = {
  passiv: [
    ['Man liest das Buch. → Präsens', 'Das Buch wird gelesen.', 'Das Buch ist gelesen.', 'Das Buch wurde gelesen.', 'wird + P.II'],
    ['Man las das Buch. → Präteritum', 'Das Buch wurde gelesen.', 'Das Buch würde gelesen.', 'Das Buch war gelesen.', 'wurde + P.II'],
    ['Man hat das Buch gelesen. → Perfekt', 'Das Buch ist gelesen worden.', 'Das Buch hat gelesen worden.', 'Das Buch ist gelesen geworden.', 'ist … worden'],
    ['Man hatte das Buch gelesen.', 'Das Buch war gelesen worden.', 'Das Buch wurde gelesen worden.', 'Das Buch hatte gelesen worden.', 'war … worden'],
    ['Man wird das Buch lesen.', 'Das Buch wird gelesen werden.', 'Das Buch wird gelesen worden.', 'Das Buch wird lesen werden.', 'Futur I'],
    ['Man musste den Arzt rufen.', 'Der Arzt musste gerufen werden.', 'Der Arzt musste gerufen worden.', 'Der Arzt wurde rufen müssen.', 'Modal + P.II + werden'],
    ['Man hat das Rad reparieren müssen.', 'Das Rad hat repariert werden müssen.', 'Das Rad ist repariert werden müssen.', 'Das Rad hat repariert worden müssen.', 'haben + P.II + werden + مدال'],
    ['Man hilft dem Kind.', 'Dem Kind wird geholfen.', 'Das Kind wird geholfen.', 'Dem Kind ist helfen.', 'Dativ می‌ماند'],
  ],
  konjunktiv: [
    ['Wenn ich Zeit ___, käme ich.', 'hätte', 'habe', 'hatte', 'KII: hätte'],
    ['Wenn du gestern hier gewesen ___!', 'wärst', 'hättest', 'würdest', 'sein → wäre'],
    ['Ich habe nicht angerufen. → Wunsch', 'Hätte ich doch angerufen!', 'Würde ich doch angerufen!', 'Wäre ich doch angerufen!', 'hätte + P.II'],
    ['Du ___ das früher sagen sollen.', 'hättest', 'wärst', 'würdest', 'hätte + دو مصدر'],
    ['Er tut, als ob er krank ___.', 'wäre', 'würde', 'hätte', 'als ob + KII'],
    ['Er sagt: „Ich bin müde.“ → Er sagt, er …', 'sei müde.', 'ist müde gewesen.', 'habe müde.', 'KI: sei'],
    ['Sie sagt: „Ich habe gewonnen.“', 'Sie sagt, sie habe gewonnen.', 'Sie sagt, sie sei gewonnen.', 'Sie sagt, sie werde gewonnen.', 'گذشته در KI'],
    ['Sie sagen: „Wir haben Zeit.“', 'Sie sagen, sie hätten Zeit.', 'Sie sagen, sie haben Zeit.', 'Sie sagen, sie seien Zeit.', 'جایگزینی با KII'],
  ],
};

/** تمرین‌های تازهٔ بانک آمادهٔ تمرین نوشتاری */
export const EXTRA: Record<KPMode, [string, string, string, string][]> = {
  passiv: [
    ['Man hatte die Gäste eingeladen. (Passiv)', 'Die Gäste waren eingeladen worden.', 'مهمان‌ها دعوت شده بودند.', 'war + P.II + worden'],
    ['Man wird den Vertrag unterschreiben. (Passiv)', 'Der Vertrag wird unterschrieben werden.', 'قرارداد امضا خواهد شد.', 'Futur I'],
    ['Man musste die Straße sperren. (Passiv)', 'Die Straße musste gesperrt werden.', 'خیابان باید بسته می‌شد.', 'musste + P.II + werden'],
    ['Man hilft dem Patienten. (Passiv)', 'Dem Patienten wird geholfen.', 'به بیمار کمک می‌شود.', 'Dativ می‌ماند'],
    ['Man könnte das Problem lösen. (Passiv)', 'Das Problem könnte gelöst werden.', 'مشکل می‌توانست حل شود.', 'Konjunktiv II'],
    ['Man kann die Uhr reparieren. (sich lassen)', 'Die Uhr lässt sich reparieren.', 'ساعت قابل تعمیر است.', 'sich lassen + Infinitiv'],
  ],
  konjunktiv: [
    ['Ich weiß es nicht, deshalb sage ich es nicht. (Wenn …)', 'Wenn ich es wüsste, würde ich es sagen.', 'اگر می‌دانستم می‌گفتم.', 'wüsste / würde'],
    ['Er hat nicht gefragt, deshalb habe ich nicht geholfen. (Wenn …)', 'Wenn er gefragt hätte, hätte ich geholfen.', 'اگر پرسیده بود کمک می‌کردم.', 'شرط گذشته'],
    ['Du hast nicht angerufen. (Du … sollen)', 'Du hättest anrufen sollen.', 'باید زنگ می‌زدی.', 'hätte + دو مصدر'],
    ['Er ist nicht reich, aber er tut so. (Er tut, als ob …)', 'Er tut, als ob er reich wäre.', 'انگار پولدار است.', 'als ob + KII'],
    ['Er sagt: „Ich habe keine Zeit.“ (indirekt)', 'Er sagt, er habe keine Zeit.', 'می‌گوید وقت ندارد.', 'Konjunktiv I'],
    ['Sie sagt: „Ich bin gekommen.“ (indirekt)', 'Sie sagt, sie sei gekommen.', 'می‌گوید آمده.', 'KI گذشته'],
  ],
};
