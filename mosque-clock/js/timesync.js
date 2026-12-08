/*
 * دقة الوقت (الإصدار ١٦٫١٠).
 * - المزامنة: في تطبيق أندرويد عبر NTP أصلي (time.google و cloudflare و pool.ntp.org) وإلا HTTPS؛
 *   وفي المتصفح من الخادم (server.js) أو ترويسة Date؛ والشاشة التابعة من الشاشة الرئيسية؛ ومن جوال الإمام عبر الواي فاي.
 *   تعمل عند الفتح وعند عودة الشبكة ثم كل ساعة، وكل دقيقة في أول عشر دقائق إن فشلت.
 * - الفارق يُحفظ ويُحسب على ساعة رتيبة (لا تتأثر بتغيير ساعة الجهاز) في أندرويد.
 * - تعويض الانحراف: يُقاس معدل انحراف ساعة الجهاز من المزامنات ويُصحَّح به بلا إنترنت.
 * - تصحيح مجدول عند منتصف الليل (يومي/أسبوعي/شهري) بقيمة خاصة بكل شاشة، يُوزَّع بسلاسة على عشر دقائق،
 *   وتتقدّم عليه أي مزامنة حديثة. إن ضُبط يُوقَف التعويض التلقائي حتى لا يُحتسب الانحراف مرتين.
 * - ضبط يدوي ±١ ث و ±٠٫١ ث من الإعدادات أو من جوال الإمام.
 * - ClockSync.status() يغذّي أيقونة حالة الوقت وصفحة «حالة الوقت».
 */
(function (root) {
  var KEY = "mosqueClock.time.v2", OLD = "mosqueClock.clockOffset";
  var HOUR = 3600000, DAY = 24 * HOUR;
  var PERIOD = { day: DAY, week: 7 * DAY, month: 30 * DAY };
  var SLEW = 10 * 60000;          // توزيع التصحيح المجدول على عشر دقائق
  var PPM_UNKNOWN = 25e-6;         // انحراف ساعة جهاز رخيص قبل قياسه (≈ ٢ ث/يوم)
  var PPM_KNOWN = 3e-6;            // ما يبقى بعد التعويض المقيس
  var PPM_NIGHTLY = 6e-6;          // بعد تصحيح يدوي مجدول
  var MAX_RATE = 300e-6;

  function create(env) {
    var wall = env.wall, mono = env.mono || null, store = env.store, A = env.android || null;
    var st = load();
    var syncing = false, syncFails = 0, kick = wall(), custom = "", lastAndroidAt = 0, listeners = [];
    var base = mono ? wall() - mono() : null;   // لكشف تغيّر ساعة الجهاز فجأة
    var lastDrift = null;

    function blank() { return { off: 0, wallAt: 0, acc0: null, src: "device", syncAt: 0, pts: [], rate: 0, rateSpan: 0, night: 0, nightly: { sec: 0, period: "day", key: "", slew: null }, lastTrue: 0, manual: 0 }; }
    function load() {
      var s = null;
      try { s = JSON.parse(store.get(KEY) || "null"); } catch (e) {}
      var b = blank();
      if (s && typeof s === "object") { for (var k in b) if (s[k] !== undefined) b[k] = s[k]; b.nightly = Object.assign(blank().nightly, s.nightly || {}); }
      else {
        // ترحيل الفارق القديم (الإصدار ١١–١٦٫٩)
        var o = +store.get(OLD) || 0;
        if (o) { b.off = o; b.wallAt = wall(); b.acc0 = 2500; b.src = "old"; }
      }
      if (!Array.isArray(b.pts)) b.pts = [];
      return b;
    }
    function save() { try { store.set(KEY, JSON.stringify(st)); } catch (e) {} push(); }

    // ——— النموذج: الوقت الصحيح = وقت الجهاز + الفارق + المعدل × المدة + التصحيح المجدول ———
    function useRate() { return !(+st.nightly.sec) && st.rateSpan >= 6 * HOUR; }
    function slewPart(w) {
      var s = st.nightly.slew; if (!s) return 0;
      var f = Math.max(0, Math.min(1, (w - s.w0) / SLEW));
      return s.amount * f;
    }
    function offsetAt(w) {
      if (!st.wallAt) return st.off;
      return st.off + (useRate() ? st.rate * (w - st.wallAt) : 0) + st.night + slewPart(w);
    }
    function now() { var w = wall(); return w + offsetAt(w); }
    function acc() {
      if (st.acc0 == null) return null;
      var dt = Math.abs(wall() - (st.wallAt || wall()));
      var ppm = +st.nightly.sec ? PPM_NIGHTLY : useRate() ? PPM_KNOWN : PPM_UNKNOWN;
      return st.acc0 + ppm * dt;
    }

    // نقطة ارتكاز جديدة تحفظ الوقت الحالي كما هو (قبل تعديل يدوي أو تغيير الإعدادات)
    function rebase() {
      var w = wall(), o = offsetAt(w), a = acc();
      if (st.nightly.slew) st.nightly.slew = null;
      st.off = o; st.wallAt = w; st.night = 0; if (a != null) st.acc0 = a;
    }

    function fitRate() {
      var p = st.pts.filter(function (x) { return x.a <= 1500; });
      st.rate = 0; st.rateSpan = 0;
      if (p.length < 2) return;
      var span = p[p.length - 1].w - p[0].w;
      if (span < 6 * HOUR) return;
      // مربعات صغرى موزونة بالدقة
      var sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0, x0 = p[0].w;
      p.forEach(function (q) { var wt = 1 / Math.pow(Math.max(q.a, 20), 2), x = (q.w - x0) / DAY; sw += wt; sx += wt * x; sy += wt * q.o; sxx += wt * x * x; sxy += wt * x * q.o; });
      var den = sw * sxx - sx * sx; if (!den) return;
      var slope = (sw * sxy - sx * sy) / den / DAY; // ملّي ثانية لكل ملّي ثانية
      if (Math.abs(slope) > MAX_RATE) return;     // قياس غير معقول: لا نعوّض به
      st.rate = slope; st.rateSpan = span;
    }

    /** قياس جديد: o = الوقت الصحيح − وقت الجهاز عند w، بدقة a (ملّي ثانية) */
    function apply(o, a, src, w) {
      w = w || wall();
      if (!isFinite(o) || !isFinite(a)) return false;
      if (a <= 1500) {
        st.pts.push({ w: w, o: Math.round(o), a: Math.round(a) });
        st.pts = st.pts.filter(function (q) { return w - q.w < 60 * DAY; }).slice(-24);
        fitRate();
      }
      var cur = acc(), fresh = cur == null || a <= cur + 50 || src !== "master" && /^master/.test(st.src);
      if (fresh) {
        st.off = o; st.wallAt = w; st.acc0 = a; st.src = src; st.night = 0; st.nightly.slew = null; st.manual = 0;
        st.syncAt = w + o;
      }
      st.lastTrue = Math.max(st.lastTrue || 0, w + o);
      syncFails = 0;
      save(); report(o, src);
      return fresh;
    }

    function adjust(ms) {
      ms = Math.round(+ms || 0); if (!ms) return;
      rebase();
      st.off += ms; st.manual = (st.manual || 0) + ms;
      st.acc0 = Math.max(st.acc0 == null ? 0 : st.acc0, 1000); // ضبط بالعين: ±١ ث تقريباً
      if (!/manual$/.test(st.src)) st.src = (st.src === "device" ? "" : st.src + "+") + "manual";
      st.wallAt = wall(); st.syncAt = st.syncAt || 0;
      save();
      log("ضُبط الوقت يدوياً " + (ms > 0 ? "+" : "") + (ms / 1000).toFixed(1) + " ث");
    }

    // ——— التصحيح المجدول عند منتصف الليل ———
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    function periodKey(t, period) {
      var d = new Date(t);
      if (period === "month") return d.getFullYear() + "-" + pad(d.getMonth() + 1);
      if (period === "week") { // يبدأ الأسبوع ليلة الجمعة (منتصف ليل الخميس)
        var back = (d.getDay() - 5 + 7) % 7, f = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
        return f.getFullYear() + "-" + pad(f.getMonth() + 1) + "-" + pad(f.getDate()) + "w";
      }
      return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
    }
    function periodsBetween(a, b, period) {
      var pa = a.replace("w", "").split("-").map(Number), pb = b.replace("w", "").split("-").map(Number);
      if (period === "month") return (pb[0] - pa[0]) * 12 + (pb[1] - pa[1]);
      var da = Date.UTC(pa[0], pa[1] - 1, pa[2]), db = Date.UTC(pb[0], pb[1] - 1, pb[2]);
      return Math.round((db - da) / DAY / (period === "week" ? 7 : 1));
    }
    function nightly() {
      var n = st.nightly, w = wall(), sec = +n.sec || 0, changed = false;
      if (n.slew && w - n.slew.w0 >= SLEW) { st.night += n.slew.amount; n.slew = null; changed = true; }
      if (!sec) { if (n.key) { n.key = ""; changed = true; } return changed; }
      var k = periodKey(w + offsetAt(w), n.period);
      if (!n.key) { n.key = k; return true; }
      if (k === n.key) return changed;
      var count = Math.max(1, Math.min(62, periodsBetween(n.key, k, n.period) || 1));
      n.key = k;
      // أي مزامنة حديثة (خلال الفترة) تتقدّم على التصحيح المجدول
      var recent = st.syncAt && st.src !== "device" && !/manual$/.test(st.src) && (w + offsetAt(w)) - st.syncAt < (PERIOD[n.period] || DAY);
      if (recent) { log("تخطّي التصحيح المجدول: مزامنة حديثة"); return true; }
      if (!st.wallAt) { st.wallAt = w; st.acc0 = st.acc0 == null ? null : st.acc0; }
      n.slew = { w0: w, amount: Math.round(sec * 1000 * count) };
      log("تصحيح مجدول " + (sec > 0 ? "+" : "") + (sec * count).toFixed(1) + " ث يُوزَّع على عشر دقائق");
      return true;
    }
    function setNightly(sec, period) {
      rebase();
      sec = Math.round((+sec || 0) * 10) / 10; sec = Math.max(-60, Math.min(60, sec));
      st.nightly = { sec: sec, period: PERIOD[period] ? period : "day", key: "", slew: null };
      save();
    }
    /** المقدار المقترح لكل فترة من الانحراف المقيس (ث) أو null */
    function suggest(period) {
      if (st.rateSpan < 6 * HOUR) return null;
      return Math.round(st.rate * (PERIOD[period || st.nightly.period] || DAY) / 100) / 10;
    }

    // ——— المزامنة ———
    function measure(url, parse) {
      var t0 = wall();
      return root.fetch(url, { cache: "no-store", method: parse ? "GET" : "HEAD" }).then(function (r) {
        var t1 = wall();
        return Promise.resolve(parse ? r.json() : null).then(function (j) {
          var server = parse ? j.now : Date.parse(r.headers.get("date"));
          if (!server || isNaN(server)) throw new Error("no time");
          var rtt = t1 - t0;
          return { offset: server + rtt / 2 - t1, rtt: rtt, w: t1, acc: rtt / 2 + (!parse ? 600 : j.acc != null && +j.acc < 0 ? 4000 : 30 + (+j.acc || 0)), j: j };
        });
      });
    }
    function androidRead() {
      if (!A || typeof A.timeSync !== "function") return false;
      var j = null; try { j = JSON.parse(A.timeSync() || "null"); } catch (e) {}
      if (!j) return true;
      syncing = !!j.running;
      if (j.at && j.at !== lastAndroidAt) {
        lastAndroidAt = j.at;
        var w = wall() - (+j.age || 0); // لحظة القياس بوقت الجهاز
        apply(+j.offset, +j.acc || (+j.rtt / 2 + 25), j.kind === "ntp" ? "ntp:" + j.server : "https:" + j.server, w);
      }
      return true;
    }
    function sync() {
      if (A && typeof A.timeSyncNow === "function") {
        try { A.timeSyncNow(); } catch (e) {}
        syncing = true;
        [4000, 9000, 16000].forEach(function (d) { env.later(androidRead, d); });
        if (!custom) return;
      }
      if (!root.fetch) return;
      if (custom) {
        syncing = true;
        measure(custom, true).then(function (m) { syncing = false; apply(m.offset, m.acc, "master", m.w); })
          .catch(function () { syncing = false; syncFails++; });
        return;
      }
      if (!env.http) return;
      syncing = true;
      measure("api/time", true).then(function (m) { m.src = "server"; return m; })
        .catch(function () { return measure(env.path() + "?t=" + wall(), false).then(function (m) { m.src = "http"; return m; }); })
        .then(function (m) { syncing = false; apply(m.offset, m.acc, m.src, m.w); })
        .catch(function () { syncing = false; syncFails++; });
    }
    // جدول المزامنة: كل دقيقة في أول عشر دقائق (بعد الفتح أو عودة الشبكة) ما لم تنجح، ثم كل ساعة
    var nextAt = 0;
    function schedule() {
      var w = wall(), fresh = st.syncAt && st.src !== "device" && !/manual$/.test(st.src) && w + offsetAt(w) - st.syncAt < 55 * 60000 && st.src !== "old";
      if (w < nextAt) return;
      if (fresh && w - kick > 15000) { nextAt = w + 10 * 60000; return; }
      nextAt = w + (w - kick < 10 * 60000 ? 60000 : HOUR);
      sync();
    }
    function online() { kick = wall(); nextAt = 0; schedule(); }

    // أحداث من الجوال (عبر التطبيق): مزامنة بوقت الجوال أو ضبط يدوي
    function events() {
      if (!A || typeof A.timeEvents !== "function") return;
      var list = null; try { list = JSON.parse(A.timeEvents() || "[]"); } catch (e) {}
      (list || []).forEach(function (e) {
        if (e.type === "phone") { apply(+e.offset, Math.max(300, +e.rtt / 2 + 250), "phone", +e.at || wall()); log("مزامنة الوقت من جوال الإمام"); }
        else if (e.type === "adjust") adjust(+e.delta);
      });
    }

    // تغيّر ساعة الجهاز فجأة (مزامنة النظام أو تعديل يدوي): الساعة الرتيبة تحفظ الوقت الصحيح
    function jumps() {
      if (!mono) return;
      var b = wall() - mono(), J = b - base;
      if (Math.abs(J) <= 1500) return;
      base = b;
      st.off -= J; if (st.wallAt) st.wallAt += J;
      if (st.nightly.slew) st.nightly.slew.w0 += J;
      st.pts.forEach(function (q) { q.w += J; q.o -= J; });
      save();
      log("تغيّرت ساعة الجهاز " + (J > 0 ? "للأمام " : "للخلف ") + Math.round(Math.abs(J) / 1000) + " ث • حُفظ الوقت الصحيح");
      online();
    }

    // ——— الحالة للأيقونة والإعدادات ———
    function status() {
      var w = wall(), a = acc(), t = w + offsetAt(w), since = st.syncAt ? t - st.syncAt : null;
      var device = st.acc0 == null || st.src === "device";
      var wrong = st.lastTrue && t < st.lastTrue - 60000;
      var level = wrong ? "red" : device ? "gray" : syncing ? "yellow" : a > 3000 || since == null || since > DAY ? "yellow" : "green";
      return {
        level: level, syncing: syncing, acc: a, offset: offsetAt(w), source: st.src, lastSync: st.syncAt || null, since: since,
        rate: st.rateSpan >= 6 * HOUR ? st.rate : null, rateSpan: st.rateSpan, autoComp: useRate(), manual: st.manual || 0,
        nightly: { sec: +st.nightly.sec || 0, period: st.nightly.period, slewing: !!st.nightly.slew },
        suggest: suggest(), wrong: !!wrong, points: st.pts.length
      };
    }
    function push() {
      if (A && typeof A.setTimeState === "function") {
        var s = status();
        try { A.setTimeState(JSON.stringify({ offset: Math.round(s.offset), acc: s.acc == null ? -1 : Math.round(s.acc), src: s.source, level: s.level })); } catch (e) {}
      }
      listeners.forEach(function (f) { try { f(); } catch (e) {} });
    }
    function log(t) { if (root.ClockLog) try { ClockLog.add("time", t); } catch (e) {} }
    function report(o, src) {
      var H = root.ClockHealth; if (!H) return;
      var abs = Math.abs(o);
      if (abs < 60000) { H.set("drift", ""); return; } // الأيقونة تكفي للفروق الصغيرة
      var ar = function (x) { return String(x).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; }); };
      H.set("drift", "ساعة الجهاز " + (o > 0 ? "متأخرة " : "متقدمة ") + ar(Math.round(abs / 60000)) + " دقيقة • صُحّح العرض تلقائياً", "warn");
      lastDrift = { offset: o, src: src };
    }

    function step() {
      jumps(); events(); androidRead();
      if (nightly()) save();
      schedule();
      push();
    }
    function reload() { st = load(); push(); }

    return {
      now: now, sync: function () { kick = wall(); nextAt = 0; schedule(); }, status: status, adjust: adjust, apply: apply,
      setNightly: setNightly, suggest: suggest, step: step, online: online, reload: reload, periodKey: periodKey,
      info: function () { var s = status(); return { offset: s.offset, lastSync: s.lastSync, source: s.source, drift: lastDrift ? lastDrift.offset : null, acc: s.acc, level: s.level }; },
      setSource: function (url) { url = url || ""; if (url === custom) return; custom = url; online(); },
      onChange: function (f) { listeners.push(f); },
      resetModel: function () { var n = st.nightly; st = blank(); st.nightly = n; save(); },
      _state: function () { return st; }
    };
  }

  root.ClockTimeModel = create;
  if (typeof window === "undefined" || root !== window) return;

  var A = window.AndroidClock && typeof AndroidClock.timeSync === "function" ? AndroidClock : null;
  var mono = A && typeof A.elapsed === "function" ? function () { return +A.elapsed(); } : null;
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var api = create({
    wall: function () { return Date.now(); }, mono: mono, store: store, android: A,
    http: /^https?:$/.test(location.protocol), path: function () { return location.pathname; },
    later: function (f, d) { setTimeout(f, d); }
  });
  window.ClockSync = api;
  window.addEventListener("storage", function (e) { if (e.key === KEY) api.reload(); });
  window.addEventListener("online", api.online);
  setTimeout(function () { api.online(); }, 1500);
  setInterval(api.step, 5000);
})(typeof window !== "undefined" ? window : this);
