/*
 * الإصدار ١٧٫٩: الشريط المتحرك في «شاشة المحتوى»: «حدث في مثل هذا اليوم» و«من الصحابة» والإعلانات.
 * - في مثل هذا اليوم: بالتناوب بين التقويمين الهجري والميلادي. تُثبَّت شارة السنة (مثل «٢ هـ») في جهة اليسار
 *   ويتحرك الشريط بأحداث تلك السنة، فإذا انتهى سردها تبدّلت الشارة إلى السنة التالية.
 *   إن لم يوجد حدث في اليوم نفسه يُعرض ما وقع في الشهر نفسه («في مثل هذا الشهر»).
 * - من الصحابة: يُثبَّت اسم الصحابي في جهة اليسار، ويتحرك الشريط بأبرز ما يميّزه، ثم ينتقل إلى صحابي آخر
 *   (بالترتيب، ويُحفظ الموضع في الجهاز).
 * - الإعلانات المفعّلة للشريط تدخل بينها.
 * البيانات: data/onthisday.js و data/sahaba.js (قابلة للتعديل).
 * المنطق الصافي (groups, queue) يُختبر في Node، والواجهة: ClockDayBar.update(d, S, hj, ann) من حلقة الساعة.
 */
(function (root) {
  var HM = ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"];
  var GM = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  var AR = "٠١٢٣٤٥٦٧٨٩";
  function num(n, arabic) {
    var s = String(n);
    return arabic ? s.replace(/[0-9]/g, function (c) { return AR[+c]; }) : s.replace(/[٠-٩]/g, function (c) { return String(AR.indexOf(c)); });
  }

  // أحداث تقويم واحد لليوم: { exact, label, sub, groups: [{ y, badge, items: [{ text, src }] }] }
  // rows: [[الشهر، اليوم، السنة، النص، المصدر]] ، m/d: اليوم المطلوب
  function groups(rows, m, d, cal, arabic) {
    rows = rows || [];
    var exact = rows.filter(function (r) { return r[0] === m && r[1] === d; });
    var list = exact.length ? exact : rows.filter(function (r) { return r[0] === m; });
    if (!list.length) return null;
    var by = {}, years = [];
    list.forEach(function (r) {
      if (!by[r[2]]) { by[r[2]] = []; years.push(r[2]); }
      by[r[2]].push({ text: r[3], src: r[4] || "" });
    });
    years.sort(function (a, b) { return a - b; });
    var mn = cal === "h" ? HM[m - 1] : GM[m - 1];
    return {
      cal: cal, exact: !!exact.length,
      label: exact.length ? "في مثل هذا اليوم" : "في مثل هذا الشهر",
      sub: exact.length ? num(d, arabic) + " " + mn : mn,
      groups: years.map(function (y) { return { y: y, badge: num(y, arabic) + (cal === "h" ? " هـ" : " م"), items: by[y] }; })
    };
  }

  // طابور الشريط لليوم: أحداث هجرية وميلادية بالتناوب (سنة لكل مقطع)، وصحابي بعد كل مقطعين، والإعلانات أولاً
  // o: { hj:{y,m,d}, g: Date, data, events, sahaba, ann: [{label,text,kind}], arabic }
  function queue(o) {
    var data = o.data || {}, out = [];
    (o.ann || []).forEach(function (a) { out.push({ type: "ann", label: a.label || "إعلان", kind: a.kind || "info", text: a.text }); });
    var H = o.events !== false && o.hj ? groups(data.hijri, o.hj.m, o.hj.d, "h", o.arabic) : null;
    var G = o.events !== false && o.g ? groups(data.greg, o.g.getMonth() + 1, o.g.getDate(), "g", o.arabic) : null;
    // الحدث في اليوم نفسه يتقدّم على أحداث الشهر
    if (H && G && !H.exact && G.exact) { var x = H; H = G; G = x; }
    var hs = H ? H.groups.map(function (g) { return { type: "event", cal: H.cal, label: H.label, sub: H.sub, badge: g.badge, items: g.items }; }) : [];
    var gs = G ? G.groups.map(function (g) { return { type: "event", cal: G.cal, label: G.label, sub: G.sub, badge: g.badge, items: g.items }; }) : [];
    var ev = [], i = 0;
    while (i < hs.length || i < gs.length) { if (hs[i]) ev.push(hs[i]); if (gs[i]) ev.push(gs[i]); i++; }
    var sah = o.sahaba !== false && o.sahabaCount > 0;
    if (!ev.length) { if (sah) out.push({ type: "sahabi" }); return out; }
    ev.forEach(function (e, k) { out.push(e); if (sah && k % 2 === 1) out.push({ type: "sahabi" }); });
    if (sah && ev.length % 2 === 1) out.push({ type: "sahabi" });
    return out;
  }

  var api = { groups: groups, queue: queue, num: num };
  root.ClockDayBar = api;
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  if (typeof document === "undefined") return;

  // ——— الواجهة ———
  var KEY = "mosqueClock.sahaba.v1";
  var $ = function (id) { return document.getElementById(id); };
  var S = {}, Q = [], qi = -1, qKey = "", seg = null, rafId = 0, checkT = 0;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function build() {
    if ($("dayBar")) return $("dayBar");
    var stage = document.querySelector("#reader .rd-stage"), foot = stage && stage.querySelector(".rd-foot");
    if (!stage) return null;
    var el = document.createElement("div");
    el.className = "daybar"; el.id = "dayBar"; el.hidden = true;
    el.innerHTML = '<div class="db-lab" id="dbLab"><span class="db-k" id="dbK"></span><span class="db-s" id="dbS"></span></div>' +
      '<div class="db-view" id="dbView"><div class="db-run" id="dbRun"></div></div>' +
      '<div class="db-pin" id="dbPin"><b id="dbPinB"></b><small id="dbPinS"></small></div>';
    stage.insertBefore(el, foot || null);
    return el;
  }
  function sahabaIndex(n) { try { var v = +localStorage.getItem(KEY); return isFinite(v) && v >= 0 ? v % n : 0; } catch (e) { return 0; } }
  function sahabaNext(n) { var i = sahabaIndex(n); try { localStorage.setItem(KEY, String((i + 1) % n)); } catch (e) {} return i; }

  function fill(sg) {
    var ar = !!S.arabicDigits, run = $("dbRun"), bar = $("dayBar");
    var k = "", sub = "", pinB = "", pinS = "", html = "";
    bar.dataset.type = sg.type; bar.dataset.kind = sg.kind || "";
    if (sg.type === "event") {
      k = sg.label; sub = sg.sub; pinB = sg.badge; pinS = sg.cal === "h" ? "هجري" : "ميلادي";
      html = sg.items.map(function (it) {
        return '<span class="db-item">' + esc(num(it.text, ar)) + (it.src ? '<em class="db-src">' + esc(it.src) + "</em>" : "") + "</span>";
      }).join('<span class="db-sep">✦</span>');
    } else if (sg.type === "sahabi") {
      var L = window.CLOCK_SAHABA || [], p = L[sg.idx] || {};
      k = p.w ? "من الصحابيات" : "من الصحابة"; sub = ""; pinB = p.n || ""; pinS = p.t || "";
      html = (p.f || []).map(function (f) { return '<span class="db-item">' + esc(num(f, ar)) + "</span>"; }).join('<span class="db-sep">✦</span>') +
        (p.s ? '<em class="db-src db-src-end">' + esc(p.s) + "</em>" : "");
    } else {
      k = sg.label; html = '<span class="db-item">' + esc(num(sg.text, ar)) + "</span>";
    }
    if ($("dbK").textContent !== k) $("dbK").textContent = k;
    $("dbS").textContent = sub; $("dbS").hidden = !sub;
    $("dbPinB").textContent = pinB; $("dbPinS").textContent = pinS;
    $("dbPin").hidden = !pinB;
    run.innerHTML = html;
  }
  // مقطع واحد يعبر الشريط مرة واحدة: يدخل من جهة الشارة ويخرج من الجهة الأخرى
  // الإصدار ١٧٫١٢: كانت الحركة «انتقال CSS» فأوقفها «الوضع الخفيف» (transition: none !important) فقفز النص
  // إلى خارج الشريط فوراً وبقي الشريط فارغاً إلا من الشارة. صارت الحركة تُدار من الكود (Web Animations
  // ثم إطاراً بإطار)، ولا يمسّها أي قاعدة CSS، مع حارس يقارن موضع النص بموضعه المتوقع ويصلحه.
  var anim = null, mv = null;
  function setX(run, x) { var t = "translate3d(" + x.toFixed(1) + "px,0,0)"; run.style.webkitTransform = t; run.style.transform = t; }
  function curX(run) {
    var cs = getComputedStyle(run), t = cs.transform || cs.webkitTransform || "";
    var m = t.match(/matrix\(([^)]+)\)/); if (m) return +m[1].split(",")[4];
    m = t.match(/matrix3d\(([^)]+)\)/); if (m) return +m[1].split(",")[12];
    return null;
  }
  function frameLoop() {
    if (anim) { try { anim.cancel(); } catch (e) {} anim = null; }
    var run = $("dbRun");
    var step = function () {
      if (!mv) return;
      var f = Math.min(1, (Date.now() - mv.t0) / mv.ms);
      setX(run, mv.from + (mv.to - mv.from) * f);
      if (f < 1) rafId = requestAnimationFrame(step); else rafId = 0;
    };
    mv.manual = true;
    rafId = requestAnimationFrame(step);
  }
  // يتحقق أن النص حيث يجب أن يكون الآن؛ وإلا يُحرَّك إطاراً بإطار
  function guard() {
    if (!mv || mv.manual) return;
    var run = $("dbRun"), x = curX(run);
    var f = Math.min(1, (Date.now() - mv.t0) / mv.ms), want = mv.from + (mv.to - mv.from) * f;
    if (x == null || Math.abs(x - want) > Math.max(60, mv.vw * 0.15)) frameLoop();
  }
  function stopAnim() {
    if (rafId) cancelAnimationFrame(rafId); rafId = 0; clearTimeout(checkT);
    if (anim) { try { anim.cancel(); } catch (e) {} anim = null; }
    mv = null;
  }
  function play(sg) {
    stopAnim();
    fill(sg);
    var run = $("dbRun"), view = $("dbView");
    var vw = view.clientWidth, rw = run.offsetWidth;
    var sp = { slow: 4, normal: 6, fast: 9 }[S.tickerSpeed] || 6;
    var v = Math.max(40, innerWidth * sp / 100 * 0.85); // بكسل في الثانية، أبطأ قليلاً من شريط الإعلانات لأن النص للقراءة
    var dur = (vw + rw) / v;
    var right = S.tickerDir !== "ltr"; // الافتراضي: يتحرك نحو اليمين كالقنوات العربية
    var from = right ? -rw : vw, to = right ? vw : -rw;
    run.style.transition = "none"; run.style.webkitTransition = "none";
    setX(run, from);
    var t0 = Date.now();
    // إن لم يُقَس الشريط بعد (مخفياً أو قبل التخطيط) يُعاد المقطع بعد لحظة
    seg = { sg: sg, end: vw > 0 && rw > 0 ? t0 + dur * 1000 + 400 : t0 + 1000, retry: !(vw > 0 && rw > 0) };
    if (seg.retry) return;
    mv = { from: from, to: to, t0: t0, ms: dur * 1000, vw: vw, manual: false };
    if (typeof run.animate === "function") {
      try {
        anim = run.animate([{ transform: "translate3d(" + from + "px,0,0)" }, { transform: "translate3d(" + to + "px,0,0)" }],
          { duration: dur * 1000, easing: "linear", fill: "forwards" });
      } catch (e) { anim = null; }
    }
    if (!anim) frameLoop();
    else checkT = setTimeout(guard, 1200);
  }
  function next() {
    if (!Q.length) return;
    qi = (qi + 1) % Q.length;
    var sg = Q[qi];
    if (sg.type === "sahabi") {
      var L = window.CLOCK_SAHABA || [];
      if (!L.length) return next();
      sg = { type: "sahabi", idx: sahabaNext(L.length) };
    }
    play(sg);
  }
  function hide() { var b = $("dayBar"); if (b && !b.hidden) { b.hidden = true; document.body.classList.remove("db-on"); stopAnim(); seg = null; } }

  // يُستدعى كل ثانية ما دامت «شاشة المحتوى» تعرض
  api.update = function (d, settings, hj, ann) {
    S = settings || {};
    var on = S.dayBar !== false && document.body.classList.contains("content-mode");
    var bar = build();
    if (!bar) return;
    var data = window.CLOCK_ONTHISDAY || {}, L = window.CLOCK_SAHABA || [];
    var evOn = S.dayBarEvents !== false, saOn = S.dayBarSahaba !== false;
    var annL = S.dayBarAnn === false ? [] : (ann || []);
    var key = [d.getFullYear(), d.getMonth(), d.getDate(), hj ? hj.y + "-" + hj.m + "-" + hj.d : "", evOn, saOn, !!S.arabicDigits, JSON.stringify(annL)].join("|");
    if (key !== qKey) {
      qKey = key;
      Q = queue({ hj: hj, g: d, data: data, events: evOn, sahaba: saOn, sahabaCount: L.length, ann: annL, arabic: !!S.arabicDigits });
      qi = -1; seg = null;
    }
    if (!on || !Q.length) { hide(); return; }
    if (bar.hidden) { bar.hidden = false; document.body.classList.add("db-on"); seg = null; }
    if (seg && seg.retry && Date.now() >= seg.end) { var r = seg.sg; seg = null; play(r); return; }
    if (!seg || Date.now() >= seg.end) next();
    else guard();
  };
  api.hide = hide;
  api.next = function () { seg = null; next(); }; // للفحص وللمعاينة
  api.current = function () { return seg && seg.sg; };
})(typeof window !== "undefined" ? window : globalThis);
