/*
 * الإصدار ١٦٫٤: قوالب الأذكار والفتاوى، وقراءة ملف الأذكار، وحفظ الملفات.
 * - قالب الأذكار ملف txt واحد بثلاثة أقسام: [بعد الصلاة] [الصباح] [المساء]، وكل سطر ذكرٌ: النص | العدد | المصدر | الصلوات
 * - الحفظ: داخل تطبيق أندرويد عبر الجسر AndroidClock.saveFile (إلى مجلد التنزيلات)، وفي المتصفح برابط تنزيل.
 * مكتوب بصيغة ES5 ليعمل على متصفحات التلفاز القديمة.
 */
(function (root) {
  var SECTIONS = [
    { key: "after", title: "بعد الصلاة", re: /بعد\s*(ال)?صلا[ةه]|after/i },
    { key: "morning", title: "الصباح", re: /صباح|morning/i },
    { key: "evening", title: "المساء", re: /مساء|evening/i }
  ];
  // عدد آيات كل سورة (رواية حفص، ٦٢٣٦ آية) للتحقق من رقم الآية دون تحميل المصحف
  var AYAHS = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
  var PRAYERS = ["الفجر", "الظهر", "الجمعة", "العصر", "المغرب", "العشاء"];

  function enNum(s) { return String(s || "").replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }).replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); }); }

  var HEAD = [
    "# قالب أذكار ساعة المسجد",
    "# ————————————————————————————————",
    "# طريقة الاستخدام:",
    "#  ١. عدّل الأذكار في هذا الملف (بالمفكرة في الحاسوب أو أي محرر نصوص في الجوال) واحفظه بترميز UTF-8.",
    "#  ٢. ارفعه من: الإعدادات ← «الأذكار والإعلانات» ← «رفع ملف الأذكار»، أو من «التحكم من الجوال» ← «الأذكار والفتاوى من ملف».",
    "#  ٣. تظهر معاينة بعدد الأذكار في كل قسم وأي سطر فيه خطأ، ثم تختار «استبدال» أو «إضافة».",
    "#",
    "# القواعد:",
    "#  - الملف ثلاثة أقسام، يبدأ كل قسم بعنوانه بين قوسين: [بعد الصلاة] و[الصباح] و[المساء]. القسم المحذوف لا يتغيّر.",
    "#  - كل سطر ذكرٌ واحد بالصيغة:   النص | العدد | المصدر | الصلوات",
    "#  - العدد اختياري (فارغ = مرة). ويمكن عددان مثل ١/٣ = مرة بعد كل صلاة، وثلاثاً بعد الفجر والمغرب.",
    "#  - المصدر اختياري، ويظهر أسفل الذكر.",
    "#  - الصلوات اختيارية (لقسم بعد الصلاة): مثل «الفجر، المغرب» = لا يظهر إلا بعدهما.",
    "#  - الآيات والسور تُكتب برقمها لتظهر بالرسم العثماني من المصحف: @2:255 لآية الكرسي، و@112 لسورة الإخلاص كاملة.",
    "#  - الأسطر التي تبدأ بـ # تعليقات لا تظهر، والأسطر الفارغة تُترك.",
    "# ————————————————————————————————"
  ].join("\n");

  // نص القالب من القوائم الحالية (أو الافتراضية)
  function adhkarText(lists) {
    var D = root.CLOCK_ADHKAR || {}, L = lists || {};
    var out = [HEAD, ""];
    SECTIONS.forEach(function (s) {
      var l = L[s.key] && L[s.key].length ? L[s.key] : (D[s.key] || []);
      out.push("[" + s.title + "]");
      l.forEach(function (x) { out.push(String(x).replace(/\s*\n\s*/g, " ").trim()); });
      out.push("");
    });
    return out.join("\n");
  }
  function listsFromSettings(S) {
    S = S || {};
    return { after: S.adhkarAfterList || [], morning: S.adhkarMorningList || [], evening: S.adhkarEveningList || [] };
  }

  // يفحص سطراً واحداً ويعيد سبب الخطأ أو ""
  function checkLine(line) {
    var f = String(line).split("|").map(function (x) { return x.trim(); });
    if (!f[0]) return "النص فارغ قبل العلامة |";
    if (f.length > 4) return "علامات | أكثر من ثلاث";
    if (/^[@＠]/.test(f[0])) {
      var q = /^@\s*(\d{1,3})(?:\s*:\s*(\d{1,3}))?$/.exec(enNum(f[0]).replace("＠", "@"));
      if (!q) return "رقم الآية غير مفهوم (مثل @2:255 أو @112)";
      if (+q[1] < 1 || +q[1] > 114) return "رقم السورة بين ١ و١١٤";
      if (q[2] && (+q[2] < 1 || +q[2] > AYAHS[+q[1] - 1])) return "لا توجد آية بهذا الرقم في السورة (آياتها " + arNum(AYAHS[+q[1] - 1]) + ")";
    }
    var c = enNum(f[1] || "").replace(/\s+/g, "");
    if (c && !/^\d{1,4}([\/،,]\d{1,4})?$/.test(c)) return "العدد يُكتب أرقاماً (مثل ٣ أو ١/٣)";
    if (f[3]) {
      var bad = f[3].split(/[،,\s]+/).filter(function (w) { return w && w !== "و" && PRAYERS.indexOf(w.replace(/^و/, "")) < 0; });
      if (bad.length) return "صلاة غير معروفة: «" + bad[0] + "»";
    }
    return "";
  }
  function cleanLine(line) {
    var f = String(line).split("|").map(function (x) { return x.trim(); });
    if (f[3]) f[3] = f[3].split(/[،,\s]+/).filter(Boolean).map(function (w) { return PRAYERS.indexOf(w) >= 0 ? w : w.replace(/^و/, ""); }).join("، ");
    while (f.length > 1 && !f[f.length - 1]) f.pop();
    return f[0] + f.slice(1).map(function (x) { return x ? " | " + x : " |"; }).join("");
  }

  // يقرأ ملف الأذكار. fallback: القسم الذي تذهب إليه الأسطر قبل أي عنوان (إن لم يكن في الملف عناوين)
  function parseAdhkarFile(text, fallback) {
    var res = { after: null, morning: null, evening: null, errors: [], found: [], lines: 0 };
    var cur = fallback || null, unknownHead = false;
    String(text || "").replace(/^\uFEFF/, "").split(/\r?\n/).forEach(function (raw, n) {
      var line = raw.replace(/[\u200e\u200f\u202a-\u202e]/g, "").trim();
      if (!line || /^#/.test(line)) return;
      var h = /^[\[【(«]\s*([^\]】)»]+?)\s*[\]】)»]$/.exec(line) || /^={2,}\s*(.+?)\s*={2,}$/.exec(line);
      if (h && h[1].indexOf("|") < 0) {
        var sec = null;
        SECTIONS.forEach(function (s) { if (!sec && s.re.test(h[1])) sec = s.key; });
        if (sec) { cur = sec; unknownHead = false; if (!res[sec]) { res[sec] = []; res.found.push(sec); } }
        else { cur = null; unknownHead = true; res.errors.push({ line: n + 1, text: line, msg: "عنوان قسم غير معروف، اكتب [بعد الصلاة] أو [الصباح] أو [المساء]" }); }
        return;
      }
      if (!cur) { if (!unknownHead) res.errors.push({ line: n + 1, text: line, msg: "سطر قبل عنوان القسم، أضف [بعد الصلاة] أو [الصباح] أو [المساء] قبله" }); return; }
      var e = checkLine(line);
      if (e) { res.errors.push({ line: n + 1, text: line, msg: e }); return; }
      if (!res[cur]) { res[cur] = []; res.found.push(cur); }
      res[cur].push(cleanLine(line)); res.lines++;
    });
    return res;
  }

  // دمج نتيجة الملف مع القوائم الحالية: replace يستبدل الأقسام الموجودة في الملف، append يضيف إلى آخرها
  function applyAdhkar(S, parsed, mode) {
    var D = root.CLOCK_ADHKAR || {}, map = { after: "adhkarAfterList", morning: "adhkarMorningList", evening: "adhkarEveningList" };
    var changed = [];
    SECTIONS.forEach(function (s) {
      var l = parsed[s.key]; if (!l || !l.length) return;
      var k = map[s.key], base = S[k] && S[k].length ? S[k] : (D[s.key] || []);
      var next = mode === "append" ? base.concat(l.filter(function (x) { return base.indexOf(x) < 0; })) : l.slice();
      S[k] = next.join("\n") === (D[s.key] || []).join("\n") ? [] : next;
      changed.push(s.key);
    });
    return changed;
  }

  function summary(parsed) {
    return SECTIONS.filter(function (s) { return parsed[s.key] && parsed[s.key].length; })
      .map(function (s) { return s.title + ": " + arNum(parsed[s.key].length); }).join("، ");
  }
  function arNum(n) { return String(n).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; }); }

  var FATWA_TEMPLATE = [
    "# نموذج ملف الفتاوى لساعة المسجد",
    "# ————————————————————————————————",
    "# طريقة الاستخدام:",
    "#  ١. انسخ هذا الملف وسمِّه مثلاً fatwas.txt، واحفظه بترميز UTF-8 (الافتراضي في المفكرة وفي الجوال).",
    "#  ٢. اكتب كل فتوى بالصيغة أدناه، وافصل بين الفتاوى بسطر فيه ثلاث شرطات ---",
    "#  ٣. ارفعه من: الإعدادات ← «الأذكار والإعلانات» ← «اختيار ملف الفتاوى»، أو من «التحكم من الجوال» ← «الأذكار والفتاوى من ملف».",
    "#     (أو ضعه في مجلد data باسم fatwas.txt عند تشغيل الساعة من الخادم server.js)",
    "#",
    "# القواعد:",
    "#  - السطر الذي يبدأ بـ «س:» هو السؤال، و«ج:» هو الجواب. ويُقبل أيضاً «السؤال:» و«الجواب:».",
    "#  - يمكن أن يمتد الجواب على عدة أسطر وفقرات، ويُقسَّم على الشاشة صفحاتٍ تلقائياً إن طال.",
    "#  - «المصدر:» اختياري: اسم المفتي أو الجهة أو رقم الفتوى، ويظهر أسفل الجواب.",
    "#  - «العنوان:» اختياري: عنوان قصير يظهر فوق السؤال (مثل: الصيام، الزكاة).",
    "#  - الأسطر التي تبدأ بـ # تعليقات لا تظهر.",
    "#  - انقل الفتاوى بنصّها من مصدرها المعتمد، وتجنّب الاختصار المخلّ.",
    "# ————————————————————————————————",
    "",
    "العنوان: (موضوع الفتوى، اختياري)",
    "س: اكتب نص السؤال الأول هنا.",
    "ج: اكتب نص الجواب هنا.",
    "ويمكن أن يستمر الجواب في سطر أو فقرة ثانية.",
    "المصدر: (اسم المفتي أو الجهة ورقم الفتوى، اختياري)",
    "---",
    "س: اكتب نص السؤال الثاني هنا.",
    "ج: اكتب نص الجواب هنا.",
    "المصدر: (اختياري)",
    "---",
    ""
  ].join("\n");

  // الفتاوى إلى نص بالقالب نفسه (لتنزيل الموجود وتعديله)
  function fatwasText(list) {
    if (!list || !list.length) return FATWA_TEMPLATE;
    var out = [FATWA_TEMPLATE.split("\n# ————————————————————————————————\n")[0] + "\n# ————————————————————————————————", ""];
    list.forEach(function (f) {
      if (f.title) out.push("العنوان: " + f.title);
      out.push("س: " + f.q); out.push("ج: " + String(f.a).replace(/\n+/g, "\n\n")); // السطر الفارغ يحفظ الفقرة
      if (f.src) out.push("المصدر: " + f.src);
      out.push("---");
    });
    return out.join("\n") + "\n";
  }
  function isFatwa(f) {
    if (!f || !f.q || !f.a || /^اكتب نص السؤال/.test(f.q)) return false;
    // عبارات النموذج بين قوسين («(اختياري)») لا تظهر عنواناً أو مصدراً إن لم تُستبدل
    if (/^\(.*اختياري\)$/.test(f.title || "")) f.title = "";
    if (/^\(.*اختياري\)$/.test(f.src || "")) f.src = "";
    return true;
  }
  function applyFatwas(S, list, mode) {
    list = (list || []).filter(isFatwa);
    var base = mode === "append" ? (S.fatwas || []) : [];
    var seen = {}; base.forEach(function (f) { seen[f.q] = 1; });
    S.fatwas = base.concat(list.filter(function (f) { return !seen[f.q]; }));
    return list.length;
  }

  // نوع الملف من محتواه: «fatwa» أو «adhkar» أو ""
  function detect(text) {
    var t = String(text || "");
    if (/^\s*(?:س|سؤال|السؤال|Q)\s*[:：]/m.test(t)) return "fatwa";
    if (/^\s*\[\s*(بعد\s*(ال)?صلا|ال?صباح|ال?مساء)/m.test(t) || /\|/.test(t)) return "adhkar";
    return "";
  }

  // ——— الحفظ ———
  // يعيد { ok, where }؛ where: مسار الملف في الجهاز إن عُرف
  function save(name, text, type) {
    var A = root.AndroidClock;
    if (A && typeof A.saveFile === "function") {
      try {
        var r = JSON.parse(A.saveFile(name, type || "text/plain", String(text)) || "{}");
        return { ok: !!r.ok, where: r.path || "", error: r.error || "", native: true };
      } catch (e) { return { ok: false, error: String(e && e.message || e), native: true }; }
    }
    try {
      var bom = /^text\//.test(type || "text/plain") && String(text).charAt(0) !== "\uFEFF" ? "\uFEFF" : ""; // المفكرة القديمة في ويندوز تحتاجه لتقرأ العربية
      var blob = new Blob([bom, text], { type: type || "text/plain;charset=utf-8" });
      if (root.navigator && navigator.msSaveBlob) { navigator.msSaveBlob(blob, name); return { ok: true, where: "" }; }
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name; a.style.display = "none";
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); if (a.parentNode) a.parentNode.removeChild(a); }, 1500);
      return { ok: true, where: "" };
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  }
  function savedMsg(r, what) {
    if (!r.ok) return "تعذّر حفظ " + what + (r.error ? ": " + r.error : "");
    return r.where ? "حُفظ " + what + " في: " + r.where : "نُزّل " + what + " (انظر مجلد التنزيلات)";
  }

  // قراءة ملف نصي (FileReader يعمل في المتصفحات القديمة، بخلاف file.text)
  function readText(file, cb) {
    var fr = new FileReader();
    fr.onload = function () { cb(null, String(fr.result || "")); };
    fr.onerror = function () { cb(fr.error || new Error("read")); };
    fr.readAsText(file, "utf-8");
  }

  root.ClockTemplates = {
    SECTIONS: SECTIONS, adhkarText: adhkarText, listsFromSettings: listsFromSettings, parseAdhkarFile: parseAdhkarFile,
    checkLine: checkLine, applyAdhkar: applyAdhkar, summary: summary, FATWA_TEMPLATE: FATWA_TEMPLATE, fatwasText: fatwasText,
    applyFatwas: applyFatwas, isFatwa: isFatwa, detect: detect, save: save, savedMsg: savedMsg, readText: readText,
    ADHKAR_FILE: "adhkar-template.txt", FATWA_FILE: "fatwas-template.txt"
  };
  if (typeof module !== "undefined") module.exports = root.ClockTemplates;
})(typeof window !== "undefined" ? window : globalThis);
