/* الإصدار ١٦٫٦: سطر الآية تحت الساعة وفوق جدول المواقيت.
   سطر واحد ثابت لا يتحرك: يصغر الخط حتى ٧٠٪ إن طالت الآية، وإن بقيت أطول من السطر تُقتطع عند علامة وقف
   (فلا ينقطع المعنى)، وإن لم يوجد جزء مناسب تُتخطى. النص من مصحف التطبيق (برسم المدينة)، والآيات مختارة قصيرة
   تناسب المسجد. تتبدّل كل verseSeconds ثانية (الافتراضي ٦٠) بتلاشٍ هادئ. */
(function (root) {
  // آيات مختارة (سورة:آية)، يُقرأ نصها من المصحف المضمّن
  var REFS = ["2:43", "2:45", "2:110", "2:152", "2:153", "2:186", "2:201", "2:238", "3:8", "3:133", "3:200", "4:103",
    "7:31", "7:205", "9:18", "11:114", "13:28", "14:7", "14:40", "17:78", "20:14", "20:132", "23:1", "23:2", "24:36",
    "29:45", "31:17", "33:41", "33:56", "39:53", "40:60", "49:10", "51:56", "59:18", "62:9", "62:10", "64:16", "70:23",
    "71:10", "87:14", "94:5", "98:5", "108:1", "112:1"];
  var WAQF = /[ۖ-ۛ]/; // ۖ ۗ ۘ ۙ ۚ ۛ
  var MIN_SCALE = 0.7, STEPS = [1, 0.92, 0.85, 0.78, MIN_SCALE];

  function clean(t) { return String(t || "").replace(/[۞۩]/g, "").replace(/\s+/g, " ").trim(); }
  // بدايات الآية التي تنتهي عند علامة وقف، من الأطول إلى الأقصر (الآية كاملة أولاً)
  function prefixes(text) {
    text = clean(text);
    var out = [text], i, acc = "";
    for (i = 0; i < text.length; i++) {
      acc += text[i];
      if (WAQF.test(text[i]) && i < text.length - 1) out.push(acc.trim());
    }
    return out.slice(0, 1).concat(out.slice(1).reverse()).filter(function (x, k, a) { return x && a.indexOf(x) === k; });
  }
  function arNum(n) { return String(n).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; }); }

  // قائمة الآيات: من المصحف إن كان محمّلاً، وإلا من آيات المحتوى (js/content.js)
  function list() {
    var Q = root.ClockQuran, out = [];
    if (Q && Q.ready && Q.ready()) REFS.forEach(function (r) {
      var p = r.split(":"), s = +p[0], a = +p[1], t = Q.verse(s, a);
      if (t) out.push({ text: clean(t), ref: Q.surahName(s) + " " + arNum(a) });
    });
    if (!out.length && root.CLOCK_CONTENT) (root.CLOCK_CONTENT.ayat || []).forEach(function (x) { out.push({ text: clean(x.text), ref: String(x.ref || "").replace(/^سورة\s+/, "") }); });
    return out;
  }
  // أي آية الآن: تتقدّم كل «sec» ثانية، وتبدأ من موضع مختلف كل يوم
  function indexAt(ms, sec, n) {
    if (!n) return -1;
    sec = Math.max(10, +sec || 60);
    var day = Math.floor(ms / 864e5);
    return (Math.floor(ms / 1000 / sec) + day * 7) % n;
  }
  // أفضل نص يتسع: الآية كاملة بأكبر خط ممكن، ثم أطول بداية تنتهي بوقف. fits(text, scale) ← true/false
  function choose(text, fits) {
    var ps = prefixes(text);
    for (var i = 0; i < ps.length; i++)
      for (var k = 0; k < STEPS.length; k++) if (fits(ps[i], STEPS[k])) return { text: ps[i], scale: STEPS[k], cut: i > 0 };
    return null;
  }

  // ——— الشاشة ———
  var el = null, txt = null, refEl = null, shownKey = "", lastW = 0, S = null;
  function ensure() {
    if (el) return el;
    el = document.getElementById("verseLine");
    if (!el) return null;
    txt = el.querySelector(".vl-text"); refEl = el.querySelector(".vl-ref");
    return el;
  }
  // المكان: في المقسوم تحت التاريخ (فوق بطاقة الصلاة القادمة)،
  // وفي القوس (الإصدار ١٦٫٧) سطر بعرض الشاشة تحت القوس وفوق بطاقات المواقيت، فيكبر خطه
  function home(split) {
    if (split) { var d = document.getElementById("dates"); return d ? { parent: d.parentNode, before: d.nextSibling } : null; }
    var b = document.getElementById("board"), p = document.getElementById("prayers");
    return b && p && p.parentNode === b ? { parent: b, before: p } : null;
  }
  function placed(split) {
    if (!el || !el.parentNode) return false;
    if (split) { var d = document.getElementById("dates"); return !!d && d.nextSibling === el; }
    return el.parentNode.id === "board" && el.nextElementSibling && el.nextElementSibling.id === "prayers";
  }
  function place(split) {
    if (!ensure()) return;
    var h = home(split);
    if (h && !placed(split)) h.parent.insertBefore(el, h.before);
    shownKey = "";
  }
  function fitsNow(t, sc) {
    txt.style.fontSize = sc === 1 ? "" : "calc(var(--vl-size) * " + sc + ")";
    txt.textContent = "\uFD3F" + t + "\uFD3E"; // ﴿ … ﴾
    return txt.scrollWidth <= txt.clientWidth + 1;
  }
  function render(item) {
    var c = null, tries = 0, L = list(), i = L.indexOf(item);
    while (item && tries < 12) {
      c = choose(item.text, fitsNow);
      if (c) break;
      tries++; item = L[(i + tries) % L.length]; // لا جزء يتسع: الآية التالية
    }
    if (!c) { el.hidden = true; return; }
    fitsNow(c.text, c.scale);
    refEl.textContent = item.ref;
    el.classList.toggle("cut", c.cut);
  }
  var inited = false;
  function tick(s, nowMs, hide) {
    S = s;
    if (!ensure()) return;
    if (!inited) { inited = true; init(); }
    var sp = document.body.classList.contains("lay-split");
    if (!placed(sp)) place(sp);
    var on = S.verseLine !== false && !hide;
    document.body.classList.toggle("verse-on", on);
    if (!on) { el.hidden = true; shownKey = ""; return; }
    var L = list(), idx = indexAt(nowMs, S.verseSeconds, L.length);
    if (idx < 0) { el.hidden = true; return; }
    el.hidden = false;
    var w = el.clientWidth, key = idx + "|" + L.length + "|" + w;
    // تحقق ذاتي: إن فاض النص (تأخر تحميل الخط مثلاً) يُعاد اختيار المقاس والجزء
    if (key === shownKey && txt.scrollWidth > txt.clientWidth + 1) { render(L[idx]); return; }
    if (key === shownKey) return;
    var first = !shownKey || Math.abs(w - lastW) > 2;
    shownKey = key; lastW = w;
    if (first || S.softFade === false) { render(L[idx]); return; }
    el.classList.add("vl-out");
    setTimeout(function () { render(L[idx]); el.classList.remove("vl-out"); }, 450);
  }
  function init() {
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { shownKey = ""; });
    if (root.ClockQuran && root.ClockQuran.ensureQuran) root.ClockQuran.ensureQuran().then(function () { shownKey = ""; }).catch(function () {});
  }

  root.ClockVerse = { REFS: REFS, prefixes: prefixes, clean: clean, list: list, indexAt: indexAt, choose: choose, place: place, tick: tick, init: init, MIN_SCALE: MIN_SCALE };
  if (typeof module !== "undefined" && module.exports) module.exports = root.ClockVerse;
})(typeof window !== "undefined" ? window : globalThis);
