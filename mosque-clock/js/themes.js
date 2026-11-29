/*
 * الإصدار ١٣: المظهر المريح للمسجد.
 * - ثيمات موسمية تتبدل وحدها: رمضان (نيلي وذهبي مع هلال وفوانيس)، العيد (زمردي وذهبي مع نجوم)، الجمعة (أخضر هادئ مع إطار هندسي).
 * - تباين عالٍ، ووضع «القاعة الواسعة» بأرقام أضخم، وخط عربي موحّد (الكوفي) لكل الواجهة مع بقاء الآيات بخط المصحف.
 * - أحجام تُحسب من مسافة الرؤية ومقاس الشاشة: أصغر الأرقام تُقرأ من آخر صف.
 * - ألوان دافئة خافتة ليلاً وعند الفجر (تقليل الضوء الأزرق) بتدرّج بطيء بلا وميض.
 * - قوس تقدّم حول بطاقة «الصلاة القادمة» من الصلاة السابقة حتى القادمة.
 * الدوال الصافية season و warm و distNeed تعمل في Node للاختبار.
 */
(function (root) {
  function mod(x) { return ((x % 1440) + 1440) % 1440; }

  /** الموسم: ramadan | eid | friday | "" . h = التاريخ الهجري {d,m} ، wd = يوم الأسبوع */
  function seasonOf(h, wd) {
    if (h && ((h.m === 10 && h.d <= 3) || (h.m === 12 && h.d >= 9 && h.d <= 13))) return "eid"; // الفطر ١–٣ شوال، والأضحى من عرفة إلى آخر التشريق
    if (h && h.m === 9) return "ramadan";
    if (wd === 5) return "friday";
    return "";
  }
  function season(date, S) {
    S = S || {};
    var mode = S.seasonTheme || "auto";
    if (mode === "off") return "";
    if (mode !== "auto") return mode; // معاينة يدوية من الإعدادات
    var h = root.ClockSeasons ? ClockSeasons.hijri(date, S.hijriOffset) : null;
    return seasonOf(h, date.getDay());
  }

  /**
   * الدفء الليلي ٠..١ : يبدأ بعد العشاء بـ٢٠ دقيقة ويكتمل خلال ساعة، ويبقى طوال الليل والفجر،
   * ثم يزول تدريجياً خلال ٤٠ دقيقة بعد الشروق. t: أوقات اليوم بالدقائق.
   */
  function warm(nowMin, t, S) {
    S = S || {};
    if (S.warmNight === false || !t) return 0;
    var strength = Math.max(0, Math.min(1, S.warmStrength == null ? 0.5 : +S.warmStrength));
    var start = t.isha + 20, full = start + 60, fade = t.sunrise, end = t.sunrise + 40;
    var since = mod(nowMin - start), span = mod(end - start);
    if (since >= span) return 0;
    var up = Math.min(1, since / Math.max(1, full - start));
    var down = nowMin >= fade && nowMin < end ? 1 - (nowMin - fade) / Math.max(1, end - fade) : 1;
    return Math.round(strength * Math.min(up, down) * 1000) / 1000;
  }

  /**
   * الحجم اللازم لأصغر الأرقام المهمة (أوقات الصلوات) لتُقرأ من مسافة d متر على شاشة مقاسها inches بوصة.
   * القاعدة: ارتفاع الرقم ≥ المسافة ÷ ٢٠٠ (أي ٥ سم لكل ١٠ أمتار)، وارتفاع الرقم ≈ ٠٫٦٢ من حجم الخط.
   * يُرجع { digitCm, screenCm, fontPx } أو null إن لم تُضبط المسافة أو المقاس.
   */
  function distNeed(S, vw, vh) {
    var d = +S.viewDistance || 0, inch = +S.screenInches || 0;
    if (d <= 0 || inch <= 0 || !vw || !vh) return null;
    var diagCm = inch * 2.54, screenCm = diagCm * vh / Math.sqrt(vw * vw + vh * vh);
    var digitCm = d * 100 / 200;
    return { digitCm: Math.round(digitCm * 10) / 10, screenCm: Math.round(screenCm * 10) / 10, fontPx: Math.round(digitCm / screenCm * vh / 0.62) };
  }

  var api = { season: season, seasonOf: seasonOf, warm: warm, distNeed: distNeed };
  root.ClockThemes = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document === "undefined") return;

  // ——— في الصفحة ———
  var $ = function (id) { return document.getElementById(id); };
  var S = {}, curSeason = null, warmEl = null, ornEl = null, lastWarm = -1, arcEl = null, arcFor = "";
  var CORNER = {
    // زخارف خفيفة بخطوط ذهبية خلف نص البطاقة
    ramadan: function () {
      var lantern = '<g fill="none" stroke="currentColor" stroke-width="1.6"><path d="M50 8v14"/><path d="M38 30h24l-4-8H42z"/><path d="M36 30q-6 26 14 46q20-20 14-46z"/><path d="M42 76h16l-3 8H45z"/><path d="M50 36v30M41 46h18M41 58h18" opacity=".6"/></g>';
      var moon = '<path d="M150 20a26 26 0 1 0 22 42a21 21 0 1 1-22-42z" fill="currentColor" opacity=".85"/>';
      return '<svg viewBox="0 0 200 120">' + moon + '<g transform="translate(70 0)">' + lantern + '</g><g transform="translate(10 18) scale(.75)">' + lantern + "</g></svg>";
    },
    eid: function () {
      var star = function (x, y, r) { var p = ""; for (var i = 0; i < 16; i++) { var q = i * Math.PI / 8, rr = i % 2 ? r * .45 : r; p += (i ? "L" : "M") + (x + rr * Math.sin(q)).toFixed(1) + " " + (y - rr * Math.cos(q)).toFixed(1); } return '<path d="' + p + 'Z"/>'; };
      return '<svg viewBox="0 0 200 120"><g fill="currentColor">' + star(40, 40, 22) + star(100, 24, 12) + star(150, 56, 17) + star(80, 82, 8) + '</g><path d="M178 14a20 20 0 1 0 14 32a16 16 0 1 1-14-32z" fill="currentColor" opacity=".8"/></svg>';
    },
    friday: function () {
      var p = ""; for (var i = 0; i < 16; i++) { var q = i * Math.PI / 8, rr = i % 2 ? 20 : 34; p += (i ? "L" : "M") + (60 + rr * Math.sin(q)).toFixed(1) + " " + (60 - rr * Math.cos(q)).toFixed(1); }
      return '<svg viewBox="0 0 200 120"><g fill="none" stroke="currentColor" stroke-width="1.4"><path d="' + p + 'Z"/><circle cx="60" cy="60" r="12"/><path d="M110 60h86M110 70h70M110 50h56" opacity=".6"/></g></svg>';
    }
  };
  function ensure() {
    if (!warmEl) { warmEl = document.createElement("div"); warmEl.id = "warm"; warmEl.setAttribute("aria-hidden", "true"); document.body.appendChild(warmEl); }
    var hero = $("hero");
    // زخرفة الموسم داخل بطاقة «الصلاة القادمة» (في فراغها الأوسط) فلا تغطي شيئاً ولا تزاحم العناصر
    if (!ornEl && hero) { ornEl = document.createElement("div"); ornEl.className = "hero-orn"; ornEl.setAttribute("aria-hidden", "true"); hero.insertBefore(ornEl, hero.firstChild); }
    if (hero && !arcEl) {
      arcEl = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      arcEl.setAttribute("class", "hero-arc"); arcEl.setAttribute("aria-hidden", "true");
      arcEl.innerHTML = '<rect class="ha-bg"/><rect class="ha-fg" id="heroArcFg"/>';
      hero.appendChild(arcEl);
    }
  }
  function apply(s) {
    S = s || {};
    ensure();
    var b = document.body.classList;
    b.toggle("hc", S.contrast === "high");
    b.toggle("bighall", !!S.bigHall);
    b.toggle("font-unified", !!S.fontUnify);
    b.toggle("fade-soft", S.softFade !== false);
    b.toggle("no-arc", S.heroArc === false);
    curSeason = null; lastWarm = -1; arcFor = "";
  }
  function setSeason(se) {
    if (se === curSeason) return;
    curSeason = se;
    if (se) document.body.dataset.season = se; else delete document.body.dataset.season;
    if (ornEl) ornEl.innerHTML = se && CORNER[se] && S.seasonOrnament !== false ? CORNER[se]() : "";
    arcFor = "";
  }
  function heroArc(c) {
    if (!arcEl || S.heroArc === false || !c.nx) return;
    var hero = $("hero"), w = hero.clientWidth, h = hero.clientHeight;
    if (!w || !h) return;
    var r = parseFloat(getComputedStyle(hero).borderTopLeftRadius) || 12, inset = 2;
    var key = w + "x" + h + ":" + r;
    var fg = arcEl.lastChild, bgR = arcEl.firstChild, per;
    if (key !== arcFor) {
      arcFor = key;
      // الزخرفة تظهر فقط إن كان في البطاقة فراغ لها (لا تقع خلف اسم الصلاة أو العدّ)
      if (ornEl && ornEl.firstChild) {
        ornEl.style.visibility = "";
        var o = ornEl.firstChild.getBoundingClientRect(), hit = ["heroName", "heroCount", "heroLabel"].some(function (id) {
          var e = $(id); if (!e) return false; var q = e.getBoundingClientRect();
          return q.width && !(q.right < o.left + 4 || q.left > o.right - 4 || q.bottom < o.top + 4 || q.top > o.bottom - 4);
        });
        ornEl.style.visibility = hit ? "hidden" : "";
      }
      [bgR, fg].forEach(function (el) {
        el.setAttribute("x", inset); el.setAttribute("y", inset); el.setAttribute("width", Math.max(1, w - inset * 2)); el.setAttribute("height", Math.max(1, h - inset * 2));
        el.setAttribute("rx", Math.max(0, r - inset)); el.setAttribute("ry", Math.max(0, r - inset));
      });
      arcEl.setAttribute("viewBox", "0 0 " + w + " " + h);
    }
    var rr = Math.max(0, r - inset), ww = w - inset * 2, hh = h - inset * 2;
    per = 2 * (ww + hh) - 8 * rr + 2 * Math.PI * rr;
    var total = c.nx.next.at - c.nx.prev.at; if (total <= 0) total += 86400;
    var p = Math.max(0, Math.min(1, 1 - c.nx.left / total));
    fg.style.strokeDasharray = (per * p).toFixed(1) + " " + per.toFixed(1);
    fg.style.strokeDashoffset = "0";
    arcEl.classList.toggle("near", c.nx.left <= 600 && c.nx.next.key !== "sunrise");
  }
  function tick(c) {
    if (!warmEl) return;
    setSeason(season(c.d, S));
    var w = warm(Math.floor(c.ns / 60), c.t, S);
    if (Math.abs(w - lastWarm) >= 0.01) {
      // أول مرة (أو بعد تغيير الإعدادات) بلا تدرّج، ثم يتدرّج ببطء دقيقة ونصف
      if (lastWarm < 0) { warmEl.style.transition = "none"; warmEl.style.opacity = String(w); void warmEl.offsetWidth; warmEl.style.transition = ""; }
      else warmEl.style.opacity = String(w);
      lastWarm = w; document.body.classList.toggle("warm", w > 0.02);
    }
    heroArc(c);
  }

  // تكبير الأحجام المطلوبة للقاعة الواسعة ولمسافة الرؤية (والملاءمة الذكية تمنع التداخل بعدها)
  var basePx = null, baseFor = "";
  function boostSizes(req, s) {
    s = s || S;
    if (s.bigHall) {
      req.clock = Math.min(2.5, req.clock * 1.3); req.analog = Math.min(1.8, req.analog * 1.2);
      req.prayers = Math.min(1.8, req.prayers * 1.25); req.hero = Math.min(1.8, req.hero * 1.15); req.date = Math.min(1.8, req.date * 1.1);
    }
    var need = distNeed(s, innerWidth, innerHeight);
    root.__distReport = null;
    if (!need) return req;
    var key = innerWidth + "x" + innerHeight + (s.layout || "") + (s.fontUnify ? 1 : 0);
    if (key !== baseFor) {
      var el = document.querySelector("#prayers .adhan"), cur = parseFloat(document.body.style.getPropertyValue("--prayers-scale")) || 1;
      if (el) { basePx = parseFloat(getComputedStyle(el).fontSize) / cur; baseFor = key; }
    }
    if (!basePx) return req;
    var want = need.fontPx / basePx, before = req.prayers;
    // أوقات الصلوات والإقامة هي أصغر الأرقام المهمة؛ عدّ «الصلاة القادمة» والساعة أكبر منها أصلاً
    if (want > req.prayers) { req.prayers = Math.min(1.8, want); req.date = Math.min(1.4, Math.max(req.date, want * 0.75)); }
    root.__distReport = { need: need, basePx: Math.round(basePx), want: Math.round(want * 100) / 100, from: before, to: req.prayers, capped: want > 1.8 };
    return req;
  }
  api.apply = apply; api.tick = tick; api.boostSizes = boostSizes;
})(typeof window !== "undefined" ? window : globalThis);
