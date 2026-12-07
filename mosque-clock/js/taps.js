/*
 * الإصدار ١٦٫٣: النقر على أجزاء الشاشة، والإعدادات السريعة، وإيقاظ وضع السكون.
 *
 * - النقر على الساعة: الثواني مخفية ← صغيرة ← بحجم الدقائق ← مخفية (يُحفظ الاختيار).
 * - النقر على التاريخ: الهجري والميلادي ← الهجري ← الميلادي.
 * - النقر على الصلاة القادمة: العدّ التنازلي ← موعد الأذان ← موعد الإقامة.
 * - النقر المطوّل على الساعة (أو الضغط المطوّل على «موافق» وهي محددة): الإعدادات السريعة.
 * - في وضع السكون: أي نقرة أو «موافق» توقظ الشاشة مدة محددة ثم تعود للسكون.
 * - الريموت: الأسهم تنقل التحديد بين التاريخ والساعة والصلاة القادمة، و«موافق» يعمل عمل النقرة،
 *   والرجوع يلغي التحديد أو يغلق الإعدادات السريعة.
 * يعمل على متصفحات التلفاز القديمة (بلا ميزات CSS أو JS حديثة).
 */
(function () {
  var params = new URLSearchParams(location.search);
  if (params.get("preview") === "1") return; // معاينة صفحة الإعدادات لا تُحفظ منها الإعدادات
  var $ = function (id) { return document.getElementById(id); };
  var LONG_MS = 700;

  function S() { return (window.ClockApp && ClockApp.S) || {}; }
  function change(fn) {
    var n = JSON.parse(JSON.stringify(S()));
    fn(n);
    if (window.ClockConfig) ClockConfig.save(n);
    if (window.ClockApp) ClockApp.setSettings(n);
    renderPanel();
  }

  // ——— الأفعال ———
  var SEC = ["off", "small", "same"], DATES = ["both", "hijri", "greg"], HERO = ["countdown", "adhan", "iqama"];
  function secMode(s) { return s.showSeconds === false ? "off" : (s.secondsSize === "same" ? "same" : "small"); }
  function nextOf(list, v) { return list[(list.indexOf(v) + 1) % list.length]; }
  var ACT = {
    clock: function () {
      change(function (n) { var m = nextOf(SEC, secMode(n)); n.showSeconds = m !== "off"; if (m !== "off") n.secondsSize = m; });
      say(["الثواني مخفية", "الثواني صغيرة", "الثواني بحجم الدقائق"][SEC.indexOf(secMode(S()))]);
    },
    date: function () {
      change(function (n) { n.dateShow = nextOf(DATES, n.dateShow || "both"); });
      say({ both: "التاريخ: الهجري والميلادي", hijri: "التاريخ: الهجري", greg: "التاريخ: الميلادي" }[S().dateShow || "both"]);
    },
    // الإصدار ١٦٫٥: شعار الساعة يبدّل التوزيعة، وبطاقة الفجر تبدّل الخلفية
    layout: function () {
      change(function (n) { n.layout = n.layout === "split" ? "arc" : "split"; });
      var l = S().layout;
      say(l === "split" ? "التوزيعة: المقسوم (الساعة والجدول)" : "التوزيعة: قوس السماء");
    },
    fajr: function () { if (window.ClockLook && ClockLook.bgCycle) ClockLook.bgCycle(1); },
    hero: function () {
      change(function (n) { n.heroMode = nextOf(HERO, n.heroMode || "countdown"); });
      say({ countdown: "الصلاة القادمة: العدّ التنازلي", adhan: "الصلاة القادمة: موعد الأذان", iqama: "الصلاة القادمة: موعد الإقامة" }[S().heroMode || "countdown"]);
    }
  };

  // رسالة قصيرة أسفل الشاشة
  var sayT;
  function say(msg) {
    var el = $("tapSay");
    if (!el) { el = document.createElement("div"); el.id = "tapSay"; el.className = "tap-say"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.textContent = msg; el.hidden = false;
    clearTimeout(sayT); sayT = setTimeout(function () { el.hidden = true; }, 2200);
  }

  // ——— العناصر القابلة للنقر ———
  function targets() {
    var list = [], d = document.querySelector("#board .top .dates"), c = $("clockBox"), h = $("hero");
    if (d) { d.dataset.tap = "date"; list.push(d); }
    if (c) { c.dataset.tap = "clock"; list.push(c); }
    if (h) { h.dataset.tap = "hero"; list.push(h); }
    var bm = $("brandMark"), fj = document.querySelector("#prayers [data-tap=fajr]");
    if (bm && bm.getClientRects().length) list.push(bm);
    if (fj) list.push(fj);
    list.forEach(function (el) {
      if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
      el.setAttribute("role", "button");
      el.classList.add("tap-t");
    });
    return list;
  }
  var TITLES = { layout: "شعار الساعة: اضغط لتغيير التوزيعة", fajr: "الفجر: اضغط لتغيير الخلفية", date: "التاريخ: اضغط للتبديل بين الهجري والميلادي", clock: "الساعة: اضغط لتغيير الثواني، واضغط مطوّلاً للإعدادات السريعة", hero: "الصلاة القادمة: اضغط للتبديل بين العدّ التنازلي والأذان والإقامة" };
  function label() { targets().forEach(function (el) { el.setAttribute("aria-label", TITLES[el.dataset.tap]); el.title = TITLES[el.dataset.tap]; }); }
  // الإصدار ١٦٫٥: قفل اللمس (شاشة لمس في متناول المصلين): النقر لا يغيّر شيئاً، والضغط المطوّل على الساعة يبقى
  function locked() { return !!S().touchLock; }

  function blocked() {
    // لا نقرات على الأجزاء فوق الشاشات الكاملة والقراءة والقائمة
    var ov = $("overlay"), rd = $("reader"), q = document.querySelector(".quiet"), m = $("starMenu");
    return (ov && !ov.hidden) || (rd && !rd.hidden) || (q && !q.hidden) || (m && !m.hidden) || panelOpen();
  }

  // ——— الإيقاظ من السكون ———
  function wakeIfResting() {
    if (window.ClockApp && ClockApp.resting && ClockApp.wakeRest()) {
      var m = Math.max(0.5, +S().restWakeMinutes || 2);
      say("أُوقظت الشاشة " + (m >= 1 ? Math.round(m) + " د" : "قليلاً") + " ثم تعود للسكون");
      return true;
    }
    return false;
  }

  // ——— اللمس والفأرة ———
  var pressT = 0, longDone = false, pressEl = null;
  document.addEventListener("pointerdown", function (e) {
    if (wakeIfResting()) { e.preventDefault(); swallowClick = true; setTimeout(function () { swallowClick = false; }, 700); return; }
    var el = e.target.closest && e.target.closest(".tap-t");
    if (!el || blocked()) return;
    pressEl = el; longDone = false; clearTimeout(pressT);
    if (el.dataset.tap === "clock") pressT = setTimeout(function () { longDone = true; openPanel(); }, LONG_MS);
  }, true);
  function cancelPress() { clearTimeout(pressT); }
  document.addEventListener("pointerup", cancelPress, true);
  document.addEventListener("pointercancel", cancelPress, true);
  var swallowClick = false;
  document.addEventListener("click", function (e) {
    if (swallowClick) { swallowClick = false; e.preventDefault(); e.stopPropagation(); return; }
    var el = e.target.closest && e.target.closest(".tap-t");
    if (!el || blocked() || el !== pressEl) return;
    pressEl = null;
    if (longDone) { longDone = false; return; }
    e.preventDefault(); e.stopPropagation();
    if (locked()) { say("اللمس مقفل. اضغط مطوّلاً على الساعة للإعدادات السريعة"); return; }
    ACT[el.dataset.tap]();
    if (el.blur && document.activeElement === el) el.blur(); // لا إطار تحديد بعد نقرة الفأرة
  }, true);

  // ——— الريموت ولوحة المفاتيح ———
  function isEnter(e) { return e.key === "Enter" || e.key === " " || e.keyCode === 13 || e.keyCode === 23 || e.keyCode === 66; }
  function isBack(e) { return e.key === "Escape" || e.key === "Backspace" || e.key === "GoBack" || e.key === "BrowserBack" || e.keyCode === 4 || e.keyCode === 27; }
  var ARROWS = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  function move(dir) {
    var list = targets().filter(function (el) { return el.getClientRects().length; });
    if (!list.length) return;
    var cur = document.activeElement;
    if (list.indexOf(cur) < 0) { list[list.length > 1 ? 1 : 0].focus(); return; } // أول ضغطة: الساعة
    var a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2, best = null, bd = 1e9;
    list.forEach(function (el) {
      if (el === cur) return;
      var b = el.getBoundingClientRect(), dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay;
      var along = dx * dir[0] + dy * dir[1];
      if (along <= 4) return;
      var d = along + Math.abs(dir[0] ? dy : dx) * 2;
      if (d < bd) { bd = d; best = el; }
    });
    if (!best) { // لا عنصر في هذا الاتجاه: ندور بالترتيب
      var i = list.indexOf(cur), step = dir[0] + dir[1] > 0 ? 1 : -1;
      best = list[(i + step + list.length) % list.length];
    }
    best.focus();
  }

  var keyT = 0, keyLong = false, keyEl = null;
  // يُستدعى أيضاً من js/android-app.js قبل فتح القائمة بزر «موافق»
  function onEnter(e) {
    if (wakeIfResting()) { e.preventDefault(); return true; }
    var el = document.activeElement;
    if (!el || !el.classList || !el.classList.contains("tap-t") || blocked()) return false;
    e.preventDefault();
    if (e.repeat) return true;
    keyEl = el; keyLong = false; clearTimeout(keyT);
    if (el.dataset.tap === "clock") keyT = setTimeout(function () { keyLong = true; openPanel(); }, LONG_MS);
    else { keyEl = null; ACT[el.dataset.tap](); }
    return true;
  }
  addEventListener("keydown", function (e) {
    if (panelOpen()) return panelKey(e);
    if (isEnter(e)) { if (onEnter(e)) e.stopImmediatePropagation(); return; }
    if (window.ClockApp && ClockApp.resting && (ARROWS[e.key] || isBack(e))) { wakeIfResting(); e.preventDefault(); return; }
    var el = document.activeElement, on = el && el.classList && el.classList.contains("tap-t");
    if (isBack(e) && on) { e.preventDefault(); e.stopImmediatePropagation(); el.blur(); return; }
    if (ARROWS[e.key] && !blocked() && (on || el === document.body || !el)) { e.preventDefault(); move(ARROWS[e.key]); }
  });
  addEventListener("keyup", function (e) {
    if (!isEnter(e) || !keyEl) return;
    clearTimeout(keyT);
    var el = keyEl; keyEl = null;
    if (!keyLong) ACT[el.dataset.tap]();
  });

  // ——— الإعدادات السريعة ———
  var panel = null, panelT = 0;
  function panelOpen() { return panel && !panel.hidden; }
  var ROWS = [
    { id: "sec", name: "الثواني", val: function (s) { return { off: "مخفية", small: "صغيرة", same: "بحجم الدقائق" }[secMode(s)]; }, act: function () { ACT.clock(); } },
    { id: "date", name: "التاريخ", val: function (s) { return { both: "الهجري والميلادي", hijri: "الهجري فقط", greg: "الميلادي فقط" }[s.dateShow || "both"]; }, act: function () { ACT.date(); } },
    { id: "hero", name: "الصلاة القادمة", val: function (s) { return { countdown: "العدّ التنازلي", adhan: "موعد الأذان", iqama: "موعد الإقامة" }[s.heroMode || "countdown"]; }, act: function () { ACT.hero(); } },
    { id: "night", name: "سكون الليل", val: function (s) { return s.nightRest ? "مفعّل" : "متوقف"; }, act: function () { change(function (n) { n.nightRest = !n.nightRest; }); } },
    { id: "day", name: "سكون الضحى", val: function (s) { return s.dayRest ? "مفعّل" : "متوقف"; }, act: function () { change(function (n) { n.dayRest = !n.dayRest; }); } },
    { id: "size", name: "حجم ساعة السكون", val: function (s) { return Math.round((+s.restClockScale || 1) * 100) + "٪"; }, step: function (d) { change(function (n) { n.restClockScale = Math.round(Math.max(0.5, Math.min(2, (+n.restClockScale || 1) + d * 0.1)) * 10) / 10; }); } },
    { id: "dim", name: "سطوع السكون", val: function (s) { return Math.round((s.restDim == null ? 0.55 : +s.restDim) * 100) + "٪"; }, step: function (d) { change(function (n) { n.restDim = Math.round(Math.max(0.2, Math.min(1, (n.restDim == null ? 0.55 : +n.restDim) + d * 0.05)) * 100) / 100; }); } },
    { id: "rdate", name: "تاريخ السكون", val: function (s) { return s.restShowDate !== false ? "ظاهر" : "مخفي"; }, act: function () { change(function (n) { n.restShowDate = n.restShowDate === false; }); } },
    { id: "try", name: "معاينة السكون ١٠ ثوانٍ", val: function () { return "▶"; }, act: function () { closePanel(); if (window.ClockApp && ClockApp.previewRest) ClockApp.previewRest(10); } },
    { id: "iqprev", name: "معاينة عدّ الإقامة", val: function () { return window.ClockApp && ClockApp.previewingIqama ? "■" : "▶"; }, act: function () { closePanel(); if (window.ClockApp && ClockApp.previewIqama) { if (ClockApp.previewingIqama) ClockApp.stopPreviewIqama(); else ClockApp.previewIqama(); } } },
    { id: "layout", name: "التوزيعة", val: function (s) { return s.layout === "split" ? "المقسوم" : "قوس السماء"; }, act: function () { ACT.layout(); renderPanel(); } },
    { id: "bg", name: "الخلفية", val: function (s) { var b = window.ClockBackgrounds && ClockBackgrounds.find(s.background); return s.background === "auto" ? "السماء الحية" : s.background === "daily" ? "تتغير كل يوم" : s.background === "archi" ? "معمارية حسب الصلاة" : b ? b.name : s.background; }, act: function () { ACT.fajr(); setTimeout(renderPanel, 50); } },
    { id: "lock", name: "قفل اللمس", val: function (s) { return s.touchLock ? "مقفل" : "مفتوح"; }, act: function () { change(function (n) { n.touchLock = !n.touchLock; }); } },
    { id: "all", name: "كل الإعدادات", val: function () { return "←"; }, act: function () { location.href = "settings.html"; } },
    { id: "close", name: "إغلاق", val: function () { return ""; }, act: function () { closePanel(); } }
  ];
  function buildPanel() {
    panel = document.createElement("div");
    panel.id = "quickPanel"; panel.className = "quick-panel"; panel.hidden = true;
    panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "الإعدادات السريعة");
    var h = '<div class="qp-box"><div class="qp-head">الإعدادات السريعة</div><div class="qp-list">';
    ROWS.forEach(function (r) {
      if (r.step) h += '<div class="qp-row qp-step" data-id="' + r.id + '"><span class="qp-n">' + r.name + '</span><button type="button" class="qp-b" data-d="-1" aria-label="أصغر">−</button><b class="qp-v"></b><button type="button" class="qp-b" data-d="1" aria-label="أكبر">+</button></div>';
      else h += '<button type="button" class="qp-row qp-b" data-id="' + r.id + '"><span class="qp-n">' + r.name + '</span><b class="qp-v"></b></button>';
    });
    h += '</div><div class="qp-hint">الأسهم للتنقل • «موافق» للتغيير • الرجوع للإغلاق</div></div>';
    panel.innerHTML = h;
    document.body.appendChild(panel);
    panel.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest(".qp-b");
      if (!b) { if (e.target === panel) closePanel(); return; }
      e.preventDefault(); e.stopPropagation();
      var row = b.closest("[data-id]"), r = rowOf(row.dataset.id);
      if (r.step) r.step(+b.dataset.d); else r.act();
      keepOpen();
    });
  }
  function rowOf(id) { for (var i = 0; i < ROWS.length; i++) if (ROWS[i].id === id) return ROWS[i]; return null; }
  function renderPanel() {
    if (!panel) return;
    var s = S();
    [].forEach.call(panel.querySelectorAll("[data-id]"), function (row) { var r = rowOf(row.dataset.id); row.querySelector(".qp-v").textContent = r.val(s); });
  }
  function keepOpen() { clearTimeout(panelT); panelT = setTimeout(closePanel, 45000); }
  function openPanel() {
    if (!panel) buildPanel();
    renderPanel(); panel.hidden = false; document.body.classList.add("qp-open");
    var first = panel.querySelector(".qp-b"); if (first) first.focus();
    keepOpen();
  }
  function closePanel() {
    if (!panel || panel.hidden) return;
    panel.hidden = true; document.body.classList.remove("qp-open"); clearTimeout(panelT);
    var c = $("clockBox"); if (c && c.focus) c.focus();
  }
  function panelKey(e) {
    keepOpen();
    var items = [].slice.call(panel.querySelectorAll(".qp-b")), i = items.indexOf(document.activeElement);
    if (isBack(e)) { e.preventDefault(); e.stopImmediatePropagation(); closePanel(); return; }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault(); e.stopImmediatePropagation();
      // ننتقل بين الصفوف لا بين زرّي «−» و«+» في الصف نفسه
      var cur = i < 0 ? null : items[i].closest("[data-id]"), step = e.key === "ArrowDown" ? 1 : -1, j = i;
      do { j = (j + step + items.length) % items.length; } while (cur && items[j].closest("[data-id]") === cur && j !== i);
      items[j].focus(); return;
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      var row = i >= 0 && items[i].closest(".qp-step");
      e.preventDefault(); e.stopImmediatePropagation();
      if (row) { rowOf(row.dataset.id).step(e.key === "ArrowLeft" ? 1 : -1); keepOpen(); } // يسار = أكبر في الواجهة العربية
      else { var k = i < 0 ? 0 : (i + (e.key === "ArrowLeft" ? 1 : -1) + items.length) % items.length; items[k].focus(); } // عمودان: يسار/يمين ينتقلان
      return;
    }
    if (isEnter(e)) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.repeat || i < 0) return;
      items[i].click();
    }
  }

  window.ClockTaps = { say: say, onEnter: function (e) { if (panelOpen()) return false; return onEnter(e); }, open: openPanel, close: closePanel, act: function (k) { ACT[k](); }, isOpen: panelOpen };

  function init() { targets(); label(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  setTimeout(init, 1500); // بعد نقل الساعة والصلاة القادمة إلى قلب القوس
})();
