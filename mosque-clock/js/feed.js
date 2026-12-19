/*
 * الإصدار ١٣: التحديث عن بُعد وعدة شاشات.
 *
 * ١. «ملف التحديث» (رابط): تقرأ الشاشة كل فترة ملفاً على الإنترنت (GitHub أو Gist أو Netlify أو خادم المسجد)
 *    فيه إعدادات أو مواقيت أو إعلانات، وتطبّقه دون إعادة تثبيت. يقبل:
 *      - ملف تحديث:   { kind: "mosque-clock-feed", rev, settings: {...جزئي}, table | tableCsv, announcements: [...] , announcementsMode: "add"|"replace" }
 *      - نسخة احتياطية كاملة من الإعدادات (mosque-clock-backup)
 *      - ملف server.js { rev, settings }  أو ملف إعدادات عادي
 *      - ملف CSV لجدول المواقيت وحده (جدول وزارة الأوقاف)
 *    آخر ملف ناجح يُحفظ في الجهاز فيبقى مطبّقاً دون إنترنت.
 * ٢. عدة شاشات: «شاشة رئيسية» (تطبيق أندرويد أو server.js) و«شاشات تابعة» تقرأ منها كل ٢٠ ثانية
 *    الإعدادات والإعلانات والجدول الرسمي والوقت، وتبقى أحجام كل شاشة واتجاهها خاصة بها.
 * الدوال الصافية (parse و applyTo و coverage و shared) تعمل في Node للاختبار.
 */
(function (root) {
  var FEED_KIND = "mosque-clock-feed";
  // إعدادات خاصة بكل شاشة لا تُستبدل من الملف أو من الشاشة الرئيسية
  var LOCAL = ["sizes", "feedUrl", "feedEveryMinutes", "screenRole", "masterUrl", "screenName", "orientation", "safeMargin",
    "perfMode", "liteMode", "hideCursorSeconds", "remoteLookAt", "viewDistance", "screenInches", "autoFullscreen", "watchdog", "netAlertMinutes", "cloudOff", "readerLook", "timesFreeze"];

  // الإصدار ١٥: أسرار لا تخرج من الشاشة: لا تُنشر للشاشات التابعة ولا تُكتب في ملف التحديث ولا تُقبل من ملف عن بُعد.
  // (رابط تنبيه المسؤول قد يحمل رمز بوت تيليجرام)
  var SECRET = ["alertUrl"];
  function isObj(v) { return v && typeof v === "object" && !Array.isArray(v); }
  function hash(str) { var h = 5381; str = String(str); for (var i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0; return h.toString(36); }

  /** الإعدادات المشتركة فقط (بلا مفاتيح الشاشة) */
  function shared(S) {
    var o = {};
    Object.keys(S || {}).forEach(function (k) { if (LOCAL.indexOf(k) < 0 && SECRET.indexOf(k) < 0 && k.charAt(0) !== "_") o[k] = S[k]; });
    return o;
  }

  // ——— الإصدار ١٥: فحص محتوى الملف قبل تطبيقه (يُرفض الملف كله إن فشل) ———
  var KEY_RE = /^(\d{4}-)?\d{2}-\d{2}$/;
  function toMin(v) {
    if (typeof v === "number" && isFinite(v)) return v >= 0 && v < 1440 ? v : NaN;
    var m = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(String(v == null ? "" : v));
    if (!m || +m[1] > 23 || +m[2] > 59) return NaN;
    return +m[1] * 60 + +m[2];
  }
  /** كل يوم: ستة أوقات صحيحة HH:MM بترتيب الفجر ← الشروق ← الظهر ← العصر ← المغرب ← العشاء، وفروق معقولة */
  function checkTable(tbl) {
    var keys = Object.keys(tbl), bad = [];
    if (keys.length > 800) throw new Error("الجدول أكبر من المعقول (" + keys.length + " يوماً)");
    keys.forEach(function (k) {
      var v = tbl[k];
      if (!KEY_RE.test(k) || !Array.isArray(v) || v.length < 6) { bad.push(k); return; }
      var t = v.slice(0, 6).map(toMin);
      var okk = t.every(function (x) { return !isNaN(x); }) && t[0] < t[1] && t[1] < t[2] && t[2] < t[3] && t[3] < t[4] && t[4] < t[5] &&
        t[1] - t[0] >= 50 && t[1] - t[0] <= 110 && t[2] >= 660 && t[2] <= 780 && t[5] - t[4] >= 45 && t[5] - t[4] <= 150;
      if (!okk) bad.push(k);
    });
    if (bad.length) throw new Error("الجدول فيه أيام ناقصة أو أوقات غير صحيحة أو بغير ترتيبها في: " + bad.slice(0, 3).join("، ") + (bad.length > 3 ? " (و" + (bad.length - 3) + " غيرها)" : "") + "، لم يُطبَّق شيء من الملف");
    return true;
  }
  /** يحذف من إعدادات الملف ما لا يجوز قبوله من بعيد، ويضبط القيم الحساسة في حدودها */
  function cleanSettings(set) {
    var o = {};
    Object.keys(set).forEach(function (k) { if (SECRET.indexOf(k) < 0) o[k] = set[k]; });
    if ("hijriOffset" in o) { var h = Math.round(+o.hijriOffset || 0); o.hijriOffset = Math.max(-2, Math.min(2, h)); }
    if ("hijriAnchors" in o) {
      o.hijriAnchors = Array.isArray(o.hijriAnchors) ? o.hijriAnchors.filter(function (a) {
        return isObj(a) && /^\d{4}-\d{2}-\d{2}$/.test(a.g) && +a.m >= 1 && +a.m <= 12 && +a.y > 1300 && +a.y < 1600;
      }).slice(-24).map(function (a) { return { g: a.g, m: +a.m, y: +a.y }; }) : [];
    }
    ["latitude", "longitude", "timezone"].forEach(function (k) {
      if (k in o && !(isFinite(+o[k]) && Math.abs(+o[k]) <= (k === "timezone" ? 14 : k === "latitude" ? 90 : 180))) throw new Error("قيمة غير صحيحة في الملف: " + k);
    });
    return o;
  }
  /** هل الرابط مقبول لملف التحديث؟ https، أو http داخل شبكة المسجد المحلية فقط (خادم server.js) */
  function urlAllowed(u) {
    var m = /^(https?):\/\/([^\/:?#]+)/i.exec(String(u || ""));
    if (!m) return false;
    if (m[1].toLowerCase() === "https") return true;
    var h = m[2].toLowerCase();
    return h === "localhost" || /^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) || /\.local$/.test(h);
  }

  /** يحوّل نص الملف (JSON أو CSV) إلى { rev, settings, table, announcements, annMode, kind } أو يرمي خطأً واضحاً بالعربية */
  function parse(text, PT) {
    var s = String(text == null ? "" : text).replace(/^﻿/, "").trim();
    if (!s) throw new Error("الملف فارغ");
    var j = null;
    if (s.charAt(0) === "{" || s.charAt(0) === "[") {
      try { j = JSON.parse(s); } catch (e) { throw new Error("الملف ليس JSON صالحاً"); }
    }
    var out = { rev: "", settings: null, table: null, announcements: null, annMode: "add", kind: "" };
    if (j === null) { // CSV
      if (!PT || !PT.parseCSV) throw new Error("صيغة غير معروفة");
      var r = PT.parseCSV(s);
      if (!r.count) throw new Error("لم أجد في الملف أي يوم بستة أوقات");
      checkTable(r.table);
      out.table = r.table; out.kind = "csv"; out.rev = "csv:" + hash(s); out.days = r.count;
      return out;
    }
    if (Array.isArray(j)) { out.announcements = j; out.annMode = "replace"; out.kind = "announcements"; out.rev = "a:" + hash(s); return out; }
    if (j.kind === FEED_KIND) {
      out.kind = "feed";
      if (isObj(j.settings)) out.settings = j.settings;
      if (isObj(j.table)) out.table = j.table;
      else if (typeof j.tableCsv === "string" && PT) { var t = PT.parseCSV(j.tableCsv); if (t.count) out.table = t.table; }
      if (Array.isArray(j.announcements)) out.announcements = j.announcements;
      out.annMode = j.announcementsMode === "replace" ? "replace" : "add";
    } else if (j.kind === "mosque-clock-backup") {
      out.kind = "backup";
      out.settings = isObj(j.settings) ? j.settings : null;
      out.table = isObj(j.table) ? j.table : null;
      out.announcements = Array.isArray(j.announcements) ? j.announcements : null;
      out.annMode = "replace";
    } else if (isObj(j.settings) || "rev" in j) {
      out.kind = "server"; out.settings = isObj(j.settings) ? j.settings : null;
      if (out.settings && isObj(out.settings._table)) out.table = out.settings._table;
    } else if (j.iqama || j.mosqueName || j.method || j.latitude) {
      out.kind = "settings"; out.settings = j;
    } else throw new Error("لا يحوي الملف إعدادات ولا مواقيت ولا إعلانات");
    if (out.table) checkTable(out.table);
    if (out.settings) out.settings = cleanSettings(out.settings);
    if (!out.settings && !out.table && !out.announcements) throw new Error("الملف لا يحوي شيئاً يُطبَّق");
    out.rev = String(j.rev || j.version || j.created || "") + ":" + hash(s);
    return out;
  }

  /** يدمج إعدادات الملف مع إعدادات الشاشة الحالية ويحفظ مفاتيح الشاشة. mergeFn = ClockConfig.merge */
  function applyTo(S, payload, mergeFn, defaults) {
    if (!payload || !payload.settings) return S;
    var inc = {};
    Object.keys(payload.settings).forEach(function (k) { if (LOCAL.indexOf(k) < 0 && SECRET.indexOf(k) < 0 && k.charAt(0) !== "_") inc[k] = payload.settings[k]; });
    // ملف التحديث جزئي (يُدمج فوق الحالي)، والنسخة الكاملة أو الشاشة الرئيسية تحلّ محل المشترك كله
    var full = payload.kind === "backup" || payload.kind === "server" || payload.kind === "settings";
    var base = full ? mergeFn(defaults || {}, {}) : mergeFn(S, {});
    var keep = LOCAL.concat(SECRET);
    keep.forEach(function (k) { if (S && k in S) base[k] = S[k]; });
    var n = mergeFn(base, inc);
    keep.forEach(function (k) { if (S && k in S) n[k] = S[k]; });
    return n;
  }

  /** كم يغطي الجدول الرسمي من اليوم: { today: bool, daysLeft: عدد الأيام المتتالية المغطاة بدءاً من اليوم, last } */
  function coverage(tbl, date) {
    if (!tbl || !isObj(tbl)) return { today: false, daysLeft: 0, last: "" };
    function pad(n) { return String(n).padStart(2, "0"); }
    var d = new Date(date.getFullYear(), date.getMonth(), date.getDate()), n = 0, last = "";
    for (; n < 400; n++) {
      var md = pad(d.getMonth() + 1) + "-" + pad(d.getDate()), full = d.getFullYear() + "-" + md;
      if (!tbl[full] && !tbl[md]) break;
      last = full; d.setDate(d.getDate() + 1);
    }
    return { today: n > 0, daysLeft: n, last: last };
  }

  /** دمج إعلانات الملف (تحمل src: "feed") مع إعلانات الشاشة */
  function mergeAnnouncements(local, incoming, mode) {
    var inc = (incoming || []).filter(isObj).map(function (a, i) { var o = {}; for (var k in a) o[k] = a[k]; o.src = o.src || "feed"; o.id = o.id || "feed-" + i; return o; });
    if (mode === "replace") return inc;
    var ids = {}; inc.forEach(function (a) { ids[a.id] = 1; });
    return (local || []).filter(function (a) { return a && a.src !== "feed" && !ids[a.id]; }).concat(inc);
  }

  /** ملف تحديث نموذجي من إعدادات الشاشة الحالية (يرفعه المسؤول إلى الإنترنت) */
  function build(S, announcements, table, now) {
    var o = { kind: FEED_KIND, rev: (now || new Date()).toISOString(), settings: shared(S) };
    if (table) o.table = table;
    if (Array.isArray(announcements)) { o.announcements = announcements; o.announcementsMode = "replace"; }
    return o;
  }

  function normUrl(u) {
    u = String(u || "").trim();
    if (!u) return "";
    if (!/^https?:\/\//i.test(u)) u = (urlAllowed("http://" + u) ? "http://" : "https://") + u; // الإصدار ١٥: https افتراضياً، وhttp للشبكة المحلية
    return u.replace(/\/+$/, "");
  }

  var api = { parse: parse, applyTo: applyTo, coverage: coverage, shared: shared, mergeAnnouncements: mergeAnnouncements, build: build, normUrl: normUrl, LOCAL: LOCAL, SECRET: SECRET, checkTable: checkTable, cleanSettings: cleanSettings, urlAllowed: urlAllowed, KIND: FEED_KIND, hash: hash };
  root.ClockFeed = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;

  // ——— التشغيل في صفحة الساعة فقط ———
  if (typeof document === "undefined" || !root.fetch || /preview=1|[?&]sim=/.test(location.search) || !/(^|\/)(index\.html)?$/.test(location.pathname)) return;
  var STATE = "mosqueClock.feedState", CACHE = "mosqueClock.feedAnn";
  function readJ(k, d) { try { return JSON.parse(localStorage.getItem(k) || "null") || d; } catch (e) { return d; } }
  function writeJ(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function S() { return root.ClockConfig ? ClockConfig.load() : {}; }
  function log(kind, msg) { if (root.ClockLog) ClockLog.add(kind, msg); }
  function status(src, ok, info) {
    var st = readJ(STATE, {}); st[src] = st[src] || {};
    if (ok) { st[src].ok = Date.now(); st[src].info = info || ""; st[src].err = ""; st[src].fails = 0; }
    else { st[src].err = info || "تعذّر"; st[src].errAt = Date.now(); st[src].fails = (st[src].fails || 0) + 1; }
    writeJ(STATE, st);
    return st[src];
  }
  function getText(url, timeout) {
    var ctl = root.AbortController ? new AbortController() : null, t = ctl && setTimeout(function () { ctl.abort(); }, timeout || 20000);
    return fetch(url, { cache: "no-store", signal: ctl ? ctl.signal : undefined }).then(function (r) {
      if (t) clearTimeout(t);
      if (!r.ok) throw new Error("الخادم أجاب " + r.status);
      return r.text();
    });
  }

  // تطبيق حمولة (من الرابط أو من الشاشة الرئيسية)
  function apply(p, src) {
    var cur = S(), changed = [];
    if (p.settings) {
      var n = applyTo(cur, p, ClockConfig.merge, root.CLOCK_DEFAULTS);
      if (p.table) n.useTable = true;
      if (JSON.stringify(shared(n)) !== JSON.stringify(shared(cur))) { ClockConfig.save(n); changed.push("الإعدادات"); if (root.ClockApp) ClockApp.setSettings(n); }
    }
    if (p.table && root.PrayerTimes) {
      if (JSON.stringify(PrayerTimes.imported()) !== JSON.stringify(p.table)) {
        PrayerTimes.saveImported(p.table); changed.push("جدول المواقيت (" + Object.keys(p.table).length + " يوماً)");
        if (!p.settings) { var s2 = S(); if (!s2.useTable) { s2.useTable = true; ClockConfig.save(s2); } if (root.ClockApp) ClockApp.setSettings(S()); }
      }
    }
    if (p.announcements && root.ClockAnnouncements) {
      var before = JSON.stringify(readJ(CACHE, null));
      writeJ(CACHE, { mode: p.annMode, list: p.announcements });
      if (JSON.stringify(readJ(CACHE, null)) !== before) changed.push("الإعلانات (" + p.announcements.length + ")");
      ClockAnnouncements.setExtra(p.announcements, p.annMode === "replace");
    }
    if (changed.length) {
      log("feed", (src === "master" ? "من الشاشة الرئيسية: " : "من ملف التحديث: ") + changed.join("، "));
      if (root.ClockHealth) { ClockHealth.set("feed", "⟳ وصل تحديث: " + changed.join("، "), "ok"); setTimeout(function () { ClockHealth.set("feed", ""); }, 60000); }
      if (cur.screenRole === "master" && src === "url") publish();
    }
    return changed;
  }

  // ١. ملف التحديث من رابط
  var lastUrlCheck = 0;
  function checkUrl(force) {
    var s = S(), url = String(s.feedUrl || "").trim();
    if (!url || s.screenRole === "follower") return Promise.resolve(null);
    var every = Math.max(5, +s.feedEveryMinutes || 30) * 60000;
    if (!force && Date.now() - lastUrlCheck < every) return Promise.resolve(null);
    lastUrlCheck = Date.now();
    if (!urlAllowed(url)) {
      status("url", false, "الرابط يجب أن يبدأ بـ https (أو http داخل شبكة المسجد فقط)");
      if (root.ClockHealth) ClockHealth.set("feedErr", "رابط ملف التحديث غير آمن (http عبر الإنترنت) • استعمل رابط https", "warn");
      return Promise.resolve(null);
    }
    return getText(url + (url.indexOf("?") < 0 ? "?" : "&") + "t=" + Date.now()).then(function (txt) {
      var p = parse(txt, root.PrayerTimes);
      var st = readJ(STATE, {});
      var changed = apply(p, "url");
      status("url", true, p.kind + (changed.length ? " • " + changed.join("، ") : " • بلا تغيير"));
      if (st.url && st.url.fails >= 3 && root.ClockHealth) ClockHealth.set("feedErr", "");
      return changed;
    }).catch(function (e) {
      var st = status("url", false, (e && e.name === "AbortError") ? "انتهت مهلة الاتصال" : (e && e.message) || "تعذّر الاتصال");
      if (st.fails === 1 || st.fails % 12 === 0) log("feed-err", "ملف التحديث: " + st.err);
      // بعد ٦ ساعات من الفشل المتواصل تظهر شارة صغيرة (والإعدادات الأخيرة تبقى مطبّقة)
      if (st.ok && Date.now() - st.ok > 6 * 3600000 && root.ClockHealth) ClockHealth.set("feedErr", "تعذّر تحديث الإعدادات عن بُعد، تعمل الشاشة بآخر نسخة", "warn");
      return null;
    });
  }

  // ٢. الشاشة التابعة تقرأ من الشاشة الرئيسية
  var masterRev = null;
  function checkMaster() {
    var s = S(), base = normUrl(s.masterUrl);
    if (s.screenRole !== "follower" || !base) return Promise.resolve(null);
    if (root.ClockSync && ClockSync.setSource) ClockSync.setSource(base + "/api/time");
    return Promise.all([
      getText(base + "/api/settings", 8000).then(function (t) { return JSON.parse(t); }),
      getText(base + "/api/announcements", 8000).then(function (t) { var a = JSON.parse(t); return Array.isArray(a) ? a : null; }).catch(function () { return null; })
    ]).then(function (r) {
      var j = r[0], anns = r[1];
      var p = { kind: "server", settings: j && isObj(j.settings) ? j.settings : null, table: j && j.settings && isObj(j.settings._table) ? j.settings._table : null, announcements: anns, annMode: "replace" };
      var key = String(j && j.rev) + ":" + hash(JSON.stringify(anns));
      var changed = key === masterRev ? [] : apply(p, "master");
      masterRev = key;
      if (root.ClockHealth) ClockHealth.set("master", "");
      status("master", true, base);
      return changed;
    }).catch(function (e) {
      var st = status("master", false, (e && e.message) || "تعذّر الاتصال");
      if (st.fails === 3) log("feed-err", "الشاشة الرئيسية لا تجيب: " + base);
      if (st.fails >= 3 && root.ClockHealth) ClockHealth.set("master", "الشاشة الرئيسية لا تجيب • تعمل هذه الشاشة بآخر إعدادات وصلتها", "warn");
      return null;
    });
  }

  // الشاشة الرئيسية: إن تغيّرت إعداداتها من ملف التحديث تنشرها للشاشات التابعة عبر خادمها
  function publish() {
    var s = S(), body = shared(s);
    if (root.PrayerTimes && PrayerTimes.imported()) body._table = PrayerTimes.imported();
    var A = root.AndroidClock;
    if (root.MC_EMBEDDED && A && typeof A.remotePut === "function") {
      try { var rv = A.remotePut(JSON.stringify(body)); if (rv) localStorage.setItem("mosqueClock.remoteRev", String(rv)); } catch (e) {}
      try { if (root.ClockAnnouncements && A.remotePutAnnouncements) A.remotePutAnnouncements(JSON.stringify(ClockAnnouncements.all())); } catch (e) {}
      return;
    }
    if (!/^https?:$/.test(location.protocol)) return;
    fetch("api/settings", { method: "POST", headers: { "Content-Type": "application/json", "X-Local": "1" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); }).then(function (j) { if (j && j.rev) localStorage.setItem("mosqueClock.remoteRev", String(j.rev)); }).catch(function () {});
  }

  // الإعلانات المحفوظة من آخر ملف (تعمل دون إنترنت)
  function restoreCache() {
    var c = readJ(CACHE, null);
    if (c && Array.isArray(c.list) && root.ClockAnnouncements && ClockAnnouncements.setExtra) ClockAnnouncements.setExtra(c.list, c.mode === "replace");
  }

  root.ClockFeed.checkUrl = checkUrl;
  root.ClockFeed.checkMaster = checkMaster;
  root.ClockFeed.publish = publish;
  root.ClockFeed.state = function () { return readJ(STATE, {}); };

  document.addEventListener("DOMContentLoaded", function () {
    restoreCache();
    setTimeout(function () { checkUrl(true); checkMaster(); }, 4000);
    setInterval(function () { checkUrl(false); }, 60000);
    setInterval(checkMaster, 20000);
    addEventListener("online", function () { checkUrl(true); });
  });
})(typeof window !== "undefined" ? window : globalThis);
