/*
 * الإصدار ١٤: دوال صافية بلا واجهة (تعمل في Node للاختبار):
 * - اللغات: العربية (الافتراضية) والإنجليزية والأردية لنصوص شاشة الساعة وصفحة الجدول الشهري.
 * - فترة الصلاة الحالية للخلفيات المعمارية: فجر أزرق، ظهر ذهبي، عصر كهرماني، مغرب برتقالي، عشاء داكن.
 * - تقويم المناسبات: رمضان والعيدان وعرفة وعاشوراء ورأس السنة والأيام البيض والاثنين والخميس، مع عدّ الأيام.
 * - سنن الجمعة في مواضعها، ومؤقت الخطبة.
 * - العدّ التنازلي لكل صلاة (الأذان ثم الإقامة) والفاصل بينهما.
 * - صفوف الجدول الشهري ونصه للمشاركة.
 * - الفحص الذاتي اليومي.
 * - القوالب الجاهزة الكاملة.
 */
(function (root) {
  // ——— اللغات ———
  var NAMES = {
    ar: { fajr: "الفجر", sunrise: "الشروق", dhuhr: "الظهر", jumuah: "الجمعة", asr: "العصر", maghrib: "المغرب", isha: "العشاء" },
    en: { fajr: "Fajr", sunrise: "Sunrise", dhuhr: "Dhuhr", jumuah: "Jumu’ah", asr: "Asr", maghrib: "Maghrib", isha: "Isha" },
    ur: { fajr: "فجر", sunrise: "طلوعِ آفتاب", dhuhr: "ظہر", jumuah: "جمعہ", asr: "عصر", maghrib: "مغرب", isha: "عشاء" }
  };
  var STR = {
    ar: {
      next: "الصلاة القادمة", nextTomorrow: "الصلاة القادمة (غداً)", upcoming: "القادم", adhan: "الأذان", iqama: "الإقامة", khutba: "الخطبة",
      tomorrow: "غداً", imsak: "الإمساك", am: "ص", pm: "م", hijriSuffix: " هـ", gregSuffix: " م",
      adhanNow: "حان الآن موعد أذان", prayerOf: "صلاة {n}", iqamaIn: "الإقامة لصلاة {n} بعد", prayerOn: "الصلاة قائمة",
      khutbaPrayer: "الخطبة والصلاة", adhkarAfter: "أذكار بعد الصلاة", inT: "بعد {t}", min: "د", hr: "س", phoneOff: "فضلاً أغلق الهاتف",
      ann: "إعلان", anns: "إعلانات", urgent: "عاجل", gap: "بين الأذان والإقامة {m} دقيقة", afterPrayer: "بعد صلاة {n}",
      khutbaSince: "الخطبة منذ {t}", khutbaLeft: "متبقٍ من الخطبة {t}", khutbaOver: "تجاوزت الخطبة {t}", khutbaSoon: "تبدأ الخطبة بعد {t}",
      occTitle: "تقويم المناسبات", today: "اليوم", days: "{d} يوماً", day1: "غداً", now: "الآن", fridaySunnah: "سنن الجمعة",
      monthTitle: "مواقيت الصلاة لشهر {m}", rows: "اليوم", nextPrayerIn: "{n} بعد {t}"
    },
    en: {
      next: "Next prayer", nextTomorrow: "Next prayer (tomorrow)", upcoming: "Next", adhan: "Adhan", iqama: "Iqamah", khutba: "Khutbah",
      tomorrow: "Tomorrow", imsak: "Imsak", am: "AM", pm: "PM", hijriSuffix: " AH", gregSuffix: "",
      adhanNow: "It is now time for the Adhan of", prayerOf: "{n} prayer", iqamaIn: "Iqamah for {n} in", prayerOn: "Prayer in progress",
      khutbaPrayer: "Khutbah and prayer", adhkarAfter: "Adhkar after prayer", inT: "in {t}", min: "min", hr: "h", phoneOff: "Please switch off your phone",
      ann: "Notice", anns: "Notices", urgent: "Urgent", gap: "{m} min between Adhan and Iqamah", afterPrayer: "After {n}",
      khutbaSince: "Khutbah: {t}", khutbaLeft: "Khutbah time left {t}", khutbaOver: "Khutbah over by {t}", khutbaSoon: "Khutbah starts in {t}",
      occTitle: "Upcoming occasions", today: "Today", days: "in {d} days", day1: "Tomorrow", now: "Now", fridaySunnah: "Friday sunnah",
      monthTitle: "Prayer times for {m}", rows: "Day", nextPrayerIn: "{n} in {t}"
    },
    ur: {
      next: "اگلی نماز", nextTomorrow: "اگلی نماز (کل)", upcoming: "اگلا", adhan: "اذان", iqama: "اقامت", khutba: "خطبہ",
      tomorrow: "کل", imsak: "امساک", am: "AM", pm: "PM", hijriSuffix: " ھ", gregSuffix: " ء",
      adhanNow: "اب اذان کا وقت ہے", prayerOf: "نمازِ {n}", iqamaIn: "{n} کی اقامت میں باقی", prayerOn: "نماز جاری ہے",
      khutbaPrayer: "خطبہ اور نماز", adhkarAfter: "نماز کے بعد کے اذکار", inT: "{t} باقی", min: "منٹ", hr: "گھنٹے", phoneOff: "براہِ کرم موبائل فون بند کر دیں",
      ann: "اعلان", anns: "اعلانات", urgent: "فوری", gap: "اذان اور اقامت میں {m} منٹ", afterPrayer: "نمازِ {n} کے بعد",
      khutbaSince: "خطبہ: {t}", khutbaLeft: "خطبے کا باقی وقت {t}", khutbaOver: "خطبہ {t} زیادہ", khutbaSoon: "خطبہ {t} میں شروع",
      occTitle: "آنے والے مواقع", today: "آج", days: "{d} دن باقی", day1: "کل", now: "ابھی", fridaySunnah: "جمعہ کی سنتیں",
      monthTitle: "اوقاتِ نماز: {m}", rows: "دن", nextPrayerIn: "{n} میں {t}"
    }
  };
  var LOCALE = { ar: "ar", en: "en-GB", ur: "ur-PK" };
  function lang(l) { return STR[l] ? l : "ar"; }
  function t(key, l, args) {
    var s = (STR[lang(l)][key] != null ? STR[lang(l)][key] : STR.ar[key]);
    if (s == null) return key;
    if (args) Object.keys(args).forEach(function (k) { s = s.split("{" + k + "}").join(args[k]); });
    return s;
  }
  function names(l) { return NAMES[lang(l)]; }
  var DIG = { ar: "٠١٢٣٤٥٦٧٨٩", ur: "۰۱۲۳۴۵۶۷۸۹" };
  /** الأرقام حسب اللغة: الإنجليزية لاتينية دائماً، والعربية مشرقية والأردية فارسية إن اختيرت الأرقام العربية */
  function digits(str, l, arabicDigits) {
    str = String(str); l = lang(l);
    if (l === "en" || !arabicDigits) return str;
    var set = DIG[l] || DIG.ar;
    return str.replace(/[0-9]/g, function (d) { return set[d]; });
  }

  // ——— فترة الصلاة للخلفيات المعمارية ———
  var PERIODS = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  /** nowMin و t بالدقائق. الفجر حتى نصف ساعة بعد الشروق، ثم الظهر حتى العصر، ثم العصر حتى ٢٠ دقيقة قبل المغرب، ثم المغرب حتى العشاء */
  function prayerPeriod(nowMin, tt) {
    if (!tt) return "isha";
    if (nowMin >= tt.fajr && nowMin < tt.sunrise + 30) return "fajr";
    if (nowMin >= tt.sunrise + 30 && nowMin < tt.asr) return "dhuhr";
    if (nowMin >= tt.asr && nowMin < tt.maghrib - 20) return "asr";
    if (nowMin >= tt.maghrib - 20 && nowMin < tt.isha) return "maghrib";
    return "isha";
  }

  // ——— تقويم المناسبات ———
  var OCC = {
    ramadan: { ar: "رمضان", en: "Ramadan", ur: "رمضان" },
    ramadanDay: { ar: "اليوم {d} من رمضان", en: "Ramadan, day {d}", ur: "رمضان کا {d}واں دن" },
    eidFitr: { ar: "عيد الفطر", en: "Eid al-Fitr", ur: "عید الفطر" },
    arafah: { ar: "يوم عرفة", en: "Day of Arafah", ur: "یومِ عرفہ" },
    eidAdha: { ar: "عيد الأضحى", en: "Eid al-Adha", ur: "عید الاضحیٰ" },
    dhulhijjah: { ar: "العشر من ذي الحجة", en: "First ten days of Dhul-Hijjah", ur: "ذوالحجہ کا پہلا عشرہ" },
    newYear: { ar: "رأس السنة الهجرية", en: "Islamic New Year", ur: "اسلامی نیا سال" },
    ashura: { ar: "عاشوراء", en: "Ashura", ur: "عاشورہ" },
    white: { ar: "الأيام البيض", en: "White days (13–15)", ur: "ایامِ بیض" },
    mon: { ar: "صيام الاثنين", en: "Monday fast", ur: "پیر کا روزہ" },
    thu: { ar: "صيام الخميس", en: "Thursday fast", ur: "جمعرات کا روزہ" },
    shawwal: { ar: "ست من شوال", en: "Six days of Shawwal", ur: "شوال کے چھ روزے" }
  };
  function occName(id, l) { return (OCC[id] && (OCC[id][lang(l)] || OCC[id].ar)) || id; }
  function addDays(date, n) { var x = new Date(date.getFullYear(), date.getMonth(), date.getDate() + n, 12); return x; }
  function isEidDay(h) { return (h.m === 10 && h.d === 1) || (h.m === 12 && h.d >= 10 && h.d <= 13); }
  /**
   * المناسبات القادمة مرتبة بالأقرب. H(date, offset) تُرجع {d,m,y} الهجري.
   * كل عنصر: { id, name, days (٠ = اليوم), date, hijri, fast (يوم صيام مستحب) }
   */
  function occasions(date, opts) {
    opts = opts || {};
    var H = opts.hijri || (root.ClockSeasons && root.ClockSeasons.hijri), off = opts.hijriAnchors ? { hijriOffset: opts.hijriOffset, hijriAnchors: opts.hijriAnchors } : (opts.hijriOffset || 0), l = opts.lang;
    if (!H) return [];
    var max = opts.maxDays || 400, out = [], seen = {};
    function add(id, i, d, h, fast) { if (seen[id]) return; seen[id] = 1; out.push({ id: id, name: occName(id, l), days: i, date: d, hijri: h, fast: !!fast }); }
    var h0 = H(addDays(date, 0), off);
    if (h0 && h0.m === 9) out.push({ id: "ramadanDay", name: occName("ramadanDay", l).replace("{d}", h0.d), days: 0, date: addDays(date, 0), hijri: h0, now: true });
    for (var i = 0; i <= max; i++) {
      var d = addDays(date, i), h = H(d, off);
      if (!h) continue;
      var wd = d.getDay();
      if (h.m === 9 && h.d === 1) add("ramadan", i, d, h);
      if (h.m === 10 && h.d === 1) add("eidFitr", i, d, h);
      if (h.m === 10 && h.d === 2 && !seen.shawwal) add("shawwal", i, d, h, true);
      if (h.m === 12 && h.d === 1) add("dhulhijjah", i, d, h);
      if (h.m === 12 && h.d === 9) add("arafah", i, d, h, true);
      if (h.m === 12 && h.d === 10) add("eidAdha", i, d, h);
      if (h.m === 1 && h.d === 1) add("newYear", i, d, h);
      if (h.m === 1 && h.d === 10) add("ashura", i, d, h, true);
      if (h.m !== 9 && h.d >= 13 && h.d <= 15 && !(h.m === 12 && h.d === 13)) add("white", i, d, h, true);
      if (h.m !== 9 && !isEidDay(h) && wd === 1) add("mon", i, d, h, true);
      if (h.m !== 9 && !isEidDay(h) && wd === 4) add("thu", i, d, h, true);
      if (seen.ramadan && seen.eidFitr && seen.eidAdha && seen.newYear && seen.ashura && seen.white && seen.mon && seen.thu && seen.arafah && seen.dhulhijjah && seen.shawwal) break;
    }
    out.sort(function (a, b) { return a.days - b.days || (a.now ? -1 : 0); });
    return out;
  }
  /** «بعد كذا يوماً» بالعربية الصحيحة */
  function daysText(n, l, dg) {
    l = lang(l); dg = dg || function (x) { return String(x); };
    if (n === 0) return t("today", l);
    if (n === 1) return t("day1", l);
    if (l === "ar") return "بعد " + (n === 2 ? "يومين" : n <= 10 ? dg(n) + " أيام" : dg(n) + " يوماً");
    return t("days", l, { d: dg(n) });
  }

  // ——— سنن الجمعة في مواضعها ———
  var SUNNAH = {
    kahf: { ar: "سورة الكهف: «من قرأ سورة الكهف يوم الجمعة أضاء له من النور ما بين الجمعتين»", en: "Recite Surat al-Kahf: it is a light between the two Fridays", ur: "سورۂ کہف کی تلاوت: دو جمعوں کے درمیان نور" },
    salawat: { ar: "أكثروا من الصلاة على النبي ﷺ ليلة الجمعة ويومها", en: "Send abundant salawat upon the Prophet ﷺ on Friday", ur: "جمعہ کے دن نبی ﷺ پر کثرت سے درود بھیجیں" },
    ghusl: { ar: "من سنن الجمعة: الغسل والطيب ولبس أحسن الثياب والتبكير إليها", en: "Friday sunnah: ghusl, perfume, best clothes and coming early", ur: "جمعہ کی سنتیں: غسل، خوشبو، اچھے کپڑے اور جلدی آنا" },
    early: { ar: "«من راح في الساعة الأولى فكأنما قرّب بدنة»، فبكّروا إلى الجمعة", en: "Come early: the first to arrive is like one who offers a camel", ur: "جلدی آئیں: پہلی گھڑی میں آنے والا گویا اونٹ کی قربانی کرنے والا" },
    listen: { ar: "إذا قلت لصاحبك أنصت والإمام يخطب فقد لغوت، فأنصتوا للخطبة", en: "Listen silently to the khutbah", ur: "خطبہ خاموشی سے سنیں" },
    hour: { ar: "في الجمعة ساعة إجابة، تُرجى آخر ساعة بعد العصر، فأكثروا من الدعاء", en: "The hour of answered prayer is hoped for in the last hour after Asr", ur: "جمعہ کی قبولیت کی گھڑی عصر کے بعد آخری ساعت میں متوقع ہے" }
  };
  /**
   * التذكيرات المناسبة الآن. wd = يوم الأسبوع (٤ الخميس، ٥ الجمعة)، nowMin بالدقائق، tt أوقات اليوم.
   * الخميس بعد المغرب: الكهف والصلاة على النبي. الجمعة من الفجر حتى الأذان: الغسل والتبكير والكهف والصلاة على النبي.
   * قبيل الخطبة بنصف ساعة: الإنصات. بعد العصر حتى المغرب: ساعة الإجابة والكهف.
   */
  function fridaySunnah(wd, nowMin, tt, l, jumuahMin) {
    if (!tt) return [];
    var ids = [], j = jumuahMin || tt.dhuhr;
    if (wd === 4 && nowMin >= tt.maghrib) ids = ["kahf", "salawat"];
    else if (wd === 5) {
      if (nowMin < tt.fajr) ids = ["kahf", "salawat"];
      else if (nowMin < j - 30) ids = ["ghusl", "early", "kahf", "salawat"];
      else if (nowMin < j) ids = ["listen", "salawat"];
      else if (nowMin < tt.asr) ids = ["kahf", "salawat"];
      else if (nowMin < tt.maghrib) ids = ["hour", "kahf", "salawat"];
    }
    return ids.map(function (id) { return { id: id, text: SUNNAH[id][lang(l)] || SUNNAH[id].ar }; });
  }
  /**
   * مؤقت الخطبة. ns الآن بالثواني، A أذان الجمعة بالثواني، startAfter دقائق من الأذان حتى بداية الخطبة، limit دقائق الخطبة (٠ = عدّ تصاعدي)
   * يُرجع { phase: before|on|over, sec } أو null
   */
  function khutbah(ns, A, startAfter, limit) {
    var s0 = A + Math.max(0, +startAfter || 0) * 60;
    if (ns < A) return null;
    if (ns < s0) return { phase: "before", sec: s0 - ns };
    var el = ns - s0, lim = Math.max(0, +limit || 0) * 60;
    if (!lim) return { phase: "on", sec: el, up: true };
    return el <= lim ? { phase: "on", sec: lim - el } : { phase: "over", sec: el - lim };
  }

  // ——— العدّ التنازلي لكل صلاة ———
  /**
   * row = صف الجدول {A, I} بالثواني، ns الآن. يُرجع:
   *  { kind: "adhan", left } قبل الأذان | { kind: "iqama", left } بين الأذان والإقامة | null بعد الإقامة
   *  gap = الفاصل بين الأذان والإقامة بالدقائق
   */
  function countdown(ns, row) {
    if (!row) return null;
    var gap = Math.max(0, Math.round((row.I - row.A) / 60));
    if (ns < row.A) return { kind: "adhan", left: row.A - ns, gap: gap };
    if (ns < row.I) return { kind: "iqama", left: row.I - ns, gap: gap };
    return { kind: "", left: 0, gap: gap };
  }
  /** مدة مختصرة للبطاقات: «٢:١٥» للساعات أو «١٢ د» للدقائق (تقريب للأعلى) */
  function shortDur(sec, l, dg) {
    dg = dg || function (x) { return String(x); };
    var m = Math.ceil(sec / 60);
    if (m >= 60) return dg(Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0"));
    return dg(m) + " " + t("min", l);
  }

  // ——— الجدول الشهري ———
  /**
   * صفوف شهر كامل: [{ date, wd, hijri, times:{fajr..isha}, iqama:{fajr..isha}, friday }]
   * PT = PrayerTimes ، SCH = ClockSchedule ، H = دالة الهجري
   */
  function monthRows(year, month, S, PT, SCH, H) {
    var out = [];
    for (var d = 1; d <= 31; d++) {
      var date = new Date(year, month, d, 12);
      if (date.getMonth() !== month) break;
      var fri = date.getDay() === 5;
      var tt = SCH.applyJumuah(PT.forDate(date, S), fri, S);
      var wk = SCH.needsWeek(S) ? SCH.weekMax(date, function (x) { return PT.forDate(x, S); }) : null;
      var sch = SCH.build(tt, fri, S, wk), iq = {};
      sch.forEach(function (r) { iq[r.base] = r.I > r.A ? r.iqamaMin : null; });
      out.push({ date: date, day: d, wd: date.getDay(), hijri: H ? H(date, S) : null, friday: fri, source: tt.source,
        times: { fajr: tt.fajr, sunrise: tt.sunrise, dhuhr: tt.dhuhr, asr: tt.asr, maghrib: tt.maghrib, isha: tt.isha }, iqama: iq });
    }
    return out;
  }
  function hhmm(m, h24) {
    m = ((Math.round(m) % 1440) + 1440) % 1440;
    var h = Math.floor(m / 60), mm = String(m % 60).padStart(2, "0");
    return h24 ? String(h).padStart(2, "0") + ":" + mm : (h % 12 || 12) + ":" + mm;
  }
  /** نص للمشاركة عبر واتساب: سطر لكل يوم (الفجر الشروق الظهر العصر المغرب العشاء) */
  function monthText(rows, opts) {
    opts = opts || {};
    var l = lang(opts.lang), n = names(l), dg = function (x) { return digits(x, l, opts.arabicDigits); };
    var keys = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];
    var head = (opts.title || "") + (opts.mosque ? "\n" + opts.mosque : "") + "\n" + t("rows", l) + " | " + keys.map(function (k) { return n[k]; }).join(" | ");
    var body = rows.map(function (r) {
      return dg(r.day) + (r.friday ? " ★" : "") + " | " + keys.map(function (k) { return dg(hhmm(r.times[k], opts.use24h)); }).join(" | ");
    }).join("\n");
    return head + "\n" + body;
  }

  // ——— الفحص الذاتي اليومي ———
  /**
   * c: { now (ms), year, lastTick (ms), offsetMs, lastSync (ms), times (أوقات اليوم بالدقائق), tableToday (bool|null),
   *      tableDaysLeft, feedUrl, feedOk (ms), feedEvery (دقائق), follower (bool), masterFails, storageOk, errors24h }
   * يُرجع { ok, items: [{ id, ok, level: ok|warn|bad, msg }] }
   */
  /**
   * الإصدار ١٥: هل المنطقة الزمنية للجهاز تطابق إعداد الساعة؟ deviceOffsetMin = -new Date().getTimezoneOffset()
   * صناديق التلفاز الرخيصة تأتي كثيراً على غرينتش، فتعرض الشاشة وقتاً متأخراً ٤ ساعات ويأتي الأذان في غير وقته.
   */
  function tzCheck(deviceOffsetMin, settingTz) {
    var dev = +deviceOffsetMin, set = +settingTz;
    if (!isFinite(dev) || !isFinite(set)) return { ok: true, dev: dev, set: set, msg: "" };
    var ok = Math.abs(dev - set * 60) < 1;
    function gmt(min) { var sg = min < 0 ? "−" : "+", a = Math.abs(min), h = Math.floor(a / 60), m = a % 60; return "GMT" + sg + h + (m ? ":" + String(m).padStart(2, "0") : ""); }
    return { ok: ok, dev: dev, set: set, msg: ok ? "المنطقة الزمنية للجهاز مطابقة (" + gmt(dev) + ")" :
      "المنطقة الزمنية للجهاز " + gmt(dev) + " لا تطابق إعداد الساعة " + gmt(set * 60) + ": الوقت والأذان قد يظهران في غير وقتهما. اضبط المنطقة الزمنية في إعدادات الجهاز على مسقط (GMT+4)" };
  }
  function selfCheck(c) {
    var items = [];
    function add(id, good, level, msg) { items.push({ id: id, ok: !!good, level: good ? "ok" : level, msg: msg }); }
    var now = c.now || Date.now();
    add("tick", c.lastTick && now - c.lastTick < 10000, "bad", c.lastTick && now - c.lastTick < 10000 ? "الساعة تعمل" : "الساعة متوقفة عن التحديث");
    if (c.tzDevice != null) { var tz = tzCheck(c.tzDevice, c.tzSetting); add("tz", tz.ok, "bad", tz.msg); }
    add("year", (c.year || 0) >= 2025, "bad", (c.year || 0) >= 2025 ? "تاريخ الجهاز مضبوط" : "تاريخ الجهاز غير مضبوط");
    var off = Math.abs(+c.offsetMs || 0);
    add("drift", off < 30000, off < 120000 ? "warn" : "bad", off < 30000 ? "فرق الوقت عن التوقيت الدقيق " + Math.round(off / 1000) + " ث" : "اختلّ الوقت: فرق " + Math.round(off / 1000) + " ثانية عن التوقيت الدقيق");
    if (c.lastSync != null) add("sync", c.lastSync && now - c.lastSync < 26 * 3600000, "warn", c.lastSync && now - c.lastSync < 26 * 3600000 ? "مزامنة الوقت حديثة" : "لم يُزامَن الوقت منذ أكثر من يوم");
    var tt = c.times, order = tt && tt.fajr < tt.sunrise && tt.sunrise < tt.dhuhr && tt.dhuhr < tt.asr && tt.asr < tt.maghrib && tt.maghrib < tt.isha;
    add("times", !!order, "bad", order ? "مواقيت اليوم سليمة" : "مواقيت اليوم غير منطقية، راجع الموقع وطريقة الحساب");
    if (c.tableToday === false) add("table", false, "warn", "الجدول الرسمي لا يشمل اليوم، تُستخدم الحسابات");
    else if (c.tableDaysLeft != null && c.tableDaysLeft <= 14) add("table", false, "warn", "الجدول الرسمي ينتهي بعد " + c.tableDaysLeft + " يوماً");
    if (c.feedUrl) { var fe = Math.max(5, +c.feedEvery || 30) * 60000 * 6; add("feed", c.feedOk && now - c.feedOk < fe, "warn", c.feedOk && now - c.feedOk < fe ? "ملف التحديث يصل" : "تعذّر الوصول إلى ملف التحديث منذ مدة"); }
    if (c.follower) add("master", !(c.masterFails >= 3), "warn", c.masterFails >= 3 ? "الشاشة الرئيسية لا تجيب" : "الشاشة الرئيسية متصلة");
    add("storage", c.storageOk !== false, "bad", c.storageOk !== false ? "الحفظ في الجهاز يعمل" : "تعذّر الحفظ في ذاكرة الجهاز");
    if (c.errors24h != null) add("errors", c.errors24h < 50, "warn", c.errors24h < 50 ? "الأخطاء قليلة (" + c.errors24h + ")" : "أخطاء كثيرة في آخر يوم (" + c.errors24h + ")");
    var bad = items.filter(function (x) { return !x.ok; });
    return { ok: !bad.length, worst: bad.some(function (x) { return x.level === "bad"; }) ? "bad" : bad.length ? "warn" : "ok", items: items, problems: bad };
  }
  /** هل حان موعد الفحص اليومي؟ at = "HH:MM" ، lastDay = مفتاح آخر يوم فُحص فيه */
  function checkDue(date, at, lastDay) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(at || "03:30")) || [0, 3, 30];
    var key = date.getFullYear() + "-" + (date.getMonth() + 1) + "-" + date.getDate();
    var due = date.getHours() * 60 + date.getMinutes() >= (+m[1]) * 60 + (+m[2]);
    return { due: due && lastDay !== key, key: key };
  }

  // ——— القوالب الجاهزة الكاملة (لمسة واحدة) ———
  var TEMPLATES = [
    { id: "classic", name: "كلاسيكي", sw: ["#070b18", "#c9a45c"], values: { layout: "side", background: "auto", theme: "auto", accentColor: "", clockStyle: "digital", clockFont: "kufi", clockColor: "", clockScale: 1, bgDim: 0.35, bgBlur: 0, headFont: "default", bannerStyle: "gold", digitAnim: "slide", archAuto: true, layoutRotateMinutes: 0 } },
    { id: "modern", name: "عصري", sw: ["#0b1a2a", "#ffffff"], values: { layout: "cards", background: "geometry", theme: "night", accentColor: "#8fb8ff", clockStyle: "ring", clockFont: "light", clockColor: "#ffffff", clockScale: 1, bgDim: 0.3, bgBlur: 0, headFont: "reem", bannerStyle: "plain", digitAnim: "slide", archAuto: false, layoutRotateMinutes: 0 } },
    { id: "golden", name: "ذهبي", sw: ["#2a1606", "#efbf5f"], values: { layout: "center", background: "archi", theme: "golden", accentColor: "#efbf5f", clockStyle: "digital", clockFont: "kufi", clockColor: "#f8e3a6", clockScale: 1.05, bgDim: 0.25, bgBlur: 0, headFont: "ruqaa", bannerStyle: "gold", digitAnim: "slide", archAuto: true, layoutRotateMinutes: 0 } },
    { id: "andalus", name: "أخضر أندلسي", sw: ["#062b25", "#d9b562"], values: { layout: "side", background: "arch-andalus", theme: "emerald", accentColor: "#d9b562", clockStyle: "digital", clockFont: "kufi", clockColor: "#f6f1e4", clockScale: 1, bgDim: 0.2, bgBlur: 0, headFont: "ruqaa", bannerStyle: "green", digitAnim: "slide", archAuto: false, layoutRotateMinutes: 0 } },
    { id: "heritage", name: "تراثي", sw: ["#1d140c", "#f8e3a6"], values: { layout: "bar", background: "mashrabiya", theme: "auto", accentColor: "", clockStyle: "analog", clockFont: "kufi", clockColor: "#f8e3a6", clockScale: 1, bgDim: 0.25, bgBlur: 0, headFont: "ruqaa", bannerStyle: "gold", digitAnim: "fade", archAuto: false, layoutRotateMinutes: 0 } },
    { id: "ramadan", name: "رمضاني", sw: ["#141633", "#f8e3a6"], values: { layout: "center", background: "ramadan", theme: "auto", accentColor: "", clockStyle: "digital", clockFont: "naskh", clockColor: "#f8e3a6", clockScale: 1.1, bgDim: 0.2, bgBlur: 0, headFont: "ruqaa", bannerStyle: "gold", digitAnim: "slide", archAuto: false, layoutRotateMinutes: 0 } },
    { id: "showcase", name: "عرض متجدد", sw: ["#121a33", "#e3bd6b"], values: { layout: "side", background: "auto", theme: "auto", accentColor: "", clockStyle: "digital", clockFont: "kufi", clockColor: "", clockScale: 1, bgDim: 0.35, bgBlur: 0, headFont: "default", bannerStyle: "gold", digitAnim: "slide", archAuto: true, layoutRotateMinutes: 10 } }
  ];
  var TEMPLATE_KEYS = ["layout", "background", "theme", "accentColor", "clockStyle", "clockFont", "clockColor", "clockScale", "bgDim", "bgBlur", "headFont", "bannerStyle", "digitAnim", "archAuto", "layoutRotateMinutes"];

  var api = {
    NAMES: NAMES, STR: STR, LOCALE: LOCALE, t: t, names: names, lang: lang, digits: digits, locale: function (l) { return LOCALE[lang(l)]; },
    dir: function (l) { return lang(l) === "en" ? "ltr" : "rtl"; },
    PERIODS: PERIODS, prayerPeriod: prayerPeriod,
    occasions: occasions, tzCheck: tzCheck, occName: occName, daysText: daysText,
    SUNNAH: SUNNAH, fridaySunnah: fridaySunnah, khutbah: khutbah,
    countdown: countdown, shortDur: shortDur,
    monthRows: monthRows, monthText: monthText, hhmm: hhmm,
    selfCheck: selfCheck, checkDue: checkDue,
    TEMPLATES: TEMPLATES, TEMPLATE_KEYS: TEMPLATE_KEYS
  };
  root.ClockV14 = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
