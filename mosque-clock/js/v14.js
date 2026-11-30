/*
 * الإصدار ١٤ (واجهة الشاشة):
 * - خط فني للعناوين (الرقعة، ريم الكوفي، النسخ، أو خط يرفعه المسجد مثل الثلث أو الديواني) والأرقام تبقى واضحة.
 * - شريط علوي باسم المسجد وشعاره وآية.
 * - طريقة تبدّل الدقيقة: انزلاق ناعم (افتراضي) أو تلاشٍ أو بلا حركة.
 * - لوحة «تقويم المناسبات» تظهر دورياً في الأوقات العادية، وسطر المناسبات لشريط الآيات.
 * - الفحص الذاتي اليومي وتنبيه المسؤول برابط (ntfy أو تيليجرام أو أي Webhook).
 * يُستدعى من app.js: ClockV14UI.apply(S) عند تغيّر الإعدادات، وClockV14UI.tick(c) كل ثانية.
 */
(function (root) {
  var V = root.ClockV14;
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search);
  var PREVIEW = params.get("preview") === "1", SIM = !!params.get("sim");
  var S = null;

  // ——— الخط المرفوع (يُحفظ في IndexedDB على الجهاز) ———
  var FDB = "mosqueClock.font";
  function fdb() {
    return new Promise(function (ok, bad) {
      if (!root.indexedDB) return bad(new Error("no idb"));
      var r = indexedDB.open(FDB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("f"); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { bad(r.error); };
    });
  }
  function fontGet() { return fdb().then(function (d) { return new Promise(function (ok) { var q = d.transaction("f").objectStore("f").get("head"); q.onsuccess = function () { ok(q.result || null); }; q.onerror = function () { ok(null); }; }); }).catch(function () { return null; }); }
  function fontPut(file) { return fdb().then(function (d) { return new Promise(function (ok, bad) { var t = d.transaction("f", "readwrite"); t.objectStore("f").put({ name: file.name, blob: file }, "head"); t.oncomplete = function () { ok(); }; t.onerror = function () { bad(t.error); }; }); }); }
  function fontDel() { return fdb().then(function (d) { return new Promise(function (ok) { var t = d.transaction("f", "readwrite"); t.objectStore("f").delete("head"); t.oncomplete = function () { ok(); }; t.onerror = function () { ok(); }; }); }); }
  var customLoaded = false;
  function loadCustomFont() {
    if (customLoaded || !root.FontFace) return;
    customLoaded = true;
    fontGet().then(function (r) {
      if (!r || !r.blob) return;
      return r.blob.arrayBuffer().then(function (buf) { var f = new FontFace("MosqueHeadCustom", buf); return f.load().then(function () { document.fonts.add(f); }); });
    }).catch(function () {});
  }

  // ——— تطبيق الإعدادات ———
  function apply(s) {
    S = s;
    if (!document.body) return;
    var b = document.body.classList;
    ["ruqaa", "reem", "naskh", "custom"].forEach(function (f) { b.toggle("hf-" + f, S.headFont === f); });
    if (S.headFont === "custom") loadCustomFont();
    ["slide", "fade", "off"].forEach(function (a) { b.toggle("dga-" + a, (S.digitAnim || "slide") === a); });
    renderBanner();
  }
  function renderBanner() {
    var bn = $("banner"); if (!bn) return;
    var on = !!S.banner;
    bn.hidden = !on;
    document.body.classList.toggle("has-banner", on);
    if (!on) return;
    bn.className = "banner bs-" + (S.bannerStyle || "gold");
    var name = String(S.bannerName || S.mosqueName || "").trim(), verse = String(S.bannerText == null ? "" : S.bannerText).trim();
    if ($("bnName").textContent !== name) $("bnName").textContent = name;
    $("bnVerse").textContent = verse; $("bnVerse").hidden = !verse;
    var lg = $("bnLogo"); lg.hidden = !S.logo; if (S.logo && lg.getAttribute("src") !== S.logo) lg.src = S.logo;
    var h = Math.max(5, Math.min(14, +S.bannerHeight || 9));
    document.body.style.setProperty("--bn-h", (document.body.classList.contains("portrait") ? h * .72 : h) + "vh");
  }
  addEventListener("resize", function () { if (S) renderBanner(); });

  // ——— تقويم المناسبات ———
  var occCache = { key: "", list: [] };
  function occList(date) {
    if (!V || !root.ClockSeasons || !S) return [];
    var key = date.getFullYear() + "-" + date.getMonth() + "-" + date.getDate() + "|" + S.hijriOffset + JSON.stringify(S.hijriAnchors || []) + "|" + S.uiLang;
    if (occCache.key !== key) occCache = { key: key, list: V.occasions(date, { hijriOffset: S.hijriOffset, hijriAnchors: S.hijriAnchors, lang: S.uiLang }) };
    return occCache.list;
  }
  function dg(x) { return V ? V.digits(String(x), S && S.uiLang, S ? S.arabicDigits : true) : String(x); }
  /** سطر مختصر لشريط الآيات: أقرب المناسبات */
  function occLine(date, n) {
    var l = occList(date); if (!l.length) return "";
    return l.slice(0, n || 5).map(function (o) { return o.name + (o.now ? "" : " " + V.daysText(o.days, S.uiLang, dg)); }).join(" • ");
  }
  var HMONTHS = { ar: ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"],
    en: ["Muharram", "Safar", "Rabi I", "Rabi II", "Jumada I", "Jumada II", "Rajab", "Sha’ban", "Ramadan", "Shawwal", "Dhul-Qa’dah", "Dhul-Hijjah"],
    ur: ["محرم", "صفر", "ربیع الاول", "ربیع الثانی", "جمادی الاول", "جمادی الثانی", "رجب", "شعبان", "رمضان", "شوال", "ذوالقعدہ", "ذوالحجہ"] };
  function hDate(h) { var l = V.lang(S.uiLang); return h ? dg(h.d) + " " + HMONTHS[l][h.m - 1] : ""; }
  var occOn = false, occUntil = 0, occLast = Date.now(), occBuilt = "";
  function renderOcc(c) {
    var el = $("occBoard"); if (!el || !V) return;
    var every = Math.max(0, +S.occEveryMinutes || 0), free = !c.st && !c.view && !c.calm && !PREVIEW;
    var now = Date.now();
    if (occOn && (!free || now > occUntil)) { occOn = false; occLast = now; el.classList.remove("on"); setTimeout(function () { if (!occOn) el.hidden = true; }, 1300); return; }
    if (!occOn && every && free && now - occLast >= every * 60000 && c.d.getSeconds() > 3 && c.d.getSeconds() < 50) {
      var l = occList(c.d).slice(0, 6);
      if (!l.length) { occLast = now; return; }
      occOn = true; occUntil = now + Math.max(8, +S.occSeconds || 20) * 1000;
      $("occTitle").textContent = c.L("occTitle");
      var loc = V.locale(S.uiLang);
      $("occList").innerHTML = l.map(function (o) {
        return '<div class="occ-row' + (o.days <= 3 ? " near" : "") + '"><div class="o-name"></div><div class="o-date"></div><div class="o-left"></div></div>';
      }).join("");
      [].forEach.call($("occList").children, function (row, i) {
        var o = l[i], g = "";
        try { g = new Intl.DateTimeFormat(loc + "-u-nu-latn", { weekday: "long", day: "numeric", month: "long" }).format(o.date); } catch (e) {}
        row.children[0].textContent = o.name;
        if (o.fast && V.lang(S.uiLang) === "ar") { var f = document.createElement("span"); f.className = "o-fast"; f.textContent = "صيام"; row.children[0].appendChild(f); }
        row.children[1].textContent = dg(g) + (o.hijri ? " • " + hDate(o.hijri) : "");
        row.children[2].textContent = o.now ? c.L("now") : V.daysText(o.days, S.uiLang, dg);
      });
      el.hidden = false; void el.offsetWidth; el.classList.add("on");
    }
    if (occOn) {
      var k = c.nx.next.key === "dhuhr" && c.d.getDay() === 5 ? "jumuah" : c.nx.next.key;
      var txt = $("hm").textContent + " " + ($("ampm").textContent || "") + "  •  " + c.L("nextPrayerIn", { n: c.NAMES[k], t: c.fmtDur(c.nx.left) });
      if ($("occMini").textContent !== txt) $("occMini").textContent = txt;
    }
  }

  // ——— الفحص الذاتي اليومي وتنبيه المسؤول ———
  var CK = "mosqueClock.selfcheck.v1";
  function readJ(k, d) { try { return JSON.parse(localStorage.getItem(k) || "null") || d; } catch (e) { return d; } }
  function writeJ(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function sendAlert(text, s) {
    s = s || S || {};
    var url = String(s.alertUrl || "").trim();
    if (!/^https?:\/\//i.test(url) || !root.fetch) return Promise.resolve(false);
    var title = (s.screenName ? s.screenName + " • " : "") + (s.mosqueName || "ساعة المسجد");
    var msg = title + "\n" + text;
    try {
      if (url.indexOf("{text}") >= 0) return fetch(url.split("{text}").join(encodeURIComponent(msg)), { mode: "no-cors" }).then(function () { return true; }).catch(function () { return false; });
      return fetch(url, { method: "POST", body: msg, mode: "no-cors" }).then(function () { return true; }).catch(function () { return false; });
    } catch (e) { return Promise.resolve(false); }
  }
  function storageOk() { try { localStorage.setItem("mosqueClock.probe", String(Date.now())); localStorage.removeItem("mosqueClock.probe"); return true; } catch (e) { return false; } }
  function gather(c) {
    var info = root.ClockSync && ClockSync.info ? ClockSync.info() : {}, fs = root.ClockFeed && ClockFeed.state ? ClockFeed.state() : {};
    var tbl = root.PrayerTimes && PrayerTimes.imported && PrayerTimes.imported(), cov = null;
    if (tbl && S.useTable && root.ClockFeed && ClockFeed.coverage) cov = ClockFeed.coverage(tbl, c.d);
    var errs = 0;
    if (root.ClockLog && ClockLog.list) ClockLog.list().forEach(function (x) { if (x.k === "error" && Date.now() - x.t < 86400000) errs += x.n || 1; });
    return { now: Date.now(), year: c.d.getFullYear(), lastTick: root.__clockTick || Date.now(), offsetMs: Math.abs(info.drift || 0) > Math.abs(info.offset || 0) ? info.drift : info.offset,
      lastSync: navigator.onLine === false ? null : (info.lastSync || null), times: c.t, tableToday: cov ? !!cov.today : null, tableDaysLeft: cov ? cov.daysLeft : null,
      feedUrl: S.feedUrl, feedOk: fs.url && fs.url.ok || fs.ok || 0, feedEvery: S.feedEveryMinutes, follower: S.screenRole === "follower", masterFails: fs.master && fs.master.fails || 0,
      storageOk: storageOk(), errors24h: errs, tzDevice: -c.d.getTimezoneOffset(), tzSetting: S.timezone };
  }
  function runCheck(c, reason) {
    if (!V) return null;
    var r = V.selfCheck(gather(c));
    r.at = Date.now(); r.reason = reason || "";
    writeJ(CK, r);
    var probs = r.problems.map(function (x) { return x.msg; }).join("، ");
    if (root.ClockLog) ClockLog.add(r.ok ? "info" : "error", "الفحص الذاتي: " + (r.ok ? "كل شيء سليم" : probs));
    if (root.ClockHealth) ClockHealth.set("selfcheck", r.ok ? "" : "فحص ذاتي: " + probs, r.worst === "bad" ? "bad" : "warn");
    if (!r.ok) sendAlert("⚠ تنبيه من الفحص الذاتي: " + probs);
    else if (reason === "daily" && S.alertDaily) sendAlert("✓ الفحص اليومي سليم. (إن لم تصلك هذه الرسالة غداً فالساعة متوقفة)");
    // الإصدار ١٥: تذكير الرؤية: يوم ٢٩ من الشهر الهجري (بالتاريخ المصحَّح)
    if (reason === "daily" && S.hijriRemind !== false && root.ClockSeasons) {
      var hj = ClockSeasons.hijri(c.d, S);
      if (hj && hj.d === 29) {
        var nm = ClockSeasons.MONTHS[hj.m % 12];
        sendAlert("🌙 اليوم ٢٩ " + ClockSeasons.MONTHS[hj.m - 1] + " بحسب الشاشة. إن أُعلنت رؤية هلال " + nm + " الليلة، أو أُعلن إتمام الشهر ٣٠ يوماً، فثبّت أول " + nm + " من الإعدادات ← التاريخ الهجري (من الجوال أو الشاشة).");
      }
    }
    return r;
  }
  var ckBoot = Date.now(), ckBootDone = false;
  function selfCheckTick(c) {
    if (PREVIEW || SIM || S.selfCheck === false) return;
    if (c.d.getSeconds() !== 23) return; // مرة في الدقيقة، بعيداً عن تبدّل الدقيقة
    if (!ckBootDone && Date.now() - ckBoot > 3 * 60000) { ckBootDone = true; var r0 = runCheck(c, "boot"); if (r0 && r0.ok) writeJ(CK, r0); }
    var last = readJ(CK + ".day", ""), due = V.checkDue(c.d, S.selfCheckAt || "03:30", last);
    if (due.due) { writeJ(CK + ".day", due.key); runCheck(c, "daily"); }
  }
  // بعد إعادة تشغيل تلقائية: أبلغ المسؤول (قبل أن يمسح المراقب ملاحظته)
  try {
    var note = JSON.parse(localStorage.getItem("mosqueClock.restartNote") || "null");
    if (note && Date.now() - note.at < 5 * 60000 && !PREVIEW && document.getElementById("board")) setTimeout(function () { var s = root.ClockConfig ? ClockConfig.load() : {}; if (s.selfCheck !== false) sendAlert("⟳ أُعيد تشغيل الساعة تلقائياً: " + note.reason, s); }, 4000);
  } catch (e) {}

  function tick(c) {
    if (!S) S = c.S;
    renderOcc(c);
    selfCheckTick(c);
  }

  root.ClockV14UI = { apply: apply, tick: tick, occLine: occLine, occList: occList, runCheck: runCheck, sendAlert: sendAlert, lastCheck: function () { return readJ(CK, null); },
    fontPut: fontPut, fontDel: fontDel, fontGet: fontGet };
})(window);
