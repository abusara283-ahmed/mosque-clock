/* الإصدار ١٦٫١٠: صفحة «حالة الوقت» في الإعدادات */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  if (!$("tsInfo") || !window.ClockSync) return;
  var B = window.ClockTimeBadge, AR = "٠١٢٣٤٥٦٧٨٩";
  function ar(s) { return String(s).replace(/[0-9]/g, function (d) { return AR[d]; }).replace(".", "٫"); }
  function sgn(x, dig) { return (x > 0 ? "+" : x < 0 ? "−" : "") + ar(Math.abs(x).toFixed(dig == null ? 1 : dig)); }
  var LEVEL = { green: "🟢 متزامن", yellow: "🟡 يحتاج مزامنة", gray: "⚪ وقت الجهاز (لم يُزامَن)", red: "🔴 وقت الجهاز غير صحيح" };
  var PER = { day: "يومياً", week: "أسبوعياً", month: "شهرياً" };
  function toast(t) { var el = $("toast"); if (!el) return; el.textContent = t; el.classList.add("show"); setTimeout(function () { el.classList.remove("show"); }, 2200); }
  function render() {
    var s = ClockSync.status(), L = [];
    L.push("الحالة: " + (s.syncing ? "🟡 جارٍ المزامنة…" : LEVEL[s.level] || s.level));
    L.push("الوقت المعروض: " + ar(new Date(ClockSync.now()).toLocaleTimeString("en-GB")) + (s.acc != null ? "   الدقة المقدّرة " + B.accText(s.acc) : ""));
    L.push("المصدر: " + B.srcName(s.source) + (s.lastSync ? " • آخر مزامنة " + B.ago(s.since) : ""));
    L.push("الفارق عن ساعة الجهاز: " + sgn(s.offset / 1000) + " ث");
    if (s.rate != null) {
      L.push("انحراف ساعة الجهاز المقيس: " + sgn(s.rate * 864e5 / 1000, 2) + " ث يومياً" + (s.autoComp ? " • يُعوَّض تلقائياً" : s.compOff ? " • التعويض متوقف (من الخيار أدناه)" : " • التعويض متوقف (التصحيح المجدول مفعّل)"));
      L.push("مدة القياس: " + ar((s.rateSpan / 864e5).toFixed(1)) + " يوم من " + ar(s.points) + " قياس" + (s.segs > 1 ? " في " + ar(s.segs) + " فترات" : ""));
      if (s.autoComp) L.push("التعويض المضاف منذ آخر مزامنة: " + sgn(s.comp / 1000) + " ث");
    } else L.push("انحراف ساعة الجهاز: يُقاس بعد مزامنتين بينهما ٦ ساعات على الأقل، أو ضبطين يدويين متباعدين (" + ar(s.points) + " قياس حتى الآن)");
    if (s.steps) L.push("قفزات ساعة الجهاز المكتشفة: " + ar(s.steps) + " (حُفظ الوقت الصحيح معها)");
    if (s.nightly.sec) L.push("التصحيح المجدول: " + sgn(s.nightly.sec) + " ث " + PER[s.nightly.period] + (s.nightly.slewing ? " • يُطبَّق الآن" : ""));
    if (s.manual) L.push("ضبط يدوي منذ آخر مزامنة: " + sgn(s.manual / 1000) + " ث");
    $("tsInfo").textContent = L.join("\n");
    var per = $("tsNightPeriod").value, sug = ClockSync.suggest(per);
    $("tsSuggest").textContent = sug == null ? "المقترح يظهر بعد قياس انحراف الجهاز (مزامنتان بينهما ٦ ساعات على الأقل)." : "المقترح من الانحراف المقيس: " + sgn(sug) + " ث " + PER[per] + ".";
    $("tsUseSuggest").hidden = sug == null || !sug;
    $("tsUseSuggest").dataset.v = sug == null ? "" : sug;
  }
  var cur = ClockSync.status().nightly;
  $("tsNightSec").value = cur.sec || "";
  $("tsNightPeriod").value = cur.period || "day";
  $("tsNightPeriod").onchange = render;
  $("tsComp").checked = !ClockSync.status().compOff;
  $("tsComp").onchange = function () { ClockSync.setAutoComp(this.checked); toast(this.checked ? "شُغّل التعويض التلقائي" : "أُوقف التعويض التلقائي"); render(); };
  $("tsSync").onclick = function () { ClockSync.sync(); toast("جارٍ المزامنة…"); setTimeout(render, 1200); setTimeout(render, 6000); setTimeout(render, 17000); };
  [].forEach.call(document.querySelectorAll("[data-ts]"), function (b) {
    b.onclick = function () { var d = +b.getAttribute("data-ts"); ClockSync.adjust(d); toast("ضُبط الوقت " + sgn(d / 1000) + " ث"); render(); };
  });
  $("tsNightSave").onclick = function () {
    ClockSync.setNightly(+$("tsNightSec").value || 0, $("tsNightPeriod").value);
    toast(+$("tsNightSec").value ? "حُفظ التصحيح المجدول" : "أُوقف التصحيح المجدول"); render();
  };
  $("tsUseSuggest").onclick = function () { $("tsNightSec").value = this.dataset.v; $("tsNightSave").onclick(); };
  $("tsReset").onclick = function () { if (!confirm("مسح قياسات الوقت (الفارق والانحراف المقيس) والبدء من جديد؟")) return; ClockSync.resetModel(); ClockSync.sync(); render(); };
  ClockSync.onChange(render);
  render(); setInterval(render, 1000);
})();
