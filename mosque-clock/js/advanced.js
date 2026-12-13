/*
 * الإصدار ١٦٫٨: «الإعدادات المتقدمة»
 * الإعدادات التي لا يحتاجها أغلب المساجد تُنقل من أقسامها إلى تبويب مستقل في آخر القائمة، وتبقى تعمل بقيمها الافتراضية.
 * لا يُحذف شيء: الخانة نفسها (بعناصرها ومستمعاتها) تُنقل كما هي، فتُحفظ وتُقرأ كما كانت.
 * والخانة المكررة في قسمين يبقى ظهورها الأول فقط (والنسختان متزامنتان أصلاً).
 * زر «إعادة الإعدادات المتقدمة إلى الافتراضي» يعيد قيمها فقط، ثم «حفظ».
 */
(function () {
  var ADV = ["bigHall", "contrast", "perfMode", "dateShow", "heroMode", "restClockScale", "restDim", "restShowDate", "restWakeMinutes", "hideCursorSeconds", "clockCheck", "autoFullscreen", "dailyReload", "dailyReloadAt", "watchdog", "netAlertMinutes", "menuIcon", "updateUrl", "tableHead", "tableHeadName", "dateRow", "layoutRotateMinutes", "clockStyle", "ampmPos", "clockWeight", "smartFit", "bgDim", "bgBlur", "fridayLeadMinutes", "khutbaStartAfter", "archAuto", "digitAnim", "headFont", "banner", "bannerStyle", "bannerName", "bannerText", "bannerHeight", "cardCountdown", "cardGap", "seasonTheme", "seasonOrnament", "fontUnify", "heroArc", "softFade", "warmNight", "warmStrength", "viewDistance", "screenInches", "quietSeconds", "quietMaxMinutes", "khushooDim", "quietFooter", "quietSunrise", "iqamaPreSound", "lessonLead", "dayline", "englishNames", "readSpeed", "maxAyat", "tafsirRotate", "postOrder", "annMode", "tickerAlways", "tickerDir", "occSlide", "occEveryMinutes", "occSeconds", "nightDim", "verifyWarn", "liteMode", "elevation", "fajrAngle", "ishaAngle", "ishaFixedMinutes", "maghribAfterSunset", "iqamaRound", "dimDuringPrayer", "theme", "slideSeconds", "showSlides", "customMessages", "adhanAudio", "pixelShift", "patterns", "cinematic", "feedUrl", "feedEveryMinutes", "tableWarnDays", "selfCheckAt", "selfCheck"];
  window.MC_ADVANCED_KEYS = ADV;
  var KEEP_DUP = { hijriOffset: 1 }; // نسخ مرتبطة ببعضها في صفحة التاريخ
  var $ = function (id) { return document.getElementById(id); };
  function rowOf(el) {
    var l = el.closest("label");
    if (l && l.querySelectorAll("[data-k]").length === 1) return l;
    return null;
  }
  function tabName(sec) {
    var b = sec && document.querySelector('#tabs [data-t="' + sec.dataset.tab + '"] span');
    return b ? b.textContent.trim() : "";
  }
  function headOf(row) {
    // أقرب عنوان قبل الخانة داخل قسمها
    var sec = row.closest("section"), hs = sec ? sec.querySelectorAll("h2, h3") : [], best = null;
    for (var i = 0; i < hs.length; i++) {
      if (hs[i].compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING) best = hs[i];
    }
    var t = best ? best.cloneNode(true) : null;
    if (t) [].forEach.call(t.querySelectorAll(".new, .v8"), function (x) { x.remove(); });
    return t ? t.textContent.trim() : "";
  }
  function getDef(path) { return path.split(".").reduce(function (a, k) { return a == null ? a : a[k]; }, window.CLOCK_DEFAULTS || {}); }

  function build() {
    var main = document.querySelector("main"), tabs = $("tabs");
    if (!main || !tabs || $("advSec")) return;
    // ١) الخانات المكررة: يبقى الظهور الأول
    var seen = {}, hiddenDup = 0;
    [].forEach.call(document.querySelectorAll("main [data-k]"), function (el) {
      var k = el.dataset.k;
      if (seen[k] && !KEEP_DUP[k] && ADV.indexOf(k) < 0) { var r = rowOf(el); if (r && !r.hidden) { r.hidden = true; r.dataset.dup = "1"; hiddenDup++; } }
      seen[k] = 1;
    });
    // ٢) التبويب
    var btn = document.createElement("button");
    btn.type = "button"; btn.setAttribute("role", "tab"); btn.dataset.t = "advanced";
    btn.innerHTML = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg><span>متقدمة</span>';
    tabs.appendChild(btn);
    var grid = $("homeGrid");
    if (grid) {
      var tile = document.createElement("button");
      tile.type = "button"; tile.className = "home-tile adv-tile"; tile.setAttribute("role", "listitem"); tile.dataset.go = "advanced";
      tile.innerHTML = btn.querySelector("svg").outerHTML + "<b>الإعدادات المتقدمة</b><small>تعمل بقيم مضبوطة مسبقاً، ولا يحتاجها أغلب المساجد</small>";
      grid.appendChild(tile);
    }
    var sec = document.createElement("section");
    sec.dataset.tab = "advanced"; sec.id = "advSec";
    sec.innerHTML = '<h2>الإعدادات المتقدمة <span class="new">١٦٫٨</span></h2>' +
      '<p class="hint" style="margin-top:0">هذه الإعدادات تعمل بقيم مضبوطة مسبقاً تناسب أغلب المساجد، فلا داعي لتغييرها. نُقلت هنا لتبقى الأقسام الأخرى قصيرة وواضحة. اضغط «حفظ» بعد أي تعديل.</p>' +
      '<div class="row"><button type="button" class="ghost" id="advReset">إعادة الإعدادات المتقدمة إلى الافتراضي</button><span class="hint" id="advCount"></span></div>' +
      '<div id="advBody"></div>';
    main.appendChild(sec);
    var body = sec.querySelector("#advBody"), groups = {}, moved = 0;
    ADV.forEach(function (k) {
      var el = document.querySelector('main section:not(#advSec) [data-k="' + k + '"]');
      if (!el) return;
      var row = rowOf(el); if (!row) return;
      var from = row.closest("section"), g = tabName(from) + (headOf(row) ? " ← " + headOf(row) : "");
      if (!groups[g]) {
        var box = document.createElement("div"); box.className = "adv-group";
        var h = document.createElement("h3"); h.textContent = g; box.appendChild(h);
        var gr = document.createElement("div"); gr.className = "grid"; box.appendChild(gr);
        body.appendChild(box); groups[g] = gr;
      }
      row.hidden = false; row.dataset.adv = k; row.removeAttribute("style");
      groups[g].appendChild(row); moved++;
      // النسخ الأخرى من الخانة نفسها تُخفى (متزامنة معها)
      [].forEach.call(document.querySelectorAll('main section:not(#advSec) [data-k="' + k + '"]'), function (o) { var r = rowOf(o); if (r) { r.hidden = true; r.dataset.dup = "1"; } });
    });
    sec.querySelector("#advCount").textContent = moved + " إعداداً";
    // عنوان صار بلا خانات بعد النقل: يُخفى إن لم يبقَ بعده شيء ظاهر حتى العنوان التالي
    [].forEach.call(document.querySelectorAll("main section:not(#advSec)"), function (s) {
      [].forEach.call(s.querySelectorAll(".grid"), function (g) {
        if (g.children.length && ![].some.call(g.children, function (c) { return !c.hidden; })) g.hidden = true;
      });
    });
    $("advReset").addEventListener("click", function () {
      if (!confirm("إعادة الإعدادات المتقدمة وحدها إلى قيمها الافتراضية؟")) return;
      [].forEach.call(sec.querySelectorAll("[data-k]"), function (el) {
        var v = getDef(el.dataset.k);
        if (el.type === "checkbox") el.checked = !!v;
        else if (el.dataset.type === "lines") el.value = (v || []).join("\n");
        else el.value = v == null ? "" : v;
        el.dispatchEvent(new Event("change", { bubbles: true }));
        el.dispatchEvent(new Event("input", { bubbles: true }));
      });
      sec.querySelector("#advCount").textContent = "أُعيدت القيم الافتراضية، اضغط «حفظ»";
    });
    window.MC_ADVANCED = { moved: moved, duplicates: hiddenDup };
  }
  build();
})();
