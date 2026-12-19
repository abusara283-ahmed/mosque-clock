/*
 * الإصدار ١٧٫١٠: توقيتات الليل بخط صغير: منتصف الليل، وبداية الثلث الأخير، والفجر.
 * الليل الشرعي من المغرب إلى الفجر: منتصفه = المغرب + نصف المدة، وثلثه الأخير يبدأ بعد مضي ثلثيها.
 * قبل فجر اليوم تُعرض ليلة البارحة (من مغرب أمس إلى فجر اليوم)، وبعده الليلة القادمة (من مغرب اليوم إلى فجر الغد).
 * الأوقات بالدقائق من منتصف الليل الفلكي. ES5 فقط.
 */
(function () {
  function calc(mag, fajr) {
    var f = fajr <= mag ? fajr + 1440 : fajr, len = f - mag;
    return { len: len, mid: Math.round(mag + len / 2) % 1440, last: Math.round(mag + len * 2 / 3) % 1440 };
  }
  // ns: ثواني اليوم. t: أوقات اليوم، ty: أوقات أمس، tt: أوقات الغد
  function pick(ns, t, ty, tt) {
    var before = ns < t.fajr * 60, mag = before ? ty.maghrib : t.maghrib, fajr = before ? t.fajr : tt.fajr;
    var c = calc(mag, fajr);
    return { mid: c.mid, last: c.last, fajr: fajr, tomorrow: !before, len: c.len, isha: before ? (ty.isha != null ? ty.isha : t.isha) : t.isha };
  }
  function items(info, fmt, withIsha) {
    return (withIsha && info.isha != null ? [{ k: "isha", l: "العشاء", v: fmt(info.isha) }] : []).concat([
      { k: "mid", l: "منتصف الليل", v: fmt(info.mid) },
      { k: "last", l: "الثلث الأخير", v: fmt(info.last) },
      { k: "fajr", l: info.tomorrow ? "فجر الغد" : "الفجر", v: fmt(info.fajr) }
    ]);
  }
  // الإصدار ١٨: card = بطاقة مستقلة (خلفية كحلية وإطار ذهبي رفيع وهلال صغير). ١٨٫١: العشاء لا يُكرر فيها (له بطاقته بين الصلوات)
  var MOON = '<svg class="nt-cres" viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 3.2a9 9 0 1 0 5.3 12.9A7.2 7.2 0 0 1 15.5 3.2z"/></svg>';
  function html(info, fmt, card) {
    var parts = items(info, fmt, false).map(function (x) {
      return card ? '<span class="nt-i nt-' + x.k + '"><em>' + x.l + '</em><b>' + x.v + "</b></span>"
        : '<span class="nt-i nt-' + x.k + '"><em>' + x.l + '</em> <b>' + x.v + "</b></span>";
    });
    if (card) return MOON + '<span class="nt-list">' + parts.join('<i class="nt-sep" aria-hidden="true"></i>') + "</span>";
    return '<span class="nt-moon" aria-hidden="true"></span>' + parts.join('<i class="nt-sep" aria-hidden="true">✦</i>');
  }
  function where(S) { return S.nightTimesWhere === "content" || S.nightTimesWhere === "clock" ? S.nightTimesWhere : "both"; }
  function el(id, parent, cls) {
    var e = document.getElementById(id);
    if (!e && parent) { e = document.createElement("div"); e.id = id; e.className = "night-times " + cls; parent.appendChild(e); }
    return e;
  }
  // يرسم السطر في رأس الساعة (داخل .chips) وفي رأس «شاشة المحتوى» حسب الإعدادات
  function update(info, S, fmt) {
    var on = S.nightTimes !== false && !!info, w = where(S), cMode = document.body.classList.contains("content-mode");
    var chips = document.querySelector(".top .chips"), head = document.querySelector("#reader .rd-head");
    var a = el("nightClock", on && chips, "nt-clock"), b = el("nightRd", on && head, "nt-rd");
    var showA = on && !cMode && w !== "content", showB = on && cMode && w !== "clock";
    var card = S.nightCard !== false;
    var h = on ? html(info, fmt, card) : "", k = h + showA + showB;
    if (a) { a.hidden = !showA; if (showA && a.dataset.k !== k) { a.dataset.k = k; a.innerHTML = h; } }
    if (b) { b.hidden = !showB; if (showB && b.dataset.k !== k) { b.dataset.k = k; b.innerHTML = h; } }
    if (a) a.classList.toggle("nt-card", card); if (b) b.classList.toggle("nt-card", card);
    if (head) head.classList.toggle("nt-row", showB);
    document.body.classList.toggle("nt-on", showA || showB);
  }
  window.ClockNight = { calc: calc, pick: pick, items: items, html: html, update: update };
})();
