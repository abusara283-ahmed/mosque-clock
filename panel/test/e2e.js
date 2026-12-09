/* اختبار شامل بخادم وهمي (لا يحتاج الإنترنت):
   ١. الساعة: رمز الربط ثم سحب الأوامر وتنفيذها والتبليغ.  ٢. اللوحة: الدخول والشاشات والإرسال، مع لقطات.
   التشغيل: node panel/test/e2e.js [مجلد اللقطات]   (يحتاج playwright و google-chrome) */
var path = require("path"), http = require("http"), fs = require("fs");
var pw = require(process.env.PW || "playwright");
var ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/panel-shots";
fs.mkdirSync(OUT, { recursive: true });
var TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".txt": "text/plain; charset=utf-8" };
function serve(dir) {
  return new Promise(function (ok) {
    var s = http.createServer(function (q, r) {
      var p = decodeURIComponent(q.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
      var f = path.join(dir, p);
      fs.readFile(f, function (e, b) { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(b); });
    }).listen(0, function () { ok(s); });
  });
}
var pass = 0, fail = 0;
function ok(c, m) { if (c) { pass++; console.log("  ✓ " + m); } else { fail++; console.log("  ✗ " + m); } }

(async function () {
  var browser = await pw.chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  // ——— ١. الساعة ———
  console.log("١. الساعة");
  var sc = await serve(path.join(ROOT, "mosque-clock")), cp = sc.address().port;
  var calls = [], queue = [
    { id: 1, kind: "announce", payload: { ann: { id: "t1", title: "درس الأربعاء", text: "بعد صلاة المغرب في المصلى الرئيسي", kind: "lesson", show: "both" } } },
    { id: 2, kind: "settings", payload: { patch: { iqama: { fajr: 33 }, sizes: { landscape: { clock: 9 } } } } },
    { id: 3, kind: "brightness", payload: { patch: { nightDim: 0.5 } } },
    { id: 4, kind: "time_adjust", payload: { seconds: -2 } },
    { id: 5, kind: "bogus", payload: {} }
  ], paired = false, acked = {};
  var ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/mc_device_sync/, async function (route) {
    var b = JSON.parse(route.request().postData()); calls.push(b);
    (b.p_acks || []).forEach(function (a) { acked[a.id] = a; });
    var body = paired ? { paired: true, mosque: "جامع الاختبار", serverMs: Date.now(), commands: queue.filter(function (c) { return !acked[c.id]; }) }
      : { paired: false, pairCode: "482913", serverMs: Date.now() };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
  var page = await ctx.newPage();
  var errs = []; page.on("pageerror", function (e) { errs.push(e.message); });
  await page.goto("http://127.0.0.1:" + cp + "/settings.html#remote");
  await page.click('#tabs [data-t="remote"]');
  await page.waitForTimeout(3000);
  var code = await page.textContent("#cloudCode");
  ok(code === "482913" && calls.length >= 1 && /^[0-9a-f-]{36}$/.test(calls[0].p_id) && calls[0].p_secret.length >= 24, "الإعدادات تعرض رمز الربط بعد أول اتصال");
  await page.locator("#cloudSec").scrollIntoViewIfNeeded();
  await page.screenshot({ path: OUT + "/clock-settings-pair-code.png" });
  paired = true;
  await page.click("#cloudNow"); await page.waitForTimeout(1500);
  ok(/جامع الاختبار/.test(await page.textContent("#cloudStatus")), "بعد الربط تظهر «مربوطة بمسجد»");
  ok(Object.keys(acked).length === 0, "صفحة الإعدادات لا تنفّذ الأوامر");
  await page.goto("http://127.0.0.1:" + cp + "/index.html");
  await page.waitForTimeout(14000);
  var st = await page.evaluate(function () { var S = ClockConfig.load(); return { fajr: S.iqama.fajr, dim: S.nightDim, size: (S.sizes && S.sizes.landscape && S.sizes.landscape.clock) || null, ann: ClockAnnouncements.all().filter(function (a) { return a.id === "cloud-t1"; }).length, manual: ClockSync.status().manual }; });
  ok(acked[1] && acked[1].ok && st.ann === 1, "إعلان من اللوحة ظهر في قائمة الشاشة وأُبلغ بنجاحه");
  ok(acked[2] && acked[2].ok && st.fajr === 33 && st.size !== 9, "الإعدادات طُبّقت والأحجام لم تتغيّر");
  ok(acked[3] && acked[3].ok && st.dim === 0.5, "السطوع طُبّق");
  ok(acked[4] && acked[4].ok && st.manual === -2000, "تصحيح الوقت −٢ ث");
  ok(acked[5] && acked[5].ok === false && /غير معروف/.test(acked[5].msg), "الأمر غير المعروف يُبلَّغ فشله ولا يوقف البقية");
  var last = calls[calls.length - 1];
  ok(last.p_info && last.p_info.cloudAnns === 1 && typeof last.p_client_ms === "number" && last.p_info.timeLevel, "كل اتصال يرسل الحالة ودقة الوقت");
  // إعادة تشغيل الصفحة: الإعلان يبقى بلا إنترنت، والأمر لا يُنفَّذ مرتين
  var before = Object.keys(acked).length;
  await ctx.unroute(/supabase\.co/); await ctx.route(/supabase\.co/, function (r) { r.abort(); });
  await page.reload(); await page.waitForTimeout(5000);
  ok(await page.evaluate(function () { return ClockAnnouncements.all().some(function (a) { return a.id === "cloud-t1"; }); }), "إعلان اللوحة يبقى بعد إعادة التشغيل بلا إنترنت");
  await page.evaluate(function () { ClockApp.previewRest && 0; });
  await page.screenshot({ path: OUT + "/clock-running.png" });
  ok(!errs.length, "بلا أخطاء جافاسكربت في الساعة" + (errs.length ? ": " + errs.join(" | ") : ""));
  await ctx.close(); sc.close();

  // ——— ٢. اللوحة ———
  console.log("٢. اللوحة");
  var sp = await serve(path.join(ROOT, "panel")), pp = sp.address().port;
  var now = Date.now(), iso = function (ms) { return new Date(ms).toISOString(); };
  var M = [{ id: "m1", name: "جامع السلطان قابوس بالخوض", city: "السيب" }, { id: "m2", name: "مسجد الرحمن", city: "بوشر" }];
  var DEV = [
    { id: "d1", mosque_id: "m1", label: "القاعة الرئيسية", app_version: "17.0.0", info: { screen: "1920x1080", orientation: "landscape", app: "sideload", mosqueName: "جامع السلطان قابوس", cloudAnns: 2, timeSource: "ntp" }, last_seen: iso(now - 40000), shown_offset_ms: 300, device_offset_ms: 1200, paired_at: iso(now - 86400000 * 5) },
    { id: "d2", mosque_id: "m1", label: "مصلى النساء", app_version: "16.10.2", info: {}, last_seen: iso(now - 86400000 * 3), shown_offset_ms: -47000, device_offset_ms: -47000, paired_at: iso(now - 86400000 * 9) },
    { id: "d3", mosque_id: "m2", label: null, screen_name: "الساحة", app_version: "17.0.0", info: {}, last_seen: iso(now - 3600000 * 6), shown_offset_ms: 9000, paired_at: iso(now - 86400000) }
  ];
  var CMD = [
    { id: 11, device_id: "d2", mosque_id: "m1", kind: "announce", payload: { ann: { id: "a", title: "انتقل إلى رحمة الله", text: "العزاء في مجلس الحي", kind: "obituary" } }, status: "pending", created_at: iso(now - 7200000) },
    { id: 10, device_id: "d1", mosque_id: "m1", kind: "time_sync", payload: {}, status: "executed", result: "بدأ ضبط الوقت من الإنترنت", created_at: iso(now - 9000000), done_at: iso(now - 8000000) },
    { id: 9, device_id: "d3", mosque_id: "m2", kind: "settings", payload: { patch: { iqama: { fajr: 30 } } }, status: "failed", result: "لا توجد إعدادات مقبولة", created_at: iso(now - 99000000), done_at: iso(now - 90000000) }
  ];
  var sent = null;
  var c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "ar" });
  await c2.route(/supabase\.co/, async function (route) {
    var u = route.request().url(), j = null;
    if (/auth\/v1\/token/.test(u)) j = { access_token: "x", refresh_token: "y", expires_in: 3600, user: { email: "admin@example.com" } };
    else if (/rpc\/mc_me/.test(u)) j = { id: "u1", email: "admin@example.com", name: "المدير", role: "admin" };
    else if (/mc_mosques/.test(u)) j = M;
    else if (/mc_devices/.test(u)) j = DEV;
    else if (/mc_commands/.test(u)) j = CMD;
    else if (/mc_profiles/.test(u)) j = [{ id: "u1", email: "admin@example.com", name: "المدير", role: "admin" }, { id: "u2", email: "sup@example.com", name: "إمام مسجد الرحمن", role: "supervisor" }, { id: "u3", email: "new@example.com", name: "حساب جديد", role: "pending" }];
    else if (/mc_mosque_supervisors/.test(u)) j = [{ mosque_id: "m2", user_id: "u2" }];
    else if (/rpc\/mc_send_command/.test(u)) { sent = JSON.parse(route.request().postData()); j = sent.p_devices.length; }
    else if (/mc_audit_log/.test(u)) j = [{ id: 1, at: iso(now - 600000), user_email: "admin@example.com", action: "command.announce", mosque_id: "m1", details: { devices: 2 } }, { id: 2, at: iso(now - 900000), user_email: "admin@example.com", action: "mc_devices.update", mosque_id: "m2", details: {} }];
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) });
  });
  var p = await c2.newPage(); var perr = []; p.on("pageerror", function (e) { perr.push(e.message); });
  await p.goto("http://127.0.0.1:" + pp + "/");
  await p.waitForTimeout(800);
  await p.screenshot({ path: OUT + "/panel-1-login.png" });
  await p.fill("#lEmail", "admin@example.com"); await p.fill("#lPass", "password123"); await p.click("#lGo");
  await p.waitForTimeout(1200);
  ok(await p.isVisible("#app") && (await p.textContent("#who")).indexOf("المدير") >= 0, "الدخول ثم ظهور اللوحة بدور المدير");
  var t = await p.textContent("#screens");
  ok(/القاعة الرئيسية/.test(t) && /متصلة/.test(t) && /متأخرة 47 ث/.test(t) && /أمر ينتظر/.test(t), "الشاشات: الاتصال وآخر ظهور ودقة الوقت والأوامر المنتظرة");
  await p.screenshot({ path: OUT + "/panel-2-screens.png", fullPage: true });
  await p.click('[data-dev="d1"]'); await p.waitForTimeout(300);
  await p.screenshot({ path: OUT + "/panel-3-screen-details.png" });
  await p.click("#dSend"); await p.waitForTimeout(300);
  await p.click('#kinds [data-kind="obituary"]');
  await p.fill('#f-obituary [name="title"]', "انتقل إلى رحمة الله تعالى: سالم بن علي");
  await p.fill('#f-obituary [name="text"]', "العزاء في مجلس الحي لمدة ثلاثة أيام");
  await p.screenshot({ path: OUT + "/panel-4-send-obituary.png", fullPage: true });
  await p.click("#sendBtn"); await p.waitForTimeout(800);
  ok(sent && sent.p_kind === "announce" && sent.p_devices.join() === "d1" && sent.p_payload.ann.kind === "obituary" && /سالم/.test(sent.p_payload.ann.title), "إرسال إعلان وفاة لشاشة مختارة");
  await p.click('#kinds [data-kind="settings"]');
  await p.fill('#f-settings [name="iq.fajr"]', "28");
  await p.click("#sendBtn"); await p.waitForTimeout(600);
  ok(sent.p_kind === "settings" && sent.p_payload.patch.iqama.fajr === 28 && Object.keys(sent.p_payload.patch).length === 1, "الإعدادات: يُرسل ما تغيّر فقط");
  await p.click('#tabs [data-tab="queue"]'); await p.waitForTimeout(200);
  await p.screenshot({ path: OUT + "/panel-5-queue.png", fullPage: true });
  await p.click('#tabs [data-tab="people"]'); await p.waitForTimeout(200);
  await p.screenshot({ path: OUT + "/panel-6-people.png", fullPage: true });
  await p.click('#tabs [data-tab="audit"]'); await p.waitForTimeout(500);
  ok(/أرسل: إعلان إلى 2 شاشة/.test(await p.textContent("#audit")), "سجل التدقيق: من فعل ماذا");
  await p.click('#tabs [data-tab="screens"]'); await p.click("#pairOpen"); await p.waitForTimeout(200);
  await p.screenshot({ path: OUT + "/panel-7-pair.png" });
  ok(!perr.length, "بلا أخطاء جافاسكربت في اللوحة" + (perr.length ? ": " + perr.join(" | ") : ""));
  // المشرف: لا تظهر أقسام المدير
  var c3 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await c3.route(/supabase\.co/, function (route) {
    var u = route.request().url(), j = /token/.test(u) ? { access_token: "x", refresh_token: "y", expires_in: 3600 } : /mc_me/.test(u) ? { id: "u2", email: "s", name: "مشرف", role: "supervisor" } : /mc_mosques/.test(u) ? [M[1]] : /mc_devices/.test(u) ? [DEV[2]] : [];
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) });
  });
  var q = await c3.newPage(); await q.goto("http://127.0.0.1:" + pp + "/");
  await q.fill("#lEmail", "s@x.om"); await q.fill("#lPass", "password123"); await q.click("#lGo"); await q.waitForTimeout(800);
  ok(!(await q.isVisible('#tabs [data-tab="people"]')) && !(await q.isVisible('#kinds [data-kind="settings"]')) && await q.isVisible('#tabs [data-tab="send"]'), "المشرف: لا يرى المساجد والحسابات والسجل وأمر الإعدادات");
  await browser.close(); sp.close();
  console.log("\nالنتيجة: " + pass + " ناجح، " + fail + " فاشل • اللقطات في " + OUT);
  process.exit(fail ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
