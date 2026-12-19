/*
 * الإصدار ١٨: سطر التاريخ الواحد في الوضع الأفقي يصغر تلقائياً ليبقى سطراً واحداً (لا ينكسر أبداً).
 * يقيس عرض السطر بخطه الكامل ثم يضبط --dl-fit (٠٫٥ – ١). ES5 فقط.
 */
(function () {
  if (typeof document === "undefined") return;
  var last = "";
  function on() {
    var b = document.body;
    return b.classList.contains("date-line") && !b.classList.contains("portrait") && !b.classList.contains("lay-split") && b.getAttribute("data-layout") === "arc";
  }
  function fit(force) {
    var el = document.getElementById("dates");
    if (!el) return;
    if (!on()) {
      if (el.style.getPropertyValue("--dl-fit")) el.style.removeProperty("--dl-fit");
      var nm = document.getElementById("mosqueName"); if (nm && last) nm.style.fontSize = "";
      last = ""; return;
    }
    var key = el.textContent + "|" + el.clientWidth + "|" + innerWidth + "x" + innerHeight + "|" + document.body.className;
    if (key === last && !force) return;
    fitName();
    el.style.setProperty("--dl-fit", "1");
    // ١٨٫٢: عرض المحتوى من مستطيلات العناصر (الفيض نحو اليمين في اتجاه RTL لا يظهر في scrollWidth)
    function over() {
      var r = el.getBoundingClientRect(), lo = Infinity, hi = -Infinity;
      for (var i = 0; i < el.children.length; i++) { var q = el.children[i].getBoundingClientRect(); if (q.width) { lo = Math.min(lo, q.left); hi = Math.max(hi, q.right); } }
      return { need: hi - lo, have: r.width - 2 };
    }
    var k = 1, o = over();
    for (var i = 0; i < 4 && o.need > o.have && k > 0.5; i++) {
      k = Math.max(0.5, Math.floor(k * o.have / o.need * 0.98 * 100) / 100);
      el.style.setProperty("--dl-fit", String(k)); o = over();
    }
    last = el.textContent + "|" + el.clientWidth + "|" + innerWidth + "x" + innerHeight + "|" + document.body.className;
  }
  // ١٨٫٢: اسم المسجد الطويل يصغر ليبقى في نصف العرض سطراً واحداً، فلا يغطي التاريخ
  function fitName() {
    var n = document.getElementById("mosqueName"), m = n && n.parentNode;
    if (!n || !m) return;
    n.style.fontSize = "";
    var base = parseFloat(getComputedStyle(n).fontSize) || 16, k = 1;
    for (var i = 0; i < 5 && m.scrollWidth > m.clientWidth + 1 && k > 0.55; i++) {
      k = Math.max(0.55, k * (1 - (m.scrollWidth - m.clientWidth) / n.scrollWidth) * 0.98);
      n.style.fontSize = (base * k).toFixed(1) + "px";
    }
  }
  window.ClockDateLine = { fit: fit };
  addEventListener("resize", function () { setTimeout(function () { fit(true); }, 120); });
  document.addEventListener("DOMContentLoaded", function () {
    setTimeout(function () { fit(true); }, 600);
    setTimeout(function () { fit(true); }, 2500);
    setInterval(function () { fit(false); }, 3000);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fit(true); });
  });
})();
