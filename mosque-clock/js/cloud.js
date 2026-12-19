/*
 * الإصدار ١٧: الربط بلوحة التحكم المركزية (عدة مساجد من جوال المسؤول).
 *
 * - الشاشة تولّد أول مرة معرّفاً وسراً عشوائيين (يبقيان في الجهاز)، وتطلب من الخادم رمز ربط من ٦ أرقام يظهر في
 *   الإعدادات ← «التحكم عن بُعد». يكتبه المسؤول في اللوحة فتُربط الشاشة بمسجدها.
 * - الأجهزة نادراً ما تتصل بالإنترنت: كل أمر يُحفظ في الخادم حتى أول اتصال، فتسحبه الشاشة وتنفّذه وتُبلّغ النتيجة
 *   (نُفِّذ أو فشل) في الاتصال نفسه. كل اتصال يرسل أيضاً حالة الشاشة ودقة وقتها.
 * - الأوامر: announce و remove_announcement و settings و brightness و time_sync و time_adjust و screen و update_app و reload.
 * - لا شيء هنا يعطّل الساعة: بلا إنترنت أو بلا إعداد للخادم تعمل الشاشة كما كانت تماماً.
 * الدوال الصافية (announce و unannounce و settingsFrom و activeAnns) تعمل في Node للاختبار.
 */
(function (root) {
  var K = { id: "mosqueClock.cloud.id", secret: "mosqueClock.cloud.secret", state: "mosqueClock.cloud.state", acks: "mosqueClock.cloud.acks", done: "mosqueClock.cloud.done", ann: "mosqueClock.cloud.ann" };
  var KINDS = ["info", "alert", "dua", "lesson", "condolence", "obituary", "urgent", "hadith"];
  // مفاتيح لا تُقبل من اللوحة: خاصة بكل شاشة أو أسرار، ويمكن تغييرها من الشاشة نفسها فقط
  var BLOCK = ["cloudOff", "alertUrl"];

  function isObj(v) { return v && typeof v === "object" && !Array.isArray(v); }
  function str(v, n) { return String(v == null ? "" : v).slice(0, n || 2000); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function dayStr(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }

  /** إضافة إعلان أو تحديثه (بالمعرّف) في قائمة إعلانات اللوحة */
  function announce(list, p, cmdId) {
    var a = isObj(p && p.ann) ? p.ann : p;
    if (!isObj(a) || !(str(a.text).trim() || str(a.title).trim())) throw new Error("الإعلان فارغ");
    var o = {
      id: "cloud-" + str(a.id || cmdId, 60), title: str(a.title, 200), text: str(a.text, 2000),
      kind: KINDS.indexOf(a.kind) >= 0 ? a.kind : "info", urgent: !!a.urgent || a.kind === "urgent",
      priority: Math.max(1, Math.min(3, Math.round(+a.priority || 1))),
      show: /^(auto|ticker|screen|both)$/.test(a.show || "") ? a.show : "auto", enabled: a.enabled !== false, source: "cloud"
    };
    ["from", "to"].forEach(function (k) { if (/^\d{4}-\d{2}-\d{2}$/.test(a[k] || "")) o[k] = a[k]; });
    ["timeFrom", "timeTo"].forEach(function (k) { if (/^\d{1,2}:\d{2}$/.test(a[k] || "")) o[k] = a[k]; });
    if (Array.isArray(a.days)) o.days = a.days.map(Number).filter(function (x) { return x >= 0 && x <= 6; });
    var out = (list || []).filter(function (x) { return x && x.id !== o.id; });
    out.push(o);
    return out.slice(-60);
  }
  /** حذف إعلان من اللوحة (أو كلها) */
  function unannounce(list, p) {
    if (p && p.all) return [];
    var id = str(p && p.id, 70); if (id && id.indexOf("cloud-") !== 0) id = "cloud-" + id;
    return (list || []).filter(function (x) { return x && x.id !== id; });
  }
  /** تنظيف: إعلانات انتهى تاريخها تُحذف من الجهاز */
  function activeAnns(list, now) {
    var today = dayStr(now || new Date());
    return (list || []).filter(function (a) { return a && (!a.to || a.to >= today); });
  }
  /** الإعدادات الجديدة من أمر settings أو brightness (يُدمج فوق الحالية، ومفاتيح الشاشة لا تتغيّر) */
  function settingsFrom(S, kind, p, Feed, merge, defaults) {
    var patch = isObj(p && p.patch) ? p.patch : isObj(p) ? p : null;
    if (!patch) throw new Error("لا توجد إعدادات في الأمر");
    if (kind === "brightness") {
      var b = {};
      if ("autoBright" in patch) b.autoBright = !!patch.autoBright;
      if ("nightDim" in patch) b.nightDim = Math.max(0, Math.min(0.7, +patch.nightDim || 0));
      if ("restDim" in patch) b.restDim = Math.max(0.2, Math.min(1, +patch.restDim || 0.55));
      if ("dimDuringPrayer" in patch) b.dimDuringPrayer = !!patch.dimDuringPrayer;
      patch = b;
    }
    var clean = {};
    Object.keys(patch).forEach(function (k) { if (BLOCK.indexOf(k) < 0) clean[k] = patch[k]; });
    clean = Feed.cleanSettings(clean);
    if (!Object.keys(clean).length) throw new Error("لا توجد إعدادات مقبولة في الأمر");
    return Feed.applyTo(S, { kind: "feed", settings: clean }, merge, defaults);
  }

  var api = { announce: announce, unannounce: unannounce, activeAnns: activeAnns, settingsFrom: settingsFrom, KEYS: K, BLOCK: BLOCK };
  root.ClockCloud = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document === "undefined" || !root.fetch) return;

  // ——— التشغيل في المتصفح ———
  var CFG = root.MC_CLOUD || {};
  var isClock = /(^|\/)(index\.html)?$/.test(location.pathname) && !/preview=1|[?&]sim=/.test(location.search);
  function rd(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function wr(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function S() { return root.ClockConfig ? ClockConfig.load() : {}; }
  function log(t) { if (root.ClockLog) try { ClockLog.add("cloud", t); } catch (e) {} }
  function enabled() { return !!(CFG.url && CFG.key) && S().cloudOff !== true; }

  function hex(n) {
    var a = new Uint8Array(n);
    if (root.crypto && crypto.getRandomValues) crypto.getRandomValues(a); else for (var i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256);
    return Array.prototype.map.call(a, function (b) { return (b < 16 ? "0" : "") + b.toString(16); }).join("");
  }
  function identity() {
    var id = rd(K.id, null), sec = rd(K.secret, null);
    if (!id || !sec) {
      var h = hex(16);
      id = h.slice(0, 8) + "-" + h.slice(8, 12) + "-4" + h.slice(13, 16) + "-" + "89ab"[parseInt(h[16], 16) & 3] + h.slice(17, 20) + "-" + h.slice(20, 32);
      sec = hex(24); wr(K.id, id); wr(K.secret, sec);
    }
    return { id: id, secret: sec };
  }
  function shownNow() { return root.ClockSync && ClockSync.now ? +ClockSync.now() : Date.now(); }
  function info() {
    var s = S(), v = null, t = null;
    try { v = root.AndroidClock && AndroidClock.appVersion ? JSON.parse(AndroidClock.appVersion()) : null; } catch (e) {}
    try { t = root.ClockSync && ClockSync.status ? ClockSync.status() : null; } catch (e) {}
    return {
      version: v && v.name ? String(v.name) : "web", app: v && v.flavor || (root.MC_EMBEDDED ? "android" : "web"),
      mosqueName: s.mosqueName || "", screenName: s.screenName || "", city: s.cityName || "",
      orientation: innerWidth >= innerHeight ? "landscape" : "portrait", screen: screen.width + "x" + screen.height,
      timeLevel: t ? t.level : "", timeSource: t ? t.source : "", timeAcc: t && t.acc != null ? Math.round(t.acc) : null, lastTimeSync: t ? t.lastSync : null,
      cloudAnns: (rd(K.ann, []) || []).length,
      // الإصدار ١٧٫٨: نظام أندرويد وطريقة التحديث، ليُعرف من اللوحة هل يتحدث الجهاز بصمت ويعود وحده
      android: v && v.sdk ? String(v.release || "") + " (API " + v.sdk + ")" : "", device: v && v.model ? String(v.model).slice(0, 60) : "",
      updateMode: v && v.updateMode || "", canReopen: v && v.canReopen != null ? !!v.canReopen : null,
      // الإصدار ١٨: آخر إصدار وصل من ملف المواقيت المنشور وملفات المحتوى
      pub: root.ClockPub && ClockPub.report ? ClockPub.report() : null
    };
  }
  function rpc(name, body, ms) {
    var ctl = root.AbortController ? new AbortController() : null, t = ctl && setTimeout(function () { ctl.abort(); }, ms || 20000);
    return fetch(CFG.url.replace(/\/$/, "") + "/rest/v1/rpc/mc_" + name, {
      method: "POST", cache: "no-store", signal: ctl ? ctl.signal : undefined,
      headers: { "Content-Type": "application/json", apikey: CFG.key, Authorization: "Bearer " + CFG.key },
      body: JSON.stringify(body)
    }).then(function (r) {
      if (t) clearTimeout(t);
      return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok) throw new Error((j && j.message) || ("الخادم أجاب " + r.status));
        return j;
      });
    });
  }

  function applyCloudAnns() {
    var l = activeAnns(rd(K.ann, []));
    wr(K.ann, l);
    if (root.ClockAnnouncements && ClockAnnouncements.setCloud) ClockAnnouncements.setCloud(l);
  }
  function saveSettings(n) {
    ClockConfig.save(n);
    if (root.ClockApp) ClockApp.setSettings(n);
    if (root.ClockFeed && ClockFeed.publish) try { ClockFeed.publish(); } catch (e) {} // الشاشات التابعة ولوحة الإمام تأخذ الجديد
  }
  var after = [];
  // تنفيذ أمر واحد: يرجع وعداً بنص النتيجة، أو يرمي خطأ
  function run(c) {
    var p = isObj(c.payload) ? c.payload : {};
    switch (c.kind) {
      case "announce": wr(K.ann, announce(rd(K.ann, []), p, c.id)); applyCloudAnns(); return "ظهر الإعلان";
      case "remove_announcement": wr(K.ann, unannounce(rd(K.ann, []), p)); applyCloudAnns(); return p.all ? "حُذفت إعلانات اللوحة" : "حُذف الإعلان";
      case "settings": case "brightness":
        saveSettings(settingsFrom(S(), c.kind, p, ClockFeed, ClockConfig.merge, root.CLOCK_DEFAULTS));
        return c.kind === "brightness" ? "طُبّق السطوع" : "طُبّقت الإعدادات";
      case "time_sync":
        if (!root.ClockSync) throw new Error("ضبط الوقت غير متاح");
        ClockSync.sync(); return "بدأ ضبط الوقت من الإنترنت";
      case "time_adjust":
        var sec = +p.seconds;
        if (!isFinite(sec) || !sec || Math.abs(sec) > 3600) throw new Error("مقدار التصحيح غير صحيح (حتى ساعة)");
        ClockSync.adjust(sec * 1000); return "صُحّح الوقت " + (sec > 0 ? "+" : "") + sec + " ث";
      case "screen":
        var A = root.ClockApp; if (!A) throw new Error("الشاشة غير جاهزة");
        if (p.mode === "rest") { A.previewRest(Math.max(10, Math.min(3600, +p.seconds || 60))); return "شاشة السكون"; }
        if (p.mode === "wake") { A.wakeRest(); return "أُوقظت الشاشة"; }
        if (p.mode === "iqama") { A.previewIqama(); return "معاينة شاشة الإقامة"; }
        throw new Error("نوع الشاشة غير معروف");
      case "reload": after.push(function () { location.reload(); }); return "ستُعاد تهيئة الشاشة";
      case "update_app":
        if (!root.ClockUpdate || !ClockUpdate.available()) throw new Error("التحديث متاح في تطبيق أندرويد فقط");
        return ClockUpdate.check(str(p.url, 500)).then(function (r) {
          if (!r.ok) throw new Error(r.msg);
          if (!r.newer) return r.msg;
          ClockUpdate.install(r.info.apk);
          return "بدأ تنزيل الإصدار " + r.info.version;
        });
    }
    throw new Error("أمر غير معروف: " + c.kind);
  }

  var busy = false, rtt = 300, fails = 0, lastTry = 0, listeners = [];
  function state() { return rd(K.state, {}); }
  function setState(o) { var s = state(); Object.keys(o).forEach(function (k) { s[k] = o[k]; }); wr(K.state, s); listeners.forEach(function (f) { try { f(s); } catch (e) {} }); return s; }

  // اتصال واحد بالخادم. execute=false في صفحة الإعدادات: يعرض الرمز والحالة ولا ينفّذ الأوامر
  function sync(execute, round) {
    if (!enabled()) return Promise.resolve(null);
    if (busy && !round) return Promise.resolve(null);
    busy = true; lastTry = Date.now();
    var me = identity(), acks = rd(K.acks, []), t0 = Date.now();
    return rpc("device_sync", {
      p_id: me.id, p_secret: me.secret, p_info: info(), p_acks: acks,
      p_client_ms: Math.round(shownNow() + rtt / 2), p_device_ms: Math.round(Date.now() + rtt / 2)
    }).then(function (j) {
      rtt = Math.min(5000, Date.now() - t0); fails = 0;
      if (acks.length) { var left = rd(K.acks, []).filter(function (a) { return !acks.some(function (b) { return b.id === a.id; }); }); wr(K.acks, left); }
      var st = setState({ ok: Date.now(), err: "", paired: !!j.paired, code: j.pairCode || "", mosque: j.mosque || "", label: j.label || "", serverDelta: j.serverMs ? Math.round(j.serverMs - (t0 + rtt / 2)) : null });
      if (!execute || !j.paired || !Array.isArray(j.commands) || !j.commands.length) return st;
      var done = rd(K.done, []);
      // تنفيذ بالترتيب، وأمر نُفِّذ من قبل (انقطع الاتصال قبل التبليغ) لا يُنفّذ مرتين
      var chain = Promise.resolve(), newAcks = [];
      j.commands.forEach(function (c) {
        chain = chain.then(function () {
          if (done.indexOf(c.id) >= 0) { newAcks.push({ id: c.id, ok: true, msg: "نُفِّذ سابقاً" }); return; }
          return Promise.resolve().then(function () { return run(c); }).then(function (msg) {
            newAcks.push({ id: c.id, ok: true, msg: String(msg || "تم") }); log("نُفِّذ أمر من اللوحة: " + c.kind);
          }, function (e) {
            newAcks.push({ id: c.id, ok: false, msg: String(e && e.message || e) }); log("فشل أمر من اللوحة: " + c.kind + " • " + (e && e.message));
          }).then(function () { done.push(c.id); wr(K.done, done.slice(-300)); });
        });
      });
      return chain.then(function () {
        wr(K.acks, rd(K.acks, []).concat(newAcks).slice(-200));
        if (root.ClockHealth && newAcks.length) { ClockHealth.set("cloud", "⟳ وصل من لوحة التحكم: " + newAcks.length + " أمر", "ok"); setTimeout(function () { ClockHealth.set("cloud", ""); }, 60000); }
        // تبليغ النتائج فوراً في الاتصال نفسه (وقد تكون في الطابور أوامر أخرى)
        if ((round || 0) < 3) return sync(true, (round || 0) + 1);
        return st;
      }).then(function (r) { var f = after; after = []; f.forEach(function (fn) { setTimeout(fn, 1500); }); return r; });
    }).catch(function (e) {
      fails++;
      setState({ err: (e && e.name === "AbortError") ? "انتهت مهلة الاتصال" : (e && e.message) || "لا اتصال", errAt: Date.now() });
      return null;
    }).then(function (r) { busy = false; return r; }, function (e) { busy = false; throw e; });
  }

  function reset() { [K.id, K.secret, K.state, K.acks, K.done].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} }); }
  api.sync = sync; api.state = state; api.identity = identity; api.enabled = enabled; api.reset = reset;
  api.onChange = function (f) { listeners.push(f); };
  api.configured = function () { return !!(CFG.url && CFG.key); };

  if (!isClock) return;
  // الإعلانات المحفوظة تعمل دون إنترنت
  if (root.ClockAnnouncements) applyCloudAnns();
  // كل دقيقتين ما دام الإنترنت متاحاً، وفوراً عند عودته؛ ومع الفشل المتكرر يتباعد حتى ١٠ دقائق
  function due() {
    if (navigator.onLine === false) return;
    var gap = Math.min(10, 2 * Math.pow(2, Math.max(0, fails - 1))) * 60000;
    if (Date.now() - lastTry >= gap) sync(true);
  }
  setTimeout(function () { sync(true); }, 8000);
  setInterval(due, 30000);
  addEventListener("online", function () { fails = 0; setTimeout(function () { sync(true); }, 3000); });
  setInterval(applyCloudAnns, 3600000); // حذف المنتهي
})(typeof window !== "undefined" ? window : this);
