/*
 * «حلقة الذكر» (الإصدار ٧): شاشة قراءة هادئة للأذكار والآية وتفسيرها والفتاوى،
 * والساعة ومواقيت اليوم حاضرة دائماً في «شريط الوقت» (أسفل الشاشة أو أعلاها أو جانبها).
 *
 * الواجهة: ClockReader.show(view, dock)  حيث view = { kind, key, since, ... }  ثم ClockReader.hide()
 * المحتوى يُبنى «إطارات» (بطاقة + صفحة نص + مدة)، ويُحدَّد الإطار الحالي من الثواني المنقضية،
 * فتبقى الشاشة صحيحة حتى لو أُعيد تحميل الصفحة في منتصف الأذكار.
 */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var QR = window.ClockQuran;
  var S = null, cur = null, shownFrame = -1, visible = false, preview = false;
  var KINDS = {
    adhkar: "أذكار بعد الصلاة", ayah: "آية وتفسير", morning: "أذكار الصباح", evening: "أذكار المساء", fatwa: "فتوى",
    kahf: "سورة الكهف • يوم الجمعة", salawat: "الصلاة على النبي ﷺ", dhikr: "ذكر", note: "تفسير"
  };
  var COUNT_WORDS = { 1: "", 2: "مرتان", 3: "ثلاث مرات", 4: "أربع مرات", 7: "سبع مرات", 10: "عشر مرات", 33: "٣٣ مرة", 100: "مئة مرة" };

  function build() {
    if ($("reader")) return;
    var el = document.createElement("div");
    el.id = "reader"; el.className = "reader"; el.hidden = true;
    el.innerHTML =
      '<div class="rd-glow" aria-hidden="true"></div>' +
      '<section class="rd-stage">' +
        '<div class="rd-head"><span class="rd-star" aria-hidden="true">' + star() + '</span><span class="rd-kind" id="rdKind"></span><span class="rd-sub" id="rdSub"></span><span class="rd-mosque" id="rdMosque" hidden></span><span class="rd-date date-pair" id="rdDate"></span></div>' +
        '<div class="rd-body" id="rdBody">' +
          '<div class="rd-card" id="rdCard">' + corners() +
            // الإصدار ١٧٫٥: في «شاشة المحتوى» ينتقل عنوان القسم من الرأس إلى كبسولة داخل الإطار (الزاوية العليا اليمنى)
            '<div class="rd-cap" id="rdCap"><span class="rd-cap-star" aria-hidden="true">' + star() + '</span><span class="rd-cap-kind" id="rdCapKind"></span><span class="rd-cap-sub" id="rdCapSub"></span></div>' +
            '<div class="rd-title" id="rdTitle"></div>' +
            '<div class="rd-basmala" id="rdBasmala" hidden></div>' +
            '<div class="rd-main" id="rdMain"></div>' +
            '<div class="rd-ref" id="rdRef"></div>' +
            '<div class="rd-csrc rd-src" id="rdCSrc"></div>' +
          '</div>' +
          '<div class="rd-panel" id="rdPanel" hidden><div class="rd-plabel" id="rdPLabel"></div><div class="rd-ptext" id="rdPText"></div><div class="rd-psrc rd-src" id="rdPSrc"></div></div>' +
        '</div>' +
        '<div class="rd-foot"><div class="rd-dots" id="rdDots"></div><div class="rd-prog"><i id="rdProg"></i></div></div>' +
      '</section>' +
      '<aside class="dock" id="dock">' +
        '<div class="dk-line" aria-hidden="true"><i id="dkFill"></i><span class="dk-orb" id="dkOrb"></span></div>' +
        '<div class="dk-clock"><div class="dk-time"><span class="num" id="dkHm"></span><span class="dk-sec num" id="dkSec"></span><span class="dk-ap" id="dkAp"></span></div><div class="dk-wil" id="dkWil" hidden></div><div class="dk-date" id="dkDate"></div></div>' +
        '<div class="dk-next"><span class="dk-nl" id="dkNL"></span><b id="dkNN"></b><span class="dk-left num" id="dkNLeft"></span></div>' +
        '<div class="dk-prayers" id="dkPrayers"></div>' +
      '</aside>';
    document.body.appendChild(el);
  }
  function star() {
    return '<svg viewBox="-50 -50 100 100"><path d="M0 -44L12.6 -30.4L31.1 -31.1L30.4 -12.6L44 0L30.4 12.6L31.1 31.1L12.6 30.4L0 44L-12.6 30.4L-31.1 31.1L-30.4 12.6L-44 0L-30.4 -12.6L-31.1 -31.1L-12.6 -30.4Z"/></svg>';
  }
  function corners() { // زخرفة الأركان: نجمة ثمانية وخطّا إطار
    var c = '<svg class="rd-corner" viewBox="0 0 60 60" aria-hidden="true"><path d="M4 56V18Q4 4 18 4H56"/><path d="M12 56V24Q12 12 24 12H56" class="thin"/><g transform="translate(20 20) scale(.16)"><path d="M0 -44L12.6 -30.4L31.1 -31.1L30.4 -12.6L44 0L30.4 12.6L31.1 31.1L12.6 30.4L0 44L-12.6 30.4L-31.1 31.1L-30.4 12.6L-44 0L-30.4 -12.6L-31.1 -31.1L-12.6 -30.4Z" class="st"/></g></svg>';
    return '<div class="rd-corners" aria-hidden="true">' + ["tr", "tl", "br", "bl"].map(function (k) { return '<i class="' + k + '">' + c + "</i>"; }).join("") + "</div>";
  }

  // ——— بناء الإطارات ———
  function adhkarList(kind, pkey) {
    var D = window.CLOCK_ADHKAR || {};
    var src = kind === "adhkar" ? (S.adhkarAfterList && S.adhkarAfterList.length ? S.adhkarAfterList : D.after)
      : kind === "morning" ? (S.adhkarMorningList && S.adhkarMorningList.length ? S.adhkarMorningList : D.morning)
      : (S.adhkarEveningList && S.adhkarEveningList.length ? S.adhkarEveningList : D.evening);
    var list = QR.parseAdhkar(src || []);
    return kind === "adhkar" ? QR.forPrayer(list, pkey || "dhuhr") : list.map(function (d) { d.count = d.n; return d; });
  }
  function countLabel(n) { return n > 1 ? (COUNT_WORDS[n] || QR.arNum(n) + " مرات") : ""; }

  function dhikrFrames(kind, pkey) {
    var out = [];
    adhkarList(kind, pkey).forEach(function (d) {
      var t = QR.dhikrText(d);
      if (!t) return; // آية والمصحف لم يُحمَّل بعد
      var dur = Math.max(14, Math.min(75, QR.readSeconds(t.text, S) + (d.count > 1 ? Math.min(20, d.count) : 0)));
      out.push({ card: { title: t.title, main: t.text, ref: d.src, quran: !!t.quran, basmala: !!t.basmala, count: countLabel(d.count) }, dur: dur });
    });
    return out;
  }

  // الإصدار ١٧٫٧: أول كلمات النص مع «…» (للتذكير بالسؤال فوق الجواب)
  function shortText(t, n) {
    var w = String(t || "").trim().split(/\s+/);
    return w.length <= n ? w.join(" ") : w.slice(0, n).join(" ") + " …";
  }
  // الإصدار ١٧٫٧: هل يضيق إطار السؤال أو الآية عن نصه إن شاركه الجواب أو التفسير الشاشة؟
  // يُقاس النص فعلاً بخط مقروء (قريب من خط الجواب) في عرض الإطار، فإن احتاج أكثر من نحو نصف المساحة يُعرض وحده أولاً.
  function needsSolo(c) {
    var r = $("reader"), main = $("rdMain"), body = r && r.querySelector(".rd-body");
    if (!r || !main || r.hidden) return false;
    var H = body && body.clientHeight, W = main.clientWidth || (body && body.clientWidth * .92);
    if (!H || !W) return false;
    var u = unit(), pr = $("rdProbe");
    if (!pr) { pr = document.createElement("div"); pr.id = "rdProbe"; pr.setAttribute("aria-hidden", "true"); r.appendChild(pr); }
    pr.className = "rd-main rd-probe" + (c.quran ? " quran" : "") + (c.fatwa ? " q-text" : "");
    pr.style.width = W + "px";
    pr.style.fontSize = (c.quran ? 4.4 : 3.9) * u + "px";
    if (c.html) pr.innerHTML = c.main; else pr.textContent = c.main;
    var h = pr.scrollHeight; pr.textContent = "";
    return h > H * (c.quran ? .36 : .3);
  }
  function unit() { var portrait = innerHeight > innerWidth; return portrait ? innerWidth / 100 * 1.25 : innerHeight / 100; }

  function ayahFrames(seed, advance, oneTafsir) {
    var ps = QR.nextPassage(S, seed, advance);
    if (!ps) return [];
    var title = "سورة " + ps.name + " • " + (ps.a1 === ps.a2 ? "الآية " + QR.arNum(ps.a1) : "الآيات " + QR.arNum(ps.a1) + " – " + QR.arNum(ps.a2));
    var main = ps.verses.map(function (v) { return v.text + ' <span class="am">' + QR.ayahMark(v.n) + "</span>"; }).join(" ");
    var card = { title: title, main: main, html: true, quran: true, basmala: ps.a1 === 1 && ps.s !== 1 && ps.s !== 9,
      ref: ps.progress != null ? "الختمة " + QR.arNum(Math.max(1, Math.round(ps.progress * 100))) + "٪" : "", progress: ps.progress };
    var verseLen = ps.verses.reduce(function (a, v) { return a + v.text.length; }, 0);
    var frames = [];
    var taf = S.tafsirShow === false ? [] : ps.tafsirs; // الإصدار ١٧٫٩: «إخفاء التفسير» = الآيات وحدها، وباقي المحتوى كما هو
    if ((oneTafsir || S.tafsirRotate === "alternate") && taf.length > 1) taf = [taf[QR.hash(String(seed)) % taf.length]];
    if (!taf.length) frames.push({ card: card, dur: Math.max(25, Math.round(verseLen / 6)) });
    // الإصدار ١٧٫٧: الآيات الطويلة تُعرض وحدها أولاً بخط كبير، ثم يأتي التفسير مع سطر السورة والآيات فقط
    var solo = taf.length && needsSolo(card), tcard = card;
    if (solo) {
      frames.push({ card: card, dur: Math.max(14, Math.round(verseLen / 7)) });
      tcard = { title: card.title, main: "", html: true, quran: true, compact: true, ref: card.ref, progress: card.progress };
    }
    // الإصدار ١٧٫٣: التفسير الطويل صفحات من ٣٥ إلى ٤٥ كلمة تقريباً (النص نفسه بلا أي تغيير)، ومدة كل صفحة حسب عدد كلماتها
    taf.forEach(function (t) {
      var pages = QR.paginateWords(t.text);
      pages.forEach(function (pg, k) {
        frames.push({ card: tcard, panel: { label: t.name, text: pg, page: pageOf(k, pages.length), src: "" }, dur: QR.readSecondsWords(pg, S) + (frames.length ? 0 : Math.round(verseLen / 12)) });
      });
    });
    return frames;
  }

  function fatwaFrames(f) {
    var pages = QR.paginateWords(f.a), out = [];
    var card = { title: f.title || "", main: f.q, ref: "", label: "السؤال", fatwa: true }, acard = card, qSec = QR.readSecondsWords(f.q, S);
    // الإصدار ١٧٫٧: السؤال الطويل يُعرض وحده أولاً بخط كبير، ثم يأتي الجواب مع سطر مختصر يذكّر بالسؤال
    if (pages.length && needsSolo(card)) {
      out.push({ card: card, dur: Math.max(10, qSec + 3) });
      acard = { title: f.title || "", main: shortText(f.q, 12), ref: "", label: "السؤال", fatwa: true, compact: true };
      qSec = 0;
    }
    pages.forEach(function (pg, k) {
      out.push({ card: acard, panel: { label: "الجواب", text: pg, page: pageOf(k, pages.length), src: k === pages.length - 1 && f.src ? f.src : "", fsrc: f.src || "" }, dur: QR.readSecondsWords(pg, S) + (k ? 0 : Math.max(0, qSec - 4)) });
    });
    return out;
  }
  // الإصدار ١٨: مقطع تفسير من ملف: الوسم عنوانه، والنص الطويل صفحات
  function noteFrames(nt) {
    var pages = QR.paginateWords(String(nt.text || "")), title = nt.tag || "تفسير";
    return pages.map(function (pg, k) {
      return { card: { title: title + (pages.length > 1 ? " • " + pageOf(k, pages.length) : ""), main: pg, ref: "" }, dur: Math.max(12, QR.readSecondsWords(pg, S) + 3) };
    });
  }
  // «١ من ٣» (فارغ إن كانت صفحة واحدة)
  function pageOf(k, n) { return n > 1 ? QR.arNum(k + 1) + " من " + QR.arNum(n) : ""; }

  // ——— الإصدار ١٦٫٩: «شاشة المحتوى» ———
  // سورة الكهف يوم الجمعة: مقاطع متتالية من السورة بلا تفسير، بمؤشر خاص يُكمل من حيث توقف
  function kahfFrames(advance) {
    var ps = QR.kahfPassage && QR.kahfPassage(S, advance);
    if (!ps) return [];
    var main = ps.verses.map(function (v) { return v.text + ' <span class="am">' + QR.ayahMark(v.n) + "</span>"; }).join(" ");
    var len = ps.verses.reduce(function (a, v) { return a + v.text.length; }, 0);
    return [{ card: { title: "سورة الكهف • " + (ps.a1 === ps.a2 ? "الآية " + QR.arNum(ps.a1) : "الآيات " + QR.arNum(ps.a1) + " – " + QR.arNum(ps.a2)), main: main, html: true, quran: true,
      basmala: ps.a1 === 1, ref: "«من قرأ سورة الكهف يوم الجمعة أضاء له من النور ما بين الجمعتين»" }, dur: Math.max(25, Math.min(90, Math.round(len / 5))) }];
  }
  var SALAWAT = [
    { t: "اللهم صلِّ على محمد وعلى آل محمد، كما صليت على إبراهيم وعلى آل إبراهيم، إنك حميد مجيد، اللهم بارك على محمد وعلى آل محمد، كما باركت على إبراهيم وعلى آل إبراهيم، إنك حميد مجيد", r: "الصلاة الإبراهيمية" },
    { t: "إِنَّ اللَّهَ وَمَلَائِكَتَهُ يُصَلُّونَ عَلَى النَّبِيِّ ۚ يَا أَيُّهَا الَّذِينَ آمَنُوا صَلُّوا عَلَيْهِ وَسَلِّمُوا تَسْلِيمًا", r: "سورة الأحزاب • ٥٦", q: true },
    { t: "«إن من أفضل أيامكم يوم الجمعة، فأكثروا عليَّ من الصلاة فيه، فإن صلاتكم معروضة عليَّ»", r: "حديث شريف" },
    { t: "«من صلى عليَّ صلاة واحدة صلى الله عليه بها عشراً»", r: "حديث شريف" },
    { t: "اللهم صلِّ وسلِّم وبارك على سيدنا محمد وعلى آله وصحبه أجمعين", r: "" }
  ];
  function salawatFrames(i) {
    var x = SALAWAT[((i || 0) % SALAWAT.length + SALAWAT.length) % SALAWAT.length];
    return [{ card: { title: "", main: x.t, ref: x.r, quran: !!x.q }, dur: Math.max(16, QR.readSeconds(x.t, S) + 4) }];
  }

  // جلسة: قائمة إطارات تمتد عند الحاجة (الآيات تتوالى، والأذكار تتكرر)
  function session(view) {
    var s = { key: view.key, kind: view.kind, frames: [], total: 0, n: 0, view: view };
    s.more = function () {
      var add = [];
      if (view.once && s.n) return false; // الإصدار ١٦٫٩: مقطع واحد ثم ينتقل العرض لغيره
      if (s.kind === "ayah") { if (!QR.ready() || !QR.tafsirsReady(S.tafsirShow === false ? [] : S.tafsirs)) return false; add = ayahFrames(view.seed + "#" + s.n, !preview && view.advance !== false, view.oneTafsir); }
      else if (s.kind === "fatwa") { if (s.n) return false; add = fatwaFrames(view.fatwa); }
      else if (s.kind === "note") { if (s.n || !view.note) return false; add = noteFrames(view.note); }
      else if (s.kind === "kahf") { if (!QR.ready()) return false; add = kahfFrames(!preview); }
      else if (s.kind === "salawat") { add = salawatFrames(view.idx); }
      else {
        add = dhikrFrames(s.kind, view.p && view.p.key); if (!add.length) return false;
        if (view.chunk) { var o = (view.chunk.i * view.chunk.n) % add.length; add = add.slice(o, o + view.chunk.n); }
      }
      s.n++;
      add.forEach(function (f) { f.start = s.total; s.total += f.dur; s.frames.push(f); });
      return add.length > 0;
    };
    return s;
  }
  function frameAt(s, since) {
    var guard = 0;
    while (since >= s.total && guard++ < 50) { if (!s.more()) break; }
    if (!s.frames.length) return -1;
    if (since >= s.total) { // انتهت (الفتوى) أو تعذّر التمديد: كرّر من البداية
      since = since % s.total;
    }
    for (var i = s.frames.length - 1; i >= 0; i--) if (s.frames[i].start <= since) return i;
    return 0;
  }

  // ——— العرض ———
  // الإصدار ١٧٫٧: بحث ثنائي بين الحدّين (أدق وأقل قياسات من التصغير بخطوات ١٠٪)
  function over(el) { return el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2; }
  function fit(el, maxPx, minPx) {
    el.style.fontSize = maxPx + "px";
    if (maxPx <= minPx || !over(el)) return maxPx;
    var lo = minPx, hi = maxPx;
    for (var n = 0; n < 7; n++) {
      var mid = (lo + hi) / 2; el.style.fontSize = mid + "px";
      if (over(el)) hi = mid; else lo = mid;
    }
    el.style.fontSize = lo + "px";
    return lo;
  }
  // الإصدار ١٧٫٧: توزيع المساحة بين إطار السؤال (أو الآية) وإطار الجواب (أو التفسير) حسب طول النصين:
  // تُجرَّب عدة نسب ويُختار ما يجعل أصغر الخطين أكبر ما يمكن، فلا يصغر السؤال أو الآية عن الجواب أو التفسير.
  // تُحسب النسبة مرة لكل سؤال أو مقطع، وتبقى ثابتة بين صفحات الجواب فلا يقفز الإطار.
  var RATIOS = [.26, .32, .38, .44, .5, .56, .62, .68];
  function layoutPanel(c, u, fresh) {
    var card = $("rdCard"), main = $("rdMain"), pt = $("rdPText");
    var maxM = (c.quran ? 6.8 : 5.6) * u, minM = 2.1 * u, maxP = 5.6 * u, minP = 2.6 * u;
    if (c.compact) {
      card.style.flex = "0 0 auto"; card.style.maxHeight = "";
      main.style.fontSize = 3.2 * u + "px";
      fit(pt, maxP, minP); return;
    }
    function apply(r) { card.style.flex = "0 1 auto"; card.style.maxHeight = (r * 100).toFixed(1) + "%"; }
    var k = c.quran ? 1.05 : .9, r0 = +card.dataset.ratio;
    if (fresh || !r0) {
      var best = null;
      RATIOS.forEach(function (r) {
        apply(r);
        var m = fit(main, maxM, minM), p = fit(pt, maxP, minP), sc = Math.min(m / k, p) + p * .02;
        if (!best || sc > best.s + .01) best = { r: r, s: sc };
      });
      r0 = best.r; card.dataset.ratio = r0;
    }
    apply(r0); fit(main, maxM, minM); fit(pt, maxP, minP);
  }
  // إن فاض النص بعد القياس (تأخر الخط أو تغيّر المقاس) يُصغَّر من حجمه الحالي. فحص رخيص مرة في الثانية
  function refitIfOverflow() {
    ["rdMain", "rdPText"].forEach(function (id) {
      var el = $(id);
      if (!el || el.offsetParent === null) return;
      if (id === "rdMain" && $("rdCard").classList.contains("compact")) return; // ١٧٫٧: السطر المختصر يُقصّ بـ«…» عمداً
      if (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) {
        var cur = parseFloat(el.style.fontSize) || parseFloat(getComputedStyle(el).fontSize) || 24;
        fit(el, cur, Math.min(cur, Math.max(10, innerHeight * .012)));
      }
    });
  }
  function vh(x) { return innerHeight * x / 100; }
  // تكبير النص حتى يملأ المكان المتاح دون أن يفيض
  // الإصدار ١٧٫٣: صفحة الجواب أو التفسير قصيرة (٣٥–٤٥ كلمة) فيكبر خطها حتى يملأ الإطار، ولا يقل عن حدّ أدنى مقروء
  var needRelayout = false;
  function layoutFrame(c, f, fresh) {
    var u = unit(), main = $("rdMain"), card = $("rdCard");
    if (f.panel) layoutPanel(c, u, fresh);
    else {
      card.style.flex = ""; card.style.maxHeight = "";
      fit(main, (c.quran ? 7.4 : 6.4) * u, 2.4 * u);
    }
  }
  // الإصدار ١٧٫٧: الخط يكتمل تحميله أحياناً بعد القياس الأول فيصغر النص ولا يكبر بعدها (الآية الصغيرة في إطار واسع).
  // بعد اكتمال تحميل الخطوط أو تغيّر مقاس الشاشة يُعاد القياس من الحجم الأكبر.
  function markRelayout() { needRelayout = true; }
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", markRelayout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(markRelayout);
  addEventListener("resize", markRelayout);
  // الإصدار ١٧٫١٠: في «شاشة المحتوى»: موضوع المقطع بجانب شارة نوعه في الكبسولة، ومصدره صغيراً أسفل اليسار بلون مميز
  var DHIKR = { adhkar: 1, morning: 1, evening: 1, dhikr: 1, salawat: 1 };
  function topicOn() { return !!S && S.contentTopic !== false && document.body.classList.contains("content-mode"); }
  function frameMeta(kind, f) {
    var c = f.card, p = f.panel;
    var topic = kind === "salawat" ? "" : (c.title || "");
    // المرجع القصير (اسم كتاب أو باب) ينتقل إلى الزاوية؛ أما الشرح الطويل (كفضل سيد الاستغفار) فيبقى في مكانه تحت النص
    var ref = DHIKR[kind] && c.ref && String(c.ref).length <= 40 ? c.ref : "";
    var src = p ? (p.fsrc || p.src || (kind === "ayah" ? p.label : "")) : ref;
    return { topic: topic, src: src, refMoved: !p && !!ref, tafsir: !!p && kind === "ayah" };
  }
  function renderFrame(s, i) {
    var f = s.frames[i], c = f.card, on = topicOn(), meta = on ? frameMeta(s.kind, f) : null;
    $("reader").dataset.kind = s.kind;
    $("reader").classList.toggle("ct-on", on);
    $("rdCard").classList.toggle("t-moved", !!(meta && meta.topic && c.main));
    $("rdCard").classList.toggle("r-moved", !!(meta && meta.refMoved));
    $("rdCSrc").textContent = meta && !f.panel ? meta.src : "";
    var cardKey = c.main + "|" + c.title + (c.compact ? "|c" : ""), fresh = false;
    var main = $("rdMain");
    if (main.dataset.key !== cardKey) {
      main.dataset.key = cardKey; fresh = true;
      $("rdCard").classList.toggle("compact", !!c.compact);
      var t = $("rdTitle");
      t.innerHTML = (c.label ? '<span class="lbl">' + c.label + "</span>" : "") + (c.title ? '<span class="ttl">' + esc(c.title) + "</span>" : "") + (c.count ? '<span class="cnt">' + c.count + "</span>" : "");
      $("rdBasmala").hidden = !c.basmala;
      if (c.basmala) $("rdBasmala").textContent = QR.verse(1, 1);
      main.classList.toggle("quran", !!c.quran);
      main.classList.toggle("q-text", !!c.fatwa);
      if (c.html) main.innerHTML = c.main; else main.textContent = c.main;
      $("rdRef").textContent = c.ref || "";
      $("rdCard").classList.remove("in"); void $("rdCard").offsetWidth; $("rdCard").classList.add("in");
    }
    var p = $("rdPanel");
    p.hidden = !f.panel;
    $("reader").classList.toggle("has-panel", !!f.panel);
    if (f.panel) {
      $("rdPLabel").innerHTML = esc(meta && meta.tafsir ? "التفسير" : f.panel.label) + (f.panel.page ? '<span class="rd-page">' + f.panel.page + "</span>" : "");
      $("rdPText").textContent = f.panel.text;
      $("rdPSrc").textContent = meta ? meta.src : (f.panel.src || "");
      p.classList.remove("in"); void p.offsetWidth; p.classList.add("in");
    }
    layoutFrame(c, f, fresh);
    // نقاط الصفحات للمقطع الحالي
    var same = [], k;
    for (k = 0; k < s.frames.length; k++) if (s.frames[k].card === c) same.push(k);
    $("rdDots").innerHTML = same.length > 1 ? same.map(function (x) { return '<i class="' + (x === i ? "on" : "") + '"></i>'; }).join("") : "";
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]; }); }

  var dockKey = "", dockFitAt = 0;
  // الإصدار ١٧٫٣: وقت الصلاة والإقامة لا يُقصّ في الخانة الضيقة (ساعة من رقمين، ٢٤ ساعة، لغة أخرى): يصغر خطه عند الحاجة فقط
  function dockCells() { return Array.prototype.slice.call(document.querySelectorAll("#dkPrayers .a, #dkPrayers .i")); }
  function fitDock() {
    dockFitAt = Date.now();
    var cells = dockCells();
    cells.forEach(function (el) { el.style.fontSize = ""; });
    cells.forEach(function (el) {
      var w = el.clientWidth;
      if (w > 4 && el.scrollWidth > w + 1) el.style.fontSize = (parseFloat(getComputedStyle(el).fontSize) * Math.max(0.7, (w - 1) / el.scrollWidth)).toFixed(2) + "px";
    });
  }
  function renderDock(d) {
    if (!d) return;
    if ($("dkHm").textContent !== d.hm) $("dkHm").textContent = d.hm;
    $("dkSec").textContent = d.sec; $("dkAp").textContent = d.ap;
    $("dkSec").style.display = d.sec ? "" : "none"; // الإصدار ١٢: الثواني حسب اختيار المستخدم
    // الإصدار ١٢: التاريخان الهجري والميلادي متلازمان في سطر واحد دائماً
    var dk = $("rdDate"); // الإصدار ١٧٫٣: اليوم والتاريخان في رأس الشاشة بجانب عنوان القسم (لا في الشريط السفلي)
    if (d.dateHtml) {
      var fitNow = Date.now() - (+dk.dataset.fit || 0) > 20000; // إعادة القياس دورياً (بعد تحميل الخطوط أو تغيّر الاتجاه)
      if (dk.dataset.k !== d.dateHtml) { dk.dataset.k = d.dateHtml; dk.innerHTML = d.dateHtml; dk.className = "rd-date date-pair"; fitNow = true; }
      if (fitNow) { dk.dataset.fit = Date.now() - (dk.dataset.refit ? 0 : 18000); dk.dataset.refit = dk.dataset.refit ? "1" : "0"; fitDate(dk, 0.6); }
    } else if (dk.textContent !== d.date) dk.textContent = d.date;
    $("dkNL").textContent = d.nextLabel; $("dkNN").textContent = d.nextName; $("dkNLeft").textContent = d.nextLeft;
    var k = d.prayers.map(function (p) { return p.name + p.adhan + p.iq + p.cls; }).join("|");
    if (k !== dockKey) {
      dockKey = k;
      $("dkPrayers").innerHTML = d.prayers.map(function (p) {
        return '<div class="dk-p ' + p.cls + '"><span class="n">' + p.name + '</span><span class="a num">' + ap(p.adhan) + "</span>" + (p.iq ? '<span class="i num"><em>إقامة </em>' + ap(p.iq) + "</span>" : '<span class="i"></span>') + "</div>";
      }).join("");
      fitDock();
    } else if (Date.now() - dockFitAt > 30000) fitDock(); // بعد اكتمال الخط أو تغيّر المقاس
    $("dkFill").style.width = (d.day * 100).toFixed(2) + "%";
    $("dkOrb").style.right = (d.day * 100).toFixed(2) + "%";
    $("dkOrb").classList.toggle("moon", !!d.night);
  }

  // الإصدار ١٧٫٣: «ص/م» أصغر من الأرقام كي يتسع الوقت بخط أكبر (العربية فقط؛ غيرها يبقى كما هو)
  function ap(t) { t = esc(t); var m = /^(.*\d) ([^\d\s\u2066-\u2069]+)$/.exec(t); return m ? m[1] + " <small>" + m[2] + "</small>" : t; }
  // الإصدار ١٧٫٣: مظهر شاشة القراءة: داكن (الافتراضي) أو فاتح عاجي أو تلقائي (فاتح نهاراً). الشريط السفلي يبقى داكناً
  function lookFor(dock) {
    var v = S && S.readerLook;
    if (v === "light") return "light";
    if (v === "auto") return dock && dock.night ? "dark" : "light";
    return "dark";
  }
  // الإصدار ١٧٫٤: في «شاشة المحتوى» وحدها: اسم المسجد في وسط الرأس، واسم الولاية تحت الساعة في الشريط.
  // كلاهما سطر واحد: يصغر الخط إن طال، ولا يتداخل مع العنوان والتاريخ ولا مع الثواني ومربع الإقامة؛ وإن لم يتسع حتى بعد التصغير يُخفى.
  var namesKey = "", namesFitAt = 0, namesN = 0;
  function clean(v) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim(); }
  function rectOf(el) { return el && !el.hidden && el.offsetWidth ? el.getBoundingClientRect() : null; }
  function hits(a, b) { return !!(a && b) && a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1; }
  function shrinkToFit(el, min) { // يصغّر الخط حتى يتسع النص في عرضه (بضع خطوات تكفي لأن الحشو لا يصغر مع الخط)
    var base = parseFloat(getComputedStyle(el).fontSize) || 16, s = 1;
    for (var n = 0; n < 6 && el.clientWidth > 4 && el.scrollWidth > el.clientWidth + 1 && s > min; n++) {
      s = Math.max(min, s * (el.clientWidth - 1) / el.scrollWidth * (n ? 0.97 : 1));
      el.style.fontSize = (base * s).toFixed(2) + "px";
    }
  }
  // الإصدار ١٧٫٥: رأس «شاشة المحتوى» سطر واحد: اسم المسجد يميناً، واليوم والتاريخان من الوسط إلى اليسار.
  // يصغر خط الاسم إن طال (حتى ٥٥٪) ثم التاريخ (حتى ٧٠٪). في العمودي إن لم يتسعا معاً ينتقل التاريخ إلى سطر ثانٍ.
  // يصغّر سطر التاريخ حتى يتسع (الحشو الجانبي لا يصغر مع الخط، فتكفي بضع خطوات بعد التقدير الأول)
  function fitDate(d, min) {
    if (window.ClockQuiet) ClockQuiet.fitLine(d, min);
    var base = parseFloat(d.style.fontSize) || parseFloat(getComputedStyle(d).fontSize) || 16, full = base;
    d.style.fontSize = ""; full = parseFloat(getComputedStyle(d).fontSize) || base; d.style.fontSize = base + "px";
    for (var n = 0; n < 6 && d.clientWidth > 4 && d.scrollWidth > d.clientWidth + 1 && base > full * min; n++) {
      base = Math.max(full * min, base * 0.96); d.style.fontSize = base.toFixed(2) + "px";
    }
  }
  function fitMosque(el) {
    var head = el.parentNode, d = $("rdDate"), portrait = document.body.classList.contains("portrait");
    head.classList.remove("rd-wrap");
    el.style.fontSize = ""; el.style.maxWidth = ""; el.style.visibility = ""; el.style.left = "";
    d.style.fontSize = "";
    var cs = getComputedStyle(head), w = head.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    var gap = parseFloat(cs.columnGap || cs.gap) || 0;
    // كلٌّ في نصفه. العمودي: إن احتاج أحدهما تصغيراً أكثر من ٢٠٪ فالسطران أوضح من بعيد.
    // الأفقي يبقى سطراً واحداً، إلا إن لم يتسع حتى بأقصى تصغير (شاشة ضيقة مع الشريط الجانبي)
    // الإصدار ١٨٫٢: الأفقي مع «سطر التاريخ»: لا انكسار أبداً. الاسم يميناً، واليوم والتاريخان في سطر واحد يساراً بمحاذاته، ويصغر كلاهما حتى يتسعا
    if (!portrait && document.body.classList.contains("date-line")) { shrinkToFit(el, 0.42); fitDate(d, 0.45); return; }
    var half = w / 2 - gap, dw = d.clientWidth || half, kM = portrait ? 0.8 : 0.55, kD = portrait ? 0.8 : 0.62;
    if (el.scrollWidth * kM > half || d.scrollWidth * kD > dw) {
      head.classList.add("rd-wrap"); shrinkToFit(el, 0.5); fitDate(d, 0.6); return;
    }
    shrinkToFit(el, 0.55);
    fitDate(d, portrait ? 0.7 : 0.62);
  }
  function fitWilaya(el) {
    el.style.fontSize = ""; el.style.visibility = "";
    var base = parseFloat(getComputedStyle(el).fontSize) || 16, scale = 1;
    var others = [$("dkHm"), $("dkSec"), $("dkAp"), document.querySelector("#dock .dk-next"), $("dkPrayers")];
    function clash() {
      var r = el.getBoundingClientRect();
      if (el.scrollWidth > el.clientWidth + 1) return true;
      return others.some(function (o) { return o && o.offsetWidth && hits(r, o.getBoundingClientRect()); });
    }
    while (clash() && scale > 0.6) { scale -= 0.1; el.style.fontSize = (base * scale).toFixed(2) + "px"; }
    if (clash()) el.style.visibility = "hidden"; // في أقصى حجم للساعة أو مع الثواني الكبيرة: يُخفى بدل أن يغطي شيئاً
  }
  function renderNames() {
    var on = document.body.classList.contains("content-mode");
    var m = on && S.contentMosqueOn !== false ? clean(S.contentMosqueName || S.mosqueName) : "";
    var w = on && S.contentWilayaOn !== false ? clean(S.contentWilaya || S.cityName) : "";
    var em = $("rdMosque"), ew = $("dkWil"), r = $("reader");
    if (em.textContent !== m) em.textContent = m;
    if (ew.textContent !== w) ew.textContent = w;
    em.hidden = !m; ew.hidden = !w;
    r.classList.toggle("has-wil", !!w); r.classList.toggle("has-mosque", !!m);
    var k = [m, w, $("rdKind").textContent, $("rdSub").textContent, $("rdDate").textContent, $("dkSec").textContent ? 1 : 0, $("dkAp").textContent, innerWidth, innerHeight, r.dataset.dock].join("|");
    // يُعاد القياس عند أي تغيّر، وبعد ثانيتين ثم خمس (اكتمال تحميل الخطوط)، ثم كل ٢٠ ثانية
    if (k !== namesKey) namesN = 0;
    if (k === namesKey && Date.now() - namesFitAt < (namesN < 3 ? 2500 : 20000)) return;
    namesKey = k; namesFitAt = Date.now(); namesN++;
    if (m) fitMosque(em);
    if (w) fitWilaya(ew);
  }
  function show(view, dock) {
    build();
    var r = $("reader");
    if (!visible) { r.hidden = false; visible = true; document.body.classList.add("reading"); r.classList.remove("enter"); void r.offsetWidth; r.classList.add("enter"); }
    r.dataset.dock = (S.dockPos === "top" || S.dockPos === "side") ? S.dockPos : "bottom";
    var look = lookFor(dock);
    if (r.dataset.look !== look) r.dataset.look = look;
    renderDock(dock);
    if (!cur || cur.key !== view.key) { cur = session(view); shownFrame = -1; $("rdMain").dataset.key = ""; }
    var i = frameAt(cur, view.since);
    $("rdKind").textContent = view.label || (view.kind === "ayah" && S.tafsirShow === false ? "آيات من الذكر الحكيم" : KINDS[view.kind]) || "";
    $("rdSub").textContent = view.sub || "";
    var ck = $("rdKind").textContent, cs = $("rdSub").textContent;
    var fr0 = i >= 0 && cur.frames[i], tp = fr0 && topicOn() ? frameMeta(cur.kind, fr0).topic : "";
    if (tp) cs = tp;
    $("rdCap").dataset.kind = topicOn() ? view.kind : "";
    if ($("rdCapKind").textContent !== ck) $("rdCapKind").textContent = ck;
    if ($("rdCapSub").textContent !== cs) $("rdCapSub").textContent = cs;
    $("rdCap").classList.toggle("empty", !ck && !cs);
    renderNames();
    if (i < 0) { $("rdMain").textContent = "…"; return; }
    if (i !== shownFrame) { shownFrame = i; needRelayout = false; renderFrame(cur, i); }
    else if (needRelayout) { needRelayout = false; var fr = cur.frames[i]; layoutFrame(fr.card, fr, true); }
    else refitIfOverflow(); // الإصدار ١٦٫٢: الخط قد يكتمل تحميله بعد القياس الأول فيفيض النص ويُقصّ
    var f = cur.frames[i], pos = view.since % Math.max(1, cur.total);
    var into = view.since >= cur.total ? pos - f.start : view.since - f.start;
    $("rdProg").style.width = Math.max(0, Math.min(100, 100 - into / f.dur * 100)).toFixed(1) + "%";
  }
  function hide() {
    if (!visible) return;
    $("reader").hidden = true; visible = false; document.body.classList.remove("reading");
    if (cur && cur.kind !== "ayah") cur = null; // الآية تبقى حتى لا يتقدم مؤشر الختمة مرتين إن عادت الجلسة نفسها
  }
  function fatwaDuration(f) { build(); var r = $("reader"), was = r.hidden; r.hidden = false; var fr = fatwaFrames(f); r.hidden = was; return fr.reduce(function (a, x) { return a + x.dur; }, 0); }

  window.ClockReader = {
    setSettings: function (s, opt) { S = s; preview = !!(opt && opt.preview); cur = null; shownFrame = -1; dockKey = ""; namesKey = ""; },
    show: show, hide: hide, fatwaDuration: fatwaDuration, visible: function () { return visible; },
    // الإصدار ١٦٫٩: مدة الجلسة المعروضة (٠ إن لم تُبنَ بعد) لتنتقل «شاشة المحتوى» إلى المقطع التالي
    total: function (key) { return cur && cur.key === key ? cur.total : 0; }
  };
})();
