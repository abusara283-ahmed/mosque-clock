// الإصدار ١٦٫٤: أيقونة «قوس السماء» — قوس مسار الشمس بمحطات الصلوات، والشمس المتوهجة، ومسجد تحت القوس، بألوان شاشة الساعة.
// يكتب: أيقونات أندرويد (العادية والدائرية والمتكيفة) وبطاقة التلفاز، وأيقونات التطبيق على الويب (icons/).
// الاستعمال: PW=<playwright-core> node tools/make-icons.js [مجلد-المعاينة]
const pw = require(process.env.PW || 'playwright-core'), fs = require('fs'), path = require('path');
const WEB = path.join(__dirname, '..'), RES = path.join(WEB, '..', 'android/app/src/main/res');
const prev = process.argv[2];

const SKY_TOP = '#1d3a6e', SKY_BOT = '#0b1530', GOLD = '#ecc46f', SUN = '#ffd36e', SUN_CORE = '#fff4cf', MIST = '#c9d2e6';
const defs = `<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SKY_TOP}"/><stop offset=".72" stop-color="${SKY_BOT}"/><stop offset="1" stop-color="#050912"/></linearGradient>
  <radialGradient id="glow"><stop offset="0" stop-color="${SUN}" stop-opacity=".75"/><stop offset=".45" stop-color="${SUN}" stop-opacity=".28"/><stop offset="1" stop-color="${SUN}" stop-opacity="0"/></radialGradient>
</defs>`;
const pt = (deg, r = 180) => [256 + r * Math.cos(deg * Math.PI / 180), 360 - r * Math.sin(deg * Math.PI / 180)].map(v => +v.toFixed(1));
const sun = pt(52);
const stars = [[70, 70, 3], [150, 40, 2.2], [420, 60, 2.6], [470, 150, 2], [40, 190, 2], [300, 52, 1.8], [205, 105, 1.6]]
  .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#eef2ff" opacity=".7"/>`).join('');
// الرسم (بلا خلفية) داخل مربع 512
const art = `
  <line x1="40" y1="360" x2="472" y2="360" stroke="${MIST}" stroke-opacity=".45" stroke-width="5" stroke-linecap="round"/>
  <path d="M76 360 A180 180 0 0 1 436 360" fill="none" stroke="${MIST}" stroke-opacity=".6" stroke-width="7" stroke-dasharray="1 17" stroke-linecap="round"/>
  <path d="M436 360 A180 180 0 0 0 ${sun[0]} ${sun[1]}" fill="none" stroke="${GOLD}" stroke-width="10" stroke-linecap="round"/>
  ${[0, 118, 152, 180].map(d => { const p = pt(d); return `<circle cx="${p[0]}" cy="${p[1]}" r="10" fill="${SKY_BOT}" stroke="${GOLD}" stroke-width="6"/>`; }).join('')}
  <circle cx="${sun[0]}" cy="${sun[1]}" r="78" fill="url(#glow)"/>
  <circle cx="${sun[0]}" cy="${sun[1]}" r="27" fill="${SUN_CORE}" stroke="${SUN}" stroke-width="6"/>
  <g fill="${GOLD}">
    <path d="M204 352 V318 Q204 262 256 246 Q308 262 308 318 V352 Z"/>
    <path d="M253 246 V222 h6 V246 Z"/>
    <path d="M256 196 a13 13 0 1 0 9 22 a10 10 0 1 1 -9 -22 Z"/>
    <path d="M168 352 V280 l9 -22 l9 22 V352 Z"/>
    <path d="M326 352 V280 l9 -22 l9 22 V352 Z"/>
  </g>
  <path d="M240 352 V322 a16 16 0 0 1 32 0 V352 Z" fill="${SKY_BOT}"/>`;
const full = (shape) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}
  ${shape === 'circle' ? '<clipPath id="c"><circle cx="256" cy="256" r="256"/></clipPath>' : '<clipPath id="c"><rect width="512" height="512" rx="' + (shape === 'square' ? 0 : 112) + '"/></clipPath>'}
  <g clip-path="url(#c)"><rect width="512" height="512" fill="url(#sky)"/>${stars}<g transform="translate(256 262) scale(1.12) translate(-256 -278)">${art}</g></g></svg>`;
// المتكيفة: الرسم داخل المنطقة الآمنة (٦٦ من ١٠٨)، والخلفية منفصلة
const fg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}<g transform="translate(256 258) scale(.8) translate(-256 -278)">${art}</g></svg>`;
const bg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}<rect width="512" height="512" fill="url(#sky)"/>${stars}</svg>`;
const banner = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">${defs}<rect width="320" height="180" fill="url(#sky)"/>
  <g transform="translate(160 90) scale(.42) translate(-256 -278)">${art}</g></svg>`;

(async () => {
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage();
  async function png(svg, w, h, file, transparent) {
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(`<html><body style="margin:0;background:${transparent ? 'transparent' : '#000'}">${svg.replace('<svg ', `<svg width="${w}" height="${h}" `)}</body></html>`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await p.screenshot({ path: file, omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } });
  }
  const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [d, k] of Object.entries(dens)) {
    const dir = path.join(RES, 'mipmap-' + d);
    await png(full('rounded'), 48 * k, 48 * k, path.join(dir, 'ic_launcher.png'), true);
    await png(full('circle'), 48 * k, 48 * k, path.join(dir, 'ic_launcher_round.png'), true);
    await png(fg, 108 * k, 108 * k, path.join(dir, 'ic_launcher_foreground.png'), true);
    await png(bg, 108 * k, 108 * k, path.join(dir, 'ic_launcher_background.png'));
  }
  await png(banner, 320, 180, path.join(RES, 'drawable/banner.png'));
  await png(full('rounded'), 192, 192, path.join(WEB, 'icons/icon-192.png'), true);
  await png(full('rounded'), 512, 512, path.join(WEB, 'icons/icon-512.png'), true);
  fs.writeFileSync(path.join(WEB, 'icons/icon.svg'), full('rounded'));
  if (prev) { // معاينة: الأيقونة بأشكال المشغّلات المختلفة وأحجامها
    fs.mkdirSync(prev, { recursive: true });
    const uri = svg => 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
    const cell = (svg, s, lbl) => `<figure style="margin:0 18px;text-align:center;color:#ddd;font:14px sans-serif"><img width="${s}" height="${s}" src="${uri(svg)}"><figcaption>${lbl}</figcaption></figure>`;
    const masked = (r) => `<div style="width:160px;height:160px;border-radius:${r};overflow:hidden;background:url(${uri(fg)}) 0 0/160px 160px,url(${uri(bg)}) 0 0/160px 160px"></div>`;
    await p.setViewportSize({ width: 1200, height: 560 });
    await p.setContent(`<html dir="rtl"><body style="margin:0;background:#2b2f36;padding:30px;font-family:sans-serif">
      <div style="display:flex;align-items:flex-end;justify-content:center">${cell(full('rounded'), 220, 'الأيقونة')}${cell(full('circle'), 160, 'دائرية')}
      <figure style="margin:0 18px;text-align:center;color:#ddd;font:14px sans-serif">${masked('50%')}<figcaption>متكيفة (دائرة)</figcaption></figure>
      <figure style="margin:0 18px;text-align:center;color:#ddd;font:14px sans-serif">${masked('34px')}<figcaption>متكيفة (مربع)</figcaption></figure>
      ${cell(full('rounded'), 48, '٤٨')}</div>
      <div style="display:flex;justify-content:center;margin-top:34px"><img width="480" height="270" src="${uri(banner)}"></div>
      <p style="text-align:center;color:#ddd;font:14px sans-serif">بطاقة Android TV</p></body></html>`);
    await p.screenshot({ path: path.join(prev, 'أيقونة-قوس-السماء.png') });
  }
  await b.close();
  console.log('كُتبت الأيقونات');
})();
