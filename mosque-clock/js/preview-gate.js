/*
 * الإصدار ١٥٫١: معاينات صفحة الإعدادات عند الطلب.
 * كل معاينة ساعة كاملة تعمل داخل الصفحة. كانتا تُحمَّلان معاً من أول لحظة فتبطئان الإعدادات على صناديق التلفاز.
 * - على التلفاز والأجهزة الضعيفة: لا تُحمَّل المعاينة إلا بزر «▶ عرض المعاينة».
 * - على غيرها: تُحمَّل حين تظهر المعاينة على الشاشة فقط.
 * - في الحالتين: تُفرَّغ إن بقيت خارج الشاشة (أو في تبويب آخر) ١٠ ثوانٍ، وتعود حين تظهر.
 * الواجهة: ClockPreviewGate.set(iframe, url) بدل iframe.src = url.
 */
(function () {
  var BLANK = "about:blank", HIDE_MS = 10000;
  function weak() {
    var root = document.documentElement, A = window.MC_ANDROID || {};
    if (root.classList.contains("tv") || A.tv || A.mode === "screen") return true;
    try {
      var S = JSON.parse(localStorage.getItem("mosqueClock.settings.v1") || "{}");
      if (S.liteMode || S.perfMode === "saver") return true;
      var p = JSON.parse(localStorage.getItem("mosqueClock.perfAuto") || "null");
      if (p && p.mode === "saver" && (!S.perfMode || S.perfMode === "auto")) return true;
    } catch (e) {}
    return (navigator.deviceMemory && navigator.deviceMemory <= 2) || false;
  }
  var WEAK = weak(), items = [];

  function load(it) {
    if (it.loaded) return;
    it.loaded = true; it.btn.hidden = true;
    it.f.src = it.url;
  }
  function unload(it) {
    if (!it.loaded) return;
    it.loaded = false;
    it.f.src = BLANK;
    if (WEAK && !it.asked) it.btn.hidden = false;
  }
  function visibleNow(it) {
    var r = it.box.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
  }
  function onShow(it) {
    clearTimeout(it.t); it.t = 0;
    if (!WEAK || it.asked) load(it);
  }
  function onHide(it) {
    if (!it.loaded || it.t) return;
    it.t = setTimeout(function () { it.t = 0; if (!visibleNow(it)) unload(it); }, HIDE_MS);
  }
  function check() { items.forEach(function (it) { visibleNow(it) ? onShow(it) : onHide(it); }); }

  function init() {
    [].forEach.call(document.querySelectorAll("iframe[data-gate]"), function (f) {
      var box = f.parentNode, btn = document.createElement("button");
      btn.type = "button"; btn.className = "pv-gate"; btn.textContent = "▶ عرض المعاينة";
      box.appendChild(btn);
      var it = { f: f, box: box, btn: btn, url: f.getAttribute("data-gate"), loaded: false, asked: false, t: 0 };
      btn.hidden = !WEAK;
      btn.onclick = function () { it.asked = true; load(it); };
      f.__gate = it; items.push(it);
    });
    if (window.IntersectionObserver) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { var it = e.target.querySelector("iframe") && e.target.querySelector("iframe").__gate; if (it) (e.isIntersecting ? onShow : onHide)(it); });
      });
      items.forEach(function (it) { io.observe(it.box); });
    } else { addEventListener("scroll", check, { passive: true }); check(); }
    // تبديل التبويبات يخفي المعاينة دون تمرير: فحص دوري خفيف
    setInterval(check, 3000);
  }

  window.ClockPreviewGate = {
    weak: function () { return WEAK; },
    set: function (f, url) {
      var it = f && f.__gate;
      if (!it) { if (f) f.src = url; return; }
      it.url = url;
      if (it.loaded) f.src = url;
    },
    loaded: function (f) { return !!(f && f.__gate && f.__gate.loaded); }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
