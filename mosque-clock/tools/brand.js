// الإصدار ١٦٫٥: شعار «مواقيت» مرسوماً بالمتجهات من الصورة التي أرسلها صاحب المسجد.
// العلامة: قبة بصلية بهلال، في داخلها ميناء ساعة بتدريج ذهبي وعقربين، ومئذنة بهلال على يمينها.
// علامة() ترسم العلامة وحدها داخل مربع 512، بألوان قابلة للتبديل (للخلفية الفاتحة أو الداكنة).
const NAVY = '#2f3a6b', GOLD = '#c8955c', CREAM = '#f6f1e7';
const THEMES = {
  light: { line: NAVY, gold: GOLD, fillIn: 'none' },        // الأصل: كحلي وذهبي على خلفية فاتحة
  dark: { line: '#f3ecdc', gold: '#e6b874', fillIn: 'none' }, // للخلفيات الداكنة: عاجي وذهبي فاتح
  css: { line: 'currentColor', gold: 'var(--brand-gold,#c8955c)' } // داخل الصفحات: يأخذ لون النص
};

function crescent(cx, cy, r, color) {
  // هلال مفتوح لأعلى قليلاً كما في الشعار
  return `<path d="M${cx - r * .2} ${cy - r} a${r} ${r} 0 1 0 ${r * 1.15} ${r * 1.55} a${r * .78} ${r * .78} 0 1 1 ${-r * 1.15} ${-r * 1.55} Z" fill="${color}"/>`;
}

function mark(theme) {
  const t = THEMES[theme] || THEMES.light, L = t.line, G = t.gold;
  // في الصفحات يُكتب الذهبي في style لأن var() لا تصلح في سمات SVG على كل المتصفحات
  const gs = k => theme === 'css' ? `style="${k}:${G}"` : `${k}="${G}"`;
  const cx = 222, cy = 352;              // مركز الساعة على قاعدة القبة
  const P = (a, r) => [cx + r * Math.cos(a * Math.PI / 180), cy - r * Math.sin(a * Math.PI / 180)].map(v => +v.toFixed(1));
  let ticks = '';
  for (let a = 15; a <= 165; a += 25) {
    const big = a === 90, a1 = P(a, 106), a2 = P(a, big ? 128 : 122);
    ticks += `<line x1="${a1[0]}" y1="${a1[1]}" x2="${a2[0]}" y2="${a2[1]}" ${gs('stroke')} stroke-width="${big ? 9 : 7}" stroke-linecap="round"/>`;
  }
  const ar = P(180, 98), ar2 = P(0, 98);
  // العقربان: الطويل للأعلى (دقائق)، والقصير لأعلى اليسار (ساعات)
  const hand = (ang, len, w) => {
    const tip = P(ang, len), l = P(ang + 90, w), r = P(ang - 90, w), back = P(ang + 180, 14);
    return `<path d="M${l[0]} ${l[1]} L${tip[0]} ${tip[1]} L${r[0]} ${r[1]} L${back[0]} ${back[1]} Z" ${gs('fill')}/>`;
  };
  return `
  <g fill="none" stroke="${L}" stroke-width="22" stroke-linejoin="round" stroke-linecap="round">
    <path d="M86 404 V340 C86 262 140 214 186 190 C204 180 216 168 222 150 C228 168 240 180 258 190 C304 214 358 262 358 340 V404"/>
    <line x1="222" y1="150" x2="222" y2="118"/>
    <path d="M62 418 H454" stroke-width="18"/>
  </g>
  ${crescent(222, 92, 24, L)}
  <path d="M${ar[0]} ${ar[1]} A98 98 0 0 1 ${ar2[0]} ${ar2[1]}" fill="none" ${gs('stroke')} stroke-width="8"/>
  ${ticks}
  ${hand(90, 112, 9)}${hand(142, 78, 9)}
  <circle cx="${cx}" cy="${cy}" r="13" fill="${L}"/>
  <g fill="${L}">
    <path d="M390 404 V196 H432 V404 Z"/>
    <path d="M378 196 V176 H444 V196 Z"/>
    <path d="M384 240 V226 H438 V240 Z"/>
    <path d="M384 176 V160 Q384 128 411 112 Q438 128 438 160 V176 Z"/>
    <rect x="409" y="88" width="4" height="26"/>
  </g>
  ${crescent(411, 70, 15, L)}
  <rect x="403" y="252" width="16" height="132" rx="3" ${gs('fill')}/>
  <rect x="401" y="203" width="7" height="17" rx="2" ${gs('fill')}/><rect x="414" y="203" width="7" height="17" rx="2" ${gs('fill')}/>`;
}

// العلامة لتضمينها داخل صفحة HTML: تأخذ لون النص، والذهبي من --brand-gold
const inline = cls => `<svg class="${cls}" viewBox="48 26 420 420" aria-hidden="true">${mark('css').replace(/\n\s*/g, '')}</svg>`;

module.exports = { mark, inline, NAVY, GOLD, CREAM, THEMES };
