/*
 * الإصدار ١٧٫١: حجم خط صفحة الإعدادات.
 * - على التلفاز تُكبَّر النصوص تلقائياً (تُقرأ من بعيد).
 * - زر «حجم الخط» في الرأس: تلقائي، عادي، كبير، كبير جداً. يُحفظ في هذا الجهاز وحده.
 * - في تطبيق أندرويد: يُحترم تكبير الخط من إعدادات الهاتف هنا فقط (شاشة الساعة تبقى بتصميمها).
 * يضبط المتغير --tz الذي تضربه أحجام الخطوط في الصفحة. يُحمَّل في الرأس بعد android-app.js.
 */
(function () {
  var KEY = "mosqueClock.settingsTextSize";
  var LEVELS = ["auto", "normal", "large", "xlarge"];
  var NAMES = { auto: "تلقائي", normal: "عادي", large: "كبير", xlarge: "كبير جداً" };
  var root = document.documentElement;
  var A = window.MC_ANDROID || {};

  function isTv() {
    return root.classList.contains("tv") || !!A.tv ||
      /Android TV|AFT|BRAVIA|SMART-TV|SmartTV|Tizen|Web0S|webOS|GoogleTV/i.test(navigator.userAgent || "");
  }
  function sysScale() {
    var f = +A.fontScale;
    return f > 1 ? Math.min(f, 1.6) : 1; // تكبير خط الهاتف فقط، ولا نصغّر دون حجم التصميم
  }
  function level() {
    var v = "auto";
    try { v = localStorage.getItem(KEY) || "auto"; } catch (e) {}
    return LEVELS.indexOf(v) < 0 ? "auto" : v;
  }
  function factor(l) {
    if (l === "normal") return 1;
    if (l === "large") return 1.2;
    if (l === "xlarge") return 1.4;
    return isTv() ? 1.3 : sysScale(); // تلقائي
  }
  function apply() {
    var l = level(), f = factor(l);
    // اختيار المستخدم يُضرب في تكبير الهاتف (عدا «عادي» الذي يعيد حجم التصميم)
    if (l === "large" || l === "xlarge") f = Math.min(f * sysScale(), 1.8);
    root.style.setProperty("--tz", String(Math.round(f * 100) / 100));
    root.style.setProperty("--tz-h", String(Math.round(Math.min(f, 1.15) * 100) / 100)); // الرأس والأقسام
    root.classList.toggle("tz-big", f >= 1.25);
    var b = document.getElementById("textSizeBtn");
    if (b) {
      b.textContent = "حجم الخط: " + NAMES[l];
      b.title = "يكبّر نصوص الإعدادات في هذا الجهاز فقط (" + Math.round(f * 100) + "٪)";
    }
  }
  function next() {
    var l = LEVELS[(LEVELS.indexOf(level()) + 1) % LEVELS.length];
    try { localStorage.setItem(KEY, l); } catch (e) {}
    apply();
    try { dispatchEvent(new Event("resize")); } catch (e) {} // يعيد حساب موضع شريط الأقسام
  }
  apply();
  document.addEventListener("DOMContentLoaded", function () {
    var b = document.getElementById("textSizeBtn");
    if (b) b.addEventListener("click", next);
    apply();
  });
  window.SettingsTextSize = { apply: apply, factor: function () { return factor(level()); }, level: level };
})();
