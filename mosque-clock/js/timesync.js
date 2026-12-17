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
 * الإصدار ١٧٫١١ (دقة الوقت بلا إنترنت):
 * - قفزات ساعة الجهاز تُحفظ دائماً (سجل أصلي في أندرويد، أو الساعة الرتيبة المحفوظة)، فلا تضيع إن حدثت
 *   والصفحة مغلقة (إعادة التحميل اليومية أو إعادة تشغيل التطبيق). ضياعها كان يجعل الانحراف المقيس قريباً من الصفر.
 * - بعد إعادة تشغيل قد تكون ساعة الجهاز ضُبطت فيها قبل بدء الساعة: تبدأ «فترة» جديدة، ويُقاس الانحراف
 *   من داخل كل فترة (لكل فترة نقطة بدء خاصة)، فلا تُحسب القفزة المجهولة انحرافاً.
 * - استبعاد القياسات الشاذة، وقياس واحد لكل ساعتين (يحفظ تاريخاً أطول)، والضبط اليدوي يُحتسب قياساً أقل وزناً.
 * - تعويض الانحراف قابل للإيقاف لكل شاشة، وتُعرض قيمته المتراكمة منذ آخر مزامنة.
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
  var STEP_MIN = 500;              // أقل قفزة لساعة الجهاز تُكشف (كانت ١٫٥ ث)
  var BUCKET = 45 * 60000;         // القياسات الأقرب من ٤٥ دقيقة تُدمج (يبقى الأدق)
  var MAX_PTS = 64;
  var MANUAL_ACC = 1000;           // دقة الضبط اليدوي بالعين
  var VER = 2;                     // نسخة النموذج: ١٧٫١١ تبدأ القياس من جديد (القديمة قد تكون أفسدتها قفزة ضائعة)

  function create(env) {
    var wall = env.wall, mono = env.mono || null, store = env.store, A = env.android || null;
    var st = load();
    var syncing = false, syncFails = 0, kick = wall(), custom = "", lastAndroidAt = 0, listeners = [];
    var F = A && typeof A.clockFrame === "function" ? A : null; // سجل القفزات الأصلي (أندرويد ١٧٫١١)
    var lastDrift = null;

    function blank() { return { v: VER, off: 0, wallAt: 0, acc0: null, src: "device", syncAt: 0, pts: [], rate: 0, rateSpan: 0, night: 0, nightly: { sec: 0, period: "day", key: "", slew: null }, lastTrue: 0, manual: 0, seg: 0, segs: 1, compOff: false, fshift: null, fboots: null, base: null, monoAt: null, steps: 0 }; }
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
      if (s && s.v !== VER) { b.v = VER; b.pts = []; b.rate = 0; b.rateSpan = 0; }
      return b;
    }
    function save() { try { store.set(KEY, JSON.stringify(st)); } catch (e) {} push(); }

    // ——— النموذج: الوقت الصحيح = وقت الجهاز + الفارق + المعدل × المدة + التصحيح المجدول ———
    function useRate() { return !st.compOff && !(+st.nightly.sec) && st.rateSpan >= 6 * HOUR; }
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

    // مربعات صغرى موزونة بالدقة، بميل واحد ونقطة بدء خاصة بكل فترة (القفزة المجهولة بين فترتين لا تُحسب انحرافاً)
    function fitSegs(p) {
      var g = {}, keys = [];
      p.forEach(function (q) { var k = "s" + (q.s || 0); if (!g[k]) { g[k] = []; keys.push(k); } g[k].push(q); });
      var sxx = 0, sxy = 0, span = 0, mean = {};
      keys.forEach(function (k) {
        var L = g[k], x0 = L[0].w, sw = 0, sx = 0, sy = 0;
        L.forEach(function (q) { var wt = 1 / Math.pow(Math.max(q.a, 20), 2); sw += wt; sx += wt * (q.w - x0) / DAY; sy += wt * q.o; });
        var xm = sx / sw, ym = sy / sw;
        L.forEach(function (q) { var wt = 1 / Math.pow(Math.max(q.a, 20), 2), dx = (q.w - x0) / DAY - xm; sxx += wt * dx * dx; sxy += wt * dx * (q.o - ym); });
        span += L[L.length - 1].w - x0;
        mean[k] = { x0: x0, xm: xm, ym: ym };
      });
      if (!sxx) return null;
      var slope = sxy / sxx; // ملّي ثانية لكل يوم
      return { rate: slope / DAY, span: span, pred: function (q) { var m = mean["s" + (q.s || 0)]; return m.ym + slope * ((q.w - m.x0) / DAY - m.xm); } };
    }
    function fitRate() {
      var p = st.pts.filter(function (x) { return x.a <= 1500; });
      st.rate = 0; st.rateSpan = 0;
      if (p.length < 2) return;
      var r = fitSegs(p); if (!r) return;
      // استبعاد الشاذ: قياس يبعد عن الخط أكثر من أربعة أضعاف دقته (وثانية على الأقل)
      var keep = p.filter(function (q) { return Math.abs(q.o - r.pred(q)) <= Math.max(1000, 4 * q.a); });
      if (keep.length < p.length) r = keep.length >= 2 ? fitSegs(keep) : null;
      if (!r || r.span < 6 * HOUR) return;
      if (Math.abs(r.rate) > MAX_RATE) return;     // قياس غير معقول: لا نعوّض به
      st.rate = r.rate; st.rateSpan = r.span;
    }
    function addPoint(w, o, a, manual) {
      var q = { w: w, o: Math.round(o), a: Math.round(a), s: st.seg || 0 }, last = st.pts[st.pts.length - 1];
      if (manual) q.m = 1;
      if (last && (last.s || 0) === q.s && Math.abs(w - last.w) < BUCKET) {
        if (q.a <= last.a + 20) st.pts[st.pts.length - 1] = q; // الأدق (أو الأحدث عند التساوي) يبقى
      } else st.pts.push(q);
      st.pts = st.pts.filter(function (x) { return w - x.w < 90 * DAY; });
      // عند الامتلاء يُحذف أكثر القياسات ازدحاماً لا أقدمها، فتبقى بداية كل فترة ونهايتها (المدة الطويلة أدق للانحراف)
      while (st.pts.length > MAX_PTS) {
        var best = -1, gap = Infinity, P = st.pts;
        for (var i = 1; i < P.length - 1; i++) {
          if ((P[i - 1].s || 0) !== (P[i].s || 0) || (P[i + 1].s || 0) !== (P[i].s || 0)) continue;
          if (P[i + 1].w - P[i - 1].w < gap) { gap = P[i + 1].w - P[i - 1].w; best = i; }
        }
        P.splice(best < 0 ? 0 : best, 1);
      }
      var segs = {}; st.pts.forEach(function (x) { segs[x.s || 0] = 1; });
      st.segs = Math.max(1, Object.keys(segs).length);
    }

    /** قياس جديد: o = الوقت الصحيح − وقت الجهاز عند w، بدقة a (ملّي ثانية) */
    function apply(o, a, src, w) {
      frame();
      w = w || wall();
      if (!isFinite(o) || !isFinite(a)) return false;
      var cur = acc(), fresh = cur == null || a <= cur + 50 || src !== "master" && /^master/.test(st.src);
      if (a <= 1500) {
        if (!fresh) rebase(); // تغيّر المعدل لا يحرّك الوقت المعروض
        addPoint(w, o, a);
        fitRate();
      }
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
      st.acc0 = MANUAL_ACC; // ضبط بالعين على ساعة صحيحة: ±١ ث تقريباً
      if (!/manual$/.test(st.src)) st.src = (st.src === "device" ? "" : st.src + "+") + "manual";
      st.wallAt = wall(); st.syncAt = st.syncAt || 0;
      // الإصدار ١٧٫١١: الضبط بالعين قياسٌ أيضاً (وزنه قليل أمام الإنترنت) فيتعلّم الانحراف من يضبط ساعته يدوياً
      addPoint(st.wallAt, st.off, MANUAL_ACC, true); fitRate();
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

    // تغيّر ساعة الجهاز فجأة (مزامنة النظام أو تعديل يدوي): الوقت الصحيح يبقى، وتُنقل القياسات المحفوظة معها.
    // الإصدار ١٧٫١١: يُقارن بقيمة محفوظة، فتُكشف القفزة ولو حدثت والصفحة مغلقة.
    function shiftFrame(J) {
      st.off -= J; if (st.wallAt) st.wallAt += J;
      if (st.nightly.slew) st.nightly.slew.w0 += J;
      st.pts.forEach(function (q) { q.w += J; q.o -= J; });
      st.steps = (st.steps || 0) + 1;
      save();
      log("تغيّرت ساعة الجهاز " + (J > 0 ? "للأمام " : "للخلف ") + (Math.abs(J) / 1000).toFixed(1) + " ث • حُفظ الوقت الصحيح والانحراف المقيس");
      online();
    }
    function newSeg(why) {
      if (!st.pts.length) return;
      st.seg = (st.seg || 0) + 1;
      log(why + " • يُقاس الانحراف من جديد مع حفظ ما سبق");
    }
    var lastMonoSave = 0;
    function frame() {
      if (F) {
        var f = null; try { f = JSON.parse(F.clockFrame() || "null"); } catch (e) {}
        if (f && isFinite(+f.shift)) {
          if (st.fboots == null) { st.fshift = +f.shift; st.fboots = +f.boots; save(); return; }
          var J = +f.shift - st.fshift, boot = +f.boots !== st.fboots;
          st.fshift = +f.shift; st.fboots = +f.boots;
          if (boot && f.unsure) newSeg("أُعيد تشغيل الجهاز وهو متصل بالشبكة (ربما ضُبطت ساعته قبل بدء الساعة)");
          if (J) shiftFrame(J); else if (boot) save();
          return;
        }
      }
      if (!mono) return;
      var m = mono(), b = wall() - m;
      if (st.monoAt == null || m + 2000 < st.monoAt) { // أول تشغيل أو إقلاع جديد
        if (st.monoAt != null) newSeg("أُعيد تشغيل الجهاز");
        st.base = b; st.monoAt = m; lastMonoSave = m; save(); return;
      }
      var J2 = b - st.base;
      if (Math.abs(J2) >= STEP_MIN) { st.base = b; st.monoAt = m; lastMonoSave = m; shiftFrame(J2); return; }
      if (m - lastMonoSave > 10 * 60000) { st.monoAt = m; lastMonoSave = m; save(); }
    }

    function setAutoComp(on) {
      rebase(); st.compOff = !on; save();
      log(on ? "شُغّل تعويض انحراف الساعة" : "أُوقف تعويض انحراف الساعة");
    }

    // ——— الحالة للأيقونة والإعدادات ———
    function status() {
      var w = wall(), a = acc(), t = w + offsetAt(w), since = st.syncAt ? t - st.syncAt : null;
      var device = st.acc0 == null || st.src === "device";
      var wrong = st.lastTrue && t < st.lastTrue - 60000;
      var level = wrong ? "red" : device ? "gray" : syncing ? "yellow" : a > 3000 || since == null || since > DAY ? "yellow" : "green";
      return {
        level: level, syncing: syncing, acc: a, offset: offsetAt(w), source: st.src, lastSync: st.syncAt || null, since: since,
        rate: st.rateSpan >= 6 * HOUR ? st.rate : null, rateSpan: st.rateSpan, autoComp: useRate(), compOff: !!st.compOff, manual: st.manual || 0,
        comp: useRate() && st.wallAt ? st.rate * (w - st.wallAt) : 0, segs: st.segs || 1, steps: st.steps || 0,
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
      frame(); events(); androidRead();
      if (nightly()) save();
      schedule();
      push();
    }
    function reload() { st = load(); push(); }
    frame();

    return {
      now: now, sync: function () { kick = wall(); nextAt = 0; schedule(); }, status: status, adjust: adjust, apply: apply,
      setNightly: setNightly, suggest: suggest, setAutoComp: setAutoComp, step: step, online: online, reload: reload, periodKey: periodKey,
      info: function () { var s = status(); return { offset: s.offset, lastSync: s.lastSync, source: s.source, drift: lastDrift ? lastDrift.offset : null, acc: s.acc, level: s.level }; },
      setSource: function (url) { url = url || ""; if (url === custom) return; custom = url; online(); },
      onChange: function (f) { listeners.push(f); },
      resetModel: function () { var o = st; st = blank(); ["nightly", "compOff", "fshift", "fboots", "base", "monoAt"].forEach(function (k) { st[k] = o[k]; }); save(); },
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
