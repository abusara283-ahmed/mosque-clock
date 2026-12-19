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
    if (!on()) { if (el.style.getPropertyValue("--dl-fit")) el.style.removeProperty("--dl-fit"); last = ""; return; }
    var key = el.textContent + "|" + el.clientWidth + "|" + innerWidth + "x" + innerHeight + "|" + document.body.className;
    if (key === last && !force) return;
    el.style.setProperty("--dl-fit", "1");
    var cw = el.clientWidth, sw = el.scrollWidth;
    var k = 1;
    if (cw > 0 && sw > cw + 1) k = Math.max(0.5, Math.floor(cw / sw * 0.98 * 100) / 100);
    el.style.setProperty("--dl-fit", String(k));
    // تحقق ثانٍ: إن بقي أعرض (خطوط لم تكتمل) يُصغَّر مرة أخرى
    if (k < 1 && el.scrollWidth > el.clientWidth + 1) el.style.setProperty("--dl-fit", String(Math.max(0.5, k * el.clientWidth / el.scrollWidth * 0.98)));
    last = el.textContent + "|" + el.clientWidth + "|" + innerWidth + "x" + innerHeight + "|" + document.body.className;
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
