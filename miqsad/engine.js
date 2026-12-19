/* MIQSAD engine — reads a country's laws and turns them into an intent read.
   Pure functions, no DOM. Works in the browser and in node for testing. */
(function (root) {
  "use strict";

  var TIME = /^\d+(d|h|m|s)(\d+(d|h|m|s))*$/;
  var STATUS = { Accepted: 1, Rejected: 1, Error: 1 };

  function ageDays(s) {
    if (!s) return 0;
    var d = 0, m;
    var re = /(\d+)([dhms])/g;
    while ((m = re.exec(s))) {
      var n = +m[1];
      if (m[2] === "d") d += n;
      else if (m[2] === "h") d += n / 24;
      else if (m[2] === "m") d += n / 1440;
      else d += n / 86400;
    }
    return d;
  }

  function clean(s) { return String(s || "").replace(/\s+/g, " ").trim(); }

  /* one row from the game's law list -> a law object */
  function parseLaw(row) {
    var l = row.l || [];
    var out = { id: row.id, level: l[0] || "", body: "", type: "other", target: "", region: "", amount: "" };

    var ti = -1;
    for (var i = 1; i < l.length; i++) { if (TIME.test(l[i])) { ti = i; break; } }
    if (ti < 0) { out.body = clean(l.slice(1).join(" ")); return out; }

    out.body = clean(l.slice(1, ti).join(" "));
    out.age = l[ti];
    out.ageDays = ageDays(l[ti]);

    var si = ti + 1;
    if (STATUS[l[si]]) { out.status = l[si]; si++; }
    else if (l[si] && TIME.test(l[si])) { out.status = "voting"; out.remaining = l[si]; si++; }
    else { out.status = "voting"; }

    // first numeric group after the status is the "for" count
    for (var j = si; j < l.length; j++) {
      if (/^\+\d+$/.test(l[j])) continue;
      if (/^\d{1,2}$/.test(l[j]) && +l[j] <= 60) { out.votesFor = +l[j]; break; }
      break;
    }
    if (out.votesFor == null) out.votesFor = 0;

    classify(out);
    out.chain = CHAIN[out.type] || CHAIN.other;
    return out;
  }

  function classify(o) {
    var b = o.body, m;
    if ((m = b.match(/^Declare war to (.+)$/))) { o.type = "war"; o.target = m[1]; }
    else if ((m = b.match(/^Propose peace to (.+)$/))) { o.type = "peace"; o.target = m[1]; }
    else if ((m = b.match(/^(.+) wants peace$/))) { o.type = "peace"; o.target = m[1]; }
    else if ((m = b.match(/^Accept a defensive pact with (.+)$/))) { o.type = "pact"; o.target = m[1]; }
    else if ((m = b.match(/^Propose a defensive pact with (.+)$/))) { o.type = "pact"; o.target = m[1]; }
    else if ((m = b.match(/^Break the defensive pact with (.+)$/))) { o.type = "pact_break"; o.target = m[1]; }
    else if ((m = b.match(/^Transfer (.+?) to (.+)$/))) { o.type = "aid"; o.amount = m[1]; o.target = m[2]; }
    else if ((m = b.match(/^Buy (.+?) from (.+?) for (.+)$/))) { o.type = "buy"; o.region = m[1]; o.target = m[2]; o.amount = m[3]; }
    else if ((m = b.match(/^(.+?) buys (.+?) for (.+)$/))) { o.type = "buy_out"; o.target = m[1]; o.region = m[2]; o.amount = m[3]; }
    else if ((m = b.match(/^Sponsor (.+?) as a State Army$/))) { o.type = "army"; o.target = m[1]; }
    else if ((m = b.match(/^Change (\w+) tax to (.+)$/))) { o.type = "tax"; o.target = m[1]; o.amount = m[2]; }
    else if ((m = b.match(/^Set country color to (.+)$/))) { o.type = "cosmetic"; o.target = m[1]; }
    else if ((m = b.match(/^Set government type to (.+)$/))) { o.type = "regime"; o.target = m[1]; }
    else if (/^Start presidential election$/.test(b)) { o.type = "election"; }
    else if ((m = b.match(/^Define (.+) as enemy$/))) { o.type = "enemy"; o.target = m[1]; }
    else if (/^Remove enemy$/.test(b)) { o.type = "enemy_off"; }
    else if ((m = b.match(/^Join\s*(.*)$/))) { o.type = "alliance"; o.target = m[1] || ""; }
    else if (/^Leave$/.test(b)) { o.type = "alliance"; }
    else if ((m = b.match(/^Liberate (.+)$/))) { o.type = "liberate"; o.region = m[1]; }
    else if (/^Impeach president$/.test(b)) { o.type = "impeach"; }
    else if ((m = b.match(/^Revoke the sponsorship of (.+)$/))) { o.type = "revoke"; o.target = m[1]; }
    else if (/^Set (welcome article|Discord link)$/.test(b)) { o.type = "cosmetic"; o.target = b; }
    else if ((m = b.match(/^(?:Create|Leave|Accept .* into) (?:an? )?alliance(?: with (.+))?$/))) { o.type = "alliance"; o.target = m[1] || ""; }
    return o;
  }

  /* what the law does mechanically + what it signals. Every mechanical line is
     grounded in the game's own published config; signals are reads, labelled as reads. */
  var TYPE = {
    war: { ar: "إعلان حرب", axis: "war", w: 3,
      mech: "بتفتح حرب على الدولة دي. القرار بيتاخد بتصويت الكونجرس: ٢٤ ساعة تصويت وأغلبية ٥٠٪ (إعدادات اللعبة).",
      sig: "تصعيد. الحكومة قبلت إنها تدفع تمن حرب — فلوس وجنود — في اتجاه الدولة دي." },
    peace: { ar: "سلام", axis: "calm", w: -2,
      mech: "بتقفل جبهة حرب قايمة مع الدولة دي.",
      sig: "تهدئة. بتفضّي جنود وفلوس لجبهة تانية، أو بتشتري وقت." },
    pact: { ar: "اتفاقية دفاع", axis: "pact", w: 1,
      mech: "اتفاقية دفاع مشترك — بونص ١٠٪ في المعارك (allianceDamagesBonusPercent في إعدادات اللعبة).",
      sig: "بناء حلف. بتوسّع دايرة اللي هيدافع معاها." },
    pact_break: { ar: "كسر اتفاقية", axis: "realign", w: 2,
      mech: "بتلغي اتفاقية الدفاع مع الدولة دي — البونص بيروح.",
      sig: "الالتزام الدفاعي والبونص بيروحوا. اللي بعدها قرار الحكومة، مش نتيجة محتومة." },
    aid: { ar: "تحويل فلوس", axis: "support", w: 1,
      mech: "بتنقل فلوس من خزينة الدولة لدولة تانية. ضريبة التحويل ٥٠٪ جوه التحالف و١٠٠٪ بره (sendMoneyToCountry).",
      sig: "دعم أو شراء نفوذ. الفلوس دي بتخرج من الخزينة ومش بترجع." },
    buy: { ar: "شراء إقليم", axis: "expand", w: 2,
      mech: "بتشتري إقليم من دولة تانية بالفلوس — تغيير ملكية من غير حرب.",
      sig: "توسع سلمي. أرخص من حرب، بس بيفضل توسع." },
    buy_out: { ar: "بيع إقليم", axis: "expand", w: 1,
      mech: "دولة تانية بتشتري إقليم منك — بتقبض الفلوس وبتخسر الأرض.",
      sig: "بتسييل أرض مقابل كاش. قرار خزينة أكتر منه قرار خريطة." },
    army: { ar: "جيش دولة", axis: "support", w: 1,
      mech: "وحدة عسكرية بتاخد وضع جيش الدولة.",
      sig: "تعزيز القدرة العسكرية الداخلية، وبتمنح وضع رسمي لوحدة بعينها." },
    tax: { ar: "ضريبة", axis: "fiscal", w: 0.5,
      mech: "بتغيّر نسبة الضريبة. السقف ٤٥٪ (maxTaxAmount).",
      sig: "سياسة مالية. رفع الضريبة = ضغط على دخل المواطن لتغذية الخزينة." },
    regime: { ar: "نظام الحكم", axis: "regime", w: 1,
      mech: "بتغيّر نوع الحكم (فيدرالية / أوتوقراطية / مؤقتة).",
      sig: "تغيير قواعد اللعبة السياسية جوه البلد — بيغيّر مين بياخد القرار." },
    election: { ar: "انتخابات", axis: "regime", w: 1,
      mech: "بتفتح انتخابات رئاسة.",
      sig: "الحكومة بتعيد ترتيب نفسها — غالبًا قبل حركة كبيرة." },
    enemy: { ar: "تحديد عدو", axis: "war", w: 2,
      mech: "بتحدد الدولة كعدو رسمي: بونص ضرر ١٠٪ ضدها (enemyDamagesBonusPercent) وصيانة ٣ في اليوم.",
      sig: "تحضير جبهة. العدو الرسمي خطوة قبل القتال مش بعده." },
    enemy_off: { ar: "رفع العداء", axis: "calm", w: -1,
      mech: "بتشيل صفة العدو الرسمي عن الدولة.",
      sig: "تهدئة." },
    alliance: { ar: "تحالف", axis: "pact", w: 1,
      mech: "قانون تحالف: إنشاء تحالف (٢٠ + ١ صيانة يوميًا) أو خروج منه.",
      sig: "سياسة تحالفات — بتغيّر مين مع مين." },
    cosmetic: { ar: "لون الدولة", axis: "none", w: 0,
      mech: "تغيير لون الدولة على الخريطة — شكلي، تكلفة ٥.",
      sig: "مفيش إشارة. قانون شكلي." },
    other: { ar: "قانون", axis: "none", w: 0, mech: "", sig: "" }
  };

  var AXIS = {
    war: { ar: "تصعيد", color: "#ff5a3c", stop: 5 },
    realign: { ar: "فك ارتباط", color: "#ff9d5c", stop: 4 },
    expand: { ar: "توسع", color: "#f0c04a", stop: 3 },
    support: { ar: "دعم", color: "#58d3a0", stop: 2 },
    pact: { ar: "تحالفات", color: "#6cc9ff", stop: 1 },
    calm: { ar: "تهدئة", color: "#9fb0c4", stop: 0 },
    fiscal: { ar: "مالية", color: "#c9b7ff", stop: 2 },
    regime: { ar: "حكم", color: "#ffb27a", stop: 2 },
    none: { ar: "بدون اتجاه", color: "#8d8577", stop: 2 }
  };


  var AR = {
    "Egypt":"مصر","Italy":"إيطاليا","Germany":"ألمانيا","United States":"أمريكا","Saudi Arabia":"السعودية",
    "Libya":"ليبيا","Jordan":"الأردن","Nepal":"نيبال","Pakistan":"باكستان","Israel":"إسرائيل","France":"فرنسا",
    "Syria":"سوريا","Kuwait":"الكويت","Qatar":"قطر","United Arab Emirates":"الإمارات","Bangladesh":"بنغلاديش",
    "Laos":"لاوس","Cambodia":"كمبوديا","Brunei":"بروناي","Sudan":"السودان","Palestine":"فلسطين","Somalia":"الصومال",
    "Serbia":"صربيا","Gabon":"الجابون","Mexico":"المكسيك","Cuba":"كوبا","Iran":"إيران","Bolivia":"بوليفيا",
    "Argentina":"الأرجنتين","Angola":"أنغولا","Taiwan":"تايوان","Mongolia":"منغوليا","Bahrain":"البحرين",
    "Iraq":"العراق","Maldives":"المالديف","Romania":"رومانيا","Malawi":"مالاوي","East Timor":"تيمور الشرقية",
    "Trinidad and Tobago":"ترينيداد","Turkey":"تركيا","Greece":"اليونان","India":"الهند","Spain":"إسبانيا",
    "Brazil":"البرازيل","Yemen":"اليمن","Tunisia":"تونس","Algeria":"الجزائر","Morocco":"المغرب","Chad":"تشاد",
    "Niger":"النيجر","Ethiopia":"إثيوبيا","Kenya":"كينيا","Nigeria":"نيجيريا","South Africa":"جنوب أفريقيا",
    "Russia":"روسيا","China":"الصين","Japan":"اليابان","South Korea":"كوريا الجنوبية","United Kingdom":"بريطانيا",
    "Canada":"كندا","Australia":"أستراليا","Indonesia":"إندونيسيا","Malaysia":"ماليزيا","Philippines":"الفلبين",
    "Thailand":"تايلاند","Vietnam":"فيتنام","Colombia":"كولومبيا","Peru":"بيرو","Chile":"تشيلي",
    "Venezuela":"فنزويلا","Ecuador":"الإكوادور","Uruguay":"أوروغواي","Paraguay":"باراغواي","Portugal":"البرتغال",
    "Netherlands":"هولندا","Belgium":"بلجيكا","Switzerland":"سويسرا","Austria":"النمسا","Poland":"بولندا",
    "Sweden":"السويد","Norway":"النرويج","Denmark":"الدنمارك","Finland":"فنلندا","Ukraine":"أوكرانيا",
    "Georgia":"جورجيا","Armenia":"أرمينيا","Azerbaijan":"أذربيجان","Kazakhstan":"كازاخستان","Uzbekistan":"أوزبكستان",
    "Afghanistan":"أفغانستان","Oman":"عمان","Lebanon":"لبنان","Cyprus":"قبرص","Malta":"مالطا","Croatia":"كرواتيا",
    "Hungary":"المجر","Bulgaria":"بلغاريا","Albania":"ألبانيا","Ireland":"أيرلندا","Iceland":"آيسلندا","Sicily":"صقلية","Benghazi":"بنغازي","Southern District":"الحي الجنوبي","Port Sudan":"بورتسودان","Al Karak":"الكرك","Kufra":"الكفرة","Tripoli":"طرابلس","Cairo":"القاهرة"
  };
  function arName(n) { return AR[n] || n || ""; }
  var CODE = { "Egypt":"eg","Italy":"it","Germany":"de","United States":"us","Saudi Arabia":"sa","Libya":"ly","Jordan":"jo",
    "Nepal":"np","Pakistan":"pk","Israel":"il","France":"fr","Syria":"sy","Kuwait":"kw","Qatar":"qa","United Arab Emirates":"ae",
    "Bangladesh":"bd","Laos":"la","Cambodia":"kh","Brunei":"bn","Sudan":"sd","Palestine":"ps","Somalia":"so","Serbia":"rs",
    "Gabon":"ga","Mexico":"mx","Cuba":"cu","Iran":"ir","Bolivia":"bo","Argentina":"ar","Angola":"ao","Taiwan":"tw",
    "Mongolia":"mn","Bahrain":"bh","Iraq":"iq","Maldives":"mv","Romania":"ro","Malawi":"mw","East Timor":"tl","Turkey":"tr",
    "Greece":"gr","India":"in","Spain":"es","Brazil":"br","Yemen":"ye","Tunisia":"tn","Algeria":"dz","Morocco":"ma",
    "Russia":"ru","China":"cn","Japan":"jp","United Kingdom":"gb","Canada":"ca","Australia":"au","Indonesia":"id",
    "Malaysia":"my","Philippines":"ph","Thailand":"th","Vietnam":"vn","Colombia":"co","Peru":"pe","Chile":"cl",
    "Venezuela":"ve","Ecuador":"ec","Uruguay":"uy","Paraguay":"py","Portugal":"pt","Netherlands":"nl","Belgium":"be",
    "Switzerland":"ch","Austria":"at","Poland":"pl","Sweden":"se","Norway":"no","Denmark":"dk","Finland":"fi",
    "Ukraine":"ua","Georgia":"ge","Armenia":"am","Azerbaijan":"az","Kazakhstan":"kz","Uzbekistan":"uz","Afghanistan":"af",
    "Oman":"om","Lebanon":"lb","Cyprus":"cy","Malta":"mt","Croatia":"hr","Hungary":"hu","Bulgaria":"bg","Albania":"al",
    "Ireland":"ie","Iceland":"is" };
  function codeFor(n) { return CODE[n] || ""; }



  var TAXN = { Employee: "الدخل", Manager: "المدير", Market: "السوق" };
  var REGN = { Autocracy: "أوتوقراطية", Provisional: "مؤقتة", Federation: "فيدرالية", Democracy: "ديمقراطية" };
  function label(o) {
    var T = o.target || "";
    if (!T) {
      if (o.type === "aid") return "تحويل " + o.amount + " لدولة";
      if (o.type === "war") return "إعلان حرب";
      if (o.type === "peace") return "سلام";
      if (o.type === "pact") return "اتفاقية دفاع";
      if (o.type === "pact_break") return "كسر اتفاقية دفاع";
      if (o.type === "army") return "دعم وحدة كجيش دولة";
      if (o.type === "enemy") return "تحديد عدو";
    }
    switch (o.type) {
      case "war": return "إعلان حرب على " + arName(T);
      case "peace": return "سلام مع " + arName(T);
      case "pact": return "اتفاقية دفاع مع " + arName(T);
      case "pact_break": return "كسر اتفاقية الدفاع مع " + arName(T);
      case "aid": return "تحويل " + o.amount + " ل" + arName(T);
      case "buy": return "شراء " + arName(o.region) + " من " + arName(T) + " بـ " + o.amount;
      case "buy_out": return arName(T) + " بتشتري " + arName(o.region) + " بـ " + o.amount;
      case "army": return "دعم " + T + " كجيش دولة";
      case "tax": return "ضريبة " + (TAXN[T] || T) + " ← " + o.amount;
      case "cosmetic": return T.indexOf("Discord") >= 0 ? "لينك ديسكورد" : (T.indexOf("welcome") >= 0 ? "مقال ترحيب" : "لون الدولة ← " + T);
      case "liberate": return "تحرير " + arName(o.region);
      case "impeach": return "عزل الرئيس";
      case "revoke": return "سحب وضع جيش الدولة من " + T;
      case "regime": return "نوع الحكم ← " + (REGN[T] || T);
      case "election": return "بدء انتخابات رئاسة";
      case "enemy": return "تحديد " + arName(T) + " كعدو";
      case "enemy_off": return "رفع صفة العدو";
      default: return o.body;
    }
  }


  /* causal chain per law type: what the mechanic allows, what it sets up next,
     and the cap the game puts on it. steps = [label, text] */
  var CHAIN = {
    war: { steps: [["القرار", "٢٤ ساعة تصويت وأغلبية ٥٠٪ من الكونجرس"], ["التنفيذ", "فتح معركة على إقليم حدودي — أول راوند بيحدد مين هيهجم"], ["النتيجة", "الأقاليم بتتنقل، والمحتل بيقابل مقاومة"]],
      cap: "مش قرار رئيس لوحده — من غير تصويت الكونجرس الحرب مش بتبدأ." },
    peace: { steps: [["القرار", "إغلاق جبهة قايمة"], ["اللي بتفتحه", "جنود وفلوس بتتفضى من الجبهة دي"], ["بعدها", "إعادة توجيه للجبهة التانية أو للاقتصاد"]],
      cap: "السلام بيقفل جبهة واحدة، مش بيمنع فتح غيرها." },
    pact: { steps: [["الميكانيكا", "بونص ١٠٪ في المعارك للطرفين"], ["الأثر", "الدولة بتبقى جوه دايرة حلف"], ["بعدها", "الحلف بيتجرّ لجبهات بعض — حرب بلوك"]],
      cap: "الاتفاقية بتدي بونص، مش جيش — مش هتحارب بدالك." },
    pact_break: { steps: [["الميكانيكا", "بونص الدفاع ١٠٪ بيروح"], ["الأثر", "الدولة بقت مكشوفة ومفيهاش ضامن"], ["السابقة", "كسر الميثاق سبق الحرب: بعد 5 أيام في حالة الأردن، وبعد 23 ساعة في حالة هولندا"]],
      cap: "كسر الميثاق مش إعلان حرب، بس بيشيل الضامن قبلها." },
    aid: { steps: [["الميكانيكا", "خزينة الدولة A → خزينة الدولة B، بضريبة ٥٠٪ جوه التحالف و١٠٠٪ بره"], ["اللي بتفتحه", "المستلم يقدر يدفع أوامر عسكرية ومرتزقة، واللعبة بتسمح لدولة تموّل ثورة في إقليم محتل (حدث financedRevolt فيه financingCountryId)"], ["اللي الداتا بتقوله", "من آخر ٥٠٠ تحويل: ١٣٪ من الدول المستلمة أعلنت حرب خلال أسبوع، مقابل ٣١٪ معدل عام — يعني الفلوس دعم ونفوذ أكتر منها تمويل هجوم"]],
      cap: "الفلوس مش بتشتري جيش فورًا: التحويل بيدّي سيولة، والقرار العسكري بعده محتاج تصويت تاني." },
    buy: { steps: [["الميكانيكا", "نقل ملكية إقليم بالفلوس بدل الحرب"], ["الأثر", "الإقليم بيبقى نقطة انطلاق على الحدود"], ["بعدها", "الحرب على جيران الإقليم بتبقى أقرب لوجستيًا"]],
      cap: "الشراء بيعمل إقليم حدودي، مش بيدّي جيش." },
    buy_out: { steps: [["الميكانيكا", "إقليم بيتنقل منك بالفلوس"], ["الأثر", "خزينة بتزيد وأرض بتقل"], ["بعدها", "الدولة اللي اشترت بتقرب منك"]],
      cap: "الأرض بتتنقل مرة واحدة — مش إيجار." },
    enemy: { steps: [["الميكانيكا", "+١٠٪ ضرر ضد الدولة دي"], ["التكلفة", "٣ صيانة في اليوم"], ["بعدها", "إعلان حرب على نفس الدولة"]],
      cap: "تحديد العدو بيدّي بونص، مش بيفتح حرب لوحده." },
    army: { steps: [["الميكانيكا", "وحدة عسكرية بتاخد وضع جيش الدولة"], ["الأثر", "الوحدة بتبقى تحت أمرة الدولة وأولوياتها"], ["بعدها", "قدرة عسكرية داخلية أعلى من غير حرب"]],
      cap: "ده تنظيم داخلي — مش قوة جديدة." },
    tax: { steps: [["الميكانيكا", "نسبة الضريبة بتتغير (سقف ٤٥٪)"], ["الأثر", "دخل الدولة اليومي بيتغير فورًا"], ["بعدها", "رفع الضريبة = تمويل حرب وتحويلات؛ خفضها = شراء شعبية"]],
      cap: "السقف ٤٥٪ — من غير سقف كان ممكن تموّل أي حاجة." },
    regime: { steps: [["الميكانيكا", "نوع الحكم بيتغير"], ["الأثر", "صلاحيات الرئيس والكونجرس بتتغير"], ["بعدها", "أوتوقراطية = قرارات أسرع وأقل تفاوض"]],
      cap: "تغيير النظام بيغيّر الشكل، مش بيرفع سقف الموارد." },
    election: { steps: [["الميكانيكا", "فتح انتخابات رئاسة"], ["الأثر", "ترتيب جديد للسلطة"], ["بعدها", "قرارات كبيرة بتتأجل لبعد الاستقرار"]],
      cap: "الانتخابات بتغيّر مين بيقرر، مش بتغيّر الموارد." },
    alliance: { steps: [["الميكانيكا", "تحالف بيتكوّن أو بيتفك (٢٠ + ١ صيانة)"], ["الأثر", "كتلة دول بتتحرك مع بعض"], ["بعدها", "حرب على عضو = حرب على الكتلة"]],
      cap: "التحالف مش بيدّي جيش مشترك أوتوماتيك." },
    liberate: { steps: [["الميكانيكا", "تحرير إقليم محتل — بيرجّعه لصاحبه الأصلي"], ["الأثر", "الأرض بتخرج من يد المحتل من غير حرب جديدة"], ["بعدها", "المحتل بيحاول ياخدها تاني"]],
      cap: "التحرير بيفك احتلال، مش بيدّي الأرض ليك." },
    impeach: { steps: [["الميكانيكا", "عزل الرئيس — تصويت كونجرس"], ["الأثر", "السلطة بتتنقل لنائب الرئيس"], ["بعدها", "إعادة ترتيب كاملة للوزرا"]],
      cap: "العزل محتاج أغلبية، ومش بيلغي القوانين اللي عدّت." },
    revoke: { steps: [["الميكانيكا", "سحب وضع جيش الدولة من وحدة"], ["الأثر", "الوحدة بتفقد وضعها الرسمي"], ["بعدها", "إعادة ترتيب القوة العسكرية الداخلية"]],
      cap: "سحب الوضع مش بيدمّر الوحدة." },
    cosmetic: { steps: [["الميكانيكا", "لون الدولة على الخريطة"], ["الأثر", "مفيش"], ["بعدها", "مفيش"]],
      cap: "قانون شكلي بالكامل." },
    other: { steps: [], cap: "" }
  };


  var BLOCS = null;
  function setBlocs(d, me) { BLOCS = d ? { d: d, me: me } : null; }
  function tagBloc(L) {
    if (!BLOCS || !L.target) return L;
    var d = BLOCS.d, id = d.nameToId[L.target], a = id && d.countryBloc[id];
    if (!a) return L;
    var own = d.countryBloc[BLOCS.me] || "";
    var hostile = (d.hostileOf[BLOCS.me] || []);
    L.bloc = a === own ? "own" : (hostile.indexOf(a) >= 0 ? "hostile" : "other");
    L.blocName = d.names[a] || "";
    return L;
  }


  function baseRates(snap) {
    var t = {};
    Object.keys(snap.countries || {}).forEach(function (cid) {
      (snap.countries[cid].laws || []).forEach(function (row) {
        var L = parseLaw(row);
        if (L.status !== "Accepted" && L.status !== "Rejected") return;
        var k = L.type; if (!t[k]) t[k] = { ok: 0, no: 0 };
        if (L.status === "Accepted") t[k].ok++; else t[k].no++;
      });
    });
    return t;
  }

  function fmtAge(d) {
    if (d < 1 / 24) return Math.round(d * 1440) + " دقيقة";
    if (d < 1) return Math.round(d * 24) + " ساعة";
    return Math.round(d) + " يوم";
  }

  function count(arr, fn) { var n = 0; for (var i = 0; i < arr.length; i++) if (fn(arr[i])) n++; return n; }

  function topBy(arr, key) {
    var m = {};
    arr.forEach(function (x) { var k = x[key]; if (k) m[k] = (m[k] || 0) + 1; });
    var best = "", n = 0;
    Object.keys(m).forEach(function (k) { if (m[k] > n) { n = m[k]; best = k; } });
    return { name: best, n: n };
  }

  /* the whole read */
  function analyze(country, lawsRaw, opts) {
    opts = opts || {};
    var windowDays = opts.windowDays || 10;
    country = arName(country);
    var laws = lawsRaw.map(parseLaw).map(tagBloc);
    var recent = laws.filter(function (x) { return x.ageDays <= windowDays; });
    var passed = count(recent, function (x) { return x.status === "Accepted"; });
    var failed = count(recent, function (x) { return x.status === "Rejected"; });
    var open = recent.filter(function (x) { return x.status === "voting"; });

    // the read is about now: score the last 4 days, and fall back to the full window when thin
    var nowLaws = recent.filter(function (x) { return x.ageDays <= 4; });
    if (nowLaws.length < 3) nowLaws = recent;

    // score each axis, recency-weighted (newer laws count more)
    var score = {};
    nowLaws.forEach(function (x) {
      var t = TYPE[x.type] || TYPE.other;
      if (!t.w || t.axis === "none") return;
      var w = t.w * (1 + Math.max(0, (windowDays - x.ageDays) / windowDays) * 0.6);
      if (x.status === "Rejected") w *= 0.45;
      if (x.status === "Error") w *= 0.6;
      score[t.axis] = (score[t.axis] || 0) + w;
    });

    var axes = Object.keys(score).sort(function (a, b) { return score[b] - score[a]; });
    var lead = axes[0] || "none";
    var total = axes.reduce(function (s, a) { return s + Math.abs(score[a]); }, 0) || 1;
    var share = Math.round(Math.abs(score[lead] || 0) / total * 100);

    // the second axis matters: a government that both fights and pays is not one-directional
    var second = axes[1] || "";
    var contested = second && Math.abs(score[second]) / Math.abs(score[lead] || 1) > 0.65;

    var warTargets = topBy(recent.filter(function (x) { return x.type === "war" || x.type === "enemy"; }), "target");
    var allTargets = topBy(recent.filter(function (x) { return x.type !== "cosmetic" && x.type !== "tax" && x.type !== "election" && x.target; }), "target");
    var aidTargets = topBy(recent.filter(function (x) { return x.type === "aid"; }), "target");
    var buyTargets = topBy(recent.filter(function (x) { return x.type === "buy" || x.type === "buy_out"; }), "target");

    var warLaws = nowLaws.filter(function (x) { return x.type === "war" || x.type === "enemy"; });
    var breaks = nowLaws.filter(function (x) { return x.type === "pact_break"; });
    var aidLaws = nowLaws.filter(function (x) { return x.type === "aid"; });
    var buyLaws = nowLaws.filter(function (x) { return x.type === "buy" || x.type === "buy_out"; });
    var pactLaws = nowLaws.filter(function (x) { return x.type === "pact"; });
    var peaceLaws = nowLaws.filter(function (x) { return x.type === "peace" || x.type === "enemy_off"; });

    function names(list) {
      var seen = {}, out = [];
      list.forEach(function (x) { if (x.target && !seen[x.target]) { seen[x.target] = 1; out.push(arName(x.target)); } });
      return out;
    }
    function times(n) { return n === 1 ? "مرة واحدة" : n + " مرات"; }

    var weak = share < 22;
    var headline = "", sub = "";
    if (weak) {
      headline = "مفيش اتجاه واحد واضح لـ" + country;
      sub = "القوانين الأخيرة متوزعة على أكتر من محور، ومفيش محور غلب. أي قراءة هنا هتكون تخمين، فمش بنقدّمها.";
    } else if (lead === "war" && warLaws.length) {
      headline = country + " داخلة على " + arName(warTargets.name || "حد") + " — تصعيد مش تفاوض";
      sub = "قوانين تجهيز جبهة (" + warLaws.length + ") في آخر أيام، أهمها مع " + arName(warTargets.name || "دولة") +
        " (إعلان حرب أو تحديد عدو). التصويت على الحرب ٢٤ ساعة وأغلبية ٥٠٪.";
    } else if (lead === "realign" && breaks.length >= 2) {
      headline = country + " بتفك ارتباطاتها — " + (breaks.length === 2 ? "اتفاقيتين" : breaks.length + " اتفاقيات") + " دفاع اتكسرت";
      sub = "كسر الاتفاقيات مع " + names(breaks).slice(0, 4).join("، ") + " في آخر أيام. الالتزام الدفاعي والبونص بيروحوا، ومفيش في السجل ما يقول إن حرب بعدها لازم تحصل.";
    } else if (lead === "expand" && buyLaws.length) {
      headline = country + " بتوسّع بالفلوس مش بالحرب";
      sub = "قوانين شراء إقليم (" + buyLaws.length + ")" + (aidTargets.n >= 2 ? "، مع تحويلات مالية متكررة ل" + arName(aidTargets.name) : "") + " — نفس الهدف بتمن أقل من حرب.";
    } else if (lead === "support" && aidLaws.length >= 2) {
      headline = country + " بتحرق خزينتها على حلفا";
      sub = "تحويلات مالية (" + aidLaws.length + ") في آخر أيام" + (aidTargets.n >= 2 ? "، أكترها ل" + arName(aidTargets.name) : "، لـ" + names(aidLaws).length + " دول مختلفة") + ". الفلوس دي بتخرج من الخزينة ومش بترجع.";
    } else if (lead === "pact" && pactLaws.length >= 2) {
      headline = country + " بتوسّع دايرة الحلف";
      sub = "اتفاقيات دفاع (" + pactLaws.length + ") في آخر أيام — بتجيب ضامنين قبل أي مواجهة.";
    } else if (lead === "calm" && peaceLaws.length) {
      headline = country + " بتقفل الجبهات";
      sub = "قوانين سلام (" + peaceLaws.length + ") في آخر أيام — بتفضّي جنود وفلوس لحاجة تانية.";
    } else if (lead === "fiscal") {
      headline = country + " بتظبط الضرايب";
      sub = "حركة مالية داخلية أكتر منها حركة خارجية. سقف الضريبة في اللعبة ٤٥٪.";
    } else if (lead === "regime") {
      headline = country + " بتعيد ترتيب الحكم";
      sub = "تغيير نظام أو انتخابات — قرارات سياسية قبل أي حركة على الخريطة.";
    } else {
      headline = country + " بتحرك على أكتر من محور";
      sub = "مفيش محور واحد غالب. " + (AXIS[lead] ? AXIS[lead].ar : "") + " هو الأقوى بس مش بفارق كبير.";
    }
    if (!weak && contested && AXIS[second] && lead !== "war") sub += " في نفس الوقت فيه اتجاه تاني قوي: " + AXIS[second].ar + ".";

    // predictions, each with its evidence and a confidence that comes from the count
    var preds = [];
    open.forEach(function (x) {
      var t = TYPE[x.type] || TYPE.other;
      preds.push({
        kind: "open",
        title: t.ar + (x.target ? " مع " + arName(x.target) : "") + " — تصويت مفتوح",
        body: "باقي " + (x.remaining || "؟") + ". " + (x.status === "voting" ? "لو عدّى: " : "") + t.sig,
        conf: "مؤكد إنه مطروح",
        why: "قانون رقم " + x.id.slice(-6) + " · " + x.votesFor + " مؤيد لحد دلوقتي"
      });
    });

    // precedent: does breaking a pact here lead to war on the same country?
    var precedents = 0, precExample = null;
    for (var i = 0; i < laws.length; i++) {
      if (laws[i].type !== "pact_break") continue;
      for (var j = i - 1; j >= Math.max(0, i - 3); j--) {
        if (laws[j].type === "war" && laws[j].target === laws[i].target) {
          precedents++;
          if (!precExample) precExample = { target: laws[i].target, days: laws[i].age };
          break;
        }
      }
    }
    var breaks = nowLaws.filter(function (x) { return x.type === "pact_break"; });
    if (breaks.length && precedents >= 2) {
      preds.push({
        kind: "chain",
        title: "بعد كسر الميثاق: حرب على نفس البلد",
        body: "آخر مرة كسرت " + country + " ميثاق مع دولة، أعلنت عليها حرب بعد " + precExample.days + " — " + arName(precExample.target) + ". آخر كسر: " + arName(breaks[0].target) + " (" + breaks[0].age + ").",
        conf: precedents === 1 ? "حالة واحدة موثّقة — مش نمط" : precedents + " حالات موثّقة",
        why: "التسلسل: كسر اتفاقية ← إعلان حرب على نفس الدولة"
      });
    }

    if (aidTargets.n >= 2) {
      preds.push({
        kind: "repeat",
        title: "تحويل مالي تاني ل" + arName(aidTargets.name),
        body: "التحويلات بتتكرر على نفس الدولة (" + aidTargets.n + " مرات في " + windowDays + " أيام). النمط ده بيستمر عادةً لحد ما الهدف يتغير.",
        conf: aidTargets.n + " مرات",
        why: "كل التحويلات الأخيرة على نفس الوجهة"
      });
    }
    if (buyTargets.n >= 2 && buyTargets.name) {
      preds.push({
        kind: "repeat",
        title: "شراء إقليم تاني من " + arName(buyTargets.name),
        body: "شراء الأقاليم بالفلوس بقى نمط متكرر مع " + arName(buyTargets.name) + " (" + buyTargets.n + " مرات).",
        conf: buyTargets.n + " مرات",
        why: "قوانين شراء إقليم متكررة على نفس الدولة"
      });
    }
    if (!preds.length) {
      preds.push({
        kind: "none",
        title: "الداتا مش كفاية لتوقّع",
        body: "مفيش تصويت مفتوح، ولا نمط متكرر في آخر " + windowDays + " أيام. أي توقّع هنا هيبقى تخمين مش قراءة.",
        conf: "لا شيء",
        why: ""
      });
    }

    var blocSummary = null;
    if (BLOCS) {
      var d = BLOCS.d, own = d.countryBloc[BLOCS.me] || "";
      var hostileNames = (d.hostileOf[BLOCS.me] || []).map(function (a) { return d.names[a] || a; });
      blocSummary = {
        own: own ? (d.names[own] || own) : "",
        ownCount: own && d.alliances[own] ? d.alliances[own].members.length : 0,
        hostile: hostileNames,
        aidOwn: count(nowLaws, function (x) { return x.type === "aid" && x.bloc === "own"; }),
        aidHostile: count(nowLaws, function (x) { return x.type === "aid" && x.bloc === "hostile"; }),
        pactOwn: count(nowLaws, function (x) { return x.type === "pact" && x.bloc === "own"; })
      };
    }

    var behaviour = {
      laws: nowLaws.length,
      aid: aidLaws.length,
      pact: pactLaws.length,
      breaks: breaks.length,
      breakTargets: laws.filter(function (x) { return x.type === "pact_break"; }).map(function (b) { return b.target; }),
      wars: warLaws.length,
      peace: peaceLaws.length,
      precedents: precedents,
      precExample: precExample ? { target: precExample.target, days: precExample.days } : null
    };

    return {
      behaviour: behaviour,
      blocSummary: blocSummary,
      country: country,
      laws: laws,
      recent: recent,
      windowDays: windowDays,
      read: { headline: headline, sub: sub, axis: lead, share: share, color: (AXIS[lead] || AXIS.none).color, stop: (AXIS[lead] || AXIS.none).stop, contested: !!contested, second: second ? AXIS[second].ar : "" },
      stats: {
        total: recent.length,
        passed: passed,
        failed: failed,
        open: open.length,
        passRate: passed + failed ? Math.round(passed / (passed + failed) * 100) : null,
        topTarget: allTargets
      },
      predictions: preds
    };
  }

  var api = { baseRates: baseRates, setBlocs: setBlocs, label: label, CHAIN: CHAIN, codeFor: codeFor, parseLaw: parseLaw, arName: arName, analyze: analyze, TYPE: TYPE, AXIS: AXIS, ageDays: ageDays, fmtAge: fmtAge };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MIQSAD = api;
})(typeof window !== "undefined" ? window : this);
