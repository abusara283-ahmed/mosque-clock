/*
 * الإصدار ١٧٫٩: شعار الأسماء الحسنى في أعلى اليمين.
 * نجمة ثمانية (شعار الساعة) بإطار ذهبي، وفي داخلها اسم من أسماء الله الحسنى يتغير مع دخول وقت كل صلاة،
 * بالترتيب من «الله» إلى «الصبور» ثم يعود، ويُحفظ الموضع في الجهاز فيكمل من حيث توقف بعد إعادة التشغيل أو انقطاع الكهرباء.
 * الأسماء على الرواية المشهورة عند الترمذي (٣٥٠٧) لحديث «إن لله تسعة وتسعين اسماً» (والحديث نفسه في الصحيحين دون السرد).
 * الواجهة: ClockAsma.tick(d, ns, t, S) كل ثانية من حلقة الساعة. والمنطق الصافي (period, step) يُختبر في Node.
 */
(function (root) {
  var NAMES = ("الله الرحمن الرحيم الملك القدوس السلام المؤمن المهيمن العزيز الجبار المتكبر الخالق البارئ المصور الغفار القهار " +
    "الوهاب الرزاق الفتاح العليم القابض الباسط الخافض الرافع المعز المذل السميع البصير الحكم العدل اللطيف الخبير الحليم العظيم " +
    "الغفور الشكور العلي الكبير الحفيظ المقيت الحسيب الجليل الكريم الرقيب المجيب الواسع الحكيم الودود المجيد الباعث الشهيد الحق " +
    "الوكيل القوي المتين الولي الحميد المحصي المبدئ المعيد المحيي المميت الحي القيوم الواجد الماجد الواحد الصمد القادر المقتدر " +
    "المقدم المؤخر الأول الآخر الظاهر الباطن الوالي المتعالي البر التواب المنتقم العفو الرؤوف مالك_الملك ذو_الجلال_والإكرام " +
    "المقسط الجامع الغني المغني المانع الضار النافع النور الهادي البديع الباقي الوارث الرشيد الصبور").split(" ").map(function (x) { return x.replace(/_/g, " "); });
  var PRAYERS = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  var KEY = "mosqueClock.asma.v1";

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function dayKey(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  // «الفترة» الحالية: آخر صلاة دخل وقتها. قبل فجر اليوم = عشاء الأمس. t بالدقائق، ns بالثواني من منتصف الليل
  function period(d, ns, t) {
    var last = "";
    PRAYERS.forEach(function (k) { if (t && t[k] != null && ns >= t[k] * 60) last = k; });
    if (last) return dayKey(d) + ":" + last;
    var y = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 12);
    return dayKey(y) + ":isha";
  }
  // الخطوة: عند تغيّر الفترة يتقدم الاسم واحداً (لا يقفز مهما طال انطفاء الشاشة)
  function step(state, pk) {
    if (!state || typeof state.i !== "number" || !state.k) return { i: 0, k: pk, changed: true };
    if (state.k === pk) return { i: state.i % NAMES.length, k: pk, changed: false };
    return { i: (state.i + 1) % NAMES.length, k: pk, changed: true };
  }

  var api = { NAMES: NAMES, period: period, step: step };
  root.ClockAsma = api;
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  if (typeof document === "undefined") return;

  // ——— الواجهة ———
  var st = null, shown = "", lastPk = "";
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify({ i: s.i, k: s.k })); } catch (e) {} }
  function starSvg() {
    // نجمة ثمانية من مربعين متداخلين، بإطارين ذهبيين ونقاط في الرؤوس
    return '<svg class="as-star" viewBox="-50 -50 100 100" aria-hidden="true">' +
      '<g class="as-fill"><rect x="-34" y="-34" width="68" height="68" rx="3"/><rect x="-34" y="-34" width="68" height="68" rx="3" transform="rotate(45)"/></g>' +
      '<g class="as-line"><rect x="-34" y="-34" width="68" height="68" rx="3"/><rect x="-34" y="-34" width="68" height="68" rx="3" transform="rotate(45)"/></g>' +
      '<g class="as-line2"><rect x="-29" y="-29" width="58" height="58" rx="2"/><rect x="-29" y="-29" width="58" height="58" rx="2" transform="rotate(45)"/></g>' +
      '<circle class="as-ring" r="27"/></svg>';
  }
  function make(id) {
    var el = document.createElement("div");
    el.className = "asma"; el.id = id; el.setAttribute("role", "img");
    el.innerHTML = starSvg() + '<span class="as-n"></span>';
    return el;
  }
  function place() {
    // شاشة المحتوى: أول عناصر رأس القراءة (أقصى اليمين)
    var head = document.querySelector("#reader .rd-head");
    if (head && !document.getElementById("asmaRd")) head.insertBefore(make("asmaRd"), head.firstChild);
    // الساعة الرئيسية: قبل اسم المسجد في الترويسة
    var mq = document.querySelector("header.top .mosque");
    if (mq && !document.getElementById("asmaTop")) mq.insertBefore(make("asmaTop"), mq.firstChild);
  }
  function fitName(el) {
    // الاسم الطويل («ذو الجلال والإكرام») يصغر خطه ليبقى داخل النجمة
    var n = el.querySelector(".as-n"); if (!n || !el.offsetWidth) return;
    n.style.fontSize = "";
    var max = el.offsetWidth * 0.62, maxH = el.offsetWidth * 0.58, fs = parseFloat(getComputedStyle(n).fontSize) || 16, g = 0;
    while ((n.scrollWidth > max || n.offsetHeight > maxH) && fs > 6 && g++ < 30) { fs *= 0.92; n.style.fontSize = fs.toFixed(1) + "px"; }
  }
  function render(name, on, where) {
    place();
    var body = document.body;
    body.classList.toggle("asma-on", !!on);
    body.classList.toggle("asma-main", !!on && where !== "content");
    ["asmaRd", "asmaTop"].forEach(function (id) {
      var el = document.getElementById(id); if (!el) return;
      var n = el.querySelector(".as-n");
      if (n.getAttribute("data-n") !== name) {
        // الاسم المركّب على سطرين («ذو الجلال» / «والإكرام») ليبقى خطه كبيراً مقروءاً من بعيد
        var w = name.split(" "), cut = w.length > 2 ? 2 : 1;
        if (w.length > 1) { n.innerHTML = ""; n.appendChild(document.createTextNode(w.slice(0, cut).join(" "))); n.appendChild(document.createElement("br")); n.appendChild(document.createTextNode(w.slice(cut).join(" "))); }
        else n.textContent = name;
        n.setAttribute("data-n", name); n.classList.toggle("two", w.length > 1);
        el.setAttribute("aria-label", "من أسماء الله الحسنى: " + name); el.classList.remove("swap"); void el.offsetWidth; el.classList.add("swap"); }
    });
  }
  var fitAt = 0, fitKey = "";
  api.tick = function (d, ns, t, S) {
    var on = S && S.asmaBadge !== false, where = (S && S.asmaWhere) || "both";
    if (!on) { if (document.body.classList.contains("asma-on")) render(shown, false, where); return; }
    var pk = period(d, ns, t);
    if (pk !== lastPk || !st) {
      st = step(st || load(), pk);
      if (st.changed) save(st);
      lastPk = pk;
    }
    var name = NAMES[st.i];
    render(name, true, where);
    shown = name;
    var k = name + "|" + innerWidth + "x" + innerHeight + "|" + document.body.className.length;
    if (k !== fitKey || Date.now() - fitAt > 15000) {
      fitKey = k; fitAt = Date.now();
      ["asmaRd", "asmaTop"].forEach(function (id) { var el = document.getElementById(id); if (el && el.offsetWidth) fitName(el); });
    }
  };
  api.current = function () { return st ? NAMES[st.i] : ""; };
})(typeof window !== "undefined" ? window : globalThis);
