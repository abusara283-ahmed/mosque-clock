/*
 * تذكيرات المواسم الإسلامية تلقائياً من التاريخ الهجري (تقويم أم القرى + تصحيح المستخدم):
 * رمضان والعد التنازلي له، العشر الأواخر، العيدان، عرفة، العشر من ذي الحجة، عاشوراء، رأس السنة،
 * الأيام البيض، صيام الاثنين والخميس، وسنن الجمعة.
 */
(function (root) {
  var MONTHS = ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"];
  var fmt = null, fmtU = null;
  function uqParts(f, d) {
    var parts = {};
    f.formatToParts(d).forEach(function (p) { parts[p.type] = parseInt(p.value, 10); });
    return { d: parts.day, m: parts.month, y: parts.year || parts.relatedYear };
  }
  // تاريخ أم القرى لرقم يوم (أيام منذ 1970 بالتقويم المحلي)
  function uq(dn) {
    fmtU = fmtU || new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" });
    return uqParts(fmtU, new Date(dn * 86400000 + 43200000));
  }
  function dayNum(date) { return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000); }
  function keyNum(k) { var p = String(k).split("-"); return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000); }
  function uqStartOf(dn) { return dn - (uq(dn).d - 1); }       // أول يوم من شهر أم القرى الذي يقع فيه dn
  function uqStartYM(y, m, near) {                              // أول يوم من الشهر (y,m) في أم القرى قرب اليوم near
    for (var k = -45; k <= 45; k += 5) { var h = uq(near + k); if (h.y === y && h.m === m) return near + k - (h.d - 1); }
    return null;
  }
  function prevYM(y, m) { return m === 1 ? { y: y - 1, m: 12 } : { y: y, m: m - 1 }; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // «مرساة» الهجري: المستخدم يحدد تاريخ اليوم الهجري كما أُعلن محلياً (برؤية الهلال)
  // { g: "2026-12-10", y: 1448, m: 6, d: 30 }. يُحسب الشهر المحدد ببدايته الفعلية، ويُسمح له بـ ٣٠ يوماً
  // حتى لو كان في أم القرى ٢٩، ثم تتبع الشهور اللاحقة والسابقة أم القرى مع فرق البداية. (الإزاحة الثابتة
  // hijriOffset لا تستطيع ذلك: إنقاص يوم من ١ رجب يعطي ٢٩ جمادى الآخرة لأن الشهر في أم القرى ٢٩ يوماً.)
  var anchorCache = {};
  function anchorPlan(a) {
    var key = a.g + "|" + a.y + "|" + a.m + "|" + a.d;
    if (anchorCache[key]) return anchorCache[key];
    var A = keyNum(a.g), S0 = A - (a.d - 1);
    var u0 = uqStartYM(a.y, a.m, S0 + 14);
    if (u0 == null) return null;
    var uNext = uqStartOf(u0 + 29) === u0 ? u0 + 30 : u0 + 29;  // بداية الشهر التالي في أم القرى
    var S1 = clamp(uNext + (S0 - u0), Math.max(S0 + 29, A + 1), S0 + 30);
    var uPrev = uqStartOf(u0 - 1);
    var Sp = clamp(uPrev + (S0 - u0), S0 - 30, S0 - 29);
    var pv = prevYM(a.y, a.m);
    return (anchorCache[key] = { S0: S0, S1: S1, Sp: Sp, shiftNext: S1 - uNext, shiftPrev: Sp - uPrev, y: a.y, m: a.m, py: pv.y, pm: pv.m });
  }
  function validAnchor(a) {
    return a && typeof a === "object" && /^\d{4}-\d{1,2}-\d{1,2}$/.test(a.g || "") && a.y > 1300 && a.m >= 1 && a.m <= 12 && a.d >= 1 && a.d <= 30;
  }

  // adj: رقم (إزاحة بالأيام) أو كائن الإعدادات { hijriOffset, hijriAnchor }
  function hijri(date, adj) {
    var offset = typeof adj === "number" ? adj : (adj && adj.hijriOffset) || 0;
    var anchor = adj && typeof adj === "object" ? adj.hijriAnchor : null;
    try {
      if (validAnchor(anchor)) {
        var P = anchorPlan(anchor);
        if (P) {
          var X = dayNum(date);
          if (X >= P.S1) return uq(X - P.shiftNext);
          if (X >= P.S0) return { d: X - P.S0 + 1, m: P.m, y: P.y };
          if (X >= P.Sp) return { d: X - P.Sp + 1, m: P.pm, y: P.py };
          return uq(X - P.shiftPrev);
        }
      }
      var d = new Date(date.getTime() + offset * 86400000);
      fmt = fmt || new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", year: "numeric" });
      return uqParts(fmt, d);
    } catch (e) { return null; }
  }
  // نص التاريخ الهجري: «30 جمادى الآخرة 1448»
  function hijriText(date, adj) {
    var h = hijri(date, adj);
    return h ? h.d + " " + MONTHS[h.m - 1] + " " + h.y : "";
  }
  // تحريك تاريخ اليوم الهجري يوماً (+1/-1) وإرجاع مرساة جديدة. من ١ رجب ينزل إلى ٣٠ جمادى الآخرة ثم ٢٩…
  function nudge(date, adj, step) {
    var h = hijri(date, adj); if (!h) return null;
    var y = h.y, m = h.m, d = h.d + step;
    if (d < 1) { var p = prevYM(y, m); y = p.y; m = p.m; d = 30; }
    else if (d > 30) { m++; if (m > 12) { m = 1; y++; } d = 1; }
    var g = date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
    return { g: g, y: y, m: m, d: d };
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
    var off = { hijriOffset: opts.hijriOffset || 0, hijriAnchor: opts.hijriAnchor || null };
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

  root.ClockSeasons = { hijri: hijri, hijriText: hijriText, nudge: nudge, messages: messages, MONTHS: MONTHS };
})(typeof window !== "undefined" ? window : globalThis);
