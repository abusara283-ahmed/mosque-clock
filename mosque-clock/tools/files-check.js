// الإصدار ١٦٫٤: تجربة تنزيل القوالب ورفعها فعلياً في المتصفح، ومحاكاة تطبيق أندرويد (الجسر saveFile)، وصفحة الجوال
// الاستعمال: PW=<playwright-core> node tools/files-check.js <مجلد اللقطات> [http://localhost:8090/]   (يحتاج server.js لصفحة الجوال)
const pw = require(process.env.PW || 'playwright-core'), fs = require('fs'), path = require('path');
const out = process.argv[2], base = process.argv[3] || 'http://localhost:8090/';
const res = []; function ok(c, m) { res.push((c ? '✓ ' : '✗ ') + m); }
const S = { latitude: 23.588, longitude: 58.3829, timezone: 4, mosqueName: "مسجد الحي" };
const tmp = fs.mkdtempSync('/tmp/mc-files-');
const noBom = t => t.replace(/^﻿/, '');
async function settings(b, init, W, H) {
  const p = await b.newPage({ viewport: { width: W || 1280, height: H || 900 }, acceptDownloads: true });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.errs = errs;
  await p.addInitScript(s => { if (!sessionStorage.getItem('init')) { localStorage.setItem('mosqueClock.settings.v1', s); sessionStorage.setItem('init', 1); } }, JSON.stringify(S));
  if (init) await p.addInitScript(init);
  await p.goto(base + 'settings.html'); await p.waitForTimeout(1500);
  // الإصدار ١٦٫٥: الأذكار والفتاوى في قسمين منفصلين؛ نفتح القسم قبل كل خطوة
  p.tab = async t => { await p.evaluate(t => SettingsTabs.show(t), t); await p.waitForTimeout(250); };
  await p.evaluate(() => SettingsTabs.show("fatwa")); await p.waitForTimeout(400);
  return p;
}
async function dl(p, sel) {
  const [d] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }), p.click(sel)]);
  const f = path.join(tmp, d.suggestedFilename()); await d.saveAs(f);
  return { name: d.suggestedFilename(), text: fs.readFileSync(f, 'utf8'), file: f };
}
const toast = p => p.textContent('#toast');
(async () => {
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  // ١. المتصفح: تنزيل النموذجين
  let p = await settings(b);
  const tplF = fs.readFileSync(path.join(__dirname, '../data/fatwas-template.txt'), 'utf8');
  let f = await dl(p, '#fatwaTplBtn');
  ok(f.name === 'fatwas-template.txt' && noBom(f.text) === tplF, 'زر نموذج الفتاوى ينزّل الملف كاملاً (' + f.text.length + ' حرفاً)');
  await p.tab('adhkar');
  let a = await dl(p, '#adkTplBtn');
  const tplA = fs.readFileSync(path.join(__dirname, '../data/adhkar-template.txt'), 'utf8');
  ok(a.name === 'adhkar-template.txt' && noBom(a.text) === tplA, 'زر قالب الأذكار ينزّل الأذكار الحالية بأقسامها الثلاثة');
  ok(a.text.charCodeAt(0) === 0xFEFF, 'الملف بترميز UTF-8 مع علامة BOM (تفتحه مفكرة ويندوز بالعربية)');
  // ٢. تعديل القالب ورفعه: سطر جديد في الصباح، وسطر خاطئ
  const edited = noBom(a.text).replace('\n[المساء]\n', '\nسبحان الله العظيم | ٣ | تجربة\n@2:999 | ٣\n\n[المساء]\n');
  const ef = path.join(tmp, 'adhkar-edited.txt'); fs.writeFileSync(ef, edited);
  await p.setInputFiles('#adkFile', ef); await p.waitForTimeout(700);
  const prev = await p.textContent('#adkPrev');
  ok(await p.isVisible('#adkPrev') && /الصباح: ١٨/.test(prev) && /بعد الصلاة: ١٥/.test(prev) && /المساء: ١٥/.test(prev), 'المعاينة تعرض العدد في كل قسم قبل التطبيق');
  ok(/السطر/.test(prev) && /لا توجد آية/.test(prev), 'المعاينة تعرض السطر الخاطئ وسببه');
  await p.locator('#adkPrev').scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + '/01-معاينة-ملف-الأذكار.png' });
  await p.click('#adkPrev [data-a="replace"]'); await p.waitForTimeout(400);
  ok(/سبحان الله العظيم \| ٣ \| تجربة/.test(await p.inputValue('#adkMorning')) && !/@2:999/.test(await p.inputValue('#adkMorning')), 'الاستبدال يضع الأذكار في مربع الصباح دون السطر الخاطئ');
  await p.click('#save'); await p.waitForTimeout(800);
  let st = await p.evaluate(() => JSON.parse(localStorage.getItem('mosqueClock.settings.v1')));
  ok(st.adhkarMorningList.length === 18 && !st.adhkarAfterList.length && !st.adhkarEveningList.length, 'بعد الحفظ: الصباح ١٨ ذكراً والقسمان الآخران على الافتراضي');
  // ٣. ملف بلا عناوين
  const nf = path.join(tmp, 'plain.txt'); fs.writeFileSync(nf, 'اللهم صل على محمد | ١٠\nسبحان الله');
  await p.setInputFiles('#adkFile', nf); await p.waitForTimeout(500);
  ok(await p.isVisible('#adkFb'), 'ملف بلا عناوين: تسأل المعاينة لأي قسم');
  await p.evaluate(() => { var s = document.getElementById('adkFb'); s.value = 'evening'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(300); // ١٧٫٥: القائمة مخفية خلف زر الاختيار
  ok(/المساء: ٢/.test(await p.textContent('#adkPrev')), 'بعد اختيار القسم: يُقرأ الملف');
  await p.click('#adkPrev [data-a="append"]'); await p.waitForTimeout(300);
  ok(/اللهم صل على محمد \| ١٠$/m.test(await p.inputValue('#adkEvening')) && (await p.inputValue('#adkEvening')).split('\n').length === 17, 'الإضافة تضع الذكرين بعد أذكار المساء الحالية');
  // ٤. الفتاوى: نموذج مُعبّأ
  const ff = path.join(tmp, 'fatwas.txt');
  fs.writeFileSync(ff, tplF.replace('اكتب نص السؤال الأول هنا.', 'ما حكم صلاة الجماعة؟').replace('اكتب نص الجواب هنا.', 'سنة مؤكدة.').replace('(اسم المفتي أو الجهة ورقم الفتوى، اختياري)', 'تجربة'));
  await p.tab('fatwa');
  await p.setInputFiles('#fatwaFile', ff); await p.waitForTimeout(500);
  const fp = await p.textContent('#fatPrev');
  ok(/فتاوى صالحة: ١/.test(fp) && /تُرك ١ من أمثلة النموذج/.test(fp), 'معاينة الفتاوى: فتوى صالحة، ومثال النموذج غير المعدّل يُترك');
  await p.locator('#fatPrev').scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + '/02-معاينة-ملف-الفتاوى.png' });
  await p.click('#fatPrev [data-a="replace"]'); await p.waitForTimeout(300);
  ok(/محمَّل: ١ فتوى/.test(await p.textContent('#fatwaInfo')) && await p.isVisible('#fatwaCurBtn'), 'حُمّلت الفتوى وظهر زر تنزيل الفتاوى الحالية');
  ok(!/اختياري/.test(await p.textContent('#fatList')), 'عبارة «(اختياري)» من النموذج لا تظهر عنواناً للفتوى');
  f = await dl(p, '#fatwaCurBtn');
  ok(/س: ما حكم صلاة الجماعة؟/.test(f.text) && /المصدر: تجربة/.test(f.text), 'تنزيل الفتاوى الحالية بالقالب نفسه');
  // أزرار التنزيل الأخرى تعمل كذلك (النسخة الاحتياطية)
  await p.evaluate(() => SettingsTabs.show("system")); await p.waitForTimeout(300);
  const bk = await p.$('#exportCfg');
  if (bk) { const d2 = await dl(p, '#exportCfg'); ok(/\.json$/.test(d2.name) && JSON.parse(d2.text).settings, 'زر النسخة الاحتياطية ينزّل ملفاً صالحاً'); }
  ok(!p.errs.length, 'لا أخطاء في الصفحة' + (p.errs.length ? ': ' + p.errs.join(' | ') : ''));
  await p.close();

  // ٥. محاكاة تطبيق أندرويد: لا روابط تنزيل، بل الجسر saveFile
  p = await settings(b, () => {
    window.__saved = [];
    window.AndroidClock = {
      saveFile: function (n, m, t) { window.__saved.push([n, m, t]); return JSON.stringify({ ok: true, path: 'Download/ساعة المسجد/' + n }); },
      remoteInfo: function () { return JSON.stringify({ enabled: true, urls: ['http://192.168.1.20:8787'], pin: '4821' }); }
    };
  }, 960, 540);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'صفحة الإعدادات لا تتجاوز عرض شاشة التلفاز 960 (لا إزاحة أفقية)');
  let gotDownload = false; p.on('download', () => { gotDownload = true; });
  await p.click('#fatwaTplBtn'); await p.waitForTimeout(400);
  let sv = await p.evaluate(() => window.__saved);
  ok(sv.length === 1 && sv[0][0] === 'fatwas-template.txt' && /س: اكتب نص السؤال الأول/.test(sv[0][2]) && !gotDownload, 'في التطبيق: نموذج الفتاوى يُحفظ عبر الجسر (لا رابط تنزيل)');
  ok(/حُفظ الملف في: Download\/ساعة المسجد\/fatwas-template\.txt/.test(await toast(p)), 'رسالة بمكان الملف: ' + await toast(p));
  await p.screenshot({ path: out + '/03-التطبيق-حفظ-النموذج.png' });
  await p.tab('adhkar');
  await p.click('#adkTplBtn'); await p.waitForTimeout(300);
  sv = await p.evaluate(() => window.__saved);
  ok(sv.length === 2 && sv[1][0] === 'adhkar-template.txt' && /\[الصباح\]/.test(sv[1][2]), 'في التطبيق: قالب الأذكار يُحفظ عبر الجسر');
  await p.click('.tpl-qr[data-qr="adhkar"]'); await p.waitForTimeout(400);
  ok(await p.isVisible('#tplQr svg') && (await p.textContent('#tplQrUrl')) === 'http://192.168.1.20:8787/remote.html#files' && /4821/.test(await p.textContent('#tplQrHint')), 'رمز QR يفتح صفحة الجوال عند قسم الملفات، مع الرمز السري');
  await p.screenshot({ path: out + '/04-رمز-QR-للقالب.png' });
  await p.click('#tplQrClose');
  ok(!p.errs.length, 'لا أخطاء في صفحة التطبيق' + (p.errs.length ? ': ' + p.errs.join(' | ') : ''));
  await p.close();

  // ٦. صفحة الجوال (server.js): تنزيل القالبين ورفع ملف ثم الإرسال
  p = await b.newPage({ viewport: { width: 390, height: 844 }, acceptDownloads: true, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(base + 'remote.html#files'); await p.waitForTimeout(1500);
  a = await dl(p, '#tAdk');
  ok(/\[بعد الصلاة\]/.test(a.text) && /\[المساء\]/.test(a.text), 'الجوال: ينزّل قالب الأذكار');
  f = await dl(p, '#tFat');
  ok(/س:/.test(f.text), 'الجوال: ينزّل نموذج الفتاوى');
  await p.setInputFiles('#tFile', ef); await p.waitForTimeout(600);
  ok(/الصباح: ١٨/.test(await p.textContent('#tPrev')) && /السطر/.test(await p.textContent('#tPrev')), 'الجوال: معاينة ملف الأذكار');
  await p.locator('#files').screenshot({ path: out + '/05-الجوال-رفع-الأذكار.png' });
  await p.click('#tPrev [data-a="replace"]');
  await p.fill('#pin', '1234'); await p.click('#save'); await p.waitForTimeout(1200);
  const srv = await (await p.request.get(base + 'api/settings')).json();
  ok(srv.settings && srv.settings.adhkarMorningList && srv.settings.adhkarMorningList.length === 18, 'الجوال: الأذكار وصلت إلى الشاشة بعد «إرسال إلى الشاشة»');
  await p.setInputFiles('#tFile', ff); await p.waitForTimeout(500);
  await p.click('#tPrev [data-a="replace"]'); await p.click('#save'); await p.waitForTimeout(1200);
  const srv2 = await (await p.request.get(base + 'api/settings')).json();
  ok(srv2.settings.fatwas && srv2.settings.fatwas.length === 1, 'الجوال: الفتاوى وصلت إلى الشاشة');
  ok(!errs.length, 'لا أخطاء في صفحة الجوال' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
  console.log(res.join('\n'));
  const bad = res.filter(x => x[0] === '✗').length;
  console.log('النتيجة: ' + (res.length - bad) + '/' + res.length);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
