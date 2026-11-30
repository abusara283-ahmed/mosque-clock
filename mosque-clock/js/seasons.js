/*
 * تذكيرات المواسم الإسلامية تلقائياً من التاريخ الهجري (تقويم أم القرى + تصحيح المستخدم):
 * رمضان والعد التنازلي له، العشر الأواخر، العيدان، عرفة، العشر من ذي الحجة، عاشوراء، رأس السنة،
 * الأيام البيض، صيام الاثنين والخميس، وسنن الجمعة.
 */
(function (root) {
  var MONTHS = ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"];
  var fmt = null;
  var MONTHS_EN = ["Muharram", "Safar", "Rabi al-Awwal", "Rabi al-Thani", "Jumada al-Ula", "Jumada al-Akhirah", "Rajab", "Shaban", "Ramadan", "Shawwal", "Dhu al-Qadah", "Dhu al-Hijjah"];
  var MONTHS_UR = ["محرم", "صفر", "ربیع الاول", "ربیع الثانی", "جمادی الاول", "جمادی الثانی", "رجب", "شعبان", "رمضان", "شوال", "ذوالقعدہ", "ذوالحجہ"];
  var DAY = 86400000;
  // ——— الإصدار ١٥: التاريخ الهجري ———
  // ١. أم القرى من Intl إن كانت WebView تدعمه فعلاً (نتحقق من التقويم ومن تاريخ معروف)
  // ٢. وإلا حساب هجري جدولي (الكويتي) بديلاً، قد يختلف يوماً عن أم القرى فيُصحَّح بالتصحيح اليدوي
  // ٣. فوقهما: تصحيح الرؤية (-٢..+٢ يوم) وتثبيت أول الشهر بعد الإعلان الرسمي
  var engine = null; // "intl" | "tabular" (الجدول المضمّن ثم الحساب الجدولي)
  function intlParts(d) {
    var parts = {};
    fmt.formatToParts(d).forEach(function (p) { parts[p.type] = parseInt(p.value, 10); });
    return { d: parts.day, m: parts.month, y: parts.year || parts.relatedYear };
  }
  function pickEngine() {
    if (engine) return engine;
    engine = "tabular";
    try {
      if (root.__forceTabularHijri) return engine;
      fmt = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" });
      var cal = fmt.resolvedOptions().calendar;
      var t = intlParts(new Date(Date.UTC(2025, 2, 1, 12))); // ١ رمضان ١٤٤٦ في أم القرى
      if (/islamic/.test(cal) && t.d === 1 && t.m === 9 && t.y === 1446) engine = "intl";
    } catch (e) {}
    return engine;
  }
  // التقويم الهجري الجدولي (الحسابي): يوم جولياني ← هجري
  function tabular(y, mo, da) {
    // +١: العصر الفلكي (الخميس ١٥ يوليو ٦٢٢م)، وهو أقرب إلى أم القرى من العصر المدني
    var jd = Math.floor((Date.UTC(y, mo, da) / DAY) + 2440587.5 + 0.5) + 1;
    var l = jd - 1948440 + 10632, n = Math.floor((l - 1) / 10631);
    l = l - 10631 * n + 354;
    var j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) + Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
    l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
    var m = Math.floor((24 * l) / 709), d = l - Math.floor((709 * m) / 24), yy = 30 * n + j - 30;
    return { d: d, m: m, y: yy };
  }
  // جدول أم القرى المضمّن (١٤٤٠–١٤٧٥ هـ): طول كل شهر (١ = ٣٠ يوماً) مرمّزاً hex، يبدأ من ١ محرم ١٤٤٠ (١١ سبتمبر ٢٠١٨).
  // يُستعمل إن لم تدعم WebView تقويم أم القرى، وخارج مداه الحساب الجدولي.
  var UQ_START = 17785, UQ_Y0 = 1440, UQ_HEX = "5d4ada55aaab595749764baa5b52b6a56e4db25b52b6a5ad2ae92f49764b6a56acad655d49da4dd16d955aa5b52da95b4ad5956ca6e4";
  var uqStarts = null;
  function uqTable(n) {
    if (!uqStarts) {
      uqStarts = [UQ_START];
      for (var i = 0; i < UQ_HEX.length; i++) {
        var v = parseInt(UQ_HEX.charAt(i), 16);
        for (var b = 3; b >= 0; b--) uqStarts.push(uqStarts[uqStarts.length - 1] + ((v >> b) & 1 ? 30 : 29));
      }
    }
    if (n < uqStarts[0] || n >= uqStarts[uqStarts.length - 1]) return null;
    var lo = 0, hi = uqStarts.length - 1;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (uqStarts[mid] <= n) lo = mid; else hi = mid; }
    return { d: n - uqStarts[lo] + 1, m: (lo % 12) + 1, y: UQ_Y0 + Math.floor(lo / 12) };
  }
  // اليوم المدني (بالتقويم المحلي للجهاز) كعدد أيام منذ ١٩٧٠
  function dayNum(date) { return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY); }
  function fromDayNum(n) { var u = new Date(n * DAY); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), 12); }
  function baseAt(n) {
    var u = new Date(n * DAY + DAY / 2);
    if (pickEngine() === "intl") { try { return intlParts(u); } catch (e) { engine = "tabular"; } }
    return uqTable(n) || tabular(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate());
  }
  function clampOff(v) { v = Math.round(Number(v) || 0); return Math.max(-2, Math.min(2, v)); }
  // تثبيت أول الشهر: { g: "YYYY-MM-DD" (اليوم الأول ميلادياً), m: الشهر الهجري ١..١٢, y: السنة الهجرية }
  function parseG(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || "")); return m ? Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY) : null; }
  function validAnchors(list) {
    if (!Array.isArray(list)) return [];
    return list.map(function (a) { return a && { n: parseG(a.g), m: Math.round(+a.m), y: Math.round(+a.y) }; })
      .filter(function (a) { return a && a.n !== null && a.m >= 1 && a.m <= 12 && a.y > 1300 && a.y < 1600; })
      .sort(function (a, b) { return a.n - b.n; });
  }
  var anchorCache = { src: null, list: [] };
  function anchorsOf(list) {
    var k = JSON.stringify(list || []);
    if (anchorCache.src !== k) anchorCache = { src: k, list: validAnchors(list) };
    return anchorCache.list;
  }
  /**
   * التاريخ الهجري لليوم. الوسيط الثاني رقم (تصحيح بالأيام) أو إعدادات { hijriOffset, hijriAnchors }.
   * التثبيت يجعل اليوم المُعلن أول الشهر، ثم يعود الحساب: تُبنى بدايات الأشهر من الحساب (مع التصحيح العام)،
   * ويُستبدل بها ما ثبّته المسؤول، ثم يُعدَّل ما حوله حتى يكون كل شهر ٢٩ أو ٣٠ يوماً، فلا يتكرر يوم ولا يسقط.
   */
  var memo = {}, memoN = 0;
  function hijri(date, cfg) {
    if (!date || isNaN(date.getTime())) return null;
    var off = 0, anchors = [];
    if (cfg && typeof cfg === "object") { off = clampOff(cfg.hijriOffset); anchors = anchorsOf(cfg.hijriAnchors); }
    else off = clampOff(cfg);
    var n = dayNum(date);
    function base(x) { return baseAt(x + off); }
    try {
      if (!anchors.length) return base(n);
      var key = n + "|" + off + "|" + anchorCache.src;
      if (memo[key]) return memo[key];
      var h0 = base(n), M0 = h0.y * 12 + h0.m - 1, W = 6, st = {}, fixed = {};
      st[M0] = n - h0.d + 1;
      for (var j = M0 + 1; j <= M0 + W + 1; j++) st[j] = st[j - 1] + (base(st[j - 1] + 29).d === 30 ? 30 : 29);
      for (j = M0 - 1; j >= M0 - W - 1; j--) st[j] = st[j + 1] - base(st[j + 1] - 1).d;
      anchors.forEach(function (a) { var M = a.y * 12 + a.m - 1; if (st[M] !== undefined) { st[M] = a.n; fixed[M] = 1; } });
      Object.keys(fixed).map(Number).sort(function (x, y) { return x - y; }).forEach(function (M) {
        for (var k = M + 1; st[k] !== undefined && !fixed[k]; k++) {
          var df = st[k] - st[k - 1]; if (df >= 29 && df <= 30) break;
          st[k] = st[k - 1] + (df < 29 ? 29 : 30);
        }
        for (k = M - 1; st[k] !== undefined && !fixed[k]; k--) {
          var db = st[k + 1] - st[k]; if (db >= 29 && db <= 30) break;
          st[k] = st[k + 1] - (db < 29 ? 29 : 30);
        }
      });
      var out = h0;
      for (j = M0 - W; j <= M0 + W; j++) {
        if (st[j] <= n && n < st[j + 1]) {
          var pinned = false; for (var q = j - 1; q <= j + 1; q++) if (fixed[q]) pinned = true;
          out = { d: n - st[j] + 1, m: (j % 12) + 1, y: Math.floor(j / 12) };
          if (pinned) out.pinned = true;
          break;
        }
      }
      if (++memoN > 3000) { memo = {}; memoN = 0; }
      return (memo[key] = out);
    } catch (e) { return null; }
  }
  /** نص التاريخ الهجري: «٥ رمضان ١٤٤٧» بلغة الشاشة (ar / en / ur) */
  function format(h, lang) {
    if (!h) return "";
    var names = lang === "en" ? MONTHS_EN : lang === "ur" ? MONTHS_UR : MONTHS;
    return h.d + " " + names[h.m - 1] + " " + h.y;
  }
  /** السنة الهجرية المناسبة لتثبيت الشهر m في اليوم الميلادي g (الأقرب إلى الحساب) */
  function anchorYear(g, m, cfg) {
    var n = parseG(g); if (n === null) return null;
    var h = baseAt(n + clampOff(cfg && cfg.hijriOffset));
    var y = h.y;
    if (h.m === 12 && m === 1) y++;
    else if (h.m === 1 && m === 12) y--;
    return y;
  }
  /** الفرق بين التثبيت والحساب بالأيام (للعرض: «الإعلان متأخر يوماً عن الحساب») */
  function anchorShift(a, cfg) {
    var n = parseG(a && a.g); if (n === null) return 0;
    for (var s = -3; s <= 3; s++) { var h = baseAt(n + clampOff(cfg && cfg.hijriOffset) - s); if (h.d === 1 && h.m === +a.m) return s; }
    return 0;
  }
  /** يُبقي التثبيتات الحديثة فقط (آخر ٢٤ شهراً، حتى ٢٤ تثبيتاً) */
  function pruneAnchors(list, today) {
    var t = dayNum(today || new Date());
    return validAnchors(list).filter(function (a) { return a.n > t - 730 && a.n < t + 60; }).slice(-24)
      .map(function (a) { var d = fromDayNum(a.n); return { g: d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"), m: a.m, y: a.y }; });
  }
  function addDays(date, n) { var x = new Date(date); x.setDate(x.getDate() + n); return x; }
  // صيغة العدد مع "يوم" بالعربية
  function days(n) {
    if (n === 1) return "يوم واحد";
    if (n === 2) return "يومان";
    if (n <= 10) return n + " أيام";
    return n + " يوماً";
  }

  // تُرجع قائمة رسائل لليوم. opts.hijriOffset لتصحيح الهجري
  function messages(date, opts) {
    opts = opts || {};
    var off = opts.hijriAnchors ? { hijriOffset: opts.hijriOffset, hijriAnchors: opts.hijriAnchors } : (opts.hijriOffset || 0);
    var h = hijri(date, off), ht = hijri(addDays(date, 1), off);
    if (!h || !ht) return [];
    var out = [], wd = date.getDay();
    var ramadan = h.m === 9;

    if (ramadan) {
      out.push("اليوم " + h.d + " من شهر رمضان المبارك، تقبّل الله صيامكم وقيامكم");
      if (h.d >= 20) out.push("العشر الأواخر من رمضان: تحرّوا ليلة القدر، «اللهم إنك عفوٌّ تحب العفو فاعفُ عنا»");
    } else {
      for (var i = 1; i <= 90; i++) {
        var x = hijri(addDays(date, i), off);
        if (x && x.m === 9 && x.d === 1) { out.push(i === 1 ? "غداً أول أيام شهر رمضان المبارك، بلّغنا الله وإياكم صيامه وقيامه" : "بقي على شهر رمضان المبارك " + days(i)); break; }
      }
    }
    if (h.m === 10 && h.d <= 3) out.push("عيد الفطر المبارك، تقبّل الله منا ومنكم صالح الأعمال");
    if (h.m === 12 && h.d >= 10 && h.d <= 13) out.push(h.d === 10 ? "عيد الأضحى المبارك، تقبّل الله منا ومنكم" : "أيام التشريق: أيام أكلٍ وشربٍ وذكرٍ لله");
    if (h.m === 12 && h.d === 9) out.push("اليوم يوم عرفة، يُستحب صيامه لغير الحاج، وخير الدعاء دعاء يوم عرفة");
    else if (ht.m === 12 && ht.d === 9) out.push("غداً يوم عرفة، تذكير بصيامه لغير الحاج");
    if (h.m === 12 && h.d <= 8) out.push("العشر الأوائل من ذي الحجة: أكثروا فيها من التهليل والتكبير والتحميد");
    if (h.m === 1 && h.d === 1) out.push("عامٌ هجريٌّ جديد " + h.y + " هـ، جعله الله عام خيرٍ وبركة");
    if (h.m === 1 && (h.d === 9 || h.d === 10)) out.push("اليوم " + (h.d === 10 ? "عاشوراء" : "تاسوعاء") + "، يُستحب صيامه");
    if (ht.m === 1 && (ht.d === 9 || ht.d === 10)) out.push("غداً " + (ht.d === 10 ? "عاشوراء (١٠ محرم)" : "تاسوعاء (٩ محرم)") + "، تذكير بالصيام");

    var tashreeq = function (x) { return x.m === 12 && x.d === 13; };
    if (!ramadan && ht.m !== 9 && ht.d >= 13 && ht.d <= 15 && !tashreeq(ht)) out.push("غداً من الأيام البيض (" + ht.d + " " + MONTHS[ht.m - 1] + ")، تذكير بالصيام");
    if (!ramadan && ht.m !== 9 && !(ht.m === 10 && ht.d === 1) && !(ht.m === 12 && ht.d >= 10 && ht.d <= 13) && (wd === 0 || wd === 3))
      out.push("غداً يوم " + (wd === 0 ? "الاثنين" : "الخميس") + "، يُستحب صيامه");
    if (wd === 4 || wd === 5) out.push("يوم الجمعة: أكثروا من الصلاة على النبي ﷺ، واقرؤوا سورة الكهف");
    return out;
  }

  root.ClockSeasons = { hijri: hijri, messages: messages, MONTHS: MONTHS, format: format, anchorYear: anchorYear, anchorShift: anchorShift,
    pruneAnchors: pruneAnchors, clampOff: clampOff, engine: function () { return pickEngine(); }, tabular: tabular,
    _reset: function () { engine = null; fmt = null; } };
})(typeof window !== "undefined" ? window : globalThis);
