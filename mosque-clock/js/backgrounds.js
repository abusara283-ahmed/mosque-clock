/*
 * الخلفيات: تسع خلفيات مدمجة مرسومة بالكود (بلا صور) + صور يرفعها المستخدم (تُحفظ في IndexedDB على الجهاز).
 * الخلفيات «الحية» تأخذ لون سمائها من ارتفاع الشمس الحقيقي الآن.
 */
(function (root) {
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function stars(n, seed, maxY) {
    var r = rng(seed), out = "";
    for (var i = 0; i < n; i++) {
      var s = r();
      out += '<circle cx="' + (r() * 1600).toFixed(0) + '" cy="' + (Math.pow(r(), 1.3) * (maxY || 700)).toFixed(0) + '" r="' + (0.7 + s * 1.9).toFixed(1) + '"' + (s > .8 ? ' class="tw"' : "") + "/>";
    }
    return '<svg class="bg-stars live-stars" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">' + out + "</svg>";
  }
  function star8(cx, cy, r) {
    var p = "", k;
    for (k = 0; k < 16; k++) { var a = k * Math.PI / 8, rr = k % 2 ? r * .55 : r; p += (k ? "L" : "M") + (cx + rr * Math.sin(a)).toFixed(1) + " " + (cy - rr * Math.cos(a)).toFixed(1); }
    return p + "Z";
  }
  // أفق عريض من القباب والمآذن (أصلي)
  function skyline() {
    var d = "M-400 400L-400 330L120 330L120 300Q170 236 220 300L220 330L300 330L300 290L340 290L340 250Q345 238 360 236Q380 150 450 136Q520 150 540 236Q555 238 560 250L560 290L600 290L600 330L700 330L700 280Q760 196 820 280L820 330L1060 330L1060 260L1090 260L1090 224Q1110 178 1150 170Q1190 178 1210 224L1210 260L1240 260L1240 330L1350 330L1350 300Q1395 245 1440 300L1440 330L2000 330L2000 400Z";
    var m = "";
    [[260, 330, 150], [640, 330, 120], [1000, 330, 160], [1300, 330, 110]].forEach(function (q) {
      var x = q[0], b = q[1], h = q[2];
      m += "M" + (x - 9) + " " + b + "L" + (x - 9) + " " + (b - h) + "L" + (x - 14) + " " + (b - h - 6) + "L" + (x - 8) + " " + (b - h - 8) + "L" + (x - 7) + " " + (b - h - 40) +
        "Q" + x + " " + (b - h - 64) + " " + (x + 7) + " " + (b - h - 40) + "L" + (x + 8) + " " + (b - h - 8) + "L" + (x + 14) + " " + (b - h - 6) + "L" + (x + 9) + " " + (b - h) + "L" + (x + 9) + " " + b + "Z";
    });
    var win = "";
    for (var i = 0; i < 9; i++) win += '<rect x="' + (395 + i * 12) + '" y="262" width="5" height="12" rx="2.5"/>';
    for (i = 0; i < 6; i++) win += '<rect x="' + (1112 + i * 14) + '" y="280" width="5" height="12" rx="2.5"/>';
    return '<svg class="bg-skyline" viewBox="0 0 1600 400" preserveAspectRatio="xMidYMax slice"><path d="' + d + m + '"/><g class="win">' + win + "</g></svg>";
  }
  function lantern(x, len, s, delay) {
    return '<g class="lan" style="animation-delay:' + delay + 's" transform="translate(' + x + ' 0)">' +
      '<line x1="0" y1="0" x2="0" y2="' + len + '"/>' +
      '<g transform="translate(0 ' + len + ') scale(' + s + ')">' +
      '<path class="lan-top" d="M-14 0L14 0L22 14L-22 14Z"/><circle class="lan-glow" cy="46" r="34"/>' +
      '<path class="lan-body" d="M-22 14L22 14L26 60L14 84L-14 84L-26 60Z"/>' +
      '<path class="lan-frame" d="M-22 14L-26 60L-14 84M22 14L26 60L14 84M0 14L0 84M-26 60L26 60"/>' +
      '<path class="lan-top" d="M-14 84L14 84L6 96L-6 96Z"/></g></g>';
  }

  // ——— الإصدار ١٤: خلفيات معمارية هادئة (محراب، قباب، أقواس) بخطوط شفافة، ولون لكل فترة صلاة ———
  function pointedArch(x0, x1, base, spring, k) {
    var w = x1 - x0, R = w * (k || .78), xm = (x0 + x1) / 2, top = spring - Math.sqrt(Math.max(0, R * R - Math.pow(R - w / 2, 2)));
    return "M" + x0 + " " + base + "V" + spring + "A" + R.toFixed(1) + " " + R.toFixed(1) + " 0 0 1 " + xm + " " + top.toFixed(1) +
      "A" + R.toFixed(1) + " " + R.toFixed(1) + " 0 0 1 " + x1 + " " + spring + "V" + base;
  }
  function horseshoe(x0, x1, base, spring) {
    var w = x1 - x0, r = w * .56, xm = (x0 + x1) / 2, i = w * .06;
    return "M" + (x0 + i) + " " + base + "V" + spring + "A" + r.toFixed(1) + " " + r.toFixed(1) + " 0 1 1 " + (x1 - i) + " " + spring + "V" + base;
  }
  function archMihrab() {
    var s = '<path class="ar-l" d="' + pointedArch(560, 1040, 900, 430, .8) + '"/><path class="ar-l t" d="' + pointedArch(610, 990, 900, 450, .8) + '"/>' +
      '<path class="ar-l t" d="' + pointedArch(680, 920, 900, 520, .8) + '"/><path class="ar-l" d="M500 900V380H1100V900"/>';
    for (var k = 0; k < 5; k++) s += '<path class="ar-l t" d="M' + (690 + k * 46) + " 520Q" + (713 + k * 46) + " 488 " + (736 + k * 46) + ' 520"/>';
    s += '<line class="ar-l t" x1="800" y1="150" x2="800" y2="560"/><path class="ar-lamp" d="M776 560h48l14 26-24 40h-28l-24-40z"/><circle class="ar-glow" cx="800" cy="600" r="70"/>';
    return '<svg class="arch-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">' + s + "</svg>";
  }
  function archDomes() {
    var s = '<path class="ar-l" d="M0 760H1600"/>';
    [[420, 150, 120], [800, 230, 170], [1180, 150, 120]].forEach(function (q) {
      var x = q[0], rw = q[1], h = q[2], b = 640;
      s += '<path class="ar-l" d="M' + (x - rw) + " 760V" + b + "H" + (x + rw) + "V760M" + (x - rw * .86) + " " + b + "Q" + (x - rw * .9) + " " + (b - h * 1.05) + " " + x + " " + (b - h * 1.25) +
        "Q" + (x + rw * .9) + " " + (b - h * 1.05) + " " + (x + rw * .86) + " " + b + '"/><line class="ar-l t" x1="' + x + '" y1="' + (b - h * 1.25) + '" x2="' + x + '" y2="' + (b - h * 1.25 - 46) + '"/>' +
        '<path class="ar-l t" d="M' + (x + 10) + " " + (b - h * 1.25 - 56) + "A12 12 0 1 1 " + (x + 10) + " " + (b - h * 1.25 - 36) + "A9 9 0 1 0 " + (x + 10) + " " + (b - h * 1.25 - 56) + '"/>';
      for (var i = -2; i <= 2; i++) s += '<path class="ar-l t" d="' + pointedArch(x + i * rw * .36 - rw * .12, x + i * rw * .36 + rw * .12, 760, 700, .8) + '"/>';
    });
    [[240, 340], [1360, 340], [610, 260], [990, 260]].forEach(function (m) {
      var x = m[0], h = m[1];
      s += '<path class="ar-l" d="M' + (x - 16) + " 760V" + (760 - h) + "H" + (x + 16) + "V760M" + (x - 24) + " " + (760 - h * .62) + "H" + (x + 24) + "M" + (x - 22) + " " + (760 - h) + "H" + (x + 22) +
        "M" + (x - 12) + " " + (760 - h) + "Q" + x + " " + (760 - h - 70) + " " + (x + 12) + " " + (760 - h) + '"/>';
    });
    return '<svg class="arch-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">' + s + "</svg>";
  }
  function archColonnade(shoe) {
    var s = "", n = 7, w = 1600 / n;
    for (var i = 0; i < n; i++) {
      var x0 = i * w + w * .12, x1 = (i + 1) * w - w * .12;
      s += '<path class="ar-l" d="' + (shoe ? horseshoe(x0, x1, 900, 560) : pointedArch(x0, x1, 900, 520, .8)) + '"/>';
      if (shoe) { // صنجات متناوبة كأقواس الأندلس
        var cx = (x0 + x1) / 2, ww = x1 - x0, r = ww * .56, c = ww * .44, cy = 560 - Math.sqrt(r * r - c * c), dl = Math.asin((560 - cy) / r);
        var a0 = Math.PI - dl, a1 = 2 * Math.PI + dl, N = 15, R2 = r + 34;
        for (var k = 0; k < N; k++) {
          if (!(k % 2)) continue;
          var a = a0 + (a1 - a0) * k / N, b = a0 + (a1 - a0) * (k + 1) / N;
          var P = function (rad, ang) { return (cx + rad * Math.cos(ang)).toFixed(1) + " " + (cy + rad * Math.sin(ang)).toFixed(1); };
          s += '<path class="ar-v" d="M' + P(r, a) + "L" + P(R2, a) + "L" + P(R2, b) + "L" + P(r, b) + 'Z"/>';
        }
      }
      s += '<path class="ar-l t" d="M' + (x0 - 8) + " 900V" + (shoe ? 560 : 520) + "M" + (x1 + 8) + " 900V" + (shoe ? 560 : 520) + '"/>';
    }
    s += '<path class="ar-l t" d="M0 ' + (shoe ? 330 : 300) + 'H1600"/>';
    return '<svg class="arch-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">' + s + "</svg>";
  }
  function archScene(period, drawing, starN) {
    return function () { return '<div class="arch-sky as-' + period + '"></div>' + (starN ? stars(starN, 7, 500) : "") + '<div class="arch-sun as-' + period + '"></div>' + drawing(); };
  }
  var ARCH = [
    { id: "arch-fajr", name: "محراب الفجر (أزرق)", period: "fajr", html: archScene("fajr", archMihrab, 90) },
    { id: "arch-dhuhr", name: "قباب الظهر (ذهبي)", period: "dhuhr", html: archScene("dhuhr", archDomes, 0) },
    { id: "arch-asr", name: "أقواس العصر (كهرماني)", period: "asr", html: archScene("asr", function () { return archColonnade(false); }, 0) },
    { id: "arch-maghrib", name: "قباب المغرب (برتقالي)", period: "maghrib", html: archScene("maghrib", archDomes, 30) },
    { id: "arch-isha", name: "أقواس العشاء (داكن)", period: "isha", html: archScene("isha", function () { return archColonnade(false); }, 200) },
    { id: "arch-andalus", name: "أقواس أندلسية (أخضر)", period: "andalus", html: archScene("andalus", function () { return archColonnade(true); }, 0) }
  ];

  // ——— الإصدار ١٦٫٥: ثلاث خلفيات زخرفية هادئة (أصلية، مرسومة بالكود) ———
  // نقش متكرر واحد في SVG، بخطوط رفيعة شفافة، فلا يزاحم الأرقام ولا يكلّف متصفح التلفاز شيئاً
  function tile(id, size, body) {
    return '<svg class="bg-tile" width="100%" height="100%" aria-hidden="true"><defs><pattern id="' + id + '" width="' + size + '" height="' + size +
      '" patternUnits="userSpaceOnUse">' + body + '</pattern></defs><rect width="100%" height="100%" fill="url(#' + id + ')"/></svg>';
  }
  function star8path(cx, cy, r, k) {
    var d = "";
    for (var i = 0; i < 16; i++) { var a = i * Math.PI / 8, rr = i % 2 ? r * k : r; d += (i ? "L" : "M") + (cx + rr * Math.sin(a)).toFixed(1) + " " + (cy - rr * Math.cos(a)).toFixed(1); }
    return d + "Z";
  }
  function girih() { // نجوم ثمانية متصلة بأشرطة
    return tile("tGirih", 120, '<path d="' + star8path(60, 60, 40, .62) + '" fill="none" stroke="#d9b46a" stroke-opacity=".34" stroke-width="1.6"/>' +
      '<path d="' + star8path(60, 60, 18, .55) + '" fill="#d9b46a" fill-opacity=".08" stroke="#d9b46a" stroke-opacity=".28" stroke-width="1"/>' +
      '<path d="M0 0L23 23M120 0L97 23M0 120L23 97M120 120L97 97M60 0V20M60 120V100M0 60H20M120 60H100" stroke="#d9b46a" stroke-opacity=".22" stroke-width="1.2"/>');
  }
  function zellij() { // وردة سداسية في شبكة مثلثية
    var d = "", i, a;
    for (i = 0; i < 6; i++) { a = i * Math.PI / 3; d += "M70 60.6L" + (70 + 34 * Math.cos(a)).toFixed(1) + " " + (60.6 + 34 * Math.sin(a)).toFixed(1); }
    var hex = "";
    for (i = 0; i < 6; i++) { a = Math.PI / 6 + i * Math.PI / 3; hex += (i ? "L" : "M") + (70 + 40 * Math.cos(a)).toFixed(1) + " " + (60.6 + 40 * Math.sin(a)).toFixed(1); }
    return tile("tZellij", 140, '<path d="' + hex + 'Z" fill="none" stroke="#8fb3ff" stroke-opacity=".2" stroke-width="1.4"/>' +
      '<path d="' + d + '" stroke="#e6c27a" stroke-opacity=".26" stroke-width="1.2"/><circle cx="70" cy="60.6" r="9" fill="none" stroke="#e6c27a" stroke-opacity=".34" stroke-width="1.4"/>' +
      '<circle cx="0" cy="0" r="5" fill="#e6c27a" fill-opacity=".18"/><circle cx="140" cy="0" r="5" fill="#e6c27a" fill-opacity=".18"/><circle cx="0" cy="121" r="5" fill="#e6c27a" fill-opacity=".18"/><circle cx="140" cy="121" r="5" fill="#e6c27a" fill-opacity=".18"/>');
  }
  function ivory() { // عاجي فاتح بنجمة ومربعين متداخلين
    return tile("tIvory", 96, '<path d="' + star8path(48, 48, 30, .6) + '" fill="none" stroke="#a7834c" stroke-opacity=".32" stroke-width="1.3"/>' +
      '<rect x="27" y="27" width="42" height="42" fill="none" stroke="#a7834c" stroke-opacity=".2" stroke-width="1" transform="rotate(45 48 48)"/>' +
      '<path d="M0 0L14 14M96 0L82 14M0 96L14 82M96 96L82 82" stroke="#a7834c" stroke-opacity=".22" stroke-width="1"/>');
  }

  // ——— الإصدار ١٦٫٨: خلفيات سادة بلون واحد (هادئة ولا تشتت، وأخف على الأجهزة الضعيفة) ———
  function solid(id, name, color, light) {
    return { id: "solid-" + id, name: name, color: color, solid: true, light: !!light,
      html: function () { return '<div class="bg-solid" style="--solid:' + color + '"></div>'; } };
  }
  var SOLIDS = [
    solid("navy", "كحلي سادة", "#13213f"), solid("olive", "زيتوني سادة", "#38432a"), solid("burgundy", "عنابي سادة", "#4a1824"),
    solid("coffee", "بنّي قهوة سادة", "#3a2a1f"), solid("charcoal", "فحمي سادة", "#202328"), solid("black", "أسود سادة", "#000000"),
    solid("ivory", "عاجي سادة", "#efe6d3", true),
    { id: "solid-custom", name: "لون تختاره", solid: true, custom: true, color: "#1d2b3a", light: false,
      html: function () { return '<div class="bg-solid custom"></div>'; } }
  ];
  /** لون الخلفية المخصّصة: يُحفظ في متغير CSS، وتُعدّ فاتحة إن كان اللون فاتحاً (فتظهر في المقسوم فقط وبنص داكن) */
  function setCustomColor(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim()); if (!m) return;
    var n = parseInt(m[1], 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
    var c = SOLIDS[SOLIDS.length - 1]; c.color = "#" + m[1]; c.light = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.6;
    if (root.document && document.documentElement) document.documentElement.style.setProperty("--bg-custom", c.color);
  }
  var BUILTIN = [
    { id: "ink", name: "المحراب الليلي", html: function () { return '<div class="bg-ink"></div>'; } },
    { id: "sky", name: "السماء الحية", live: true, html: function () {
      return '<div class="live-sky"></div>' + stars(220, 11) + '<div class="bg-sun live-sun"></div><div class="bg-moon live-moon"></div>'; } },
    { id: "domes", name: "قباب ومآذن", live: true, html: function () {
      return '<div class="live-sky"></div>' + stars(160, 5, 520) + '<div class="bg-sun live-sun"></div><div class="bg-moon live-moon"></div>' + skyline(); } },
    { id: "geometry", name: "هندسة إسلامية", html: function () { return '<div class="bg-geometry"></div>'; } },
    { id: "dunes", name: "كثبان عُمان", live: true, html: function () {
      return '<div class="live-sky"></div>' + stars(120, 3, 380) + '<div class="bg-sun live-sun"></div><div class="bg-moon live-moon"></div>' +
        '<svg class="bg-dunes" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">' +
        '<path class="d1" d="M0 560Q260 470 520 540T1050 520T1600 500L1600 900L0 900Z"/>' +
        '<path class="d2" d="M0 640Q300 560 620 640Q900 700 1200 610Q1420 560 1600 600L1600 900L0 900Z"/>' +
        '<path class="d3" d="M0 730Q240 660 520 720Q860 800 1150 720Q1400 670 1600 720L1600 900L0 900Z"/>' +
        '<path class="d4" d="M0 820Q380 760 760 820Q1150 870 1600 800L1600 900L0 900Z"/></svg>'; } },
    { id: "mashrabiya", name: "مشربية", html: function () { return '<div class="bg-mashrabiya"></div>'; } },
    { id: "ramadan", name: "فوانيس رمضان", html: function () {
      return '<div class="bg-ramadan"></div>' + stars(180, 21) +
        '<svg class="bg-crescent" viewBox="0 0 100 100"><path d="M62 14A38 38 0 1 0 62 86A30 30 0 1 1 62 14Z"/></svg>' +
        '<svg class="bg-lanterns" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMin slice">' +
        lantern(180, 140, 1.4, 0) + lantern(330, 260, 1, -1.5) + lantern(1270, 220, 1.2, -.7) + lantern(1430, 120, .9, -2.2) + lantern(760, 70, .8, -3) + "</svg>"; } },
    { id: "eid", name: "بهجة العيد", html: function () {
      var r = rng(42), s = "";
      for (var i = 0; i < 60; i++) { var x = r() * 1600, y = r() * 900, z = 4 + r() * 18; s += '<path class="' + (r() > .6 ? "tw" : "") + '" style="animation-delay:-' + (r() * 4).toFixed(1) + 's" d="' + star8(x, y, z) + '"/>'; }
      return '<div class="bg-eid"></div><svg class="bg-eid-stars" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">' + s + "</svg>"; } },
    { id: "friday", name: "نور الجمعة", html: function () { return '<div class="bg-friday"></div><div class="bg-rays"></div>'; } },
    { id: "girih", name: "نجوم هندسية (أخضر)", html: function () { return '<div class="bg-girih"></div>' + girih(); } },
    { id: "zellij", name: "زليج (كحلي وذهبي)", html: function () { return '<div class="bg-zellij"></div>' + zellij(); } },
    { id: "ivory", name: "عاجي فاتح", light: true, html: function () { return '<div class="bg-ivory"></div>' + ivory(); } }
  ].concat(ARCH).concat(SOLIDS);
  // ما لا يصلح للتدوير اليومي: خلفيات المناسبات تظهر في وقتها فقط
  var SEASONAL = { ramadan: 1, eid: 1, friday: 1 };

  /**
   * الإصدار ١٦٫٥: خلفية اليوم من قائمة تدور يومياً (نفس الخلفية طوال اليوم، والتالية غداً).
   * ids: القائمة المختارة (فارغة = كل المدمجة عدا المناسبات والفاتحة إن لم تصلح)، d: التاريخ، allowLight: هل تصلح الفاتحة.
   */
  function dailyPick(ids, d, allowLight) {
    var pool = (ids && ids.length ? ids : BUILTIN.filter(function (b) { return !b.solid; }).map(function (b) { return b.id; }))
      .filter(function (id) { var b = find(id); return b && !SEASONAL[id] && (allowLight || !b.light); });
    if (!pool.length) return null;
    var day = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
    return pool[((day % pool.length) + pool.length) % pool.length];
  }

  // ——— الصور المرفوعة (IndexedDB) ———
  var DB = "mosqueClock.bg", STORE = "images";
  function db() {
    return new Promise(function (ok, bad) {
      if (!root.indexedDB) return bad(new Error("no idb"));
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true }); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { bad(r.error); };
    });
  }
  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (ok, bad) {
        var t = d.transaction(STORE, mode), st = t.objectStore(STORE), out = fn(st);
        t.oncomplete = function () { ok(out && out.result !== undefined ? out.result : out); };
        t.onerror = function () { bad(t.error); };
      });
    });
  }
  var custom = [], urls = {};
  function loadCustom() {
    return tx("readonly", function (st) { return st.getAll(); }).then(function (list) {
      custom = (list || []).map(function (x) {
        if (!urls[x.id]) urls[x.id] = URL.createObjectURL(x.blob);
        return { id: "custom:" + x.id, name: x.name || "صورة", url: urls[x.id], key: x.id };
      });
      return custom;
    }).catch(function () { custom = []; return custom; });
  }
  function addCustom(file) { return tx("readwrite", function (st) { return st.add({ name: file.name.replace(/\.[^.]+$/, ""), blob: file, added: Date.now() }); }).then(loadCustom); }
  function removeCustom(key) { return tx("readwrite", function (st) { return st.delete(key); }).then(function () { if (urls[key]) URL.revokeObjectURL(urls[key]); delete urls[key]; return loadCustom(); }); }

  function list() { return BUILTIN.concat(custom); }
  function find(id) { return list().filter(function (b) { return b.id === id; })[0] || null; }

  // اختيار تلقائي: العيد ← رمضان ← الجمعة ← حسب وقت اليوم
  function auto(ctx) {
    var h = ctx.hijri;
    if (h && ((h.m === 10 && h.d <= 3) || (h.m === 12 && h.d >= 10 && h.d <= 13))) return "eid";
    if (h && h.m === 9) return "ramadan";
    if (ctx.friday && ctx.min < ctx.t.asr) return "friday";
    var p = ctx.period;
    return { dawn: "dunes", day: "domes", golden: "dunes", dusk: "domes", night: "sky" }[p] || "ink";
  }

  // ——— الرسم مع تلاشٍ متقاطع ———
  var current = null, front = 0;
  function show(container, id) {
    var b = find(id) || BUILTIN[0];
    if (current === b.id) return b;
    current = b.id;
    var layers = container.querySelectorAll(".bg-layer");
    var next = layers[1 - front], prev = layers[front];
    next.className = "bg-layer bg-" + (b.url ? "custom" : b.id);
    next.innerHTML = b.url ? '<div class="bg-img" style="background-image:url(' + b.url + ')"></div>' : b.html();
    next.classList.add("on"); prev.classList.remove("on");
    front = 1 - front;
    setTimeout(function () { if (!prev.classList.contains("on")) prev.innerHTML = ""; }, 2200);
    return b;
  }
  // تحديث العناصر الحية من موضع الشمس
  function update(container, sun, hijriDay) {
    if (!sun || !root.ClockSky) return;
    var c = ClockSky.colors(sun.alt);
    container.querySelectorAll(".live-sky").forEach(function (e) {
      e.style.background = "linear-gradient(180deg," + ClockSky.css(c.top) + " 0%," + ClockSky.css(c.mid) + " 55%," + ClockSky.css(c.low) + " 85%)";
    });
    var st = ClockSky.stars(sun.alt).toFixed(2);
    container.querySelectorAll(".live-stars").forEach(function (e) { e.style.opacity = st; });
    var x = 50 + Math.max(-1.1, Math.min(1.1, sun.hourAngle / 95)) * 40, y = 78 - (sun.alt / 60) * 70;
    container.querySelectorAll(".live-sun").forEach(function (e) { e.style.left = x + "%"; e.style.top = y + "%"; e.style.opacity = sun.alt > -4 ? 1 : 0; });
    var hd = hijriDay || 15, ph = Math.abs(hd - 15) / 15;
    container.querySelectorAll(".live-moon").forEach(function (e) {
      e.style.opacity = sun.alt < -4 ? 1 : 0; e.style.left = (hd < 15 ? 22 : 74) + "%";
      e.style.setProperty("--cut", (((hd <= 15) ? -1 : 1) * (6 + 92 * (1 - ph))).toFixed(0) + "%");
    });
    var day = Math.max(0, Math.min(1, (sun.alt + 8) / 20));
    container.style.setProperty("--day", day.toFixed(2));
    container.classList.toggle("is-night", sun.alt < -6);
  }

  /** الإصدار ١٤: معرّف الخلفية المعمارية لفترة الصلاة */
  function archFor(period) { return "arch-" + (["fajr", "dhuhr", "asr", "maghrib", "isha"].indexOf(period) >= 0 ? period : "isha"); }
  function isLight(id) { var b = find(id); return !!(b && b.light); }
  root.ClockBackgrounds = { BUILTIN: BUILTIN, ARCH: ARCH, archFor: archFor, list: list, find: find, auto: auto, show: show, update: update, dailyPick: dailyPick, isLight: isLight, SOLIDS: SOLIDS, setCustomColor: setCustomColor,
    loadCustom: loadCustom, addCustom: addCustom, removeCustom: removeCustom, current: function () { return current; } };
})(typeof window !== "undefined" ? window : globalThis);
