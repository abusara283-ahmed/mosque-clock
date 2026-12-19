/*
 * الإصدار ١٨: «المحتوى» في مكان واحد: الشريط المتحرك، والأذكار، والفتاوى، والتفسير.
 * - لكل قسم: تشغيل أو إيقاف، ومدة، وترتيب، وملف txt يُرفع ويُنزَّل، ونسخة سابقة تُستعاد بضغطة.
 * - الملف: UTF-8، عنصر في كل سطر أو كتل يفصلها سطر فارغ، ووسم اختياري في أوله مثل [صباح] أو [سورة البقرة].
 *   والصيغ القديمة (أقسام الأذكار و«النص | العدد | المصدر»، و«س:/ج:» في الفتاوى) مقبولة كما هي.
 * - effective(S): يطبّق المفتاح العام ومفاتيح الأقسام على نسخة التشغيل فقط (لا تُحفظ القيم المعطّلة أبداً).
 * الدوال الصافية تعمل في Node للاختبار. ES5 فقط.
 */
(function (root) {
  var KINDS = {
    marquee: { title: "الشريط المتحرك", file: "الشريط-المتحرك.txt", maxItems: 500, maxLen: 400, keys: ["marqueeItems", "marqueeFile"] },
    adhkar: { title: "الأذكار", file: "الأذكار.txt", maxItems: 600, maxLen: 2000, keys: ["adhkarAfterList", "adhkarMorningList", "adhkarEveningList"] },
    fatawa: { title: "الفتاوى", file: "الفتاوى.txt", maxItems: 3000, maxLen: 9000, keys: ["fatwas", "fatwaFile"] },
    tafsir: { title: "التفسير", file: "التفسير.txt", maxItems: 3000, maxLen: 6000, keys: ["tafsirItems", "tafsirFile"] }
  };
  var ORDER = ["marquee", "adhkar", "fatawa", "tafsir"];
  var MAX_BYTES = 3 * 1024 * 1024;
  function isObj(v) { return v && typeof v === "object" && !Array.isArray(v); }
  function arNum(n) { return String(n).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; }); }
  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }

  // ——— الترميز ———
  // يقرأ البايتات بترميز UTF-8 الصارم؛ أي بايت غير صالح = الملف ليس UTF-8 (ملفات «ANSI» من المفكرة القديمة)
  function decode(buf) {
    var u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    if (u8.length > MAX_BYTES) return { ok: false, err: "الملف أكبر من ٣ ميغابايت" };
    if (u8.length >= 2 && ((u8[0] === 0xFF && u8[1] === 0xFE) || (u8[0] === 0xFE && u8[1] === 0xFF)))
      return { ok: false, err: "الملف محفوظ بترميز UTF-16. احفظه بترميز UTF-8 (في المفكرة: حفظ باسم ← الترميز UTF-8)" };
    var text;
    if (typeof TextDecoder !== "undefined") {
      try { text = new TextDecoder("utf-8", { fatal: true }).decode(u8); }
      catch (e) { return { ok: false, err: "الملف ليس بترميز UTF-8. احفظه بترميز UTF-8 ثم ارفعه مرة أخرى (في المفكرة: حفظ باسم ← الترميز UTF-8)" }; }
    } else {
      try { var s = ""; for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); text = decodeURIComponent(escape(s)); }
      catch (e2) { return { ok: false, err: "الملف ليس بترميز UTF-8. احفظه بترميز UTF-8 ثم ارفعه مرة أخرى" }; }
    }
    return { ok: true, text: text.replace(/^\uFEFF/, "") };
  }
  // نص وصل مفكوكاً (من الخادم أو من FileReader): علامات الترميز الخاطئ
  function badEncoding(text) {
    var t = String(text || "");
    if (t.indexOf("\uFFFD") >= 0) return "في الملف أحرف تالفة (ترميز غير UTF-8). احفظه بترميز UTF-8 ثم ارفعه مرة أخرى";
    if (/[\u00D8\u00D9][\u0080-\u00BF]/.test(t) && !/[\u0600-\u06FF]/.test(t)) return "الملف يبدو محفوظاً بترميز خاطئ (أحرف مثل Ø§). احفظه بترميز UTF-8";
    return "";
  }

  // ——— قراءة العناصر ———
  var TAG_LINE = /^[\[【]\s*([^\]】]{1,60}?)\s*[\]】]$/;
  var TAG_LEAD = /^[\[【]\s*([^\]】]{1,60}?)\s*[\]】]\s*([\s\S]+)$/;
  function cleanLine(l) { return String(l).replace(/[\u200e\u200f\u202a-\u202e]/g, "").replace(/\s+$/, ""); }
  // يعيد { mode: "lines"|"blocks", items: [{ tag, text, line }] }. السطر الذي فيه وسم وحده يصير وسماً لما بعده.
  function parseItems(text) {
    var lines = String(text == null ? "" : text).replace(/^\uFEFF/, "").split(/\r?\n/).map(cleanLine);
    var keep = [], i;
    for (i = 0; i < lines.length; i++) if (!/^\s*#/.test(lines[i])) keep.push({ t: lines[i], n: i + 1 });
    // كتل: إن وُجد سطر فارغ يفصل بين كتلتين، وفي إحداها أكثر من سطر نصي (غير الوسم)
    var blocks = [], cur = [];
    keep.forEach(function (x) { if (!x.t.trim()) { if (cur.length) blocks.push(cur); cur = []; } else cur.push(x); });
    if (cur.length) blocks.push(cur);
    var multi = blocks.some(function (b) { var body = b.filter(function (x) { return !TAG_LINE.test(x.t.trim()); }); return body.length > 1; });
    var mode = blocks.length > 1 && multi ? "blocks" : "lines";
    var items = [], tag = "";
    function lead(s) { var m = TAG_LEAD.exec(s); return m && m[1].indexOf("|") < 0 ? { tag: m[1].trim(), text: m[2].trim() } : null; }
    if (mode === "lines") {
      keep.forEach(function (x) {
        var s = x.t.trim(); if (!s) return;
        var h = TAG_LINE.exec(s); if (h && h[1].indexOf("|") < 0) { tag = h[1].trim(); return; }
        var l = lead(s);
        items.push({ tag: l ? l.tag : tag, text: l ? l.text : s, line: x.n });
      });
    } else {
      blocks.forEach(function (b) {
        var body = b.slice();
        while (body.length && TAG_LINE.test(body[0].t.trim()) && TAG_LINE.exec(body[0].t.trim())[1].indexOf("|") < 0) {
          tag = TAG_LINE.exec(body[0].t.trim())[1].trim(); body.shift();
        }
        if (!body.length) return;
        var first = body[0].t.trim(), l = lead(first), t2 = body.map(function (x, k) { return k === 0 && l ? l.text : x.t.trim(); }).join("\n");
        items.push({ tag: l ? l.tag : tag, text: t2, line: body[0].n, block: true });
      });
    }
    return { mode: mode, items: items };
  }

  // ——— التحقق لكل قسم ———
  // يعيد { ok, kind, count, data, preview[], errors[], warnings[] }. ok = false يمنع التطبيق (الترميز، أو لا عناصر، أو عدد فوق الحد)
  function validate(kind, text, deps) {
    deps = deps || {};
    var K = KINDS[kind], res = { ok: false, kind: kind, count: 0, data: null, preview: [], errors: [], warnings: [] };
    if (!K) { res.errors.push("قسم غير معروف"); return res; }
    var enc = badEncoding(text);
    if (enc) { res.errors.push(enc); return res; }
    var t = String(text || "").replace(/^\uFEFF/, "");
    if (!t.trim()) { res.errors.push("الملف فارغ"); return res; }
    var TPL = deps.TPL || root.ClockTemplates, FAT = deps.FAT || root.ClockFatwa;
    var long = [];
    if (kind === "adhkar") {
      if (!TPL) { res.errors.push("قارئ الأذكار غير متاح"); return res; }
      // يحوّل العناصر إلى صيغة الأقسام ثم يقرؤها قارئ الأذكار (يتحقق من «النص | العدد | المصدر | الصلوات» ومن أرقام الآيات)
      var pi = parseItems(t), secOf = function (tag) {
        var s = null; (TPL.SECTIONS || []).forEach(function (x) { if (!s && tag && x.re.test(tag)) s = x.title; }); return s;
      }, out = [], last = "", unknown = [];
      pi.items.forEach(function (it) {
        var sec = secOf(it.tag) || (it.tag ? null : "بعد الصلاة");
        if (!sec) { unknown.push(it.tag); sec = "بعد الصلاة"; }
        var line = it.text.replace(/\s*\n\s*/g, " ");
        if (line.length > K.maxLen) { long.push(it.line); return; }
        if (sec !== last) { out.push("[" + sec + "]"); last = sec; }
        out.push(line);
      });
      var p = TPL.parseAdhkarFile(out.join("\n"));
      p.errors.forEach(function (e) { res.warnings.push("سطر لن يُرفع: " + e.msg + " • " + String(e.text).slice(0, 60)); });
      if (unknown.length) res.warnings.push("وسوم غير معروفة عُدّت «بعد الصلاة»: " + unknown.filter(function (x, i) { return unknown.indexOf(x) === i; }).slice(0, 5).join("، "));
      res.count = p.lines; res.data = p;
      (TPL.SECTIONS || []).forEach(function (s) { if (p[s.key] && p[s.key].length) res.preview.push(s.title + " (" + arNum(p[s.key].length) + "): " + String(p[s.key][0]).split("|")[0].slice(0, 70)); });
    } else if (kind === "fatawa") {
      var list = [];
      if (/^\s*(?:س|سؤال|السؤال|Q)\s*[:：]/m.test(t) && FAT) {
        var fp = FAT.parse(t);
        list = fp.list.filter(TPL ? TPL.isFatwa : function (f) { return f && f.q && f.a; });
        if (fp.errors.length) res.warnings.push("فتاوى بلا سؤال أو جواب تبدأ في الأسطر: " + fp.errors.slice(0, 8).map(arNum).join("، "));
      } else {
        parseItems(t).items.forEach(function (it) {
          var body = it.text, q = "", a = "";
          var nl = body.indexOf("\n");
          if (nl > 0) { q = body.slice(0, nl).trim(); a = body.slice(nl + 1).trim(); }
          else { var qm = body.indexOf("؟"); if (qm > 0 && qm < body.length - 1) { q = body.slice(0, qm + 1).trim(); a = body.slice(qm + 1).trim(); } }
          if (!q || !a) { res.warnings.push("عنصر بلا سؤال وجواب (السطر " + arNum(it.line) + "): السطر الأول سؤال وما بعده جواب"); return; }
          list.push({ title: it.tag || "", q: q, a: a, src: "" });
        });
      }
      list = list.filter(function (f) { var ok = (f.q + f.a).length <= K.maxLen; if (!ok) long.push(f.q.slice(0, 30)); return ok; });
      res.count = list.length; res.data = list;
      list.slice(0, 3).forEach(function (f) { res.preview.push((f.title ? f.title + ": " : "") + f.q.slice(0, 80)); });
    } else {
      var its = [];
      parseItems(t).items.forEach(function (it) {
        var txt = kind === "marquee" ? it.text.replace(/\s*\n\s*/g, " ") : it.text;
        if (txt.length > K.maxLen) { long.push(it.line); return; }
        its.push({ tag: it.tag || "", text: txt });
      });
      res.count = its.length; res.data = its;
      its.slice(0, 3).forEach(function (x) { res.preview.push((x.tag ? "[" + x.tag + "] " : "") + x.text.replace(/\n/g, " ").slice(0, 80)); });
    }
    if (long.length) res.warnings.push("عناصر أطول من " + arNum(K.maxLen) + " حرفاً تُركت (" + arNum(long.length) + ")");
    if (!res.count) { res.errors.push("لم أجد في الملف عناصر صالحة لقسم «" + K.title + "»"); return res; }
    if (res.count > K.maxItems) { res.errors.push("عدد العناصر " + arNum(res.count) + " أكبر من الحد (" + arNum(K.maxItems) + ")"); return res; }
    res.ok = true;
    return res;
  }

  // ——— التطبيق والنسخة السابقة ———
  function snapshot(S, kind) { var o = {}; KINDS[kind].keys.forEach(function (k) { o[k] = clone(S[k] === undefined ? null : S[k]); }); return o; }
  function apply(S, kind, data, name, deps) {
    deps = deps || {};
    var TPL = deps.TPL || root.ClockTemplates;
    if (kind === "adhkar") {
      // استبدال كامل: الأقسام الغائبة عن الملف تعود للافتراضي فلا يبقى خليط من ملفين
      S.adhkarAfterList = []; S.adhkarMorningList = []; S.adhkarEveningList = [];
      TPL.applyAdhkar(S, data, "replace");
    } else if (kind === "fatawa") { S.fatwas = data.slice(); S.fatwaFile = name || "ملف"; }
    else if (kind === "marquee") { S.marqueeItems = data.slice(); S.marqueeFile = name || "ملف"; }
    else if (kind === "tafsir") { S.tafsirItems = data.slice(); S.tafsirFile = name || "ملف"; }
    return S;
  }
  var PREV_KEY = "mosqueClock.contentPrev.v1";
  function store() { try { return root.localStorage ? root.localStorage : null; } catch (e) { return null; } }
  function readPrev() { var ls = store(); try { return JSON.parse((ls && ls.getItem(PREV_KEY)) || "{}") || {}; } catch (e) { return {}; } }
  function writePrev(o) { var ls = store(); try { if (ls) ls.setItem(PREV_KEY, JSON.stringify(o)); return true; } catch (e) { return false; } }
  function keepPrev(S, kind, src) { var p = readPrev(); p[kind] = { at: Date.now(), src: src || "", values: snapshot(S, kind) }; writePrev(p); }
  function hasPrev(kind) { var p = readPrev()[kind]; return p && p.values ? p : null; }
  // يستعيد النسخة السابقة، والحالية تصير «السابقة» (فالضغط مرة ثانية يعيدها)
  function restorePrev(S, kind) {
    var p = readPrev(), x = p[kind]; if (!x || !x.values) return false;
    var cur = snapshot(S, kind);
    Object.keys(x.values).forEach(function (k) { S[k] = x.values[k] == null ? (k === "fatwaFile" || k === "marqueeFile" || k === "tafsirFile" ? "" : []) : x.values[k]; });
    p[kind] = { at: Date.now(), src: "restore", values: cur }; writePrev(p);
    return true;
  }
  function countOf(S, kind) {
    if (kind === "adhkar") {
      var D = root.CLOCK_ADHKAR || {};
      return ["after", "morning", "evening"].reduce(function (a, k) { var l = S["adhkar" + k.charAt(0).toUpperCase() + k.slice(1) + "List"]; return a + ((l && l.length ? l : D[k] || []).length); }, 0);
    }
    var key = { fatawa: "fatwas", marquee: "marqueeItems", tafsir: "tafsirItems" }[kind];
    return (S[key] || []).length;
  }

  // ——— النص الحالي والقوالب ———
  function itemsText(list) {
    var multi = (list || []).some(function (x) { return /\n/.test(x.text); });
    return (list || []).map(function (x) { return (x.tag ? "[" + x.tag + "] " : "") + x.text; }).join(multi ? "\n\n" : "\n") + "\n";
  }
  var RULES = [
    "#  - احفظ الملف بترميز UTF-8 (الافتراضي في المفكرة الحديثة وفي الجوال).",
    "#  - عنصر في كل سطر، أو كتل يفصل بينها سطر فارغ (للنص الطويل متعدد الأسطر).",
    "#  - وسم اختياري في أول العنصر بين قوسين مربعين مثل [صباح] أو [سورة البقرة]. والوسم وحده في سطر يسري على ما بعده.",
    "#  - الأسطر التي تبدأ بـ # تعليقات لا تظهر."
  ];
  var TEMPLATES = {
    marquee: ["# قالب الشريط المتحرك لساعة المسجد", "# ————————————————————————————————"].concat(RULES, [
      "#  - الوسم يظهر عنواناً صغيراً بجانب النص في الشريط (فارغ = «فائدة»).",
      "# ————————————————————————————————", "",
      "[حديث شريف] «الدين النصيحة» (رواه مسلم)",
      "[حكمة] الكلمة الطيبة صدقة",
      "[تنبيه] فضلاً أغلق هاتفك الجوال قبل الصلاة"]),
    adhkar: ["# قالب الأذكار لساعة المسجد", "# ————————————————————————————————"].concat(RULES, [
      "#  - الوسوم: [بعد الصلاة] و[صباح] و[مساء]. بلا وسم = بعد الصلاة.",
      "#  - يمكن إضافة العدد والمصدر هكذا: النص | العدد | المصدر   والآيات برقمها مثل @2:255",
      "# ————————————————————————————————", "",
      "[بعد الصلاة]",
      "أستغفرُ الله | ٣ | الاستغفار",
      "اللهمَّ أنت السلامُ، ومنك السلامُ، تباركتَ يا ذا الجلالِ والإكرام", "",
      "[صباح] أصبحنا وأصبح الملكُ لله، والحمدُ لله",
      "[مساء] أمسينا وأمسى الملكُ لله، والحمدُ لله"]),
    fatawa: ["# قالب الفتاوى لساعة المسجد", "# ————————————————————————————————"].concat(RULES, [
      "#  - كل فتوى كتلة: السطر الأول السؤال، وما بعده الجواب. والوسم عنوان الفتوى مثل [الصيام].",
      "#  - وصيغة «س:» و«ج:» و«المصدر:» مع الفاصل --- مقبولة أيضاً.",
      "# ————————————————————————————————", "",
      "[الطهارة] اكتب نص السؤال هنا؟",
      "اكتب نص الجواب هنا، ويمكن أن يمتد عدة أسطر.", "",
      "[الصلاة] السؤال الثاني؟",
      "الجواب الثاني."]),
    tafsir: ["# قالب التفسير لساعة المسجد", "# ————————————————————————————————"].concat(RULES, [
      "#  - كل مقطع كتلة، والوسم اسم السورة أو الآيات مثل [سورة البقرة] أو [البقرة ١ – ٥]، ويظهر عنواناً للمقطع.",
      "#  - تُعرض المقاطع في «شاشة المحتوى» مع الآيات والتفسير المضمّن.",
      "# ————————————————————————————————", "",
      "[سورة الفاتحة]",
      "اكتب هنا نص التفسير للمقطع الأول.",
      "ويمكن أن يمتد عدة أسطر.", "",
      "[سورة البقرة ١ – ٥]",
      "نص التفسير للمقطع الثاني."])
  };
  function template(kind) { return (TEMPLATES[kind] || []).join("\n") + "\n"; }
  function currentText(S, kind, deps) {
    deps = deps || {};
    var TPL = deps.TPL || root.ClockTemplates;
    if (kind === "adhkar") {
      var D = root.CLOCK_ADHKAR || {}, L = TPL.listsFromSettings ? TPL.listsFromSettings(S) : { after: S.adhkarAfterList, morning: S.adhkarMorningList, evening: S.adhkarEveningList };
      ["after", "morning", "evening"].forEach(function (k) { if (!L[k] || !L[k].length) L[k] = D[k] || []; });
      return TPL.adhkarText(L);
    }
    if (kind === "fatawa") {
      var f = S.fatwas || [];
      if (!f.length) return template("fatawa");
      return f.map(function (x) { return (x.title ? "[" + x.title + "] " : "") + x.q + "\n" + String(x.a).replace(/\n\s*\n/g, "\n"); }).join("\n\n") + "\n";
    }
    var l = kind === "marquee" ? S.marqueeItems : S.tafsirItems;
    return l && l.length ? itemsText(l) : template(kind);
  }

  // ——— الإعدادات الفعلية للتشغيل ———
  var GATED = ["tickerEnabled", "dayBar", "adhkarAfter", "morningMode", "eveningMode", "contentAdhkar", "contentPostAdhkar", "contentAdhkarBoost",
    "fatwaEnabled", "contentFatwa", "tafsirShow", "ayahEnabled", "contentAyah", "postOrder"];
  function effective(S) {
    if (!S) return S;
    var all = S.contentAll !== false, on = {
      marquee: all && S.marqueeOn !== false, adhkar: all && S.adhkarOn !== false,
      fatawa: all && S.fatawaOn !== false, tafsir: all && S.tafsirOn !== false
    };
    var o = {}, k;
    for (k in S) if (Object.prototype.hasOwnProperty.call(S, k)) o[k] = S[k];
    var raw = {};
    GATED.forEach(function (g) { raw[g] = S[g]; });
    if (!on.marquee) { o.tickerEnabled = false; o.dayBar = false; }
    if (!on.adhkar) {
      o.adhkarAfter = { fajr: false, dhuhr: false, jumuah: false, asr: false, maghrib: false, isha: false };
      o.morningMode = "off"; o.eveningMode = "off"; o.contentAdhkar = 0; o.contentPostAdhkar = false; o.contentAdhkarBoost = false;
    }
    if (!on.fatawa) { o.fatwaEnabled = false; o.contentFatwa = 0; }
    if (!on.tafsir) o.tafsirShow = false;
    if (!all) { o.ayahEnabled = false; o.contentAyah = 0; }
    // الترتيب: الأذكار قبل التفسير أو بعده بعد الصلاة
    var ord = orderOf(S);
    if (S.contentOrderOn) o.postOrder = ord.indexOf("tafsir") < ord.indexOf("adhkar") ? "ayah" : "adhkar";
    try { Object.defineProperty(o, "__raw", { value: raw, enumerable: false }); } catch (e) {}
    try { Object.defineProperty(o, "__contentOn", { value: on, enumerable: false }); } catch (e) {}
    return o;
  }
  // يُستدعى قبل الحفظ: يعيد القيم الأصلية للمفاتيح المعطّلة مؤقتاً
  function rawForSave(o) {
    if (!o || !o.__raw) return o;
    var n = {}, k;
    for (k in o) if (Object.prototype.hasOwnProperty.call(o, k)) n[k] = o[k];
    Object.keys(o.__raw).forEach(function (g) { if (o.__raw[g] === undefined) delete n[g]; else n[g] = o.__raw[g]; });
    return n;
  }
  function orderOf(S) {
    var def = ["adhkar", "tafsir", "fatawa"], o = Array.isArray(S && S.contentOrder) ? S.contentOrder.filter(function (x, i, a) { return def.indexOf(x) >= 0 && a.indexOf(x) === i; }) : [];
    def.forEach(function (x) { if (o.indexOf(x) < 0) o.push(x); });
    return o;
  }

  // عناصر الشريط من الملف بصيغة الأحاديث (label = الوسم)
  function marqueeList(S) {
    if (!S || S.contentAll === false || S.marqueeOn === false) return null;
    var l = (S.marqueeItems || []).filter(function (x) { return x && x.text; });
    return l.length ? l.map(function (x) { return { text: x.text, ref: "", label: x.tag || "فائدة", raw: true }; }) : null;
  }
  function tafsirList(S) {
    if (!S || S.contentAll === false || S.tafsirOn === false) return [];
    return (S.tafsirItems || []).filter(function (x) { return x && x.text; });
  }

  var api = {
    KINDS: KINDS, ORDER: ORDER, decode: decode, badEncoding: badEncoding, parseItems: parseItems, validate: validate, apply: apply,
    keepPrev: keepPrev, hasPrev: hasPrev, restorePrev: restorePrev, snapshot: snapshot, countOf: countOf, template: template, currentText: currentText,
    itemsText: itemsText, effective: effective, rawForSave: rawForSave, orderOf: orderOf, marqueeList: marqueeList, tafsirList: tafsirList, GATED: GATED
  };
  root.ClockContent = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
