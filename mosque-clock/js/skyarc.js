/*
 * الإصدار ١٦: «قوس السماء»، التوزيع الوحيد للشاشة.
 * قوس يرسم اليوم من الفجر إلى العشاء، وعليه علامات الصلوات والشمس نهاراً والهلال ليلاً.
 * الساعة والصلاة القادمة في قلبه، وخلفه سماء يتبع لونها ارتفاع الشمس الحقيقي.
 *
 * الأداء (دروس الإصدار ١٥٫١):
 * - لا فلاتر ولا تمويه في الرسم.
 * - القوس والسماء يُحدَّثان مرة في الدقيقة، أو عند تغيّر الصلاة القادمة، لا مع كل ثانية.
 * - النجوم ترسم مرة واحدة عند تغيّر حجم الشاشة.
 * الساعة والعدّاد نص HTML منفصل فوق الرسم، فتحديثهما كل ثانية لا يعيد رسم القوس.
 * دوال الهندسة صافية لتُختبر في Node.
 */
(function (root) {
  var NS = "http://www.w3.org/2000/svg";
  var VB = { x: 0, y: -40, w: 1000, h: 620 }; // الإصدار ١٦٫٧: أُزيل فراغ فوق اسم الظهر، فيكبر القوس ويرتفع
  var CX = 500, CY = 440, R = 400, PHI0 = -14, PHI1 = 194;
  var KEYS = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];

  function pt(phi, r) {
    r = r == null ? R : r;
    var a = phi * Math.PI / 180;
    return [+(CX + r * Math.cos(a)).toFixed(2), +(CY - r * Math.sin(a)).toFixed(2)];
  }
  function arcPath(a, b, r) {
    r = r == null ? R : r;
    var p1 = pt(a, r), p2 = pt(b, r);
    return "M" + p1[0] + "," + p1[1] + " A" + r + "," + r + " 0 " + (Math.abs(b - a) > 180 ? 1 : 0) + " 0 " + p2[0] + "," + p2[1];
  }
  // زاوية الوقت (دقائق من منتصف الليل) على القوس:
  // الفجر إلى الشروق تحت الأفق يميناً، والشروق إلى المغرب فوقه، والمغرب إلى العشاء تحته يساراً
  function phiOf(m, t) {
    var seg = [[t.fajr, PHI0], [t.sunrise, 0], [t.maghrib, 180], [t.isha, PHI1]];
    if (m <= seg[0][0]) return PHI0;
    if (m >= seg[3][0]) return PHI1;
    for (var i = 0; i < 3; i++) {
      var a = seg[i], b = seg[i + 1];
      if (m <= b[0]) return a[1] + (b[1] - a[1]) * (m - a[0]) / Math.max(1e-6, b[0] - a[0]);
    }
    return PHI1;
  }
  // الليل: القمر يعبر القوس نفسه عائداً من جهة المغرب والعشاء (يساراً) إلى الفجر (يميناً)، بعيداً عن العدّاد في الوسط
  // الإصدار ١٦٫٧: يظهر من المغرب (بعد الغروب) لا من العشاء
  function moonPhi(m, t) {
    var start = m >= t.maghrib ? t.maghrib : t.maghrib - 1440, end = m >= t.maghrib ? t.fajr + 1440 : t.fajr;
    var f = Math.max(0, Math.min(1, (m - start) / Math.max(1, end - start)));
    return 180 + (PHI0 - 180) * f; // يطلع من الأفق عند المغرب، لا فوق اسم العشاء
  }
  function moonAt(m, t) { return pt(moonPhi(m, t)); }
  function moonTime(m, t) { return m >= t.maghrib || m < t.fajr; }

  // طور القمر الفلكي من التاريخ: العمر بالأيام منذ آخر محاق، والجزء المضاء، وهل هو متزايد
  var SYN = 29.530588853, NEW0 = Date.UTC(2000, 0, 6, 18, 14);
  function moonPhase(date) {
    var days = (date.getTime() - NEW0) / 864e5, age = ((days % SYN) + SYN) % SYN, f = age / SYN;
    return { age: age, f: f, lit: (1 - Math.cos(2 * Math.PI * f)) / 2, waxing: f < 0.5 };
  }
  // شكل الجزء المضاء: حافة نصف دائرة في جهة الشمس، والفاصل نصف قطع ناقص.
  // المتزايد (أول الشهر) مضاء من جهة المغرب = يسار القوس، والمتناقص (آخر الشهر) من جهة المشرق = يمينه
  function moonShape(ph, r) {
    var k = Math.cos(2 * Math.PI * ph.f), rx = +(Math.abs(k) * r).toFixed(2), s = ph.waxing ? 1 : -1;
    var limb = "M0," + (-r) + " A" + r + "," + r + " 0 0 " + (s > 0 ? 0 : 1) + " 0," + r;
    // هلال (k>0): الفاصل ينحني نحو الحافة المضاءة؛ أحدب (k<0): ينحني بعيداً عنها
    var toLit = k > 0, sweep = (s > 0) === toLit ? 1 : 0;
    return limb + " A" + rx + "," + r + " 0 0 " + sweep + " 0," + (-r) + "Z";
  }
  function isNight(m, t) { return m >= t.isha || m < t.fajr; }

  // ألوان السماء (أعلى، أسفل) حسب ارتفاع الشمس: داكنة بما يكفي ليبقى النص الأبيض واضحاً نهاراً
  var SKY = [[-90, [4, 7, 15], [10, 17, 41]], [-18, [6, 11, 30], [18, 26, 60]], [-12, [15, 22, 64], [40, 40, 90]],
    [-6, [27, 33, 83], [91, 59, 108]], [-2, [37, 48, 106], [140, 72, 68]], [2, [45, 74, 133], [150, 86, 52]],
    [8, [40, 90, 150], [128, 96, 62]], [20, [31, 92, 155], [52, 96, 140]], [60, [24, 79, 140], [44, 92, 140]]];
  function mixc(a, b, f) { return a.map(function (v, i) { return Math.round(v + (b[i] - v) * f); }); }
  function skyColors(alt) {
    if (alt <= SKY[0][0]) return [SKY[0][1], SKY[0][2]];
    for (var i = 0; i < SKY.length - 1; i++) {
      var A = SKY[i], B = SKY[i + 1];
      if (alt <= B[0]) { var f = (alt - A[0]) / (B[0] - A[0]); return [mixc(A[1], B[1], f), mixc(A[2], B[2], f)]; }
    }
    var Z = SKY[SKY.length - 1]; return [Z[1], Z[2]];
  }
  function rgb(c) { return "rgb(" + c.join(",") + ")"; }

  // ——— الرسم في الصفحة ———
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  var dom = null, lastKey = "", lastSky = "", lastStarsOp = -1, lastSize = "";

  function ensure() {
    if (dom) return dom;
    var win = document.querySelector("#board .window");
    if (!win) return null;
    var sky = document.createElement("div"); sky.id = "skyBg"; sky.setAttribute("aria-hidden", "true");
    var stars = document.createElement("canvas"); stars.id = "arcStars"; stars.setAttribute("aria-hidden", "true");
    document.body.insertBefore(stars, document.body.firstChild);
    document.body.insertBefore(sky, document.body.firstChild);

    var wrap = document.createElement("div"); wrap.id = "arcWrap";
    var svg = el("svg", { id: "skyArc", viewBox: VB.x + " " + VB.y + " " + VB.w + " " + VB.h, preserveAspectRatio: "xMidYMax meet", "aria-hidden": "true" });
    var defs = el("defs", {}, svg);
    var g = el("linearGradient", { id: "arcGold", x1: "1", y1: "0", x2: "0", y2: "0" }, defs);
    el("stop", { offset: "0", "stop-color": "#f6dfa4" }, g); el("stop", { offset: "1", "stop-color": "#ecc46f" }, g);
    var gs = el("radialGradient", { id: "arcSunGlow" }, defs);
    el("stop", { offset: "0", "stop-color": "#fff6d8" }, gs); el("stop", { offset: ".35", "stop-color": "#ffd36e", "stop-opacity": ".85" }, gs);
    el("stop", { offset: "1", "stop-color": "#ffb347", "stop-opacity": "0" }, gs);
    var base = el("g", { "class": "arc-base" }, svg);
    el("path", { d: arcPath(PHI0, PHI1), "class": "arc-track" }, base);
    // الأفق على جانبي القوس فقط، فلا يمر تحت العدّاد
    el("line", { x1: 40, y1: CY, x2: 290, y2: CY, "class": "arc-horizon" }, base);
    el("line", { x1: 710, y1: CY, x2: 960, y2: CY, "class": "arc-horizon" }, base);
    var prog = el("path", { d: "", "class": "arc-prog" }, base);
    var marks = el("g", { "class": "arc-marks" }, svg);
    var body = el("g", { "class": "arc-body" }, svg);
    var glow = el("circle", { r: 62, fill: "url(#arcSunGlow)", "class": "arc-glow" }, body);
    var sun = el("circle", { r: 17, "class": "arc-sun" }, body);
    var moonG = el("g", { "class": "arc-moon-g" }, body);
    el("circle", { r: 26, "class": "arc-moon-dark" }, moonG); // بقية القرص بضوء الأرض الخافت، كما يُرى في الطبيعة
    var moon = el("path", { d: crescent(0, 0, 20), "class": "arc-moon" }, moonG);
    wrap.appendChild(svg);
    var center = document.createElement("div"); center.id = "arcCenter";
    wrap.appendChild(center);
    win.appendChild(wrap);
    dom = { win: win, wrap: wrap, svg: svg, prog: prog, marks: marks, glow: glow, sun: sun, moon: moon, moonG: moonG, sky: sky, stars: stars, center: center };
    addEventListener("resize", function () { lastSize = ""; fit(); drawStars(); });
    return dom;
  }
  // هلال: نصف دائرة يسرى يُقتطع منها قوس أوسع، فيبقى سُمكه نصف القطر في وسطه
  function crescent(x, y, r) {
    var r2 = r * 1.25;
    return "M" + x + "," + (y - r) + " A" + r + "," + r + " 0 0 0 " + x + "," + (y + r) +
      " A" + r2 + "," + r2 + " 0 0 1 " + x + "," + (y - r) + "Z";
  }

  // يحجز للقوس أكبر مساحة بنسبة الرسم داخل مكانه، ملتصقاً بأسفله (فوق البطاقات)
  function fit() {
    var d = ensure(); if (!d) return;
    var w = d.win.clientWidth, h = d.win.clientHeight;
    var key = w + "x" + h; if (key === lastSize || !w || !h) return; lastSize = key;
    var s = Math.min(w / VB.w, h / VB.h);
    d.wrap.style.width = Math.floor(VB.w * s) + "px";
    d.wrap.style.height = Math.floor(VB.h * s) + "px";
    d.wrap.style.setProperty("--arc-s", s.toFixed(4));
  }
  function drawStars() {
    var d = ensure(); if (!d) return;
    var cv = d.stars, W = innerWidth, H = innerHeight;
    cv.width = W; cv.height = H;
    var cx = cv.getContext("2d"); if (!cx) return;
    cx.clearRect(0, 0, W, H);
    var seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (var i = 0; i < 140; i++) {
      var x = rnd() * W, y = rnd() * H * 0.7, r = rnd() * 1.3 + 0.3;
      cx.fillStyle = "rgba(230,236,255," + (0.25 + rnd() * 0.6).toFixed(2) + ")";
      cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
    }
  }

  function drawMarks(d, t, nextKey, names) {
    while (d.marks.firstChild) d.marks.removeChild(d.marks.firstChild);
    KEYS.forEach(function (k) {
      var phi = phiOf(t[k], t), p = pt(phi), on = k === nextKey;
      el("circle", { cx: p[0], cy: p[1], r: on ? 11 : 8, "class": "arc-dot" + (on ? " on" : "") }, d.marks);
      // الأسماء خارج القوس، وبجانب العلامات القريبة من الأفق كي لا تقع على الخط
      // (اتجاه النص ltr هنا ليكون start يساره دائماً، والكلمة العربية تتشكّل كما هي)
      var low = phi < 10 || phi > 170, lp = pt(phi, R + 46);
      var anchor = low ? (phi < 90 ? "start" : "end") : "middle";
      if (low) lp = [p[0] + (phi < 90 ? 22 : -22), p[1] - 2];
      var tx = el("text", { x: lp[0], y: lp[1] + 11, "text-anchor": anchor, direction: "ltr", "class": "arc-name" + (on ? " on" : "") }, d.marks);
      tx.textContent = names[k] || k;
    });
  }

  /*
   * c: { d (التاريخ)، t (دقائق)، nx (الصلاة القادمة من ClockSchedule.next)، S، friday، NAMES }
   */
  function update(c) {
    var d = ensure(); if (!d) return;
    fit();
    if (!d.stars.width) drawStars();
    var m = c.d.getHours() * 60 + c.d.getMinutes();
    var nextKey = c.nx && c.nx.next ? (c.nx.next.tomorrow ? "fajr" : c.nx.next.key) : "";
    var names = {}; KEYS.forEach(function (k) { names[k] = (k === "dhuhr" && c.friday && c.NAMES.jumuah) ? c.NAMES.jumuah : c.NAMES[k]; });
    var key = m + "|" + ((c.S || {}).arcMoon !== false) + "|" + nextKey + "|" + KEYS.map(function (k) { return c.t[k]; }).join(",") + "|" + names.dhuhr + "|" + lastSize;
    if (key === lastKey) return;
    lastKey = key;
    drawMarks(d, c.t, nextKey, names);
    var S0 = c.S || {}, moonOn = S0.arcMoon !== false, ph = moonPhase(c.d);
    if (!moonTime(m, c.t)) {
      var phi = phiOf(m, c.t), p = pt(phi);
      d.sun.setAttribute("cx", p[0]); d.sun.setAttribute("cy", p[1]);
      d.glow.setAttribute("cx", p[0]); d.glow.setAttribute("cy", p[1]);
      d.glow.setAttribute("opacity", phi < 0 || phi > 180 ? ".45" : ".9");
      d.sun.style.display = ""; d.glow.style.display = ""; d.moonG.style.display = "none";
      d.prog.setAttribute("d", arcPath(PHI0, Math.max(PHI0 + 0.01, phi)));
    } else {
      var q = moonAt(m, c.t);
      d.moon.setAttribute("d", moonShape(ph, 26));
      d.moonG.setAttribute("transform", "translate(" + q[0] + " " + q[1] + ") rotate(" + (ph.waxing ? -20 : 20) + ")");
      d.glow.setAttribute("cx", q[0]); d.glow.setAttribute("cy", q[1]); d.glow.setAttribute("opacity", (0.08 + 0.22 * ph.lit).toFixed(2));
      d.sun.style.display = "none"; d.moonG.style.display = moonOn ? "" : "none"; d.glow.style.display = moonOn ? "" : "none";
      // ما مضى من الليل يُضاء بلون فضي خافت من المغرب حتى موضع القمر
      d.prog.setAttribute("d", arcPath(moonPhi(m, c.t), 180.01));
    }
    d.svg.classList.toggle("night", isNight(m, c.t));
    // السماء
    var S = c.S || {}, alt = -30;
    if (root.ClockSky && isFinite(+S.latitude)) alt = root.ClockSky.sun(c.d, +S.latitude, +S.longitude, +S.timezone || 4).alt;
    var col = skyColors(alt), bg = "linear-gradient(180deg," + rgb(col[0]) + " 0%," + rgb(col[1]) + " 100%)";
    if (bg !== lastSky) { lastSky = bg; d.sky.style.background = bg; }
    var op = alt < -8 ? 0.85 : alt < -2 ? 0.4 : 0;
    if (op !== lastStarsOp) { lastStarsOp = op; d.stars.style.opacity = String(op); }
  }
  function reset() { lastKey = ""; lastSize = ""; }

  root.ClockSkyArc = {
    update: update, reset: reset, ensure: ensure, fit: fit,
    phiOf: phiOf, moonAt: moonAt, moonPhi: moonPhi, moonTime: moonTime, moonPhase: moonPhase, moonShape: moonShape, pt: pt, arcPath: arcPath, skyColors: skyColors, isNight: isNight,
    PHI0: PHI0, PHI1: PHI1, CX: CX, CY: CY, R: R
  };
})(typeof window !== "undefined" ? window : globalThis);
