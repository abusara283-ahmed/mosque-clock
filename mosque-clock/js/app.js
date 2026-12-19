/* منطق شاشة الساعة */
(function () {
  function eff(x) { return window.ClockContent && ClockContent.effective ? ClockContent.effective(x) : x; } // الإصدار ١٨: مفاتيح «المحتوى»
  var S = eff(ClockConfig.load());
  var C = window.CLOCK_CONTENT;
  var SCH = window.ClockSchedule;
  var $ = function (id) { return document.getElementById(id); };

  var NAMES = { fajr: "الفجر", sunrise: "الشروق", dhuhr: "الظهر", jumuah: "الجمعة", asr: "العصر", maghrib: "المغرب", isha: "العشاء" };
  // ——— الإصدار ١٤: لغة الواجهة (العربية، الإنجليزية، الأردية) ———
  var V14 = window.ClockV14;
  function L(k, a) { return V14 ? V14.t(k, S.uiLang, a) : k; }
  function applyLang() {
    var n = V14 ? V14.names(S.uiLang) : null;
    if (n) Object.keys(n).forEach(function (k) { NAMES[k] = n[k]; });
    var lg = V14 ? V14.lang(S.uiLang) : "ar";
    document.documentElement.lang = lg;
    ["ar", "en", "ur"].forEach(function (x) { document.body.classList.toggle("lang-" + x, x === lg); });
    [].forEach.call(document.querySelectorAll("[data-i18n]"), function (el) { el.textContent = L(el.dataset.i18n); });
  }
  applyLang();
  var NAMES_EN = { fajr: "Fajr", sunrise: "Sunrise", dhuhr: "Dhuhr", jumuah: "Jumu\u2019ah", asr: "Asr", maghrib: "Maghrib", isha: "Isha" };
  function en(key) { return S.englishNames ? (NAMES_EN[key] || "") : ""; }

  // ——— الوقت: ساعة الجهاز مصحّحة، أو محاكاة للاختبار: ?sim=2026-11-06T11:45:00&speed=10 ———
  var params = new URLSearchParams(location.search);
  var simStart = params.get("sim") ? new Date(params.get("sim")).getTime() : NaN;
  var speed = +params.get("speed") || 1;
  var realStart = Date.now();
  var simulating = !isNaN(simStart);
  var simRestOff = params.get("rest") === "0"; // لتجربة الشاشة الرئيسية ليلاً في المحاكاة
  function now() {
    if (simulating) return new Date(simStart + (Date.now() - realStart) * speed);
    return new Date(ClockSync.now());
  }

  // ——— التنسيق ———
  var AR = "٠١٢٣٤٥٦٧٨٩";
  function digits(str) {
    str = String(str);
    if (V14 && S.uiLang && S.uiLang !== "ar") return V14.digits(str, S.uiLang, S.arabicDigits);
    return S.arabicDigits ? str.replace(/[0-9]/g, function (d) { return AR[d]; }) : str;
  }
  function pad(n) { return String(n).padStart(2, "0"); }
  function fmtMin(m, withPeriod) {
    m = ((m % 1440) + 1440) % 1440;
    var h = Math.floor(m / 60), mm = m % 60;
    if (S.use24h) return '<span class="num">' + digits(pad(h) + ":" + pad(mm)) + "</span>";
    var p = h < 12 ? L("am") : L("pm"); h = h % 12 || 12;
    return '<span class="num">' + digits(h + ":" + pad(mm)) + "</span>" + (withPeriod ? "<small>" + p + "</small>" : "");
  }
  function fmtMinText(m) {
    m = ((m % 1440) + 1440) % 1440;
    var h = Math.floor(m / 60), mm = m % 60;
    if (S.use24h) return digits(pad(h) + ":" + pad(mm));
    var out = digits((h % 12 || 12) + ":" + pad(mm)) + " " + (h < 12 ? L("am") : L("pm"));
    return S.uiLang && S.uiLang !== "ar" ? "\u2066" + out + "\u2069" : out; // الإصدار ١٤: «6:39 PM» لا تنعكس داخل الواجهة العربية
  }
  function fmtDur(sec) {
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return digits((h ? h + ":" + pad(m) : m) + ":" + pad(s));
  }

  // ——— التهيئة ———
  function applyOrientation() {
    var portrait = S.orientation === "portrait" || (S.orientation === "auto" && innerHeight > innerWidth);
    document.body.classList.toggle("portrait", portrait);
  }
  applyOrientation(); addEventListener("resize", applyOrientation);
  function applyStatic() {
    $("mosqueName").textContent = S.mosqueName;
    // الإصدار ١٧٫٢: الاسم الطويل يصغر في المقسوم فيبقى للساعة مكان
    document.body.classList.toggle("name-long", String(S.mosqueName || "").trim().length > 22);
    $("cityName").textContent = S.cityName;
    $("slide").style.display = S.showSlides ? "" : "none";
    document.body.classList.toggle("bilingual", !!S.englishNames);
    if ($("dayline")) $("dayline").style.display = S.dayline ? "" : "none";
    // الإصدار ٧: هوية المسجد (الشعار واللون)، هامش التلفاز، الوضع الخفيف
    document.body.classList.toggle("menu-star", S.menuIcon === "star"); // الإصدار ١٧٫٧: شعار «مواقيت» أو النجمة في زر القائمة
    var lg = $("mosqueLogo");
    if (lg) { lg.hidden = !S.logo; if (S.logo && lg.getAttribute("src") !== S.logo) lg.src = S.logo; }
    var b = document.body.style;
    if (/^#[0-9a-f]{6}$/i.test(S.accentColor || "")) {
      b.setProperty("--gold", S.accentColor);
      var rgb = [1, 3, 5].map(function (k) { return parseInt(S.accentColor.substr(k, 2), 16); }); // بلا color-mix لأجهزة التلفاز القديمة
      b.setProperty("--gold2", "rgb(" + rgb.map(function (v) { return Math.round(v * .55 + 255 * .45); }).join(",") + ")");
      b.setProperty("--hl", S.accentColor);
      b.setProperty("--line", "rgba(" + rgb.join(",") + ",.3)");
    } else ["--gold", "--gold2", "--hl", "--line"].forEach(function (k) { b.removeProperty(k); });
    var m = Math.max(0, Math.min(8, +S.safeMargin || 0));
    b.transform = m ? "scale(" + (1 - m / 50).toFixed(3) + ")" : "";
    document.body.classList.toggle("lite", !!S.liteMode);
  }
  applyStatic();

  var mouseTimer;
  addEventListener("mousemove", function () {
    document.body.classList.add("mouse");
    clearTimeout(mouseTimer);
    var hideAfter = S.hideCursorSeconds == null ? 3 : +S.hideCursorSeconds; // الإصدار ٨: ٠ = لا يظهر المؤشر أبداً (شاشات المسجد)
    if (hideAfter <= 0) { document.body.classList.remove("mouse"); return; }
    mouseTimer = setTimeout(function () { document.body.classList.remove("mouse"); }, hideAfter * 1000);
  });
  addEventListener("keydown", function (e) {
    if (e.key === "s" || e.key === "س") location.href = "settings.html";
    if (e.key === "a" || e.key === "ش") location.href = "announcements.html";
    if (e.key === "f" || e.key === "ب") document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
  });

  // إبقاء الشاشة مضاءة
  var wakeLock = null;
  function keepAwake() {
    if (!navigator.wakeLock || document.hidden) return;
    navigator.wakeLock.request("screen").then(function (l) { wakeLock = l; }).catch(function () {});
  }
  keepAwake();
  document.addEventListener("visibilitychange", keepAwake);
  addEventListener("click", function () { if (!wakeLock) keepAwake(); });
  // ملء الشاشة تلقائياً: المتصفح يشترط لمسة أو ضغطة أولى، فنطلبه عندها (أو شغّل Chrome بالخيار --kiosk)
  function autoFs() {
    if (!S.autoFullscreen || params.get("preview") === "1" || document.fullscreenElement) return;
    var de = document.documentElement;
    if (de.requestFullscreen) de.requestFullscreen().catch(function () {});
  }
  ["pointerdown", "keydown"].forEach(function (ev) { addEventListener(ev, autoFs); });

  // ——— الأوقات ———
  var dayCache = {};
  function dayKey(d) { return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate(); }
  function timesFor(d) {
    var k = dayKey(d);
    if (!dayCache[k]) dayCache[k] = SCH.applyJumuah(PrayerTimes.forDate(d, S), isFriday(d), S);
    return dayCache[k];
  }
  function tomorrow(d) { var t = new Date(d); t.setDate(t.getDate() + 1); return t; }
  // الإصدار ٨: جدول اليوم بالإقامة الذكية (الأسبوعية تحتاج أوقات الأسبوع كله)
  var weekCache = {};
  function schFor(d) {
    var wk = null;
    if (SCH.needsWeek(S)) {
      var k = dayKey(d);
      wk = weekCache[k] || (weekCache[k] = SCH.weekMax(d, function (x) { return PrayerTimes.forDate(x, S); }));
    }
    return SCH.build(timesFor(d), isFriday(d), S, wk);
  }
  function isFriday(d) { return d.getDay() === 5; }

  // ——— بطاقات الصلوات ———
  var builtFor = null;
  function renderCards(d, nx, ns) {
    var k = dayKey(d) + nx.key + (nx.tomorrow ? "t" : "") + Math.floor(ns / 60);
    if (builtFor === k) return;
    builtFor = k;
    var t = timesFor(d), sch = schFor(d), fri = isFriday(d);
    var cur = S.curHighlight !== false ? SCH.current(ns, t) : null; // الإصدار ١٦٫٥: الصلاة الحالية
    var tt = nx.tomorrow ? timesFor(tomorrow(d)) : null, schT = nx.tomorrow ? schFor(tomorrow(d)) : null;
    var ae = document.activeElement, refocus = ae && ae.getAttribute && ae.getAttribute("data-tap") === "fajr";
    $("prayers").innerHTML = SCH.ORDER.map(function (key) {
      var name = (key === "dhuhr" && fri) ? NAMES.jumuah : NAMES[key];
      var row = sch.filter(function (x) { return x.base === key; })[0];
      var showTomorrow = tt && key === "fajr";
      var adhan = showTomorrow ? tt.fajr : t[key];
      var iq, rowX = showTomorrow ? schT[0] : row;
      // الإصدار ١٤: الفاصل بين الأذان والإقامة يظهر تلقائياً بجانب الإقامة
      var gapM = rowX && rowX.I > rowX.A ? Math.round((rowX.I - rowX.A) / 60) : 0;
      var gapTxt = S.cardGap !== false && gapM ? '<i class="gap num">+' + digits(gapM) + "</i>" : "";
      if (key === "sunrise") iq = '<div class="iq">&nbsp;</div>';
      else if (row.key === "jumuah" && !S.iqama.jumuah) iq = '<div class="iq">' + L("khutba") + "</div>";
      else iq = '<div class="iq"><span class="iq-l">' + L("iqama") + "</span> <b>" + fmtMin(rowX.iqamaMin) + "</b>" + gapTxt + "</div>"; // الإصدار ٨: يحترم الموعد الثابت والإقامة الذكية
      var cls = "p" + (key === "sunrise" ? " minor" : "") + (key === nx.key ? " is-next" : "") +
        (!nx.tomorrow && key !== nx.key && t[key] * 60 <= ns ? " done" : "") + (nx.tomorrow && key !== "fajr" ? " done" : "") +
        (cur === key && key !== nx.key ? " is-cur" : "") + (key === "fajr" ? " tap-t" : "");
      var tagTxt = showTomorrow ? L("tomorrow") : "", tagCls = "tag";
      if (key === "fajr" && S.imsakMinutes > 0 && inRamadan(showTomorrow ? tomorrow(d) : d))
        tagTxt = (tagTxt ? tagTxt + " • " : "") + L("imsak") + " " + fmtMinText(adhan - S.imsakMinutes);
      // الإصدار ١٤: عدّ تنازلي لكل صلاة: «بعد ٢:١٥» حتى الأذان، ثم «الإقامة بعد ١٢ د» حتى الإقامة
      if (!tagTxt && S.cardCountdown !== false && V14 && (row || key === "sunrise") && !nx.tomorrow) {
        var cdn = V14.countdown(ns, key === "sunrise" ? { A: t.sunrise * 60, I: t.sunrise * 60 } : row);
        if (cdn && cdn.kind === "adhan") { tagTxt = L("inT", { t: V14.shortDur(cdn.left, S.uiLang, digits) }); tagCls = "tag cd"; }
        else if (cdn && cdn.kind === "iqama" && key !== "sunrise") { tagTxt = L("iqama") + " " + L("inT", { t: V14.shortDur(cdn.left, S.uiLang, digits) }); tagCls = "tag cd iq-cd"; }
      }
      // الإصدار ١٦٫٥: النقر على بطاقة الفجر يبدّل الخلفية (ويصل إليها الريموت)
      var tapAttr = key === "fajr" ? ' data-tap="fajr" tabindex="0" role="button" title="الفجر: اضغط لتغيير الخلفية"' : "";
      return '<div class="' + cls + '"' + tapAttr + '>' + (tagTxt ? '<span class="' + tagCls + '">' + tagTxt + "</span>" : "") +
        '<div class="name">' + name + (S.englishNames ? '<span class="en">' + NAMES_EN[row && row.key === "jumuah" ? "jumuah" : key] + "</span>" : "") + "</div>" +
        '<div class="adhan">' + fmtMin(adhan, true) + "</div>" + iq + "</div>";
    }).join("");
    if (refocus) { var fj = $("prayers").querySelector("[data-tap=fajr]"); if (fj) fj.focus(); }
    if (window.ClockFrames) ClockFrames.draw(S); // الإصدار ١٦٫٦: إطارات زخرفية بمقاس البطاقات
  }

  function inRamadan(d) {
    var h = window.ClockSeasons && ClockSeasons.hijri(d, S);
    return !!(h && h.m === 9);
  }

  // ——— تذكيرات المواسم ———
  var seasonFor = null, seasonList = [];
  function renderSeason(d) {
    var el = $("season");
    if (!S.showSeasons || !window.ClockSeasons) { el.hidden = true; return; }
    if (seasonFor !== dayKey(d)) {
      seasonFor = dayKey(d); seasonList = ClockSeasons.messages(d, { hijriOffset: S.hijriOffset, hijriAnchors: S.hijriAnchors });
      // الإصدار ١٤: بغير العربية تُعرض المناسبات القادمة بلغة الشاشة
      if (S.uiLang && S.uiLang !== "ar" && window.ClockV14UI) seasonList = ClockV14UI.occList(d).slice(0, 3).map(function (o) { return o.name + (o.now ? "" : " • " + V14.daysText(o.days, S.uiLang, digits)); });
    }
    // الإصدار ١٤: سنن الجمعة في مواضعها (الكهف من مغرب الخميس، التبكير صباح الجمعة، الإنصات قبيل الخطبة، ساعة الإجابة بعد العصر)
    var list = seasonList;
    if (S.fridaySunnah !== false && V14) {
      var tt = timesFor(d), fs = V14.fridaySunnah(d.getDay(), d.getHours() * 60 + d.getMinutes(), tt, S.uiLang, tt.dhuhr).map(function (x) { return x.text; });
      if (fs.length) list = fs.concat(seasonList.filter(function (m) { return !/سورة الكهف/.test(m); }));
    }
    if (!list.length) { el.hidden = true; return; }
    var txt = digits(list[Math.floor(Date.now() / 12000) % list.length]);
    el.hidden = false;
    if (el.textContent !== txt) el.textContent = txt;
  }

  // ——— التاريخ ———
  var dateFor = null;
  function renderDates(d) {
    if (dateFor === dayKey(d)) return;
    dateFor = dayKey(d);
    var loc = V14 ? V14.locale(S.uiLang) : "ar"; // الإصدار ١٤
    var wd = new Intl.DateTimeFormat(loc + "-u-nu-latn", { weekday: "long" }).format(d);
    var g = new Intl.DateTimeFormat(loc + "-u-nu-latn", { day: "numeric", month: "long", year: "numeric" }).format(d);
    var h = "";
    try {
      // الإصدار ١٥: من محرك الهجري الموحّد (تصحيح الرؤية والتثبيت، وبديل إن لم تدعم WebView أم القرى)
      h = ClockSeasons.format(ClockSeasons.hijri(d, S), S.uiLang);
    } catch (e) {}
    $("weekday").textContent = wd;
    $("hijri").textContent = h ? digits(h.replace(/\s*(هـ|AH|ھ|ہجری)?\.?$/, "")) + L("hijriSuffix") : "";
    $("greg").textContent = digits(g) + L("gregSuffix");
    // الإصدار ١٢: التاريخان متلازمان في سطر واحد (شريط الأذكار والآيات، وشاشات الأذان والإقامة والخشوع)
    datePair = '<span class="dp-wd">' + wd + '</span><span class="dp-h">' + $("hijri").textContent + '</span>' +
      (h ? '<span class="dp-sep">•</span>' : "") + '<span class="dp-g">' + $("greg").textContent + "</span>";
    if ($("ovDate") && $("ovDate").innerHTML !== datePair) $("ovDate").innerHTML = datePair;
  }
  var datePair = "";

  // ——— الألوان حسب وقت اليوم ———
  function applyPalette(nowMin, t) {
    var p = S.theme === "auto" ? SCH.period(nowMin, t) : S.theme;
    if (document.body.dataset.palette !== p) document.body.dataset.palette = p;
  }

  // ——— الشرائح ———
  var slideIdx = 0, lastSlide = 0, slideHold = 0;
  // الإصدار ١٦٫٤: مصدر الذكر في الشريط قصير (الشريط ضيق): ما قبل النقطتين أو علامة الاقتباس، وإلا يُترك
  function shortRef(r) {
    r = String(r || "").trim();
    if (r.length <= 34) return r;
    var c = r.split(/\s*[:«]/)[0].replace(/[،,\s]+$/, "");
    return c && c.length <= 34 ? c : "";
  }
  function buildSlides(nowMin, t) {
    var list = [];
    var A = window.CLOCK_ADHKAR, QRx = window.ClockQuran;
    function adk(kind, listS, def) {
      var src = listS && listS.length ? listS : null;
      if (src || (A && QRx)) {
        QRx.parseAdhkar(src || A[def]).forEach(function (x) { var tx = QRx.dhikrText(x); if (tx && !tx.quran && tx.text.length < 260) list.push({ kind: kind, text: tx.text + (x.n > 1 ? " (" + digits(x.n) + ")" : ""), ref: shortRef(x.src) }); });
      } else C[def].forEach(function (x) { list.push({ kind: kind, text: x }); });
    }
    // الإصدار ١٦٫٥: الشريط للآيات والأحاديث فقط (الافتراضي)، والأذكار تُعرض شاشةً بعد الصلوات المختارة
    if (S.bandContent !== "all") {
      C.ayat.forEach(function (x) { list.push({ kind: "آية", text: x.text, ref: x.ref }); });
      C.ahadith.forEach(function (x) { list.push({ kind: "حديث شريف", text: "«" + x.text + "»", ref: x.ref }); });
      if (list.length) return list;
    }
    if (S.morningMode !== "off" && nowMin >= t.fajr && nowMin < t.dhuhr) adk("أذكار الصباح", S.adhkarMorningList, "morning");
    if (S.eveningMode !== "off" && nowMin >= t.asr && nowMin < t.maghrib) adk("أذكار المساء", S.adhkarEveningList, "evening");
    C.ayat.forEach(function (x) { list.push({ kind: "آية", text: x.text, ref: x.ref }); });
    C.ahadith.forEach(function (x) { list.push({ kind: "حديث شريف", text: "«" + x.text + "»", ref: x.ref }); });
    (S.customMessages || []).forEach(function (x) { if (x) list.push({ kind: "تنبيه", text: x }); });
    // الإصدار ١٤: شريحة «تقويم المناسبات» بالعدّ التنازلي لرمضان والعيد والأيام البيض والاثنين والخميس
    if (S.occSlide !== false && window.ClockV14UI && ClockV14UI.occLine) { var ol = ClockV14UI.occLine(now(), 5); if (ol) list.push({ kind: L("occTitle"), text: ol }); }
    // الإصدار ١٠: جدول الدروس هذا الأسبوع وموضوع خطبة الجمعة
    if (S.lessonsSlide !== false && window.ClockEvents && ClockEvents.weekLessons) {
      var wl = ClockEvents.weekLessons(S, now()).slice(0, 5);
      if (wl.length) list.push({ kind: "جدول الدروس", text: wl.map(function (x) { return x.day + ": " + x.title + (x.person ? " (" + x.person + ")" : "") + (x.when ? " " + digits(x.when) : ""); }).join(" • ") });
      var dw = now().getDay(), kl = khutbaLine();
      if (kl && (dw === 4 || dw === 5)) list.push({ kind: "خطبة الجمعة", text: kl });
    }
    return list;
  }
  // الإصدار ١١٫٢: تبديل الشريحة بطبقتين متراكبتين وتلاشٍ متقاطع؛ الإطار الزجاجي ثابت لا يختفي،
  // والنص الجديد يُجهَّز ويُقاس وهو مخفي، فيُصغَّر ليتسع لسطرين أو يمرّ أفقياً إن طال جداً، وارتفاع الشريط محجوز فلا يهتز التوزيع.
  var slideLayers = null, slideCur = 0, slideBoxKey = "";
  function slideSetup() {
    var el = $("slide");
    if (slideLayers && el.contains(slideLayers[0])) return;
    var stack = document.createElement("div"); stack.className = "slide-stack";
    var a = document.createElement("div"); a.className = "slide-layer on";
    [$("slideKind"), $("slideText"), $("slideRef")].forEach(function (n) { a.appendChild(n); });
    var b = a.cloneNode(true); b.className = "slide-layer";
    [].forEach.call(b.querySelectorAll("[id]"), function (n) { n.removeAttribute("id"); });
    b.setAttribute("aria-hidden", "true");
    stack.appendChild(a); stack.appendChild(b); el.appendChild(stack);
    slideLayers = [a, b]; slideCur = 0;
  }
  function showSlide(item) {
    slideSetup();
    var stack = slideLayers[0].parentNode, cur = slideLayers[slideCur], nxt = slideLayers[1 - slideCur];
    var key = innerWidth + "x" + innerHeight + document.body.dataset.layout + document.body.className;
    if (key !== slideBoxKey) { slideBoxKey = key; stack.style.height = ""; }
    var kind = nxt.children[0], text = nxt.children[1], ref = nxt.children[2];
    kind.textContent = item.kind; ref.textContent = item.ref || "";
    nxt.classList.remove("marquee"); text.style.fontSize = ""; text.classList.toggle("long", item.text.length > 120);
    text.textContent = item.text;
    // ملاءمة: سطران كحد أقصى (ثلاثة في العمودي)، تصغير حتى ٧٠٪ ثم مرور أفقي ناعم
    var cs = getComputedStyle(text), lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.6, base = parseFloat(cs.fontSize);
    var lines = document.body.classList.contains("portrait") ? 3 : 2, f = 1, hold = 0;
    while (text.scrollHeight > lh * f * lines + 2 && f > 0.72) { f -= 0.07; text.style.fontSize = (base * f) + "px"; }
    if (text.scrollHeight > lh * f * lines + 2) {
      text.style.fontSize = "";
      nxt.classList.add("marquee");
      text.innerHTML = ""; var run = document.createElement("span"); run.className = "sl-run"; run.textContent = item.text; text.appendChild(run);
      var cw = text.clientWidth || innerWidth * 0.6, sw = run.scrollWidth, dur = Math.max(10, (cw + sw) / Math.max(60, innerWidth * 0.06));
      run.style.setProperty("--cw", cw + "px"); run.style.setProperty("--sw", sw + "px"); run.style.animationDuration = dur + "s";
      hold = Math.round(dur * 1000) + 1500;
    }
    // ارتفاع محجوز لا ينقص (يكبر عند الحاجة فقط، ويُعاد حسابه عند تغيّر التوزيع)
    var need = Math.max(cur.scrollHeight, nxt.scrollHeight), have = parseFloat(stack.style.height) || 0;
    if (need > have) stack.style.height = need + "px";
    requestAnimationFrame(function () {
      nxt.classList.add("on"); cur.classList.remove("on");
      nxt.removeAttribute("aria-hidden"); cur.setAttribute("aria-hidden", "true");
      // المعرّفات تتبع الطبقة الظاهرة
      [["slideKind", 0], ["slideText", 1], ["slideRef", 2]].forEach(function (p) { cur.children[p[1]].removeAttribute("id"); nxt.children[p[1]].id = p[0]; });
      slideCur = 1 - slideCur;
    });
    return hold;
  }

  // ——— الإعلانات ———
  var annShowUntil = 0, annLastCycle = Date.now(), annIdx = 0, annCurrent = null;
  // الإصدار ٧: شريط متحرك. العاجل دائماً فيه، وبقية الإعلانات حسب «طريقة عرض الإعلانات»
  var tickerTxt = "";
  // الإصدار ٨٫١: شريط متحرك بأنواع ملوّنة وأولوية وسرعة واتجاه قابلين للضبط
  var tickerSig = "";
  function renderTicker(d) {
    var tk = $("ticker");
    var list = window.ClockTicker ? ClockTicker.items(ClockAnnouncements.all(), S, d) : [];
    // الإصدار ١٠: قبل الدرس بمدة (lessonLead) يدخل الشريط تنبيه بموعده، والعدّ التنازلي الحي في بطاقة المناسبة
    var lead = (+S.lessonLead || 0) * 60, ns0 = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
    if (lead > 0 && window.ClockTicker) (eventsToday || []).forEach(function (ev) {
      if (ev.type === "lesson" && ns0 < ev.at && ev.at - ns0 <= lead && S.tickerEnabled !== false)
        list.unshift({ id: "lesson-" + ev.id, kind: "lesson", label: "درس", priority: 2,
          text: "يبدأ " + ev.title + (ev.person ? " للشيخ " + ev.person : "") + " " + (ev.when ? ev.when + " " : "") + "الساعة " + fmtMinText(Math.round(ev.at / 60)) });
    });
    // الإصدار ١٦٫٦: الأحاديث بين الإعلانات (وحدها إن لم توجد إعلانات)، وتتبدّل كل ١٠ دقائق
    if (window.ClockTicker && ClockTicker.withHadith && S.tickerEnabled !== false)
      list = ClockTicker.withHadith(list, (window.ClockContent && ClockContent.marqueeList(S)) || C.ahadith, S.tickerContent, S.tickerHadithEvery, Math.floor(d.getTime() / (Math.max(1, Math.min(120, +S.marqueeMinutes || 10)) * 60000))); // الإصدار ١٨: عناصر ملف الشريط بدل الأحاديث إن رُفع، ومدة كل عنصر
    if (!list.length) { tk.hidden = true; tickerTxt = ""; tickerSig = ""; return; }
    tk.hidden = false;
    var tone = ClockTicker.tone(list);
    tk.dataset.tone = tone;
    var onlyHadith = list.every(function (x) { return x.kind === "hadith"; });
    // الإصدار ١٨: عناصر ملف الشريط: العنوان وسمها إن كان واحداً، وإلا «فوائد» ويظهر وسم كل عنصر بجانبه
    var mq = list.filter(function (x) { return /^marquee-/.test(x.id || ""); }), mqLabels = {};
    mq.forEach(function (x) { mqLabels[x.label] = 1; });
    var mqOne = onlyHadith && mq.length && Object.keys(mqLabels).length === 1 && mq.length === list.length;
    if (onlyHadith && mq.length && !mqOne) onlyHadith = false;
    tk.querySelector(".tag").textContent = tone === "urgent" ? "عاجل" : tone === "mourn" ? "تعزية" : mqOne ? mq[0].label : onlyHadith ? "حديث شريف" : mq.length === list.length && mq.length ? "فوائد" : "إعلانات";
    var sig = JSON.stringify(list) + "|" + S.tickerSpeed + "|" + S.tickerDir + "|" + S.tickerAlways + "|" + innerWidth + "x" + innerHeight;
    if (sig === tickerSig) return;
    tickerSig = sig;
    var msg = $("tickerMsg");
    tickerStopJs();
    msg.innerHTML = "";
    msg.classList.remove("scroll", "ltr", "js");
    function makeRun(sep, reps) {
      var run = document.createElement("span"); run.className = "run";
      for (var r = 0; r < (reps || 1); r++) list.forEach(function (it, i) {
        var el = document.createElement("span"); el.className = "tk-item k-" + it.kind;
        var dup = it.kind === "urgent" && tone === "urgent" || it.text.indexOf(it.label) === 0 || onlyHadith;
        if (!dup && (list.length > 1 || it.kind !== "info")) { var b = document.createElement("i"); b.textContent = it.label; el.appendChild(b); }
        el.appendChild(document.createTextNode(it.text));
        run.appendChild(el);
        if (sep || r < reps - 1 || i < list.length - 1) { var s = document.createElement("span"); s.className = "tk-sep"; s.textContent = "✦"; run.appendChild(s); }
      });
      return run;
    }
    var run = makeRun(false, 1);
    msg.appendChild(run);
    requestAnimationFrame(function () {
      var box = msg.getBoundingClientRect().width, one = run.getBoundingClientRect().width;
      // الإصدار ١٠: كان النص القصير يبقى ثابتاً (لهذا «لا يتحرك الشريط»). الآن يتحرك دائماً، ويُكرَّر القصير حتى يملأ الشريط
      if (one <= box + 4 && S.tickerAlways === false) return;
      msg.innerHTML = "";
      var probe = makeRun(true, 1); msg.appendChild(probe);
      var w1 = Math.max(1, probe.getBoundingClientRect().width), reps = Math.max(1, Math.min(12, Math.ceil((box + 20) / w1)));
      msg.innerHTML = "";
      var a = makeRun(true, reps), b = makeRun(true, reps);
      msg.appendChild(a); msg.appendChild(b);
      var dur = ClockTicker.duration(a.getBoundingClientRect().width, innerWidth, S.tickerSpeed);
      msg.style.setProperty("--tk-dur", dur + "s");
      msg.classList.add("scroll");
      if (S.tickerDir === "ltr") msg.classList.add("ltr");
      tickerCheck(msg, a, dur);
    });
  }
  // الإصدار ١٠: تحقق ذاتي. إن لم تتحرك حركة CSS خلال ثانيتين (WebView قديم، أو «إزالة الحركات» في إعدادات الجهاز، أو الوضع الخفيف)
  // يتولّى البرنامج تحريك الشريط بنفسه إطاراً بإطار.
  var tkRaf = 0;
  function tickerStopJs() { if (tkRaf) cancelAnimationFrame(tkRaf); tkRaf = 0; }
  function tkX(el) { var m = /matrix(?:3d)?\(([^)]+)\)/.exec(getComputedStyle(el).transform || ""); if (!m) return 0; var p = m[1].split(","); return +(p.length > 6 ? p[12] : p[4]) || 0; }
  function tickerCheck(msg, a, dur) {
    var x0 = tkX(a);
    setTimeout(function () {
      if (!msg.classList.contains("scroll") || !a.isConnected || $("ticker").hidden) return;
      if (/\bkh-(before|prayer)\b/.test(document.body.className) || document.hidden) return tickerCheck(msg, a, dur); // متوقف عمداً: أعد الفحص لاحقاً
      if (Math.abs(tkX(a) - x0) > 2 && getComputedStyle(a).animationName !== "none") return; // تتحرك
      msg.classList.add("js");
      var runs = msg.querySelectorAll(".run"), t0 = performance.now(), ltr = msg.classList.contains("ltr");
      // الإصدار ١٥٫١: العرض يُقاس مرة ثم كل ثانيتين، لا في كل إطار (القياس يجبر المتصفح على إعادة حساب التخطيط)
      var w = a.getBoundingClientRect().width, wAt = t0;
      (function step(now) {
        if (!msg.isConnected || !msg.classList.contains("js")) return;
        if (now - wAt > 2000) { w = a.getBoundingClientRect().width; wAt = now; }
        var p = ((now - t0) / 1000 / dur) % 1, x = (ltr ? 1 - p : p) * w;
        for (var i = 0; i < runs.length; i++) runs[i].style.transform = "translate3d(" + x.toFixed(1) + "px,0,0)";
        tkRaf = requestAnimationFrame(step);
      })(t0);
      window.__tickerMode = "js";
    }, 2000);
    window.__tickerMode = "css";
  }

  function announcementState(d) {
    var list = ClockAnnouncements.active(d).filter(function (a) { return window.ClockTicker ? ClockTicker.onScreen(a, S) : !a.urgent && S.annMode !== "ticker"; });
    if (!list.length || S.annEveryMinutes <= 0) { annCurrent = null; return null; }
    var nowMs = Date.now();
    if (annCurrent && nowMs < annShowUntil) return annCurrent;
    if (annCurrent) { // انتهى إعلان: التالي أو نهاية الدورة
      annIdx++;
      if (annIdx < list.length) { annShowUntil = nowMs + S.annSeconds * 1000; annCurrent = { a: list[annIdx], i: annIdx, n: list.length }; return annCurrent; }
      annCurrent = null; annLastCycle = nowMs; return null;
    }
    if (nowMs - annLastCycle >= S.annEveryMinutes * 60000) {
      annIdx = 0; annShowUntil = nowMs + S.annSeconds * 1000;
      annCurrent = { a: list[0], i: 0, n: list.length }; return annCurrent;
    }
    return null;
  }

  // ——— الشاشات الكاملة ———
  var ovShown = false, lastOvKey = "", ovLeaveT = 0;
  var restActive = false, restWakeUntil = 0, restPreviewUntil = 0; // الإصدار ١٦٫٣: إيقاظ السكون مؤقتاً
  // الإصدار ١٦٫١: شريط الساعة ومواقيت الأذان أسفل شاشة الإقامة (يُبنى مرة في الدقيقة فقط)
  var ovStripData = null, ovStripKey = "";
  function renderOvStrip(st) {
    var el = $("ovStrip");
    if (!el) return;
    var on = st && st.name === "iqama" && ovStripData && S.iqamaStrip !== false;
    el.hidden = !on;
    if (!on) { ovStripKey = ""; return; }
    var o = ovStripData, fri = isFriday(o.d), cur = st.p ? st.p.base : "";
    var key = dayKey(o.d) + o.hm + o.ap + cur + (S.use24h ? 1 : 0) + (S.arabicDigits ? 1 : 0);
    if (key === ovStripKey) return;
    ovStripKey = key;
    el.innerHTML = '<div class="os-clock"><b class="num">' + o.hm + "</b>" + (o.ap ? "<small>" + o.ap + "</small>" : "") + "</div>" +
      SCH.ORDER.map(function (k) {
        var name = (k === "dhuhr" && fri) ? NAMES.jumuah : NAMES[k];
        return '<div class="os-p' + (k === cur ? " cur" : "") + (k === "sunrise" ? " minor" : "") + '"><span class="os-n">' + name + '</span><span class="os-t">' + fmtMin(o.t[k], true) + "</span></div>";
      }).join("");
  }
  // الإصدار ١٦٫٨: العدّ التنازلي للإقامة: أحمر في آخر دقائق (قابل للتغيير)، وشاشة سوداء في الدقيقة الأخيرة (اختياري)
  function iqamaRed(left) { var r = S.iqamaRedMinutes == null ? 2 : +S.iqamaRedMinutes; return r > 0 && left <= r * 60; }
  function iqamaCls(left) { return (iqamaRed(left) ? " iq-red" : "") + (S.iqamaBlackLast !== false && left <= 60 ? " pulse iq-black" : ""); }
  function overlay(st) {
    var ov = $("overlay");
    if (!st) {
      if (ovShown) {
        ovShown = false; lastOvKey = ""; document.body.classList.remove("ov-full"); document.body.classList.remove("iq-black-on");
        // الإصدار ١١: خروج متدرّج بدل الاختفاء المفاجئ
        if (S.cinematic !== false && !document.body.classList.contains("lite")) {
          ov.classList.add("leave"); clearTimeout(ovLeaveT);
          ovLeaveT = setTimeout(function () { if (!ovShown) { ov.hidden = true; ov.classList.remove("leave"); } }, 900);
        } else ov.hidden = true;
      }
      return;
    }
    clearTimeout(ovLeaveT);
    ov.hidden = false; ovShown = true;
    // الإصدار ١٦٫٢: كل الشاشات الكاملة معتمة، فلا تُرسم اللوحة تحتها (أسلس، ولا تظهر من خلفها على متصفح قديم)
    document.body.classList.add("ov-full");
    ov.className = "overlay ov-" + st.name + (st.blank ? " ov-blank" : "") + (st.name === "prayer" && S.dimDuringPrayer ? " dim" : "") + (st.name === "prayer" && (khMode() === "black" || khMode() === "void") ? " black" : "") + (st.name === "prayer" && khMode() === "calm" ? " calm" : "") + (st.name === "iqama" ? iqamaCls(st.left) : "") + (S.cinematic !== false ? " cine" : "");
    document.body.classList.toggle("iq-black-on", ov.classList.contains("iq-black"));
    var ring = st.name === "iqama", total = ring ? Math.max(1, st.p.I - (st.p.A + S.adhanScreenMinutes * 60)) : 1;
    // الإصدار ١٦: شريط تقدّم الإقامة تحت العدّاد في «قوس السماء»
    if (ring && $("ovProg")) $("ovProg").style.width = Math.max(0, Math.min(100, 100 * (1 - st.left / total))).toFixed(1) + "%";
    var ros = document.body.dataset.layout === "arc" ? null : $("rosette");
    if (ros) { ros.style.display = ring ? "" : "none"; if (ring && window.ClockMihrab) ClockMihrab.rosetteProgress(ros, 1 - st.left / total); }
    else if ($("ovRing") && document.body.dataset.layout !== "arc") {
      $("ovRing").style.display = ring ? "" : "none";
      if (ring) $("ovRingFg").style.strokeDashoffset = (628.3 * (1 - st.left / total)).toFixed(1);
    }
    // دخول سينمائي عند تغيّر نوع الشاشة
    var stKey = st.name + (st.p ? st.p.key : "");
    if (stKey !== lastOvKey) { lastOvKey = stKey; ov.classList.remove("enter"); void ov.offsetWidth; ov.classList.add("enter"); }
    else ov.classList.add("enter");
    $("ovIcon").hidden = !(st.name === "iqama" && st.left <= Math.max(1, khMode() === "off" ? 3 : +S.khushooBefore || 3) * 60);
    renderOvStrip(st);
    var big = $("ovBig"), title = "", text = "", sub = "", cls = "ov-big", dots = "";
    var name = st.p ? NAMES[st.p.key] : "";
    if (st.name === "adhan") {
      title = L("adhanNow"); cls += " text"; text = L("prayerOf", { n: name });
      sub = "اللهم ربَّ هذه الدعوةِ التامة، والصلاةِ القائمة، آتِ محمداً الوسيلةَ والفضيلة";
    } else if (st.name === "iqama") {
      title = L("iqamaIn", { n: name }); text = fmtDur(st.left);
      var msgs = S.customMessages && S.customMessages.length ? S.customMessages : [""];
      sub = msgs[Math.floor(st.left / 20) % msgs.length];
      if (S.rowsReminder && st.left <= 60) sub = "استووا واعتدلوا، وسُدّوا الفُرَج • أغلقوا الهواتف";
      else if (st.p.key === "jumuah" && khutbaLine()) sub = khutbaLine();
    } else if (st.name === "prayer") {
      cls += " text"; text = st.p.key === "jumuah" && !S.iqama.jumuah ? L("khutbaPrayer") : L("prayerOn");
      if (st.p.key === "jumuah" && khutbaLine()) sub = khutbaLine();
      if (st.p.key === "jumuah" && khutbaTimer(st.p)) sub = khutbaTimer(st.p) + (sub ? " • " + sub : ""); // الإصدار ١٤
    } else if (st.name === "adhkar") {
      title = L("adhkarAfter"); cls += " adhkar";
      var per = Math.max(20, S.afterPrayerAdhkarMinutes * 60 / C.afterPrayer.length);
      text = C.afterPrayer[Math.floor(st.since / per) % C.afterPrayer.length];
    } else if (st.name === "rest") {
      cls += " rest-clock num"; text = ($("ampm").textContent ? $("ampm").textContent + "\u200E " : "") + $("hm").textContent; // الإصدار ١٨: صباحاً/مساءً يسار الأرقام
      // الإصدار ١٦٫٣: «وضع السكون»: الساعة وحدها، وتحتها اليوم والتاريخان (اختياري)، بحجم وسطوع من الإعدادات
      sub = "";
      ov.classList.toggle("rest-date", S.restShowDate !== false);
      ov.style.setProperty("--rest-scale", Math.max(0.5, Math.min(2, +S.restClockScale || 1)));
      ov.style.setProperty("--rest-dim", Math.max(0.2, Math.min(1, S.restDim == null ? 0.55 : +S.restDim)));
      var k = Math.floor(Date.now() / 60000) % 9; // تتنقل الساعة كل دقيقة لحماية الشاشة
      ov.style.setProperty("--rx", ((k % 3) - 1) * 22 + "vw");
      ov.style.setProperty("--ry", (Math.floor(k / 3) - 1) * 22 + "vh");
    } else if (st.name === "ann") {
      title = st.a.title || "إعلان"; cls += " ann"; text = st.a.text || "";
      // الإصدار ١٣: إعلان الوفاة والتعزية بنمط هادئ (رمادي دافئ بلا زخرفة ولا حركة)
      if (st.a.kind === "obituary" || st.a.kind === "condolence") {
        ov.classList.add("mourn");
        if (st.a.kind === "obituary") { title = "إنا لله وإنا إليه راجعون"; text = (st.a.title ? st.a.title + "\n" : "") + (st.a.text || ""); cls += " obit"; }
      }
      if (st.n > 1) for (var i = 0; i < st.n; i++) dots += '<i class="' + (i === st.i ? "on" : "") + '"></i>';
    }
    // الإصدار ٦: سطر إنجليزي ومناسبة تُقام بعد هذه الصلاة
    var enTxt = "";
    if (S.englishNames && st.p) enTxt = { adhan: "Adhan \u2022 ", iqama: "Iqamah \u2022 ", prayer: "", adhkar: "" }[st.name] + (st.name === "adhan" || st.name === "iqama" ? NAMES_EN[st.p.key] : "");
    if ($("ovEn")) $("ovEn").textContent = enTxt;
    var evEl = $("ovEvent"), evTxt = "";
    if (evEl && st.p && (st.name === "iqama" || st.name === "adhkar" || st.name === "adhan")) {
      var ev = window.ClockEvents && ClockEvents.afterPrayer(eventsToday, st.p.base);
      if (ev) evTxt = (st.name === "adhkar" && st.since < 600 ? "الآن: " : "بعد الصلاة: ") + ev.title + (ev.person ? " على " + ev.person : "");
    }
    if (evEl && st.name === "rest") {
      var up = window.ClockEvents && ClockEvents.featured(eventsToday, curNs);
      if (up && up.at > curNs) evTxt = up.title + " " + fmtMinText(Math.round(up.at / 60));
    }
    if (evEl) { evEl.hidden = !evTxt; evEl.textContent = evTxt; evEl.dataset.tone = evTxt && /الجنازة/.test(evTxt) ? "mourn" : ""; }
    big.className = cls;
    if (big.textContent !== text) big.textContent = text;
    $("ovTitle").textContent = title;
    $("ovSub").textContent = sub;
    $("ovDots").innerHTML = dots;
  }

  // ——— الإصدار ٨: وضع الخشوع ———
  // الإصدار ١٢: black = الشاشة السوداء الهادئة (ساعة وتاريخان ومواقيت خافتة) | void = سواد تام بلا أي نص | calm | off
  function khMode() { var m = S.khushoo || "black"; if (S.prayerBlack && m !== "off" && m !== "void") m = "black"; return m; }
  // مرحلة الشاشة الهادئة: before (آخر دقائق قبل الإقامة) | prayer | after (انتهت مدتها فتعود الشاشة المعتادة) | null
  var FORCE_QUIET = params.get("quiet"); // للمعاينة في الإعدادات: prayer | before
  function quietPhase(st, ns) {
    if (khMode() !== "black" || !st || !st.p) return null;
    if (st.name === "prayer") {
      if (st.forced) return "prayer";
      var lim = st.p.key === "jumuah" ? 0 : Math.max(0, +S.quietMaxMinutes || 0) * 60; // الجمعة: طوال الخطبة والصلاة
      return lim && ns - st.p.I >= lim ? "after" : "prayer";
    }
    // الإصدار ١٦٫٨: أُلغيت الشاشة الخافتة قبل الإقامة؛ العدّ التنازلي يبقى واضحاً كبيراً حتى الإقامة
    return null;
  }
  function quietSeconds() { var q = S.quietSeconds || "same"; return q === "show" ? true : q === "hide" ? false : S.showSeconds !== false; }
  function renderQuiet(phase, st, d, ns, t, sch) {
    if (!window.ClockQuiet) return;
    var fri = isFriday(d), key = st.p.key, cur = st.p.base;
    var top = phase === "before" ? L("iqamaIn", { n: NAMES[key] }) + " " + fmtDur(st.left) : (key === "jumuah" && !S.iqama.jumuah ? L("khutbaPrayer") : L("prayerOf", { n: NAMES[key] }));
    if (phase === "prayer" && key === "jumuah" && khutbaTimer(st.p)) top += " • " + khutbaTimer(st.p); // الإصدار ١٤: مؤقت الخطبة
    var h = d.getHours(), ap = "";
    if (!S.use24h) { ap = h < 12 ? L("am") : L("pm"); h = h % 12 || 12; }
    ClockQuiet.show({
      S: S, phase: phase, minute: Math.floor(ns / 60), portrait: document.body.classList.contains("portrait"), preview: PREVIEW_MODE,
      hm: digits((S.use24h ? pad(h) : h) + ":" + pad(d.getMinutes())), sec: quietSeconds() ? digits(pad(d.getSeconds())) : "", ap: ap,
      top: top, date: datePair,
      prayers: SCH.ORDER.filter(function (k) { return k !== "sunrise" || S.quietSunrise; }).map(function (k) {
        return { name: k === "dhuhr" && fri ? NAMES.jumuah : NAMES[k], adhan: fmtMinText(t[k]), cls: (k === cur ? "cur" : "") + (k === "sunrise" ? " minor" : "") };
      })
    });
  }
  var khLast = "";
  function applyKhushoo(st) {
    var m = khMode(), phase = "";
    if (m !== "off" && st) {
      if (st.name === "prayer") phase = "prayer";
      else if (st.name === "iqama" && st.left <= Math.max(0, +S.khushooBefore || 0) * 60) phase = "before";
    }
    var k = m + phase;
    if (k === khLast) return;
    khLast = k;
    var b = document.body.classList;
    b.toggle("kh-before", phase === "before"); b.toggle("kh-prayer", phase === "prayer");
    b.toggle("kh-calm", m === "calm"); b.toggle("kh-black", m === "black");
    document.documentElement.style.setProperty("--kh-dim", String(Math.max(0.03, Math.min(0.6, +S.khushooDim || 0.12))));
  }
  // ——— الإصدار ٨: ساعة الجهاز غير مضبوطة (بعد انقطاع الكهرباء في جهاز بلا بطارية ساعة ولا إنترنت) ———
  function clockSane(d) {
    var bad = S.clockCheck !== false && !simulating && d.getFullYear() < 2025;
    var el = $("clockWarn");
    if (!el && bad) {
      el = document.createElement("div"); el.id = "clockWarn"; el.className = "clock-warn";
      el.innerHTML = "<b>ساعة الجهاز غير مضبوطة</b><span>المواقيت المعروضة قد تكون خاطئة. صِل الجهاز بالإنترنت أو اضبط التاريخ والوقت من إعدادات النظام.</span>";
      document.body.appendChild(el);
    }
    if (el) el.hidden = !bad;
    tzSane(d);
  }
  // ——— الإصدار ١٥: المنطقة الزمنية للجهاز تخالف إعداد الساعة ———
  var tzKey = "";
  function tzSane(d) {
    if (!window.ClockV14 || !ClockV14.tzCheck) return;
    var r = S.clockCheck !== false && !simulating ? ClockV14.tzCheck(-d.getTimezoneOffset(), S.timezone) : { ok: true };
    var k = r.ok ? "" : r.msg;
    if (k === tzKey) return;
    tzKey = k;
    var el = $("tzWarn");
    if (!el && !r.ok) {
      el = document.createElement("div"); el.id = "tzWarn"; el.className = "clock-warn";
      document.body.appendChild(el);
    }
    if (el) {
      el.hidden = r.ok;
      if (!r.ok) el.innerHTML = "<b>المنطقة الزمنية للجهاز غير صحيحة</b><span></span>", el.lastChild.textContent = r.msg;
    }
    if (window.ClockLog && !r.ok) ClockLog.add("error", r.msg);
  }

  // ——— الإصدار ١٠: السطوع التلقائي ———
  var brKey = "";
  function applyBrightness(nowMin, t) {
    if (!window.ClockBright) return;
    var off = PREVIEW_MODE || params.get("sim");
    var L = off ? { dim: 0, boost: 0, brightness: -1 } : ClockBright.level(nowMin, t, S);
    var A = window.AndroidClock, native = !!(A && typeof A.setBrightness === "function");
    var k = L.dim + "|" + L.brightness + "|" + native + "|" + S.autoBright;
    if (k === brKey) return; brKey = k;
    var el = $("dimmer");
    if (!el) { el = document.createElement("div"); el.id = "dimmer"; document.body.appendChild(el); }
    if (native) { try { A.setBrightness(S.autoBright === false || off ? -1 : L.brightness); } catch (e) {} el.style.opacity = "0"; }
    else el.style.opacity = String(L.dim);
    document.body.style.setProperty("--bright-boost", String(L.boost));
  }
  // ——— الإصدار ١٠: تنبيه إن اختلف الوقت المعروض عن الجدول الرسمي المستورد بأكثر من دقيقة ———
  var verKey = "";
  function verifyToday(d, t) {
    if (!window.ClockHealth || !window.ClockVerify || !ClockVerify.todayDiff) return;
    var k = dayKey(d) + S.verifyWarn + S.useTable + JSON.stringify(S.adjust) + S.method + S.latitude;
    if (k === verKey) return; verKey = k;
    var tbl = PrayerTimes.imported && PrayerTimes.imported(), row = null;
    if (tbl && S.verifyWarn !== false && t.source !== "table") {
      var md = pad(d.getMonth() + 1) + "-" + pad(d.getDate());
      row = tbl[d.getFullYear() + "-" + md] || tbl[md] || null;
    }
    var diffs = row ? ClockVerify.todayDiff(row, t, 1) : [];
    ClockHealth.set("verify", diffs.length ? "فرق عن جدول الأوقاف: " + diffs.map(function (x) { return x.name + " " + digits((x.diff > 0 ? "+" : "") + x.diff) + " د"; }).join("، ") : "", "warn");
    tableCoverage(d, tbl);
  }
  // ——— الإصدار ١٣: هل يغطي الجدول الرسمي المستورد اليوم والأيام القادمة؟ (وإلا تُستخدم الحسابات تلقائياً) ———
  function tableCoverage(d, tbl) {
    if (!window.ClockFeed || !S.useTable || !tbl) { ClockHealth.set("table", ""); return; }
    var c = ClockFeed.coverage(tbl, d), warnDays = Math.max(0, +S.tableWarnDays || 0), msg = "";
    if (!c.today) msg = "الجدول الرسمي لا يشمل اليوم • تُستخدم الحسابات الفلكية تلقائياً";
    else if (warnDays && c.daysLeft <= warnDays) msg = "الجدول الرسمي ينتهي بعد " + digits(c.daysLeft) + " يوماً • استورد جدول السنة الجديدة";
    ClockHealth.set("table", msg, c.today ? "" : "warn");
    if (msg && window.ClockLog) ClockLog.add("table", msg);
  }

  // ——— الإصدار ١٤: مؤقت خطبة الجمعة (تصاعدي، أو تنازلي بمدة محددة) ———
  function khutbaTimer(p) {
    if (!V14 || !p || S.khutbaTimer === "off" || !S.khutbaTimer) return "";
    var k = V14.khutbah(curNs, p.A, S.khutbaStartAfter, S.khutbaTimer === "remaining" ? S.khutbaMinutes : 0);
    if (!k) return "";
    var tx = fmtDur(k.sec);
    return k.phase === "before" ? L("khutbaSoon", { t: tx }) : k.phase === "over" ? L("khutbaOver", { t: tx }) : k.up ? L("khutbaSince", { t: tx }) : L("khutbaLeft", { t: tx });
  }
  function khutbaLine() {
    var t = String(S.khutbaTopic || "").trim(), k = String(S.khatib || "").trim();
    return t || k ? (t ? "موضوع الخطبة: " + t : "") + (t && k ? " • " : "") + (k ? "الخطيب: " + k : "") : "";
  }

  // ——— حلقة الذكر (الإصدار ٧): الأذكار والآية والتفسير والفتاوى مع شريط الوقت ———
  var PREVIEW_MODE = params.get("preview") === "1";
  function preloadContent() { // المصحف دائماً (آيات الأذكار منه)، والتفاسير المختارة فقط
    // الإصدار ١٦٫٩: ملف الفتاوى الكبير بعد ثوانٍ من التشغيل، إن كانت الفتاوى مفعّلة أو كانت هذه «شاشة المحتوى»
    if (window.ClockFatwa && ClockFatwa.ensure && (S.fatwaEnabled || contentMode()) && !PREVIEW_MODE) setTimeout(ClockFatwa.ensure, contentMode() ? 1500 : 8000);
    if (!window.ClockQuran) return;
    // الإصدار ١٥٫١: في وضع التوفير يُحمَّل المصحف والتفاسير (ملفات كبيرة حتى ٥٫٨ م.ب) في وقت فراغ المعالج بعد ثوانٍ،
    // لا عند فتح الساعة، فلا تتجمّد الشاشة لحظة التشغيل. التفسير المختار يبقى كما اختاره المسؤول.
    setTimeout(function () {
      var saver = window.ClockPerf && ClockPerf.effective && ClockPerf.effective() === "saver";
      function idle(fn) { return function (x) { return new Promise(function (res) { var go = function () { res(fn(x)); }; window.requestIdleCallback ? requestIdleCallback(go, { timeout: 4000 }) : setTimeout(go, 300); }); }; }
      var q = saver ? idle(ClockQuran.ensureQuran) : ClockQuran.ensureQuran;
      var want = function () { return (S.ayahEnabled || contentMode()) && S.tafsirShow !== false; }; // الإصدار ١٧٫٩: لا يُحمَّل التفسير إن أُخفي // الإصدار ١٦٫٩: شاشة المحتوى تحتاج التفسير دائماً
      var t = saver ? idle(function () { return want() ? ClockQuran.ensureTafsirs(S.tafsirs) : null; }) : function () { return want() ? ClockQuran.ensureTafsirs(S.tafsirs) : null; };
      setTimeout(function () { Promise.resolve(q()).then(t).catch(function () {}); }, saver ? 6000 : 0);
    }, 0);
  }
  function dockData(d, ns, nowMin, t, nx, sch) {
    var fri = isFriday(d), nk = nx.next.tomorrow ? "fajr" : nx.next.key;
    var DL = window.ClockEvents ? ClockEvents.dayline(nowMin + d.getSeconds() / 60, t) : { now: 0, night: false };
    return {
      hm: $("hm").textContent, sec: S.showSeconds === false ? "" : $("sec").textContent, ap: $("ampm").textContent,
      date: $("weekday").textContent + " " + $("hijri").textContent + " • " + $("greg").textContent, dateHtml: datePair,
      nextLabel: nx.next.key === "sunrise" ? NAMES.sunrise : L("upcoming"),
      nextName: nx.next.key === "sunrise" ? "" : NAMES[nx.next.key === "dhuhr" && fri ? "jumuah" : nx.next.key],
      nextLeft: fmtDur(nx.left), day: DL.now, night: DL.night,
      prayers: SCH.ORDER.map(function (k) {
        var row = sch.filter(function (x) { return x.base === k; })[0];
        var past = !nx.next.tomorrow ? t[k] * 60 <= ns : k !== "fajr";
        return { name: k === "dhuhr" && fri ? NAMES.jumuah : NAMES[k], adhan: fmtMinText(t[k]), iq: row && row.I > row.A ? fmtMinText(row.iqamaMin) : "",
          cls: (k === nk ? "next" : past ? "done" : "") + (k === "sunrise" ? " minor" : "") };
      })
    };
  }
  // الفتاوى الدورية (مثل الإعلانات، في الأوقات العادية فقط)
  var fatwaLast = Date.now(), fatwaUntil = 0, fatwaCur = null;
  // ——— الإصدار ١٦٫٩: «شاشة المحتوى»: آيات وتفسير وأذكار وفتاوى تتوالى طوال الوقت ———
  // كل مقطع يبقى بقدر طوله (النص الطويل يُقسَّم صفحات)، ثم يُختار التالي بنسب الأقسام من الإعدادات.
  // بعد الفجر وبعد العصر تُغلَّب أذكار الصباح والمساء، ويوم الجمعة سورة الكهف والصلاة على النبي ﷺ.
  var FORCE_CONTENT = params.get("screen") === "content";
  function contentMode() { return FORCE_CONTENT || S.screenMode === "content"; }
  var cSeg = null, cLastKind = "", cCount = { n: 0 }, cRRLast = "";
  function contentWeights(d, ns, t) {
    var min = ns / 60, w = { ayah: Math.max(0, +S.contentAyah || 0), adhkar: Math.max(0, +S.contentAdhkar || 0), fatwa: Math.max(0, +S.contentFatwa || 0) }, dk = "";
    if (S.contentAdhkarBoost !== false) {
      if (min >= t.fajr && min < t.sunrise + 120) dk = "morning";
      else if (min >= t.asr && min < t.maghrib + 20) dk = "evening";
    }
    // التغليب: الأذكار ضعف ونصف مجموع غيرها (نحو ٦٠٪) في وقتها
    if (dk) w.adhkar = Math.max(w.adhkar, 1.5 * (w.ayah + w.fatwa) || 1);
    if (isFriday(d) && S.contentFriday !== false && min >= t.fajr && min < t.maghrib) {
      var base = w.ayah + w.adhkar + w.fatwa || 1;
      w.kahf = base * 0.45; w.salawat = base * 0.2;
    }
    return { w: w, dk: dk };
  }
  function contentPick(d, ns, t, noFatwa) {
    var cw = contentWeights(d, ns, t), w = cw.w, keys = [], sum = 0, k;
    if (noFatwa) w.fatwa = 0; // الإصدار ١٧٫٩: لا فتوى بين الإقامة وأذكار ما بعد الصلاة
    for (k in w) if (w[k] > 0) { var x = k === cLastKind && Object.keys(w).filter(function (y) { return w[y] > 0; }).length > 1 ? w[k] * 0.3 : w[k]; keys.push([k, x]); sum += x; }
    if (!sum) return null;
    var r = Math.random() * sum, kind = keys[0][0];
    for (var i = 0; i < keys.length; i++) { r -= keys[i][1]; if (r <= 0) { kind = keys[i][0]; break; } }
    // الإصدار ١٨: ترتيب «المحتوى» (إن ضُبط): الأذكار والآيات والفتاوى تتوالى بالترتيب المختار بدل الاختيار العشوائي
    if (S.contentOrderOn && window.ClockContent && (kind === "adhkar" || kind === "ayah" || kind === "fatwa")) {
      var MAP = { adhkar: "adhkar", tafsir: "ayah", fatawa: "fatwa" }, ord = ClockContent.orderOf(S).map(function (x) { return MAP[x]; }).filter(function (x) { return w[x] > 0; });
      if (ord.length) { var li = ord.indexOf(cRRLast); kind = ord[(li + 1) % ord.length]; cRRLast = kind; }
    }
    cLastKind = kind;
    var n = ++cCount.n, key = "content" + n + "-" + kind, dkey = dayKey(d);
    // الإصدار ١٨: مقاطع «التفسير» المرفوعة من ملف تتناوب مع الآيات والتفسير المضمّن
    var notes = kind === "ayah" && window.ClockContent ? ClockContent.tafsirList(S) : [];
    if (notes.length && (cCount.ay = (cCount.ay || 0) + 1) % 2 === 0) {
      var ni = (cCount.note = (cCount.note || 0) + 1) - 1, note = notes[ni % notes.length];
      return { kind: "note", key: key, once: true, note: note, sub: notes.length > 1 ? digits((ni % notes.length) + 1) + " من " + digits(notes.length) : "" };
    }
    if (kind === "ayah") return { kind: "ayah", key: key, seed: dkey + "c" + n, once: true, oneTafsir: true, sub: "" };
    if (kind === "kahf") return { kind: "kahf", key: key, once: true, sub: "" };
    if (kind === "salawat") { cCount.sal = (cCount.sal || 0) + 1; return { kind: "salawat", key: key, once: true, idx: cCount.sal, sub: "" }; }
    if (kind === "adhkar") {
      var ak = cw.dk || "adhkar";
      cCount[ak] = (cCount[ak] || 0) + 1;
      return { kind: ak, key: key, once: true, p: { key: "dhuhr" }, chunk: { i: cCount[ak] - 1, n: 3 }, label: ak === "adhkar" ? "أذكار" : "", sub: "" };
    }
    // فتوى: نتخطى الطويلة جداً (أكثر من نحو ثماني صفحات) في هذه الشاشة
    if (!window.ClockFatwa) return null;
    var nf = null;
    for (var tries = 0; tries < 25; tries++) { nf = ClockFatwa.next(S); if (!nf || String(nf.f.a).length <= 3200) break; }
    if (!nf) { cLastKind = ""; return null; }
    return { kind: "fatwa", key: key, fatwa: nf.f, once: true, sub: nf.n > 1 ? digits(nf.i + 1) + " من " + digits(nf.n) : "" };
  }
  // الإصدار ١٧٫٩: بعد الإقامة لا تُعرض فتوى؛ وبعد مدة من الإقامة (الافتراضي ٢٠ دقيقة، لكل صلاة، أو إيقافها)
  // تُعرض أذكار ما بعد الصلاة كاملة من أولها، ثم يعود المحتوى المعتاد.
  // إن بقيت الشاشة الهادئة أطول من المدة (كالجمعة) تبدأ الأذكار بعد انتهائها، فلا يفوت أولها.
  var cPostDone = {};
  function contentPostStart(p) {
    var on = S.contentPostOn ? S.contentPostOn[p.key] : true;
    if (S.contentPostAdhkar === false || on === false || !(p.I > 0)) return null;
    var mins = S.contentPostMin && S.contentPostMin[p.key] != null ? +S.contentPostMin[p.key] : 20;
    var start = p.I + Math.max(0, Math.min(120, isFinite(mins) ? mins : 20)) * 60;
    if (khMode() === "black") {
      var lim = p.key === "jumuah" ? 0 : Math.max(0, +S.quietMaxMinutes || 0) * 60;
      start = Math.max(start, lim ? p.I + lim : p.E);
    }
    return start;
  }
  function contentPost(ns, sch, dk) {
    for (var i = 0; i < sch.length; i++) {
      var p = sch[i], start = contentPostStart(p);
      if (start == null) continue;
      if (ns >= p.I && ns < start) return { phase: "wait", p: p };
      if (ns >= start && ns < start + 1200 && !cPostDone[dk + p.key]) return { phase: "adhkar", p: p, start: start };
    }
    return null;
  }
  function contentView(d, ns, t, sch) {
    if (!window.ClockReader) return null;
    var nowMs = Date.now(), dk = dayKey(d);
    var post = sch ? contentPost(ns, sch, dk) : null;
    if (cSeg) {
      var since = (nowMs - cSeg.start) / 1000, total = ClockReader.total(cSeg.view.key);
      if ((total > 0 && since >= total) || (!total && since > 15) || since > (cSeg.post ? 3600 : 1200)) { if (cSeg.post) cPostDone[cSeg.post] = 1; cSeg = null; }
    }
    if (post && post.phase === "wait" && cSeg && cSeg.view.kind === "fatwa") cSeg = null;
    if (post && post.phase === "adhkar" && !(cSeg && cSeg.post === dk + post.p.key)) {
      cSeg = { post: dk + post.p.key, start: nowMs - (ns - post.start) * 1000,
        view: { kind: "adhkar", key: "post" + dk + post.p.key, once: true, p: post.p, label: "أذكار بعد الصلاة", sub: "بعد صلاة " + NAMES[post.p.key] } };
    }
    for (var g = 0; !cSeg && g < 4; g++) { var v = contentPick(d, ns, t, post && post.phase === "wait"); if (v) cSeg = { view: v, start: nowMs }; }
    if (!cSeg) return null;
    // حركة خفيفة كل دقيقة لحماية الشاشة من الاحتراق
    var m = Math.floor(nowMs / 60000) % 8, r = $("reader");
    if (r) { r.style.setProperty("--cx", [0, 1, 2, 1, 0, -1, -2, -1][m] * 0.5 + "vmin"); r.style.setProperty("--cy", [0, -1, 0, 1, 2, 1, 0, -1][m] * 0.4 + "vmin"); }
    cSeg.view.since = (nowMs - cSeg.start) / 1000;
    return cSeg.view;
  }

  // الإصدار ١٧٫١٠: منتصف الليل والثلث الأخير والفجر (قبل فجر اليوم: ليلة البارحة، وبعده: الليلة القادمة)
  function yesterday(d) { var y = new Date(d); y.setDate(y.getDate() - 1); return y; }
  function nightUpdate(d, ns, t) {
    var info = S.nightTimes === false ? null : ClockNight.pick(ns, t, timesFor(yesterday(d)), timesFor(tomorrow(d)));
    ClockNight.update(info, S, fmtMinText);
  }
  function dayBarUpdate(d) {
    var hj = null, ann = [];
    try { hj = ClockSeasons.hijri(d, S); } catch (e) {}
    if (window.ClockTicker && window.ClockAnnouncements && S.tickerEnabled !== false)
      ann = ClockTicker.items(ClockAnnouncements.all(), S, d).map(function (it) { return { label: it.label, kind: it.kind, text: it.text }; });
    ClockDayBar.update(d, S, hj, ann);
  }
  function fatwaState() {
    if (!window.ClockFatwa || !window.ClockReader || !S.fatwaEnabled || !(S.fatwaEveryMinutes > 0)) { fatwaCur = null; return null; }
    var nowMs = Date.now();
    if (fatwaCur && nowMs < fatwaUntil) return fatwaCur;
    if (fatwaCur) { fatwaCur = null; fatwaLast = nowMs; return null; }
    if (nowMs - fatwaLast < S.fatwaEveryMinutes * 60000) return null;
    var nf = ClockFatwa.next(S);
    if (!nf) { fatwaLast = nowMs; return null; }
    var dur = Math.min(Math.max(1, Math.min(30, +S.fatwaMaxMinutes || 4)) * 60, ClockReader.fatwaDuration(nf.f)); // الإصدار ١٨: أقصى مدة للفتوى
    fatwaUntil = nowMs + dur * 1000;
    fatwaCur = { kind: "fatwa", key: "fatwa" + nowMs, fatwa: nf.f, start: nowMs, sub: nf.n > 1 ? QRnum(nf.i + 1) + " من " + QRnum(nf.n) : "" };
    return fatwaCur;
  }
  function QRnum(n) { return digits(n); }

  // ——— المناسبات الخاصة (الإصدار ٦) ———
  var eventsToday = [], eventsKey = "", curNs = 0;
  function computeEvents(d, sch) {
    if (!window.ClockEvents) return;
    var k = dayKey(d) + "|" + JSON.stringify(S.events || []) + S.taraweeh + S.qiyamTime + S.eidPrayerTime + S.hijriOffset + JSON.stringify(S.hijriAnchors || []);
    if (k === eventsKey) return;
    eventsKey = k;
    var hj = window.ClockSeasons && ClockSeasons.hijri(d, S);
    eventsToday = ClockEvents.forDay(d, { sch: sch, hijri: hj, S: S });
  }
  function renderEvent(ns) {
    var el = $("eventCard"); if (!el) return;
    var ev = window.ClockEvents && ClockEvents.featured(eventsToday, ns);
    if (!ev) { if (!el.hidden) { el.hidden = true; document.body.classList.remove("has-event"); } return; }
    el.hidden = false; document.body.classList.add("has-event");
    el.dataset.tone = ev.tone;
    var title = ev.title + (ev.person ? " على " + ev.person : "");
    var sub = ev.type === "funeral" ? "إنّا لله وإنّا إليه راجعون" + (ev.note ? " • " + ev.note : "") : (ev.note || (S.englishNames ? ev.en : ""));
    var time = (ev.when ? ev.when + " • " : "") + fmtMinText(Math.round(ev.at / 60));
    var left = ns >= ev.at ? "الآن" : (ev.at - ns <= 3 * 3600 ? "بعد " + fmtDur(ev.at - ns) : "");
    if ($("evTitle").textContent !== title) $("evTitle").textContent = title;
    if ($("evSub").textContent !== digits(sub)) $("evSub").textContent = digits(sub);
    if ($("evTime").textContent !== time) $("evTime").textContent = time;
    $("evLeft").textContent = left;
    el.classList.toggle("now", ns >= ev.at);
  }

  // ——— شريط اليوم ———
  var dlBuilt = "";
  function renderDayline(d, nowMin, t, nxKey) {
    var box = $("dayline"); if (!box || !S.dayline || !window.ClockEvents) return;
    var L = ClockEvents.dayline(nowMin + d.getSeconds() / 60, t);
    var k = dayKey(d) + nxKey + S.englishNames + S.use24h + S.arabicDigits;
    if (dlBuilt !== k) {
      dlBuilt = k;
      var fri = isFriday(d);
      $("dlMarks").innerHTML = L.marks.map(function (m) {
        var nk = m.key === "dhuhr" && fri ? "jumuah" : m.key;
        return '<span class="dl-m' + (m.key === "sunrise" ? " minor" : "") + (m.key === nxKey ? " next" : "") + '" style="right:' + (m.x * 100).toFixed(2) + '%"><i></i><b>' + NAMES[nk] + "</b><em>" + fmtMinText(t[m.key]) + "</em></span>";
      }).join("");
    }
    $("dlFill").style.width = (L.now * 100).toFixed(2) + "%";
    var orb = $("dlOrb");
    orb.style.right = (L.now * 100).toFixed(2) + "%";
    orb.classList.toggle("moon", L.night);
  }

  // ——— الطقس (open-meteo بدون مفتاح) ———
  var WX = { 0: "صحو", 1: "صحو غالباً", 2: "غائم جزئياً", 3: "غائم", 45: "ضباب", 48: "ضباب", 51: "رذاذ", 53: "رذاذ", 55: "رذاذ", 61: "مطر خفيف", 63: "مطر", 65: "مطر غزير", 80: "زخات", 81: "زخات", 82: "زخات قوية", 95: "عاصفة رعدية", 96: "عاصفة رعدية", 99: "عاصفة رعدية" };
  function loadWeather() {
    if (!S.showWeather || !window.fetch) return;
    fetch("https://api.open-meteo.com/v1/forecast?latitude=" + S.latitude + "&longitude=" + S.longitude + "&current=temperature_2m,weather_code&timezone=auto")
      .then(function (r) { return r.json(); }).then(function (j) {
        var c = j.current; if (!c) return;
        $("wx").textContent = "• " + digits(Math.round(c.temperature_2m)) + "° " + (WX[c.weather_code] || "");
      }).catch(function () {});
  }
  loadWeather(); setInterval(loadWeather, 30 * 60 * 1000);

  // ——— إعادة التحميل اليومية بعد أذكار الفجر ———
  var loadedAt = Date.now();
  function maybeReload(d, ns, sch) {
    if (!S.dailyReload || simulating) return;
    var fajr = sch[0], at = SCH.hm(S.dailyReloadAt), due;
    // الإصدار ١٦٫٥: موعد يختاره المسؤول (مثل 02:30)، ويتأجّل حتى عشرين دقيقة إن صادف أذاناً أو إقامة أو صلاة أو أذكاراً
    if (at != null) due = ns >= at * 60 && ns < at * 60 + 1200 && !SCH.state(ns, sch, S) && !SCH.session(ns, sch, S);
    else due = ns >= fajr.Z + 60 && ns < fajr.Z + 600;
    if (due && Date.now() - loadedAt > 3600 * 1000) {
      if (navigator.onLine === false && !navigator.serviceWorker) return; // لا تُخاطر بصفحة فارغة بدون إنترنت أو نسخة محفوظة
      location.reload();
    }
  }

  // ——— الإصدار ١١٫٢: تبديل الأرقام بسلاسة ———
  // كل رقم في عنصر مستقل؛ عند تبدّل الدقيقة يتحرك الرقم المتغير وحده (إزاحة وشفافية فقط، بلا ضبابية ثقيلة)
  function setDigits(el, str) {
    var kids = el.children, chars = str.split("");
    if (kids.length !== chars.length || el.textContent.length !== chars.length) {
      el.innerHTML = chars.map(function (ch) { return '<span class="dg">' + ch + "</span>"; }).join("");
      return; // أول عرض أو تغيّر عدد الخانات: بلا حركة
    }
    chars.forEach(function (ch, i) {
      var k = kids[i]; if (k.textContent === ch) return;
      k.setAttribute("data-old", k.textContent); // الإصدار ١٤: الرقم القديم ينزلق خارجاً والجديد يدخل
      k.textContent = ch;
      if (S.liteMode || document.body.classList.contains("lite")) return;
      k.classList.remove("in"); void k.offsetWidth; k.classList.add("in");
    });
  }

  // ——— الحلقة الرئيسية ———
  function tick() {
    var d = now();
    var ns = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
    var nowMin = Math.floor(ns / 60);
    var t = timesFor(d);
    var sch = schFor(d);

    // الساعة
    var h = d.getHours(), ap = "";
    if (!S.use24h) { ap = h < 12 ? L("am") : L("pm"); h = h % 12 || 12; }
    var hm = digits((S.use24h ? pad(h) : h) + ":" + pad(d.getMinutes()));
    if ($("hm").textContent !== hm) setDigits($("hm"), hm);
    var secTxt = digits(pad(d.getSeconds()));
    if ($("sec").textContent !== secTxt) $("sec").textContent = secTxt;
    $("ampm").textContent = ap;
    $("ovClock").textContent = hm + (ap ? " " + ap : "");
    ovStripData = { d: d, t: t, hm: hm, ap: ap };
    renderDates(d);
    applyPalette(nowMin, t);

    // الحالة: أحداث الصلاة أولاً، ثم الإعلانات في الأوقات العادية
    curNs = ns;
    computeEvents(d, sch);
    var st = SCH.state(ns, sch, S);
    if (FORCE_QUIET && PREVIEW_MODE) st = forcedState(FORCE_QUIET, ns, sch);
    playSounds(st);
    iqamaPreAlert(st);
    // الإصدار ١٦٫٨: «معاينة العدّ» على الشاشة نفسها (بعد الأصوات، فلا تُشغَّل نغمة أثناء المعاينة)
    if (Date.now() < iqPreviewUntil && (!st || st.name !== "prayer")) st = forcedState("iqama", ns, sch);
    else iqPreviewUntil = 0;
    // الإصدار ١٦٫٩: «شاشة المحتوى» (شاشة ثانوية): الأذان دقيقة واحدة ثم يستأنف العرض حتى الإقامة، والعدّ في الشريط
    var cIq = null, cMode = contentMode();
    if (cMode && st && !st.preview) {
      if (st.name === "adhan") {
        var cAs = ns - st.p.A;
        if (S.contentAdhan === "off" || cAs >= Math.max(10, +S.contentAdhanSeconds || 60)) { cIq = st.p.I > ns ? { p: st.p, left: st.p.I - ns } : null; st = null; }
        else if (S.contentAdhan === "black") st.blank = true;
      } else if (st.name === "iqama") { cIq = st; st = null; }
      else if (st.name === "adhkar" || st.name === "ayah") st = null;
    }
    document.body.classList.toggle("content-mode", cMode);
    var qp = quietPhase(st, ns);
    var calmAfter = qp === "after";
    if (calmAfter) st = null; // الإصدار ١٢: انتهت مدة الشاشة الهادئة فتعود الساعة المعتادة حتى الأذكار
    applyKhushoo(st);
    applyMute(st, qp);
    document.body.classList.toggle("kh-quiet", qp === "before" || qp === "prayer");
    clockSane(d);
    var nx = SCH.next(ns, t, timesFor(tomorrow(d)).fajr);
    preAlert(ns, nx);
    if (!st && !simRestOff) {
      var r = SCH.rest(ns, sch, t, S, isFriday(d));
      restActive = !!r;
      if (r && Date.now() < restWakeUntil) r = null; // الإصدار ١٦٫٣: أُوقظت الشاشة مؤقتاً بالنقر أو «موافق»
      if (!r && Date.now() < restPreviewUntil) r = "preview"; // معاينة شاشة السكون من الإعدادات السريعة
      if (r) {
        var nk = nx.next.key === "dhuhr" && isFriday(d) ? "jumuah" : nx.next.key;
        st = { name: "rest", kind: r, nextText: (nx.next.key === "sunrise" ? "الشروق " : NAMES[nk] + " ") + fmtMinText(Math.round(nx.next.at / 60)) };
      }
    } else restActive = false;
    // الإصدار ٧: ما بعد الصلاة وأذكار الصباح والمساء والفتاوى تُعرض في «حلقة الذكر» والساعة ظاهرة
    var view = null, dk = dayKey(d);
    if (cMode) { if (!st) view = contentView(d, ns, t, sch); }
    else if (st && (st.name === "adhkar" || st.name === "ayah")) {
      view = { kind: st.name, key: st.name + dk + st.p.key, since: st.since, p: st.p, seed: dk + st.p.key, sub: "بعد صلاة " + NAMES[st.p.key] };
    } else if (!st && !calmAfter) {
      var ses = SCH.session(ns, sch, S);
      if (ses) view = { kind: ses.name, key: ses.name + dk, since: ses.since, sub: "" };
    }
    if (!cMode && !st && !view && !calmAfter) {
      var ann = announcementState(d);
      if (ann) st = { name: "ann", a: ann.a, i: ann.i, n: ann.n };
    }
    if (!cMode && !st && !view && !calmAfter) {
      var fw = fatwaState();
      if (fw) { view = fw; view.since = (Date.now() - fw.start) / 1000; }
    }
    if (qp === "before" || qp === "prayer") {
      if (window.ClockReader) ClockReader.hide();
      overlay(null);
      renderQuiet(qp, st, d, ns, t, sch);
    } else if (view && window.ClockReader) {
      if (window.ClockQuiet) ClockQuiet.hide();
      var dd = dockData(d, ns, nowMin, t, nx, sch);
      if (cIq) { dd.nextLabel = "الإقامة"; dd.nextName = NAMES[cIq.p.key]; dd.nextLeft = fmtDur(cIq.left); }
      document.body.classList.toggle("c-iq", !!cIq);
      document.body.classList.toggle("c-iq-red", !!cIq && iqamaRed(cIq.left));
      ClockReader.show(view, dd);
      if (cMode && window.ClockDayBar) dayBarUpdate(d); // الإصدار ١٧٫٩: شريط «في مثل هذا اليوم» والصحابة والإعلانات
      overlay(null);
      if (!st) st = { name: "reading", kind: view.kind };
    } else {
      if (window.ClockQuiet) ClockQuiet.hide();
      if (window.ClockReader) ClockReader.hide();
      overlay(st && st.name !== "adhkar" && st.name !== "ayah" ? st : null);
    }
    renderTicker(d);
    if (window.ClockAsma) try { ClockAsma.tick(d, ns, t, S); } catch (e) {} // الإصدار ١٧٫٩: شعار الأسماء الحسنى
    if (window.ClockNight) try { nightUpdate(d, ns, t); } catch (e) {} // الإصدار ١٧٫١٠: توقيتات الليل

    renderSeason(d);

    // الصلاة القادمة
    var key = nx.next.key === "dhuhr" && isFriday(d) ? "jumuah" : nx.next.key;
    $("heroLabel").textContent = nx.next.key === "sunrise" ? L("upcoming") : (nx.next.tomorrow ? L("nextTomorrow") : L("next"));
    $("heroName").textContent = NAMES[key];
    $("heroCount").textContent = fmtDur(nx.left);
    var atMin = Math.round(nx.next.at / 60);
    var heroMode = S.heroMode || "countdown";
    $("heroAt").textContent = (nx.next.key === "sunrise" ? "" : L("adhan") + " ") + fmtMinText(atMin);
    var nrow = nx.next.key === "sunrise" ? null : (nx.next.tomorrow ? schFor(tomorrow(d))[0] : sch.filter(function (x) { return x.base === nx.next.key; })[0]);
    $("heroIq").textContent = nrow && nrow.iqamaMin > nrow.adhan ? L("iqama") + " " + fmtMinText(nrow.iqamaMin) + (S.cardGap !== false ? " (" + digits(nrow.iqamaMin - nrow.adhan) + " " + L("min") + ")" : "") : "";
    // الإصدار ١٦٫٣: بالنقر على الصلاة القادمة يتبدّل الرقم الكبير بين العدّ التنازلي وموعد الأذان وموعد الإقامة
    $("hero").dataset.mode = heroMode;
    var heroT = heroMode === "adhan" ? atMin : heroMode === "iqama" ? (nrow && nrow.iqamaMin > nrow.adhan ? nrow.iqamaMin : atMin) : null;
    if (heroT != null) { var hHtml = fmtMin(heroT, true); if ($("heroCount").innerHTML !== hHtml) $("heroCount").innerHTML = hHtml; } // مثل بطاقات الصلوات: «م 12:21»
    if (heroMode !== "countdown" && nx.next.key !== "sunrise") {
      var heroIqMode = heroMode === "iqama" && nrow && nrow.iqamaMin > nrow.adhan;
      $("heroLabel").textContent = (nx.next.tomorrow ? L("nextTomorrow") : L("next")) + " • " + (heroIqMode ? L("iqama") : L("adhan"));
      $("heroAt").textContent = L("inT", { t: fmtDur(nx.left) }); // العدّ التنازلي ينتقل إلى السطر الصغير
    }
    if ($("dial") && window.ClockDial) {
      ClockDial.build($("dial"), t, isFriday(d));
      ClockDial.update(ns / 60, t, nx.prev.at / 60, nx.next.tomorrow ? "fajr" : nx.next.key);
    }
    if ($("arch") && window.ClockMihrab && document.body.dataset.layout !== "arc") { // الإصدار ١٦: لا رسم للمحراب المخفي
      var hj = window.ClockSeasons && ClockSeasons.hijri(d, S);
      ClockMihrab.update($("arch"), d, S, hj && hj.d);
    }
    // رمضان: الإفطار والإمساك
    var rh = S.ramadanHero && window.ClockEvents && ClockEvents.ramadanHero(ns, nx, t, S.imsakMinutes, inRamadan(d), inRamadan(tomorrow(d)));
    $("hero").classList.toggle("ramadan", !!rh);
    if (rh) {
      $("heroLabel").textContent = rh.label;
      $("heroName").textContent = rh.name;
      $("heroCount").textContent = fmtDur(rh.left);
      $("heroAt").textContent = rh.iftar ? "أذان المغرب " + fmtMinText(atMin) : "الإمساك " + fmtMinText(Math.round(rh.at / 60));
      $("heroIq").textContent = rh.imsak ? "الفجر " + fmtMinText(atMin) : $("heroIq").textContent;
    }
    if ($("heroEn")) $("heroEn").textContent = S.englishNames ? (rh ? (rh.iftar ? "Iftar" : "Imsak") : (nx.next.key === "sunrise" ? "Sunrise" : "Next prayer \u2022 " + NAMES_EN[key])) : "";
    renderEvent(ns);
    renderDayline(d, nowMin, t, nx.next.tomorrow ? "fajr" : nx.next.key);
    var dot = $("hero").querySelector(".dot");
    if (dot) dot.style.display = $("heroIq").textContent ? "" : "none";
    $("hero").classList.toggle("soon", nx.left <= 600 && nx.next.key !== "sunrise");
    renderCards(d, nx.next, ns);

    // الشرائح (لا تُبدَّل لحظة تبدّل الدقيقة كي لا تتزاحم الحركتان)
    var quiet = d.getSeconds() >= 58 || d.getSeconds() <= 1;
    // الإصدار ١٦٫٦: التذييل للشريط المتحرك وحده، والآية في سطرها تحت الساعة؛ الشرائح القديمة لا تُعرض
    if (window.ClockVerse) ClockVerse.tick(S, d.getTime(), !!st);
    if (window.ClockFrames && d.getSeconds() % 2 === 0) ClockFrames.draw(S);
    if (S.showSlides && S.footSlides === true && !st && !quiet && !calmAfter && (!lastSlide || Date.now() - lastSlide >= Math.max(S.slideSeconds * 1000, slideHold))) {
      var list = buildSlides(nowMin, t);
      slideHold = 0;
      if (list.length) slideHold = showSlide(list[slideIdx++ % list.length]) || 0;
      lastSlide = Date.now();
    }

    maybeReload(d, ns, sch);
    shiftPixels(d);
    window.__clockTick = Date.now(); // نبض للمراقب الذاتي (js/health.js)
    if (d.getSeconds() % 15 === 7 || !brKey) { applyBrightness(nowMin, t); verifyToday(d, t); } // بعيداً عن لحظة تبدّل الدقيقة
    if (window.ClockThemes && ClockThemes.tick) ClockThemes.tick({ d: d, ns: ns, t: t, nx: nx, st: st }); // الإصدار ١٣
    if (window.ClockV14UI) ClockV14UI.tick({ d: d, ns: ns, nowMin: nowMin, t: t, nx: nx, sch: sch, st: st, view: view, calm: calmAfter, S: S, digits: digits, fmtDur: fmtDur, fmtMinText: fmtMinText, L: L, NAMES: NAMES }); // الإصدار ١٤
    if (window.ClockLook) ClockLook.tick({ d: d, ns: ns, t: t, nx: nx, sch: sch, st: st, friday: isFriday(d), S: S, fmtMinText: fmtMinText, fmtDur: fmtDur, digits: digits, NAMES: NAMES, annLeft: st && st.name === "ann" ? Math.max(0, annShowUntil - Date.now()) / (S.annSeconds * 1000) : 0, quiet: quiet });
  }

  // ——— الأصوات عند تغيّر الحالة ———
  // الإصدار ١٦٫٧: «لم يُفحص بعد» قيمة مستقلة عن «لا حدث» (null)؛ كانت القيمتان واحدة فيُعدّ أول أذان بعد فتح الشاشة
  // «منتصف حدث» ويُسكت، فلا يُسمع أذان بعد كل تشغيل أو إعادة تحميل
  var lastSound;
  function playSounds(st) {
    var k = st && (st.name === "adhan" || st.name === "prayer") ? st.name + st.p.key : null;
    var first = lastSound === undefined;
    if (k === lastSound) return;
    lastSound = k;
    if (!k || first || !S.soundAlerts || !window.ClockSound) return; // لا صوت عند فتح الصفحة في منتصف حدث
    // الإصدار ٨: صوت لكل حدث من الأصوات المضمّنة أو ملف مرفوع، والفجر يمكن أن يختلف
    if (st.name === "adhan") {
      var snd = st.p.base === "fajr" && S.fajrSound && S.fajrSound !== "same" ? S.fajrSound : (S.adhanSound || (S.adhanAudio ? "file" : "chime"));
      ClockSound.play(snd, S, st.p.base === "fajr" ? "fajr" : "adhan");
    } else ClockSound.play(S.iqamaSound || "iqama", S, "iqama");
  }
  // تنبيه خفيف قبل الأذان بعدد من الدقائق
  var lastPre = "";
  function preAlert(ns, nx) {
    var m = +S.preAlertMinutes || 0;
    if (!m || !S.soundAlerts || !window.ClockSound || nx.next.key === "sunrise" || mutedNow || simulating && speed > 1) return;
    var left = nx.left, tag = nx.next.key + Math.round(nx.next.at / 60);
    if (left <= m * 60 && left > m * 60 - 5 && lastPre !== tag) { lastPre = tag; ClockSound.play("soon", S, "soon"); }
  }
  // الإصدار ١٢: تنبيه خفيف قبل الإقامة بدقيقة (اختياري)
  var lastIqPre = "";
  function iqamaPreAlert(st) {
    if (!S.iqamaPreAlert || !st || st.name !== "iqama" || !S.soundAlerts || !window.ClockSound || PREVIEW_MODE || simulating && speed > 1) return;
    var tag = dayKey(now()) + st.p.key;
    if (st.left <= 60 && st.left > 54 && lastIqPre !== tag) { lastIqPre = tag; if (!mutedNow) ClockSound.play(S.iqamaPreSound || "soon", S, "soon"); }
  }
  // الإصدار ١٢: كتم التنبيهات أثناء الصلاة: لا أصوات من الساعة بعد نغمة الإقامة، وفي تطبيق أندرويد تُكتم أصوات إشعارات الجهاز ثم تعود
  var mutedNow = false;
  function applyMute(st, qp) {
    var m = S.muteDuringPrayer !== false && !!st && st.name === "prayer" && qp !== "after" && !PREVIEW_MODE;
    if (m === mutedNow) return;
    mutedNow = m;
    // الإصدار ١٦٫٧: كتم إشعارات الجهاز بعد ١٢ ثانية من الإقامة لا في لحظتها، فلا يقطع نغمة الإقامة
    clearTimeout(muteTimer);
    if (m) muteTimer = setTimeout(function () { if (mutedNow) deviceQuiet(true); }, 12000);
    else deviceQuiet(false);
  }
  var muteTimer = 0;
  function deviceQuiet(on) {
    var A = window.AndroidClock;
    if (A && typeof A.setQuiet === "function") { try { A.setQuiet(on); } catch (e) {} }
  }
  deviceQuiet(false); // عند كل تشغيل: إعادة أي كتم بقي من إغلاق التطبيق أثناء صلاة
  // للمعاينة: حالة مصطنعة لصلاة الظهر (أثناء الصلاة أو قبل الإقامة بدقيقتين وربع)
  var forceT0 = Date.now(), iqPreviewUntil = 0;
  function forcedState(kind, ns, sch) {
    var p = sch[1];
    // الإصدار ١٦٫٨: معاينة العدّ: يبدأ قبل اللون الأحمر بثوانٍ ثم الأحمر ثم الدقيقة السوداء، ويعيد الكرّة
    if (kind === "before" || kind === "iqama") {
      var r = S.iqamaRedMinutes == null ? 2 : +S.iqamaRedMinutes, L0 = Math.max(1, Math.min(10, r || 1)) * 60 + 8;
      var e = Math.floor((Date.now() - forceT0) / 1000) % (L0 + 1);
      return { name: "iqama", p: p, left: L0 - e, preview: true };
    }
    return { name: "prayer", p: p, forced: true };
  }

  // ——— حماية الشاشة: إزاحة بسيطة كل دقيقة ———
  var lastShift = -1;
  function shiftPixels(d) {
    if (!S.pixelShift) return;
    var m = d.getMinutes();
    if (m === lastShift || (lastShift !== -1 && d.getSeconds() < 30)) return; // الإزاحة في منتصف الدقيقة لا عند تبدّلها
    lastShift = m;
    var dx = [0, 2, 3, 2, 0, -2, -3, -2][m % 8], dy = [0, -2, 0, 2, 3, 2, 0, -2][m % 8];
    $("board").style.transform = "translate(" + dx + "px," + dy + "px)";
  }

  ClockAnnouncements.onChange(function () { builtFor = null; });
  // واجهة لبقية الوحدات: تغيير الإعدادات حيّاً (المعاينة، المزامنة من الجوال، النقر لتبديل الخلفية)
  window.ClockApp = {
    get S() { return S; },
    // الإصدار ١٦٫٣: إيقاظ شاشة السكون مؤقتاً (يُرجع true إن كانت ساكنة فعلاً)
    wakeRest: function () {
      if (Date.now() < restPreviewUntil) { restPreviewUntil = 0; return true; }
      if (!restActive) return false;
      restWakeUntil = Date.now() + Math.max(0.5, +S.restWakeMinutes || 2) * 60000;
      return true;
    },
    get resting() { return (restActive && Date.now() >= restWakeUntil) || Date.now() < restPreviewUntil; },
    previewIqama: function () {
      var r = S.iqamaRedMinutes == null ? 2 : +S.iqamaRedMinutes;
      forceT0 = Date.now(); iqPreviewUntil = forceT0 + (Math.max(1, Math.min(10, r || 1)) * 60 + 9) * 1000; tick();
    },
    stopPreviewIqama: function () { iqPreviewUntil = 0; tick(); },
    get previewingIqama() { return Date.now() < iqPreviewUntil; },
    previewRest: function (sec) { restPreviewUntil = Date.now() + (sec || 10) * 1000; restWakeUntil = 0; },
    refresh: function () { builtFor = null; dateFor = null; },
    setSettings: function (n) {
      S = eff(n); dayCache = {}; weekCache = {}; builtFor = null; dateFor = null; seasonFor = null; slideIdx = 0; lastSlide = 0; dlBuilt = "";
      applyLang(); applyStatic(); applyOrientation();
      if (window.ClockV14UI) ClockV14UI.apply(S);
      if (window.ClockReader) ClockReader.setSettings(S, { preview: PREVIEW_MODE });
      preloadContent();
      if (window.ClockLook) ClockLook.apply(S);
      if (window.ClockPerf) ClockPerf.apply();
      tick();
    },
    tick: function () { tick(); }
  };
  if (window.ClockReader) ClockReader.setSettings(S, { preview: PREVIEW_MODE });
  preloadContent();
  if (window.ClockLook) ClockLook.init(S);
  if (window.ClockV14UI) ClockV14UI.apply(S);
  tick();
  // الإصدار ١١٫٢: تحديث واحد عند بداية كل ثانية تماماً (بدل ٤ مرات في الثانية)، مرسوم مع إطار الشاشة التالي
  // فتظهر الثانية في موعدها بلا تأخر متذبذب، ويقل العمل على الأجهزة الضعيفة أربعة أضعاف.
  if (simulating && speed > 1) setInterval(tick, 250);
  else (function loop() {
    var ms = 1000 - (now().getTime() % 1000);
    setTimeout(function () { requestAnimationFrame(function () { tick(); loop(); }); }, ms + 4);
  })();
  // صمّام أمان: إن توقف الموقّت (تبويب في الخلفية ثم عاد) نعيد التحديث فوراً
  document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); });
})();
