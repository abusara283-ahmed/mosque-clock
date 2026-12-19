/*
 * الإصدار ١٨: التحديث التلقائي للمواقيت والمحتوى لكل الشاشات (مربوطة باللوحة أو غير مربوطة).
 *
 * - المواقيت: ملف عام واحد لكل ولاية فيه رقم إصدار وتاريخ:
 *     { kind: "mosque-clock-times", wilayah: "مسقط", version: 202612191030, date: "2026-12-19", table: { "01-01": [فجر, شروق, ظهر, عصر, مغرب, عشاء], ... } }
 *   يُنشر من لوحة التحكم (خادم اللوحة) أو من المستودع (public/times/<الولاية>.json على GitHub).
 * - المحتوى (الشريط والأذكار والفتاوى والتفسير): ملف txt يُرفع مرة من اللوحة فيصل لكل الشاشات.
 * - كل شاشة تفحص بصمت (بلا أي تنبيه على الشاشة): فور الاتصال بالإنترنت، ثم كل ٢٤ ساعة.
 *   تنزّل الملف إن كان إصداره أحدث، وتتحقق منه (الصيغة وكل أيام السنة) قبل الاستبدال، وتحفظ آخر نسخة سليمة للعمل دون إنترنت.
 * - الجدول المنشور يحلّ محل التعديلات اليدوية للجدول، إلا إن فُعّل «التجميد اليدوي» في هذه الشاشة.
 * الدوال الصافية (checkTimes و fullYear و newer) تعمل في Node للاختبار. ES5 فقط.
 */
(function (root) {
  var REPO_RAW = "https://raw.githubusercontent.com/abusara283-ahmed/mosque-clock/main/public/times/";
  var KIND = "mosque-clock-times";
  var CONTENT = ["marquee", "adhkar", "fatawa", "tafsir"];
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function isObj(v) { return v && typeof v === "object" && !Array.isArray(v); }

  // كل أيام السنة (٣٦٥ يوماً، و٢٩ فبراير اختياري) موجودة بمفتاح «MM-DD» أو «YYYY-MM-DD»
  function fullYear(tbl) {
    var have = {}, missing = [];
    Object.keys(tbl || {}).forEach(function (k) { have[k.length > 5 ? k.slice(5) : k] = 1; });
    var d = new Date(2027, 0, 1);
    for (var i = 0; i < 365; i++) {
      var md = pad(d.getMonth() + 1) + "-" + pad(d.getDate());
      if (!have[md]) missing.push(md);
      d.setDate(d.getDate() + 1);
    }
    return missing;
  }
  // يتحقق من ملف المواقيت ويعيده موحّداً، أو يرمي خطأً واضحاً
  function checkTimes(obj, wilayah, Feed) {
    if (typeof obj === "string") { try { obj = JSON.parse(obj); } catch (e) { throw new Error("ملف المواقيت ليس JSON صالحاً"); } }
    if (!isObj(obj)) throw new Error("ملف المواقيت فارغ");
    if (obj.kind && obj.kind !== KIND) throw new Error("ليس ملف مواقيت لساعة المسجد");
    var v = +obj.version;
    if (!(v > 0) || Math.floor(v) !== v) throw new Error("رقم الإصدار مفقود أو غير صحيح");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(obj.date || ""))) throw new Error("تاريخ الإصدار مفقود");
    if (wilayah && obj.wilayah && String(obj.wilayah).trim() !== String(wilayah).trim()) throw new Error("الملف لولاية أخرى: " + obj.wilayah);
    if (!isObj(obj.table)) throw new Error("لا يوجد جدول في الملف");
    var F = Feed || root.ClockFeed;
    if (F && F.checkTable) F.checkTable(obj.table); else checkTable(obj.table);
    var miss = fullYear(obj.table);
    if (miss.length) throw new Error("الجدول ناقص: " + miss.length + " يوماً بلا مواقيت (أولها " + miss[0] + ")");
    return { wilayah: String(obj.wilayah || wilayah || ""), version: v, date: obj.date, table: obj.table };
  }
  // نسخة من فحص الجدول في feed.js (للوحة التحكم التي لا تحمّل feed.js): ستة أوقات مرتبة وفروق معقولة
  function toMin(v) { var m = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(String(v == null ? "" : v)); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : NaN; }
  function checkTable(tbl) {
    var bad = [];
    Object.keys(tbl).forEach(function (k) {
      var v = tbl[k];
      if (!/^(\d{4}-)?\d{2}-\d{2}$/.test(k) || !Array.isArray(v) || v.length < 6) { bad.push(k); return; }
      var t = v.slice(0, 6).map(toMin);
      var ok = t.every(function (x) { return !isNaN(x); }) && t[0] < t[1] && t[1] < t[2] && t[2] < t[3] && t[3] < t[4] && t[4] < t[5] &&
        t[1] - t[0] >= 50 && t[1] - t[0] <= 110 && t[2] >= 660 && t[2] <= 780 && t[5] - t[4] >= 45 && t[5] - t[4] <= 150;
      if (!ok) bad.push(k);
    });
    if (bad.length) throw new Error("أوقات غير صحيحة أو بغير ترتيبها في: " + bad.slice(0, 3).join("، ") + (bad.length > 3 ? " (و" + (bad.length - 3) + " غيرها)" : ""));
    return true;
  }
  function newer(a, b) { return (+a || 0) > (+b || 0); }
  function hash(o) { var s = typeof o === "string" ? o : JSON.stringify(o || null), h = 5381; for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }

  var api = { checkTimes: checkTimes, checkTable: checkTable, fullYear: fullYear, newer: newer, hash: hash, KIND: KIND, REPO_RAW: REPO_RAW, CONTENT: CONTENT };
  root.ClockPub = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;

  // ——— التشغيل في صفحة الساعة فقط ———
  if (typeof document === "undefined" || !root.fetch || root.MC_PANEL || /preview=1|[?&]sim=/.test(location.search) || !/(^|\/)(index\.html)?$/.test(location.pathname)) return;
  var STATE = "mosqueClock.pub.v1", GOOD = "mosqueClock.pubTimesGood.v1", DAY = 24 * 3600000;
  function rd(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function wr(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function S() { return root.ClockConfig ? ClockConfig.load() : {}; }
  function log(t) { if (root.ClockLog) try { ClockLog.add("pub", t); } catch (e) {} }
  function state() { return rd(STATE, { times: {}, content: {} }); }
  function setState(fn) { var s = state(); s.times = s.times || {}; s.content = s.content || {}; fn(s); wr(STATE, s); return s; }
  var CFG = root.MC_CLOUD || {};
  function timeout(ms) { var ctl = root.AbortController ? new AbortController() : null; return { ctl: ctl, t: ctl && setTimeout(function () { ctl.abort(); }, ms) }; }
  function rpc(name, body) {
    if (!CFG.url || !CFG.key) return Promise.reject(new Error("لا خادم"));
    var to = timeout(20000);
    return fetch(CFG.url.replace(/\/$/, "") + "/rest/v1/rpc/mc_" + name, {
      method: "POST", cache: "no-store", signal: to.ctl ? to.ctl.signal : undefined,
      headers: { "Content-Type": "application/json", apikey: CFG.key, Authorization: "Bearer " + CFG.key }, body: JSON.stringify(body || {})
    }).then(function (r) { if (to.t) clearTimeout(to.t); if (!r.ok) throw new Error("الخادم أجاب " + r.status); return r.json(); });
  }
  function getJson(url) {
    var to = timeout(20000);
    return fetch(url, { cache: "no-store", signal: to.ctl ? to.ctl.signal : undefined }).then(function (r) {
      if (to.t) clearTimeout(to.t);
      if (r.status === 404) return null;
      if (!r.ok) throw new Error("الخادم أجاب " + r.status);
      return r.text();
    });
  }

  // ——— المواقيت ———
  function applyTimes(good, why) {
    if (!root.PrayerTimes) return false;
    var s = S();
    if (s.timesFreeze) return false;
    var cur = PrayerTimes.imported(), same = cur && hash(cur) === hash(good.table);
    if (same && s.useTable) return false;
    PrayerTimes.saveImported(good.table);
    if (!s.useTable) { s.useTable = true; ClockConfig.save(s); }
    if (root.ClockApp) ClockApp.setSettings(S());
    log("المواقيت: طُبّق جدول " + good.wilayah + " الإصدار " + good.version + " (" + good.date + ")" + (why ? " • " + why : ""));
    return true;
  }
  // آخر نسخة سليمة محفوظة: تُعاد إن عُدّل الجدول يدوياً (ما لم يُجمَّد)، وتُزال إن تغيّرت ولاية الشاشة
  function enforce() {
    var s = S(), good = rd(GOOD, null);
    if (!good || !good.table || s.timesAuto === false) return;
    if (String(s.cityName || "").trim() !== good.wilayah) {
      if (root.PrayerTimes && PrayerTimes.imported() && hash(PrayerTimes.imported()) === hash(good.table)) {
        PrayerTimes.saveImported(null); if (root.ClockApp) ClockApp.setSettings(S());
        log("المواقيت: تغيّرت ولاية الشاشة، أُزيل جدول " + good.wilayah);
      }
      return;
    }
    applyTimes(good, "إعادة الجدول المنشور");
  }
  function checkTimesNow() {
    var s = S(), w = String(s.cityName || "").trim();
    if (s.timesAuto === false || !w) return Promise.resolve(null);
    var have = rd(GOOD, null), haveV = have && have.wilayah === w ? have.version : 0;
    var srcs = [
      rpc("public_get", { p_kind: "times", p_key: w }).then(function (j) {
        var r = Array.isArray(j) ? j[0] : j; if (!r || !r.body) return null;
        var b = r.body; return { kind: KIND, wilayah: w, version: +r.version, date: r.date, table: b.table, src: "اللوحة" };
      }).catch(function () { return null; }),
      getJson(REPO_RAW + encodeURIComponent(w) + ".json").then(function (t) { if (!t) return null; var o = JSON.parse(t); o.src = "المستودع"; return o; }).catch(function () { return null; })
    ];
    return Promise.all(srcs).then(function (rs) {
      var best = null, errs = [];
      rs.forEach(function (o) {
        if (!o || !(+o.version > 0)) return;
        if (best && !newer(o.version, best.version)) return;
        try { var g = checkTimes(o, w); g.src = o.src; best = g; } catch (e) { errs.push(o.src + ": " + e.message); }
      });
      setState(function (st) { st.times = { checked: Date.now(), wilayah: w, version: haveV || (st.times && st.times.wilayah === w ? st.times.version : 0), date: have && have.wilayah === w ? have.date : "", err: errs.join(" • ") }; });
      if (errs.length) log("المواقيت: رُفض ملف منشور • " + errs.join(" • "));
      if (!best || !newer(best.version, haveV)) { enforce(); return null; }
      wr(GOOD, best);
      setState(function (st) { st.times.version = best.version; st.times.date = best.date; st.times.src = best.src; st.times.at = Date.now(); st.times.available = S().timesFreeze ? best.version : 0; });
      if (S().timesFreeze) { log("المواقيت: وصل الإصدار " + best.version + " ولم يُطبَّق (تجميد يدوي)"); return best; }
      applyTimes(best, "من " + best.src);
      return best;
    });
  }

  // ——— المحتوى ———
  function checkContentNow() {
    var s = S();
    if (s.contentAuto === false || !root.ClockContent) return Promise.resolve(null);
    return rpc("public_index", {}).then(function (idx) {
      var list = (idx || []).filter(function (x) { return x && x.kind === "content" && CONTENT.indexOf(x.key) >= 0; });
      var st = state(), chain = Promise.resolve(), got = [];
      list.forEach(function (x) {
        var mine = st.content && st.content[x.key];
        if (mine && !newer(x.version, mine.version)) return;
        chain = chain.then(function () {
          return rpc("public_get", { p_kind: "content", p_key: x.key }).then(function (j) {
            var r = Array.isArray(j) ? j[0] : j; if (!r || !r.body || typeof r.body.text !== "string") throw new Error("ملف فارغ");
            var v = ClockContent.validate(x.key, r.body.text);
            if (!v.ok) throw new Error(v.errors.join(" • "));
            var cur = S();
            ClockContent.keepPrev(cur, x.key, "dashboard");
            ClockContent.apply(cur, x.key, v.data, r.body.name || "لوحة التحكم");
            ClockConfig.save(cur);
            setState(function (s2) { s2.content[x.key] = { version: +r.version, date: r.date, count: v.count, at: Date.now() }; });
            got.push(ClockContent.KINDS[x.key].title + " (" + v.count + ")");
          }).catch(function (e) {
            setState(function (s2) { s2.content[x.key] = { version: mine ? mine.version : 0, date: mine ? mine.date : "", err: String(e && e.message || e), errAt: Date.now() }; });
            log("المحتوى: رُفض ملف " + x.key + " الإصدار " + x.version + " • " + (e && e.message));
          });
        });
      });
      return chain.then(function () {
        if (got.length) { log("المحتوى: وصل من اللوحة " + got.join("، ")); if (root.ClockApp) ClockApp.setSettings(S()); }
        return got;
      });
    }).catch(function () { return null; });
  }

  var busy = false;
  function check(force) {
    if (busy || navigator.onLine === false) return Promise.resolve(null);
    var st = state();
    if (!force && st.last && Date.now() - st.last < DAY) return Promise.resolve(null);
    busy = true;
    return checkTimesNow().catch(function () { return null; }).then(function () { return checkContentNow(); }).then(function () {
      setState(function (s2) { s2.last = Date.now(); });
    }).then(function () { busy = false; }, function () { busy = false; });
  }
  // ما ترسله الشاشة للوحة مع كل اتصال
  function report() {
    var st = state(), s = S(), c = {};
    CONTENT.forEach(function (k) { if (st.content && st.content[k]) c[k] = st.content[k].version || 0; });
    return { times: st.times && st.times.version || 0, timesDate: st.times && st.times.date || "", wilayah: s.cityName || "", freeze: !!s.timesFreeze,
      available: st.times && st.times.available || 0, last: st.last || 0, content: c };
  }
  api.check = check; api.state = state; api.report = report; api.enforce = enforce;

  document.addEventListener("DOMContentLoaded", function () {
    // دون إنترنت: آخر نسخة سليمة تبقى مطبّقة
    setTimeout(enforce, 3000);
    // فور الاتصال (عند الإقلاع إن كان متصلاً، وعند عودة الإنترنت)، ثم كل ٢٤ ساعة
    setTimeout(function () { check(true); }, 12000);
    addEventListener("online", function () { setTimeout(function () { check(true); }, 5000); });
    setInterval(function () { check(false); }, 30 * 60000);
  });
})(typeof window !== "undefined" ? window : globalThis);
