/*
 * الإصدار ١٦٫١٠: أيقونة حالة الوقت — نقطة خافتة دائماً في الزاوية.
 * أخضر: متزامن (الدقة المقدّرة ≤ ٣ ث وآخر مزامنة خلال ٢٤ ساعة) • أصفر: جارٍ المزامنة أو الدقة أسوأ أو مرّ أكثر من يوم
 * رمادي: وقت الجهاز (لم يُزامَن قط) • أحمر: وقت الجهاز غير منطقي.
 * تكبر قليلاً عند المشكلة فقط، وتُخفى من الإعدادات (timeBadge)، وأصغر في شاشة المحتوى.
 */
(function (root) {
  var AR = "٠١٢٣٤٥٦٧٨٩";
  function ar(s) { return String(s).replace(/[0-9]/g, function (d) { return AR[d]; }).replace(".", "٫"); }
  /** نص الدقة: ±٠٫٢ث أو ±٣ث أو ±٢د */
  function accText(a) {
    if (a == null || !isFinite(a)) return "";
    if (a >= 60000) return "±" + ar(Math.round(a / 60000)) + "د";
    if (a < 950) return "±" + ar((Math.max(a, 50) / 1000).toFixed(1)) + "ث";
    return "±" + ar(Math.round(a / 1000)) + "ث";
  }
  function count(n, one, two, few, many) {
    if (n === 1) return one; if (n === 2) return two;
    return ar(n) + " " + (n <= 10 ? few : many || one);
  }
  function ago(ms) {
    if (ms == null) return "";
    var m = Math.round(ms / 60000);
    if (m < 2) return "الآن";
    if (m < 60) return "قبل " + count(m, "دقيقة", "دقيقتين", "دقائق");
    var h = Math.round(m / 60); if (h < 48) return "قبل " + count(h, "ساعة", "ساعتين", "ساعات");
    return "قبل " + count(Math.round(h / 24), "يوم", "يومين", "أيام", "يوماً");
  }
  var SRC = { ntp: "الإنترنت (NTP)", https: "الإنترنت (HTTPS)", server: "الخادم", http: "الخادم", master: "الشاشة الرئيسية", phone: "جوال الإمام", manual: "ضبط يدوي", old: "فارق محفوظ", device: "ساعة الجهاز" };
  function srcName(s) { s = String(s || "device"); var parts = s.split("+").map(function (p) { return SRC[p.split(":")[0]] || p; }); return parts.join(" ثم "); }
  /** نص الأيقونة القصير وعنوانها التفصيلي */
  function describe(s) {
    var t;
    if (s.level === "red") t = "وقت الجهاز غير صحيح";
    else if (s.level === "gray") t = "وقت الجهاز";
    else if (s.syncing) t = "جارٍ المزامنة";
    else t = accText(s.acc);
    if (s.level === "yellow" && !s.syncing && s.since != null && s.since > 864e5) t = accText(s.acc) + " • آخر مزامنة " + ago(s.since);
    var title = "الوقت: " + srcName(s.source) + (s.lastSync ? " • آخر مزامنة " + ago(s.since) : "") + (s.acc != null ? " • الدقة " + accText(s.acc) : "") +
      (Math.abs(s.offset) >= 100 ? " • الفارق عن ساعة الجهاز " + ar((s.offset / 1000).toFixed(1)) + " ث" : "");
    return { text: t, title: title };
  }

  root.ClockTimeBadge = { accText: accText, ago: ago, describe: describe, srcName: srcName };
  if (typeof document === "undefined" || !document.body || !root.ClockSync || !ClockSync.status || !document.getElementById("board")) return;
  if (/[?&](preview|shot)=/.test(location.search) && !/[?&]badge=1/.test(location.search)) return;

  var el = document.createElement("div");
  el.id = "tsBadge"; el.className = "ts-badge"; el.setAttribute("aria-hidden", "true");
  el.innerHTML = '<i></i><span></span>';
  document.body.appendChild(el);
  var S = root.ClockConfig ? ClockConfig.load() : {};
  setInterval(function () { S = root.ClockConfig ? ClockConfig.load() : {}; }, 60000);
  function render() {
    el.hidden = S.timeBadge === false;
    var s = ClockSync.status(), d = describe(s);
    el.dataset.level = s.level;
    el.classList.toggle("problem", s.level !== "green");
    el.lastChild.textContent = d.text;
    el.title = d.title;
  }
  ClockSync.onChange(render);
  render();
  setInterval(render, 30000);
})(typeof window !== "undefined" ? window : this);
