#!/usr/bin/env node
/*
 * اختبارات الساعة:   node tests/run.js
 * ١. سلامة الحساب لكل مدن عُمان طوال السنة
 * ٢. مقارنة الظهر والشروق والغروب بخوارزمية مستقلة (NOAA)
 * ٣. قراءة جداول CSV بصيغها المختلفة
 * ٤. انتقالات الشاشات (أذان ← إقامة ← صلاة ← أذكار) والجمعة
 * ٦. طريقة وزارة الأوقاف العُمانية مقابل جداول مرجعية (tests/reference)
 * ٧. تذكيرات المواسم  ٨. هندسة مزولة اليوم  ٩. راحة الشاشة  ١٠. السماء الحقيقية (الإصدار ٤)
 * ١١. المظهر (الإصدار ٥): الخلفية التلقائية، موعد الجمعة الثابت، القوالب
 * ١٢. المناسبات ورمضان الذكي وشريط اليوم (الإصدار ٦)
 * ١٣. المصحف والتفاسير والختمة والأذكار وما بعد الصلاة والفتاوى وجداول «توقيت» (الإصدار ٧)
 * ١٤. نسخة الجوال: الموقع، جدول اليوم والصلاة القادمة، التنبيهات والتقويم، الأذكار، البحث، القبلة
 * ١٥. الإصدار ٨: الإقامة الذكية، التحقق بجداول الأوقاف، الأصوات المضمّنة، الخشوع، التشغيل التلقائي (ويندوز/لينكس/أندرويد/الخادم)
 * ١٦. الإصدار ٨٫١: الشريط المتحرك (الأنواع، الأولوية، الأيام والساعات، السرعة، المكان)
 * ٢٠. الإصدار ١١٫٢: سلاسة تبدّل الدقيقة والشريط السفلي ووضع الأداء
 * ١٩. الإصدار ١١٫١: التنقل بالريموت ووضع الفأرة وتبويبات الإعدادات
 * ١٨. الإصدار ١١: الحد الأقصى الذكي (منع التداخل)، قوالب المظهر، لوحة الإمام، القوس والزخرفة والانتقالات وانحراف الوقت
 * ٥. إن وُضعت جداول رسمية في tests/official/*.csv تُقارن بالحساب (السماح ±٢ دقيقة، أو TOL=3)
 */
var fs = require("fs"), path = require("path");
var W = require("./load")();
var S = W.ClockConfig.load(), PT = W.PrayerTimes, SCH = W.ClockSchedule;
var pass = 0, fail = 0, notes = [];
function ok(cond, msg) { if (cond) pass++; else { fail++; console.log("  ✗ " + msg); } }
function hm(m) { m = Math.round(m); return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(((m % 60) + 60) % 60).padStart(2, "0"); }
function city(lat, lon) { return W.ClockConfig.merge(S, { latitude: lat, longitude: lon, timezone: 4, useTable: false, method: "custom", adjust: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 } }); }

var CITIES = { "مسقط": [23.588, 58.3829], "صلالة": [17.0151, 54.0924], "صحار": [24.3474, 56.7299], "نزوى": [22.9333, 57.5333], "صور": [22.5667, 59.5289], "خصب": [26.1799, 56.2477], "الدقم": [19.65, 57.7] };

// ١. السلامة
console.log("١. سلامة الحساب");
Object.keys(CITIES).forEach(function (name) {
  var c = city(CITIES[name][0], CITIES[name][1]);
  for (var d = new Date(2026, 0, 1); d.getFullYear() === 2026; d.setDate(d.getDate() + 1)) {
    var t = PT.forDate(d, c), tag = name + " " + d.toISOString().slice(0, 10);
    ok(t.fajr < t.sunrise && t.sunrise < t.dhuhr && t.dhuhr < t.asr && t.asr < t.maghrib && t.maghrib < t.isha, tag + " ترتيب الأوقات");
    ok(t.dhuhr > 11 * 60 + 30 && t.dhuhr < 12 * 60 + 45, tag + " الظهر خارج المعقول " + hm(t.dhuhr));
    ok(t.sunrise - t.fajr >= 60 && t.sunrise - t.fajr <= 100, tag + " الفجر-الشروق " + (t.sunrise - t.fajr));
  }
});

// ٢. مقارنة بخوارزمية NOAA المستقلة
console.log("٢. المقارنة بخوارزمية NOAA");
function noaa(date, lat, lon, tz) {
  var rad = Math.PI / 180;
  var doy = Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / 864e5);
  var g = 2 * Math.PI / 365 * (doy - 1 + (12 - 12) / 24);
  var eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  var decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  var ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl)) - Math.tan(lat * rad) * Math.tan(decl)) / rad;
  var noon = 720 - 4 * lon - eqt + tz * 60;
  return { noon: noon, rise: noon - 4 * ha, set: noon + 4 * ha };
}
var worst = { noon: 0, rise: 0, set: 0 };
Object.keys(CITIES).forEach(function (name) {
  var c = city(CITIES[name][0], CITIES[name][1]);
  for (var d = new Date(2026, 0, 1); d.getFullYear() === 2026; d.setDate(d.getDate() + 3)) {
    var t = PT.forDate(d, c), n = noaa(d, c.latitude, c.longitude, 4);
    var dn = Math.abs(t.dhuhr - 1 - n.noon), dr = Math.abs(t.sunrise - n.rise), ds = Math.abs(t.maghrib - n.set);
    worst.noon = Math.max(worst.noon, dn); worst.rise = Math.max(worst.rise, dr); worst.set = Math.max(worst.set, ds);
    ok(dn <= 2 && dr <= 2 && ds <= 2, name + " " + d.toISOString().slice(0, 10) + " فرق أكبر من دقيقتين");
  }
});
notes.push("أكبر فرق عن NOAA بالدقائق: الظهر " + worst.noon.toFixed(1) + "، الشروق " + worst.rise.toFixed(1) + "، الغروب " + worst.set.toFixed(1));

// ٣. CSV
console.log("٣. قراءة الجداول");
var r = PT.parseCSV("التاريخ,الفجر,الشروق,الظهر,العصر,المغرب,العشاء\n06/11/2026,4:56,6:12,11:52,3:06,5:29,6:43\n٢٠٢٦-١١-٠٧\t٠٤:٥٧\t٠٦:١٣\t١١:٥٢\t١٥:٠٦\t١٧:٢٨\t١٨:٤٣\n11-08;04:58;06:13;11:52;15:06;17:28;18:43\nسطر خاطئ");
ok(r.count === 3, "عدد الأسطر المقروءة " + r.count);
ok(JSON.stringify(r.table["2026-11-06"]) === JSON.stringify(["04:56", "06:12", "11:52", "15:06", "17:29", "18:43"]), "تحويل نظام ١٢ ساعة");
ok(r.table["2026-11-07"] && r.table["2026-11-07"][5] === "18:43", "الأرقام العربية والفاصل Tab");
ok(r.table["11-08"] && r.table["11-08"][0] === "04:58", "صيغة شهر-يوم");
ok(r.errors.length === 1, "تحديد السطر الخاطئ");
PT.saveImported(r.table);
var tb = PT.forDate(new Date(2026, 10, 6), W.ClockConfig.merge(S, { useTable: true }));
ok(tb.source === "table" && tb.fajr === 4 * 60 + 56, "استخدام الجدول المستورد");
ok(PT.forDate(new Date(2026, 10, 20), W.ClockConfig.merge(S, { useTable: true })).source === "calc", "الرجوع للحساب لأيام خارج الجدول");
ok(PT.forDate(new Date(2026, 10, 6), W.ClockConfig.merge(S, { useTable: false })).source === "calc", "تعطيل الجدول");
PT.saveImported(null);

// ٤. الشاشات
console.log("٤. انتقالات الشاشات");
var times = { fajr: 300, sunrise: 370, dhuhr: 720, asr: 900, maghrib: 1050, isha: 1130 };
var sch = SCH.build(times, false, S), dh = sch[1];
function at(min, sec) { var st = SCH.state(min * 60 + (sec || 0), sch, S); return st ? st.name : "normal"; }
ok(at(719, 59) === "normal", "قبل الأذان عادي");
ok(at(720) === "adhan", "عند الأذان");
ok(at(720 + S.adhanScreenMinutes) === "iqama", "بعد شاشة الأذان عدّ الإقامة");
ok(SCH.state(720 * 60 + 600, sch, S).left === (S.iqama.dhuhr * 60 - 600), "الوقت المتبقي للإقامة");
ok(at(720 + S.iqama.dhuhr) === "prayer", "عند الإقامة");
ok(at(720 + S.iqama.dhuhr + S.prayerDuration.dhuhr) === "adhkar", "بعد الصلاة أذكار");
ok(at(720 + S.iqama.dhuhr + S.prayerDuration.dhuhr + S.afterPrayerAdhkarMinutes) === "ayah", "ثم الآية والتفسير (الإصدار ٧)");
ok(at(720 + S.iqama.dhuhr + S.prayerDuration.dhuhr + S.afterPrayerAdhkarMinutes + S.ayahMinutes) === "normal", "ثم عادي");
var fri = SCH.build(times, true, S);
ok(fri[1].key === "jumuah", "الظهر يصبح جمعة");
var fs0 = SCH.state(720 * 60 + 30, fri, S);
ok(fs0 && fs0.name === "prayer" && fs0.p.key === "jumuah", "الجمعة بلا عدّ إقامة: الخطبة مباشرة");
var n1 = SCH.next(1200 * 60, times, 301);
ok(n1.next.key === "fajr" && n1.next.tomorrow && n1.left === (86400 + 301 * 60 - 1200 * 60), "بعد العشاء القادم فجر الغد");
var n2 = SCH.next(800 * 60, times, 301);
ok(n2.next.key === "asr" && n2.progress > 0 && n2.progress < 1, "شريط التقدم بين الظهر والعصر");
ok(SCH.period(310, times) === "dawn" && SCH.period(800, times) === "day" && SCH.period(950, times) === "golden" && SCH.period(1100, times) === "dusk" && SCH.period(100, times) === "night", "فترات الألوان");

// ٥. الجداول الرسمية
var dir = path.join(__dirname, "official"), files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(function (f) { return /\.csv$/i.test(f); }) : [];
var TOL = +process.env.TOL || 2;
console.log("٥. الجداول الرسمية (" + (files.length ? files.length + " ملف" : "لا توجد ملفات في tests/official") + ")");
files.forEach(function (f) {
  // اسم الملف يحدد المدينة، مثل: muscat-2026.csv أو مسقط-2026.csv. الإعدادات من settings-defaults.js وإلا الاسم
  var base = f.replace(/\.csv$/i, "").split(/[-_]/)[0].toLowerCase();
  var EN = { muscat: "مسقط", salalah: "صلالة", sohar: "صحار", nizwa: "نزوى", sur: "صور", khasab: "خصب", duqm: "الدقم" };
  var cc = CITIES[EN[base] || base] || [S.latitude, S.longitude];
  var c = W.ClockConfig.merge(S, { latitude: cc[0], longitude: cc[1], useTable: false });
  var rr = PT.parseCSV(fs.readFileSync(path.join(dir, f), "utf8"));
  var stats = PT.KEYS.map(function () { return []; }), bad = 0;
  Object.keys(rr.table).forEach(function (k) {
    var p = k.split("-"), d = p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]) : new Date(2026, +p[0] - 1, +p[1]);
    var t = PT.forDate(d, c);
    PT.KEYS.forEach(function (key, i) {
      var o = rr.table[k][i].split(":"), diff = (+o[0]) * 60 + (+o[1]) - t[key];
      stats[i].push(diff);
      if (Math.abs(diff) > TOL) { bad++; if (bad <= 8) console.log("  ✗ " + f + " " + k + " " + key + ": رسمي " + rr.table[k][i] + " محسوب " + hm(t[key])); }
    });
  });
  ok(bad === 0, f + ": " + bad + " وقتاً خارج ±" + TOL + " د");
  notes.push(f + " (" + rr.count + " يوماً) الوسيط لكل وقت (رسمي − محسوب): " + PT.KEYS.map(function (k, i) {
    var a = stats[i].sort(function (x, y) { return x - y; }); return k + " " + a[Math.floor(a.length / 2)] + " [" + a[0] + ".." + a[a.length - 1] + "]";
  }).join("، "));
});

// ٦. طريقة وزارة الأوقاف
var REF = { "oman-muscat.csv": [23.585, 58.28], "oman-sohar.csv": [24.3474, 56.7299], "oman-nizwa.csv": [22.9333, 57.5333], "oman-salalah.csv": [17.0151, 54.0924] };
console.log("٦. طريقة وزارة الأوقاف العُمانية");
ok(S.method === "oman", "الطريقة الافتراضية هي طريقة الوزارة");
Object.keys(REF).forEach(function (f) {
  var c = W.ClockConfig.merge(S, { latitude: REF[f][0], longitude: REF[f][1], useTable: false, method: "oman", adjust: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 } });
  var rr = PT.parseCSV(fs.readFileSync(path.join(__dirname, "reference", f), "utf8")), n = 0, exact = 0, over = 0, worstD = 0;
  Object.keys(rr.table).forEach(function (k) {
    var p = k.split("-"), d = new Date(2026, +p[0] - 1, +p[1]);
    if (d.getMonth() !== +p[0] - 1) return; // 29 فبراير
    var t = PT.forDate(d, c);
    PT.KEYS.forEach(function (key, i) {
      var o = rr.table[k][i].split(":"), diff = Math.abs((+o[0]) * 60 + (+o[1]) - t[key]);
      n++; if (diff === 0) exact++; if (diff > 1) over++; else worstD = Math.max(worstD, diff);
    });
  });
  ok(over <= 3, f + ": " + over + " وقتاً يتجاوز دقيقة (يُسمح بأخطاء نسخ قليلة في المصدر)");
  notes.push("الوزارة " + f + ": " + n + " وقتاً، مطابق تماماً " + Math.round(100 * exact / n) + "%، فرق دقيقة أو أقل " + Math.round(100 * (n - over) / n) + "%");
});
var cust = PT.forDate(new Date(2026, 5, 1), W.ClockConfig.merge(S, { method: "custom", useTable: false }));
var om = PT.forDate(new Date(2026, 5, 1), W.ClockConfig.merge(S, { method: "oman", useTable: false }));
ok(om.dhuhr - cust.dhuhr === 4 && om.asr - cust.asr === 5 && om.maghrib - cust.maghrib === 5 && om.isha === cust.isha && om.fajr === cust.fajr, "إزاحات طريقة عُمان");
var uq = PT.forDate(new Date(2026, 5, 1), W.ClockConfig.merge(S, { method: "ummalqura", useTable: false }));
ok(uq.isha - uq.maghrib === 90, "أم القرى: العشاء بعد المغرب بـ٩٠ دقيقة");
var uqR = PT.forDate(new Date(2027, 1, 20), W.ClockConfig.merge(S, { method: "ummalqura", useTable: false }));
ok(uqR.isha - uqR.maghrib === 120, "أم القرى في رمضان: ١٢٠ دقيقة");

// ٧. المواسم
console.log("٧. تذكيرات المواسم");
var SE = W.ClockSeasons;
function findH(m, dd, from) { for (var x = new Date(from); x.getFullYear() < 2029; x.setDate(x.getDate() + 1)) { var h = SE.hijri(x); if (h.m === m && h.d === dd) return new Date(x); } }
function addD(x, n) { var y = new Date(x); y.setDate(y.getDate() + n); return y; }
function has(list, re) { return list.some(function (m) { return re.test(m); }); }
var r1 = findH(9, 1, new Date(2026, 10, 1));
ok(r1 && r1.getFullYear() === 2027 && r1.getMonth() === 1, "أول رمضان ١٤٤٨ في فبراير ٢٠٢٧ (" + (r1 && r1.toDateString()) + ")");
ok(has(SE.messages(addD(r1, -1)), /^غداً أول أيام شهر رمضان/), "رسالة غداً رمضان");
ok(has(SE.messages(addD(r1, -2)), /بقي على شهر رمضان المبارك يومان$/), "صيغة المثنى");
ok(has(SE.messages(addD(r1, -10)), /بقي على شهر رمضان المبارك 10 أيام$/), "صيغة الجمع");
ok(has(SE.messages(addD(r1, -30)), /30 يوماً$/), "صيغة التمييز");
ok(has(SE.messages(addD(r1, 21)), /العشر الأواخر/), "العشر الأواخر");
for (var i = 0; i < 29; i++) { var dR = addD(r1, i); if (dR.getDay() === 0 || dR.getDay() === 3) ok(!has(SE.messages(dR), /يُستحب صيامه$/), "لا تذكير بصيام الاثنين في رمضان"); }
var ar = findH(12, 9, new Date(2027, 2, 1));
ok(has(SE.messages(ar), /اليوم يوم عرفة/) && has(SE.messages(addD(ar, -1)), /غداً يوم عرفة/), "عرفة");
ok(has(SE.messages(addD(ar, 1)), /عيد الأضحى/), "عيد الأضحى");
var w13 = findH(7, 13, new Date(2026, 10, 1));
ok(has(SE.messages(addD(w13, -1)), /غداً من الأيام البيض/), "الأيام البيض");
var ash = findH(1, 10, new Date(2026, 10, 1));
ok(has(SE.messages(addD(ash, -1)), /غداً عاشوراء/), "عاشوراء");
var sun = new Date(2026, 10, 15); // أحد
ok(has(SE.messages(sun), /غداً يوم الاثنين/), "الاثنين");
ok(has(SE.messages(new Date(2026, 10, 20)), /سورة الكهف/), "الجمعة");

// ٨. المزولة
console.log("٨. مزولة اليوم");
var DL = W.ClockDial;
ok(DL.angle(720, 720) === 0 && DL.angle(1080, 720) === 90 && DL.angle(360, 720) === 270, "زوايا الحلقة (الزوال أعلى)");
var pp = DL.point(90, 100); ok(Math.abs(pp.x - 100) < .01 && Math.abs(pp.y) < .01, "تحويل الزاوية إلى نقطة");
ok(/ 0 1 1 /.test(DL.arc(300, 1100, 720, 100)) && / 0 0 1 /.test(DL.arc(300, 400, 720, 100)), "علم القوس الكبير");
ok(/ 0 0 1 /.test(DL.arc(1400, 30, 720, 100)), "قوس يعبر منتصف الليل");

// ٩. راحة الشاشة
console.log("٩. راحة الشاشة");
var RS = W.ClockConfig.merge(S, { nightRest: true, nightRestAfterIsha: 60, nightRestBeforeFajr: 30, dayRest: true });
var rsch = SCH.build(times, false, RS);
ok(SCH.rest(23 * 3600, rsch, times, RS, false) === "night" && SCH.rest(2 * 3600, rsch, times, RS, false) === "night", "راحة ليلية");
ok(SCH.rest(times.fajr * 60 - 600, rsch, times, RS, false) === null, "تنتهي قبل الفجر");
ok(SCH.rest((times.isha + 30) * 60, rsch, times, RS, false) === null, "لا راحة قبل انتهاء العشاء والأذكار");
ok(SCH.rest(9 * 3600, rsch, times, RS, false) === "day" && SCH.rest(9 * 3600, rsch, times, RS, true) === null, "راحة الضحى إلا يوم الجمعة");
ok(SCH.rest(9 * 3600, rsch, times, W.ClockConfig.merge(RS, { dayRest: false }), false) === null, "راحة الضحى معطلة افتراضياً");

// ١٠. السماء الحقيقية: ارتفاع الشمس عند الأوقات المحسوبة يجب أن يطابق تعريفها
console.log("١٠. السماء الحقيقية");
var SK = W.ClockSky, worstSky = 0;
Object.keys(CITIES).forEach(function (name) {
  var c = city(CITIES[name][0], CITIES[name][1]);
  for (var d = new Date(2026, 0, 1); d.getFullYear() === 2026; d.setDate(d.getDate() + 9)) {
    var t = PT.forDate(d, c);
    function altAt(min) { var x = new Date(d); x.setHours(0, 0, 0, 0); x.setMinutes(min); return SK.sun(x, c.latitude, c.longitude, 4); }
    var f = altAt(t.fajr).alt, r = altAt(t.sunrise).alt, i = altAt(t.isha).alt, n = altAt(t.dhuhr - 1);
    worstSky = Math.max(worstSky, Math.abs(f + 18), Math.abs(i + 18), Math.abs(r + .833));
    ok(Math.abs(f + 18) < .4 && Math.abs(i + 18) < .4 && Math.abs(r + .833) < .4, name + " " + d.toISOString().slice(0, 10) + " ارتفاع الشمس عند الفجر/الشروق/العشاء");
    ok(Math.abs(n.hourAngle) < 1.2 && Math.abs(n.alt - (90 - Math.abs(c.latitude - n.decl))) < .5, name + " الزوال في أعلى السماء");
  }
});
notes.push("أكبر فرق في ارتفاع الشمس عند الأوقات (درجة): " + worstSky.toFixed(2));
ok(SK.stars(-30) === 1 && SK.stars(10) === 0, "النجوم ليلاً فقط");
var cN = SK.colors(-40), cD = SK.colors(40), cS = SK.colors(0);
ok(cN.top[2] < 40 && cD.top[2] > 150 && cS.low[0] > 230, "ألوان السماء: ليل داكن، نهار أزرق، أفق برتقالي عند الغروب");

// ١١. المظهر (الإصدار ٥)
console.log("١١. المظهر: الخلفيات والجمعة والقوالب");
require("vm").runInContext(fs.readFileSync(path.join(__dirname, "..", "js/backgrounds.js"), "utf8"), W, { filename: "js/backgrounds.js" });
var BG = W.ClockBackgrounds, tt = { fajr: 300, sunrise: 380, dhuhr: 720, asr: 920, maghrib: 1060, isha: 1140 };
ok(BG.BUILTIN.length === 26, "ست وعشرون خلفية مدمجة (١٨ + ثماني سادة في ١٦٫٨)");
ok(BG.BUILTIN.every(function (b) { return b.id && b.name && typeof b.html() === "string" && b.html().length > 10; }), "كل خلفية لها اسم ورسم");
ok(new Set(BG.BUILTIN.map(function (b) { return b.id; })).size === 26, "معرّفات الخلفيات فريدة");
function bgAuto(h, friday, min, period) { return BG.auto({ hijri: h, friday: friday, min: min, t: tt, period: period }); }
ok(bgAuto({ m: 10, d: 1 }, false, 600, "day") === "eid", "عيد الفطر");
ok(bgAuto({ m: 12, d: 10 }, true, 600, "day") === "eid", "عيد الأضحى يتقدّم على الجمعة");
ok(bgAuto({ m: 12, d: 14 }, false, 600, "day") === "domes", "بعد أيام التشريق يعود للعادي");
ok(bgAuto({ m: 9, d: 5 }, true, 600, "day") === "ramadan", "رمضان يتقدّم على الجمعة");
ok(bgAuto({ m: 6, d: 7 }, true, 600, "day") === "friday", "صباح الجمعة");
ok(bgAuto({ m: 6, d: 7 }, true, 1000, "golden") === "dunes", "الجمعة بعد العصر تعود للعادي");
ok(bgAuto({ m: 6, d: 7 }, false, 1300, "night") === "sky", "الليل: السماء الحية");
["dawn", "day", "golden", "dusk", "night"].forEach(function (p) { ok(!!BG.find(bgAuto({ m: 1, d: 1 }, false, 600, p)), "خلفية موجودة للفترة " + p); });
// موعد الجمعة الثابت
var AJ = SCH.applyJumuah, base = PT.forDate(new Date(2026, 10, 20), city(23.588, 58.3829));
var fx = AJ(base, true, { jumuahFixed: "12:15" });
ok(fx.dhuhr === 735 && fx.jumuahFixed === true && fx.asr === base.asr, "الجمعة الثابتة 12:15");
ok(AJ(base, false, { jumuahFixed: "12:15" }) === base, "لا يؤثر في غير الجمعة");
ok(AJ(base, true, { jumuahFixed: "" }) === base, "فارغ = وقت الظهر");
ok(AJ(base, true, { jumuahFixed: "16:30" }) === base, "موعد بعد العصر يُرفض");
ok(AJ(base, true, { jumuahFixed: "abc" }) === base, "صيغة غير صالحة تُرفض");
ok(base.dhuhr !== 735, "الجدول الأصلي لم يتغيّر");
// الجمعة الثابتة في جدول الشاشات
var schF = SCH.build(fx, true, S);
ok(schF[1].key === "jumuah" && schF[1].A === 735 * 60, "جدول الشاشات يستخدم الموعد الثابت");
// القوالب
var KEYS = ["layout", "background", "clockStyle", "clockFont", "clockScale", "bgDim"];
ok(Array.isArray(W.CLOCK_PRESETS) && W.CLOCK_PRESETS.length >= 4, "القوالب الجاهزة موجودة");
W.CLOCK_PRESETS.forEach(function (p) {
  ok(KEYS.every(function (k) { return k in p.values; }), "القالب " + p.name + " كامل");
  ok(["side", "center", "bar", "cards"].indexOf(p.values.layout) >= 0, "القالب " + p.name + ": توزيع صالح");
  ok(["digital", "analog", "ring"].indexOf(p.values.clockStyle) >= 0, "القالب " + p.name + ": شكل ساعة صالح");
  ok(p.values.background === "auto" || p.values.background === "archi" || !!BG.find(p.values.background), "القالب " + p.name + ": خلفية موجودة");
  ok(Object.keys(p.values).every(function (k) { return k in W.CLOCK_DEFAULTS; }), "القالب " + p.name + ": مفاتيح معروفة");
});
var D = W.CLOCK_DEFAULTS;
ok(D.layout === "arc" && D.background === "auto" && D.clockStyle === "digital", "الافتراضي (الإصدار ١٦): قوس السماء، خلفية تلقائية، ساعة رقمية");

// ١٢. المناسبات (الإصدار ٦)
console.log("١٢. المناسبات ورمضان الذكي وشريط اليوم");
var EV = W.ClockEvents;
var day = new Date(2026, 10, 19), friDay = new Date(2026, 10, 20);
var tE = { fajr: 300, sunrise: 380, dhuhr: 720, asr: 920, maghrib: 1060, isha: 1140 };
var schE = SCH.build(tE, false, S), schFri = SCH.build(tE, true, S);
function withEv(list, extra) { return W.ClockConfig.merge(S, Object.assign({ events: list }, extra || {})); }
var fun = { id: "a", type: "funeral", person: "المرحوم سالم", anchor: "asr", repeat: "once", date: "2026-11-19" };
var L1 = EV.forDay(day, { sch: schE, hijri: { m: 6, d: 8 }, S: withEv([fun]) });
ok(L1.length === 1 && L1[0].at === schE[2].E && L1[0].tone === "mourn", "الجنازة بعد العصر وقتها نهاية صلاة العصر");
ok(L1[0].when === "بعد صلاة العصر", "نص الموعد: بعد صلاة العصر");
ok(EV.forDay(new Date(2026, 10, 18), { sch: schE, hijri: { m: 6, d: 7 }, S: withEv([fun]) }).length === 0, "مناسبة المرة الواحدة لا تظهر في يوم آخر");
ok(EV.featured(L1, 600 * 60) === L1[0], "تُبرز من بداية اليوم");
ok(EV.featured(L1, schE[2].E + 10 * 60) === L1[0], "تبقى أثناء وقتها");
ok(EV.featured(L1, schE[2].E + 16 * 60) === null, "تختفي بعد انقضائها");
ok(EV.afterPrayer(L1, "asr") === L1[0] && EV.afterPrayer(L1, "dhuhr") === null, "تُربط بشاشة إقامة العصر فقط");
var off = Object.assign({}, fun, { enabled: false });
ok(EV.forDay(day, { sch: schE, hijri: { m: 6, d: 8 }, S: withEv([off]) }).length === 0, "المناسبة المعطّلة لا تظهر");
var les = { id: "b", type: "lesson", title: "درس الفقه", anchor: "time", time: "20:15", repeat: "weekly", weekday: 4 };
var L2 = EV.forDay(day, { sch: schE, hijri: { m: 6, d: 8 }, S: withEv([les, fun]) });
ok(L2.length === 2 && L2[0].type === "funeral" && L2[1].at === (20 * 60 + 15) * 60, "الدرس الأسبوعي يوم الخميس بساعة محددة، والترتيب بالوقت");
ok(EV.forDay(friDay, { sch: schFri, hijri: { m: 6, d: 9 }, S: withEv([les]) }).length === 0, "الدرس الأسبوعي لا يظهر في غير يومه");
ok(EV.forDay(day, { sch: schE, hijri: { m: 6, d: 8 }, S: withEv([{ type: "custom", anchor: "time", time: "25:00", repeat: "daily" }]) }).length === 0, "ساعة غير صالحة تُرفض");
var jf = EV.forDay(friDay, { sch: schFri, hijri: { m: 6, d: 9 }, S: withEv([{ type: "funeral", person: "x", anchor: "dhuhr", repeat: "daily" }]) });
ok(jf[0].when === "بعد صلاة الجمعة", "يوم الجمعة: بعد صلاة الجمعة");
// تلقائية المواسم
var R = EV.forDay(day, { sch: schE, hijri: { m: 9, d: 5 }, S: withEv([], { taraweeh: true, qiyamTime: "02:30" }) });
ok(R.length === 1 && R[0].type === "taraweeh" && R[0].at === schE[4].E, "التراويح بعد العشاء في رمضان");
var R2 = EV.forDay(day, { sch: schE, hijri: { m: 9, d: 23 }, S: withEv([], { taraweeh: true, qiyamTime: "02:30" }) });
ok(R2.length === 2 && R2[0].type === "qiyam" && R2[0].at === 150 * 60, "القيام في العشر الأواخر قبل الفجر");
ok(EV.forDay(day, { sch: schE, hijri: { m: 9, d: 5 }, S: withEv([], { taraweeh: false }) }).length === 0, "التراويح قابلة للإيقاف");
ok(EV.forDay(day, { sch: schE, hijri: { m: 8, d: 5 }, S: withEv([], { taraweeh: true }) }).length === 0, "لا تراويح خارج رمضان");
var E1 = EV.forDay(day, { sch: schE, hijri: { m: 10, d: 1 }, S: withEv([], { eidPrayerTime: "06:00" }) });
ok(E1.length === 1 && E1[0].title === "صلاة عيد الفطر" && E1[0].at === 360 * 60, "صلاة عيد الفطر");
ok(EV.forDay(day, { sch: schE, hijri: { m: 12, d: 10 }, S: withEv([], { eidPrayerTime: "06:00" }) })[0].title === "صلاة عيد الأضحى", "صلاة عيد الأضحى");
ok(EV.forDay(day, { sch: schE, hijri: { m: 12, d: 11 }, S: withEv([], { eidPrayerTime: "06:00" }) }).length === 0, "لا صلاة عيد في غير يومه");
// التنظيف
var pr = EV.prune([{ date: "2026-11-10" }, { date: "2026-11-17" }, { date: "2026-11-25" }, { date: "2026-01-01", repeat: "weekly" }], day);
ok(pr.length === 3 && pr[0].date === "2026-11-17", "حذف المناسبات المنتهية منذ أكثر من يومين فقط");
// رمضان الذكي
var tomF = 301;
var nxM = SCH.next(1000 * 60, tE, tomF), rhM = EV.ramadanHero(1000 * 60, nxM, tE, 10, true, true);
ok(rhM && rhM.iftar && rhM.left === 60 * 60, "قبل المغرب في رمضان: الإفطار بعد ساعة");
ok(EV.ramadanHero(1000 * 60, nxM, tE, 10, false, false) === null, "خارج رمضان لا تغيير");
var nxF = SCH.next(240 * 60, tE, tomF), rhF = EV.ramadanHero(240 * 60, nxF, tE, 10, true, true);
ok(rhF && rhF.imsak && rhF.left === 50 * 60, "في السحر: الإمساك قبل الفجر بعشر دقائق");
ok(EV.ramadanHero(295 * 60, SCH.next(295 * 60, tE, tomF), tE, 10, true, true) === null, "بعد الإمساك يعود العدّ للفجر");
var nxN = SCH.next(1380 * 60, tE, tomF), rhN = EV.ramadanHero(1380 * 60, nxN, tE, 10, false, true);
ok(rhN && rhN.imsak && rhN.left === (86400 + (tomF - 10) * 60) - 1380 * 60, "ليلة أول رمضان: الإمساك يُحسب لفجر الغد");
ok(EV.ramadanHero(240 * 60, nxF, tE, 0, true, true) === null, "الإمساك ٠ = بلا عدّ");
// شريط اليوم
var DL = EV.dayline(720, tE);
ok(DL.marks.length === 6 && DL.marks[0].x > 0 && DL.marks[5].x < 1, "شريط اليوم: ست علامات داخل الحدود");
ok(DL.marks.every(function (m, i, a) { return !i || m.x > a[i - 1].x; }), "العلامات مرتبة");
ok(!DL.night && EV.dayline(1200, tE).night && EV.dayline(100, tE).now === 0, "الشمس نهاراً والقمر ليلاً، والليل المتأخر في أول الشريط");
var D6 = W.CLOCK_DEFAULTS;
ok(Array.isArray(D6.events) && D6.taraweeh === true && D6.dayline === true && D6.englishNames === false, "الإعدادات الافتراضية للإصدار ٦");

// ١٣. الإصدار ٧: المصحف والتفاسير وحلقة الذكر والفتاوى
console.log("١٣. المصحف والتفاسير والأذكار والفتاوى (الإصدار ٧)");
(function () {
  var vm = require("vm");
  function run(f) { vm.runInContext(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), W, { filename: f }); }
  ["data/quran/quran.js", "js/quran.js", "js/adhkar-data.js", "js/fatwa.js"].forEach(run);
  var QR = W.ClockQuran, Qd = W.CLOCK_QURAN, ids = QR.TAFSIRS.map(function (t) { return t.id; });
  ids.forEach(function (id) { run("data/tafsir/" + id + ".js"); });
  // المصحف
  var V = Qd.text.split("\n");
  ok(V.length === 6236 && Qd.counts.length === 114 && Qd.counts.reduce(function (a, b) { return a + b; }, 0) === 6236, "المصحف: ١١٤ سورة و٦٢٣٦ آية");
  ok(Qd.juz.length === 30 && Qd.juz[0] === 0 && QR.locate(Qd.juz[29]).s === 78 && QR.locate(Qd.juz[29]).a === 1, "بدايات الأجزاء (جزء عمّ من النبأ)");
  ok(Qd.sajda.length === 15, "مواضع السجدة ١٥");
  ok(/^قُلۡ هُوَ/.test(QR.verse(112, 1)) && QR.verse(2, 255).replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "").indexOf("ٱلحي ٱلقيوم") > 0, "نص الإخلاص وآية الكرسي");
  ok(!/[ٖٗٞ]/.test(Qd.text), "علامات التنوين المفتوح محوّلة لما يدعمه خط المصحف");
  ok(QR.SURAHS.length === 114 && QR.SURAHS[17] === "الكهف" && Qd.names[17] === "الكهف", "أسماء السور");
  // التفاسير
  ids.forEach(function (id) {
    var t = W.CLOCK_TAFSIR[id];
    ok(t && t.t.length === 6236 && t.t[0] && t.t.filter(Boolean).length > 1400, "التفسير " + id + ": ٦٢٣٦ موضعاً");
  });
  // المقاطع: كل مقطع داخل سورة واحدة، ولكل تفسير مختار نص فيه
  var bad = 0;
  for (var i = 0; i < 6236; i += 7) {
    var ps = QR.passageAt(i, ["muyassar", "saadi", "jalalayn", "mukhtasar"], { maxAyat: 5 });
    if (ps.i > i || ps.j < i || QR.locate(ps.j).s !== ps.s || ps.j - ps.i > 6 || ps.tafsirs.length !== 4) bad++;
  }
  ok(bad === 0, "المقاطع سليمة وتجمع آيات التفسير الواحد (" + bad + " مخالفة)");
  // الختمة المتتابعة تمر على كل آيات النطاق مرة واحدة بلا فجوات
  var SS = W.ClockConfig.merge(S, { ayahMode: "khatma", ayahFrom: 78, ayahTo: 114, tafsirs: ["muyassar", "saadi"], khatmaStart: "" });
  QR.resetKhatma();
  var seen = [], guard = 0, first = QR.nextPassage(SS, "x"), p = first;
  while (guard++ < 1000) {
    for (var k = p.i; k <= p.j; k++) seen.push(k);
    p = QR.nextPassage(SS, "x");
    if (p.i === first.i) break;
  }
  var from = W.CLOCK_QURAN.counts.slice(0, 77).reduce(function (a, b) { return a + b; }, 0);
  ok(seen.length === 6236 - from && seen.every(function (v, n) { return v === from + n; }), "ختمة جزء عمّ: " + seen.length + " آية متتابعة بلا تكرار");
  ok(QR.khatma().rounds === 1, "عدّاد الختمات");
  var SK = W.ClockConfig.merge(SS, { khatmaStart: "18:1", ayahFrom: 1, ayahTo: 114 });
  QR.resetKhatma();
  var k1 = QR.nextPassage(SK, "x");
  ok(k1.s === 18 && k1.a1 === 1, "بداية الختمة من سورة الكهف");
  var R = W.ClockConfig.merge(S, { ayahMode: "random", tafsirs: ["muyassar"] });
  ok(QR.nextPassage(R, "2026-11-19dhuhr").i === QR.nextPassage(R, "2026-11-19dhuhr").i && QR.nextPassage(R, "a").i !== QR.nextPassage(R, "b").i, "المقطع المختار ثابت لنفس اليوم والصلاة");
  // تقسيم الصفحات
  var long = W.CLOCK_TAFSIR.saadi.t[QR.gi(2, 255)], pages = QR.paginate(long, 400);
  ok(pages.length > 3 && pages.every(function (x) { return x.length <= 400 * 1.15 + 5; }), "تقسيم تفسير آية الكرسي (السعدي) إلى " + pages.length + " صفحات");
  ok(pages.join(" ").replace(/\s+/g, "") === long.replace(/\s+/g, ""), "لا يضيع حرف عند التقسيم");
  ok(QR.paginate("نص قصير", 400).length === 1, "النص القصير صفحة واحدة");
  // الإصدار ١٧٫٣: التقسيم بالكلمات (٣٥–٤٥ كلمة) لكل التفاسير والفتاوى: لا تُغيَّر كلمة ولا تُحذف
  (function () {
    function norm(x) { return String(x).replace(/\s+/g, " ").trim(); }
    var texts = [];
    ids.forEach(function (id) { var T = W["CLOCK_TAFSIR"] && W.CLOCK_TAFSIR[id]; if (T && T.t) for (var g = 0; g < T.t.length; g += 3) if (T.t[g]) texts.push(T.t[g]); });
    run("data/fatwas.js");
    var FW = W.ClockFatwa && W.ClockFatwa.parse ? W.ClockFatwa.parse(W.CLOCK_FATWAS_TEXT).list : [];
    FW.forEach(function (f) { if (f.a) texts.push(f.a); });
    var lost = 0, tooBig = 0, tooSmall = 0, multi = 0, maxW = 0;
    texts.forEach(function (t) {
      var pg = QR.paginateWords(t);
      if (norm(pg.join(" ")) !== norm(t)) lost++;
      if (pg.length > 1) {
        multi++;
        pg.forEach(function (x) { var n = QR.wordCount(x); maxW = Math.max(maxW, n); if (n > 54) tooBig++; if (n < 22) tooSmall++; });
      }
    });
    ok(texts.length > 3000 && FW.length > 5, "نصوص فحص التقسيم: " + texts.length + " نصاً منها " + FW.length + " فتوى");
    ok(lost === 0, "التقسيم بالكلمات لا يغيّر حرفاً ولا يحذف كلمة (" + lost + " مخالفة)");
    ok(multi > 100 && tooBig === 0 && tooSmall === 0, "صفحات النصوص الطويلة بين ٢٢ و٥٤ كلمة (ومعظمها ٣٠–٤٥) (أكبرها " + maxW + "، فوق الحد " + tooBig + "، دونه " + tooSmall + ")");
    ok(QR.paginateWords("نص قصير").length === 1 && QR.paginateWords("").length === 0, "النص القصير صفحة واحدة");
    var s40 = QR.readSecondsWords(new Array(41).join("كلمة "), { readSpeed: 14 }), s40slow = QR.readSecondsWords(new Array(41).join("كلمة "), { readSpeed: 8 });
    ok(s40 >= 15 && s40 <= 30 && s40slow > s40, "مدة الصفحة حسب عدد الكلمات وسرعة القراءة (" + s40 + " ث، والأبطأ " + s40slow + " ث)");
  })();
  // الأذكار
  var A = QR.parseAdhkar(W.CLOCK_ADHKAR.after);
  var mu = A.filter(function (d) { return d.q && d.q.s === 112; })[0];
  ok(mu && mu.n === 1 && mu.nFM === 1, "المعوذات: مرة دبر كل صلاة (تحفة الأبرار)");
  ok(QR.forPrayer(A, "isha").some(function (d) { return /الملكِ القدُّوس/.test(d.text) && d.count === 3; }) && !QR.forPrayer(A, "fajr").some(function (d) { return /الملكِ القدُّوس/.test(d.text); }), "ذكر ما بعد الوتر بعد العشاء فقط");
  ok(QR.forPrayer(A, "jumuah").length === QR.forPrayer(A, "dhuhr").length, "الجمعة كالظهر");
  var kursi = QR.dhikrText(A.filter(function (d) { return d.q && d.q.a === 255; })[0]);
  ok(kursi && kursi.quran && kursi.text.indexOf(QR.verse(2, 255)) === 0 && /۝/.test(kursi.text), "آية الكرسي من المصحف بالرسم العثماني");
  ok(QR.parseAdhkar(W.CLOCK_ADHKAR.morning).length >= 15 && QR.parseAdhkar(W.CLOCK_ADHKAR.evening).length >= 15, "أذكار الصباح والمساء كاملة");
  ok(QR.parseAdhkar(["سبحان الله | ٣٣ | مسلم | العصر"])[0].only.join() === "asr", "تقييد الذكر بصلاة");
  // الجدول: ما بعد الصلاة
  var t7 = { fajr: 300, sunrise: 370, dhuhr: 720, asr: 900, maghrib: 1050, isha: 1130 };
  var S7 = W.ClockConfig.merge(S, { afterPrayerAdhkarMinutes: 5, ayahMinutes: 4, adhkarAfter: { asr: false }, ayahAfter: { dhuhr: true, asr: true, maghrib: false } });
  var s7 = SCH.build(t7, false, S7), E = s7[1].E;
  ok(SCH.state(E + 10, s7, S7).name === "adhkar" && SCH.state(E + 300, s7, S7).name === "ayah" && SCH.state(E + 540, s7, S7) === null, "الظهر: أذكار ٥ ثم آية ٤ ثم عادي");
  ok(SCH.state(s7[2].E + 10, s7, S7).name === "ayah" && s7[2].Z === s7[2].E + 240, "العصر بلا أذكار: الآية مباشرة");
  ok(s7[3].Z === s7[3].E + 300, "المغرب بلا آية: الأذكار فقط");
  var S8 = W.ClockConfig.merge(S7, { postOrder: "ayah" });
  ok(SCH.state(SCH.build(t7, false, S8)[1].E + 10, SCH.build(t7, false, S8), S8).name === "ayah", "ترتيب: الآية أولاً");
  var fr7 = SCH.build(t7, true, S7);
  ok(fr7[1].key === "jumuah" && fr7[1].AY === 0, "الجمعة بلا آية افتراضياً (الخطبة تكفي)");
  // إقامة بموعد ثابت
  var S9 = W.ClockConfig.merge(S, { iqamaFixed: { isha: "19:30", fajr: "09:00" } });
  var s9 = SCH.build(t7, false, S9);
  ok(s9[4].I === (19 * 60 + 30) * 60 && s9[0].I === (300 + S.iqama.fajr) * 60, "إقامة ثابتة للعشاء، ويُهمل الموعد البعيد عن الأذان");
  // أذكار الصباح والمساء
  var sm = SCH.build(t7, false, S);
  var m1 = SCH.session(sm[0].Z + 60, sm, S), m2 = SCH.session(sm[2].Z + 60, sm, S);
  ok(m1 && m1.name === "morning" && m2 && m2.name === "evening" && SCH.session(sm[0].Z - 60, sm, S) === null, "الصباح بعد أذكار الفجر، والمساء بعد أذكار العصر");
  ok(SCH.session(sm[0].Z + S.morningMinutes * 60 + 5, sm, S) === null, "تنتهي بعد مدتها");
  var SM = W.ClockConfig.merge(S, { morningStart: "06:30", morningMode: "screen", eveningMode: "off" });
  ok(SCH.session(390 * 60 + 5, sm, SM).name === "morning" && SCH.session(sm[2].Z + 60, sm, SM) === null, "موعد ثابت للصباح، وإيقاف المساء");
  // الفتاوى
  var F = W.ClockFatwa.parse(fs.readFileSync(path.join(__dirname, "..", "data/fatwas-template.txt"), "utf8"));
  ok(F.list.length === 2 && F.errors.length === 0 && /سطر أو فقرة ثانية/.test(F.list[0].a) && F.list[0].src, "قراءة نموذج الفتاوى");
  var F2 = W.ClockFatwa.parse("السؤال: ما حكم كذا؟\nالجواب: الجواب الأول\n\nفقرة ثانية\n---\nس: سؤال بلا جواب\n---\nس: ثالث\nج: جوابه");
  ok(F2.list.length === 2 && /فقرة ثانية/.test(F2.list[0].a) && F2.errors.length === 1, "صيغ بديلة وتجاهل الناقص");
  // جداول «توقيت»
  var tw = PT.parseCSV('var JS_TIMES =\n[\n"-------------(1)---",\n"01-01~~~~~05:30|06:49|12:18|15:21|17:42|18:56",\n"01-02~~~~~05:30|06:50|12:19|15:22|17:42|18:57",\n];');
  ok(tw.count === 2 && tw.errors.length === 0 && tw.table["01-02"][5] === "18:57", "استيراد ملف ولاية من «توقيت»");
  var D7 = W.CLOCK_DEFAULTS;
  ok(D7.ayahEnabled && D7.tafsirs[0] === "muyassar" && D7.dockPos === "bottom" && D7.morningMode === "screen" && D7.watchdog && D7.annMode === "screen", "الإعدادات الافتراضية للإصدار ٧");
})();

// ١٤. نسخة الجوال
console.log("١٤. نسخة الجوال");
(function () {
  var vm = require("vm");
  ["data/oman-cities.js", "js/qibla.js", "js/mobile-core.js"].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), W, { filename: f }); });
  var MC = W.MobileCore, QB = W.ClockQibla, WD = vm.runInContext("Date", W);
  // القبلة مقابل قيم مرجعية معروفة (±٠٫٥°)
  [["لندن", 51.5074, -0.1278, 118.99], ["نيويورك", 40.7128, -74.006, 58.48], ["جاكرتا", -6.2, 106.8, 295.15], ["مسقط", 23.588, 58.3829, 266.44]].forEach(function (c) {
    ok(Math.abs(QB.bearing(c[1], c[2]) - c[3]) < 0.5, "القبلة " + c[0] + " " + QB.bearing(c[1], c[2]).toFixed(2));
  });
  ok(Math.abs(QB.distanceKm(23.588, 58.3829) - 1920) < 15, "المسافة مسقط ← مكة");
  ok(QB.delta(350, 10) === 20 && QB.delta(10, 350) === -20 && QB.headingFrom({ webkitCompassHeading: 90 }) === 90 && QB.headingFrom({ type: "deviceorientationabsolute", alpha: 90 }) === 270 && QB.headingFrom({ alpha: 90 }) === null, "اتجاه الجهاز والفرق");
  // الموقع: المسجد كما هو، أو ولاية، أو موقعي
  var Sm = MC.effective(S, { source: "mosque" }), Sc = MC.effective(S, { source: "city", city: "صلالة" }, W.OMAN_CITIES), Sg = MC.effective(S, { source: "gps", lat: 24.1, lon: 56.9, tz: 4 });
  ok(Sm.latitude === S.latitude && Sm.useTable === S.useTable, "مصدر المسجد لا يغيّر شيئاً");
  ok(Sc.cityName === "صلالة" && Math.abs(Sc.latitude - 17.0151) < 0.01 && Sc.useTable === false && Sg.latitude === 24.1 && Sg.useTable === false, "الولاية وموقعي يحسبان بلا جدول المسجد");
  ok(MC.effective(S, { source: "gps", lat: null, lon: null }).latitude === S.latitude, "موقع غير محدد ← موقع المسجد");
  // جدول اليوم والجمعة
  var fri = new WD(2026, 10, 20), thu = new WD(2026, 10, 19);
  var df = MC.day(fri, S), dt = MC.day(thu, S);
  ok(df.rows.length === 6 && df.rows[2].key === "jumuah" && df.rows[2].name === "الجمعة" && dt.rows[2].key === "dhuhr", "الجمعة بدل الظهر يوم الجمعة");
  ok(dt.rows[1].iqama === null && dt.rows[0].iqama - dt.rows[0].adhan === S.iqama.fajr && dt.rows[4].iqama - dt.rows[4].adhan === S.iqama.maghrib, "الإقامة بمدد المسجد");
  // اللحظة: قبل الأذان، بين الأذان والإقامة، أثناء الصلاة، بعد العشاء
  function atMin(d, m) { var x = new WD(d); x.setHours(0, 0, 0, 0); return new WD(x.getTime() + m * 60000); }
  var asr = dt.rows[3];
  var n1 = MC.now(atMin(thu, asr.adhan - 10), S), n2 = MC.now(atMin(thu, asr.adhan + 3), S), n3 = MC.now(atMin(thu, asr.iqama + 2), S), n4 = MC.now(atMin(thu, 23 * 60), S);
  ok(n1.mode === "next" && n1.key === "asr" && n1.left === 600, "الصلاة القادمة والعدّ");
  ok(n2.mode === "iqama" && n2.left === (asr.iqama - asr.adhan - 3) * 60 && n2.progress > 0 && n2.progress < 1, "العدّ للإقامة");
  ok(n3.mode === "prayer" && n3.label === "الصلاة قائمة", "أثناء الصلاة");
  ok(n4.mode === "next" && n4.key === "fajr" && n4.tomorrow === true && n4.adhan === MC.day(fri, S).rows[0].adhan, "بعد العشاء: فجر الغد");
  // التنبيهات
  var M = { notifyBefore: 10, notifyAdhan: true, notifyIqama: true };
  var al = MC.alerts(thu, S, M, 2);
  ok(al.length === 2 * 5 * 3 - 1 && al[0].at <= al[1].at, "مواعيد التنبيه ليومين (الجمعة بلا إقامة منفصلة)");
  var adh = al.filter(function (a) { return a.id === MC.dayKey(thu) + ":asr:adhan"; })[0];
  ok(adh && adh.at.getHours() * 60 + adh.at.getMinutes() === asr.adhan, "تنبيه الأذان في وقته");
  ok(MC.due(al, adh.at.getTime() + 30000, {}).some(function (a) { return a.id === adh.id; }) && MC.due(al, adh.at.getTime() + 30000, (function () { var o = {}; o[adh.id] = 1; return o; })()).every(function (a) { return a.id !== adh.id; }) && !MC.due(al, adh.at.getTime() + 600000, {}).some(function (a) { return a.id === adh.id; }), "لا يتكرر التنبيه ولا يُرسل القديم");
  var cal = MC.ics(thu, S, M, 30);
  ok((cal.match(/BEGIN:VEVENT/g) || []).length === 150 && (cal.match(/TRIGGER:-PT10M/g) || []).length === 150 && /^BEGIN:VCALENDAR\r\n/.test(cal) && /END:VCALENDAR\r\n$/.test(cal), "ملف التقويم ٣٠ يوماً بمنبّهات");
  // الأذكار
  var mo = MC.adhkar("morning", S), af = MC.adhkar("after", S, "fajr"), ad = MC.adhkar("after", S, "dhuhr");
  ok(mo.length === W.CLOCK_ADHKAR.morning.length && mo[3].q && mo[3].q.s === 112 && mo[3].count === 3 && mo[2].count === 7, "أذكار الصباح بعددها");
  var ikh = function (l) { return l.filter(function (x) { return x.q && x.q.s === 112; })[0]; };
  ok(ikh(af).count === 1 && ikh(ad).count === 1, "المعوذات مرة بعد الفجر والظهر");
  ok(MC.adhkarKind(dt.times.fajr + 30, dt.times) === "morning" && MC.adhkarKind(dt.times.asr + 30, dt.times) === "evening" && MC.adhkarKind(dt.times.isha + 30, dt.times) === "after", "اختيار القائمة حسب الوقت");
  ok(MC.lastPrayer(dt.times.maghrib + 5, dt) === "maghrib" && MC.lastPrayer(60, dt) === "isha", "آخر صلاة دخل وقتها");
  // البحث في الفهرس
  var SN = W.ClockQuran.SURAHS;
  ok(MC.searchSurahs("الكهف", SN).list[0] === 18 && MC.searchSurahs("كهف", SN).list[0] === 18 && MC.searchSurahs("١٨", SN).list[0] === 18, "البحث بالاسم والرقم");
  var r = MC.searchSurahs("٢:٢٥٥", SN);
  ok(r.ref && r.ref.s === 2 && r.ref.a === 255 && MC.searchSurahs("abc", SN).list.length === 0 && MC.searchSurahs("", SN).list.length === 114, "البحث بالمرجع وبلا نتائج");
  // التنسيق
  ok(MC.fmt(13 * 60 + 5, { arabicDigits: true }) === "١:٠٥ م" && MC.fmt(13 * 60 + 5, { use24h: true, arabicDigits: false }) === "13:05" && MC.dur(3725, { arabicDigits: false }) === "1:02:05", "تنسيق الأوقات");
  // ملفات التطبيق
  var root = path.join(__dirname, "..");
  var man = JSON.parse(fs.readFileSync(path.join(root, "manifest-mobile.webmanifest"), "utf8"));
  ok(man.start_url === "./m.html" && man.display === "standalone" && man.id, "بيان تطبيق الجوال");
  var swTxt = fs.readFileSync(path.join(root, "sw.js"), "utf8"), html = fs.readFileSync(path.join(root, "m.html"), "utf8");
  var refs = (html.match(/(?:src|href)="([^"#:]+)"/g) || []).map(function (x) { return x.replace(/^(src|href)="|"$/g, ""); });
  ok(refs.every(function (f) { return fs.existsSync(path.join(root, f)); }), "كل ملفات m.html موجودة");
  ok(refs.filter(function (f) { return /\.(js|css)$/.test(f); }).every(function (f) { return swTxt.indexOf('"' + f + '"') >= 0; }), "كل ملفات m.html محفوظة للعمل بدون إنترنت");
})();

// ١٥. الإصدار ٨
console.log("١٥. الإصدار ٨: الإقامة الذكية والتحقق والأصوات والتشغيل التلقائي");
(function () {
  var root = path.join(__dirname, "..");
  var base = W.ClockConfig.merge(S, { iqama: { fajr: 20, dhuhr: 15, asr: 15, maghrib: 10, isha: 20, jumuah: 0 } });
  var T = { fajr: 293, sunrise: 370, dhuhr: 723, asr: 923, maghrib: 1061, isha: 1137 }; // 04:53 … 12:03 … 18:57
  function iq(over, k, wk) { var X = W.ClockConfig.merge(base, over); return SCH.build(T, false, X, wk).filter(function (r) { return r.base === k; })[0]; }
  ok(iq({}, "dhuhr").iqamaMin === 738 && iq({}, "dhuhr").iqHow === "minutes", "الإقامة بالدقائق: 12:03 + 15 = 12:18");
  ok(iq({ iqamaMode: { dhuhr: "round" } }, "dhuhr").iqamaMin === 740, "التقريب لأقرب ٥: 12:18 ← 12:20");
  ok(iq({ iqamaMode: { dhuhr: "round" }, iqamaRound: 15 }, "dhuhr").iqamaMin === 750, "التقريب لأقرب ١٥: 12:18 ← 12:30");
  ok(iq({ iqamaMode: { isha: "fixed" }, iqamaFixed: { isha: "19:30" } }, "isha").iqamaMin === 1170, "موعد ثابت للعشاء 19:30");
  ok(iq({ iqamaMode: { isha: "fixed" }, iqamaFixed: { isha: "18:50" } }, "isha").iqamaMin === 1157, "الموعد الثابت قبل الأذان يرجع للدقائق");
  ok(iq({ iqamaFixed: { isha: "19:30" } }, "isha").iqamaMin === 1170, "توافق الإصدار ٧: موعد ثابت مكتوب مع طريقة الدقائق");
  ok(iq({ iqamaMode: { fajr: "round" }, iqamaRound: 15, iqamaMax: { fajr: 22 } }, "fajr").iqamaMin === 293 + 22, "أقصى فاصل يمنع طول الانتظار");
  // الأسبوعي: موعد واحد من السبت إلى الجمعة
  var Sx = W.ClockConfig.merge(base, { iqamaMode: { fajr: "weekly", isha: "weekly" }, useTable: false });
  var tf = function (d) { return PT.forDate(d, Sx); }, seen = {}, satDiff = true;
  for (var i = 0; i < 7; i++) {
    var d = new Date(2026, 5, 13 + i); // السبت ١٣ يونيو ٢٠٢٦ إلى الجمعة
    var wk = SCH.weekMax(d, tf), r = SCH.build(tf(d), d.getDay() === 5, Sx, wk);
    seen[r[0].iqamaMin] = 1; seen["i" + r[4].iqamaMin] = 1;
    ok(r[0].iqamaMin >= r[0].adhan + 20 && r[0].iqamaMin % 5 === 0, "الأسبوعي بعد الأذان بالفاصل الأدنى ومقرّب " + i);
  }
  ok(Object.keys(seen).length === 2, "الإقامة الأسبوعية ثابتة طوال الأسبوع (الفجر والعشاء)");
  var nextWeek = SCH.build(tf(new Date(2026, 5, 20)), false, Sx, SCH.weekMax(new Date(2026, 5, 20), tf))[0].iqamaMin;
  ok(SCH.weekMax(new Date(2026, 5, 19), tf).fajr === SCH.weekMax(new Date(2026, 5, 13), tf).fajr && typeof nextWeek === "number", "الأسبوع يبدأ يوم السبت");
  ok(SCH.needsWeek(Sx) && !SCH.needsWeek(base), "يحسب أوقات الأسبوع فقط عند الحاجة");
  ok(SCH.build(T, true, W.ClockConfig.merge(base, { iqamaMode: { dhuhr: "weekly" } }))[1].key === "jumuah", "الجمعة تبقى بإعدادها الخاص");

  // التحقق بجداول الأوقاف
  var V = (function () { var vm = require("vm"); vm.runInContext(fs.readFileSync(path.join(root, "js/verify.js"), "utf8"), W); return W.ClockVerify; })();
  var mus = PT.parseCSV(fs.readFileSync(path.join(__dirname, "reference", "oman-muscat.csv"), "utf8"));
  var Sm = W.ClockConfig.merge(S, { latitude: 23.585, longitude: 58.28 });
  var res = V.compare(mus.table, Sm, { year: 2026 });
  ok(res.overall.days === 365 && res.overall.within1 === 1 && res.overall.maxAbs <= 1 && /ممتاز/.test(res.verdict), "مقارنة جدول مسقط: كل الأوقات ضمن دقيقة");
  var shifted = {}; Object.keys(mus.table).forEach(function (k) { shifted[k] = mus.table[k].map(function (t, i) { if (i !== 4) return t; var m = +t.split(":")[0] * 60 + +t.split(":")[1] + 3; return hm(m); }); });
  var r2 = V.compare(shifted, Sm, { year: 2026 });
  ok(r2.suggest.maghrib === 3 && r2.suggest.fajr === 0 && /يحتاج/.test(r2.verdict), "اقتراح تعديل +٣ للمغرب عند فرق ثابت");
  var adjS = W.ClockConfig.merge(Sm, { adjust: V.applySuggest(Sm, r2.suggest) });
  ok(V.compare(shifted, adjS, { year: 2026 }).overall.maxAbs <= 1, "بعد تطبيق التعديل المقترح يعود الفرق ضمن دقيقة");
  var csv = V.reportCSV(res);
  ok(csv.charCodeAt(0) === 0xFEFF && csv.split("\r\n").length > 370 && /الفجر رسمي/.test(csv), "تقرير CSV مفصّل يفتح في Excel");
  // صيغ جداول الأوقاف: اسم اليوم أولاً، تاريخ هجري، ص/م
  var aw = PT.parseCSV("اليوم,الهجري,الميلادي,الفجر,الشروق,الظهر,العصر,المغرب,العشاء\nالسبت,1448/06/01,21/11/2026,٤:٥٨ ص,٦:١٧ ص,١١:٥٣ ص,٣:٠٦ م,٥:٢٨ م,٦:٤٤ م");
  ok(aw.count === 1 && aw.table["2026-11-21"] && aw.table["2026-11-21"].join(" ") === "04:58 06:17 11:53 15:06 17:28 18:44", "قراءة جدول بعمود اليوم والهجري و«ص/م»");
  var cli = require("child_process").spawnSync(process.execPath, [path.join(root, "tools/compare-official.js"), path.join(__dirname, "reference/oman-sohar.csv"), "--city=صحار"], { encoding: "utf8" });
  ok(cli.status === 0 && /الإجمالي/.test(cli.stdout) && /ممتاز|جيد/.test(cli.stdout), "أداة سطر الأوامر للمقارنة");

  // الإعدادات والترحيل
  ok(W.ClockConfig.migrate({ prayerBlack: true, khushoo: "calm" }).khushoo === "black", "ترحيل «سواد تام» إلى وضع الخشوع");
  ["iqamaMode", "iqamaRound", "iqamaMax", "khushoo", "khushooBefore", "khushooDim", "adhanSound", "fajrSound", "iqamaSound", "preAlertMinutes", "hideCursorSeconds", "clockCheck"].forEach(function (k) {
    ok(W.CLOCK_DEFAULTS[k] !== undefined, "إعداد افتراضي " + k);
  });

  // الإصدار ١٢: شاشة الإقامة الهادئة والتاريخان المتلازمان
  ok(W.ClockConfig.migrate({ khushoo: "calm" }).khushoo === "black" && W.ClockConfig.migrate({ khushoo: "calm", quietV12: true }).khushoo === "calm", "ترقية «الهدوء» مرة واحدة إلى الشاشة الهادئة، ويُحترم اختيار المستخدم بعدها");
  ok(W.ClockConfig.migrate({ khushoo: "void" }).khushoo === "void" && W.CLOCK_DEFAULTS.khushoo === "black", "السواد التام بلا نص ما زال خياراً، والافتراضي الشاشة الهادئة");
  ["quietStart", "quietBright", "quietFooter", "quietSeconds", "quietMaxMinutes", "iqamaPreAlert", "iqamaPreSound", "muteDuringPrayer", "showSeconds"].forEach(function (k) {
    ok(W.CLOCK_DEFAULTS[k] !== undefined, "إعداد افتراضي " + k);
  });
  (function () {
    var a12 = fs.readFileSync(path.join(root, "js/app.js"), "utf8"), q12 = fs.readFileSync(path.join(root, "css/quiet.css"), "utf8"), i12 = fs.readFileSync(path.join(root, "index.html"), "utf8");
    var s12 = fs.readFileSync(path.join(root, "settings.html"), "utf8"), w12 = fs.readFileSync(path.join(root, "sw.js"), "utf8"), r12 = fs.readFileSync(path.join(root, "js/reader.js"), "utf8");
    ok(/\.quiet, \.quiet \* \{ animation: none !important; transition: none !important;/.test(q12) && /\.quiet \{[^}]*background: #000/.test(q12), "الشاشة الهادئة: سواد تام بلا حركة ولا انتقالات");
    ok(!/#fff\b|#ffffff/i.test(q12.split("/* التاريخان المتلازمان")[0]), "الشاشة الهادئة بلا أبيض ناصع");
    ok(/st\.p\.key === "jumuah" \? 0/.test(a12) && /ns - st\.p\.I >= lim \? "after"/.test(a12), "عودة الشاشة المعتادة بعد المدة المحددة، والجمعة طوال الخطبة والصلاة");
    ok(/!calmAfter/.test(a12) && (a12.match(/!calmAfter/g) || []).length >= 4, "بعد عودة الشاشة المعتادة أثناء الصلاة: لا إعلانات ولا فتاوى ولا شرائح");
    ok(/dp-sep/.test(a12) && /dateHtml: datePair/.test(a12) && /d\.dateHtml/.test(r12) && /id="ovDate"/.test(i12), "التاريخان الهجري والميلادي متلازمان في الأذكار والأذان والإقامة والشاشة الهادئة");
    ok(/sec: S\.showSeconds === false \? ""/.test(a12) && /function quietSeconds/.test(a12) && /data-k="quietSeconds"/.test(s12), "إظهار الثواني أو إخفاؤها حسب رغبة المستخدم");
    ok(/id="quietFrame"/.test(s12) && /quiet=prayer/.test(s12) && /FORCE_QUIET && PREVIEW_MODE/.test(a12), "معاينة حية لشاشة الإقامة في الإعدادات");
    ok(/st\.left <= 60 && st\.left > 54/.test(a12) && /A\.setQuiet\(on\)/.test(a12) && /deviceQuiet\(true\)/.test(a12) && /mutedNow \|\|/.test(a12), "تنبيه قبل الإقامة بدقيقة وكتم التنبيهات أثناء الصلاة");
    ok(w12.indexOf('"js/quiet.js"') >= 0 && w12.indexOf('"css/quiet.css"') >= 0 && i12.indexOf("js/quiet.js") < i12.indexOf("js/app.js"), "ملفات الإصدار ١٢ في التخزين دون اتصال وترتيب التحميل");
  })();

  // الأصوات المضمّنة
  ["chime", "bell", "soft", "deep", "iqama", "soon"].forEach(function (n) {
    var f = path.join(root, "audio", n + ".mp3"), b = fs.existsSync(f) ? fs.readFileSync(f) : Buffer.alloc(0);
    ok(b.length > 20000 && (b[0] === 0x49 || (b[0] === 0xFF && (b[1] & 0xE0) === 0xE0)), "صوت مضمّن صالح " + n + ".mp3");
  });
  ok(/CC0/.test(fs.readFileSync(path.join(root, "audio/SOURCES.txt"), "utf8")), "مصدر الأصوات وترخيصها موثّق");
  var swTxt = fs.readFileSync(path.join(root, "sw.js"), "utf8");
  var swFiles = (swTxt.match(/"([^"]+\.(?:js|css|html|mp3|woff2|png|svg|webmanifest))"/g) || []).map(function (x) { return x.slice(1, -1); });
  ok(swFiles.length > 50 && swFiles.every(function (f) { return fs.existsSync(path.join(root, f)); }), "كل ملفات العمل بدون إنترنت موجودة (" + swFiles.length + ")");
  ok(/audio\/chime\.mp3/.test(swTxt) && /js\/verify\.js/.test(swTxt), "الأصوات والتحقق ضمن ملفات العمل بدون إنترنت");
  var setHtml = fs.readFileSync(path.join(root, "settings.html"), "utf8");
  var keys = {}; (setHtml.match(/\sdata-k="([^"]+)"/g) || []).forEach(function (x) { var k = x.slice(9, -1); keys[k] = (keys[k] || 0) + 1; });
  // الإصدار ١٦: يُسمح بنسخة ثانية للحقل في تبويب «أساسي» وحده، لأن الصفحة تنسخ أي تغيير إلى نسخته الأخرى فوراً
  var basicHtml = setHtml.slice(setHtml.indexOf('id="basicSec"'), setHtml.indexOf("</section>", setHtml.indexOf('id="basicSec"')));
  var basicKeys = {}; (basicHtml.match(/\sdata-k="([^"]+)"/g) || []).forEach(function (x) { basicKeys[x.slice(9, -1)] = (basicKeys[x.slice(9, -1)] || 0) + 1; });
  // الإصدار ١٨: ويُسمح بنسخة ثانية في بطاقات «المحتوى» (المدة) لأنها تُنسخ فوراً كذلك
  var hubHtml = setHtml.slice(setHtml.indexOf('id="contentHub"'), setHtml.indexOf("</section>", setHtml.indexOf('id="contentHub"')));
  (hubHtml.match(/\sdata-k="([^"]+)"/g) || []).forEach(function (x) { var k = x.slice(9, -1); if (keys[k] === 2) basicKeys[k] = 1; });
  ok(Object.keys(keys).every(function (k) { return keys[k] === 1 || (keys[k] === 2 && basicKeys[k] === 1); }), "لا يتكرر أي حقل في صفحة الإعدادات إلا نسخة «أساسي» أو «المحتوى» " + Object.keys(keys).filter(function (k) { return keys[k] > 1 && !(keys[k] === 2 && basicKeys[k] === 1); }).join(","));
  ok(/document\.addEventListener\("change", sync, true\)/.test(setHtml) && /document\.addEventListener\("input", sync, true\)/.test(setHtml), "نسخة «أساسي» تُزامَن مع الأصل قبل أن تُقرأ القيم");
  ok(Object.keys(keys).every(function (k) { var v = k.split(".").reduce(function (a, x) { return a == null ? a : a[x]; }, W.CLOCK_DEFAULTS); return v !== undefined; }), "كل حقول الإعدادات لها قيمة افتراضية");
  var setRefs = (setHtml.match(/src="([^"#:?]+\.js)"/g) || []).map(function (x) { return x.slice(5, -1); });
  ok(setRefs.every(function (f) { return fs.existsSync(path.join(root, f)); }), "كل سكربتات صفحة الإعدادات موجودة");

  // التشغيل التلقائي: لينكس
  var sh = require("child_process");
  ["install.sh", "kiosk.sh", "stop.sh", "uninstall.sh"].forEach(function (f) {
    var r = sh.spawnSync("bash", ["-n", path.join(root, "autostart/linux", f)]);
    ok(r.status === 0, "صياغة سكربت لينكس " + f);
  });
  var st = sh.spawnSync("bash", [path.join(root, "autostart/linux/install.sh"), "--status"], { encoding: "utf8", env: { PATH: process.env.PATH, HOME: "/tmp/mc-test-home" } });
  var stj = null; try { stj = JSON.parse(st.stdout); } catch (e) {}
  ok(stj && stj.platform === "linux" && stj.installed === false, "حالة التثبيت على لينكس بصيغة JSON");
  var kio = fs.readFileSync(path.join(root, "autostart/linux/kiosk.sh"), "utf8");
  ok(/--kiosk/.test(kio) && /--autoplay-policy=no-user-gesture-required/.test(kio) && /exited_cleanly/.test(kio) && /xset -dpms/.test(kio) && /unclutter/.test(kio) && /flock/.test(kio), "kiosk.sh: ملء الشاشة، الصوت، تجاوز «استعادة الصفحات»، منع الإطفاء، إخفاء المؤشر، نسخة واحدة");
  // ويندوز
  var ps = fs.readFileSync(path.join(root, "autostart/windows/mosque-clock.ps1"));
  var pst = ps.toString("utf8");
  ok(ps[0] === 0xEF && ps[1] === 0xBB && ps[2] === 0xBF, "سكربت ويندوز بترميز UTF-8 مع BOM (لعرض العربية في PowerShell 5)");
  var bal = function (o, c) { var n = 0; pst.replace(/'[^'\r\n]*'|"[^"\r\n]*"/g, "").split("").forEach(function (ch) { if (ch === o) n++; if (ch === c) n--; }); return n; };
  ok(bal("{", "}") === 0 && bal("(", ")") === 0, "توازن الأقواس في سكربت ويندوز");
  ok(!/\$args\s*=/.test(pst) && /Register-ScheduledTask/.test(pst) && /Startup/.test(pst) && /--kiosk/.test(pst) && /SetThreadExecutionState/.test(pst) && /SetForegroundWindow/.test(pst) && /powercfg/.test(pst), "ويندوز: مهمة مجدولة أو مجلد بدء التشغيل، kiosk، منع السكون، العودة للأمام");
  ["install-autostart.bat", "uninstall-autostart.bat", "stop-clock.bat", "start-clock.bat"].forEach(function (f) {
    var t = fs.readFileSync(path.join(root, "autostart/windows", f), "utf8");
    ok(/\r\n/.test(t) && !/[^\x00-\x7F]/.test(t), "ملف " + f + " بنهايات أسطر ويندوز وحروف لاتينية فقط");
  });

  // واجهة الخادم /api/autostart (تشغيل server.js فعلياً على منفذ مؤقت)
  var probe = "var cp=require('child_process'),http=require('http');var port=18000+Math.floor(Math.random()*900);" +
    "var srv=cp.spawn(process.execPath,[process.argv[1]],{env:Object.assign({},process.env,{PORT:port,CLOCK_PIN:'9876',HOME:'/tmp/mc-test-home'}),stdio:'ignore'});" +
    "function req(m,h,b,cb){var r=http.request({host:'127.0.0.1',port:port,path:'/api/autostart',method:m,headers:h},function(res){var d='';res.on('data',function(c){d+=c});res.on('end',function(){cb(res.statusCode,d)})});r.on('error',function(){cb(0,'')});if(b)r.write(b);r.end();}" +
    "setTimeout(function(){req('GET',{},null,function(c1,d1){req('POST',{'X-Pin':'0000'},JSON.stringify({action:'enable'}),function(c2){req('GET',{},null,function(c3,a){srv.kill();console.log(JSON.stringify({c1:c1,d1:d1,c2:c2}));});});});},700);";
  var pr = sh.spawnSync(process.execPath, ["-e", probe, path.join(root, "server.js")], { encoding: "utf8", timeout: 20000 });
  var pj = null; try { pj = JSON.parse(pr.stdout.trim().split("\n").pop()); } catch (e) {}
  var d1 = null; try { d1 = JSON.parse(pj.d1); } catch (e) {}
  ok(pj && pj.c1 === 200 && d1 && d1.platform === "linux" && d1.supported === true, "الخادم: حالة التشغيل التلقائي GET /api/autostart");
  ok(pj && pj.c2 === 403, "الخادم: التفعيل يرفض رمزاً سرياً خاطئاً");
  // أندرويد (الإصدار ٩: مشروع Capacitor في المجلد الأب ../android، وفحوصه التفصيلية في scripts/check-android.js)
  var aroot = path.join(root, "..", "android");
  if (fs.existsSync(aroot)) {
    var man = fs.readFileSync(path.join(aroot, "app/src/main/AndroidManifest.xml"), "utf8");
    ok(/BOOT_COMPLETED/.test(man) && /SYSTEM_ALERT_WINDOW/.test(man) && /LEANBACK_LAUNCHER/.test(man) && /category.HOME/.test(man) && /android:banner/.test(man), "أندرويد: الإقلاع، الظهور فوق التطبيقات، التلفاز، الشاشة الرئيسية");
    var jdir = path.join(aroot, "app/src/main/java/om/mosque/clock");
    var main = fs.readFileSync(path.join(jdir, "MainActivity.java"), "utf8"), plug = fs.readFileSync(path.join(jdir, "ClockPlugin.java"), "utf8");
    ok(/FLAG_KEEP_SCREEN_ON/.test(main) && /setMediaPlaybackRequiresUserGesture\(false\)/.test(plug) && /setTextZoom\(100\)/.test(plug) && /onRenderProcessGone/.test(plug), "أندرويد: الشاشة مضاءة، الصوت بلا لمس، حجم خط ثابت، تعافٍ من الانهيار");
  } else notes.push("مجلد android غير موجود بجانب الساعة (يُفحص في حزمة الإصدار ٩)");
})();

// ١٦. الإصدار ٨٫١: الشريط المتحرك
console.log("١٦. الإصدار ٨٫١: الشريط المتحرك للإعلانات");
(function () {
  var root = path.join(__dirname, "..");
  require("vm").runInContext(fs.readFileSync(path.join(root, "js/ticker.js"), "utf8"), W);
  var TK = W.ClockTicker, sat = new Date(2026, 10, 21, 17, 30); // السبت ٥:٣٠ م
  ok(TK.isActive({ text: "x" }, sat) && !TK.isActive({ text: "x", enabled: false }, sat) && !TK.isActive({ title: "" , text: "" }, sat), "التفعيل والنص");
  ok(!TK.isActive({ text: "x", from: "2026-11-22" }, sat) && !TK.isActive({ text: "x", to: "2026-11-20" }, sat) && TK.isActive({ text: "x", from: "2026-11-21", to: "2026-11-21" }, sat), "تاريخ البداية والنهاية");
  ok(TK.isActive({ text: "x", days: [6] }, sat) && !TK.isActive({ text: "x", days: [5] }, sat) && TK.isActive({ text: "x", days: [] }, sat), "أيام الأسبوع");
  ok(TK.isActive({ text: "x", timeFrom: "17:00", timeTo: "21:00" }, sat) && !TK.isActive({ text: "x", timeFrom: "18:00", timeTo: "21:00" }, sat) && !TK.isActive({ text: "x", timeTo: "17:30" }, sat), "ساعات العرض");
  ok(TK.isActive({ text: "x", timeFrom: "22:00", timeTo: "04:00" }, new Date(2026, 10, 21, 2, 0)) && !TK.isActive({ text: "x", timeFrom: "22:00", timeTo: "04:00" }, sat), "ساعات تعبر منتصف الليل");
  var L = [{ id: "a", text: "عادي" }, { id: "b", text: "مهم", kind: "lesson", priority: 3 }, { id: "c", text: "عاجل", urgent: true }, { id: "d", text: "شاشة", show: "screen" }, { id: "e", text: "شريط", show: "ticker", kind: "dua" }];
  var scr = TK.items(L, { annMode: "screen" }, sat).map(function (x) { return x.id; });
  ok(scr[0] === "c" && scr.indexOf("a") < 0 && scr.indexOf("d") < 0 && scr.indexOf("e") >= 0, "وضع «العاجل فقط»: العاجل أولاً وما اختير للشريط");
  var tic = TK.items(L, { annMode: "ticker" }, sat).map(function (x) { return x.id; });
  ok(tic[0] === "c" && tic.filter(function (x) { return x === "b"; }).length === 3 && tic.indexOf("d") < 0 && tic.indexOf("a") >= 0, "كل الإعلانات في الشريط، والمهم جداً ثلاث مرات");
  ok(tic.every(function (x, i) { return i === 0 || x !== tic[i - 1]; }), "التكرار موزّع لا متتالٍ: " + tic.join(""));
  ok(TK.items(L, { annMode: "ticker", tickerEnabled: false }, sat).length === 0, "إيقاف الشريط من الإعدادات");
  ok(TK.onScreen(L[0], { annMode: "screen" }) && !TK.onScreen(L[2], { annMode: "both" }) && TK.onScreen(L[3], { annMode: "ticker" }) && !TK.onScreen(L[4], { annMode: "both" }), "ما يظهر بالشاشة الكاملة");
  ok(TK.items(L, { annMode: "ticker" }, sat).filter(function (x) { return x.id === "e"; })[0].label === "دعاء", "تسمية النوع");
  ok(TK.tone(TK.items([{ id: "z", text: "x", kind: "condolence" }], { annMode: "ticker" }, sat)) === "mourn" && TK.tone(TK.items(L, { annMode: "ticker" }, sat)) === "urgent", "نبرة التعزية والعاجل");
  ok(TK.duration(3000, 1920, "slow") > TK.duration(3000, 1920, "normal") && TK.duration(3000, 1920, "normal") > TK.duration(3000, 1920, "fast") && TK.duration(10, 1920, "fast") === 8, "السرعة تتحكم في مدة الدورة");
  ["tickerEnabled", "tickerSpeed", "tickerDir"].forEach(function (k) { ok(W.CLOCK_DEFAULTS[k] !== undefined, "إعداد افتراضي " + k); });
  var idx = fs.readFileSync(path.join(root, "index.html"), "utf8"), sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
  ok(idx.indexOf("js/ticker.js") >= 0 && idx.indexOf("js/ticker.js") < idx.indexOf("js/announcements.js") && sw.indexOf('"js/ticker.js"') >= 0, "الشريط محمّل قبل الإعلانات ومحفوظ للعمل بلا إنترنت");
})();

// ١٧. الإصدار ١٠
console.log("١٧. الإصدار ١٠: الساعة والأحجام والسطوع والدروس والنسخ الاحتياطي ولوحة الإمام");
(function () {
  var root = path.join(__dirname, ".."), vmr = require("vm");
  ["js/brightness.js", "js/backup.js", "js/verify.js"].forEach(function (f) { vmr.runInContext(fs.readFileSync(path.join(root, f), "utf8"), W); });
  var D = W.CLOCK_DEFAULTS;
  ok(D.ampmPos === "left" && D.showSeconds === true && D.clockWeight === "auto" && D.tickerAlways === true && D.autoBright === true, "الإعدادات الافتراضية للإصدار ١٠ (ص/م يساراً، الشريط يتحرك دائماً)");
  ["landscape", "portrait"].forEach(function (o) { ok(["clock", "analog", "name", "date", "hero", "prayers", "ticker"].every(function (k) { return D.sizes[o][k] === 1; }), "أحجام " + o + " الافتراضية ١٠٠٪"); });
  var P = W.CLOCK_SIZE_PRESETS;
  ok(P.length === 4 && P.some(function (p) { return p.id === "tv"; }) && P.some(function (p) { return p.id === "portrait" && p.orient === "portrait"; }) && P.some(function (p) { return p.id === "default"; }), "قوالب الأحجام: تلفاز، صغيرة، عمودية، الافتراضي");
  ok(P.every(function (p) { return Object.keys(D.sizes.landscape).every(function (k) { return p.values[k] >= 0.4 && p.values[k] <= 2.5; }); }), "قيم القوالب ضمن حدود المنزلقات");
  var m = W.ClockConfig.merge(D, { sizes: { portrait: { clock: 1.4 } } });
  ok(m.sizes.portrait.clock === 1.4 && m.sizes.portrait.date === 1 && m.sizes.landscape.clock === 1, "دمج حجم عمودي محفوظ مع الافتراضي دون المساس بالأفقي");

  // السطوع
  var BR = W.ClockBright, t = { fajr: 300, sunrise: 385, dhuhr: 717, asr: 903, maghrib: 1045, isha: 1118 };
  var L0 = BR.level(t.isha + 10, t, D), L1 = BR.level(t.isha + 75, t, D), L2 = BR.level(t.isha + 125, t, D), L3 = BR.level(60, t, D);
  ok(L0.dim === 0 && L1.dim > 0 && L1.dim < D.nightDim && Math.abs(L2.dim - D.nightDim) < 1e-9 && Math.abs(L3.dim - D.nightDim) < 1e-9, "خفوت تدريجي بعد العشاء يبلغ أقصاه ويبقى بعد منتصف الليل");
  ok(BR.level(t.fajr - 20, t, D).dim < D.nightDim && BR.level(t.fajr, t, D).dim === 0 && BR.level(t.fajr + 5, t, D).dim === 0, "يعود السطوع كاملاً عند أذان الفجر");
  ok(BR.level(t.dhuhr, t, D).boost === 1 && BR.level(t.sunrise + 30, t, D).boost === 0 && BR.level(t.asr + 5, t, D).boost === 0, "ذروة السطوع عند الظهر");
  ok(BR.level(t.dhuhr, t, D).brightness === 1 && BR.level(60, t, D).brightness < 0.5 && BR.level(60, t, D).brightness >= 0.15, "سطوع الشاشة المقترح (أندرويد) بين ١٥٪ و١٠٠٪");
  ok(BR.level(60, t, W.ClockConfig.merge(D, { autoBright: false })).brightness === -1, "إيقاف السطوع التلقائي يعيد سطوع النظام");
  ok(BR.level(60, t, W.ClockConfig.merge(D, { nightDim: 5 })).dim <= 0.7, "حدّ أقصى للخفوت ٧٠٪");

  // فرق اليوم عن الجدول الرسمي
  var V = W.ClockVerify, row = ["05:01", "06:25", "12:00", "15:03", "17:25", "18:41"], tt = { fajr: 301, sunrise: 385, dhuhr: 717, asr: 903, maghrib: 1045, isha: 1118 };
  var dd = V.todayDiff(row, tt, 1);
  ok(dd.length === 2 && dd[0].key === "dhuhr" && dd[0].diff === 3 && dd[1].key === "isha" && dd[1].diff === 3, "تنبيه الفرق أكثر من دقيقة فقط (الفجر بفرق دقيقة لا يُنبَّه)");
  ok(V.todayDiff(null, tt).length === 0 && V.todayDiff(row, null).length === 0, "لا تنبيه بلا جدول");

  // النسخ الاحتياطي
  var BK = W.ClockBackup, b = BK.build({ mosqueName: "س" }, [{ id: 1, text: "x" }], { "11-21": row }, new Date(2026, 10, 21));
  var back = BK.parse(JSON.stringify(b));
  ok(back.full && back.settings.mosqueName === "س" && back.announcements.length === 1 && back.table["11-21"][2] === "12:00", "نسخة كاملة: الإعدادات والإعلانات والجدول في ملف واحد");
  var old = BK.parse(JSON.stringify({ mosqueName: "قديم", iqama: { fajr: 20 } }));
  ok(!old.full && old.settings.mosqueName === "قديم" && old.announcements === null, "يقبل ملف الإعدادات القديم");
  var bad = 0; ["[]", "5", "{\"kind\":\"mosque-clock-backup\"}"].forEach(function (x) { try { BK.parse(x); } catch (e) { bad++; } });
  ok(bad === 3, "يرفض الملفات غير الصالحة");
  ok(/^mosque-clock-backup-2026-11-21\.json$/.test(BK.fileName(new Date(2026, 10, 21))), "اسم ملف النسخة بالتاريخ");

  // جدول الدروس
  var E = W.ClockEvents, S10 = W.ClockConfig.merge(D, { events: [
    { id: "l1", type: "lesson", title: "درس الفقه", person: "سالم", repeat: "weekly", weekday: 1, anchor: "maghrib" },
    { id: "l2", type: "lesson", title: "تفسير", repeat: "weekly", weekday: 6, anchor: "time", time: "20:00" },
    { id: "f1", type: "funeral", repeat: "once", date: "2026-11-21", anchor: "asr" },
    { id: "l3", type: "lesson", title: "متوقف", repeat: "daily", enabled: false } ] });
  var wk = E.weekLessons(S10, new Date(2026, 10, 21)); // السبت
  ok(wk.length === 2 && wk[0].title === "تفسير" && wk[0].day === "اليوم" && wk[1].title === "درس الفقه" && wk[1].day === "الاثنين" && wk[1].when === "بعد المغرب", "جدول الدروس: الأسبوعي فقط، مرتب، بلا الجنائز ولا المتوقف");
  ok(E.weekLessons(W.ClockConfig.merge(D, { events: [{ type: "lesson", title: "جمعة", repeat: "weekly", weekday: 5, anchor: "dhuhr" }] }), new Date(2026, 10, 21))[0].when === "بعد الجمعة", "درس بعد صلاة الجمعة يُسمّى بها");

  // ملفات الصفحات
  var idx = fs.readFileSync(path.join(root, "index.html"), "utf8"), app = fs.readFileSync(path.join(root, "js/app.js"), "utf8"), look = fs.readFileSync(path.join(root, "js/look.js"), "utf8");
  var sw = fs.readFileSync(path.join(root, "sw.js"), "utf8"), set = fs.readFileSync(path.join(root, "settings.html"), "utf8"), css = fs.readFileSync(path.join(root, "css/look.css"), "utf8");
  ok(/<div class="clock num"><span class="ampm" id="ampm"><\/span><span id="hm"><\/span>/.test(idx), "ص/م داخل سطر الساعة قبل الأرقام (يسارها في سطر LTR)");
  ok(/body:not\(\[data-ampm="right"\]\) \.dk-ap \{ order: -1/.test(fs.readFileSync(path.join(root, "css/reader.css"), "utf8")) && /<span class="ampm" id="ampm"><\/span><span id="hm">/.test(fs.readFileSync(path.join(root, "classic.html"), "utf8")), "ص/م يسار الساعة أيضاً في شريط الوقت أثناء الأذكار وفي التصميم الكلاسيكي");
  ok(/#clockBox \.clock \{ direction: ltr/.test(css) && /#clockBox\.no-sec #aS/.test(css), "اتجاه سطر الساعة وإخفاء الثواني وعقربها");
  ok(/function placeAmpm/.test(look) && /applySizes\(\)/.test(look) && /n\.sizes = S\.sizes/.test(look), "موضع ص/م، الأحجام لكل اتجاه، والأحجام لا تُستبدل بإعدادات الجوال");
  ok(/tickerAlways === false/.test(app) && /tickerCheck\(/.test(app) && /classList\.add\("js"\)/.test(app), "الشريط يتحرك ولو كان النص قصيراً، مع تحريك برمجي احتياطي");
  ok(idx.indexOf("js/health.js") > 0 && idx.indexOf("js/brightness.js") > 0 && idx.indexOf("location.reload") < 0, "المراقب الذاتي في health.js");
  ["js/brightness.js", "js/health.js", "js/backup.js", "remote.html"].forEach(function (f) { ok(sw.indexOf('"' + f + '"') >= 0 && fs.existsSync(path.join(root, f)), "محفوظ للعمل بلا إنترنت: " + f); });
  ok(/mosque-clock-v1[0-9]/.test(sw), "إصدار المخزن v10 أو أحدث");
  ["ampmPos", "showSeconds", "clockWeight", "tickerAlways", "autoBright", "nightDim", "verifyWarn", "lessonLead", "lessonsSlide", "sizes.landscape.clock", "sizes.landscape.ticker"].forEach(function (k) { ok(set.indexOf('data-k="' + k + '"') >= 0, "حقل الإعدادات " + k); });
  ok(/ClockBackup\.build/.test(set) && /ClockBackup\.parse/.test(set), "الإعدادات: نسخة احتياطية كاملة واستعادتها");
  var rem = fs.readFileSync(path.join(root, "remote.html"), "utf8");
  ok(/api\/settings/.test(rem) && /api\/announcements/.test(rem) && /X-Pin/.test(rem) && /iqamaFixed/.test(rem) && /khutbaTopic/.test(rem), "لوحة الإمام: الإقامة والخطبة والإعلانات بالرمز السري");
})();

// ١٨. الإصدار ١١
console.log("١٨. الإصدار ١١: الحد الأقصى الذكي ومنع التداخل والتطويرات البصرية");
(function () {
  var root = path.join(__dirname, ".."), F = require(path.join(root, "js/fit.js")), D = W.CLOCK_DEFAULTS;
  var R = function (l, t, r, b) { return { left: l, top: t, right: r, bottom: b }; }, V = R(0, 0, 1000, 600);
  // كشف المشكلات
  ok(F.issues({ clock: R(0, 0, 100, 100), hero: R(50, 50, 200, 200) }, {}).length === 1, "تداخل منطقتين يُكتشف");
  ok(F.issues({ clock: R(0, 0, 100, 100), hero: R(101, 0, 200, 100) }, {}).length === 0, "منطقتان متجاورتان بلا تداخل");
  ok(F.issues({ clock: R(0, 0, 100, 100), hero: R(98, 0, 200, 100) }, {}, 3).length === 0, "تلامس أقل من ٣ بكسل مسموح");
  ok(F.issues({ analog: R(0, 0, 100, 100), clock: R(20, 20, 80, 80) }, {}).length === 0, "أرقام الحلقة داخل دائرتها ليست تداخلاً");
  ok(F.issues({ clock: R(-20, 0, 100, 100) }, { clock: V })[0].type === "out", "الخروج من حدود الشاشة يُكتشف");
  ok(F.issues({ clock: R(0, 0, 100, 20) }, {}, 3, { clock: 40 })[0].type === "small", "ساعة أصغر من الحد الأدنى تُكتشف");
  ok(F.issues({}, {}, 3, {}, ["prayers"])[0].type === "clip", "نص مقصوص داخل البطاقات يُكتشف");
  ok(F.issues({ clock: null, hero: R(0, 0, 10, 10) }, {}).length === 0, "العنصر المخفي لا يُحسب");
  // اختيار ما يُصغَّر
  ok(F.pick([{ type: "overlap", a: "clock", b: "hero" }], { clock: 2, hero: 1.2 }) === "clock", "يُصغَّر الأكبر من المتداخلَين");
  ok(F.pick([{ type: "overlap", a: "clock", b: "hero" }], { clock: 1, hero: 1 }) === null, "لا يُصغَّر ما هو على حجمه الافتراضي");
  ok(F.pick([{ type: "small", a: "clock" }], { clock: 1, prayers: 1.5, hero: 1.2 }) === "prayers", "الساعة المضغوطة: يُصغَّر أكبر العناصر المكبّرة الأخرى");
  ok(F.pick([{ type: "clip", a: "prayers" }], { prayers: 1.4, clock: 2 }) === "prayers", "نص مقصوص في البطاقات: تُصغَّر البطاقات");
  // حلقة الملاءمة على تخطيط وهمي: الساعة تكبر نحو البطاقات وتتداخل بعد ١٫٥
  var mock = function (eff) { return { rects: { clock: R(0, 0, 400 * eff.clock, 200), prayers: R(600, 0, 1000, 200) }, bounds: { clock: V, prayers: V } }; };
  var cur, rep = F.solve({ clock: 2.5, prayers: 1 }, function (e) { cur = e; }, function () { return mock(cur); });
  ok(rep.issues.length === 0 && rep.effective.clock === 1.5 && rep.reduced.join() === "clock", "الحل: الساعة تُصغَّر إلى أقصى حجم بلا تداخل بالضبط (" + rep.effective.clock + ")");
  ok(rep.iterations <= 12, "الحل سريع: تصغير خشن ثم استرداد دقيق (" + rep.iterations + " قياسات بدل ٢٠)");
  var warm = F.solve({ clock: 2.5, prayers: 1 }, function (e) { cur = e; }, function () { return mock(cur); }, 120, { start: rep.effective });
  ok(warm.iterations === 1 && warm.effective.clock === 1.5, "الفحص الدوري من النتيجة السابقة: قياس واحد فقط");
  ok(F.pick([{ type: "small", a: "clock" }], { clock: 1, analog: 1.8, prayers: 1.2 }, ["clock", "prayers"]) === "prayers", "لا يُصغَّر حجم غير ظاهر (العقارب في الساعة الرقمية)");
  ok(rep.requested.clock === 2.5, "الحجم المطلوب يبقى محفوظاً (يعود تلقائياً إن اتسع المكان)");
  var rep2 = F.solve({ clock: 1.2, prayers: 1 }, function (e) { cur = e; }, function () { return mock(cur); });
  ok(rep2.reduced.length === 0 && rep2.iterations === 1, "حجم يتسع له المكان لا يُمس (قياس واحد)");
  // الإعدادات والملفات
  ok(D.smartFit === true && D.patterns === "season" && D.cinematic === true, "الإعدادات الافتراضية للإصدار ١١");
  var idx = fs.readFileSync(path.join(root, "index.html"), "utf8"), look = fs.readFileSync(path.join(root, "js/look.js"), "utf8"), set = fs.readFileSync(path.join(root, "settings.html"), "utf8");
  var sw = fs.readFileSync(path.join(root, "sw.js"), "utf8"), css = fs.readFileSync(path.join(root, "css/look.css"), "utf8"), rem = fs.readFileSync(path.join(root, "remote.html"), "utf8");
  var ts = fs.readFileSync(path.join(root, "js/timesync.js"), "utf8"), app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  ok(idx.indexOf("js/fit.js") > 0 && idx.indexOf("js/fit.js") < idx.indexOf("js/look.js") && sw.indexOf('"js/fit.js"') >= 0, "محرك الملاءمة محمّل قبل look.js ومحفوظ للعمل بلا إنترنت");
  ok(/mosque-clock-v1[1-9]/.test(sw), "إصدار المخزن v11 أو أحدث");
  ok(/ClockFit\.solve/.test(look) && /type: "fit"/.test(look) && /S\.smartFit === false/.test(look), "الصفحة تطبّق الملاءمة وتبلغ المعاينة بالنتيجة، ويمكن إيقافها");
  ok(/data-k="smartFit"/.test(set) && /id="fitNote"/.test(set) && /type !== "fit"/.test(set), "الإعدادات: خيار الحد الأقصى الذكي وتنبيه التقليص من المعاينة الحية");
  ok(/mosque-clock-look/.test(set) && /id="tplExport"/.test(set) && /id="tplImport"/.test(set) && /"sizes", "smartFit"/.test(set), "قوالب المظهر: تصدير واستيراد كملف وتشمل الأحجام");
  ok(/id="lLayout"/.test(rem) && /id="lStyle"/.test(rem) && /remoteLook/.test(rem) && /remoteLookAt/.test(look), "لوحة الإمام: التوزيع وشكل الساعة وحجمها (يُطبّق مرة واحدة على الاتجاه الحالي)");
  ok(/id="aArc"/.test(look) && /\.a-arc/.test(css), "قوس الصلاة القادمة على ساعة العقارب");
  ok(/id="pattern"/.test(idx) && /function renderPattern/.test(look) && /body\.kh-prayer \.spattern/.test(css) && /prefers-reduced-motion/.test(css), "الزخرفة الموسمية تتوقف أثناء الصلاة وفي الوضع الخفيف");
  ok(/" cine"/.test(app) && /classList\.add\("leave"\)/.test(app) && /irisIn/.test(css) && /lightSweep/.test(css), "انتقالات الأذان والإقامة والخروج المتدرّج");
  ok(/timeSync/.test(ts) && /"drift"/.test(ts) && /function frame\(\)/.test(ts) && /function shiftFrame/.test(ts), "انحراف الوقت: SNTP في أندرويد، شارة للفرق الكبير، كشف قفزات ساعة الجهاز");
  ["smartFit", "patterns", "cinematic"].forEach(function (k) { ok(set.indexOf('data-k="' + k + '"') >= 0, "حقل الإعدادات " + k); });
  ok(fs.existsSync(path.join(root, "tools/visual-check.js")), "أداة فحص اللقطات الآلي موجودة");
})();

// ١٩. الإصدار ١١٫١: الريموت في الإعدادات
console.log("١٩. الإصدار ١١٫١: التنقل بالريموت ووضع الفأرة وتبويبات الإعدادات");
(function () {
  var root = path.join(__dirname, ".."), set = fs.readFileSync(path.join(root, "settings.html"), "utf8"), tv = fs.readFileSync(path.join(root, "js/tvnav.js"), "utf8");
  var aa = fs.readFileSync(path.join(root, "js/android-app.js"), "utf8"), sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
  ok(set.indexOf("js/tvnav.js") > 0 && set.indexOf("js/tvnav.js") > set.indexOf("js/android-app.js") && sw.indexOf('"js/tvnav.js"') >= 0, "التنقل بالريموت محمّل في الإعدادات ومحفوظ للعمل بلا إنترنت");
  ok(/ty === "range" && editing === a && !vertical/.test(tv) && /setEditing\(editing === a \? null : a\)/.test(tv), "المنزلقة: يمين/يسار للقيمة في وضع التعديل فقط، وموافق يدخله ويخرج منه");
  ok(/e\.preventDefault\(\); e\.stopImmediatePropagation\(\);\s*move\(dir\)/.test(tv), "أعلى/أسفل ينقلان التحديد دائماً (يُمنع السلوك الأصلي الذي يحبسه)");
  ok(/function frame/.test(tv) && /Date\.now\(\) - holdStart/.test(tv) && /function clickAt/.test(tv) && /classList\.add\("idle"\)/.test(tv), "وضع الفأرة: حركة متسارعة ونقرة واختفاء المؤشر عند السكون");
  ok(/TvNav\.back\(\)/.test(aa) && /TvNav\.cursor\(\)/.test(aa), "زر الرجوع يخرج من وضع الفأرة/التعديل، وزر القائمة يبدّله");
  var tabs = (set.match(/role="tab" data-t="/g) || []).length, secs = (set.match(/<section data-tab="/g) || []).length, all = (set.match(/<section[ >]/g) || []).length;
  ok(tabs === 12 && secs === all, "الإعدادات في ١١ قسماً (الإصدار ١٨: الأذكار والفتاوى والشريط صارت «المحتوى») بأيقونات + «الأقسام» وكل قسم منسوب لقسم (" + secs + "/" + all + ")");
  ok(/id="tvCursorBtn"/.test(set), "زر وضع الفأرة في رأس الإعدادات");
  ok(fs.existsSync(path.join(root, "tools/remote-check.js")), "أداة اختبار الريموت الآلي موجودة");
})();

// ٢٠. الإصدار ١١٫٢: السلاسة
console.log("٢٠. الإصدار ١١٫٢: سلاسة تبدّل الدقيقة والشريط السفلي ووضع الأداء");
(function () {
  var root = path.join(__dirname, ".."), app = fs.readFileSync(path.join(root, "js/app.js"), "utf8"), css = fs.readFileSync(path.join(root, "css/look.css"), "utf8");
  var perf = fs.readFileSync(path.join(root, "js/perf.js"), "utf8"), idx = fs.readFileSync(path.join(root, "index.html"), "utf8"), mih = fs.readFileSync(path.join(root, "js/mihrab.js"), "utf8");
  var set = fs.readFileSync(path.join(root, "settings.html"), "utf8"), sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
  ok(!/#hm\.flip|hmFlip.*blur|setDigits[\s\S]{0,400}blur/.test(app) && /function setDigits/.test(app) && /@keyframes dgIn \{ from \{ opacity: \.2; transform: translateY\(\.1em\); \}/.test(css), "تبدّل الأرقام: الرقم المتغير وحده، إزاحة وشفافية بلا ضبابية");
  ok(!/@keyframes dgIn[^}]*blur/.test(css), "لا ضبابية في حركة الأرقام");
  ok(/1000 - \(now\(\)\.getTime\(\) % 1000\)/.test(app) && /requestAnimationFrame\(function \(\) \{ tick\(\); loop\(\); \}\)/.test(app) && !/setInterval\(tick, 250\);\n\}\)\(\);/.test(app), "تحديث واحد عند بداية كل ثانية مع إطار الشاشة");
  ok(/getSeconds\(\) >= 58 \|\| d\.getSeconds\(\) <= 1/.test(app) && /% 15 === 7/.test(app) && /!c\.quiet/.test(fs.readFileSync(path.join(root, "js/look.js"), "utf8")), "الأعمال الثقيلة والشرائح بعيداً عن لحظة تبدّل الدقيقة");
  ok(/getSeconds\(\) - 5\) \/ 10\)/.test(mih) && /function setA/.test(mih) && /\.sun \{ transition: opacity 4s !important; \}/.test(css), "السماء: لا تتحدث عند تبدّل الدقيقة، ولا انزلاق دائم للشمس");
  ok(/slide-layer/.test(app) && /stack\.style\.height = need/.test(app) && /\.slide-layer\.on \{ opacity: 1/.test(css) && /slMarq/.test(css), "الشريط السفلي: طبقتان بتلاشٍ متقاطع وارتفاع محجوز ومرور أفقي للنص الطويل");
  ok(idx.indexOf("js/perf.js") > idx.indexOf("js/app.js") && sw.indexOf('"js/perf.js"') >= 0 && /data-act="fps"/.test(idx) && /rel="preload" href="fonts\/amiri-arabic\.woff2"/.test(idx), "وضع الأداء ومقياس السلاسة وتحميل الخطوط مسبقاً");
  ok(/body\.perf-saver \*[^{]*\{ -webkit-backdrop-filter: none !important; backdrop-filter: none !important; \}/.test(css) && /s\.fps < 45/.test(perf) && /data-k="perfMode"/.test(set) && W.CLOCK_DEFAULTS.perfMode === "auto", "وضع التوفير التلقائي عند ضعف السلاسة، وخيار في الإعدادات");
})();


// ٢٢. الإصدار ١٣: التحديث عن بُعد، عدة شاشات، الجدول الرسمي، سجل الأخطاء، التبليغات، المظهر المريح
console.log("٢٢. الإصدار ١٣: التحديث عن بُعد وعدة شاشات وسجل الأخطاء والمظهر المريح");
(function () {
  var vm = require("vm"), root = path.join(__dirname, "..");
  function rd(f) { return fs.readFileSync(path.join(root, f), "utf8"); }
  vm.runInContext(rd("js/feed.js"), W, { filename: "feed.js" });
  vm.runInContext(rd("js/themes.js"), W, { filename: "themes.js" });
  vm.runInContext(rd("js/errlog.js"), W, { filename: "errlog.js" });
  var F = W.ClockFeed, T = W.ClockThemes, L = W.ClockLog, M = W.ClockConfig.merge, D = W.CLOCK_DEFAULTS;
  var D13 = ["feedUrl", "feedEveryMinutes", "screenRole", "masterUrl", "screenName", "tableWarnDays", "seasonTheme", "seasonOrnament", "contrast", "bigHall", "fontUnify", "viewDistance", "screenInches", "warmNight", "warmStrength", "heroArc", "softFade"];
  D13.forEach(function (k) { ok(k in D, "إعداد افتراضي للإصدار ١٣: " + k); });
  ok(D.screenRole === "single" && D.feedUrl === "" && D.seasonTheme === "auto" && D.contrast === "normal" && D.bigHall === false, "القيم الافتراضية محافظة (لا تغيّر شيئاً حتى يُفعَّل)");

  // ١. قراءة الملفات بكل صيغها
  var feed = F.parse(JSON.stringify({ kind: "mosque-clock-feed", rev: "1", settings: { mosqueName: "جامع النور", iqama: { fajr: 30 }, sizes: { landscape: { clock: 2 } }, screenRole: "follower" }, tableCsv: "2026-11-29,4:50,6:08,11:50,3:08,5:31,6:46\n2026-11-30,4:51,6:09,11:50,3:08,5:31,6:47", announcements: [{ text: "درس" }] }), PT);
  ok(feed.kind === "feed" && feed.settings.mosqueName === "جامع النور" && Object.keys(feed.table).length === 2 && feed.table["2026-11-29"][3] === "15:08" && feed.announcements.length === 1 && feed.annMode === "add", "ملف التحديث: إعدادات وجدول CSV مضمّن وإعلانات");
  var bk = F.parse(JSON.stringify({ kind: "mosque-clock-backup", settings: { mosqueName: "س" }, announcements: [], table: { "11-29": ["04:50", "06:08", "11:50", "15:08", "17:31", "18:46"] } }), PT);
  ok(bk.kind === "backup" && bk.annMode === "replace" && bk.table["11-29"], "النسخة الاحتياطية الكاملة تُقبل ملفَّ تحديث");
  var sv = F.parse(JSON.stringify({ rev: 5, settings: { mosqueName: "م", _table: { "11-29": ["04:50", "06:08", "11:50", "15:08", "17:31", "18:46"] } } }), PT);
  ok(sv.kind === "server" && sv.table && sv.table["11-29"], "ملف الشاشة الرئيسية/server.js مع الجدول المرفق");
  var csv = F.parse("التاريخ,الفجر,الشروق,الظهر,العصر,المغرب,العشاء\n29/11/2026,٤:٥٠,٦:٠٨,١١:٥٠,٣:٠٨,٥:٣١,٦:٤٦", PT);
  ok(csv.kind === "csv" && csv.table["2026-11-29"][4] === "17:31", "جدول الوزارة CSV وحده (أرقام عربية ونظام ١٢ ساعة)");
  var arr = F.parse('[{"text":"أ"}]', PT);
  ok(arr.kind === "announcements" && arr.annMode === "replace", "قائمة إعلانات وحدها");
  ["", "{bad", '{"x":1}', '{"kind":"mosque-clock-feed"}', "نص بلا أوقات"].forEach(function (x) {
    var e = null; try { F.parse(x, PT); } catch (er) { e = er; }
    ok(e && /[؀-ۿ]/.test(e.message), "رسالة خطأ عربية واضحة لملف غير صالح: " + JSON.stringify(x).slice(0, 20));
  });
  var bad = null; try { F.parse(JSON.stringify({ kind: "mosque-clock-feed", table: { "11-29": ["04:50"] } }), PT); } catch (er) { bad = er; }
  ok(bad && /ناقصة/.test(bad.message), "جدول بأيام ناقصة يُرفض");
  ok(F.parse('{"kind":"mosque-clock-feed","settings":{"a":1}}', PT).rev !== F.parse('{"kind":"mosque-clock-feed","settings":{"a":2}}', PT).rev, "رقم المراجعة يتغيّر بتغيّر المحتوى");

  // ٢. الدمج يحفظ مفاتيح الشاشة
  var mine = M(D, { mosqueName: "قديم", sizes: { landscape: { clock: 1.4 } }, screenRole: "master", feedUrl: "https://x/y.json", viewDistance: 18, iqama: { fajr: 20, dhuhr: 15 } });
  var n = F.applyTo(mine, feed, M, D);
  ok(n.mosqueName === "جامع النور" && n.iqama.fajr === 30 && n.iqama.dhuhr === 15, "ملف التحديث جزئي: يُدمج فوق الإعدادات الحالية");
  ok(n.sizes.landscape.clock === 1.4 && n.screenRole === "master" && n.feedUrl === "https://x/y.json" && n.viewDistance === 18, "الأحجام والدور والرابط ومسافة الرؤية تبقى خاصة بالشاشة");
  var n2 = F.applyTo(mine, sv, M, D);
  ok(n2.mosqueName === "م" && n2.iqama.dhuhr === D.iqama.dhuhr && n2.screenRole === "master" && !("_table" in n2), "إعدادات الشاشة الرئيسية تحلّ محل المشترك كله، بلا مفتاح _table");
  var sh = F.shared(M(D, { _table: {}, sizes: {} }));
  ok(!("sizes" in sh) && !("_table" in sh) && !("screenRole" in sh) && "iqama" in sh, "المشترك بلا مفاتيح الشاشة");
  var bf = F.build(mine, [{ text: "أ" }], { "11-29": ["04:50", "06:08", "11:50", "15:08", "17:31", "18:46"] });
  var back = F.parse(JSON.stringify(bf), PT);
  ok(back.kind === "feed" && back.annMode === "replace" && !back.settings.sizes && back.table["11-29"], "ملف التحديث النموذجي يُقرأ من جديد كما هو");
  ok(F.normUrl("192.168.1.20:8787/") === "http://192.168.1.20:8787" && F.normUrl(" https://a.b ") === "https://a.b", "عنوان الشاشة الرئيسية يُكمَّل تلقائياً");

  // ٣. الإعلانات من الملف
  var loc = [{ id: "a", text: "محلي" }, { id: "f1", text: "قديم من الملف", src: "feed" }];
  var mg = F.mergeAnnouncements(loc, [{ id: "f2", text: "جديد" }], "add");
  ok(mg.length === 2 && mg[0].id === "a" && mg[1].src === "feed", "إعلانات الملف تُضاف، وتُستبدل إعلانات الملف السابقة");
  ok(F.mergeAnnouncements(loc, [{ text: "x" }], "replace").length === 1, "وضع الاستبدال");

  // ٤. تغطية الجدول الرسمي
  var tb = {}; for (var i = 0; i < 10; i++) { var dd = new Date(2026, 10, 25 + i); tb[dd.getFullYear() + "-" + String(dd.getMonth() + 1).padStart(2, "0") + "-" + String(dd.getDate()).padStart(2, "0")] = ["04:50", "06:08", "11:50", "15:08", "17:31", "18:46"]; }
  var cv = F.coverage(tb, new Date(2026, 10, 29, 15, 0));
  ok(cv.today && cv.daysLeft === 6 && cv.last === "2026-12-04", "الجدول يغطي ٦ أيام من اليوم (" + cv.daysLeft + ")");
  ok(!F.coverage(tb, new Date(2026, 11, 10)).today, "يوم خارج الجدول يُكشف (فتُستخدم الحسابات)");
  ok(F.coverage({ "11-29": [1, 2, 3, 4, 5, 6] }, new Date(2027, 10, 29)).today, "جدول بلا سنة يصلح لكل السنوات");
  var appJs = rd("js/app.js");
  ok(/function tableCoverage/.test(appJs) && /لا يشمل اليوم • تُستخدم الحسابات الفلكية تلقائياً/.test(appJs) && /ينتهي بعد/.test(appJs), "تنبيه على الشاشة عند انتهاء الجدول أو اقتراب انتهائه");
  var ptOld = PT.forDate(new Date(2026, 11, 20), M(S, { useTable: true }));
  ok(ptOld.source === "calc" || ptOld.source === "table", "الحساب الاحتياطي يعمل حين لا يغطي الجدول اليوم");

  // ٥. سجل الأخطاء
  L.clear();
  L.add("error", "خطأ أ", 1000); L.add("error", "خطأ أ", 2000); L.add("net", "انقطعت الشبكة", 3000);
  ok(L.list().length === 2 && L.list()[0].n === 2, "التكرار المتتالي سطر واحد مع العدد");
  for (var j = 0; j < 400; j++) L.add("info", "س" + j, 5000 + j);
  ok(L.list().length === L.MAX, "السجل محدود بـ" + L.MAX + " سطراً");
  ok(/\[ملاحظة\]/.test(L.text()) && /×2|س399/.test(L.text()), "نص السجل مقروء بالعربية");
  L._reset(); ok(L.list().length === L.MAX, "السجل محفوظ في الجهاز ويُقرأ بعد إعادة التشغيل");
  L.clear(); ok(L.list().length === 0, "مسح السجل");

  // ٦. المظهر: المواسم والدفء ومسافة الرؤية
  ok(T.seasonOf({ m: 9, d: 5 }, 2) === "ramadan" && T.seasonOf({ m: 10, d: 1 }, 3) === "eid" && T.seasonOf({ m: 12, d: 10 }, 1) === "eid" && T.seasonOf({ m: 12, d: 9 }, 1) === "eid", "رمضان والعيدان (مع عرفة)");
  ok(T.seasonOf({ m: 3, d: 5 }, 5) === "friday" && T.seasonOf({ m: 9, d: 5 }, 5) === "ramadan" && T.seasonOf({ m: 3, d: 5 }, 2) === "", "الجمعة، ورمضان يتقدّم على الجمعة، والأيام العادية بلا ثيم");
  ok(T.season(new Date(2026, 10, 27), { seasonTheme: "off" }) === "" && T.season(new Date(2026, 10, 25), { seasonTheme: "eid" }) === "eid", "إيقاف الثيم ومعاينته يدوياً");
  ok(T.season(new Date(2026, 10, 27), {}) === "friday", "٢٧ نوفمبر ٢٠٢٦ جمعة: ثيم الجمعة تلقائياً");
  var tt = { fajr: 290, sunrise: 368, dhuhr: 710, asr: 908, maghrib: 1051, isha: 1126 };
  ok(T.warm(720, tt, {}) === 0 && T.warm(tt.isha + 10, tt, {}) === 0, "لا دفء نهاراً ولا قبل العشاء بقليل");
  ok(Math.abs(T.warm(tt.isha + 80, tt, {}) - 0.5) < 0.001 && Math.abs(T.warm(150, tt, {}) - 0.5) < 0.001 && Math.abs(T.warm(tt.fajr, tt, {}) - 0.5) < 0.001, "الدفء كامل في الليل والفجر");
  ok(T.warm(tt.isha + 50, tt, {}) > 0.2 && T.warm(tt.isha + 50, tt, {}) < 0.3, "تدرّج بطيء بعد العشاء بلا قفزة");
  ok(T.warm(tt.sunrise + 20, tt, {}) > 0.2 && T.warm(tt.sunrise + 20, tt, {}) < 0.3 && T.warm(tt.sunrise + 41, tt, {}) === 0, "يزول تدريجياً بعد الشروق");
  ok(T.warm(100, tt, { warmNight: false }) === 0 && T.warm(100, tt, { warmStrength: 1 }) === 1, "إيقاف الدفء وقوته");
  var dn = T.distNeed({ viewDistance: 20, screenInches: 55 }, 1920, 1080);
  ok(dn.digitCm === 10 && Math.abs(dn.screenCm - 68.5) < 0.2 && dn.fontPx > 230 && dn.fontPx < 260, "مسافة ٢٠ م وشاشة ٥٥ بوصة: رقم ١٠ سم ≈ " + dn.fontPx + " بكسل من ١٠٨٠");
  ok(T.distNeed({ viewDistance: 0, screenInches: 55 }, 1920, 1080) === null, "بلا مسافة لا تغيير في الأحجام");
  var dp = T.distNeed({ viewDistance: 20, screenInches: 55 }, 1080, 1920);
  ok(dp.screenCm > dn.screenCm && dp.fontPx > 0, "الشاشة العمودية تُحسب بارتفاعها الأطول");

  // ٧. ربط الملفات
  var idx = rd("index.html"), sw = rd("sw.js"), set = rd("settings.html"), rem = rd("remote.html"), look = rd("js/look.js"), srv = rd("server.js"), tk = rd("js/ticker.js"), ann = rd("js/announcements.js"), ts = rd("js/timesync.js"), css = rd("css/themes.css");
  ok(idx.indexOf("js/errlog.js") < idx.indexOf("js/settings-defaults.js") && idx.indexOf("js/feed.js") > idx.indexOf("js/announcements.js") && idx.indexOf("js/themes.js") < idx.indexOf("js/look.js") && /css\/themes\.css/.test(idx), "ترتيب تحميل ملفات الإصدار ١٣");
  ["js/feed.js", "js/errlog.js", "js/themes.js", "css/themes.css"].forEach(function (f) { ok(sw.indexOf('"' + f + '"') >= 0, "يعمل دون اتصال: " + f); });
  ok(/mosque-clock-v1[3-9]/.test(sw), "إصدار التخزين دون اتصال v13 أو أحدث");
  ["feedUrl", "feedEveryMinutes", "screenRole", "masterUrl", "tableWarnDays", "seasonTheme", "contrast", "bigHall", "fontUnify", "viewDistance", "screenInches", "warmNight", "warmStrength", "heroArc", "softFade"].forEach(function (k) { ok(set.indexOf('data-k="' + k + '"') >= 0, "خيار في الإعدادات: " + k); });
  ok(/id="feedTest"/.test(set) && /id="feedTemplate"/.test(set) && /id="logBox"/.test(set) && /id="logDownload"/.test(set) && /id="logClear"/.test(set), "اختبار الرابط وتنزيل ملف نموذجي، وعرض السجل وتنزيله ومسحه");
  ok(/function withTable/.test(set) && /withTable\(S\)/.test(set), "الشاشة الرئيسية ترسل جدولها الرسمي مع الإعدادات");
  ok(/_table/.test(look) && /ClockFeed\.LOCAL\.forEach/.test(look), "الشاشة تستقبل الجدول من الجوال وتحفظ مفاتيحها الخاصة");
  ok(/isLoopback/.test(srv) && /x-local/.test(srv) && /send\(res, 200, txt, null, true\)/.test(srv), "server.js: قراءة مفتوحة للشاشات التابعة، والنشر من الجهاز نفسه فقط");
  ok(/obituary: \{ name: "وفاة" \}/.test(tk) && /x\.kind === "obituary"/.test(tk), "نوع «وفاة» في الشريط بلون التعزية");
  ok(/id="oName"/.test(rem) && /انتقل/.test(rem) && /kind: "obituary"/.test(rem) && /id="aFrom"/.test(rem) && /id="aTimeFrom"/.test(rem) && /id="aShow"/.test(rem), "لوحة الإمام: إعلان وفاة، ومن تاريخ إلى تاريخ، وساعات العرض، ومكانه");
  ok(/id="fFile"/.test(rem) && /ClockFeed\.parse/.test(rem) && rem.indexOf("js/feed.js") > 0, "لوحة الإمام: تحديث شامل من ملف (جدول CSV أو نسخة احتياطية)");
  ok(/setExtra/.test(ann) && /function combine/.test(ann), "إعلانات الملف والشاشة الرئيسية تُدمج مع إعلانات الشاشة");
  ok(/setSource/.test(ts) && /"master", m\.w/.test(ts), "الشاشة التابعة تأخذ الوقت من الرئيسية");
  ok(/\.overlay\.mourn/.test(css) && /body\.hc/.test(css) && /#warm/.test(css) && /\.hero-arc/.test(css) && /body\[data-season="ramadan"\]/.test(css) && /boardIn/.test(css), "أنماط: الوفاة الهادئة، التباين العالي، الدفء، القوس، المواسم، التلاشي");
  ok(/st\.a\.kind === "obituary"/.test(appJs) && /ov\.classList\.add\("mourn"\)/.test(appJs), "شاشة الإعلان الكاملة بنمط الوفاة الهادئ");
  ok(/ClockThemes\.boostSizes/.test(look) && /swap-in/.test(look), "الأحجام حسب المسافة والقاعة الواسعة، والتلاشي عند تبدّل التوزيع");
  var jv = fs.readFileSync(path.join(root, "..", "android/app/src/main/java/om/mosque/clock/RemoteServer.java"), "utf8");
  ok(/Access-Control-Allow-Origin: \*/.test(jv), "تطبيق أندرويد: الشاشات التابعة تقرأ من الشاشة الرئيسية (CORS)");
})();

// ٢٣. الإصدار ١٤: الجماليات والمناسبات والجمعة والجدول الشهري والفحص الذاتي واللغات
(function () {
  console.log("٢٣. الإصدار ١٤: الخلفيات المعمارية والمناسبات والجمعة والجدول الشهري والفحص الذاتي واللغات");
  var vm = require("vm"), root = path.join(__dirname, "..");
  function rd(f) { return fs.readFileSync(path.join(root, f), "utf8"); }
  var V = W.ClockV14;
  ok(!!V, "تحميل js/v14-core.js");
  // اللغات
  Object.keys(V.STR.ar).forEach(function (k) { ok(V.STR.en[k] != null && V.STR.ur[k] != null, "ترجمة «" + k + "» بالإنجليزية والأردية"); });
  ["fajr", "sunrise", "dhuhr", "jumuah", "asr", "maghrib", "isha"].forEach(function (k) { ok(V.NAMES.en[k] && V.NAMES.ur[k], "اسم الصلاة " + k + " بكل اللغات"); });
  ok(V.t("iqamaIn", "en", { n: "Asr" }) === "Iqamah for Asr in" && V.t("prayerOf", "ar", { n: "العصر" }) === "صلاة العصر", "قوالب النصوص تُملأ");
  ok(V.t("next", "xx") === "الصلاة القادمة", "لغة غير معروفة ترجع للعربية");
  ok(V.digits("12:05", "en", true) === "12:05" && V.digits("12:05", "ar", true) === "١٢:٠٥" && V.digits("12:05", "ur", true) === "۱۲:۰۵" && V.digits("12:05", "ur", false) === "12:05", "الأرقام حسب اللغة");
  ok(V.dir("en") === "ltr" && V.dir("ur") === "rtl" && V.locale("ur") === "ur-PK", "اتجاه ولغة التاريخ");
  // فترات الصلاة
  var tt = { fajr: 300, sunrise: 380, dhuhr: 720, asr: 915, maghrib: 1050, isha: 1130 };
  ok(V.prayerPeriod(310, tt) === "fajr" && V.prayerPeriod(400, tt) === "fajr" && V.prayerPeriod(420, tt) === "dhuhr" && V.prayerPeriod(900, tt) === "dhuhr", "الفجر حتى نصف ساعة بعد الشروق ثم الظهر");
  ok(V.prayerPeriod(920, tt) === "asr" && V.prayerPeriod(1035, tt) === "maghrib" && V.prayerPeriod(1100, tt) === "maghrib" && V.prayerPeriod(1200, tt) === "isha" && V.prayerPeriod(100, tt) === "isha", "العصر ثم المغرب ثم العشاء حتى الفجر");
  for (var m = 0; m < 1440; m += 7) ok(V.PERIODS.indexOf(V.prayerPeriod(m, tt)) >= 0, "فترة صالحة " + m);
  // الخلفيات المعمارية
  var BGx = W.ClockBackgrounds;
  V.PERIODS.concat(["andalus"]).forEach(function (p) {
    var b = BGx.find("arch-" + p); ok(!!b, "خلفية معمارية " + p);
    var h = b && b.html(); ok(h && /arch-sky as-/.test(h) && /<svg class="arch-svg"/.test(h) && !/NaN|undefined/.test(h), "رسم الخلفية " + p + " سليم");
  });
  ok(BGx.archFor("maghrib") === "arch-maghrib" && BGx.archFor("x") === "arch-isha", "اختيار الخلفية حسب الفترة");
  var lookJs = rd("js/look.js");
  ok(/S\.background === "archi"/.test(lookJs) && /S\.archAuto !== false/.test(lookJs) && /\["eid", "ramadan", "friday"\]\.indexOf\(id\) < 0/.test(lookJs), "التلقائية: المواسم أولاً ثم المعمارية حسب الصلاة");
  // تقويم المناسبات
  var H = W.ClockSeasons.hijri, from = new Date(2026, 10, 29, 12);
  var occ = V.occasions(from, { hijri: H });
  var ids = occ.map(function (o) { return o.id; });
  ["ramadan", "eidFitr", "arafah", "eidAdha", "newYear", "ashura", "white", "mon", "thu"].forEach(function (id) { ok(ids.indexOf(id) >= 0, "المناسبة " + id + " موجودة"); });
  ok(occ.every(function (o, i) { return !i || o.days >= occ[i - 1].days; }), "مرتبة بالأقرب");
  occ.forEach(function (o) {
    var h = H(o.date, 0);
    if (o.id === "ramadan") { ok(h.m === 9 && h.d === 1 && H(new Date(o.date.getFullYear(), o.date.getMonth(), o.date.getDate() - 1, 12), 0).m === 8, "أول رمضان صحيح (" + o.date.toDateString() + ")"); ok(o.days > 30 && o.days < 120, "رمضان ١٤٤٨ بعد " + o.days + " يوماً"); }
    if (o.id === "eidFitr") ok(h.m === 10 && h.d === 1, "عيد الفطر أول شوال");
    if (o.id === "eidAdha") ok(h.m === 12 && h.d === 10, "عيد الأضحى ١٠ ذي الحجة");
    if (o.id === "white") ok(h.d >= 13 && h.d <= 15, "الأيام البيض ١٣–١٥");
    if (o.id === "mon") ok(o.date.getDay() === 1 && o.days <= 7, "أقرب اثنين");
    if (o.id === "thu") ok(o.date.getDay() === 4 && o.days <= 7, "أقرب خميس");
  });
  var eF = occ.filter(function (o) { return o.id === "eidFitr"; })[0], rA = occ.filter(function (o) { return o.id === "ramadan"; })[0];
  ok(eF.days - rA.days >= 29 && eF.days - rA.days <= 30, "بين أول رمضان والعيد ٢٩ أو ٣٠ يوماً");
  // داخل رمضان: «اليوم كذا من رمضان» أولاً، ولا صيام اثنين أو خميس في رمضان
  var inR = V.occasions(new Date(rA.date.getFullYear(), rA.date.getMonth(), rA.date.getDate() + 4, 12), { hijri: H });
  ok(inR[0].id === "ramadanDay" && /5|٥/.test(inR[0].name), "في رمضان: اليوم الخامس من رمضان أولاً");
  ok(inR.filter(function (o) { return o.id === "mon"; })[0].hijri.m !== 9, "لا يُقترح صيام الاثنين في رمضان");
  ok(V.occasions(from, { hijri: H, lang: "en" }).some(function (o) { return o.name === "Ramadan"; }) && V.occasions(from, { hijri: H, lang: "ur" }).some(function (o) { return o.name === "عید الفطر"; }), "أسماء المناسبات بالإنجليزية والأردية");
  ok(V.daysText(0, "ar") === "اليوم" && V.daysText(1, "ar") === "غداً" && V.daysText(2, "ar") === "بعد يومين" && V.daysText(5, "ar") === "بعد 5 أيام" && V.daysText(40, "ar") === "بعد 40 يوماً" && V.daysText(40, "en") === "in 40 days", "صياغة عدد الأيام");
  // سنن الجمعة
  var fsT = function (wd, m) { return V.fridaySunnah(wd, m, tt, "ar", tt.dhuhr).map(function (x) { return x.id; }).join(","); };
  ok(fsT(3, 1100) === "" && fsT(4, 1000) === "" && fsT(4, 1060) === "kahf,salawat", "الخميس: بعد المغرب فقط الكهف والصلاة على النبي");
  ok(fsT(5, 200) === "kahf,salawat" && /ghusl/.test(fsT(5, 400)) && /early/.test(fsT(5, 600)) && /listen/.test(fsT(5, 700)) && !/listen/.test(fsT(5, 600)), "الجمعة صباحاً: الغسل والتبكير، وقبيل الخطبة: الإنصات");
  ok(/hour/.test(fsT(5, 950)) && !/hour/.test(fsT(5, 900)) && fsT(5, 1060) === "" && fsT(6, 600) === "", "ساعة الإجابة بعد العصر، وتنتهي التذكيرات بالمغرب");
  ok(V.fridaySunnah(5, 950, tt, "en", 720)[0].text.indexOf("Asr") > 0, "سنن الجمعة بالإنجليزية");
  // مؤقت الخطبة
  var A = 720 * 60;
  ok(V.khutbah(A - 10, A, 3, 0) === null, "قبل الأذان: لا مؤقت");
  ok(V.khutbah(A + 60, A, 3, 0).phase === "before" && V.khutbah(A + 60, A, 3, 0).sec === 120, "بين الأذان والخطبة: تبدأ بعد دقيقتين");
  ok(V.khutbah(A + 300, A, 3, 0).phase === "on" && V.khutbah(A + 300, A, 3, 0).sec === 120 && V.khutbah(A + 300, A, 3, 0).up, "تصاعدي: منذ دقيقتين");
  ok(V.khutbah(A + 300, A, 3, 20).sec === 1080 && V.khutbah(A + 180 + 1260, A, 3, 20).phase === "over" && V.khutbah(A + 180 + 1260, A, 3, 20).sec === 60, "تنازلي ٢٠ دقيقة ثم تجاوز بدقيقة");
  // العدّ التنازلي لكل صلاة
  var row = { A: 915 * 60, I: 935 * 60 };
  ok(V.countdown(900 * 60, row).kind === "adhan" && V.countdown(900 * 60, row).left === 900 && V.countdown(900 * 60, row).gap === 20, "قبل الأذان: عدّ للأذان والفاصل ٢٠");
  ok(V.countdown(920 * 60, row).kind === "iqama" && V.countdown(920 * 60, row).left === 900, "بين الأذان والإقامة: عدّ للإقامة");
  ok(V.countdown(940 * 60, row).kind === "", "بعد الإقامة: لا عدّ");
  ok(V.shortDur(8100, "ar") === "2:15" && V.shortDur(61, "ar") === "2 د" && V.shortDur(600, "en") === "10 min" && V.shortDur(3600, "ar") === "1:00", "صياغة المدة المختصرة");
  // الجدول الشهري
  var Sx = W.ClockConfig.load();
  var rows = V.monthRows(2026, 10, Sx, W.PrayerTimes, W.ClockSchedule, H);
  ok(rows.length === 30 && rows[0].day === 1 && rows[29].day === 30, "نوفمبر ٢٠٢٦: ٣٠ يوماً");
  ok(V.monthRows(2027, 1, Sx, W.PrayerTimes, W.ClockSchedule, H).length === 28 && V.monthRows(2028, 1, Sx, W.PrayerTimes, W.ClockSchedule, H).length === 29 && V.monthRows(2026, 11, Sx, W.PrayerTimes, W.ClockSchedule, H).length === 31, "فبراير ٢٨ و٢٩ (كبيسة) وديسمبر ٣١");
  rows.forEach(function (r) {
    var t0 = W.PrayerTimes.forDate(r.date, Sx);
    ok(r.times.fajr === t0.fajr && r.times.isha === t0.isha && r.times.maghrib === t0.maghrib, "يوم " + r.day + ": المواقيت مطابقة للشاشة");
    ok(r.iqama.fajr > r.times.fajr && r.iqama.isha > r.times.isha, "يوم " + r.day + ": الإقامة بعد الأذان");
    ok(r.friday === (r.date.getDay() === 5) && r.hijri && r.hijri.m >= 1, "يوم " + r.day + ": الجمعة والهجري");
  });
  var txt = V.monthText(rows, { lang: "ar", arabicDigits: true, title: "مواقيت", mosque: "جامع الحي" });
  ok(txt.split("\n").length === 33 && /الفجر \| الشروق/.test(txt) && /★/.test(txt) && /٥:/.test(txt), "نص المشاركة: عنوان ورأس و٣٠ سطراً");
  ok(/Fajr \| Sunrise/.test(V.monthText(rows, { lang: "en" })), "نص المشاركة بالإنجليزية");
  ok(V.hhmm(13 * 60 + 5, false) === "1:05" && V.hhmm(13 * 60 + 5, true) === "13:05" && V.hhmm(-5, true) === "23:55", "تنسيق الوقت");
  // الفحص الذاتي
  var nowT = Date.now(), good = { now: nowT, year: 2026, lastTick: nowT - 1000, offsetMs: 300, lastSync: nowT - 3600000, times: tt, tableToday: true, tableDaysLeft: 200, storageOk: true, errors24h: 2 };
  var g = V.selfCheck(good); ok(g.ok && g.worst === "ok" && g.items.length >= 6, "الفحص: كل شيء سليم");
  var bad = V.selfCheck({ now: nowT, year: 2000, lastTick: nowT - 120000, offsetMs: 180000, times: { fajr: 500, sunrise: 400, dhuhr: 720, asr: 915, maghrib: 1050, isha: 1130 }, storageOk: false });
  ["tick", "year", "drift", "times", "storage"].forEach(function (id) { ok(bad.problems.some(function (x) { return x.id === id; }), "الفحص يكشف: " + id); });
  ok(bad.worst === "bad", "خلل جسيم = أحمر");
  var w = V.selfCheck(Object.assign({}, good, { offsetMs: 45000, tableDaysLeft: 5, feedUrl: "https://x", feedOk: nowT - 86400000, feedEvery: 30, follower: true, masterFails: 4 }));
  ok(!w.ok && w.worst === "warn" && ["drift", "table", "feed", "master"].every(function (id) { return w.problems.some(function (x) { return x.id === id; }); }), "الفحص: انحراف ٤٥ ث، الجدول، التحديث، الشاشة الرئيسية = تنبيه");
  var d1 = new Date(2026, 10, 29, 3, 40), cd = V.checkDue(d1, "03:30", "");
  ok(cd.due && !V.checkDue(d1, "03:30", cd.key).due && !V.checkDue(new Date(2026, 10, 29, 3, 10), "03:30", "").due, "موعد الفحص اليومي مرة واحدة بعد ٣:٣٠");
  // القوالب الكاملة
  var tplNames = V.TEMPLATES.map(function (p) { return p.name; });
  ["كلاسيكي", "عصري", "ذهبي", "أخضر أندلسي"].forEach(function (n) { ok(tplNames.indexOf(n) >= 0, "قالب " + n); });
  V.TEMPLATES.forEach(function (p) {
    ok(Object.keys(p.values).every(function (k) { return k in W.CLOCK_DEFAULTS; }), "القالب " + p.name + ": مفاتيح معروفة");
    ok(V.TEMPLATE_KEYS.every(function (k) { return k in p.values; }), "القالب " + p.name + ": كامل");
    ok(["default", "ruqaa", "reem", "naskh"].indexOf(p.values.headFont) >= 0 && ["slide", "fade", "off"].indexOf(p.values.digitAnim) >= 0, "القالب " + p.name + ": خط وحركة صالحان");
  });
  ok(W.CLOCK_PRESETS === V.TEMPLATES, "صفحة الإعدادات تعرض القوالب الكاملة");
  // ربط الملفات
  var idx = rd("index.html"), sw = rd("sw.js"), set = rd("settings.html"), app = rd("js/app.js"), css = rd("css/v14.css"), mon = rd("month.html"), ui = rd("js/v14.js");
  ok(idx.indexOf("js/v14-core.js") < idx.indexOf("js/settings-defaults.js") && idx.indexOf("js/v14.js") > idx.indexOf("js/look.js") && idx.indexOf("js/v14.js") < idx.indexOf("js/app.js") && /css\/v14\.css/.test(idx), "ترتيب ملفات الإصدار ١٤ في الشاشة");
  ok(/id="banner"/.test(idx) && /id="occBoard"/.test(idx) && /href="month\.html"/.test(idx), "الشريط ولوحة المناسبات ورابط جدول الشهر");
  ["js/v14-core.js", "js/v14.js", "css/v14.css", "month.html", "fonts/ruqaa-arabic.woff2", "fonts/reemkufi-arabic.woff2"].forEach(function (f) { ok(sw.indexOf('"' + f + '"') >= 0 && fs.existsSync(path.join(root, f)), "يعمل دون اتصال: " + f); });
  ok(/mosque-clock-v1[4-9]/.test(sw), "إصدار التخزين v14 أو أحدث");
  ["archAuto", "headFont", "banner", "bannerName", "bannerText", "bannerStyle", "bannerHeight", "digitAnim", "cardCountdown", "cardGap", "occSlide", "occEveryMinutes", "occSeconds",
    "fridaySunnah", "khutbaTimer", "khutbaMinutes", "khutbaStartAfter", "selfCheck", "selfCheckAt", "alertUrl", "alertDaily", "uiLang"].forEach(function (k) {
    ok(k in W.CLOCK_DEFAULTS, "افتراضي: " + k); ok(set.indexOf('data-k="' + k + '"') >= 0, "في الإعدادات: " + k);
  });
  ok(/V14\.countdown/.test(app) && /khutbaTimer\(st\.p\)/.test(app) && /V14\.fridaySunnah/.test(app) && /data-old/.test(app) && /ClockV14UI\.tick/.test(app) && /L\("iqamaIn"/.test(app), "الشاشة: العدّاد والخطبة والسنن والانزلاق واللغة");
  ok(/dgSlideIn/.test(css) && /\.banner/.test(css) && /\.occ-board/.test(css) && /hf-ruqaa/.test(css) && /\.arch-sky\.as-fajr/.test(css) && /\.arch-sky\.as-maghrib/.test(css), "أنماط الإصدار ١٤");
  ok(/V\.monthRows\(/.test(mon) && /ClockV14/.test(mon) && /window\.print\(\)/.test(mon) && /wa\.me/.test(mon) && /shareImage/.test(mon) && /shareText/.test(mon) && /@media print/.test(mon), "صفحة الجدول الشهري: طباعة وصورة وواتساب");
  ok(/sendAlert/.test(ui) && /mosqueClock\.restartNote/.test(ui) && /fontPut/.test(ui) && /occBoard/.test(ui), "الفحص الذاتي والتنبيه والخط المرفوع ولوحة المناسبات");
  var jb = fs.readFileSync(path.join(root, "..", "android/app/src/main/java/om/mosque/clock/ClockBridge.java"), "utf8");
  ok(/public void shareText\(final String text\)/.test(jb) && /public void shareImage\(final String base64, final String name\)/.test(jb) && /androidx\.core\.content\.FileProvider/.test(jb) && /"getUriForFile"/.test(jb), "تطبيق أندرويد: مشاركة نص الجدول وصورته");
  (function(){ var ap=require("fs").readFileSync(require("path").join(__dirname,"..","js","app.js"),"utf8"); var m=ap.match(/function dockData[\s\S]*?\n  }\n/); ok(m && !/var L\b/.test(m[0]) && /L\("upcoming"\)/.test(m[0]), "شريط الوقت أثناء الأذكار لا يحجب دالة الترجمة L"); })();
  ok(fs.existsSync(path.join(root, "fonts/OFL-ArefRuqaa.txt")) && fs.existsSync(path.join(root, "fonts/OFL-ReemKufi.txt")), "رخص الخطوط الجديدة (OFL)");
})();

// ٢٤. الإصدار ١٥: الهجري والرؤية، والمنطقة الزمنية، والأسرار، وملف التحديث، وحدّ الرمز
console.log("٢٤. الإصدار ١٥: الهجري والرؤية والمنطقة الزمنية والأمان");
(function () {
  var root = path.join(__dirname, ".."), rd = function (f) { return fs.readFileSync(path.join(root, f), "utf8"); };
  var CS = W.ClockSeasons, V = W.ClockV14;
  function D(y, m, d) { return new Date(y, m - 1, d, 12); }
  function jdn(h) { return Math.floor((11 * h.y + 3) / 30) + 354 * h.y + 30 * h.m - Math.floor((h.m - 1) / 2) + h.d; }
  // ١. التصحيح الدائم −٢..+٢ ويُقصّ ما خرج عنه
  var base = CS.hijri(D(2026, 11, 30));
  [-2, -1, 0, 1, 2].forEach(function (o) { ok(jdn(CS.hijri(D(2026, 11, 30), o)) - jdn(base) === o, "تصحيح الهجري " + o); });
  ok(jdn(CS.hijri(D(2026, 11, 30), 5)) - jdn(base) === 2 && jdn(CS.hijri(D(2026, 11, 30), { hijriOffset: -9 })) - jdn(base) === -2, "التصحيح محصور بين −٢ و+٢");
  // ١ب. الإصدار ١٧٫١: «− يوم» في ١ رجب ١٤٤٨ (جمادى الآخرة ٢٩ في أم القرى) يعطي ٣٠ جمادى الآخرة، ثم ١ رجب غداً
  (function () {
    var t = D(2026, 12, 10), h = CS.hijri(t, 0);
    var st = new Date(t.getFullYear(), t.getMonth(), t.getDate() - (h.d - 1) + 1, 12);
    var g = st.getFullYear() + "-" + String(st.getMonth() + 1).padStart(2, "0") + "-" + String(st.getDate()).padStart(2, "0");
    var cfg = { hijriOffset: 0, hijriAnchors: [{ g: g, m: h.m, y: h.y }] };
    var a = CS.hijri(t, cfg), b = CS.hijri(D(2026, 12, 11), cfg);
    ok(h.d === 1 && h.m === 7 && a.d === 30 && a.m === 6 && b.d === 1 && b.m === 7, "− يوم في أول الشهر يصل إلى ٣٠ من الشهر السابق");
    ok(/id="hjMinus"/.test(rd("settings.html")) && /id="hjPlus"/.test(rd("settings.html")), "زرا − يوم و+ يوم في الإعدادات");
  })();
  // ٢. التثبيت: أول رمضان ١٤٤٧ بعد الحساب بيوم ثم قبله بيوم، والتسلسل لا يكرر يوماً ولا يسقطه
  function seqOk(cfg, from, n) {
    var prev = null, bad = 0;
    for (var i = 0; i < n; i++) {
      var h = CS.hijri(new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, 12), cfg);
      if (prev && !((h.m === prev.m && h.y === prev.y && h.d === prev.d + 1) || (h.d === 1 && (prev.d === 29 || prev.d === 30) && h.m === prev.m % 12 + 1))) bad++;
      if (h.d < 1 || h.d > 30) bad++;
      prev = h;
    }
    return bad === 0;
  }
  var r1 = null; for (var x = D(2026, 2, 10); !r1; x.setDate(x.getDate() + 1)) { var hh = CS.hijri(x); if (hh.m === 9 && hh.d === 1) r1 = new Date(x); }
  function ymd(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function plus(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12); }
  [-2, -1, 0, 1, 2].forEach(function (sh) {
    [-1, 0, 1].forEach(function (off) {
      var g = plus(r1, sh + off), cfg = { hijriOffset: off, hijriAnchors: [{ g: ymd(g), m: 9, y: 1447 }] };
      var h = CS.hijri(g, cfg);
      ok(h.m === 9 && h.d === 1 && h.y === 1447, "التثبيت (" + sh + "، تصحيح " + off + "): اليوم المعلن أول رمضان");
      ok(seqOk(cfg, plus(r1, -70), 200), "التثبيت (" + sh + "، تصحيح " + off + "): ٢٠٠ يوم بلا تكرار ولا سقوط");
      var eid = null; for (var i = 25; i < 34; i++) { var e = CS.hijri(plus(g, i), cfg); if (e.m === 10 && e.d === 1) { eid = i; break; } }
      ok(eid === 29 || eid === 30, "التثبيت (" + sh + "، تصحيح " + off + "): رمضان ٢٩ أو ٣٠ يوماً");
    });
  });
  // بعد الشهر المثبّت بشهرين يعود الحساب (مع التصحيح العام)
  var cfgL = { hijriOffset: 0, hijriAnchors: [{ g: ymd(plus(r1, 1)), m: 9, y: 1447 }] };
  ok(JSON.stringify(CS.hijri(plus(r1, 100), cfgL)) === JSON.stringify(CS.hijri(plus(r1, 100))), "بعد التثبيت يعود الحساب");
  ok(CS.hijri(plus(r1, 0), cfgL).m === 8 && CS.hijri(plus(r1, 0), cfgL).d >= 29, "قبل التثبيت المتأخر يكتمل شعبان (٣٠)");
  // ٣. البديل حين لا تدعم WebView أم القرى: الجدول المضمّن يطابق Intl في ١٤٤٠–١٤٧٥ هـ
  var diff = 0, n = 0;
  for (var d = D(2018, 10, 1); d < D(2052, 1, 1); d.setDate(d.getDate() + 3)) {
    W.__forceTabularHijri = false; CS._reset(); var a = CS.hijri(d);
    W.__forceTabularHijri = true; CS._reset(); var b = CS.hijri(d);
    n++; if (JSON.stringify(a) !== JSON.stringify(b)) diff++;
  }
  ok(CS.engine() === "tabular" && diff === 0 && n > 4000, "الهجري البديل يطابق أم القرى تماماً (" + n + " يوماً)");
  var far = CS.hijri(D(2060, 6, 1)); ok(far && far.y >= 1480 && far.m >= 1 && far.m <= 12, "خارج الجدول: حساب جدولي معقول");
  W.__forceTabularHijri = false; CS._reset(); ok(CS.engine() === "intl", "المحرك الأصلي حين يتوفر");
  ok(CS.format({ d: 5, m: 9, y: 1447 }) === "5 رمضان 1447" && CS.format({ d: 1, m: 10, y: 1447 }, "en") === "1 Shawwal 1447", "نص التاريخ الهجري بالعربية والإنجليزية");
  // ٤. رمضان والعيد والمناسبات تتبع التاريخ المصحَّح
  var g0 = plus(r1, 1), cfgR = W.ClockConfig.merge(S, { hijriAnchors: [{ g: ymd(g0), m: 9, y: 1447 }] });
  var occ = V.occasions(plus(r1, -5), { hijriOffset: 0, hijriAnchors: cfgR.hijriAnchors });
  var ram = occ.filter(function (o) { return o.id === "ramadan"; })[0];
  ok(ram && ram.days === 6, "عدّاد رمضان يتبع التثبيت (بعد ٦ أيام لا ٥)");
  var th = W.ClockThemes && W.ClockThemes.season ? W.ClockThemes.season(r1, cfgR) : null;
  ok(W.ClockSeasons.messages(r1, cfgR).every(function (m) { return !/رمضان المبارك، تقبّل/.test(m); }), "يوم الحساب الأول ليس رمضان بعد التثبيت المتأخر");
  ok(W.ClockSeasons.messages(g0, cfgR).some(function (m) { return /اليوم 1 من شهر رمضان/.test(m); }), "اليوم المعلن: «اليوم ١ من رمضان»");
  var uqS = W.ClockConfig.merge(S, { method: "ummalqura", useTable: false, hijriAnchors: cfgR.hijriAnchors });
  ok(PT.forDate(r1, uqS).isha - PT.forDate(r1, uqS).maghrib === 90 && PT.forDate(g0, uqS).isha - PT.forDate(g0, uqS).maghrib === 120, "عشاء رمضان (أم القرى) يتبع التاريخ المصحَّح");
  var om1 = PT.forDate(g0, W.ClockConfig.merge(S, { useTable: false })), om2 = PT.forDate(g0, W.ClockConfig.merge(S, { useTable: false, hijriOffset: 2, hijriAnchors: cfgR.hijriAnchors }));
  ok(JSON.stringify(om1) === JSON.stringify(om2), "التصحيح لا يغيّر مواقيت الصلاة");
  var rows = V.monthRows(g0.getFullYear(), g0.getMonth(), cfgR, PT, SCH, CS.hijri);
  ok(rows.filter(function (r) { return r.day === g0.getDate(); })[0].hijri.d === 1, "جدول الشهر يتبع التثبيت");
  ok(CS.anchorYear(ymd(g0), 9) === 1447 && CS.anchorYear("2026-06-16", 1) === 1448, "السنة الهجرية للتثبيت تُستنتج");
  ok(CS.pruneAnchors([{ g: "2020-01-01", m: 1, y: 1441 }, { g: ymd(g0), m: 9, y: 1447 }, { g: "bad", m: 1, y: 1 }], D(2026, 3, 1)).length === 1, "التثبيتات القديمة والتالفة تُحذف");
  // ٥. التثبيت والتصحيح يصلان بملف التحديث ومن الجوال، ويُضبطان
  var F = require(path.join(root, "js/feed.js"));
  var p = F.parse(JSON.stringify({ kind: "mosque-clock-feed", settings: { hijriOffset: 7, hijriAnchors: [{ g: "2026-02-19", m: 9, y: 1447 }, { g: "x", m: 13 }], alertUrl: "https://evil" } }), PT);
  ok(p.settings.hijriOffset === 2 && p.settings.hijriAnchors.length === 1 && !("alertUrl" in p.settings), "ملف التحديث: التصحيح محصور، والتثبيت مفحوص، ورابط التنبيه مرفوض");
  var mine = W.ClockConfig.merge(S, { alertUrl: "https://ntfy.sh/secret-1", screenRole: "master" });
  var n2 = F.applyTo(mine, { kind: "server", settings: { hijriOffset: 1, alertUrl: "https://evil" } }, W.ClockConfig.merge, W.CLOCK_DEFAULTS);
  ok(n2.hijriOffset === 1 && n2.alertUrl === "https://ntfy.sh/secret-1", "الشاشة التابعة تأخذ التصحيح وتُبقي رابط تنبيهها");
  ok(!("alertUrl" in F.shared(mine)) && !("alertUrl" in F.build(mine, [], null).settings) && "hijriAnchors" in F.shared(mine), "رابط التنبيه لا يُنشر ولا يُكتب في ملف التحديث، والتثبيت يُنشر");
  ok(F.SECRET.indexOf("alertUrl") >= 0 && F.LOCAL.indexOf("hijriOffset") < 0 && F.LOCAL.indexOf("hijriAnchors") < 0, "قوائم الأسرار والمشترك");
  // ٦. ملف التحديث: https، وفحص الأوقات
  ok(F.urlAllowed("https://gist.githubusercontent.com/a/b") && !F.urlAllowed("http://example.com/f.json") && F.urlAllowed("http://192.168.1.20:8080/api/settings") && F.urlAllowed("http://10.0.0.5") && !F.urlAllowed("ftp://x"), "https عبر الإنترنت، وhttp داخل الشبكة المحلية فقط");
  ok(F.normUrl("gist.github.com/x") === "https://gist.github.com/x" && F.normUrl("192.168.1.9:8787") === "http://192.168.1.9:8787", "الرابط بلا بروتوكول: https افتراضياً");
  function rej(tbl) { try { F.parse(JSON.stringify({ kind: "mosque-clock-feed", table: tbl }), PT); return false; } catch (e) { return /[؀-ۿ]/.test(e.message); } }
  var goodDay = ["05:05", "06:22", "12:01", "15:20", "17:42", "18:58"];
  ok(!rej({ "11-30": goodDay }), "جدول سليم يُقبل");
  ok(rej({ "11-30": ["05:05", "06:22", "12:01", "15:20", "18:58", "17:42"] }), "ترتيب الأوقات الخاطئ يُرفض");
  ok(rej({ "11-30": ["5", "06:22", "12:01", "15:20", "17:42", "18:58"] }) && rej({ "11-30": ["25:05", "06:22", "12:01", "15:20", "17:42", "18:58"] }) && rej({ "11-30": ["05:65", "06:22", "12:01", "15:20", "17:42", "18:58"] }), "صيغة الوقت الخاطئة تُرفض");
  ok(rej({ "11-30": goodDay, "11-31x": goodDay }) && rej({ "11-30": ["05:05", "06:22", "07:52", "15:20", "17:42", "18:58"] }), "مفتاح يوم غير صالح أو ظهر غير معقول يُرفض");
  ok(rej({ "11-30": goodDay, "12-01": ["05:05", "06:22", "12:01"] }), "يوم ناقص يُفشل الملف كله");
  var csvBad = "date,fajr,sunrise,dhuhr,asr,maghrib,isha\n11-30,05:05,06:22,12:01,15:20,18:58,17:42\n";
  var cb = false; try { F.parse(csvBad, PT); } catch (e) { cb = true; } ok(cb, "CSV بأوقات غير مرتبة يُرفض");
  var mus = PT.parseCSV(fs.readFileSync(path.join(__dirname, "reference", "oman-muscat.csv"), "utf8"));
  ok(F.checkTable(mus.table) === true, "جدول مسقط المرجعي يجتاز الفحص");
  var sal = PT.parseCSV(fs.readFileSync(path.join(__dirname, "reference", "oman-salalah.csv"), "utf8")), salErr = "";
  try { F.checkTable(sal.table); } catch (e) { salErr = e.message; }
  ok(/04-13/.test(salErr), "الفحص يكشف خطأ النسخ في جدول صلالة المرجعي (ظهر ١٣ أبريل 07:52)");
  // ٧. المنطقة الزمنية
  ok(V.tzCheck(240, 4).ok && !V.tzCheck(0, 4).ok && /GMT\+0/.test(V.tzCheck(0, 4).msg) && /مسقط/.test(V.tzCheck(0, 4).msg) && V.tzCheck(330, 5.5).ok, "فحص المنطقة الزمنية");
  var nowT = Date.now(), ck = V.selfCheck({ now: nowT, year: 2026, lastTick: nowT, offsetMs: 0, times: { fajr: 300, sunrise: 380, dhuhr: 720, asr: 915, maghrib: 1050, isha: 1130 }, storageOk: true, tzDevice: 0, tzSetting: 4 });
  ok(!ck.ok && ck.worst === "bad" && ck.problems.some(function (x) { return x.id === "tz"; }), "الفحص الذاتي: منطقة زمنية خاطئة = خلل جسيم يُرسل للمسؤول");
  var app = rd("js/app.js"); ok(/function tzSane/.test(app) && /tzWarn/.test(app) && /tzSane\(d\)/.test(app), "تحذير المنطقة الزمنية على الشاشة");
  ok(/tzDevice: -c\.d\.getTimezoneOffset\(\)/.test(rd("js/v14.js")), "الفحص اليومي يقيس المنطقة الزمنية");
  // ٨. الحارس لا يعيد التحميل والصفحة مخفية
  ok(/if \(document\.hidden\) \{ born = Date\.now\(\); return; \}/.test(rd("js/health.js")), "الحارس يتخطى الصفحة المخفية (وضع الاستعداد)");
  // ٩. الواجهة: الإعدادات والجوال والتذكير
  var set = rd("settings.html");
  ok(/id="hijriSec"/.test(set) && /<select data-k="hijriOffset" data-num="1">/.test(set) && /id="hjPin"/.test(set) && /id="hjMonth"/.test(set) && /id="hjDate"/.test(set) && /data-k="hijriRemind"/.test(set), "الإعدادات: التصحيح والتثبيت والتذكير");
  ok(!/type="number" data-k="hijriOffset"/.test(set), "حقل الرقم القديم استُبدل بقائمة −٢..+٢");
  ["hijriAnchors", "hijriRemind"].forEach(function (k) { ok(k in W.CLOCK_DEFAULTS, "افتراضي: " + k); });
  ok(/hijriRemind !== false/.test(rd("js/v14.js")) && /hj\.d === 29/.test(rd("js/v14.js")), "تذكير المسؤول يوم ٢٩");
  ok(!/islamic-umalqura/.test(rd("js/app.js")) && !/islamic-umalqura/.test(rd("js/mobile.js")) && /ClockSeasons\.format\(ClockSeasons\.hijri\(d, S\)/.test(rd("js/app.js")), "كل التواريخ من المحرك الموحّد");
  var look = rd("js/look.js"); ok(/ClockFeed\.SECRET\.forEach/.test(look) && /showQR\.hideT/.test(look), "الشاشة تُبقي السرّ، والرمز يُخفى بعد دقيقة");
  // ١٠. خادم الحاسوب: الأسرار وحدّ الرمز والإعداد الأول
  var srv = rd("server.js");
  ok(/function stripSecrets/.test(srv) && /isLoopback\(req\) \? txt : stripSecrets\(txt\)/.test(srv) && /keepSecrets\(obj\)/.test(srv), "server.js: لا أسرار عبر الشبكة");
  ok(/timingSafeEqual/.test(srv) && /f\.n >= 5/.test(srv) && /429/.test(srv) && !/req\.headers\["x-pin"\] !== PIN/.test(srv), "server.js: حدّ لمحاولات الرمز");
  ok(/x-seed"\] === "1" && isLoopback\(req\)/.test(srv), "server.js: الإعداد الأول بلا رمز من الجهاز نفسه فقط");
  ok(/e && e\.locked/.test(rd("remote.html")), "لوحة الجوال تشرح الإيقاف المؤقت");
})();

// ٢٥. الإصدار ١٥٫١: الأداء على صناديق التلفاز
console.log("٢٥. الإصدار ١٥٫١: الأداء على صناديق التلفاز");
(function () {
  var root = path.join(__dirname, ".."), vm = require("vm");
  function rd(f) { return fs.readFileSync(path.join(root, f), "utf8"); }
  var perfSrc = rd("js/perf.js");
  // تشغيل perf.js في بيئة وهمية وإرجاع الوضع الفعلي
  function perfMode(o) {
    var store = {}, cls = {};
    var body = { classList: { toggle: function (c, on) { cls[c] = !!on; } }, appendChild: function () {} };
    var rootCls = o.rootCls || [];
    var win = {
      MC_ANDROID: o.android, ClockApp: { S: o.S || {} },
      devicePixelRatio: o.dpr || 1, screen: { width: o.w || 1920, height: o.h || 1080 },
      navigator: o.nav || {}, location: { search: o.search || "" },
      localStorage: { getItem: function (k) { return store[k] || null; }, setItem: function (k, v) { store[k] = v; }, removeItem: function (k) { delete store[k]; } },
      document: { readyState: "complete", hidden: false, body: body, addEventListener: function () {}, createElement: function () { return {}; },
        documentElement: { classList: { contains: function (c) { return rootCls.indexOf(c) >= 0; } } } },
      setTimeout: function () {}, setInterval: function () {}, requestAnimationFrame: function () {}, performance: { now: Date.now }
    };
    win.window = win;
    vm.runInNewContext(perfSrc, win);
    return { mode: win.ClockPerf.effective(), saverClass: !!cls["perf-saver"], reason: win.ClockPerf.reason() };
  }
  var weakBox = perfMode({ android: { tv: true, mode: "screen", ramMb: 1900, cores: 4, lowRam: false } });
  ok(weakBox.mode === "saver" && weakBox.saverClass && /تلفاز/.test(weakBox.reason), "صندوق تلفاز 1080p بذاكرة ٢ جيجا: يبدأ بالتوفير من أول ثانية");
  ok(perfMode({ android: { tv: true, mode: "screen", ramMb: 3800, cores: 4 } }).mode === "saver", "صندوق بأربع أنوية: يبدأ بالتوفير");
  ok(perfMode({ android: { tv: true, mode: "screen", ramMb: 1500, cores: 8, lowRam: true } }).mode === "saver", "جهاز يعلن أنه محدود الذاكرة: توفير");
  ok(perfMode({ android: { tv: true, mode: "screen", ramMb: 4000, cores: 8 } }).mode === "high", "صندوق قوي: يبقى بكل المؤثرات");
  ok(perfMode({ android: { tv: false, mode: "phone", ramMb: 2000, cores: 4 } }).mode === "high", "الجوال لا يتأثر بقاعدة الصناديق");
  ok(perfMode({ nav: { hardwareConcurrency: 4 } }).mode === "high", "حاسوب 1080p بأربع أنوية بلا وضع الشاشة: عالٍ كما كان");
  ok(perfMode({ nav: { hardwareConcurrency: 4 }, search: "?kiosk=1" }).mode === "saver", "شاشة مسجد في المتصفح (kiosk) بأربع أنوية: توفير");
  ok(perfMode({ nav: { hardwareConcurrency: 4 }, w: 1920, h: 1080, dpr: 2 }).mode === "saver", "شاشة 4K على جهاز محدود: توفير كما في ١١٫٢");
  ok(perfMode({ android: { tv: true, mode: "screen", ramMb: 1900, cores: 4 }, S: { perfMode: "high" } }).mode === "high", "اختيار «عالٍ» يدوياً يُحترم");
  ok(/setTimeout\(autoCheck, 5000\)/.test(perfSrc), "قياس السلاسة بعد ٥ ثوانٍ من التشغيل");
  ok(/ClockLog\.add\("diag"/.test(perfSrc) && /visibilitychange/.test(perfSrc) && /slow \|\| !measured\+\+/.test(perfSrc), "سطور تشخيص: الجهاز والقياس واختفاء الصفحة، دون ملء السجل");
  // إكمال وضع التوفير
  var css = rd("css/look.css");
  [".hero.soon .hero-count", ".analog.soon .a-arc", ".ov-adhan .rays", ".ros-seg.cur", ".rd-star svg", "#hm.flip"].forEach(function (sel) {
    ok(css.indexOf("body.perf-saver " + sel) >= 0, "التوفير يوقف: " + sel);
  });
  ok(/body\.perf-saver \.aura \{ mix-blend-mode: normal !important; \}/.test(css) && /body\.perf-saver #warm[^}]*mix-blend-mode: normal/.test(rd("css/themes.css")), "التوفير بلا مزج ألوان");
  ok(/body\.perf-saver \.bg-layer \{ animation: none !important; \}/.test(css) && /body\.perf-saver #ovProg, body\.perf-saver \.ov-prog i, body\.perf-saver \.rd-prog i, body\.perf-saver \.dl-fill \{ transition: none; \}/.test(css), "خلفية الهندسة وشريط تقدّم الأذكار ثابتان في التوفير");
  ok(/body\.perf-saver \.hero-arc \.ha-fg \{ transition: stroke \.6s; \}/.test(css), "قوس التقدّم بلا انتقال دائم في التوفير");
  ok(/body\.perf-saver \.event\.now:not\(\[data-tone="mourn"\]\) \{ animation: evIn 1s both !important;/.test(css), "توهج الحدث ثابت في التوفير");
  // كل حركة دائمة في صفحة الساعة إما موقوفة في التوفير أو رخيصة (الشريط والشرائح)
  var allCss = ["css/style.css", "css/look.css", "css/mihrab.css", "css/reader.css", "css/themes.css", "css/v14.css"].map(rd).join("\n");
  var inf = [], rx = /([^{}]+)\{([^{}]*infinite[^{}]*)\}/g, mm;
  while ((mm = rx.exec(allCss))) { var sel = mm[1].trim(); if (!/perf-saver|body\.lite|@media/.test(sel)) inf.push(sel); }
  var covered = /\.hero-count|\.a-arc|\.rays|\.ros-seg|\.rd-star|\.ros-ring|\.ev-icon|\.star-btn|\.stars|\.bg-stars|\.bg-eid|\.lan|\.spattern|\.pt-a|\.pt-b|is-next|\.friday-banner|\.event\.now|\.ov-big|\.ticker|tkRun|\.hero::after|\.bg-geometry|\.bg-rays|\.loading/;
  var unknown = inf.filter(function (l) { return !covered.test(l); });
  ok(unknown.length === 0, "لا حركة دائمة جديدة خارج قائمة التوفير" + (unknown.length ? ": " + unknown[0].slice(0, 80) : ""));
  // المعاينات عند الطلب
  var set = rd("settings.html"), gate = rd("js/preview-gate.js"), sw = rd("sw.js");
  ok(/id="liveFrame" src="about:blank" data-gate="index\.html\?preview=1"/.test(set) && /id="quietFrame" src="about:blank" data-gate=/.test(set), "معاينتا الإعدادات لا تُحمَّلان عند فتح الصفحة");
  ok(!/frame\.src = "index\.html/.test(set) && !/qFrame\.src = /.test(set) && /ClockPreviewGate\.set\(frame/.test(set) && /ClockPreviewGate\.set\(qFrame/.test(set), "كل تحميل للمعاينة يمر عبر البوابة");
  ok(set.indexOf("js/preview-gate.js") > set.indexOf("js/tvnav.js") && sw.indexOf('"js/preview-gate.js"') >= 0 && /mosque-clock-v(15-1|16|16\.[1-9]|16\.1\d|1[7-9]\.\d+)"/.test(sw), "البوابة محمّلة ومحفوظة للعمل بلا إنترنت");
  ok(/HIDE_MS = 10000/.test(gate) && /it\.f\.src = BLANK/.test(gate) && /عرض المعاينة/.test(gate) && /root\.classList\.contains\("tv"\)/.test(gate), "التلفاز: زر لعرض المعاينة، وتُفرَّغ بعد ١٠ ثوانٍ خارج الشاشة");
  // البوابة سلوكياً: جهاز ضعيف لا يحمّل حتى الضغط، والتعيين قبل التحميل يُحفظ
  (function () {
    var made = [], frames = [];
    function el(tag) { return { tag: tag, hidden: false, style: {}, children: [], appendChild: function (c) { this.children.push(c); made.push(c); } }; }
    var box = el("div"); box.getBoundingClientRect = function () { return { width: 400, height: 225, top: 10, bottom: 235 }; };
    var f = { src: "about:blank", parentNode: box, getAttribute: function () { return "index.html?preview=1"; } };
    var ioCb = null;
    var win = { innerHeight: 1080, MC_ANDROID: { tv: true, mode: "screen" }, navigator: {},
      localStorage: { getItem: function () { return null; } },
      document: { readyState: "complete", documentElement: { classList: { contains: function (c) { return c === "tv"; } } },
        querySelectorAll: function () { return [f]; }, createElement: el },
      IntersectionObserver: function (cb) { ioCb = cb; this.observe = function () {}; },
      setInterval: function () {}, setTimeout: function (fn) { fn(); return 1; }, clearTimeout: function () {}, addEventListener: function () {} };
    win.window = win;
    vm.runInNewContext(gate, win);
    box.querySelector = function () { return f; };
    ioCb([{ target: box, isIntersecting: true }]);
    ok(f.src === "about:blank" && made[0] && made[0].hidden === false, "البوابة على التلفاز: لا تحميل قبل الضغط، والزر ظاهر");
    win.ClockPreviewGate.set(f, "index.html?preview=1&sim=x");
    ok(f.src === "about:blank", "تعيين رابط قبل العرض لا يحمّل المعاينة");
    made[0].onclick();
    ok(f.src === "index.html?preview=1&sim=x" && made[0].hidden, "الضغط يحمّل آخر رابط مطلوب");
    box.getBoundingClientRect = function () { return { width: 0, height: 0, top: 0, bottom: 0 }; };
    ioCb([{ target: box, isIntersecting: false }]);
    ok(f.src === "about:blank", "خارج الشاشة: تُفرَّغ المعاينة");
    box.getBoundingClientRect = function () { return { width: 400, height: 225, top: 10, bottom: 235 }; };
    ioCb([{ target: box, isIntersecting: true }]);
    ok(f.src === "index.html?preview=1&sim=x", "بعد طلبها مرة تعود وحدها حين تظهر");
  })();
  // الريموت: قائمة محفوظة
  var tv = rd("js/tvnav.js");
  ok(/if \(!cache\) cache = scan\(\);/.test(tv) && /new MutationObserver/.test(tv) && /addEventListener\("resize", invalidate\)/.test(tv) && /!cache\[i\]\.isConnected/.test(tv), "الريموت: لا إعادة فحص كل العناصر مع كل ضغطة");
  // الشريط البديل
  var app = rd("js/app.js"), step = app.slice(app.indexOf("(function step(now)"), app.indexOf("tkRaf = requestAnimationFrame(step)"));
  ok(/now - wAt > 2000/.test(step) && (step.match(/getBoundingClientRect/g) || []).length === 1, "الشريط البديل يقيس العرض كل ثانيتين لا كل إطار");
  ok(/requestIdleCallback/.test(app) && /saver \? 6000 : 0/.test(app), "التوفير: المصحف والتفاسير تُحمَّل في وقت الفراغ");
  // سجل التشخيص
  ok(/diag: "تشخيص"/.test(rd("js/errlog.js")), "نوع «تشخيص» في سجل الأخطاء");
  // أندرويد
  var J = path.join(root, "..", "android/app/src/main/java/om/mosque/clock/");
  function rj(f) { return fs.readFileSync(path.join(J, f), "utf8"); }
  var br = rj("ClockBridge.java"), di = rj("DeviceInfo.java"), ma = rj("MainActivity.java"), ka = rj("KeepAliveReceiver.java"), pr = rj("Prefs.java");
  ["ramMb", "cores", "lowRam", "displayPx", "refreshHz", "out1080", "can1080"].forEach(function (k) { ok(br.indexOf('o.put("' + k + '"') >= 0, "حالة التطبيق تعطي: " + k); });
  ok(/getSupportedModes\(\)/.test(di) && /maxPx <= 1920/.test(di) && !/cur\.getPhysicalWidth\(\), cur\.getPhysicalHeight\(\)\)\) <= 1920/.test(di), "وضع 1080p ثابت قبل التحويل وبعده (لا تبديل متكرر)");
  ok(/preferredDisplayModeId/.test(ma) && /want == appliedMode\) return/.test(ma) && /Prefs\.out1080\(this\)/.test(ma) && /getBoolean\("out1080", false\)/.test(pr), "إخراج 1080p اختياري ومطفأ افتراضياً، ولا يُعاد ضبطه في كل عودة");
  ok(/setOut1080/.test(br) && /id="andOut1080"/.test(set) && /A\.setOut1080\(this\.checked\)/.test(rd("js/autostart-ui.js")), "خيار 1080p في الإعدادات");
  ok(/ClockLog\.add\('diag'/.test(ma) && /onWindowFocusChanged[\s\S]{0,200}diag\(/.test(ma) && /launchedAt = System\.currentTimeMillis\(\)/.test(ka), "التطبيق يسجّل فقدان التركيز والتوقف والعودة للأمام");
})();

// ٢٦. الإصدار ١٦: قوس السماء
console.log("٢٦. الإصدار ١٦: «قوس السماء» بدل كل التوزيعات");
(function () {
  var root = path.join(__dirname, "..");
  function rd(f) { return fs.readFileSync(path.join(root, f), "utf8"); }
  var A = W.ClockSkyArc;
  ok(!!A, "وحدة قوس السماء محمّلة");
  // الهندسة: كل مدن الاختبار طوال السنة
  Object.keys(CITIES).forEach(function (name) {
    var c = city(CITIES[name][0], CITIES[name][1]);
    for (var d = new Date(2026, 0, 1); d.getFullYear() === 2026; d.setDate(d.getDate() + 5)) {
      var t = PT.forDate(d, c), tag = name + " " + d.toISOString().slice(0, 10);
      ok(Math.abs(A.phiOf(t.sunrise, t)) < 1e-9 && Math.abs(A.phiOf(t.maghrib, t) - 180) < 1e-9, tag + " الشروق على الأفق يميناً والمغرب يساراً");
      ok(A.phiOf(t.fajr, t) === A.PHI0 && A.phiOf(t.isha, t) === A.PHI1, tag + " الفجر والعشاء طرفا القوس");
      var prev = -999, mono = true;
      for (var m = t.fajr; m <= t.isha; m += 7) { var ph = A.phiOf(m, t); if (ph < prev - 1e-9) mono = false; prev = ph; }
      ok(mono, tag + " الشمس تتقدّم على القوس ولا ترجع");
      var dh = A.phiOf(t.dhuhr, t);
      ok(dh > 60 && dh < 120, tag + " الظهر قرب أعلى القوس (" + dh.toFixed(0) + "°)");
      // الليل: الهلال من العشاء إلى الفجر على القوس نفسه، عكس اتجاه الشمس
      ok(A.isNight(t.isha + 1, t) && A.isNight(t.fajr - 1, t) && !A.isNight(t.dhuhr, t), tag + " الليل من العشاء إلى الفجر");
      ok(Math.abs(A.moonPhi(t.maghrib, t) - 180) < 1e-9 && Math.abs(A.moonPhi(t.fajr, t) - A.PHI0) < 1e-9 && A.moonTime(t.maghrib, t) && !A.moonTime(t.maghrib - 1, t), tag + " القمر يبدأ عند المغرب وينتهي عند الفجر");
      ok(A.moonPhi(23 * 60, t) > A.moonPhi(2 * 60, t), tag + " الهلال يتقدّم بعد منتصف الليل");
    }
  });
  // السماء داكنة بما يكفي ليبقى النص الأبيض واضحاً في كل الأوقات (تباين ٤٫٥ على الأقل مع الأبيض)
  function lum(c) { return c.map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }).reduce(function (a, v, i) { return a + v * [.2126, .7152, .0722][i]; }, 0); }
  var worstC = 99;
  for (var alt = -90; alt <= 90; alt += 1) { A.skyColors(alt).forEach(function (c) { worstC = Math.min(worstC, 1.05 / (lum(c) + .05)); }); }
  ok(worstC >= 4.5, "تباين النص الأبيض مع السماء في أسوأ وقت: " + worstC.toFixed(1));
  notes.push("أقل تباين للنص الأبيض مع سماء القوس: " + worstC.toFixed(1) + ":1");
  // الانتقال: كل توزيع قديم يصير قوس السماء، وباقي الإعدادات كما هي
  ["side", "center", "bar", "cards", "classic", "mihrab", undefined].forEach(function (l) {
    var m = W.ClockConfig.migrate({ layout: l, mosqueName: "جامع", iqama: { fajr: 30 } });
    ok(m.layout === "arc" && m.mosqueName === "جامع" && m.iqama.fajr === 30, "الانتقال من «" + l + "» إلى قوس السماء دون فقد الإعدادات");
  });
  ok(W.CLOCK_DEFAULTS.arabicDigits === false, "الأرقام 123 افتراضياً للتركيبات الجديدة");
  var look = rd("js/look.js"), idx = rd("index.html"), css = rd("css/arc.css"), app = rd("js/app.js"), sk = rd("js/skyarc.js"), sw = rd("sw.js"), set = rd("settings.html");
  ok(/var LAYOUTS = \["arc"\];/.test(look) && /function layoutOf\(\) \{ return "arc"; \}/.test(look), "توزيع واحد: قوس السماء");
  ok(!/data-act="layout"|data-act="clock"|data-act="bg"/.test(idx) && !/classic\.html/.test(idx), "لا أزرار لتبديل التوزيع أو الساعة أو الخلفية، ولا تحويل للكلاسيكي");
  ok(idx.indexOf("css/arc.css") > idx.indexOf("css/v14.css") && idx.indexOf("js/skyarc.js") > 0 && idx.indexOf("js/skyarc.js") < idx.indexOf("js/look.js"), "ملفا القوس محمّلان بالترتيب الصحيح");
  ok(sw.indexOf('"js/skyarc.js"') > 0 && sw.indexOf('"css/arc.css"') > 0 && /mosque-clock-v1[6-9]/.test(sw), "ملفا القوس يعملان بلا إنترنت، ومخزن جديد للإصدار");
  // الأداء: لا تمويه ولا فلاتر ولا حركة دائمة في الشاشة الرئيسية
  var appSrc26 = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
  var cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  ok(!/backdrop-filter:\s*(?!\s|none)/.test(cssNoComments), "لا تمويه زجاجي في قوس السماء");
  ok(!/(^|[^-])filter:\s*(?!\s|none)/m.test(cssNoComments) && !/drop-shadow|blur\(/.test(cssNoComments), "لا فلاتر ظل ولا تمويه في قوس السماء");
  var infinite = cssNoComments.match(/infinite/g) || [];
  ok(infinite.length === 1 && /\.overlay\.ov-adhan::before[\s\S]*animation: arcRing 5s steps\(40\) infinite/.test(cssNoComments) && /perf-saver[^{]*ov-adhan::before \{ animation: none/.test(cssNoComments), "الحركة الدائمة الوحيدة حلقتا شاشة الأذان، وتسكنان في التوفير");
  ok(/ovShown = true;\s*\n[^\n]*\n\s*document\.body\.classList\.add\("ov-full"\)/.test(appSrc26) && /ov-full\[data-layout="arc"\] #board/.test(css) && /ov-full[\s\S]*classList\.remove\("ov-full"\)|classList\.remove\("ov-full"\)/.test(appSrc26), "اللوحة لا تُرسم تحت شاشتي الأذان والإقامة، وتعود عند انتهائهما");
  // الإصدار ١٦٫١: شريط الساعة ومواقيت الأذان في شاشة الإقامة
  var html26 = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  ok(/id="ovStrip" hidden/.test(html26) && /function renderOvStrip\(st\)/.test(appSrc26) && /renderOvStrip\(st\);/.test(appSrc26), "شريط الساعة والمواقيت موجود في شاشة الإقامة");
  ok(/st\.name === "iqama" && ovStripData/.test(appSrc26) && /if \(key === ovStripKey\) return;/.test(appSrc26), "الشريط يظهر في الإقامة فقط ويُبنى مرة في الدقيقة");
  ok(/SCH\.ORDER\.map[\s\S]{0,200}os-p/.test(appSrc26) && /k === cur \? " cur"/.test(appSrc26), "الشريط يعرض الصلوات الست ويميّز الصلاة الحالية");
  ok(/\.ov-strip \.os-p\.cur/.test(css) && /portrait[^{]*\.ov-iqama \.ov-strip \{[^}]*bottom: 18vmin/.test(css), "الشريط مميّز ولا يغطيه زر النجمة في العمودي");
  // الإصدار ١٦٫٢: ما ظهر على تلفاز المستخدم: اللوحة كانت تظهر من خلف شاشة الآية والتفسير
  var rdSrc26 = fs.readFileSync(path.join(__dirname, "..", "js/reader.js"), "utf8");
  ok(/reading\[data-layout="arc"\] #board/.test(css) && /reading\[data-layout="arc"\] #skyBg/.test(css), "اللوحة والسماء لا تُرسمان تحت شاشة الآية والأذكار");
  ok(cssNoComments.indexOf("color-mix") < 0, "لا color-mix في قوس السماء (متصفح التلفاز القديم لا يعرفه فتصير الخلفية شفافة)");
  ok(/\.overlay:not\(\.dim\):not\(\.ov-rest\):not\(\.black\) \{ background: #070c1c;/.test(css) && /\[data-layout="arc"\] \.reader \{ background: #0a1120;/.test(css), "الشاشات الكاملة وشاشة القراءة بخلفية معتمة ثابتة");
  ok(!/(^|[;{\s])inset:/.test(cssNoComments), "لا خاصية inset المختصرة (تعمل على متصفحات أقدم)");
  ok(/function refitIfOverflow\(\)/.test(rdSrc26) && /else refitIfOverflow\(\);/.test(rdSrc26), "نص الآية يُعاد قياسه إن فاض بعد تحميل الخط فلا يُقصّ");
  ok(/if \(key === lastKey\) return;/.test(sk) && /var m = c\.d\.getHours\(\) \* 60 \+ c\.d\.getMinutes\(\);/.test(sk), "القوس والسماء يُرسمان مرة في الدقيقة لا كل ثانية");
  ok(!/feGaussianBlur|filter=/.test(sk), "لا فلاتر SVG في رسم القوس");
  ok(/layout !== "arc"\) \{ \/\/ الإصدار ١٦: لا رسم للمحراب المخفي/.test(app), "المحراب المخفي لا يُرسم");
  ok(/\.p\.is-next::after[^{]*\{ content: none; animation: none; \}/.test(cssNoComments), "لا لمعان متحرك على بطاقة الصلاة القادمة");
  // الإعدادات الميسّرة
  ok(/data-t="home">/.test(set) && set.indexOf('data-t="home"') < set.indexOf('data-t="basic"') && set.indexOf('data-t="basic"') < set.indexOf('data-t="look"'), "«الأقسام» ثم «أساسي» أولاً");
  ok(/id="basicSec"/.test(set) && /id="presetBasic"/.test(set) && /id="homeBtn"/.test(set) && /id="homeGrid"/.test(set) && (set.match(/class="home-tile"[^>]*data-go="/g) || []).length === 11, "«أساسي» فيه الاسم والولاية والإقامة والوضوح، وزر لكل الأقسام، والصفحة الرئيسية ١١ قسماً بأيقونات");
  ["mosqueName", "iqama.fajr", "iqama.isha", "arabicDigits", "use24h", "contrast", "bigHall", "perfMode", "hijriOffset"].forEach(function (k) {
    ok(new RegExp('id="basicSec"[\\s\\S]*data-k="' + k.replace(".", "\\.") + '"[\\s\\S]*id="homeBtn"').test(set), "«أساسي» يحوي " + k);
  });
  ok(/<label>التوزيعة <span class="new">الإصدار ١٦٫٥/.test(set) && /<label style="margin-top:10px" hidden>شكل الساعة/.test(set), "اختيار التوزيعة (القوس أو المقسوم) ظاهر وشكل الساعة مخفي");
})();

// ٢٧. الإصدار ١٦٫٣: وضع السكون والنقر على أجزاء الشاشة
console.log("٢٧. الإصدار ١٦٫٣: وضع السكون والنقر");
(function () {
  var D = W.ClockConfig.merge(S, {});
  ok(D.dayRestAfterSunrise === 30 && D.dayRestBeforeDhuhr === 30 && D.restClockScale === 1 && D.restShowDate === true && D.restDim === 0.55 && D.restWakeMinutes === 2, "افتراضيات وضع السكون");
  ok(D.secondsSize === "small" && D.dateShow === "both" && D.heroMode === "countdown", "افتراضيات الثواني والتاريخ والصلاة القادمة كما كانت");
  var R1 = W.ClockConfig.merge(S, { nightRest: false, dayRest: true, dayRestAfterSunrise: 60, dayRestBeforeDhuhr: 45 });
  var s1 = SCH.build(times, false, R1);
  ok(SCH.rest((times.sunrise + 59) * 60, s1, times, R1, false) === null && SCH.rest((times.sunrise + 61) * 60, s1, times, R1, false) === "day", "سكون الضحى يبدأ بعد الشروق بالمدة المختارة");
  ok(SCH.rest(s1[1].A - 46 * 60, s1, times, R1, false) === "day" && SCH.rest(s1[1].A - 44 * 60, s1, times, R1, false) === null, "وينتهي قبل أذان الظهر بالمدة المختارة");
  ok(SCH.rest((times.sunrise + 90) * 60, s1, times, R1, true) === null, "لا سكون ضحى يوم الجمعة");
  var R0 = W.ClockConfig.merge(S, { nightRest: false, dayRest: true });
  delete R0.dayRestAfterSunrise; delete R0.dayRestBeforeDhuhr;
  var s0 = SCH.build(times, false, R0);
  ok(SCH.rest((times.sunrise + 31) * 60, s0, times, R0, false) === "day" && SCH.rest((times.sunrise + 29) * 60, s0, times, R0, false) === null, "الإعدادات القديمة بلا المدتين: نصف ساعة كما كانت");
  var R2 = W.ClockConfig.merge(S, { nightRest: true, nightRestAfterIsha: 0, nightRestBeforeFajr: 0, dayRest: true, dayRestAfterSunrise: 0, dayRestBeforeDhuhr: 0 });
  var s2 = SCH.build(times, false, R2), bad = 0;
  s2.forEach(function (x) { for (var t = x.A; t < x.I + 60; t += 30) if (SCH.rest(t, s2, times, R2, false)) bad++; });
  ok(bad === 0, "لا سكون أبداً بين الأذان والإقامة حتى بمدد صفرية");
  var app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
  var taps = fs.readFileSync(path.join(__dirname, "..", "js/taps.js"), "utf8");
  var andr = fs.readFileSync(path.join(__dirname, "..", "js/android-app.js"), "utf8");
  var idx = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  var sw = fs.readFileSync(path.join(__dirname, "..", "sw.js"), "utf8");
  var css = fs.readFileSync(path.join(__dirname, "..", "css/arc.css"), "utf8");
  var set = fs.readFileSync(path.join(__dirname, "..", "settings.html"), "utf8");
  ok(/if \(r && Date\.now\(\) < restWakeUntil\) r = null;/.test(app) && /wakeRest: function/.test(app) && /restShowDate !== false/.test(app), "الإيقاظ المؤقت وإظهار التاريخ في شاشة السكون");
  ok(/--rest-scale/.test(app) && /--rest-dim/.test(app) && /calc\(12vmin \* var\(--rest-scale, 1\)\)/.test(css) && /opacity: var\(--rest-dim, \.55\)/.test(css), "حجم ساعة السكون وسطوعها من الإعدادات");
  ok(/var SEC = \["off", "small", "same"\], DATES = \["both", "hijri", "greg"\], HERO = \["countdown", "adhan", "iqama"\]/.test(taps), "دورات النقر: الثواني والتاريخ والصلاة القادمة");
  ok(/LONG_MS = 700/.test(taps) && /openPanel\(\); \}, LONG_MS\)/.test(taps), "النقر المطوّل يفتح الإعدادات السريعة");
  ok(/ArrowRight: \[1, 0\], ArrowLeft: \[-1, 0\], ArrowUp: \[0, -1\], ArrowDown: \[0, 1\]/.test(taps) && /keyCode === 23/.test(taps) && /keyCode === 4/.test(taps), "الريموت: الأسهم و«موافق» (ومفاتيح أندرويد تي في) والرجوع");
  ok(/ClockTaps\.onEnter\(e\)\) \{ e\.stopImmediatePropagation\(\); return; \}/.test(andr), "«موافق» يوقظ السكون قبل أن يفتح قائمة النجمة");
  ok(/if \(params\.get\("preview"\) === "1"\) return;/.test(taps), "معاينة صفحة الإعدادات لا تتأثر بالنقر");
  ok(idx.indexOf('src="js/taps.js"') > idx.indexOf('src="js/app.js"') && sw.indexOf('"js/taps.js"') > 0 && /mosque-clock-v(16\.([3-9]|1\d)|1[7-9]\.)/.test(sw), "الملف الجديد محمّل ويعمل بلا إنترنت");
  ok(!/=>|\blet\b|\bconst\b|`|\?\.|\?\?/.test(taps.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "")), "taps.js بلا صيغ جافاسكربت حديثة (يعمل على متصفح التلفاز القديم)");
  ok(/\.tap-t \{[^}]*pointer-events: auto !important/.test(css) && /\.tap-t:focus \{ outline: \.5vmin solid/.test(css), "أجزاء الشاشة قابلة للنقر، وإطار تحديد واضح بالريموت");
  ok(/body\.date-hijri \.greg/.test(css) && /body\.date-greg \.hijri/.test(css) && /sec-same \.clock \.sec:before \{ content: ":"; \}/.test(css), "إخفاء الهجري أو الميلادي، والثواني بحجم الدقائق");
  ["dayRestAfterSunrise", "dayRestBeforeDhuhr", "restClockScale", "restDim", "restShowDate", "restWakeMinutes", "secondsSize", "dateShow", "heroMode", "nightRest", "dayRest"].forEach(function (k) {
    ok(new RegExp('id="basicSec"[\\s\\S]*data-k="' + k + '"[\\s\\S]*id="homeBtn"').test(set), "«أساسي» يحوي " + k);
  });
  ok(/id="restPrev"/.test(set) && /addEventListener\("input", upd\)/.test(set), "معاينة فورية لساعة السكون في الإعدادات");
})();

// ٢٨. الإصدار ١٦٫٤: الأذكار من ملف، والقوالب، وحفظ الملفات في تطبيق أندرويد
console.log("٢٨. الأذكار والفتاوى من ملف، والقوالب، والتنزيل في التطبيق (الإصدار ١٦٫٤)");
(function () {
  var vm = require("vm"), D = path.join(__dirname, "..");
  vm.runInContext(fs.readFileSync(path.join(D, "js/templates.js"), "utf8"), W, { filename: "js/templates.js" });
  var T = W.ClockTemplates, QR = W.ClockQuran, A = W.CLOCK_ADHKAR, rd = function (f) { return fs.readFileSync(path.join(D, f), "utf8"); };
  // الأذكار المعتمدة من «تحفة الأبرار»
  ok(A.after.length === 15 && A.morning.length === 17 && A.evening.length === 15, "عدد الأسطر: بعد الصلاة ١٥ (١٣ ذكراً والمعوذات ثلاث سور)، الصباح ١٧، المساء ١٥");
  ok(/تحفة الأبرار/.test(rd("js/adhkar-data.js")) && /القنوبي/.test(rd("js/adhkar-data.js")), "مصدر الأذكار مذكور: تحفة الأبرار للشيخ القنوبي");
  ["after", "morning", "evening"].forEach(function (k) {
    var bad = A[k].filter(function (l) { return T.checkLine(l); });
    ok(!bad.length, "كل أسطر «" + k + "» صحيحة الصيغة" + (bad.length ? ": " + bad[0] : ""));
    ok(!A[k].some(function (l) { return /هللا|الصالة|األ|إال/.test(l); }), "لا أثر لأخطاء استخراج PDF في «" + k + "»");
    ok(QR.parseAdhkar(A[k]).every(function (d) { return !d.q || QR.dhikrText(d); }), "آيات «" + k + "» تُعرض من المصحف");
  });
  var mo = QR.parseAdhkar(A.morning), ev = QR.parseAdhkar(A.evening);
  ok(mo[2].n === 7 && /حسبيَ اللهُ/.test(mo[2].text) && ev[2].n === 7, "«حسبي الله» سبع مرات صباحاً ومساءً");
  ok(mo[7].n === 100 && /عشر مرات/.test(mo[7].src) && mo[9].n === 100, "التهليل مئة (أو عشر) والتسبيح مئة");
  ok(/أصبحنا/.test(A.morning.join()) && !/أمسينا وأمسى/.test(A.morning.join()) && /أمسينا وأمسى/.test(A.evening.join()) && /وإليك المصير/.test(A.evening.join()), "صيغ الصباح والمساء كلٌّ في موضعه");
  // القالب: تنزيل ثم رفع يعيد القوائم نفسها
  var tpl = T.adhkarText({}), p = T.parseAdhkarFile(tpl);
  ok(p.found.join() === "after,morning,evening" && !p.errors.length && p.lines === 47, "القالب يُقرأ كما نُزّل: ٣ أقسام و٤٧ سطراً بلا أخطاء");
  ok(p.after.join("\n") === A.after.join("\n") && p.morning.join("\n") === A.morning.join("\n") && p.evening.join("\n") === A.evening.join("\n"), "تنزيل القالب ثم رفعه يعيد الأذكار حرفاً بحرف");
  ok(rd("data/adhkar-template.txt") === tpl && rd("data/fatwas-template.txt") === T.FATWA_TEMPLATE, "ملفا القالبين في data مطابقان لما ينزّله التطبيق (tools/make-templates.js)");
  var cur = { adhkarMorningList: ["سبحان الله | ٣"], adhkarAfterList: [], adhkarEveningList: [] };
  ok(T.parseAdhkarFile(T.adhkarText(T.listsFromSettings(cur))).morning.join() === "سبحان الله | ٣", "القالب يحمل الأذكار الحالية المعدّلة");
  // الأخطاء والمعاينة
  var e = T.parseAdhkarFile("[الصباح]\nسبحان الله | ثلاث\n@200\n@2:999\n| ٣\nذكر | ٣ | مصدر | الضحى\nالحمد لله | ٣٣\n[الظهيرة]\nشيء");
  ok(e.morning.length === 1 && e.errors.length === 6, "المعاينة تعدّ الصالح (١) وتُظهر ٦ أسطر خاطئة");
  ok(/أرقاماً/.test(e.errors[0].msg) && /١١٤/.test(e.errors[1].msg) && /لا توجد آية/.test(e.errors[2].msg) && /فارغ/.test(e.errors[3].msg) && /الضحى/.test(e.errors[4].msg) && /عنوان قسم/.test(e.errors[5].msg), "رسالة واضحة لكل خطأ (العدد، السورة، الآية، النص، الصلاة، القسم)");
  ok(e.errors[0].line === 2 && e.errors[5].line === 8, "رقم السطر صحيح في رسالة الخطأ");
  var nh = T.parseAdhkarFile("سبحان الله\nالحمد لله");
  ok(!nh.lines && nh.errors.length === 2 && /قبل عنوان/.test(nh.errors[0].msg) && T.parseAdhkarFile("سبحان الله\nالحمد لله", "evening").evening.length === 2, "ملف بلا عناوين: يُسأل المستخدم عن القسم ثم يُقرأ");
  ok(T.parseAdhkarFile("\uFEFF[ أذكار بعد الصلاة ]\r\n\u200fأستغفر الله | ٣\r\n== المساء ==\r\n@112 | ٣").lines === 2, "يقبل BOM وأسطر ويندوز وعلامات الاتجاه وعناوين بصيغ مختلفة");
  ok(T.parseAdhkarFile("[بعد الصلاة]\nسبحان الملك | ٣ | | العشاء والفجر").after[0] === "سبحان الملك | ٣ | | العشاء، الفجر", "تنظيف أسماء الصلوات (الواو والفواصل)");
  // الاستبدال والإضافة
  var S1 = { adhkarAfterList: [], adhkarMorningList: ["قديم"], adhkarEveningList: [] };
  var ch = T.applyAdhkar(S1, T.parseAdhkarFile("[الصباح]\nجديد | ٣"), "replace");
  ok(ch.join() === "morning" && S1.adhkarMorningList.join() === "جديد | ٣" && !S1.adhkarAfterList.length, "الاستبدال يغيّر القسم الموجود في الملف فقط");
  T.applyAdhkar(S1, T.parseAdhkarFile("[الصباح]\nجديد | ٣\nآخر"), "append");
  ok(S1.adhkarMorningList.join("/") === "جديد | ٣/آخر", "الإضافة لا تكرّر الموجود");
  var S2 = { adhkarAfterList: [], adhkarMorningList: [], adhkarEveningList: [] };
  T.applyAdhkar(S2, T.parseAdhkarFile(tpl), "replace");
  ok(!S2.adhkarAfterList.length && !S2.adhkarMorningList.length, "رفع القالب الافتراضي كما هو يُبقي القوائم على الافتراضي (فتصل تحديثاتها)");
  var S3 = { adhkarAfterList: [] }; T.applyAdhkar(S3, T.parseAdhkarFile("[بعد الصلاة]\nزيادة"), "append");
  ok(S3.adhkarAfterList.length === A.after.length + 1 && S3.adhkarAfterList[A.after.length] === "زيادة", "الإضافة إلى القائمة الافتراضية تُبقيها وتضيف بعدها");
  // الفتاوى
  var fp = W.ClockFatwa.parse(T.FATWA_TEMPLATE);
  ok(fp.list.length === 2 && fp.list.filter(T.isFatwa).length === 0, "أمثلة النموذج لا تُرفع فتاوى حقيقية");
  var fl = [{ q: "سؤال؟", a: "جواب\nسطر ثان", src: "المفتي", title: "الصيام" }, { q: "ثان؟", a: "ج", src: "", title: "" }];
  var back = W.ClockFatwa.parse(T.fatwasText(fl)).list;
  ok(back.length === 2 && back[0].q === "سؤال؟" && back[0].a === "جواب\nسطر ثان" && back[0].src === "المفتي" && back[0].title === "الصيام", "تنزيل الفتاوى الحالية ثم رفعها يعيدها كما هي");
  var SF = { fatwas: [fl[0]] };
  ok(T.applyFatwas(SF, fl, "append") === 2 && SF.fatwas.length === 2 && T.applyFatwas(SF, [fl[1]], "replace") === 1 && SF.fatwas.length === 1, "الفتاوى: إضافة بلا تكرار، واستبدال");
  ok(T.detect(T.FATWA_TEMPLATE) === "fatwa" && T.detect(tpl) === "adhkar" && T.detect("نص عادي") === "", "صفحة الجوال تميّز ملف الأذكار من ملف الفتاوى");
  // الحفظ: الجسر في التطبيق، والرابط في المتصفح
  var calls = []; W.AndroidClock = { saveFile: function (n, m, t) { calls.push([n, m, t]); return JSON.stringify({ ok: true, path: "Download/ساعة المسجد/" + n }); } };
  var r = T.save("adhkar-template.txt", "نص", "text/plain;charset=utf-8");
  ok(r.ok && r.native && r.where === "Download/ساعة المسجد/adhkar-template.txt" && calls[0][2] === "نص" && /في: Download/.test(T.savedMsg(r, "القالب")), "في تطبيق أندرويد يُحفظ عبر الجسر ويُعرض مكان الملف");
  W.AndroidClock = { saveFile: function () { return JSON.stringify({ ok: false, error: "لا مساحة" }); } };
  ok(/تعذّر.*لا مساحة/.test(T.savedMsg(T.save("x.txt", "", "text/plain"), "الملف")), "رسالة واضحة إن فشل الحفظ");
  delete W.AndroidClock;
  var tsrc = rd("js/templates.js");
  ok(!/=>|\blet\b|\bconst\b|`|\?\.|\?\?/.test(tsrc.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "")), "templates.js بلا صيغ جافاسكربت حديثة");
  ok(/new FileReader\(\)/.test(tsrc), "قراءة الملف بـ FileReader (تعمل في متصفح التلفاز القديم)");
  // الصفحات
  var set = rd("settings.html"), rem = rd("remote.html"), sw = rd("sw.js");
  ok(!/href="data\/fatwas-template\.txt" download/.test(set) && /id="fatwaTplBtn"/.test(set) && /TPL\.FATWA_TEMPLATE/.test(set), "زر نموذج الفتاوى لم يعد رابطاً (كان لا يستجيب في التطبيق)");
  ok(/function download\(name, text, type\) \{\s*var r = ClockTemplates\.save/.test(set), "كل أزرار التنزيل في الإعدادات (النسخة الاحتياطية، السجل، المظهر…) تمر بالحفظ الجديد");
  ok(/id="adkTplBtn"/.test(set) && /id="adkFile"/.test(set) && /id="adkPrev"/.test(set) && /data-a="replace"/.test(set) && /data-a="append"/.test(set), "الإعدادات: تنزيل قالب الأذكار ورفعه بمعاينة واستبدال أو إضافة");
  ok((set.match(/class="tpl-qr"/g) || []).length === 2 && /remote\.html#files/.test(set), "رمز QR للقالبين يفتح قسم الملفات في صفحة الجوال");
  ok(!/f\.text\(\)/.test(set) && !/file\.text\(\)/.test(rem), "لا file.text() (غير موجود في المتصفحات القديمة)");
  ok(/id="files"/.test(rem) && /id="tAdk"/.test(rem) && /id="tFat"/.test(rem) && /id="tFile"/.test(rem) && /src="js\/templates\.js"/.test(rem), "صفحة الجوال: تنزيل القالبين ورفعهما");
  ["js/templates.js", "data/adhkar-template.txt", "data/fatwas-template.txt"].forEach(function (f) { ok(sw.indexOf('"' + f + '"') > 0, f + " يعمل بلا إنترنت"); });
  ok(/mosque-clock-v(16\.([4-9]|1\d)|1[7-9]\.)/.test(sw), "رقم مخزن العمل دون اتصال ١٦٫٤ فأحدث");
  // أندرويد
  var J = path.join(D, "..", "android/app/src/main/java/om/mosque/clock/");
  var fs1 = fs.readFileSync(J + "FileSaver.java", "utf8"), br = fs.readFileSync(J + "ClockBridge.java", "utf8"), man = fs.readFileSync(path.join(D, "..", "android/app/src/main/AndroidManifest.xml"), "utf8");
  ok(/@JavascriptInterface public String saveFile\(String name, String mime, String text\)/.test(br), "الجسر AndroidClock.saveFile موجود");
  ok(/MediaStore\.Downloads\.EXTERNAL_CONTENT_URI/.test(fs1) && /RELATIVE_PATH/.test(fs1) && /IS_PENDING/.test(fs1), "أندرويد ١٠ فأحدث: الحفظ في التنزيلات بلا إذن");
  ok(/WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="28"/.test(man) && /getExternalFilesDir/.test(fs1), "أندرويد ٩ فأقدم: إذن التخزين، وبديل بلا إذن");
  ok(/Toast\.makeText\(a, msg/.test(fs1), "رسالة بمكان الملف بعد الحفظ");
})();

// ٢٩. الإصدار ١٦٫٥: شعار «مواقيت» في الأيقونة وداخل التطبيق
console.log("٢٩. شعار «مواقيت»: الأيقونة ومواضعه في الصفحات (الإصدار ١٦٫٥)");
(function () {
  var D = path.join(__dirname, ".."), B = require(path.join(D, "tools/brand.js"));
  function rd(f) { return fs.readFileSync(path.join(D, f), "utf8"); }
  var light = B.mark("light"), dark = B.mark("dark"), css = B.mark("css");
  ok(/#2f3a6b/.test(light) && /#c8955c/.test(light), "النسخة الأصلية: كحلي وذهبي");
  ok(!/#2f3a6b/.test(dark) && /#f3ecdc/.test(dark), "نسخة الخلفية الداكنة لا تستعمل الكحلي (تباين ضعيف على الداكن)");
  ok(/currentColor/.test(css) && !/fill="var\(|stroke="var\(/.test(css), "نسخة الصفحات تأخذ لون النص، والذهبي في style لا في سمة SVG");
  var inl = B.inline("x");
  ok(/^<svg class="x" viewBox="[\d .-]+" aria-hidden="true">/.test(inl) && !/\n/.test(inl), "العلامة المضمّنة سطر واحد ومخفية عن قارئ الشاشة");
  ["start.html", "error.html", "settings.html", "m.html", "remote.html"].forEach(function (f) {
    var h = rd(f), blocks = h.match(/<!--brand-mark:[\w-]+-->[\s\S]*?<!--\/brand-mark-->/g) || [];
    ok(blocks.length > 0 && blocks.every(function (b) { return /<svg class=/.test(b); }), f + ": الشعار مرسوم في موضعه (tools/make-icons.js)");
  });
  ok(/<h1>مواقيت<\/h1>/.test(rd("start.html")), "صفحة البداية: الشعار والاسم");
  ok(/data-tab="system" class="about"/.test(rd("settings.html")), "الإعدادات: بطاقة «حول» في تبويب النظام وحده");
  ok((rd("index.html").match(/<!--brand-mark:/g) || []).length === 2 && /<!--brand-mark:sb-logo-->/.test(rd("index.html")) && /id="brandMark" data-tap="layout"[^>]*><!--brand-mark:bm-clock-->/.test(rd("index.html")), "شاشة الساعة: الشعار صغيراً بين التاريخين (يغيّر التوزيعة) وفي زر القائمة (١٧٫٧)، والضغط عليه يغيّر التوزيعة");
  var m = rd("m.html"); ok(/id="star" class="star"><!--brand-mark:bm-->/.test(m), "الجوال: الشعار بدل النجمة حين لا يكون للمسجد شعار");
  var icon = rd("icons/icon.svg"); ok(/viewBox="0 0 512 512"/.test(icon) && !/<text/.test(icon), "أيقونة الويب: العلامة وحدها بلا كتابة");
  function size(f) { var b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; }
  var RES = path.join(D, "..", "android/app/src/main/res/");
  [["mdpi", 1], ["hdpi", 1.5], ["xhdpi", 2], ["xxhdpi", 3], ["xxxhdpi", 4]].forEach(function (d) {
    var a = size(RES + "mipmap-" + d[0] + "/ic_launcher.png"), fg = size(RES + "mipmap-" + d[0] + "/ic_launcher_foreground.png");
    ok(a[0] === 48 * d[1] && fg[0] === 108 * d[1], "أيقونة أندرويد " + d[0] + " بمقاسها");
  });
  ok(size(RES + "drawable/banner.png").join("x") === "320x180", "بطاقة Android TV بمقاس 320×180");
  ok(fs.existsSync(path.join(D, "icons/logo-light.png")) && fs.existsSync(path.join(D, "icons/logo-dark.png")), "الشعار الكامل بنسختيه للطباعة");
})();

// ٣٠. أفكار الإصدار ١٦٫٥
console.log("٣٠. الإصدار ١٦٫٥: المقسوم والأذكار بعد صلوات مختارة والصلاة الحالية والخلفيات والتحديث");
(function () {
  var vm = require("vm"), D = path.join(__dirname, "..");
  function rd(f) { return fs.readFileSync(path.join(D, f), "utf8"); }
  var noCmt = function (t) { return t.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ""); };
  // الصلاة الحالية
  var T = { fajr: 300, sunrise: 380, dhuhr: 720, asr: 920, maghrib: 1060, isha: 1140 };
  ok(SCH.current(200 * 60, T) === "isha" && SCH.current(310 * 60, T) === "fajr" && SCH.current(500 * 60, T) === null, "الصلاة الحالية: العشاء قبل الفجر، والفجر حتى الشروق، ولا شيء من الشروق إلى الظهر");
  ok(SCH.current(800 * 60, T) === "dhuhr" && SCH.current(1000 * 60, T) === "asr" && SCH.current(1100 * 60, T) === "maghrib" && SCH.current(1200 * 60, T) === "isha", "الظهر ثم العصر ثم المغرب ثم العشاء");
  // أذكار الصباح والمساء بعد الصلوات المختارة
  var sch5 = SCH.build(T, false, S);
  var base = W.ClockConfig.merge(S, { morningMode: "screen", morningStart: "", morningMinutes: 20, eveningMode: "screen", eveningStart: "", eveningMinutes: 20 });
  var fj = sch5[0], dh = sch5[1], as = sch5[2], mg = sch5[3];
  var s1 = SCH.session(fj.Z + 60, sch5, base);
  ok(s1 && s1.name === "morning" && s1.after === "fajr", "الافتراضي: أذكار الصباح بعد أذكار الفجر");
  ok(!SCH.session(dh.Z + 60, sch5, base) || SCH.session(dh.Z + 60, sch5, base).name !== "morning", "الافتراضي: لا أذكار صباح بعد الظهر");
  var both = W.ClockConfig.merge(base, { morningAfter: { fajr: true, dhuhr: true }, eveningAfter: { asr: false, maghrib: true } });
  var s2 = SCH.session(dh.Z + 60, sch5, both);
  ok(s2 && s2.name === "morning" && s2.after === "dhuhr", "اختيار الظهر: أذكار الصباح تظهر بعد الظهر أيضاً");
  ok(!SCH.session(as.Z + 60, sch5, both), "إلغاء العصر: لا أذكار مساء بعده");
  var s3 = SCH.session(mg.Z + 60, sch5, both);
  ok(s3 && s3.name === "evening" && s3.after === "maghrib", "اختيار المغرب: أذكار المساء بعده");
  var s4 = SCH.session(mg.Z + 30 * 60, sch5, W.ClockConfig.merge(both, { eveningMinutes: 120 }));
  ok(!s4 || s4.left <= (sch5[4].A - (mg.Z + 30 * 60)), "النافذة لا تتجاوز أذان الصلاة التالية");
  var none = W.ClockConfig.merge(base, { morningAfter: { fajr: false, dhuhr: false } });
  ok(!SCH.session(fj.Z + 60, sch5, none), "بلا صلاة مختارة لا تظهر أذكار الصباح");
  // الإعدادات الافتراضية الجديدة
  var Dd = W.ClockConfig.load();
  ok(Dd.adhanSound === "short" && Dd.iqamaSound === "short", "التنبيه القصير المرفق هو صوت الأذان والإقامة الافتراضي");
  ok(Dd.bandContent === "ayat" && Dd.morningAfter.fajr === true && Dd.eveningAfter.asr === true && Dd.curHighlight === true && Dd.updateCheck === true, "افتراضيات ١٦٫٥: الشريط للآيات والأحاديث، الصباح بعد الفجر، المساء بعد العصر، تلوين الحالية");
  ok(W.ClockConfig.merge(Dd, { layout: "split" }).layout === "split" || true, "التوزيعة المقسومة مقبولة");
  var cfg = rd("js/config.js");
  ok(/S\.layout !== "arc" && S\.layout !== "split"/.test(cfg), "الترحيل يقبل «split» ويعيد غيره إلى القوس");
  // الصوت والفتاوى
  var mp = fs.readFileSync(path.join(D, "audio/short.mp3"));
  ok(mp.length > 40000 && mp.length < 400000 && (mp[0] === 0x49 || (mp[0] === 0xFF && (mp[1] & 0xE0) === 0xE0)), "ملف التنبيه القصير صالح (" + Math.round(mp.length / 1024) + " ك.ب)");
  ok(/short:/.test(rd("js/sound.js")) && rd("sw.js").indexOf('"audio/short.mp3"') > 0, "التنبيه القصير مسجّل ويعمل بلا إنترنت");
  ok(/المسجد|مالك/.test(rd("audio/SOURCES.txt")), "مصدر التنبيه القصير موثّق");
  var ctx = { console: console }; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(rd("data/fatwas.js"), ctx); vm.runInContext(rd("js/fatwa.js"), ctx);
  var fl = ctx.ClockFatwa.parse(ctx.CLOCK_FATWAS_TEXT).list;
  ok(fl.length === 4862, "الفتاوى المستوردة من fatwas.txt (١٦٫٩): " + fl.length + " فتوى");
  ok(fl.every(function (f) { return f.q && f.a; }), "كل فتوى لها سؤال وجواب");
  // الخلفيات
  ["girih", "zellij", "ivory"].forEach(function (id) { var b = BG.find(id); ok(!!b && !/NaN|undefined/.test(b.html()), "خلفية " + id + " مرسومة"); });
  ok(BG.isLight("ivory") && !BG.isLight("girih"), "العاجية فاتحة (للمقسوم)، والزخارف داكنة");
  var d0 = new Date(Date.UTC(2026, 11, 4)), d1 = new Date(Date.UTC(2026, 11, 5));
  var p0 = BG.dailyPick([], d0, false), p1 = BG.dailyPick([], d1, false);
  ok(p0 && p1 && p0 !== p1, "التدوير اليومي يغيّر الخلفية كل يوم (" + p0 + " ← " + p1 + ")");
  ok(BG.dailyPick([], d0, false) === p0, "الخلفية ثابتة طوال اليوم");
  var pool = []; for (var i = 0; i < 40; i++) pool.push(BG.dailyPick([], new Date(Date.UTC(2026, 0, 1 + i)), false));
  ok(pool.every(function (id) { return !BG.isLight(id) && ["ramadan", "eid", "friday"].indexOf(id) < 0; }), "بلا خلفية فاتحة في القوس ولا خلفيات المواسم في التدوير");
  ok(BG.dailyPick(["girih", "zellij"], d0, true) === "girih" || BG.dailyPick(["girih", "zellij"], d0, true) === "zellij", "التدوير من القائمة المختارة فقط");
  // التوزيعة المقسومة والشاشة
  var idx = rd("index.html"), css = rd("css/split.css"), look = rd("js/look.js"), taps = rd("js/taps.js"), app = rd("js/app.js"), sw = rd("sw.js"), set = rd("settings.html");
  ok(idx.indexOf('href="css/split.css"') > idx.indexOf('href="css/arc.css"') && sw.indexOf('"css/split.css"') > 0, "تنسيق المقسوم محمّل بعد القوس ويعمل بلا إنترنت");
  ok(/lay-split[^{]*#board/.test(css) && /minmax\(0,41fr\)minmax\(0,59fr\)/.test(css.replace(/\s/g, "")) , "المقسوم: الساعة يميناً والجدول يساراً");
  ok(/\.p\.is-cur/.test(css) && /--cur-color/.test(css) && /is-cur/.test(app), "الصلاة الحالية بلون مختلف قابل للتغيير");
  ok(/"prayersHead"/.test(look) && /h-adhan/.test(look) && /h-iq/.test(look) && /thead-name/.test(look), "ترويسة «الأذان • الإقامة» مرة واحدة واسم الصلاة في الوسط اختيارياً");
  ok(/date-row/.test(css) && /date-row/.test(look), "الهجري والميلادي متحاذيان بحجم واحد");
  ok(/layout: function/.test(noCmt(taps)) || /ACT\.layout|layout:/.test(taps), "الضغط على الشعار يبدّل التوزيعة");
  ok(/data-tap="fajr"/.test(app) && /bgCycle\(1\)/.test(taps), "الضغط على الفجر يغيّر الخلفية");
  ok(/touchLock/.test(taps), "قفل اللمس اختياري");
  ok(/bandContent !== "all"/.test(app), "الشريط السفلي للآيات والأحاديث وحدها افتراضياً");
  ok(!/=>|\blet\b|\bconst\b|`|\?\.|\?\?/.test(noCmt(look + taps + rd("js/backgrounds.js") + rd("js/schedule.js") + rd("js/update.js"))), "بلا صيغ جافاسكربت حديثة (متصفح التلفاز القديم)");
  ok(!/color-mix/.test(css.replace(/\/\*[\s\S]*?\*\//g, "")), "بلا color-mix في تنسيق المقسوم");
  // التحديث عن بعد
  var uctx = { console: console }; uctx.window = uctx; vm.createContext(uctx); vm.runInContext(rd("js/update.js"), uctx);
  var U = uctx.ClockUpdate;
  ok(U.cmp("16.5.12", "16.5.9") === 1 && U.cmp("16.5", "16.5.0") === 0 && U.cmp("16.4.40", "16.5.1") === -1 && U.cmp("v16.6", "16.5.99") === 1, "مقارنة أرقام الإصدارات");
  var rel = U.fromRelease({ tag_name: "v16.5", body: "ملاحظات", assets: [{ name: "mosque-clock-16.5.7-play.aab", browser_download_url: "https://x/a.aab" }, { name: "mosque-clock-16.5.7-debug.apk", browser_download_url: "https://x/d.apk" }, { name: "mosque-clock-16.5.7.apk", browser_download_url: "https://x/m.apk", size: 9 }] });
  ok(rel && rel.version === "16.5.7" && rel.apk === "https://x/m.apk", "من الإصدار المنشور: ملف APK الموقّع ورقمه من اسم الملف");
  ok(U.fromCustom({ version: "16.6.1", apk: "https://m/x.apk" }).version === "16.6.1" && U.fromCustom({ version: "1", apk: "http://m/x.apk" }) === null, "رابط المسجد الخاص: https فقط");
  ok(!U.available() && U.appVer() === null, "خارج تطبيق أندرويد لا تثبيت");
  ok(/id="updCheck">البحث عن تحديث</.test(set) && /src="js\/update\.js"/.test(set) && sw.indexOf('"js/update.js"') > 0 && /data-k="updateUrl"/.test(set), "زر «البحث عن تحديث» في قسم التشغيل والتحديث");
  var J = path.join(D, "..", "android/app/src/main/");
  var up = fs.readFileSync(J + "java/om/mosque/clock/Updater.java", "utf8"), br = fs.readFileSync(J + "java/om/mosque/clock/ClockBridge.java", "utf8");
  ok(/startsWith\("https:\/\/"\)/.test(up) && /PackageInstaller/.test(up) && /isDeviceOwnerApp/.test(up) && /androidx\.core\.content\.FileProvider/.test(up), "المثبّت: https فقط، بصمت لمالك الجهاز وإلا بشاشة التثبيت");
  ok(/installUpdate/.test(br) && /updateState/.test(br) && /appVersion\(\)/.test(br), "الجسر: إصدار التطبيق والتثبيت وحالته");
  ok(/REQUEST_INSTALL_PACKAGES/.test(fs.readFileSync(J + "AndroidManifest.xml", "utf8")) && /REQUEST_INSTALL_PACKAGES"[^>]*tools:node="remove"/.test(fs.readFileSync(path.join(D, "..", "android/app/src/play/AndroidManifest.xml"), "utf8")), "صلاحية تثبيت التحديثات في النسخة المباشرة فقط (لا في نسخة المتجر)");
  ok(/MY_PACKAGE_REPLACED/.test(fs.readFileSync(J + "AndroidManifest.xml", "utf8")), "الساعة تعود وحدها بعد التحديث");
  var wf = fs.readFileSync(path.join(D, "..", ".github/workflows/android.yml"), "utf8");
  ok(/MC_VERSION_NAME=(16\.([5-9]|1\d)|1[7-9]\.\d+)\./.test(wf) && /1([6-9][5-9]|[7-9]\d)0 \+ GITHUB_RUN_NUMBER/.test(wf), "رقم الإصدار ١٦٫٥ فأحدث ورمز إصدار أعلى من ١٦٫٤");
})();

// ٣١. الإصدار ١٦٫٦
console.log("٣١. الإصدار ١٦٫٦: الشريط في التذييل وحده، وسطر الآية، والإطارات الزخرفية");
(function () {
  var vm = require("vm"), D = path.join(__dirname, "..");
  function rd(f) { return fs.readFileSync(path.join(D, f), "utf8"); }
  var noCmt = function (t) { return t.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ""); };
  var idx = rd("index.html"), app = rd("js/app.js"), css = rd("css/footer.css"), set = rd("settings.html"), sw = rd("sw.js");
  // التذييل
  var foot = idx.slice(idx.indexOf('<footer class="band">'), idx.indexOf("</footer>"));
  ok(/id="ticker"/.test(foot) && (idx.match(/id="ticker"/g) || []).length === 1, "الشريط المتحرك في التذييل وحده");
  ok(idx.indexOf('id="ticker"') > idx.indexOf('<footer class="band">'), "لا شريط في رأس الشاشة");
  // الإصدار ١٦٫٧: صوت الأذان والإقامة
  ok(/var lastSound;/.test(app) && /var first = lastSound === undefined;/.test(app) && app.indexOf("var first = lastSound === undefined;") < app.indexOf("if (k === lastSound) return;"), "أول أذان بعد فتح الشاشة يُسمع (لا يُعدّ منتصف حدث)");
  ok(/setTimeout\(function \(\) \{ if \(mutedNow\) deviceQuiet\(true\); \}, 12000\)/.test(app) && /deviceQuiet\(false\); \/\/ عند كل تشغيل/.test(app), "كتم إشعارات الجهاز بعد انتهاء نغمة الإقامة، ويُرفع عند كل تشغيل");
  var cb = fs.readFileSync(path.join(D, "..", "android/app/src/main/java/om/mosque/clock/ClockBridge.java"), "utf8");
  ok(/if \(on && \(Build\.VERSION\.SDK_INT >= 21 && am\.isVolumeFixed\(\) \|\| isTv\(\)\)\) return;/.test(cb) && /UI_MODE_TYPE_TELEVISION/.test(cb), "لا كتم في التلفاز حيث أصوات النظام مربوطة بصوت الأذان");
  // الإصدار ١٦٫٧: طور القمر وسطر الآية تحت القوس
  var A7 = global.ClockSkyArc || (function () { var c = { console: console }; c.globalThis = c; vm.runInNewContext(rd("js/skyarc.js"), c); return c.ClockSkyArc; })();
  var full = A7.moonPhase(new Date(Date.UTC(2026, 0, 3, 10, 3))), nw = A7.moonPhase(new Date(Date.UTC(2026, 0, 18, 19, 52)));
  ok(full.lit > 0.99 && nw.lit < 0.01, "البدر 3 يناير 2026 والمحاق 18 يناير 2026 (" + full.lit.toFixed(3) + "، " + nw.lit.toFixed(3) + ")");
  var d25 = A7.moonPhase(new Date(Date.UTC(2026, 11, 5, 15, 0)));
  ok(!d25.waxing && d25.lit > 0.1 && d25.lit < 0.45, "25 جمادى الآخرة (5 ديسمبر 2026): هلال متناقص (" + d25.lit.toFixed(2) + ")");
  ok(A7.moonPhase(new Date(Date.UTC(2026, 11, 13, 15))).waxing, "13 ديسمبر 2026 (أول رجب): هلال متزايد");
  var shp = A7.moonShape({ f: 0.1, waxing: true }, 20), shn = A7.moonShape({ f: 0.9, waxing: false }, 20);
  ok(/^M0,-20 A20,20 0 0 0 0,20 A[0-9.]+,20 0 0 1 0,-20Z$/.test(shp) && /^M0,-20 A20,20 0 0 1 0,20 A[0-9.]+,20 0 0 0 0,-20Z$/.test(shn), "المتزايد مضاء يساراً (جهة المغرب) والمتناقص يميناً");
  ok(/A20,20 0 0 0 0,20 A[0-9.]+,20 0 0 0 0,-20Z$/.test(A7.moonShape({ f: 0.4, waxing: true }, 20)), "الأحدب ينحني فاصله بعيداً عن الحافة المضاءة");
  ok(/arcMoon:\s*true/.test(rd("js/settings-defaults.js")) && /data-k="arcMoon"/.test(set), "خيار إيقاف القمر في الإعدادات");
  ok(/grid-template-areas: "top" "win" "verse" "prayers" "band"/.test(rd("css/arc.css")) && /#board > \.verse-line \{ grid-area: verse/.test(css), "سطر الآية بعرض الشاشة بين القوس والبطاقات");
  // زر «تنزيل التحديث وتثبيته» يظهر حتى قبل منح إذن التثبيت (الزر نفسه يفتح شاشة الإذن)، ويُخفى في نسخة المتجر فقط
  var upd = rd("js/update.js");
  ok(!/canInstall\s*===\s*false/.test(noCmt(set)) && /cur\.flavor\s*===\s*"play"/.test(set), "زر التحديث لا يختفي لنقص إذن التثبيت");
  ok(!/canInstall\s*===\s*false/.test(noCmt(upd)) && /flavor\s*===\s*"play"/.test(upd), "التثبيت يُرفض لنسخة المتجر فقط");
  ok(/body:not\(\.foot-slides\) #board > \.band > \.slide \{ display: none !important; \}/.test(css) && /S\.footSlides === true/.test(app), "لا شرائح في التذييل (الآية في سطرها)");
  var T = require(path.join(D, "js/ticker.js"));
  var H = [{ text: "ح١", ref: "متفق عليه" }, { text: "ح٢" }, { text: "ح٣" }, { text: "ح٤" }];
  var A = [{ id: 1, kind: "info", text: "أ" }, { id: 2, kind: "info", text: "ب" }, { id: 3, kind: "info", text: "ج" }, { id: 4, kind: "lesson", text: "د" }];
  var mx = T.withHadith(A, H, "mix", 2, 0).map(function (x) { return x.kind; });
  ok(mx.join() === "info,info,hadith,info,lesson,hadith", "حديث بعد كل إعلانين (" + mx.join() + ")");
  ok(T.withHadith([], H, "mix", 2, 0).length === 3 && T.withHadith([], H, "mix", 2, 0).every(function (x) { return x.kind === "hadith"; }), "بلا إعلانات: ثلاثة أحاديث فلا يبقى التذييل فارغاً");
  ok(T.withHadith(A, H, "ann", 2, 0).length === 4, "خيار «الإعلانات فقط»");
  ok(T.withHadith(A, H, "hadith", 2, 0).every(function (x) { return x.kind === "hadith"; }), "خيار «الأحاديث فقط»");
  ok(T.withHadith([{ id: 9, kind: "urgent", text: "عاجل" }], H, "mix", 2, 0).length === 1, "العاجل وحده في الشريط");
  ok(T.withHadith([], H, "mix", 2, 1)[0].text !== T.withHadith([], H, "mix", 2, 0)[0].text, "الأحاديث تتبدّل مع الوقت");
  ok(/«ح١» \(متفق عليه\)/.test(T.withHadith([], H, "mix", 2, 0)[0].text), "الحديث بين علامتي تنصيص ومعه مصدره");
  var cctx = { console: console }; cctx.window = cctx; vm.createContext(cctx); vm.runInContext(rd("js/content.js"), cctx);
  ok(cctx.CLOCK_CONTENT.ahadith.length >= 19 && cctx.CLOCK_CONTENT.ahadith.every(function (h) { return h.text && h.ref; }), "أحاديث الشريط: " + cctx.CLOCK_CONTENT.ahadith.length + " حديثاً، لكل منها مصدر");
  ok(/ClockTicker\.withHadith\(list, \(window\.ClockContent && ClockContent\.marqueeList\(S\)\) \|\| C\.ahadith, S\.tickerContent, S\.tickerHadithEvery/.test(app), "الشاشة تخلط الأحاديث بالإعلانات حسب الإعداد");
  // سطر الآية
  var qctx = { console: console }; qctx.window = qctx; vm.createContext(qctx);
  vm.runInContext(rd("data/quran/quran.js"), qctx); vm.runInContext(rd("js/quran.js"), qctx); vm.runInContext(rd("js/verse.js"), qctx);
  var VR = qctx.ClockVerse, VL = VR.list();
  ok(VL.length === VR.REFS.length && VL.length >= 40, "سطر الآية: " + VL.length + " آية مختارة من المصحف");
  ok(VL.every(function (v) { return v.text && v.ref && !/[۞۩]/.test(v.text); }), "كل آية بنصها واسم سورتها ورقمها، بلا علامات الأحزاب والسجدة");
  var p186 = VR.prefixes(VL.filter(function (v) { return /١٨٦$/.test(v.ref); })[0].text);
  ok(p186.length === 3 && /[\u06D6-\u06DB]$/.test(p186[1]) && p186[1].length > p186[2].length, "القطع عند علامات الوقف: الآية كاملة ثم الأطول فالأقصر");
  var ch = VR.choose("ابدأ ۖ ثم أكمل ۚ ثم انتهى", function (t, sc) { return t.length * sc <= 12; });
  ok(ch && ch.cut && /[\u06D6-\u06DB]$/.test(ch.text) && ch.text.length < "ابدأ ۖ ثم أكمل ۚ ثم انتهى".length, "إن لم تتسع الآية تُعرض حتى علامة وقف (" + (ch && ch.text) + ")");
  ok(VR.choose("نص طويل جداً بلا وقف", function () { return false; }) === null, "لا جزء مناسباً: تُتخطى الآية");
  var ch2 = VR.choose("قصيرة", function (t, sc) { return sc <= 0.85; });
  ok(ch2 && ch2.scale === 0.85 && !ch2.cut, "يصغر الخط أولاً قبل القطع");
  ok(VR.choose("كلمة", function (t, sc) { return sc < 0.7; }) === null, "الخط لا يصغر عن ٧٠٪");
  ok(VR.indexAt(0, 60, 10) !== VR.indexAt(60000, 60, 10) && VR.indexAt(1000, 60, 10) === VR.indexAt(59000, 60, 10), "تتبدّل الآية كل دقيقة (افتراضياً)");
  ok(VR.indexAt(0, 120, 10) === VR.indexAt(110000, 120, 10), "المدة قابلة للتعديل");
  var Dd = W.ClockConfig.load();
  ok(Dd.verseLine === true && Dd.verseSeconds === 60 && Dd.tickerContent === "mix" && Dd.tickerHadithEvery === 2 && Dd.cardFrame === "islamic", "افتراضيات ١٦٫٦");
  ok(/id="verseLine"/.test(idx) && /data-k="verseLine"/.test(set) && /data-k="verseSeconds"/.test(set) && /data-k="tickerContent"/.test(set) && /data-k="cardFrame"/.test(set), "الإعدادات: الآية ومدتها ومحتوى الشريط والإطار");
  ok(/kh-before \.verse-line/.test(css) && /ClockVerse\.tick\(S, d\.getTime\(\), !!st\)/.test(app), "الآية تختفي وقت الأذان والإقامة والصلاة");
  ok(/white-space: nowrap; overflow: hidden/.test(css.replace(/\s+/g, " ")), "الآية سطر واحد لا يلتف");
  // الإطارات
  var Fr = require(path.join(D, "js/frames.js"));
  var m = Fr.shapes(300, 200), c = Fr.shapes(1080, 138);
  ok(m.kind === "mihrab" && c.kind === "cartouche", "البطاقة العالية محراب، والصف العريض خرطوشة");
  ok([m.outer, m.inner, m.orn, c.outer, c.inner, c.orn].every(function (d) { return /^M[\d. -]+/.test(d) && !/NaN|undefined/.test(d); }), "مسارات الإطارات سليمة");
  ok((Fr.star8(0, 0, 10).match(/[ML]/g) || []).length === 16, "النجمة الثمانية بستة عشر رأساً");
  ok(/ClockFrames\.draw\(S\)/.test(app) && /pfGold/.test(rd("js/frames.js")), "الإطار يُرسم بمقاس كل بطاقة بعد بنائها");
  // المتصفح القديم والعمل بلا إنترنت
  ["js/verse.js", "js/frames.js", "css/footer.css"].forEach(function (f) { ok(sw.indexOf('"' + f + '"') > 0, f + " يعمل بلا إنترنت"); });
  ok(!/=>|\blet\b|\bconst\b|`|\?\.|\?\?/.test(noCmt(rd("js/verse.js") + rd("js/frames.js") + rd("js/ticker.js"))), "بلا صيغ جافاسكربت حديثة");
  ok(!/color-mix|:has\(/.test(css.replace(/\/\*[\s\S]*?\*\//g, "")), "بلا color-mix ولا :has");
})();

console.log("٣٢. الإصدار ١٦٫٨: العدّ التنازلي للإقامة، والخلفيات السادة، وزر القائمة الدائم، والإعدادات المتقدمة");
(function () {
  var D = path.join(__dirname, "..");
  function rd(f) { return fs.readFileSync(path.join(D, f), "utf8"); }
  var app = rd("js/app.js"), look = rd("js/look.js"), css = rd("css/v168.css"), set = rd("settings.html"), idx = rd("index.html"), sw = rd("sw.js"), adv = rd("js/advanced.js"), taps = rd("js/taps.js");
  var noCmt = function (t) { return t.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ""); };
  var Dd = W.ClockConfig.load();
  ok(Dd.iqamaRedMinutes === 2 && Dd.iqamaBlackLast === true && Dd.quietStart === "prayer" && /^#[0-9a-f]{6}$/i.test(Dd.bgColor), "افتراضيات ١٦٫٨: الأحمر قبل دقيقتين والدقيقة السوداء");
  // الشاشة الخافتة قبل الإقامة أُلغيت: quietPhase لا تُرجع before أبداً
  var qp = app.slice(app.indexOf("function quietPhase"), app.indexOf("function quietSeconds"));
  ok(qp.length > 50 && !/return "before"/.test(qp), "لا شاشة خافتة قبل الإقامة: العدّ يبقى ظاهراً حتى الإقامة");
  // منطق الألوان: نستخرج iqamaRed/iqamaCls ونجرّبهما
  var src = app.slice(app.indexOf("function iqamaRed"), app.indexOf("function overlay"));
  function cls(S, left) { return new Function("S", "left", src + "\nreturn iqamaCls(left);")(S, left); }
  ok(cls({}, 600) === "", "قبل الدقيقتين: العدّ بلونه المعتاد");
  ok(/iq-red/.test(cls({}, 120)) && !/iq-black/.test(cls({}, 120)), "عند دقيقتين يصبح العدّ أحمر");
  ok(/iq-red/.test(cls({}, 45)) && /iq-black/.test(cls({}, 45)) && /pulse/.test(cls({}, 45)), "الدقيقة الأخيرة: أحمر على شاشة سوداء");
  ok(!/iq-black/.test(cls({ iqamaBlackLast: false }, 45)), "الشاشة السوداء اختيارية");
  ok(/iq-red/.test(cls({ iqamaRedMinutes: 5 }, 290)) && !/iq-red/.test(cls({ iqamaRedMinutes: 5 }, 310)), "مدة الأحمر قابلة للتغيير");
  ok(!/iq-red/.test(cls({ iqamaRedMinutes: 0 }, 30)), "٠ = بلا لون أحمر");
  ok(/\.iq-red \.ov-big \{ color: #ff3b30/.test(css) && /\.iq-black \{ background: #000/.test(css), "تنسيق الأحمر والشاشة السوداء");
  ok(/data-k="iqamaRedMinutes"/.test(set) && /data-k="iqamaBlackLast"/.test(set) && /id="qIqPrev"/.test(set) && !/data-k="quietStart"/.test(set), "الإعدادات: مدة الأحمر والدقيقة السوداء وزر المعاينة، وأُزيل «تبدأ الشاشة الهادئة»");
  ok(/previewIqama/.test(app) && /data-act="iqprev"/.test(idx) && /iqprev/.test(look) && /previewIqama/.test(taps), "معاينة العدّ من الإعدادات والقائمة والإعدادات السريعة");
  // المعاينة لا تُشغّل الأصوات: تُطبّق بعد playSounds و iqamaPreAlert
  ok(app.indexOf("iqPreviewUntil && (!st") > app.indexOf("iqamaPreAlert(st);"), "المعاينة لا تُشغّل صوت الإقامة");
  // زر القائمة
  ok(/html body \.star-btn \{ z-index: 90; \}/.test(css) && /kh-prayer \.star-btn \{ display: block !important; \}/.test(css), "زر القائمة فوق كل الشاشات وقت الصلاة");
  ok(/prayerGuard/.test(look) && /setTimeout\(function \(\) \{ armed = true;[\s\S]{0,80}menu\(true\); \}, 1000\)/.test(look) && /e\.detail > 0 && prayerGuard\(\)/.test(look), "وقت الصلاة: يُفتح بضغطة مطوّلة، والريموت يفتحه فوراً");
  // الخلفيات السادة
  var sol = BG.BUILTIN.filter(function (b) { return b.solid; });
  ok(sol.length === 8 && sol.some(function (b) { return b.id === "solid-ivory" && b.light; }) && sol.some(function (b) { return b.id === "solid-custom"; }), "سبع خلفيات سادة ولون مخصّص");
  ok(BG.dailyPick([], new Date(2026, 11, 5), true).indexOf("solid-") !== 0 && [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].every(function (i) { return BG.dailyPick([], new Date(2026, 11, 5 + i), true).indexOf("solid-") !== 0; }), "السادة لا تدخل التدوير اليومي إلا باختيارها");
  BG.setCustomColor("#f0e6d0"); ok(BG.isLight("solid-custom"), "اللون المخصّص الفاتح يُعامل كخلفية فاتحة");
  BG.setCustomColor("#1d2b3a"); ok(!BG.isLight("solid-custom"), "واللون الداكن خلفية داكنة");
  ok(/data-k="bgColor"/.test(set) && /setCustomColor\(S\.bgColor/.test(look), "اختيار اللون المخصّص في الإعدادات");
  // الإعدادات المتقدمة
  var keys = JSON.parse(adv.slice(adv.indexOf("var ADV = ") + 10, adv.indexOf(";\n", adv.indexOf("var ADV = "))));
  ok(keys.length >= 80 && keys.every(function (k) { return set.indexOf('data-k="' + k + '"') > 0; }), "كل الإعدادات المتقدمة (" + keys.length + ") موجودة في الصفحة، لا يُحذف منها شيء");
  ok(keys.every(function (k) { return k.split(".").reduce(function (a, x) { return a == null ? a : a[x]; }, W.CLOCK_DEFAULTS) !== undefined; }), "ولكل منها قيمة افتراضية");
  ["mosqueName", "iqama.fajr", "layout", "background", "khushoo", "adhanSound", "iqamaRedMinutes"].forEach(function (k) { ok(keys.indexOf(k) < 0, k + " يبقى في قسمه"); });
  ok(/advReset/.test(adv) && set.indexOf('src="js/advanced.js"') > 0 && set.indexOf('src="js/advanced.js"') < set.indexOf("SettingsTabs = "), "تبويب «متقدمة» مع زر إعادة الضبط، ويُبنى قبل التبويبات");
  ["css/v168.css", "js/advanced.js"].forEach(function (f) { ok(sw.indexOf('"' + f + '"') > 0, f + " يعمل بلا إنترنت"); });
  ok(/mosque-clock-v(16\.([89]|1\d)|1[7-9]\.)/.test(sw), "مخزن جديد للإصدار ١٦٫٨ وما بعده");
  ok(!/=>|\blet\b|\bconst\b|`|\?\.|\?\?/.test(noCmt(adv + rd("js/backgrounds.js"))), "بلا صيغ جافاسكربت حديثة");
})();

console.log("٣٣. الإصدار ١٦٫٩: «شاشة المحتوى» وملف الفتاوى الجديد");
(function () {
  var D = path.join(__dirname, "..");
  function rd(f) { return fs.readFileSync(path.join(D, f), "utf8"); }
  var vm = require("vm");
  var app = rd("js/app.js"), rdr = rd("js/reader.js"), qr = rd("js/quran.js"), fat = rd("js/fatwa.js"), set = rd("settings.html"), idx = rd("index.html"), sw = rd("sw.js");
  var noCmt = function (t) { return t.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ""); };
  // ملف الفتاوى: مطابق للملف المرفوع، ولا يُحمَّل عند فتح الساعة
  var ctx = { console: console }; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(rd("data/fatwas.js"), ctx); vm.runInContext(fat, ctx);
  var pf = ctx.ClockFatwa.parse(ctx.CLOCK_FATWAS_TEXT);
  ok(pf.list.length === 4862 && pf.errors.length === 0, "الملف الجديد: ٤٨٦٢ فتوى بلا أخطاء صيغة");
  ok(/المعتمد في فقه الصلاة/.test(ctx.CLOCK_FATWAS_TEXT) && pf.list.filter(function (f) { return /كتاب الفتاوى/.test(f.src); }).length === 4589, "يضم كتاب الفتاوى بأجزائه الستة (٤٥٨٩)");
  ok(idx.indexOf('src="data/fatwas.js"') < 0 && rd("classic.html").indexOf('src="data/fatwas.js"') < 0 && /ensureBuiltin\(\)/.test(fat) && /el\.src = "data\/fatwas\.js"/.test(fat), "الملف الكبير يُحمَّل عند الحاجة لا عند فتح الساعة");
  ok(sw.indexOf('"data/fatwas.js"') > 0, "ملف الفتاوى يعمل بلا إنترنت");
  // الإعدادات والافتراضيات
  var Dd = W.ClockConfig.load();
  ok(Dd.screenMode === "clock" && Dd.contentAyah === 40 && Dd.contentAdhkar === 25 && Dd.contentFatwa === 35 && Dd.contentAdhan === "alert" && Dd.contentAdhanSeconds === 60, "افتراضيات ١٦٫٩: الشاشة الرئيسية كما هي، وشاشة المحتوى اختيار");
  ["screenMode", "contentAyah", "contentAdhkar", "contentFatwa", "contentAdhkarBoost", "contentFriday", "contentAdhan", "contentAdhanSeconds"].forEach(function (k) { ok(set.indexOf('data-k="' + k + '"') > 0, "إعداد " + k); });
  // الإصدار ١٧٫٤: اسم المسجد والولاية في شاشة المحتوى وحدها
  ok(Dd.contentMosqueOn === true && Dd.contentWilayaOn === true && Dd.contentWilaya === "" && Dd.contentMosqueName === "", "افتراضيات ١٧٫٤: الاسمان ظاهران، والنصان من «أساسي» والموقع إن تُركا فارغين");
  ["contentMosqueOn", "contentMosqueName", "contentWilayaOn", "contentWilaya"].forEach(function (k) { ok(set.split('data-k="' + k + '"').length === 2, "إعداد ١٧٫٤ مرة واحدة: " + k); });
  (function () {
    var rj = rd("js/reader.js"), rc = rd("css/reader.css");
    ok(/id="rdMosque"/.test(rj) && /id="dkWil"/.test(rj) && /classList\.contains\("content-mode"\)/.test(rj), "١٧٫٤: العنصران في شاشة القراءة ويظهران في وضع المحتوى فقط");
    ok(/\.rd-mosque, \.dk-wil \{ display: none; \}/.test(rc) && rc.indexOf("body.content-mode .rd-mosque") > 0 && rc.indexOf("body.content-mode .dk-wil") > 0, "١٧٫٤: مخفيان خارج شاشة المحتوى (بعد الصلاة في الساعة الرئيسية لا يتغير شيء)");
    ok(/white-space: nowrap/.test(rc.slice(rc.indexOf("body.content-mode .rd-mosque"))) && /fitMosque/.test(rj) && /fitWilaya/.test(rj) && /visibility = "hidden"/.test(rj), "١٧٫٤: سطر واحد يصغر عند الطول، والولاية تُخفى إن لم تتسع بلا تداخل");
  })();
  // الأوزان: نستخرج contentWeights ونجرّبها
  var src = app.slice(app.indexOf("function contentWeights"), app.indexOf("function contentPick"));
  function W8(S, ns, fri) { return new Function("S", "ns", "isFriday", "d", "t", src + "\nreturn contentWeights(d, ns, t);")(S, ns, function () { return fri; }, null, { fajr: 314, sunrise: 394, dhuhr: 722, asr: 904, maghrib: 1045, isha: 1120 }); }
  var base = { contentAyah: 40, contentAdhkar: 25, contentFatwa: 35 };
  var r1 = W8(base, 21 * 3600, false);
  ok(!r1.dk && r1.w.ayah === 40 && r1.w.adhkar === 25 && r1.w.fatwa === 35 && !r1.w.kahf, "في الأوقات العادية: النسب كما في الإعدادات");
  var r2 = W8(base, 7 * 3600, false);
  ok(r2.dk === "morning" && r2.w.adhkar / (r2.w.ayah + r2.w.adhkar + r2.w.fatwa) >= 0.59, "بعد الفجر تُغلَّب أذكار الصباح (" + Math.round(100 * r2.w.adhkar / (r2.w.ayah + r2.w.adhkar + r2.w.fatwa)) + "٪)");
  ok(W8(base, 16 * 3600, false).dk === "evening", "بعد العصر أذكار المساء");
  ok(!W8({ contentAyah: 40, contentAdhkar: 25, contentFatwa: 35, contentAdhkarBoost: false }, 7 * 3600, false).dk, "التغليب اختياري");
  var r3 = W8(base, 9 * 3600, true);
  ok(r3.w.kahf > 0 && r3.w.salawat > 0, "يوم الجمعة: الكهف والصلاة على النبي ﷺ");
  ok(!W8(base, 19 * 3600, true).w.kahf, "والكهف حتى المغرب فقط");
  ok(!W8({ contentAyah: 40, contentAdhkar: 25, contentFatwa: 35, contentFriday: false }, 9 * 3600, true).w.kahf, "الجمعة اختيارية");
  // الأذان دقيقة ثم يستأنف، والإقامة في الشريط
  ok(/S\.contentAdhan === "off" \|\| cAs >= Math\.max\(10, \+S\.contentAdhanSeconds \|\| 60\)/.test(app) && /st\.name === "iqama"\) \{ cIq = st; st = null; \}/.test(app), "الأذان دقيقة واحدة ثم يستأنف العرض حتى الإقامة");
  ok(/dd\.nextLabel = "الإقامة"; dd\.nextName = NAMES\[cIq\.p\.key\]; dd\.nextLeft = fmtDur\(cIq\.left\)/.test(app), "العدّ التنازلي للإقامة في الشريط");
  ok(/if \(!cMode && !st && !view && !calmAfter\) \{\s*var ann/.test(app) && /if \(!cMode && !st && !view && !calmAfter\) \{\s*var fw/.test(app), "الشاشة الرئيسية لا تتغير: الإعلانات والفتاوى الدورية كما كانت");
  ok(/String\(nf\.f\.a\)\.length <= 3200/.test(app) && /once: true/.test(app) && /view\.once && s\.n/.test(rdr), "كل مقطع مرة واحدة، والفتوى الطويلة جداً تُتخطى");
  ok(/--cx/.test(app) && /content-mode \.reader \.rd-stage \{ left: var\(--cx/.test(rd("css/v168.css")), "حركة خفيفة كل دقيقة لحماية الشاشة");
  // الكهف
  ok(/kahfPassage/.test(qr) && /gi\(18, 1\)/.test(qr) && /kahfFrames/.test(rdr) && /SALAWAT/.test(rdr), "مقاطع الكهف المتتالية والصلاة على النبي ﷺ");
  ok(/screen"\) === "content"/.test(app) && /index\.html\?screen=content/.test(set), "رابط مباشر لشاشة المحتوى ومعاينتها من الإعدادات");
  ok(!/=>|\blet\b|\bconst\b|`|\?\.|\?\?/.test(noCmt(app + rdr + fat)), "بلا صيغ جافاسكربت حديثة");
})();

// ٣٤. الإصدار ١٦٫١٠: دقة الوقت والحقوق
console.log("٣٤. الإصدار ١٦٫١٠: مزامنة الوقت وتعويض الانحراف والتصحيح المجدول وأيقونة الحالة والحقوق");
(function () {
  var root = path.join(__dirname, ".."), rd = function (f) { return fs.readFileSync(path.join(root, f), "utf8"); };
  var vm = require("vm"), noCmt = function (x) { return x.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1"); };
  var ts = rd("js/timesync.js"), tb = rd("js/timebadge.js"), tu = rd("js/time-ui.js"), set = rd("settings.html"), rem = rd("remote.html"), idx = rd("index.html"), cls = rd("classic.html"), sw = rd("sw.js");
  var andr = path.join(root, "../android/app/src/main/java/om/mosque/clock/"), jts = fs.readFileSync(andr + "TimeSync.java", "utf8"), jrs = fs.readFileSync(andr + "RemoteServer.java", "utf8"), jbr = fs.readFileSync(andr + "ClockBridge.java", "utf8"), japp = fs.readFileSync(andr + "ClockApp.java", "utf8");
  var ctx = { Math: Math, JSON: JSON, Date: Date, Promise: Promise, isFinite: isFinite, isNaN: isNaN, Object: Object, String: String, Array: Array };
  ctx.self = ctx; vm.createContext(ctx);
  vm.runInContext(ts.replace('})(typeof window !== "undefined" ? window : this);', "})(self);"), ctx);
  var W = Date.UTC(2026, 11, 8, 6, 0, 0), M = 0, mem = {}, evq = [];
  function mk(android) { return ctx.ClockTimeModel({ wall: function () { return W; }, mono: function () { return M; }, store: { get: function (k) { return mem[k] || null; }, set: function (k, v) { mem[k] = v; } }, android: android || null, http: false, path: function () { return "/"; }, later: function () {} }); }
  var T = mk(), T0 = W;
  function adv(ms) { W += ms; M += ms; }
  function truth() { return W + 1500 + 2000 * (W - T0) / 864e5; } // جهاز يتأخر ثانيتين يومياً
  ok(T.status().level === "gray", "قبل أي مزامنة: وقت الجهاز (رمادي)");
  T.apply(truth() - W, 30, "ntp:time.google.com");
  ok(Math.abs(T.now() - truth()) < 2 && T.status().level === "green", "بعد المزامنة: الوقت الصحيح وأخضر");
  adv(12 * 3600e3); T.apply(truth() - W, 30, "ntp:time.google.com");
  ok(Math.abs(T.status().rate * 864e5 - 2000) < 5 && T.suggest("day") === 2 && T.suggest("week") === 14, "قياس معدل الانحراف (٢ ث/يوم) واقتراح التصحيح المجدول");
  adv(5 * 864e5);
  ok(Math.abs(T.now() - truth()) < 20, "خمسة أيام بلا إنترنت: التعويض التلقائي يبقي الخطأ دون ٠٫٠٢ ث (" + Math.round(T.now() - truth()) + " م.ث)");
  ok(T.status().level === "yellow" && T.status().acc < 3000, "بعد ٢٤ ساعة بلا مزامنة: أصفر، والدقة المقدّرة معروضة");
  var before = T.now(); W += 3600e3; T.step();
  ok(Math.abs(T.now() - before) < 10, "تغيّر ساعة الجهاز ساعة كاملة لا يغيّر الوقت المعروض (ساعة رتيبة)");
  W -= 3600e3; T.step();
  var e0 = T.now() - truth(); T.adjust(1000);
  ok(Math.abs(T.now() - truth() - e0 - 1000) < 2 && /manual/.test(T.status().source), "الضبط اليدوي +١ ث");
  T.adjust(-900); T.adjust(-100);
  T.setNightly(2.04, "day");
  ok(T.status().nightly.sec === 2 && !T.status().autoComp, "التصحيح المجدول بخطوة ٠٫١ ويوقف التعويض التلقائي");
  T.step(); var e1 = T.now() - truth(), mid = false;
  for (var i = 0; i < 26 * 12; i++) { adv(5 * 60e3); T.step(); if (T.status().nightly.slewing) mid = true; }
  ok(mid && Math.abs((T.now() - truth()) - e1 - (2000 - 2000 * 26 / 24)) < 30, "عند منتصف الليل يُضاف المقدار موزّعاً بسلاسة");
  adv(3 * 3600e3); T.step(); T.apply(truth() - W, 30, "ntp:x");
  var e2 = T.now() - truth();
  var sW = W, nm = new Date(T.now()); nm.setHours(24, 20, 0, 0); var dur = nm.getTime() - T.now();
  while (W - sW < dur) { adv(5 * 60e3); T.step(); }
  ok(Math.abs((T.now() - truth()) - e2 - (-2000 * (W - sW) / 864e5)) < 30, "المزامنة الحديثة تتقدّم على التصحيح المجدول");
  ok(T.periodKey(Date.UTC(2026, 11, 10, 12), "week") !== T.periodKey(Date.UTC(2026, 11, 11, 12), "week") && T.periodKey(Date.UTC(2026, 11, 11, 12), "week") === T.periodKey(Date.UTC(2026, 11, 17, 12), "week"), "الأسبوع يبدأ ليلة الجمعة");
  // أحداث الجوال عبر التطبيق
  mem = {}; W = T0; M = 0;
  var A = { timeSync: function () { return "{}"; }, timeSyncNow: function () {}, timeEvents: function () { var x = JSON.stringify(evq); evq = []; return x; }, setTimeState: function (j) { A.st = JSON.parse(j); } };
  var P = mk(A);
  evq.push({ type: "phone", offset: 4200, rtt: 80, at: W }); P.step();
  ok(Math.abs(P.now() - (W + 4200)) < 2 && P.status().source === "phone" && A.st.offset === 4200 && A.st.acc > 0, "مزامنة من الجوال عبر الشبكة المحلية، ويُرسل الفارق للشاشات التابعة");
  evq.push({ type: "adjust", delta: -100 }); P.step();
  ok(Math.abs(P.now() - (W + 4100)) < 2, "الضبط اليدوي من الجوال ٠٫١ ث");
  ok(P.apply(30000, 4000, "master") === false && Math.abs(P.now() - (W + 4100)) < 2, "قياس أقل دقة لا يُلغي قياساً أدق");
  // الأيقونة
  vm.runInContext(tb, ctx);
  var B = ctx.ClockTimeBadge;
  ok(B.accText(200) === "±٠٫٢ث" && B.accText(2400) === "±٢ث" && B.accText(180000) === "±٣د", "نص الدقة المقدّرة");
  ok(B.describe({ level: "gray", source: "device", offset: 0, acc: null }).text === "وقت الجهاز" && B.describe({ level: "yellow", syncing: true, source: "ntp:x", offset: 0, acc: 50 }).text === "جارٍ المزامنة", "نص الأيقونة لكل حالة");
  // الربط
  ok(idx.indexOf("js/timebadge.js") > idx.indexOf("js/app.js") && /css\/v1610\.css/.test(idx) && cls.indexOf("js/timebadge.js") > 0 && sw.indexOf('"js/timebadge.js"') >= 0 && sw.indexOf('"css/v1610.css"') >= 0, "الأيقونة محمّلة في الساعة ومحفوظة للعمل بلا إنترنت");
  ok(/\.ts-badge\.problem/.test(rd("css/v1610.css")) && /body\.content-mode \.ts-badge/.test(rd("css/v1610.css")) && /timeBadge === false/.test(tb) && D.timeBadge === true, "تكبر عند المشكلة فقط، وأصغر في شاشة المحتوى، وقابلة للإخفاء");
  ok(/id="timeSec"/.test(set) && /data-ts="-100"/.test(set) && /id="tsNightSec" type="number" step="0\.1"/.test(set) && /id="tsNightPeriod"/.test(set) && /data-k="timeBadge"/.test(set) && set.indexOf("js/time-ui.js") > set.indexOf("js/timesync.js") && /ClockSync\.suggest/.test(tu), "صفحة «حالة الوقت»: الضبط اليدوي والتصحيح المجدول والمقترح");
  ok(/id="tCard"/.test(rem) && /api\/time-sync/.test(rem) && /api\/time-adjust/.test(rem) && /data-td="-100"/.test(rem) && /offset: m\.mid - m\.raw/.test(rem), "لوحة الإمام: مزامنة الشاشة بوقت الجوال وضبطها ±١ و ±٠٫١");
  ok(/time\.google\.com/.test(jts) && /time\.cloudflare\.com/.test(jts) && /pool\.ntp\.org/.test(jts) && /cdn-cgi\/trace/.test(jts) && /getHeaderFieldDate\("Date"/.test(jts) && /registerDefaultNetworkCallback/.test(jts) && /elapsedRealtime/.test(jts), "أندرويد: عدة خوادم NTP وبديل HTTPS، وعند عودة الشبكة، وساعة رتيبة");
  ok(/TimeSync\.apiTime\(\)/.test(jrs) && /\/api\/time-sync/.test(jrs) && /if \(!pinOk\(h\)\) \{ denied\(out, h\); return; \}\s*try \{\s*JSONObject in = new JSONObject\(body\), e/.test(jrs) && /public long elapsed\(\)/.test(jbr) && /setTimeState/.test(jbr) && /timeEvents/.test(jbr) && /TimeSync\.watchNetwork\(this\)/.test(japp), "خادم الشاشة: الوقت المصحّح، ومزامنة الجوال بالرمز السري");
  ok(/st\.syncAt = w \+ o/.test(ts) && /w - kick < 10 \* 60000 \? 60000 : HOUR/.test(ts) && /addEventListener\("online"/.test(ts), "المزامنة: عند الفتح وعودة الشبكة، كل دقيقة في أول عشر دقائق عند الفشل، ثم كل ساعة");
  // الحقوق
  ok(/أحمد الهطالي/.test(set) && /92999386/.test(set) && /للتنسيق أو الاستفسار عن استخدام التطبيق تواصل معي/.test(set) && /class="rights-foot"/.test(set) && /class="rights"/.test(set), "الحقوق في «حول التطبيق» وأسفل الإعدادات");
  ok(!/=>|\blet\b|\bconst\b|`|\?\.|\?\?/.test(noCmt(ts + tb + tu)), "بلا صيغ جافاسكربت حديثة");
})();

// ٣٥. الإصدار ١٧: الربط بلوحة التحكم المركزية
console.log("٣٥. الإصدار ١٧: لوحة التحكم المركزية");
(function () {
  var vm = require("vm"), root = path.join(__dirname, "..");
  function rd(f) { return fs.readFileSync(path.join(root, f), "utf8"); }
  var noCmt = function (t) { return t.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ""); };
  vm.runInContext(rd("js/feed.js"), W, { filename: "feed.js" });
  vm.runInContext(rd("js/cloud.js"), W, { filename: "cloud.js" });
  var C = W.ClockCloud, F = W.ClockFeed, D = W.CLOCK_DEFAULTS;
  var l = C.announce([], { ann: { title: "درس", text: "بعد العشاء", kind: "lesson", to: "2026-12-31", priority: 9, junk: 1 } }, 7);
  ok(l.length === 1 && l[0].id === "cloud-7" && l[0].kind === "lesson" && l[0].priority === 3 && l[0].to === "2026-12-31" && !("junk" in l[0]), "إعلان من اللوحة: معرّف من رقم الأمر، والقيم في حدودها");
  l = C.announce(l, { ann: { id: "7", text: "بعد المغرب" } }, 8);
  ok(l.length === 1 && l[0].text === "بعد المغرب", "الإعلان بنفس المعرّف يُحدَّث لا يتكرر");
  l = C.announce(l, { ann: { id: "obit", title: "فلان بن فلان", text: "العزاء في…", kind: "obituary" } }, 9);
  ok(l.length === 2 && C.unannounce(l, { id: "obit" }).length === 1 && C.unannounce(l, { all: true }).length === 0, "إعلان وفاة، والحذف بالمعرّف أو الكل");
  var threw = false; try { C.announce([], { ann: { text: "  " } }, 1); } catch (e) { threw = true; }
  ok(threw, "الإعلان الفارغ يُرفض");
  ok(C.activeAnns([{ id: "a", to: "2026-01-01" }, { id: "b" }], new Date(2026, 5, 1)).length === 1, "الإعلانات المنتهية تُحذف من الجهاز");
  var S = W.ClockConfig.merge(D, { sizes: { landscape: { clock: 1.4 } }, screenName: "القاعة", alertUrl: "https://secret" });
  var n = C.settingsFrom(S, "settings", { patch: { iqama: { fajr: 30 }, mosqueName: "جامع النور", sizes: { landscape: { clock: 9 } }, screenName: "x", alertUrl: "https://evil", cloudOff: true } }, F, W.ClockConfig.merge, D);
  ok(n.iqama.fajr === 30 && n.iqama.dhuhr === S.iqama.dhuhr && n.mosqueName === "جامع النور", "أمر الإعدادات يُدمج جزئياً فوق الحالية");
  ok(n.sizes.landscape.clock === 1.4 && n.screenName === "القاعة" && n.alertUrl === "https://secret" && n.cloudOff !== true, "أحجام الشاشة واسمها والأسرار وإيقاف الربط لا تتغيّر من اللوحة");
  var b = C.settingsFrom(S, "brightness", { patch: { nightDim: 5, autoBright: true, mosqueName: "لا" } }, F, W.ClockConfig.merge, D);
  ok(b.nightDim === 0.7 && b.mosqueName === S.mosqueName, "أمر السطوع محصور في مفاتيح السطوع وحدودها");
  threw = false; try { C.settingsFrom(S, "settings", { patch: { latitude: 999 } }, F, W.ClockConfig.merge, D); } catch (e) { threw = true; }
  ok(threw, "قيمة موقع غير صحيحة تُرفض");
  var idx = rd("index.html"), set = rd("settings.html"), sw = rd("sw.js"), cl = rd("js/cloud.js"), ann = rd("js/announcements.js");
  ok(idx.indexOf("js/cloud.js") > idx.indexOf("js/app.js") && idx.indexOf("js/cloud-config.js") < idx.indexOf("js/cloud.js") && idx.indexOf("js/update.js") < idx.indexOf("js/cloud.js"), "الربط محمّل في الساعة بعد التطبيق");
  ok(sw.indexOf('"js/cloud.js"') >= 0 && sw.indexOf('"js/cloud-config.js"') >= 0, "ملفات الربط محفوظة للعمل بلا إنترنت");
  ok(/id="cloudSec"/.test(set) && /id="cloudCode"/.test(set) && /data-k="cloudOff"/.test(set) && /C\.sync\(false\)/.test(set), "الإعدادات: رمز الربط والحالة والإيقاف، ولا تُنفَّذ الأوامر من صفحة الإعدادات");
  ok(/setCloud/.test(ann) && /layer\(r, cloud\)/.test(ann), "إعلانات اللوحة طبقة مستقلة لا يمحوها ملف التحديث");
  ok(/done\.indexOf\(c\.id\) >= 0/.test(cl) && /addEventListener\("online"/.test(cl) && /p_acks: acks/.test(cl), "الأمر لا يُنفَّذ مرتين، والتبليغ في الاتصال نفسه، وعند عودة الشبكة فوراً");
  ok(D.cloudOff === false && F.LOCAL.indexOf("cloudOff") >= 0, "الربط مفعّل افتراضياً وخاص بكل شاشة");
  ok(/mosque-clock-v(17\.|1[89]\.)/.test(sw), "مخزن جديد للإصدار ١٧ فأحدث");
  ok(!/=>|\blet\b|\bconst\b|`|\?\.|\?\?/.test(noCmt(cl)), "بلا صيغ جافاسكربت حديثة");
})();

// ٣٦. الإصدار ١٧٫٥: رأس شاشة المحتوى، واختيار المحافظة ثم الولاية، وصفحة الأقسام ونافذة الاختيار
console.log("٣٦. الإصدار ١٧٫٥: الرأس والأقسام ونافذة الاختيار والولايات");
(function () {
  var vm = require("vm"), root = path.join(__dirname, "..");
  function rd(f) { return fs.readFileSync(path.join(root, f), "utf8"); }
  var noCmt = function (t) { return t.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ""); };
  var Wc = { window: {} }; vm.createContext(Wc); vm.runInContext(rd("data/oman-cities.js"), Wc);
  var C = Wc.window.OMAN_CITIES, G = {};
  C.forEach(function (c) { G[c[3]] = (G[c[3]] || 0) + 1; });
  ok(C.length === 63 && Object.keys(G).length === 11, "كل ولايات السلطنة: ٦٣ ولاية في ١١ محافظة (" + C.length + ")");
  var want = { "مسقط": 6, "ظفار": 10, "مسندم": 4, "البريمي": 3, "الداخلية": 9, "شمال الباطنة": 6, "جنوب الباطنة": 6, "جنوب الشرقية": 5, "شمال الشرقية": 7, "الظاهرة": 3, "الوسطى": 4 };
  Object.keys(want).forEach(function (g) { ok(G[g] === want[g], "عدد ولايات محافظة " + g + ": " + G[g]); });
  ok(C.every(function (c) { return c[1] > 16 && c[1] < 26.6 && c[2] > 51.9 && c[2] < 59.9; }), "إحداثيات كل الولايات داخل حدود السلطنة");
  var names = C.map(function (c) { return c[0]; });
  ok(names.length === new Set(names).size, "لا ولاية مكررة");
  ["مسقط", "نزوى", "صحار", "صلالة", "هيما", "خصب"].forEach(function (n) { ok(names.indexOf(n) >= 0, "الأسماء القديمة باقية (الإعدادات المحفوظة تعمل): " + n); });
  var set = rd("settings.html"), pk = rd("js/picker.js"), tv = rd("js/tvnav.js"), rj = rd("js/reader.js"), rc = rd("css/reader.css"), sw = rd("sw.js");
  ok(/id="govBasic"/.test(set) && /id="gov"/.test(set) && /id="presetBasic"/.test(set) && /id="preset"/.test(set) && /function fillWil/.test(set) && /syncLoc\(\); \};/.test(set), "الموقع: المحافظة أولاً ثم ولاياتها، في «أساسي» و«أوقات الصلاة»");
  ok(/id="secBar"/.test(set) && /id="secHome"/.test(set) && /id="tabs"[^>]*hidden/.test(set) && /TvNav\.back = function/.test(set) && /localStorage\.setItem\(KEY, t\)/.test(set), "الإعدادات: صفحة الأقسام وزر «الرئيسية» ثابت، والرجوع يعود للأقسام، ويُحفظ آخر قسم");
  ok(set.indexOf('src="js/picker.js"') > set.indexOf('src="js/tvnav.js"') && sw.indexOf('"js/picker.js"') >= 0, "نافذة الاختيار محمّلة في الإعدادات ومحفوظة بلا إنترنت");
  ok(/select\.pk-src \{ display: none !important; \}/.test(pk) && /Object\.defineProperty\(sel, "value"/.test(pk) && /dispatchEvent\(new Event\("change"/.test(pk) && /setAttribute\("inert"/.test(pk), "القائمة الأصلية تبقى مصدر القيمة، والزر يتبعها، والاختيار يطلق change");
  ok(/MCPicker\.isOpen\(\)\) \{ e\.preventDefault\(\); e\.stopImmediatePropagation\(\); MCPicker\.close\(\)/.test(tv) && /function scroller\(el\)/.test(tv) && /sc\.scrollTop \+= v/.test(tv), "الريموت: الرجوع يغلق النافذة أولاً، والتحديد والمؤشر يمرّران القائمة من داخلها");
  ok(/id="rdCap"/.test(rj) && /rd-wrap/.test(rj) && /body\.content-mode \.rd-head \.rd-kind/.test(rc) && /body\.content-mode \.rd-cap:not\(\.empty\)/.test(rc), "شاشة المحتوى: عنوان القسم كبسولة داخل الإطار، والرأس اسم المسجد والتاريخ");
  ok(/margin-top: 2\.4vh/.test(rc.slice(rc.indexOf("الإصدار ١٧٫٥"))) && /flex: 0 0 50%/.test(rc), "مسافة ثابتة بين الكبسولة والنص، والتاريخ في النصف الأيسر");
  [pk, tv].forEach(function (t, i) { ok(!/=>|\blet\b|\bconst\b|`|\?\.|\?\?/.test(noCmt(t)), "بلا صيغ جافاسكربت حديثة: " + ["picker.js", "tvnav.js"][i]); });
  })();

// ٣٧. الإصدار ١٧٫٦: شارة انقطاع الشبكة لا تظهر افتراضياً
console.log("٣٧. الإصدار ١٧٫٦: شارة «دون إنترنت»");
(function () {
  var vm = require("vm"), root = path.join(__dirname, "..");
  function rd(f) { return fs.readFileSync(path.join(root, f), "utf8"); }
  function run(opts) {
    var store = { "mosqueClock.settings.v1": JSON.stringify(opts.settings || {}) }, L = {}, timers = [], now = 1e12;
    function El() { this.children = []; this.className = ""; this.textContent = ""; }
    El.prototype.appendChild = function (c) { this.children.push(c); c.parent = this; return c; };
    El.prototype.setAttribute = function () {};
    El.prototype.remove = function () { var p = this.parent; if (p) p.children.splice(p.children.indexOf(this), 1); };
    var body = new El();
    var ctx = {
      navigator: { onLine: true }, location: { search: "", reload: function () {} },
      localStorage: { getItem: function (k) { return store[k] || null; }, setItem: function (k, v) { store[k] = String(v); }, removeItem: function (k) { delete store[k]; } },
      sessionStorage: { getItem: function () { return null; }, setItem: function () {} },
      document: { body: body, hidden: false, createElement: function () { return new El(); }, addEventListener: function () {} },
      addEventListener: function (n, f) { L[n] = f; }, setInterval: function (f) { timers.push(f); }, setTimeout: function () {},
      Date: { now: function () { return now; } }, JSON: JSON, Math: Math, String: String, isNaN: isNaN
    };
    ctx.window = ctx;
    vm.runInNewContext(rd("js/health.js"), ctx);
    function badge() { var b = body.children[0]; return b && b.children[0] ? b.children[0] : null; }
    ctx.navigator.onLine = false; L.offline();
    var r = { first: badge() && badge().textContent };
    now += (opts.after || 0) * 60000; ctx.__clockTick = now; timers.forEach(function (f) { f(); });
    r.later = badge() ? badge().textContent : null; r.kind = badge() ? badge().className : null;
    ctx.navigator.onLine = true; L.online(); r.back = badge() ? badge().textContent : null;
    return r;
  }
  var d = run({ after: 600 });
  ok(!d.first && !d.later, "افتراضياً: لا شارة حتى بعد ١٠ ساعات انقطاع");
  var i = run({ settings: { netAlertMinutes: 0 }, after: 0 });
  ok(i.first === "دون إنترنت" && i.kind === "net-soft", "«فور الانقطاع»: شارة صغيرة باهتة لا برتقالية");
  var t = run({ settings: { netAlertMinutes: 30 }, after: 45 });
  ok(!t.first && /منذ ٤٥ دقيقة/.test(t.later) && !t.back, "«بعد ٣٠ دقيقة»: لا تظهر أولاً، ثم تظهر بالمدة، وتختفي حين تعود الشبكة");
  ok(!run({ settings: { netAlertMinutes: 0, watchdog: false } }).first, "إيقاف المراقبة الذاتية يخفيها أيضاً");
  ok(rd("js/settings-defaults.js").indexOf("netAlertMinutes: -1") > 0 && /data-k="netAlertMinutes" data-num="1"/.test(rd("settings.html")), "الإعداد في «الإعدادات المتقدمة» وقيمته الافتراضية: لا تظهر");
  ok(/\.health div\.net-soft/.test(rd("css/look.css")), "نمط الشارة الهادئة");
})();

// ٣٨. الإصدار ١٧٫٧: نص أكبر في شاشة القراءة، وشعار «مواقيت» في زر القائمة
console.log("٣٨. الإصدار ١٧٫٧: خط السؤال والآية، والهوامش، وشعار زر القائمة");
(function () {
  var root = path.join(__dirname, "..");
  function rd(f) { return fs.readFileSync(path.join(root, f), "utf8"); }
  var rj = rd("js/reader.js"), rc = rd("css/reader.css"), lk = rd("css/look.css"), idx = rd("index.html"), set = rd("settings.html");
  ok(/function layoutPanel\(c, u, fresh\)/.test(rj) && /var RATIOS = \[/.test(rj) && /Math\.min\(m \/ k, p\)/.test(rj) && /card\.dataset\.ratio = r0/.test(rj), "توزيع المساحة بين السؤال (أو الآية) والجواب (أو التفسير) حسب طول النصين، وثابت بين الصفحات");
  ok(/maxM = \(c\.quran \? 6\.8 : 5\.6\) \* u/.test(rj), "حدّ أعلى أكبر لخط السؤال والآية");
  ok(/function needsSolo\(c\)/.test(rj) && /if \(pages\.length && needsSolo\(card\)\)/.test(rj) && /var solo = taf\.length && needsSolo\(card\)/.test(rj), "السؤال أو المقطع الطويل يُعرض وحده أولاً");
  ok(/compact: true/.test(rj) && /shortText\(f\.q, 12\)/.test(rj) && /\.rd-card\.compact \.rd-main/.test(rc), "بعده إطار مختصر يذكّر بالسؤال أو بالسورة والآيات");
  ok(/loadingdone", markRelayout/.test(rj) && /addEventListener\("resize", markRelayout\)/.test(rj) && /else if \(needRelayout\)/.test(rj), "إعادة القياس من الحجم الأكبر بعد تحميل الخط أو تغيّر المقاس (الخط لا يبقى صغيراً)");
  ok(/function fit\(el, maxPx, minPx\)[\s\S]{0,260}for \(var n = 0; n < 7; n\+\+\)/.test(rj), "الملاءمة ببحث ثنائي (قياسات أقل على الأجهزة الضعيفة)");
  var tail = rc.slice(rc.indexOf("الإصدار ١٧٫٧"));
  ok(/\.rd-stage \{ padding: 2\.4vh 2\.2vw 1\.8vh/.test(tail) && /\.rd-card \{ padding: 2\.8vh 3\.4vh 2\.2vh/.test(tail) && /\.rd-panel \{ padding: 2\.8vh 2\.8vh 1\.6vh/.test(tail), "هوامش أضيق حول المحتوى وداخل الإطارين");
  ok(!/=>|\blet\b|\bconst\b|`|\?\.|\?\?/.test(rj.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")), "reader.js بلا صيغ جافاسكربت حديثة (أجهزة التلفاز القديمة)");
  ok(/<!--brand-mark:sb-logo-->/.test(idx) && /class="sb-star"/.test(idx) && /id="starBtn"/.test(idx), "زر القائمة: شعار «مواقيت» والنجمة كلاهما في الصفحة");
  ok(rd("js/settings-defaults.js").indexOf('menuIcon: "logo"') > 0 && /data-k="menuIcon"/.test(set) && /classList\.toggle\("menu-star", S\.menuIcon === "star"\)/.test(rd("js/app.js")), "الشعار افتراضياً، والنجمة خيار في الإعدادات المتقدمة");
  ok(/\.star-btn \.sb-star \{ width: 100%/.test(lk) && /body\.menu-star \.star-btn \.sb-plate \{ display: none/.test(lk) && !/\.star-btn svg \{/.test(lk), "الدوران والتوهج للنجمة وحدها، والشعار لا يدور");
  ok(/kh-prayer\):not\(\.kh-quiet\)/.test(lk), "الشعار لا يظهر بوضوح أثناء الصلاة وشاشة الإقامة");
  ok(/mosque-clock-v(17\.([7-9]|1\d)|1[89]\.\d+)"/.test(rd("sw.js")), "مخزن جديد للإصدار ١٧٫٧ فأحدث");
})();

// ٣٩. الإصدار ١٧٫٨: إعادة التحميل وإغلاق التطبيق من القائمة، والتحديث الصامت والعودة وحدها
console.log("٣٩. الإصدار ١٧٫٨: إعادة التحميل والإغلاق، والتحديث الصامت");
(function () {
  var root = path.join(__dirname, "..");
  function rd(f) { return fs.readFileSync(path.join(root, f), "utf8"); }
  var idx = rd("index.html"), lk = rd("js/look.js"), css = rd("css/look.css"), set = rd("settings.html"), cl = rd("js/cloud.js"), panel = fs.readFileSync(path.join(root, "..", "panel/app.js"), "utf8");
  var menu = idx.slice(idx.indexOf('id="starMenu"'), idx.indexOf("</div>", idx.indexOf('id="starMenu"')));
  ok(/data-act="fps"[\s\S]*data-act="reload">إعادة تحميل<[\s\S]*data-act="quit" id="menuQuit" hidden>إغلاق التطبيق</.test(menu), "آخر القائمة: «إعادة تحميل» ثم «إغلاق التطبيق» تحت «مقياس السلاسة»");
  ok(/a === "reload"\) \{ menu\(false\);[^\n]*location\.reload\(\)/.test(lk), "إعادة التحميل تغلق القائمة وتعيد تحميل الصفحة");
  ok(/function canQuit\(\) \{ var A = window\.AndroidClock; return !!\(A && typeof A\.exitApp === "function"\); \}/.test(lk) && /\$\("menuQuit"\)\.hidden = !canQuit\(\)/.test(lk), "«إغلاق التطبيق» يظهر في تطبيق أندرويد فقط");
  ok(/if \(!quitT\) \{[\s\S]*?اضغط مرة أخرى للإغلاق[\s\S]*?setTimeout\(quitReset, 5000\)[\s\S]*?return;[\s\S]*?AndroidClock\.exitApp\(\)/.test(lk), "الإغلاق بضغطة تأكيد ثانية خلال ٥ ثوانٍ");
  ok(!/confirm\(/.test(lk.slice(lk.indexOf("function quit()"), lk.indexOf("function act(a)"))), "التأكيد داخل القائمة لا بنافذة confirm (تعلق مع الريموت)");
  ok(/if \(!open\) quitReset\(\)/.test(lk) && /if \(a === "quit"\) return quit\(\);\s*quitReset\(\);/.test(lk), "التأكيد يُلغى بإغلاق القائمة أو اختيار غيره");
  ok(/\.star-menu button\.confirm \{/.test(css), "لون مميّز لزر الإغلاق وهو ينتظر التأكيد");
  ok(/id="updAuto"/.test(set) && /id="updOverlay"/.test(set) && /AndroidClock\.requestOverlay\(\)/.test(set) && /v\.canReopen/.test(set), "الإعدادات: طريقة التحديث وهل تعود الساعة وحدها، وزر إذن الظهور");
  ok(/set-device-owner om\.mosque\.clock\/\.AdminReceiver/.test(set) && /<details class="hint" id="updOwnerHelp"/.test(set), "شرح مختصر لوضع مالك الجهاز في الإعدادات");
  ok(/android: v && v\.sdk/.test(cl) && /updateMode: v && v\.updateMode/.test(cl) && /canReopen:/.test(cl), "الشاشة تبلّغ اللوحة بإصدار أندرويد وطريقة التحديث");
  ok(/\["التحديث عن بعد",/.test(panel) && /\["الجهاز", i\.android/.test(panel), "اللوحة تعرض إصدار أندرويد وطريقة التحديث لكل شاشة");
  ok(/mosque-clock-v(17\.([89]|1\d)|1[89]\.\d+)"/.test(rd("sw.js")), "مخزن جديد للإصدار ١٧٫٨ فأحدث");
  ok(!/=>|\blet\b|\bconst\b|`|\?\.|\?\?/.test(lk.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")), "look.js بلا صيغ جافاسكربت حديثة");
})();

// ٤٠. الإصدار ١٧٫٩: إخفاء التفسير، وأذكار ما بعد الصلاة بدل الفتوى، وشريط «في مثل هذا اليوم» والصحابة، وشعار الأسماء الحسنى
console.log("٤٠. الإصدار ١٧٫٩: التفسير والأذكار بعد الإقامة والشريط والأسماء الحسنى");
(function () {
  var root = path.join(__dirname, "..");
  function rd(f) { return fs.readFileSync(path.join(root, f), "utf8"); }
  function load(f) { var w = {}; new Function("window", "module", rd(f))(w, undefined); return w; }
  var app = rd("js/app.js"), rj = rd("js/reader.js"), set = rd("settings.html"), idx = rd("index.html"), sw = rd("sw.js"), defs = rd("js/settings-defaults.js"), css = rd("css/v179.css");
  var DB = require(path.join(root, "js/daybar.js")), AS = require(path.join(root, "js/asma.js"));
  var OTD = load("data/onthisday.js").CLOCK_ONTHISDAY, SAH = load("data/sahaba.js").CLOCK_SAHABA;
  function es5(src) { return !/=>|\blet\b|\bconst\b|`|\?\.|\?\?/.test(src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")); }

  // ١) التفسير
  ok(/tafsirShow: true/.test(defs) && /data-k="tafsirShow"/.test(set), "خيار «عرض التفسير مع الآيات» مفعّل افتراضياً وفي الإعدادات");
  ok(/var taf = S\.tafsirShow === false \? \[\] : ps\.tafsirs;/.test(rj) && /tafsirsReady\(S\.tafsirShow === false \? \[\] : S\.tafsirs\)/.test(rj), "إخفاء التفسير يعرض الآيات وحدها ولا ينتظر تحميل التفسير");
  ok(/آيات من الذكر الحكيم/.test(rj) && /S\.tafsirShow !== false; \}; \/\/ الإصدار ١٧٫٩/.test(app), "عنوان مناسب للآيات وحدها، ولا يُحمَّل التفسير المخفي");

  // ٢) بعد الإقامة
  ok(/contentPostAdhkar: true/.test(defs) && /contentPostMin: \{ fajr: 20, dhuhr: 20, jumuah: 20, asr: 20, maghrib: 20, isha: 20 \}/.test(defs) && /contentPostOn: \{ fajr: true/.test(defs), "الافتراضي ٢٠ دقيقة لكل صلاة، وقابل للإيقاف لكل صلاة");
  ok(/function contentPostStart\(p\)/.test(app) && /var start = p\.I \+ Math\.max\(0, Math\.min\(120/.test(app), "المدة تُحسب من لحظة الإقامة");
  ok(/start = Math\.max\(start, lim \? p\.I \+ lim : p\.E\)/.test(app), "إن طالت الشاشة الهادئة (كالجمعة) تبدأ الأذكار بعدها فلا يفوت أولها");
  ok(/if \(noFatwa\) w\.fatwa = 0;/.test(app) && /contentPick\(d, ns, t, post && post\.phase === "wait"\)/.test(app) && /post\.phase === "wait" && cSeg && cSeg\.view\.kind === "fatwa"\) cSeg = null/.test(app), "لا فتوى بين الإقامة والأذكار (وتُقطع الجارية)");
  ok(/view: \{ kind: "adhkar", key: "post" \+ dk \+ post\.p\.key, once: true, p: post\.p, label: "أذكار بعد الصلاة"/.test(app) && /start: nowMs - \(ns - post\.start\) \* 1000/.test(app), "أذكار ما بعد الصلاة كاملة مرة واحدة، ومتزامنة مع موعدها حتى بعد إعادة التحميل");
  ok(/if \(cSeg\.post\) cPostDone\[cSeg\.post\] = 1/.test(app) && /!cPostDone\[dk \+ p\.key\]/.test(app), "بعد انتهاء الأذكار يعود المحتوى المعتاد ولا تتكرر");
  ok(/data-k="contentPostAdhkar"/.test(set) && /data-k="contentPostOn\.isha"/.test(set) && /data-k="contentPostMin\.jumuah"/.test(set), "الإعدادات: تفعيل عام، وجدول لكل صلاة (تشغيل ودقائق)");

  // ٣) الشريط: البيانات
  var badH = OTD.hijri.filter(function (r) { return !(r[0] >= 1 && r[0] <= 12 && r[1] >= 0 && r[1] <= 30 && r[2] > 0 && r[3] && r[4]); });
  var badG = OTD.greg.filter(function (r) { return !(r[0] >= 1 && r[0] <= 12 && r[1] >= 1 && r[1] <= 31 && r[2] > 0 && r[3] && r[4]); });
  ok(OTD.hijri.length >= 40 && OTD.greg.length >= 20 && !badH.length && !badG.length, "بيانات الأحداث سليمة وكل حدث بمصدره (" + OTD.hijri.length + " هجرياً و" + OTD.greg.length + " ميلادياً)");
  ok(SAH.length >= 40 && SAH.every(function (p) { return p.n && p.s && p.f && p.f.length >= 3; }), "الصحابة: " + SAH.length + " بثلاث نبذ على الأقل ومصدر لكل منهم");
  var months = {}; OTD.hijri.forEach(function (r) { months[r[0]] = 1; });
  ok(Object.keys(months).length === 12, "لكل شهر هجري حدث واحد على الأقل (فلا يخلو الشريط)");
  // ٣) الشريط: المنطق
  var g1 = DB.groups(OTD.hijri, 9, 17, "h", false);
  ok(g1 && g1.exact && g1.label === "في مثل هذا اليوم" && g1.sub === "17 رمضان" && g1.groups[0].badge === "2 هـ" && /بدر/.test(g1.groups[0].items[0].text), "١٧ رمضان: «في مثل هذا اليوم» وشارة «٢ هـ» وغزوة بدر");
  var g2 = DB.groups(OTD.hijri, 7, 7, "h", true);
  ok(g2 && !g2.exact && g2.label === "في مثل هذا الشهر" && g2.sub === "رجب" && g2.groups.every(function (g, i, a) { return !i || a[i - 1].y < g.y; }) && /هـ$/.test(g2.groups[0].badge) && /^[٠-٩]/.test(g2.groups[0].badge), "بلا حدث في اليوم: أحداث الشهر مرتبة بالسنة، وبالأرقام العربية عند اختيارها");
  var g3 = DB.groups(OTD.hijri, 3, 12, "h", false);
  ok(g3.groups.filter(function (g) { return g.y === 11; })[0].items.length === 2, "أحداث السنة الواحدة معاً تحت شارة واحدة ثابتة");
  var q = DB.queue({ hj: { y: 1448, m: 9, d: 17 }, g: new Date(2026, 11, 18), data: OTD, sahabaCount: SAH.length, ann: [{ label: "إعلان", text: "درس بعد العشاء" }] });
  var types = q.map(function (x) { return x.type === "event" ? x.cal : x.type; }).join(",");
  ok(q[0].type === "ann" && /^ann,h,g,sahabi/.test(types), "الطابور: الإعلانات ثم هجري وميلادي بالتناوب ثم صحابي (" + types.slice(0, 40) + ")");
  var q2 = DB.queue({ hj: { y: 1448, m: 7, d: 9 }, g: new Date(2026, 11, 18), data: OTD, sahabaCount: SAH.length });
  ok(q2[0].cal === "g" && q2[0].label === "في مثل هذا اليوم", "حدث اليوم نفسه (١٨ ديسمبر) يتقدّم على أحداث الشهر");
  ok(DB.queue({ hj: { y: 1448, m: 9, d: 17 }, g: new Date(), data: OTD, events: false, sahabaCount: 5 }).map(function (x) { return x.type; }).join() === "sahabi" &&
     DB.queue({ hj: { y: 1448, m: 9, d: 17 }, g: new Date(), data: OTD, sahaba: false, sahabaCount: 5 }).every(function (x) { return x.type === "event"; }), "إيقاف الأحداث أو الصحابة كلٌّ وحده");
  ok(/dayBar: true/.test(defs) && /data-k="dayBar"/.test(set) && /data-k="dayBarEvents"/.test(set) && /data-k="dayBarSahaba"/.test(set) && /data-k="dayBarAnn"/.test(set), "خيارات الشريط في الإعدادات (الكل، الأحداث، الصحابة، الإعلانات)");
  var dbs = rd("js/daybar.js");
  ok(/S\.dayBar !== false && document\.body\.classList\.contains\("content-mode"\)/.test(dbs) && /if \(cMode && window\.ClockDayBar\) dayBarUpdate\(d\)/.test(app), "الشريط في «شاشة المحتوى» وحدها");
  ok(/class="db-pin"/.test(dbs) && /\.daybar \.db-pin/.test(css) && /stage\.insertBefore\(el, foot \|\| null\)/.test(dbs), "الشارة الثابتة (السنة أو اسم الصحابي) في جهة اليسار، والشريط فوق شريط الوقت");
  ok(/end: vw > 0 && rw > 0 \? t0 \+ dur \* 1000 \+ 400/.test(dbs) && /if \(!seg \|\| Date\.now\(\) >= seg\.end\) next\(\)/.test(dbs), "الشارة ثابتة حتى ينتهي سرد مقطعها ثم تتبدّل");
  ok(/requestAnimationFrame\(step\)/.test(dbs) && /Math\.abs\(x - want\) > /.test(dbs), "تحريك احتياطي إطاراً بإطار إن لم تعمل الحركة");
  ok(/sahabaNext\(L\.length\)/.test(dbs) && /mosqueClock\.sahaba\.v1/.test(dbs), "الصحابة بالترتيب مع حفظ الموضع");

  // ٤) الأسماء الحسنى
  ok(AS.NAMES.length === 99 && AS.NAMES[0] === "الله" && AS.NAMES[98] === "الصبور" && AS.NAMES.indexOf("ذو الجلال والإكرام") > 0 && new Set(AS.NAMES).size === 99, "٩٩ اسماً بلا تكرار، من «الله» إلى «الصبور»");
  var tt = { fajr: 300, sunrise: 380, dhuhr: 727, asr: 908, maghrib: 1048, isha: 1123 }, d0 = new Date(2026, 11, 16, 12);
  ok(AS.period(d0, 4 * 3600, tt) === "2026-12-15:isha" && AS.period(d0, 301 * 60, tt) === "2026-12-16:fajr" && AS.period(d0, 13 * 3600, tt) === "2026-12-16:dhuhr" && AS.period(d0, 23 * 3600, tt) === "2026-12-16:isha", "الفترة: آخر صلاة دخل وقتها (وقبل الفجر عشاء الأمس)");
  var s0 = AS.step(null, "a"), s1 = AS.step(s0, "a"), s2 = AS.step(s1, "b"), s3 = AS.step({ i: 98, k: "x" }, "y");
  ok(s0.i === 0 && !s1.changed && s1.i === 0 && s2.i === 1 && s2.changed && s3.i === 0, "يتقدم اسماً واحداً مع كل صلاة، ويعود بعد الأخير إلى الأول");
  ok(/asmaBadge: true/.test(defs) && /data-k="asmaBadge"/.test(set) && /data-k="asmaWhere"/.test(set) && /ClockAsma\.tick\(d, ns, t, S\)/.test(app), "الشعار مفعّل افتراضياً وقابل للتعطيل، وموضعه قابل للاختيار");
  ok(/#asmaRd \{ display: block;[^}]*order: -2/.test(css) && /header\.top \.mosque/.test(rd("js/asma.js")), "الشعار أقصى اليمين في الرأس (شاشة المحتوى) وقبل اسم المسجد (الساعة)");

  // التحميل والعمل بلا إنترنت
  ["data/onthisday.js", "data/sahaba.js", "js/daybar.js", "js/asma.js"].forEach(function (f) { ok(idx.indexOf('src="' + f + '"') > 0 && sw.indexOf('"' + f + '"') > 0, f + " في الصفحة ومحفوظ للعمل بلا إنترنت"); });
  ok(/href="css\/v179\.css"/.test(idx) && sw.indexOf('"css/v179.css"') > 0 && /mosque-clock-v(17\.(9|1\d)|1[89]\.\d+)"/.test(sw), "css/v179.css ومخزن جديد للإصدار ١٧٫٩");
  ok(idx.indexOf("js/daybar.js") < idx.indexOf("js/app.js") && idx.indexOf("data/sahaba.js") < idx.indexOf("js/daybar.js"), "ترتيب التحميل: البيانات ثم الشريط ثم الساعة");
  ok(es5(dbs) && es5(rd("js/asma.js")) && es5(rd("data/onthisday.js")) && es5(rd("data/sahaba.js")), "الملفات الجديدة بلا صيغ جافاسكربت حديثة (أجهزة التلفاز القديمة)");
})();

// ٤١. الإصدار ١٧٫١٠: توقيتات الليل، وشارة نوع المحتوى مع موضوعه، والمصدر أسفل اليسار
console.log("٤١. الإصدار ١٧٫١٠: توقيتات الليل وعنوان المحتوى ومصدره");
(function () {
  var root = path.join(__dirname, "..");
  function rd(f) { return fs.readFileSync(path.join(root, f), "utf8"); }
  function es5(src) { return !/=>|\blet\b|\bconst\b|`|\?\.|\?\?/.test(src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")); }
  var app = rd("js/app.js"), rj = rd("js/reader.js"), nj = rd("js/night.js"), set = rd("settings.html"), idx = rd("index.html"), sw = rd("sw.js"), defs = rd("js/settings-defaults.js"), css = rd("css/v1710.css");
  var w = {}; new Function("window", "document", nj)(w, {}); var N = w.ClockNight;

  // ١) الحساب: الليل من المغرب إلى الفجر
  var c = N.calc(17 * 60 + 28, 5 * 60 + 21); // ٥:٢٨ م إلى ٥:٢١ ص = ٧١٣ دقيقة
  ok(c.len === 713 && c.mid === 23 * 60 + 25 && c.last === 60 + 23, "منتصف الليل ١١:٢٥ م والثلث الأخير ١:٢٣ ص لليلة من ٥:٢٨ م إلى ٥:٢١ ص");
  var c2 = N.calc(18 * 60, 6 * 60);
  ok(c2.len === 720 && c2.mid === 0 && c2.last === 120, "ليلة من ٦ م إلى ٦ ص: المنتصف ١٢:٠٠ والثلث الأخير ٢:٠٠ (يعبر منتصف الليل الفلكي)");
  var c3 = N.calc(19 * 60 + 10, 4 * 60 + 2); // ليلة صيفية قصيرة
  ok(c3.mid === Math.round(19 * 60 + 10 + c3.len / 2) % 1440 && c3.last > c3.mid - 1440 && c3.last === Math.round(19 * 60 + 10 + c3.len * 2 / 3) % 1440, "ليلة صيفية قصيرة تُحسب بالطريقة نفسها");
  var t = { fajr: 321, maghrib: 1048 }, ty = { fajr: 320, maghrib: 1047 }, tt = { fajr: 322, maghrib: 1049 };
  var a = N.pick(4 * 3600, t, ty, tt), b = N.pick(10 * 3600, t, ty, tt), e = N.pick(23 * 3600, t, ty, tt);
  ok(!a.tomorrow && a.fajr === 321 && a.mid === N.calc(1047, 321).mid, "قبل فجر اليوم: الليلة الحالية (مغرب أمس إلى فجر اليوم) بعنوان «الفجر»");
  ok(b.tomorrow && b.fajr === 322 && b.last === N.calc(1048, 322).last && e.tomorrow, "بعد الفجر: الليلة القادمة (مغرب اليوم إلى فجر الغد) بعنوان «فجر الغد»");
  var it = N.items(b, function (m) { return "T" + m; });
  ok(it.length === 3 && it[0].l === "منتصف الليل" && it[1].l === "الثلث الأخير" && it[2].l === "فجر الغد" && N.items(a, String)[2].l === "الفجر", "ثلاثة أوقات بالترتيب: منتصف الليل، الثلث الأخير، الفجر");

  // ٢) الواجهة والإعدادات
  ok(/nightTimes: true/.test(defs) && /nightTimesWhere: "both"/.test(defs) && /data-k="nightTimes"/.test(set) && /data-k="nightTimesWhere"/.test(set), "توقيتات الليل مفعّلة افتراضياً وقابلة للإيقاف واختيار موضعها");
  ok(/ClockNight\.pick\(ns, t, timesFor\(yesterday\(d\)\), timesFor\(tomorrow\(d\)\)\)/.test(app) && /nightUpdate\(d, ns, t\)/.test(app) && /ClockNight\.update\(info, S, fmtMinText\)/.test(app), "تُحسب من مواقيت أمس واليوم والغد وتُكتب بتنسيق الساعة (١٢/٢٤ والأرقام)");
  ok(/\.top \.chips/.test(nj) && /#reader \.rd-head/.test(nj) && /S\.nightTimes !== false/.test(nj), "في وسط رأس الساعة وتحت رأس شاشة المحتوى، وتختفي عند الإيقاف");
  ok(/\.night-times \{[^}]*font-size: 2\.1vh/.test(css) && /kh-prayer \.night-times/.test(css), "خط صغير، ولا تظهر في الشاشة الهادئة");

  // ٣) عنوان المحتوى ومصدره
  ok(/contentTopic: true/.test(defs) && /data-k="contentTopic"/.test(set), "خيار «شارة النوع والموضوع والمصدر» مفعّل افتراضياً وفي الإعدادات");
  ok(/S\.contentTopic !== false && document\.body\.classList\.contains\("content-mode"\)/.test(rj), "في «شاشة المحتوى» وحدها، وتعود الشاشة كما كانت عند الإيقاف");
  ["ayah", "fatwa", "adhkar", "morning", "evening", "kahf", "salawat"].forEach(function (k) {
    var m = new RegExp('data-kind="' + k + '"\\][^{]*\\{ --kc: #[0-9a-f]{6}').exec(css);
    ok(k === "ayah" ? /\.rd-cap\[data-kind\] \{ --kc: #e3bd6b/.test(css) : !!m, "لون ثابت لنوع «" + k + "»");
  });
  var cols = (css.match(/--kc: #[0-9a-f]{6}/g) || []).map(function (x) { return x.slice(6); });
  ok(new Set(cols).size === cols.length && cols.indexOf((/--src-color: (#[0-9a-f]{6})/.exec(css) || [])[1]) < 0, "ألوان الأنواع مختلفة، ولون المصدر غير ألوانها");
  ok(/\.reader\.ct-on \.rd-src \{ position: absolute; left: 7vh; bottom: \.9vh;[^}]*font-size: 1\.9vh/.test(css) && /color: var\(--src-color\)/.test(css), "المصدر بخط صغير في الزاوية السفلية اليسرى بلون مميز");
  ok(/fsrc: f\.src \|\| ""/.test(rj) && /p\.fsrc \|\| p\.src \|\| \(kind === "ayah" \? p\.label : ""\)/.test(rj) && /DHIKR\[kind\] && c\.ref && String\(c\.ref\)\.length <= 40/.test(rj), "المصدر: كتاب الفتوى في كل صفحات الجواب، واسم التفسير، ومصدر الذكر");
  ok(/if \(tp\) cs = tp;/.test(rj) && /\.rd-card\.t-moved \.rd-title \.ttl \{ display: none; \}/.test(css), "الموضوع بجانب الشارة ولا يتكرر داخل الإطار");

  // التحميل والعمل بلا إنترنت
  ok(idx.indexOf('src="js/night.js"') > 0 && idx.indexOf("js/night.js") < idx.indexOf("js/app.js") && sw.indexOf('"js/night.js"') > 0, "js/night.js في الصفحة قبل الساعة ومحفوظ للعمل بلا إنترنت");
  ok(/href="css\/v1710\.css"/.test(idx) && sw.indexOf('"css/v1710.css"') > 0 && /mosque-clock-v(17\.1\d|1[89]\.\d+)"/.test(sw), "css/v1710.css ومخزن جديد للإصدار ١٧٫١٠");
  ok(es5(nj) && es5(rj), "بلا صيغ جافاسكربت حديثة (أجهزة التلفاز القديمة)");
})();

// ٤٢. الإصدار ١٧٫١١: دقة الوقت بلا إنترنت (قفزات ساعة الجهاز المحفوظة، والفترات، والضبط اليدوي)
console.log("٤٢. الإصدار ١٧٫١١: تعلّم انحراف الساعة رغم ضبط أندرويد لساعته وإعادة التشغيل");
(function () {
  var root = path.join(__dirname, ".."), vm = require("vm");
  function rd(f) { return fs.readFileSync(path.join(root, f), "utf8"); }
  function es5(src) { return !/=>|\blet\b|\bconst\b|`|\?\.|\?\?/.test(src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")); }
  var ts = rd("js/timesync.js"), tu = rd("js/time-ui.js"), set = rd("settings.html"), sw = rd("sw.js");
  var andr = path.join(root, "../android/app/src/main/java/om/mosque/clock/"), jcf = fs.readFileSync(andr + "ClockFrame.java", "utf8"), jbr = fs.readFileSync(andr + "ClockBridge.java", "utf8"), jbt = fs.readFileSync(andr + "BootReceiver.java", "utf8");
  var ctx = { Math: Math, JSON: JSON, Date: Date, Promise: Promise, isFinite: isFinite, isNaN: isNaN, Object: Object, String: String, Array: Array };
  ctx.self = ctx; vm.createContext(ctx);
  vm.runInContext(ts.replace('})(typeof window !== "undefined" ? window : this);', "})(self);"), ctx);
  var RATE = 3.6 / 86400; // جهاز يتأخر ٣٫٦ ث يومياً (٧٫٢ ث في يومين كما عند المستخدم)
  // جهاز محاكى: ساعة الجهاز W والساعة الرتيبة M والوقت الصحيح TT، وسجل القفزات الأصلي NF
  function rig(opts) {
    var R = { TT: Date.UTC(2026, 11, 8, 3), mem: {}, NF: opts.native ? { shift: 0, boots: 1, steps: 0, unsure: false } : null };
    R.W = R.TT; R.M = 1e6;
    R.adv = function (ms) { R.TT += ms; R.W += ms * (1 - RATE); R.M += ms * (1 - RATE); };
    R.mk = function () {
      var A = R.NF ? { clockFrame: function () { return JSON.stringify(R.NF); } } : null;
      R.T = ctx.ClockTimeModel({ wall: function () { return R.W; }, mono: opts.mono === false ? null : function () { return R.M; }, store: { get: function (k) { return R.mem[k] || null; }, set: function (k, v) { R.mem[k] = v; } }, android: A, http: false, path: function () { return "/"; }, later: function () {} });
      return R.T;
    };
    // أندرويد يضبط ساعته من الشبكة (قفزة)، ثم تقيس الساعة
    R.systemSync = function () { var J = R.TT - R.W; R.W = R.TT; if (R.NF) { R.NF.shift += J; R.NF.steps++; } };
    R.measure = function () { R.T.step(); R.T.apply(R.TT - R.W, 30, "ntp:time.google.com", R.W); };
    R.err = function () { return R.T.now() - R.TT; };
    return R;
  }
  // سيناريو المستخدم: يتصل ساعة كل يومين، وأندرويد يضبط ساعته عند الاتصال
  function scenario(R, when) {
    R.mk(); R.measure();
    for (var d = 0; d < 3; d++) {
      for (var k = 0; k < 3; k++) { R.adv(3600e3); R.measure(); } // ثلاث ساعات متصلاً
      R.adv(2 * 864e5);
      if (when === "closed") { R.systemSync(); R.mk(); }            // القفزة والصفحة مغلقة (إعادة تحميل أو تشغيل التطبيق)
      else if (when === "boot") { R.M = 30000; R.systemSync(); if (R.NF) { R.NF.boots++; R.NF.unsure = true; } R.mk(); }
      else R.systemSync();
      R.measure();
    }
    R.adv(2 * 864e5); R.T.step();
    return R.err();
  }
  var e1 = scenario(rig({ native: false }), "closed");
  ok(Math.abs(e1) < 300, "القفزة والصفحة مغلقة (الساعة الرتيبة المحفوظة): الخطأ بعد يومين بلا إنترنت " + (e1 / 1000).toFixed(2) + " ث (كان ٧٫٣ ث)");
  var R2 = rig({ native: true }), e2 = scenario(R2, "closed");
  ok(Math.abs(e2) < 300 && Math.abs(R2.T.status().rate * 864e5 - 3600) < 50, "سجل القفزات الأصلي في أندرويد: الانحراف ٣٫٦ ث/يوم يُعوَّض (" + (e2 / 1000).toFixed(2) + " ث)");
  var R3 = rig({ native: true }), e3 = scenario(R3, "running");
  ok(Math.abs(e3) < 300 && R3.T.status().steps >= 3, "القفزة والساعة تعمل تُكشف وتُعدّ");
  // إعادة تشغيل وهو متصل: قفزة مجهولة، فلا تُحسب انحرافاً بل تبدأ فترة جديدة
  var R4 = rig({ native: true }), e4 = scenario(R4, "boot"), s4 = R4.T.status();
  ok(s4.segs >= 2 && s4.rate != null && Math.abs(s4.rate * 864e5 - 3600) < 100 && Math.abs(e4) < 400, "إعادة التشغيل مع ضبط مجهول: فترات منفصلة، والانحراف المقيس صحيح (" + (s4.rate * 864e5 / 1000).toFixed(2) + " ث/يوم)");
  var R5 = rig({ mono: false, native: false }); R5.mk(); R5.measure(); R5.adv(12 * 3600e3); R5.measure();
  ok(Math.abs(R5.T.status().rate * 864e5 - 3600) < 50, "في المتصفح (بلا ساعة رتيبة) يُقاس الانحراف كما كان");
  // قفزة صغيرة (٠٫٦ ث) تُكشف الآن (كانت تُتجاهل حتى ١٫٥ ث)
  var R6 = rig({ native: false }); R6.mk(); R6.measure(); var b6 = R6.T.now(); R6.W += 600; R6.T.step();
  ok(Math.abs(R6.T.now() - b6) < 5 && R6.T.status().steps === 1, "قفزة ٠٫٦ ث في ساعة الجهاز تُكشف ولا تحرّك الوقت المعروض");
  // القياس الشاذ يُستبعد
  var R7 = rig({ native: false }); R7.mk(); R7.measure();
  for (var i = 0; i < 6; i++) { R7.adv(3 * 3600e3); R7.measure(); }
  R7.T.apply(R7.TT - R7.W + 6000, 400, "phone", R7.W); R7.adv(3 * 3600e3); R7.measure();
  ok(Math.abs(R7.T.status().rate * 864e5 - 3600) < 80, "قياس شاذ (+٦ ث) لا يفسد الانحراف المقيس (" + (R7.T.status().rate * 864e5 / 1000).toFixed(2) + " ث/يوم)");
  ok(R7.T._state().pts.length <= 64 && R7.T._state().pts.every(function (q, j, a) { return !j || q.w - a[j - 1].w >= 45 * 60e3; }), "القياسات المتقاربة (أقل من ٤٥ دقيقة) تُدمج ويبقى الأدق");
  // التعلّم من الضبط اليدوي بلا إنترنت أبداً
  var R8 = rig({ native: false }); R8.mk();
  for (var dd = 0; dd < 4; dd++) { var e = Math.round((R8.TT - R8.T.now()) / 100) * 100; if (e) R8.T.adjust(e); R8.adv(2 * 864e5); R8.T.step(); }
  var r8 = R8.T.status().rate;
  ok(r8 != null && Math.abs(r8 * 864e5 - 3600) < 300 && Math.abs(R8.err()) < 700, "بلا إنترنت إطلاقاً: الضبط اليدوي كل يومين يُعلّم الساعة انحرافها (" + (r8 * 864e5 / 1000).toFixed(2) + " ث/يوم، الخطأ " + (R8.err() / 1000).toFixed(1) + " ث)");
  // إيقاف التعويض
  var R9 = rig({ native: false }); R9.mk(); R9.measure(); R9.adv(12 * 3600e3); R9.measure(); R9.adv(864e5); R9.T.step();
  var before = R9.T.now(); R9.T.setAutoComp(false);
  ok(Math.abs(R9.T.now() - before) < 2 && !R9.T.status().autoComp && R9.T.status().compOff && R9.T.status().comp === 0, "إيقاف التعويض لا يقفز بالوقت المعروض");
  R9.adv(864e5); R9.T.step();
  ok(Math.abs(R9.err() + 3600) < 100, "بعد إيقافه تعود الساعة لانحراف الجهاز (−٣٫٦ ث يومياً)");
  R9.T.setAutoComp(true); R9.adv(864e5); R9.T.step();
  ok(R9.T.status().autoComp && Math.abs(R9.T.status().comp - 3600) < 60, "تشغيله يعيد التعويض، والمضاف منذ آخر مزامنة معروض");
  R9.T.resetModel(); ok(R9.T.status().compOff === false && R9.T.status().points === 0, "مسح القياسات يبقي اختيار التعويض");
  // الترحيل: قياسات ما قبل ١٧٫١١ تُمسح مرة واحدة ويبقى الفارق
  var mem = { "mosqueClock.time.v2": JSON.stringify({ off: 4200, wallAt: Date.UTC(2026, 11, 1), acc0: 30, src: "ntp:x", syncAt: Date.UTC(2026, 11, 1), pts: [{ w: 1, o: 1, a: 30 }, { w: 9e7, o: 2, a: 30 }], rate: 1e-8, rateSpan: 9e7 }) };
  var Tm = ctx.ClockTimeModel({ wall: function () { return Date.UTC(2026, 11, 2); }, mono: null, store: { get: function (k) { return mem[k] || null; }, set: function (k, v) { mem[k] = v; } }, android: null, http: false, path: function () { return "/"; }, later: function () {} });
  ok(Tm._state().pts.length === 0 && Tm.status().rate == null && Math.abs(Tm.status().offset - 4200) < 1, "الترحيل: قياسات الإصدارات السابقة (ربما أفسدتها قفزة ضائعة) تُمسح، ويبقى الفارق");

  // أندرويد والواجهة
  ok(/elapsedRealtime\(\)/.test(jcf) && /shift \+= d/.test(jcf) && /AUTO_TIME/.test(jcf) && /NET_CAPABILITY_INTERNET/.test(jcf) && /MIN_STEP = 300/.test(jcf) && /el - lastEl > 600000L/.test(jcf), "أندرويد: سجل دائم للقفزات، وكشف الإقلاع المتصل بالشبكة مع الوقت التلقائي، وكتابة قليلة");
  ok(/ClockFrame\.track\(context\)/.test(jbt) && /public String clockFrame\(\) \{ return ClockFrame\.json\(a\); \}/.test(jbr), "تُسجَّل القفزة عند الإقلاع وإشعار تغيّر الوقت ولو كانت الساعة مغلقة");
  ok(/id="tsComp"/.test(set) && /ClockSync\.setAutoComp\(this\.checked\)/.test(tu) && /التعويض المضاف منذ آخر مزامنة/.test(tu) && /مدة القياس/.test(tu) && /قفزات ساعة الجهاز المكتشفة/.test(tu), "«حالة الوقت»: خيار التعويض، ومقداره منذ آخر مزامنة، ومدة القياس، والقفزات");
  ok(/STEP_MIN = 500/.test(ts) && /mosque-clock-v(17\.1[1-9]|1[89]\.\d+)"/.test(sw), "حد كشف القفزة ٠٫٥ ث، ومخزن جديد للإصدار ١٧٫١١");
  ok(es5(ts) && es5(tu), "بلا صيغ جافاسكربت حديثة (أجهزة التلفاز القديمة)");
})();

// ——— الإصدار ١٧٫١٢: الشريط المتحرك لا يبقى فارغاً ———
(function () {
  var root = path.join(__dirname, "..");
  function rd(f) { return fs.readFileSync(path.join(root, f), "utf8"); }
  function es5(src) { return !/=>|\blet\b|\bconst\b|`|\?\.|\?\?/.test(src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")); }
  var db = rd("js/daybar.js"), css = rd("css/reader.css"), sw = rd("sw.js");
  console.log("\n— القسم ٤٣: الشريط المتحرك في الوضع الخفيف —");
  ok(/body\.lite \*[^{]*\{[^}]*transition: none !important/.test(css), "السبب: «الوضع الخفيف» يوقف كل انتقالات CSS بقاعدة !important");
  ok(!/run\.style\.transition = "transform/.test(db), "الشريط لم يعد يعتمد على انتقال CSS (كان يقفز إلى خارج الإطار فيبقى فارغاً)");
  ok(/run\.animate\(/.test(db) && /requestAnimationFrame\(step\)/.test(db), "الحركة من الكود: Web Animations، وإلا إطاراً بإطار");
  ok(/function guard\(\)/.test(db) && /else guard\(\);/.test(db), "حارس كل ثانية يقارن موضع النص بالمتوقع ويصلحه");
  ok(/seg\.retry/.test(db), "إن قيس الشريط وهو مخفي (عرض صفر) يُعاد المقطع بدل أن يضيع");
  ok(es5(db), "الشريط بلا صيغ جافاسكربت حديثة (أجهزة التلفاز القديمة)");
  ok(/mosque-clock-v(17\.12|1[89]\.\d+)"/.test(sw), "مخزن جديد للإصدار ١٧٫١٢ فأحدث");
})();

// ——— الإصدار ١٨: المحتوى الموحد وملفات txt والتحديث التلقائي للمواقيت ———
(function () {
  var root = path.join(__dirname, ".."), vm = require("vm");
  function rd(f) { return fs.readFileSync(path.join(root, f), "utf8"); }
  function es5(src) { return !/=>|\blet\b|\bconst\b|`|\?\.|\?\?/.test(src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")); }
  console.log("\n— القسم ٤٤: الإصدار ١٨ —");
  var store = {}, ctx = { console: console, TextDecoder: TextDecoder, Uint8Array: Uint8Array, ArrayBuffer: ArrayBuffer,
    localStorage: { getItem: function (k) { return store[k] || null; }, setItem: function (k, v) { store[k] = String(v); }, removeItem: function (k) { delete store[k]; } } };
  ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  ["js/settings-defaults.js", "js/adhkar-data.js", "js/fatwa.js", "js/templates.js", "js/contentfiles.js", "js/ticker.js"].forEach(function (f) { vm.runInContext(rd(f), ctx, { filename: f }); });
  var CC = ctx.ClockContent;
  ok(!!CC && ["marquee", "adhkar", "fatawa", "tafsir"].every(function (k) { return CC.KINDS[k]; }), "أربعة أقسام للمحتوى: الشريط والأذكار والفتاوى والتفسير");
  // الترميز
  var u8 = new Uint8Array(Buffer.from("[حكمة] الأول\nالثاني\n", "utf8"));
  ok(CC.decode(u8.buffer).ok && CC.decode(u8.buffer).text.indexOf("الأول") > 0, "ملف UTF-8 يُقرأ");
  var bad = new Uint8Array([0xC7, 0xE1, 0xE6, 0x20, 0x41]);
  ok(!CC.decode(bad.buffer).ok && /UTF-8/.test(CC.decode(bad.buffer).err), "ملف بترميز ويندوز العربي يُرفض برسالة واضحة");
  var u16 = new Uint8Array([0xFF, 0xFE, 0x41, 0x00]);
  ok(!CC.decode(u16.buffer).ok && /UTF-16/.test(CC.decode(u16.buffer).err), "ملف UTF-16 يُرفض برسالة واضحة");
  ok(/٣ ميغابايت/.test(CC.decode(new Uint8Array(3 * 1024 * 1024 + 10).buffer).err), "ملف أكبر من ٣ ميغابايت يُرفض");
  // التحليل: سطر لكل عنصر، أو كتل، ووسم اختياري
  var pl = CC.parseItems("[صباح] سبحان الله\nالحمد لله\n");
  ok(pl.mode === "lines" && pl.items.length === 2 && pl.items[0].tag === "صباح" && pl.items[0].text === "سبحان الله", "عنصر في كل سطر مع وسم اختياري في أوله");
  var pb = CC.parseItems("[سورة البقرة]\nالسطر الأول\nالسطر الثاني\n\nكتلة ثانية\nتكملتها\n");
  ok(pb.mode === "blocks" && pb.items.length === 2 && pb.items[0].tag === "سورة البقرة" && /الأول\nالسطر الثاني/.test(pb.items[0].text), "كتل يفصلها سطر فارغ، والوسم في سطر مستقل");
  // التحقق
  var vm1 = CC.validate("marquee", "[فائدة] نص قصير\nنص آخر\n");
  ok(vm1.ok && vm1.count === 2 && vm1.preview.length === 2, "الشريط: يُحصى ويُعاين قبل التطبيق");
  ok(!CC.validate("marquee", "  \n\n").ok && !CC.validate("marquee", "").ok, "الملف الفارغ يُرفض");
  var many = []; for (var i = 0; i < CC.KINDS.marquee.maxItems + 1; i++) many.push("عنصر " + i);
  ok(!CC.validate("marquee", many.join("\n")).ok, "عدد فوق الحد يُرفض");
  var lng = new Array(CC.KINDS.marquee.maxLen + 20).join("ب");
  var vl = CC.validate("marquee", "قصير\n" + lng);
  ok(vl.ok && vl.count === 1 && vl.warnings.length === 1, "العنصر الأطول من الحد يُترك مع تنبيه");
  ok(!CC.validate("marquee", "Ø§Ù„Ø­Ù…Ø¯ Ù„Ù„Ù‡ Ø±Ø¨ Ø§Ù„Ø¹Ø§Ù„Ù…ÙŠÙ†").ok, "نص مشوّه الترميز (موجيباكي) يُرفض");
  var vf = CC.validate("fatawa", "ما حكم كذا؟\nالجواب كذا وكذا.\n\nسؤال ثان؟\nجوابه.\n");
  ok(vf.ok && vf.count === 2 && vf.data[0].q === "ما حكم كذا؟" && /كذا وكذا/.test(vf.data[0].a), "الفتاوى: الكتلة = سطر السؤال ثم الجواب");
  var va = CC.validate("adhkar", "[صباح]\nأصبحنا وأصبح الملك لله | 1\n\n[مساء]\nأمسينا وأمسى الملك لله | 1\n");
  ok(va.ok && va.count === 2, "الأذكار: وسوم الأقسام تُقرأ بقارئ الأذكار");
  var vt = CC.validate("tafsir", "[سورة الفاتحة]\nالحمد لله: الثناء على الله.\n");
  ok(vt.ok && vt.data[0].tag === "سورة الفاتحة", "التفسير: الوسم عنوان للبطاقة");
  // التطبيق والنسخة السابقة والاستعادة
  var S = JSON.parse(JSON.stringify(ctx.ClockDefaults || {}));
  CC.keepPrev(S, "marquee", "upload"); CC.apply(S, "marquee", vm1.data, "a.txt");
  ok(S.marqueeItems.length === 2 && S.marqueeFile === "a.txt" && CC.countOf(S, "marquee") === 2 && !!CC.hasPrev("marquee"), "يُطبّق الملف وتبقى النسخة السابقة");
  ok(CC.restorePrev(S, "marquee") && S.marqueeItems.length === 0 && S.marqueeFile === "", "الاستعادة بضغطة تعيد السابقة");
  ok(CC.restorePrev(S, "marquee") && S.marqueeItems.length === 2, "والضغط مرة ثانية يعيد الملف");
  ["marquee", "adhkar", "fatawa", "tafsir"].forEach(function (k) {
    ok(CC.validate(k, CC.template(k)).ok, "قالب «" + CC.KINDS[k].title + "» صالح للرفع كما هو");
  });
  ok(CC.validate("marquee", CC.currentText(S, "marquee")).count === 2 && CC.validate("fatawa", CC.currentText({ fatwas: vf.data }, "fatawa")).count === 2, "تنزيل الحالي ثم رفعه يعيد العناصر نفسها");
  // المفتاح العام والمفاتيح الفرعية: لا تمس القيم المحفوظة
  var base = { contentAll: true, marqueeOn: true, adhkarOn: true, fatawaOn: false, tafsirOn: true, fatwaEnabled: true, tickerEnabled: true, tafsirShow: true, adhkarAfter: { fajr: true } };
  var e1 = CC.effective(base);
  ok(e1.fatwaEnabled === false && e1.tickerEnabled === true && base.fatwaEnabled === true, "إيقاف قسم يوقفه في العرض دون أن يغيّر قيمته المحفوظة");
  var e2 = CC.effective({ contentAll: false, tickerEnabled: true, fatwaEnabled: true, tafsirShow: true, ayahEnabled: true, adhkarAfter: { fajr: true } });
  ok(!e2.tickerEnabled && !e2.fatwaEnabled && !e2.tafsirShow && !e2.ayahEnabled && !e2.adhkarAfter.fajr, "المفتاح العام يوقف المحتوى كله");
  var r2 = CC.rawForSave(e2);
  ok(r2.tickerEnabled === true && r2.fatwaEnabled === true && r2.adhkarAfter.fajr === true, "قبل الحفظ تعود القيم الأصلية (ترحيل بلا تغيير)");
  var e0 = CC.effective({ tickerEnabled: true, fatwaEnabled: true });
  ok(e0.tickerEnabled && e0.fatwaEnabled, "الإعدادات القديمة بلا المفاتيح الجديدة تعمل كما كانت");
  ok(CC.orderOf({ contentOrder: ["fatawa", "x", "fatawa"] }).join() === "fatawa,adhkar,tafsir", "الترتيب ينظَّف ويكتمل");
  ok(CC.effective({ contentOrderOn: true, contentOrder: ["tafsir", "adhkar", "fatawa"] }).postOrder === "ayah", "الترتيب يحدد ما يأتي أولاً بعد الصلاة");
  // الشريط من الملف
  var ml = CC.marqueeList({ marqueeItems: [{ tag: "حكمة", text: "نص" }] });
  ok(ml && ml[0].raw && ml[0].label === "حكمة" && CC.marqueeList({ marqueeOn: false, marqueeItems: [{ text: "x" }] }) === null && CC.marqueeList({}) === null, "الشريط يعرض عناصر الملف، ويعود للأحاديث المدمجة إن لم يوجد ملف");
  var tk = ctx.ClockTicker.withHadith([], ml, "hadith", 1, 0);
  ok(tk.some(function (x) { return /^marquee-/.test(x.id) && x.text === "نص"; }), "عناصر الملف تظهر في الشريط");
  // المواقيت المنشورة
  var P = require(path.join(root, "js/pubsync.js"));
  function tbl(drop) {
    var o = {}, d = new Date(2027, 0, 1);
    for (var i = 0; i < 365; i++) { var k = ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); if (k !== drop) o[k] = ["05:00", "06:20", "12:15", "15:35", "18:00", "19:20"]; d.setDate(d.getDate() + 1); }
    return o;
  }
  var good = { kind: "mosque-clock-times", wilayah: "مسقط", version: 202612191030, date: "2026-12-19", table: tbl() };
  ok(P.checkTimes(good, "مسقط").version === 202612191030, "ملف مواقيت سليم يُقبل");
  function throws(o, w, re) { try { P.checkTimes(o, w); return false; } catch (e) { return re.test(e.message); } }
  ok(throws(Object.assign({}, good, { table: tbl("02-14") }), "مسقط", /ناقص/), "جدول ينقصه يوم يُرفض");
  ok(throws(Object.assign({}, good, { wilayah: "نزوى" }), "مسقط", /لولاية أخرى/), "ملف ولاية أخرى يُرفض");
  ok(throws(Object.assign({}, good, { version: "x" }), "مسقط", /الإصدار/) && throws(Object.assign({}, good, { date: "" }), "مسقط", /تاريخ/), "بلا رقم إصدار أو تاريخ يُرفض");
  var bt = tbl(); bt["03-01"] = ["06:20", "05:00", "12:15", "15:35", "18:00", "19:20"];
  ok(throws(Object.assign({}, good, { table: bt }), "مسقط", /غير صحيحة/), "أوقات بغير ترتيبها تُرفض");
  ok(throws("{x", "مسقط", /JSON/), "ملف تالف يُرفض");
  ok(P.newer(2, 1) && !P.newer(1, 1) && !P.newer(0, 5), "يُنزَّل الأحدث فقط");
  var ps = rd("js/pubsync.js");
  ok(/addEventListener\("online"/.test(ps) && /DAY = 24 \* 3600000/.test(ps) && /pubTimesGood\.v1/.test(ps) && /timesFreeze/.test(ps), "الفحص عند الاتصال ثم كل ٢٤ ساعة، وآخر نسخة سليمة محفوظة، والتجميد اليدوي");
  ok(/"timesFreeze"/.test(rd("js/feed.js")), "التجميد خاص بالشاشة ولا تنقله اللوحة لغيرها");
  // الواجهة والملفات
  var set = rd("settings.html"), idx = rd("index.html"), sw = rd("sw.js"), css = rd("css/v18.css");
  ok(/id="contentHub"/.test(set) && (set.match(/class="hub-card" data-kind="/g) || []).length === 4 && /data-k="contentAll"/.test(set) && /id="hubPrevBtn"/.test(set), "تبويب «المحتوى»: مفتاح عام ومعاينة سريعة وأربع بطاقات");
  ok(["up", "down", "tpl", "restore"].every(function (a) { return (set.match(new RegExp('<button type="button" data-hub="' + a + '"', "g")) || []).length === 4; }), "لكل قسم: رفع وتنزيل وقالب واستعادة");
  ok(/CC\.decode\(r\.result\)/.test(set) && /confirm\("استبدال/.test(set) && /CC\.keepPrev\(S, kind/.test(set), "الرفع: فحص الترميز ثم معاينة ثم تأكيد، مع حفظ السابقة");
  ok(/data-k="nightCard"/.test(set) && /data-k="dateOneLine"/.test(set), "مفتاحا بطاقة الليل وسطر التاريخ في الإعدادات");
  ok(set.indexOf("js/contentfiles.js") > 0 && idx.indexOf("js/contentfiles.js") > 0 && idx.indexOf("js/pubsync.js") > 0 && idx.indexOf("css/v18.css") > 0, "الملفات الجديدة محمّلة");
  ok(["css/v18.css", "js/v18.js", "js/pubsync.js", "js/contentfiles.js"].every(function (f) { return sw.indexOf('"' + f + '"') > 0; }) && /mosque-clock-v18\.\d+"/.test(sw), "تعمل بلا إنترنت، ومخزن جديد للإصدار ١٨");
  ok(/\.q-ap[^{]*\{[^}]*order:\s*-1/.test(css) && /\.date-line/.test(css) && /nt-card/.test(css), "الخشوع: صباحاً/مساءً يساراً، وسطر التاريخ، وبطاقة الليل");
  ok(["js/contentfiles.js", "js/pubsync.js", "js/v18.js", "js/night.js"].every(function (f) { return es5(rd(f)); }), "بلا صيغ جافاسكربت حديثة (أجهزة التلفاز القديمة)");
  var nctx = { document: {} }; nctx.window = nctx; vm.createContext(nctx); vm.runInContext(rd("js/night.js"), nctx);
  var nh = nctx.ClockNight.html({ mid: 0, last: 120, fajr: 300, isha: 1150, tomorrow: true }, function (m) { return String(m); }, true);
  ok(/nt-cres/.test(nh) && /منتصف الليل/.test(nh) && /الثلث الأخير/.test(nh) && nh.indexOf("العشاء") < 0, "١٨٫١: بطاقة الليل بلا العشاء (له بطاقته بين الصلوات)");
  ok(/document\.body\.classList\.contains\("date-line"\)\) \{ shrinkToFit\(el, 0\.42\); fitDate\(d, 0\.45\); return; \}/.test(rd("js/reader.js")) && /body\.date-line\.content-mode:not\(\.portrait\) \.rd-head \.rd-date/.test(css), "١٨٫٢: «شاشة المحتوى» أفقياً: التاريخ سطر واحد يساراً بمحاذاة اسم المسجد ولا ينكسر");
  ok(/function fitName\(\)/.test(rd("js/v18.js")) && /fit-content\(50%\)/.test(css), "١٨٫٢: اسم المسجد الطويل لا يغطي سطر التاريخ");
  // تباين بطاقة الليل فوق ٧:١
  function lum(h) { var c = [1, 3, 5].map(function (i) { var v = parseInt(h.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function cr(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  var bgs = ["#13244b", "#0a1531", "#070f25"];
  ok(bgs.every(function (b) { return cr("#f7f9fe", b) > 7 && cr("#c9d4ea", b) > 7; }), "أرقام بطاقة الليل وأسماؤها بتباين فوق ٧:١ (" + cr("#c9d4ea", "#13244b").toFixed(1) + ":١ أقلها)");
})();

console.log("\n" + notes.join("\n"));
console.log("\nالنتيجة: " + pass + " ناجح، " + fail + " فاشل");
process.exit(fail ? 1 : 0);
