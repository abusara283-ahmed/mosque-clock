/*
 * الإصدار ١٢: شاشة الإقامة الهادئة (وضع الخشوع «شاشة سوداء هادئة»).
 * سواد تام، وساعة كبيرة خافتة في الوسط، وتحتها التاريخان الهجري والميلادي في سطر واحد،
 * ومواقيت الأذان في تذييل صغير خافت تتميّز فيه الصلاة الحالية وحدها بدرجة أعلى قليلاً.
 * بلا حركة ولا وميض: التحديث مرة في الثانية بتبديل النص فقط، وإزاحة صغيرة للموضع كل دقيقتين لحماية الشاشة.
 * الواجهة: ClockQuiet.show(data) ثم ClockQuiet.hide()، وClockQuiet.fitLine(el) لتصغير سطر طويل كي يبقى سطراً واحداً.
 */
(function () {
  var el = null, parts = {}, shown = false, lastFoot = "", lastShift = -1, lastFitMin = -1;

  function build() {
    el = document.createElement("div");
    el.id = "quiet"; el.className = "quiet"; el.hidden = true;
    el.setAttribute("aria-live", "off");
    el.innerHTML =
      '<div class="q-wrap" id="qWrap">' +
        '<div class="q-top" id="qTop"></div>' +
        '<div class="q-clock num" id="qClock"><span class="q-hm" id="qHm"></span><span class="q-sec" id="qSec"></span><span class="q-ap" id="qAp"></span></div>' +
        '<div class="q-date date-pair" id="qDate"></div>' +
        '<div class="q-foot" id="qFoot"></div>' +
      "</div>";
    document.body.appendChild(el);
    ["qWrap", "qTop", "qClock", "qHm", "qSec", "qAp", "qDate", "qFoot"].forEach(function (id) { parts[id] = document.getElementById(id); });
  }

  function set(node, txt) { if (node.textContent !== txt) node.textContent = txt; }

  // يصغّر خط السطر حتى يتسع في عرضه، فلا يُكسر التاريخان على سطرين أبداً
  function fitLine(node, minScale) {
    if (!node || !node.isConnected) return;
    node.style.fontSize = "";
    var w = node.clientWidth || (node.parentNode && node.parentNode.clientWidth) || 0;
    if (!w || node.scrollWidth <= w + 1) return;
    var base = parseFloat(getComputedStyle(node).fontSize) || 16;
    var s = Math.max(minScale || 0.55, (w - 2) / node.scrollWidth);
    node.style.fontSize = (base * s).toFixed(2) + "px";
  }

  // data: { hm, sec, ap, date (HTML من التاريخين), top, prayers: [{name, adhan, cls}], S, phase, minute }
  function show(d) {
    if (!el) build();
    var S = d.S || {};
    var level = S.quietBright === "medium" ? "medium" : (S.quietBright === "low" ? "low" : "dim");
    var cls = "quiet q-" + level + (d.phase === "before" ? " q-before" : " q-prayer") + (S.quietFooter === false ? " q-nofoot" : "") + (d.portrait ? " q-portrait" : "") + (d.preview ? " q-preview" : "");
    if (el.className !== cls) el.className = cls;
    if (!shown) { el.hidden = false; shown = true; lastFoot = ""; }
    set(parts.qHm, d.hm);
    set(parts.qSec, d.sec || "");
    parts.qSec.hidden = !d.sec;
    set(parts.qAp, d.ap || "");
    set(parts.qTop, d.top || "");
    if (parts.qDate.innerHTML !== d.date) { parts.qDate.innerHTML = d.date; fitLine(parts.qDate); }
    else if ((d.minute || 0) !== lastFitMin) fitLine(parts.qDate);
    lastFitMin = d.minute || 0;
    var fk = S.quietFooter === false ? "off" : JSON.stringify(d.prayers || []);
    if (fk !== lastFoot) {
      lastFoot = fk;
      parts.qFoot.innerHTML = S.quietFooter === false ? "" : (d.prayers || []).map(function (p) {
        return '<div class="q-p' + (p.cls ? " " + p.cls : "") + '"><b>' + p.name + '</b><span class="num">' + p.adhan + "</span></div>";
      }).join("");
    }
    // حماية الشاشة: إزاحة صغيرة كل دقيقتين بلا حركة (قفزة واحدة غير ملحوظة)
    var k = Math.floor((d.minute || 0) / 2) % 9;
    if (k !== lastShift) {
      lastShift = k;
      var dx = [0, 1, -1, 1, -1, 0, 1, -1, 0][k] * 1.6, dy = [0, -1, 1, 1, -1, 1, 0, 0, -1][k] * 1.6;
      parts.qWrap.style.transform = S.pixelShift === false && !d.forceShift ? "" : "translate(" + dx + "vmin," + dy + "vmin)";
    }
  }

  function hide() {
    if (!el || !shown) return;
    shown = false; el.hidden = true;
  }

  window.ClockQuiet = { show: show, hide: hide, fitLine: fitLine, get shown() { return shown; } };
})();
