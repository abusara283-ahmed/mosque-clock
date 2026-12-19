/* دمج الإعدادات الافتراضية مع ما حفظه المستخدم */
(function () {
  var KEY = "mosqueClock.settings.v1";

  function isObj(v) { return v && typeof v === "object" && !Array.isArray(v); }

  function merge(base, over) {
    var out = {};
    Object.keys(base).forEach(function (k) {
      out[k] = isObj(base[k]) ? merge(base[k], {}) : base[k];
    });
    if (!isObj(over)) return out;
    Object.keys(over).forEach(function (k) {
      if (isObj(over[k]) && isObj(out[k])) out[k] = merge(out[k], over[k]);
      else out[k] = over[k];
    });
    return out;
  }

  function readSaved() {
    try { return JSON.parse(localStorage.getItem(KEY) || "{}"); }
    catch (e) { return {}; }
  }

  // الإصدار ٨: «سواد تام أثناء الصلاة» صار خياراً في وضع الخشوع
  function migrate(S) {
    if (S.prayerBlack) { S.khushoo = "black"; S.prayerBlack = false; }
    // الإصدار ١٢: «الهدوء» يرقى مرة واحدة إلى الشاشة السوداء الهادئة (ساعة وتاريخان ومواقيت). من يعيد اختيار «الهدوء» ويحفظ يبقى عليه.
    if (!S.quietV12) { if (S.khushoo === "calm") S.khushoo = "black"; S.quietV12 = true; }
    // الإصدار ١٦: كل التوزيعات القديمة (ومنها الكلاسيكي) تنتقل إلى «قوس السماء»، وباقي الإعدادات كما هي
    if (S.layout !== "arc" && S.layout !== "split") S.layout = "arc"; // الإصدار ١٦٫٥: «المقسوم» توزيع ثانٍ
    return S;
  }

  window.ClockConfig = {
    KEY: KEY,
    load: function () { return migrate(merge(window.CLOCK_DEFAULTS, readSaved())); },
    migrate: migrate,
    save: function (obj) {
      // الإصدار ١٨: نسخة التشغيل قد تحمل قيماً معطّلة مؤقتاً بمفاتيح «المحتوى»؛ تُحفظ القيم الأصلية دائماً
      if (obj && obj.__raw && window.ClockContent && ClockContent.rawForSave) obj = ClockContent.rawForSave(obj);
      try { localStorage.setItem(KEY, JSON.stringify(obj)); return true; }
      catch (e) { return false; }
    },
    reset: function () { try { localStorage.removeItem(KEY); } catch (e) {} },
    merge: merge
  };
})();
