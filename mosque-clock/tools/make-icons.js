// الإصدار ١٦٫٥: أيقونة «مواقيت» — علامة القبة والساعة والمئذنة من شعار صاحب المسجد (tools/brand.js).
// الأيقونة فيها العلامة وحدها، لأن الكتابة لا تُقرأ بحجم ٤٨ نقطة. الشعار الكامل بالكتابة يظهر داخل التطبيق وفي شاشة البداية.
// النمط: ICON_STYLE=light (افتراضي: لوح عاجي وعلامة كحلية كالأصل، تبرز على مشغّلات التلفاز الداكنة) أو dark (كحلي وعلامة عاجية).
// ويكتب العلامة داخل صفحات start وerror وsettings وm وremote.
// يكتب: أيقونات أندرويد (العادية والدائرية والمتكيفة) وبطاقة التلفاز وشاشة البداية، وأيقونات الويب (icons/)، والشعار (icons/logo-*.png).
// الاستعمال: PW=<playwright-core> node tools/make-icons.js [مجلد-المعاينة]
const pw = require(process.env.PW || 'playwright-core'), fs = require('fs'), path = require('path'), os = require('os');
const { mark, inline } = require('./brand');
const WEB = path.join(__dirname, '..'), RES = path.join(WEB, '..', 'android/app/src/main/res');
const prev = process.argv[2];
const STYLE = process.env.ICON_STYLE === 'dark' ? 'dark' : 'light';

const PLATE = {
  light: { bg: '<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf8f1"/><stop offset="1" stop-color="#ece3d2"/></linearGradient>', theme: 'light', solid: '#F4EEE2' },
  dark: { bg: '<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26346a"/><stop offset="1" stop-color="#0d1736"/></linearGradient>', theme: 'dark', solid: '#16224A' }
};
const SPLASH_BG = '#071712'; // لون خلفية التطبيق (clock_bg)، فلا يومض لون آخر بين البداية والساعة
const CX = 258, CY = 236; // مركز العلامة داخل مربع 512
const at = (s, theme, dy = 0) => `<g transform="translate(256 ${256 + dy}) scale(${s}) translate(${-CX} ${-CY})">${mark(theme)}</g>`;

function iconSvg(style, shape) {
  const P = PLATE[style];
  const clip = shape === 'circle' ? '<circle cx="256" cy="256" r="256"/>' : `<rect width="512" height="512" rx="${shape === 'square' ? 0 : 112}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>${P.bg}<clipPath id="c">${clip}</clipPath></defs>
  <g clip-path="url(#c)"><rect width="512" height="512" fill="url(#bg)"/>${at(shape === 'circle' ? .8 : .86, P.theme, 6)}</g></svg>`;
}
// المتكيفة: العلامة داخل المنطقة الآمنة (٦٦ من ١٠٨)، والخلفية طبقة منفصلة
const fgSvg = style => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${at(.66, PLATE[style].theme, 4)}</svg>`;
const bgSvg = style => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>${PLATE[style].bg}</defs><rect width="512" height="512" fill="url(#bg)"/></svg>`;

// الشعار الكامل: العلامة ثم «مواقيت» ثم MAWAQIT، بخط الكوفي المضمَّن في التطبيق
const FONT = 'file://' + path.join(WEB, 'fonts/kufi-arabic.woff2'), FONT_L = 'file://' + path.join(WEB, 'fonts/kufi-latin.woff2');
function lockupHtml(theme, bg, w, h, layout) {
  const ink = theme === 'dark' ? '#f3ecdc' : '#2f3a6b', gold = theme === 'dark' ? '#e6b874' : '#c8955c';
  const m = Math.min(w, h), row = layout === 'row';
  const markSize = row ? h * .62 : m * .36;
  return `<html dir="rtl"><head><style>
    @font-face{font-family:K;src:url(${FONT}) format("woff2");font-weight:100 900}
    @font-face{font-family:K;src:url(${FONT_L}) format("woff2");font-weight:100 900;unicode-range:U+0000-024F}
    html,body{margin:0;width:${w}px;height:${h}px;background:${bg};overflow:hidden}
    .l{display:flex;flex-direction:${row ? 'row' : 'column'};align-items:center;justify-content:center;width:100%;height:100%;gap:${row ? h * .08 : 0}px;font-family:K}
    svg{width:${markSize}px;height:${markSize}px;display:block;flex:none}
    .t{display:flex;flex-direction:column;align-items:center;line-height:1}
    .ar{color:${ink};font-weight:800;font-size:${row ? h * .26 : m * .13}px;line-height:1.25;padding-bottom:.28em}
    .en{color:${ink};font-weight:700;font-size:${row ? h * .085 : m * .045}px;letter-spacing:.32em;margin-inline-start:-.32em;direction:ltr}
    .bar{width:${row ? h * .55 : m * .3}px;height:${Math.max(2, m * .006)}px;background:${gold};border-radius:9px;margin-top:${m * .02}px}
  </style></head><body><div class="l">
    <svg viewBox="0 0 512 512">${mark(theme)}</svg>
    <div class="t"><div class="ar">مواقيت</div><div class="en">MAWAQIT</div><div class="bar"></div></div>
  </div></body></html>`;
}
const banner = style => lockupHtml(PLATE[style].theme, style === 'light' ? '#f4eee2' : '#111c40', 320, 180, 'row');

// العلامة داخل الصفحات: كل موضع بين <!--brand-mark:الصنف--> و<!--/brand-mark--> يُعاد رسمه من brand.js
for (const f of ['start.html', 'error.html', 'settings.html', 'm.html', 'remote.html', 'index.html']) {
  const fp = path.join(WEB, f), src = fs.readFileSync(fp, 'utf8');
  const out = src.replace(/<!--brand-mark:([\w-]+)-->[\s\S]*?<!--\/brand-mark-->/g, (_, c) => `<!--brand-mark:${c}-->${inline(c)}<!--/brand-mark-->`);
  if (out !== src) fs.writeFileSync(fp, out);
}

(async () => {
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'icons-'));
  async function shot(html, w, h, file, transparent) {
    await p.setViewportSize({ width: w, height: h });
    const f = path.join(tmp, 'p.html'); fs.writeFileSync(f, html);
    await p.goto('file://' + f); await p.evaluate(() => document.fonts.ready);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await p.screenshot({ path: file, omitBackground: !!transparent, clip: { x: 0, y: 0, width: w, height: h } });
  }
  const png = (svg, w, h, file, transparent) => shot(`<html><body style="margin:0;background:${transparent ? 'transparent' : '#000'}">${svg.replace('<svg ', `<svg width="${w}" height="${h}" `)}</body></html>`, w, h, file, transparent);

  const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [d, k] of Object.entries(dens)) {
    const dir = path.join(RES, 'mipmap-' + d);
    await png(iconSvg(STYLE, 'rounded'), 48 * k, 48 * k, path.join(dir, 'ic_launcher.png'), true);
    await png(iconSvg(STYLE, 'circle'), 48 * k, 48 * k, path.join(dir, 'ic_launcher_round.png'), true);
    await png(fgSvg(STYLE), 108 * k, 108 * k, path.join(dir, 'ic_launcher_foreground.png'), true);
    await png(bgSvg(STYLE), 108 * k, 108 * k, path.join(dir, 'ic_launcher_background.png'));
  }
  fs.writeFileSync(path.join(RES, 'values/ic_launcher_background.xml'),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${PLATE[STYLE].solid}</color>\n</resources>\n`);
  await shot(banner(STYLE), 320, 180, path.join(RES, 'drawable/banner.png'));
  // شاشة البداية (أندرويد ١١ فأقدم؛ أندرويد ١٢ فأحدث يعرض الأيقونة المتكيفة على clock_bg)
  for (const dir of fs.readdirSync(RES).filter(d => /^drawable/.test(d))) {
    const f = path.join(RES, dir, 'splash.png'); if (!fs.existsSync(f)) continue;
    const buf = fs.readFileSync(f), w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    await shot(lockupHtml('dark', SPLASH_BG, w, h, 'col'), w, h, f);
  }
  await png(iconSvg(STYLE, 'rounded'), 192, 192, path.join(WEB, 'icons/icon-192.png'), true);
  await png(iconSvg(STYLE, 'rounded'), 512, 512, path.join(WEB, 'icons/icon-512.png'), true);
  fs.writeFileSync(path.join(WEB, 'icons/icon.svg'), iconSvg(STYLE, 'rounded'));
  // الشعار الكامل بخلفية شفافة: للطباعة واللافتات، بنسختيه
  await shot(lockupHtml('light', 'transparent', 1600, 1600, 'col'), 1600, 1600, path.join(WEB, 'icons/logo-light.png'), true);
  await shot(lockupHtml('dark', 'transparent', 1600, 1600, 'col'), 1600, 1600, path.join(WEB, 'icons/logo-dark.png'), true);
  fs.writeFileSync(path.join(WEB, 'icons/mark.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${CX - 210} ${CY - 210} 420 420">${mark('light')}</svg>`);

  if (prev) { // معاينة: النمطان بأشكال المشغّلات وأحجامها، وبطاقة التلفاز، وشاشة البداية
    fs.mkdirSync(prev, { recursive: true });
    const uri = s => 'data:image/svg+xml;base64,' + Buffer.from(s).toString('base64');
    const fig = (inner, lbl) => `<figure style="margin:0 14px;text-align:center;color:#ddd;font:15px K,sans-serif">${inner}<figcaption style="margin-top:6px">${lbl}</figcaption></figure>`;
    const masked = (st, r, s) => `<div style="width:${s}px;height:${s}px;border-radius:${r};overflow:hidden;background:url(${uri(fgSvg(st))}) 0 0/${s}px ${s}px,url(${uri(bgSvg(st))}) 0 0/${s}px ${s}px"></div>`;
    const row = (st, title) => `<h3 style="color:#f3ecdc;font:700 20px K,sans-serif;margin:26px 0 12px;text-align:center">${title}</h3>
      <div style="display:flex;align-items:flex-end;justify-content:center">
      ${fig(`<img width="200" height="200" src="${uri(iconSvg(st, 'rounded'))}">`, 'الأيقونة')}
      ${fig(masked(st, '50%', 140), 'متكيفة (دائرة)')}${fig(masked(st, '30px', 140), 'متكيفة (مربع)')}
      ${fig(`<img width="72" height="72" src="${uri(iconSvg(st, 'rounded'))}">`, '٧٢')}${fig(`<img width="48" height="48" src="${uri(iconSvg(st, 'rounded'))}">`, '٤٨')}
      ${fig(`<img width="32" height="32" src="${uri(iconSvg(st, 'rounded'))}">`, '٣٢')}</div>`;
    await shot(`<html dir="rtl"><head><style>@font-face{font-family:K;src:url(${FONT})}</style></head><body style="margin:0;background:#1c2027;padding:10px 20px">
      ${row('light', 'أ) لوح عاجي وعلامة كحلية (كالأصل) — المقترح')}${row('dark', 'ب) كحلي وعلامة عاجية')}</body></html>`, 1100, 640, path.join(prev, 'أيقونة-مواقيت.png'));
    // مشغّل تلفاز داكن: كيف تبدو الأيقونة بين تطبيقات أخرى
    await shot(`<html dir="rtl"><head><style>@font-face{font-family:K;src:url(${FONT})}</style></head><body style="margin:0;background:#0e1116;padding:30px;font:15px K,sans-serif;color:#ccc">
      <div style="display:flex;gap:40px;justify-content:center;align-items:center">
      <div style="text-align:center"><iframe style="border:0;width:320px;height:180px;border-radius:10px" srcdoc='${banner('light').replace(/'/g, '&#39;')}'></iframe><div>بطاقة التلفاز (أ)</div></div>
      <div style="text-align:center"><iframe style="border:0;width:320px;height:180px;border-radius:10px" srcdoc='${banner('dark').replace(/'/g, '&#39;')}'></iframe><div>بطاقة التلفاز (ب)</div></div></div>
      <div style="display:flex;gap:28px;justify-content:center;margin-top:30px">${['#2a9d8f', '#e76f51', '#264653', '#e9c46a'].map(c => `<div style="width:96px;height:96px;border-radius:22px;background:${c};opacity:.85"></div>`).join('')}
      <img width="96" height="96" src="${uri(iconSvg('light', 'rounded'))}"><img width="96" height="96" src="${uri(iconSvg('dark', 'rounded'))}"></div>
      <div style="text-align:center;margin-top:10px">بين أيقونات أخرى على خلفية داكنة: (أ) ثم (ب) في الآخر</div></body></html>`, 1100, 420, path.join(prev, 'بطاقة-التلفاز-والمشغل.png'));
    fs.copyFileSync(path.join(RES, 'drawable-land-xhdpi/splash.png'), path.join(prev, 'شاشة-البداية-أفقي.png'));
    fs.copyFileSync(path.join(RES, 'drawable-port-xhdpi/splash.png'), path.join(prev, 'شاشة-البداية-عمودي.png'));
  }
  await b.close();
  console.log('كُتبت الأيقونات (' + STYLE + ')');
})();
