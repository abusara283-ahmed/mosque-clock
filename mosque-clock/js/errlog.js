/*
 * الإصدار ١٣: سجل أخطاء وأحداث بسيط داخل الجهاز (آخر ٣٠٠ سطر).
 * يسجّل: أخطاء الصفحة، وإعادة التشغيل التلقائية، وانقطاع الشبكة وعودتها، وتحديثات ملف التحديث والشاشة الرئيسية،
 * وانحراف الساعة، وتشغيل الصفحة. يُعرض ويُنزَّل ويُمسح من الإعدادات ← النظام والأجهزة ← سجل الأخطاء.
 * السطر: { t: وقت بالملّي ثانية, k: نوع, m: نص, n: عدد التكرار المتتالي }
 */
(function (root) {
  var KEY = "mosqueClock.log.v1", MAX = 300;
  var KINDS = { error: "خطأ", restart: "إعادة تشغيل", net: "الشبكة", feed: "تحديث", "feed-err": "تعذّر التحديث", time: "الوقت", start: "تشغيل", info: "ملاحظة", table: "الجدول", diag: "تشخيص" };
  var mem = null;
  function store() { try { return root.localStorage; } catch (e) { return null; } }
  function list() {
    if (mem) return mem;
    var s = store(); try { mem = JSON.parse((s && s.getItem(KEY)) || "[]"); } catch (e) { mem = []; }
    if (!Array.isArray(mem)) mem = [];
    return mem;
  }
  function save() { var s = store(); try { if (s) s.setItem(KEY, JSON.stringify(mem)); } catch (e) { mem = mem.slice(-100); try { s.setItem(KEY, JSON.stringify(mem)); } catch (e2) {} } }
  function add(kind, msg, now) {
    var l = list(), t = now || Date.now();
    msg = String(msg == null ? "" : msg).slice(0, 300);
    var last = l[l.length - 1];
    // التكرار المتتالي للخطأ نفسه سطر واحد مع العدد (حتى لا يمتلئ السجل)
    if (last && last.k === kind && last.m === msg && t - last.t < 6 * 3600000) { last.n = (last.n || 1) + 1; last.t = t; }
    else l.push({ t: t, k: kind, m: msg });
    if (l.length > MAX) l.splice(0, l.length - MAX);
    save();
  }
  function clear() { mem = []; save(); }
  function pad(n) { return String(n).padStart(2, "0"); }
  function stamp(t) { var d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds()); }
  function text() {
    return list().map(function (e) { return stamp(e.t) + "  [" + (KINDS[e.k] || e.k) + "]  " + e.m + (e.n > 1 ? "  (×" + e.n + ")" : ""); }).join("\n");
  }
  var api = { add: add, list: list, clear: clear, text: text, KINDS: KINDS, stamp: stamp, KEY: KEY, MAX: MAX, _reset: function () { mem = null; } };
  root.ClockLog = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;

  if (typeof document === "undefined" || typeof addEventListener !== "function" || /preview=1/.test(location.search)) return;
  addEventListener("error", function (e) {
    var f = e && e.filename ? String(e.filename).replace(/^.*\//, "") + ":" + e.lineno : "";
    add("error", (e && e.message || "خطأ غير معروف") + (f ? " @ " + f : ""));
  });
  addEventListener("unhandledrejection", function (e) { var r = e && e.reason; add("error", "وعد مرفوض: " + (r && r.message || r || "")); });
  addEventListener("offline", function () { add("net", "انقطعت الشبكة"); });
  addEventListener("online", function () { add("net", "عادت الشبكة"); });
  if (/index\.html|\/$/.test(location.pathname)) {
    var note = null; try { note = JSON.parse(localStorage.getItem("mosqueClock.restartNote") || "null"); } catch (e) {}
    if (note && Date.now() - note.at < 5 * 60000) add("restart", "أُعيد تشغيل الساعة تلقائياً: " + note.reason);
    else add("start", "بدأ تشغيل الساعة" + (root.MC_ANDROID && root.MC_ANDROID.version ? " (تطبيق " + root.MC_ANDROID.version + ")" : ""));
  }
})(typeof window !== "undefined" ? window : globalThis);
