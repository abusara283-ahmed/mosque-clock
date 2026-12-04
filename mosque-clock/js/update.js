/* الإصدار ١٦٫٥: تحديث تطبيق أندرويد عن بُعد بزر «البحث عن تحديث»
   المصدر: آخر إصدار منشور في GitHub Releases للمشروع، أو ملف JSON خاص بالمسجد ({"version":"16.5.3","apk":"https://…/x.apk","notes":"…"}).
   التنزيل والتثبيت في تطبيق أندرويد نفسه (Updater.java): بصمت إن كان التطبيق «مالك الجهاز»، وإلا بشاشة التثبيت المعتادة. */
(function () {
  var REPO_API = "https://api.github.com/repos/abusara283-ahmed/mosque-clock/releases/latest";

  function bridge() { var b = window.AndroidClock; return b && typeof b.appVersion === "function" ? b : null; }
  function appVer() { var b = bridge(); if (!b) return null; try { return JSON.parse(b.appVersion()); } catch (e) { return null; } }

  // مقارنة أرقام الإصدارات: 16.5.12 > 16.5.9 > 16.4.40
  function cmp(a, b) {
    var x = String(a || "").replace(/^v/i, "").split(/[^0-9]+/).filter(Boolean).map(Number);
    var y = String(b || "").replace(/^v/i, "").split(/[^0-9]+/).filter(Boolean).map(Number);
    for (var i = 0; i < Math.max(x.length, y.length); i++) {
      var d = (x[i] || 0) - (y[i] || 0);
      if (d) return d > 0 ? 1 : -1;
    }
    return 0;
  }

  // من رد GitHub: ملف APK الموقّع (لا نسخة التصحيح ولا حزمة المتجر). رقم الإصدار من اسم الملف لأنه يحمل رقم البناء
  function fromRelease(j) {
    if (!j || !j.assets) return null;
    var a = j.assets.filter(function (x) { return /\.apk$/i.test(x.name) && !/debug/i.test(x.name); })[0];
    if (!a) return null;
    var m = /([0-9]+(?:\.[0-9]+)+)\.apk$/i.exec(a.name);
    return { version: m ? m[1] : String(j.tag_name || "").replace(/^v/i, ""), apk: a.browser_download_url, notes: String(j.body || "").slice(0, 600), size: a.size || 0 };
  }
  function fromCustom(j) {
    if (!j || !j.version || !/^https:\/\//i.test(j.apk || "")) return null;
    return { version: String(j.version), apk: j.apk, notes: String(j.notes || "").slice(0, 600), size: 0 };
  }

  // يرجع وعداً: { ok, info, current, newer, msg }
  function check(customUrl) {
    var cur = appVer(), url = (customUrl || "").trim() || REPO_API;
    if (!/^https:\/\//i.test(url)) return Promise.resolve({ ok: false, msg: "رابط التحديث يجب أن يبدأ بـ https://" });
    if (!window.fetch) return Promise.resolve({ ok: false, msg: "هذا المتصفح لا يدعم البحث عن التحديث" });
    return fetch(url, { cache: "no-store", headers: url === REPO_API ? { Accept: "application/vnd.github+json" } : {} })
      .then(function (r) {
        if (r.status === 404) throw new Error("لا يوجد إصدار منشور بعد");
        if (!r.ok) throw new Error("الخادم ردّ برمز " + r.status);
        return r.json();
      })
      .then(function (j) {
        var info = url === REPO_API ? fromRelease(j) : (fromCustom(j) || fromRelease(j));
        if (!info) return { ok: false, current: cur, msg: "لم يُعثر على ملف التطبيق في آخر إصدار" };
        var newer = !cur || cmp(info.version, cur.name) > 0;
        return { ok: true, info: info, current: cur, newer: newer, msg: newer ? "يتوفر إصدار أحدث: " + info.version + (cur ? " (الحالي " + cur.name + ")" : "") : "التطبيق محدَّث (" + (cur ? cur.name : "") + ")" };
      })
      .catch(function (e) { return { ok: false, current: cur, msg: "تعذّر البحث عن التحديث: " + (e && e.message ? e.message : "لا اتصال بالإنترنت") }; });
  }

  function state() { var b = bridge(); if (!b || !b.updateState) return null; try { return JSON.parse(b.updateState()); } catch (e) { return null; } }

  // يبدأ التنزيل والتثبيت، وينادي onState بحالة التقدّم كل ثانية حتى ينتهي
  function install(apk, onState) {
    var b = bridge();
    if (!b || !b.installUpdate) { if (onState) onState({ step: "error", msg: "التثبيت متاح في تطبيق أندرويد فقط" }); return false; }
    var c = appVer();
    if (c && c.canInstall === false) { if (onState) onState({ step: "error", msg: "نسخة المتجر تُحدَّث من Google Play" }); return false; }
    b.installUpdate(apk);
    var n = 0, t = setInterval(function () {
      var s = state() || {};
      if (onState) onState(s);
      if (/^(error|prompt|permission|silent)$/.test(s.step || "") || ++n > 900) clearInterval(t);
    }, 1000);
    return true;
  }

  window.ClockUpdate = { REPO_API: REPO_API, appVer: appVer, cmp: cmp, fromRelease: fromRelease, fromCustom: fromCustom, check: check, install: install, state: state, available: function () { return !!bridge(); } };
})();
