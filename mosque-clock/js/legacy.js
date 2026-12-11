/*
 * الإصدار ١٧٫٢: طبقة توافق لمحرّكات العرض القديمة (Android System WebView 66 إلى 104 في صناديق التلفاز).
 * لا تعمل إلا إن نقص المحرّك شيئاً مما يلي، وفي المحرّكات الحديثة تخرج من أول سطر:
 *   - inset و inset-inline و margin-inline وأخواتها (المنطقية)  ← تُحوّل إلى top/right/bottom/left
 *   - min() و max() و clamp()                                   ← تُحسب بالبكسل وتوضع في متغيّرات CSS
 *   - container-type ووحدات cqw/cqh                               ← contain: size ومتغيّرات تُحسب لكل حاوية
 *   - aspect-ratio                                                ← يُحسب الارتفاع (أو العرض) بالجافاسكربت
 *   - gap في flex                                                 ← هوامش على العناصر
 * تُقرأ ملفات التنسيق نفسها، وتُكتب نسخة محوّلة في <style> مكانها، ثم تُعاد الحسابات عند تغيّر المقاس أو الصفحة.
 * تُحمّل في آخر <head> بعد روابط التنسيق.
 */
(function (W, D) {
  "use strict";
  var DE = D.documentElement;
  function sup(p, v) { try { return !!(W.CSS && CSS.supports(p, v)); } catch (e) { return false; } }
  function flexGapOk() {
    try {
      var f = D.createElement("div");
      f.style.cssText = "display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden";
      f.appendChild(D.createElement("div")); f.appendChild(D.createElement("div"));
      DE.appendChild(f); var ok = f.scrollHeight === 1; DE.removeChild(f); return ok;
    } catch (e) { return true; }
  }
  var NEED = {
    math: !sup("width", "min(1px, 2px)"),
    cq: !sup("width", "1cqw"),
    inset: !sup("inset", "0"),
    logical: !sup("margin-inline-start", "0"),
    ar: !sup("aspect-ratio", "1"),
    gap: !flexGapOk()
  };
  var on = W.location.search.indexOf("legacy=1") >= 0; // للتجربة على محرّك حديث
  if (W.location.search.indexOf("legacy=0") >= 0) return; // لمقارنة المحرّك القديم بلا طبقة التوافق
  if (!on && !(NEED.math || NEED.cq || NEED.inset || NEED.logical || NEED.ar || NEED.gap)) return;
  if (on) NEED = { math: true, cq: true, inset: true, logical: true, ar: true, gap: true };
  DE.classList.add("legacy-engine");

  var RTL = (DE.getAttribute("dir") || "rtl").toLowerCase() !== "ltr";
  var EXPR = [];          // تعابير min/max/clamp: { src, cq }
  var SEL = { ar: [], ct: [], gap: [], fr: [] };

  // ---------- أدوات النص ----------
  function closeParen(s, i) { // i عند "(" ، يعيد موضع ")" المقابل
    for (var n = 0; i < s.length; i++) { var c = s[i]; if (c === "(") n++; else if (c === ")" && --n === 0) return i; }
    return -1;
  }
  function splitTop(s, sep) { // يقسم على الفاصلة أو المسافة خارج الأقواس
    var out = [], n = 0, cur = "";
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (c === "(") n++; else if (c === ")") n--;
      if (n === 0 && (sep === " " ? /\s/.test(c) : c === sep)) { if (cur.trim() || sep !== " ") out.push(cur.trim()); cur = ""; continue; }
      cur += c;
    }
    if (cur.trim() || (sep !== " " && out.length)) out.push(cur.trim());
    return out;
  }

  // ---------- حاسب تعابير calc/min/max/clamp ----------
  // يعيد { v: رقم (px أو بلا وحدة), u: true إن كانت فيه وحدة طول } أو null إن تعذّر (نسبة مئوية مثلاً)
  function evalExpr(src, ctx) {
    var s = src, i = 0;
    function ws() { while (i < s.length && /\s/.test(s[i])) i++; }
    function sum() {
      var a = prod(); if (!a) return null;
      for (;;) {
        ws(); var c = s[i];
        if (c !== "+" && c !== "-") return a;
        i++; var b = prod(); if (!b) return null;
        a = { v: c === "+" ? a.v + b.v : a.v - b.v, u: a.u || b.u };
      }
    }
    function prod() {
      var a = unary(); if (!a) return null;
      for (;;) {
        ws(); var c = s[i];
        if (c !== "*" && c !== "/") return a;
        i++; var b = unary(); if (!b) return null;
        a = c === "*" ? { v: a.v * b.v, u: a.u || b.u } : { v: a.v / b.v, u: a.u };
      }
    }
    function unary() { ws(); if (s[i] === "-" && !/[\d.]/.test(s[i + 1] || "")) { i++; var a = atom(); return a && { v: -a.v, u: a.u }; } return atom(); }
    function args(end) { return splitTop(s.slice(i, end), ","); }
    function atom() {
      ws();
      if (s[i] === "(") { var e = closeParen(s, i), r = evalExpr(s.slice(i + 1, e), ctx); i = e + 1; return r; }
      var m = /^([a-z-]+)\(/i.exec(s.slice(i));
      if (m) {
        var name = m[1].toLowerCase(), st = i + m[0].length - 1, en = closeParen(s, st);
        i = st + 1; var list = args(en); i = en + 1;
        if (name === "var") {
          var raw = ctx.vars(list[0]);
          if (raw === "" || raw == null) return list.length > 1 ? evalExpr(list.slice(1).join(","), ctx) : null;
          return evalExpr(raw, ctx);
        }
        if (name === "env") return list.length > 1 ? evalExpr(list.slice(1).join(","), ctx) : { v: 0, u: true };
        if (name === "calc") return evalExpr(list.join(","), ctx);
        var vals = [];
        for (var k = 0; k < list.length; k++) { var r2 = evalExpr(list[k], ctx); if (!r2) return null; vals.push(r2); }
        var u = vals.some(function (x) { return x.u; }), nums = vals.map(function (x) { return x.v; });
        if (name === "min") return { v: Math.min.apply(null, nums), u: u };
        if (name === "max") return { v: Math.max.apply(null, nums), u: u };
        if (name === "clamp" && nums.length === 3) return { v: Math.max(nums[0], Math.min(nums[1], nums[2])), u: u };
        return null;
      }
      var n = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)([a-z%]*)/i.exec(s.slice(i));
      if (!n) return null;
      i += n[0].length;
      var x = parseFloat(n[1]), unit = n[2].toLowerCase();
      if (!unit) return { v: x, u: false };
      var f = ctx.unit(unit);
      return f == null ? null : { v: x * f, u: true };
    }
    var r = sum(); ws();
    return r && i >= s.length ? r : null;
  }

  function ctxFor(el, cqw, cqh) {
    var cs = null, vw = W.innerWidth / 100, vh = W.innerHeight / 100;
    function css() { return cs || (cs = getComputedStyle(el)); }
    var root = parseFloat(getComputedStyle(DE).fontSize) || 16;
    return {
      vars: function (name) { return css().getPropertyValue(name.trim()).trim(); },
      unit: function (u) {
        switch (u) {
          case "px": return 1;
          case "vw": return vw; case "vh": case "dvh": case "svh": case "lvh": return vh;
          case "vmin": return Math.min(vw, vh); case "vmax": return Math.max(vw, vh);
          case "cqw": case "cqi": return cqw; case "cqh": case "cqb": return cqh;
          case "cqmin": return Math.min(cqw, cqh); case "cqmax": return Math.max(cqw, cqh);
          case "rem": return root; case "em": return parseFloat(css().fontSize) || root;
          case "pt": return 4 / 3; case "cm": return 96 / 2.54; case "mm": return 96 / 25.4; case "in": return 96;
          default: return null; // % و ch وغيرها: لا تُحسب هنا
        }
      }
    };
  }

  // ---------- تحويل نص التنسيق ----------
  var MATH_RE = /(^|[^\w-])(min|max|clamp)\(/gi;
  function replaceMath(v) {
    var out = "", last = 0, m;
    MATH_RE.lastIndex = 0;
    while ((m = MATH_RE.exec(v))) {
      var st = m.index + m[1].length, open = st + m[2].length, en = closeParen(v, open);
      if (en < 0) break;
      var src = v.slice(st, en + 1);
      if (NEED.math || /cq[a-z]*\b/i.test(src)) {
        var id = EXPR.length;
        EXPR.push({ src: src, cq: /\d(cqw|cqh|cqi|cqb|cqmin|cqmax)\b/i.test(src), fb: fallback(src) });
        out += v.slice(last, st) + "var(--lgx" + id + ")";
        last = en + 1;
      }
      MATH_RE.lastIndex = en + 1;
    }
    return out + v.slice(last);
  }
  function fallback(src) { // إن تعذّر الحساب (نسبة مئوية) نأخذ الطرف الأول، أو الأوسط في clamp
    var open = src.indexOf("("), list = splitTop(src.slice(open + 1, -1), ",");
    var pick = /^clamp/i.test(src) && list.length === 3 ? list[1] : list[0];
    return cqUnits(replaceMath(pick));
  }
  function cqUnits(v) {
    return v.replace(/(-?(?:\d+\.?\d*|\.\d+))(cqw|cqh|cqi|cqb|cqmin|cqmax)\b/gi, function (_, n, u) {
      u = u.toLowerCase(); if (u === "cqi") u = "cqw"; if (u === "cqb") u = "cqh";
      return "calc(" + n + " * var(--lg-" + u + "))";
    });
  }
  function boxSides(v) { // a [b [c [d]]] → [top,right,bottom,left]
    var p = splitTop(v, " ");
    if (p.length === 1) return [p[0], p[0], p[0], p[0]];
    if (p.length === 2) return [p[0], p[1], p[0], p[1]];
    if (p.length === 3) return [p[0], p[1], p[2], p[1]];
    return p.slice(0, 4);
  }
  function pair(v) { var p = splitTop(v, " "); return [p[0], p.length > 1 ? p[1] : p[0]]; }
  var START = RTL ? "right" : "left", END = RTL ? "left" : "right";
  function decl(prop, val, imp) {
    var P = prop.toLowerCase(), o = [], t, k;
    function add(p, v) { o.push(p + ":" + v + imp); }
    if (NEED.inset && P === "inset") { t = boxSides(val); add("top", t[0]); add("right", t[1]); add("bottom", t[2]); add("left", t[3]); }
    else if (NEED.logical && /^(inset|margin|padding)-(inline|block)(-start|-end)?$/.test(P)) {
      k = /^(inset|margin|padding)-(inline|block)(-start|-end)?$/.exec(P);
      var base = k[1] === "inset" ? "" : k[1] + "-", axis = k[2], side = k[3];
      var a = axis === "inline" ? [START, END] : ["top", "bottom"];
      if (!side) { t = pair(val); add(base + a[0], t[0]); add(base + a[1], t[1]); }
      else add(base + (side === "-start" ? a[0] : a[1]), val);
    }
    else if (NEED.logical && /^border-(inline|block)(-start|-end)?(-width|-color|-style)?$/.test(P)) {
      k = /^border-(inline|block)(-start|-end)?(-width|-color|-style)?$/.exec(P);
      var b = k[1] === "inline" ? [START, END] : ["top", "bottom"], suf = k[3] || "";
      if (!k[2]) { add("border-" + b[0] + suf, val); add("border-" + b[1] + suf, val); }
      else add("border-" + (k[2] === "-start" ? b[0] : b[1]) + suf, val);
    }
    else if (NEED.logical && /^border-(start|end)-(start|end)-radius$/.test(P)) {
      k = /^border-(start|end)-(start|end)-radius$/.exec(P);
      add("border-" + (k[1] === "start" ? "top" : "bottom") + "-" + (k[2] === "start" ? START : END) + "-radius", val);
    }
    else if (NEED.ar && P === "aspect-ratio") { add("--lg-ar", val); }
    else if (P === "container-type" || P === "container") {
      var size = /\bsize\b/.test(val) && !/inline-size/.test(val), inl = /inline-size/.test(val);
      if (NEED.cq) { add("--lg-ct", size ? "size" : inl ? "inline" : "none"); add("contain", size ? "size layout style" : inl ? "layout style" : "none"); }
      o.push(prop + ":" + val + imp);
    }
    else if (NEED.gap && (P === "gap" || P === "column-gap" || P === "row-gap" || P === "grid-gap")) { o.push(prop + ":" + val + imp); add("--lg-gap", "1"); }
    else o.push(prop + ":" + val + imp);
    return o;
  }
  function transformBlock(sel, body) {
    var parts = splitTop(body, ";"), out = [], kinds = {};
    for (var i = 0; i < parts.length; i++) {
      var d = parts[i], c = d.indexOf(":");
      if (c < 0) { if (d.trim()) out.push(d); continue; }
      var prop = d.slice(0, c).trim(), val = d.slice(c + 1).trim(), imp = "";
      if (/!important$/i.test(val)) { imp = " !important"; val = val.replace(/\s*!important$/i, ""); }
      if (prop.indexOf("--") !== 0 || /\b(min|max|clamp)\(|cq/.test(val)) val = cqUnits(replaceMath(val));
      var P = prop.toLowerCase();
      if (P === "aspect-ratio") kinds.ar = 1;
      if (P === "container-type" || P === "container") kinds.ct = 1;
      if (P === "gap" || P === "column-gap" || P === "row-gap") kinds.gap = 1;
      if ((P === "grid-template-rows" || P === "grid-template" || P === "grid") && /fr\b/.test(val)) kinds.fr = 1;
      out.push.apply(out, decl(prop, val, imp));
    }
    if (sel) {
      var list = splitTop(sel, ",");
      if (kinds.ar && NEED.ar) SEL.ar.push.apply(SEL.ar, list);
      if (kinds.ct && NEED.cq) SEL.ct.push.apply(SEL.ct, list);
      if (kinds.gap && NEED.gap) SEL.gap.push.apply(SEL.gap, list);
      if (kinds.fr && NEED.gap) SEL.fr.push.apply(SEL.fr, list);
    }
    return out.join(";");
  }
  function transformCss(css, base) {
    css = css.replace(/\/\*[\s\S]*?\*\//g, "");
    if (base) css = css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, function (all, q, u) {
      if (/^(data:|https?:|blob:|#)/i.test(u)) return all;
      try { return "url(\"" + new URL(u, base).href + "\")"; } catch (e) { return all; }
    });
    var out = "", i = 0, n = css.length;
    while (i < n) {
      var ob = css.indexOf("{", i);
      if (ob < 0) { out += css.slice(i); break; }
      var head = css.slice(i, ob), semi = head.lastIndexOf(";");
      if (semi >= 0) { out += head.slice(0, semi + 1); head = head.slice(semi + 1); } // ‎@import/@charset
      var cb = closeBrace(css, ob), inner = css.slice(ob + 1, cb), h = head.trim();
      if (/^@(media|supports|document|layer|container)/i.test(h)) {
        if (!/^@container/i.test(h)) out += head + "{" + transformCss(inner, null) + "}"; // استعلامات الحاوية لا تُدعم: تُترك
      } else if (/^@(keyframes|-webkit-keyframes|font-face|page)/i.test(h)) {
        out += head + "{" + (/^@font-face/i.test(h) ? inner : transformKeyframes(inner)) + "}";
      } else out += head + "{" + transformBlock(h, inner) + "}";
      i = cb + 1;
    }
    return out;
  }
  function transformKeyframes(inner) {
    return inner.replace(/([^{}]+)\{([^{}]*)\}/g, function (_, k, b) { return k + "{" + transformBlock(null, b) + "}"; });
  }
  function closeBrace(s, i) { for (var n = 0; i < s.length; i++) { if (s[i] === "{") n++; else if (s[i] === "}" && --n === 0) return i; } return s.length - 1; }

  // ---------- استبدال أوراق التنسيق ----------
  var css0 = "*{--lg-ar:none;--lg-ct:none;--lg-gap:0}";
  function fixLink(l) {
    if (l.getAttribute("data-lg") || !/stylesheet/i.test(l.rel || "") || !l.href) return;
    l.setAttribute("data-lg", "1");
    var txt = null;
    try { var x = new XMLHttpRequest(); x.open("GET", l.href, false); x.send(); if (x.status === 200 || (x.status === 0 && x.responseText)) txt = x.responseText; } catch (e) {}
    if (txt == null) return;
    var st = D.createElement("style");
    st.setAttribute("data-lg", "1");
    if (l.media) st.media = l.media;
    st.textContent = transformCss(txt, l.href);
    l.parentNode.insertBefore(st, l.nextSibling);
    l.disabled = true; l.media = "not all";
  }
  function fixStyle(s) {
    if (s.getAttribute("data-lg")) return;
    s.setAttribute("data-lg", "1");
    s.textContent = transformCss(s.textContent, location.href);
  }
  function scanSheets(root) {
    var ls = (root || D).querySelectorAll("link[rel~=stylesheet], style");
    for (var i = 0; i < ls.length; i++) { if (ls[i].tagName === "LINK") fixLink(ls[i]); else fixStyle(ls[i]); }
  }
  var base = D.createElement("style"); base.setAttribute("data-lg", "1"); base.textContent = css0;
  (D.head || DE).insertBefore(base, (D.head || DE).firstChild);
  scanSheets();

  // ---------- الحسابات الحيّة ----------
  function q(list) {
    var out = [];
    for (var i = 0; i < list.length; i++) { try { var r = D.querySelectorAll(list[i]); for (var j = 0; j < r.length; j++) if (out.indexOf(r[j]) < 0) out.push(r[j]); } catch (e) {} }
    return out;
  }
  function setVar(el, name, v) { if (el.style.getPropertyValue(name) !== v) el.style.setProperty(name, v); }
  function fmt(r) { return r.u ? (Math.round(r.v * 100) / 100) + "px" : String(Math.round(r.v * 10000) / 10000); }
  function applyExprs(el, cqw, cqh, onlyCq) {
    var ctx = ctxFor(el, cqw, cqh);
    for (var i = 0; i < EXPR.length; i++) {
      var e = EXPR[i]; if (onlyCq && !e.cq) continue;
      var r = evalExpr(e.src, ctx);
      setVar(el, "--lgx" + i, r ? fmt(r) : e.fb);
    }
  }
  var lastCt = [];
  function update() {
    busy = true;
    try {
      var vw = W.innerWidth / 100, vh = W.innerHeight / 100;
      // ١) الجذر: كل التعابير، ووحدات الحاوية = أبعاد الشاشة
      setVar(DE, "--lg-cqw", vw + "px"); setVar(DE, "--lg-cqh", vh + "px");
      setVar(DE, "--lg-cqmin", Math.min(vw, vh) + "px"); setVar(DE, "--lg-cqmax", Math.max(vw, vh) + "px");
      applyExprs(DE, vw, vh, false);
      // ٢) الحاويات (من الأعلى إلى الأسفل)
      if (NEED.cq) {
        var cts = q(SEL.ct).filter(function (el) { return getComputedStyle(el).getPropertyValue("--lg-ct").trim() !== "none"; });
        lastCt.forEach(function (el) { if (cts.indexOf(el) < 0) { el.style.removeProperty("--lg-cqw"); el.style.removeProperty("--lg-cqh"); el.style.removeProperty("--lg-cqmin"); el.style.removeProperty("--lg-cqmax"); for (var i = 0; i < EXPR.length; i++) if (EXPR[i].cq) el.style.removeProperty("--lgx" + i); } });
        lastCt = cts;
        for (var c = 0; c < cts.length; c++) {
          var el = cts[c], cs = getComputedStyle(el);
          var w = el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
          var h = el.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
          if (cs.getPropertyValue("--lg-ct").trim() === "inline") h = vh * 100;
          var cw = Math.max(0, w) / 100, ch = Math.max(0, h) / 100;
          setVar(el, "--lg-cqw", cw + "px"); setVar(el, "--lg-cqh", ch + "px");
          setVar(el, "--lg-cqmin", Math.min(cw, ch) + "px"); setVar(el, "--lg-cqmax", Math.max(cw, ch) + "px");
          applyExprs(el, cw, ch, true);
        }
      }
      // ٣) نسبة الأبعاد
      if (NEED.ar) q(SEL.ar).forEach(function (el) {
        var cs = getComputedStyle(el), v = cs.getPropertyValue("--lg-ar").trim();
        if (!v || v === "none" || v === "auto" || cs.display === "none") { if (el.getAttribute("data-lg-ar")) { el.style.height = ""; el.style.width = ""; el.removeAttribute("data-lg-ar"); } return; }
        var p = v.replace(/^auto\s*/, "").split("/"), r = parseFloat(p[0]) / (p.length > 1 ? parseFloat(p[1]) : 1);
        if (!(r > 0)) return;
        var mode = el.getAttribute("data-lg-ar");
        if (!mode) { // نقرّر مرة: هل الارتفاع محدد بالتنسيق والعرض لا؟
          var hs = el.style.height, ws0 = el.style.width;
          el.style.height = "auto"; var autoH = el.offsetHeight; el.style.height = hs;
          el.style.width = "auto"; var autoW = el.offsetWidth; el.style.width = ws0;
          var fixedH = Math.abs(el.offsetHeight - autoH) > 1, fixedW = Math.abs(el.offsetWidth - autoW) > 1 || el.offsetWidth > 0 && cs.display !== "inline";
          mode = fixedH && !(Math.abs(el.offsetWidth - autoW) > 1) ? "w" : "h";
          el.setAttribute("data-lg-ar", mode);
        }
        if (mode === "h") { el.style.height = ""; var w2 = el.getBoundingClientRect().width; if (w2 > 0) el.style.height = (w2 / r) + "px"; }
        else { el.style.width = ""; var h2 = el.getBoundingClientRect().height; if (h2 > 0) el.style.width = (h2 * r) + "px"; }
      });
      // ٤) الفراغ بين عناصر flex
      if (NEED.gap) q(SEL.gap).forEach(gapFix);
      // ٥) شبكة بصفوف fr داخل عمود flex: المحرّك القديم يعدّ ارتفاعها غير محدد فتنكمش الصفوف. نثبّت ارتفاعها بعد التمدد.
      if (NEED.gap) q(SEL.fr).forEach(function (el) {
        var mine = el.getAttribute("data-lg-h");
        if (mine) { el.style.height = ""; el.removeAttribute("data-lg-h"); }
        var cs = getComputedStyle(el), par = el.parentElement;
        if (!par || !/grid$/.test(cs.display) || el.style.height) return;
        var ps = getComputedStyle(par);
        if (!/flex$/.test(ps.display) || !/column/.test(ps.flexDirection) || !(parseFloat(cs.flexGrow) > 0)) return;
        var h = el.getBoundingClientRect().height;
        if (h > 0) { el.style.height = h + "px"; el.setAttribute("data-lg-h", "1"); }
      });
    } catch (e) { if (W.console) console.warn("legacy", e); }
    busy = false;
  }
  var GAP_PROPS = ["marginTop", "marginRight", "marginBottom", "marginLeft"];
  function gapFix(el) {
    var cs = getComputedStyle(el), flex = /flex$/.test(cs.display);
    var cg = parseFloat(cs.columnGap) || 0, rg = parseFloat(cs.rowGap) || 0;
    var kids = el.children, dir = cs.flexDirection, rtl = cs.direction === "rtl", first = true;
    var col = /column/.test(dir), rev = /reverse/.test(dir);
    var side = col ? (rev ? "marginBottom" : "marginTop") : ((rtl !== rev) ? "marginRight" : "marginLeft");
    var g = col ? rg : cg;
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i], mine = k.getAttribute("data-lg-gap");
      if (mine) { k.style[mine] = ""; k.removeAttribute("data-lg-gap"); }
      if (!flex || !g) continue;
      var ks = getComputedStyle(k);
      if (ks.display === "none" || ks.position === "absolute" || ks.position === "fixed") continue;
      if (first) { first = false; continue; }
      if (parseFloat(ks[side]) || ks[side] === "auto" || k.style[side]) continue; // للمؤلف هامش خاص: نتركه
      k.style[side] = g + "px"; k.setAttribute("data-lg-gap", side);
    }
  }

  var busy = false, timer = 0, lastRun = 0;
  function schedule(ms) {
    if (timer) return;
    var wait = Math.max(ms || 0, 400 - (Date.now() - lastRun));
    timer = setTimeout(function () { timer = 0; lastRun = Date.now(); update(); }, wait);
  }
  W.ClockLegacy = { update: update, need: NEED, transform: transformCss, exprs: EXPR };
  update();
  D.addEventListener("DOMContentLoaded", function () { scanSheets(); update(); });
  W.addEventListener("load", function () { update(); setTimeout(update, 600); setTimeout(update, 2500); });
  W.addEventListener("resize", function () { schedule(50); });
  if (D.fonts && D.fonts.ready) D.fonts.ready.then(function () { schedule(0); });
  if (W.MutationObserver) {
    new MutationObserver(function (list) {
      if (busy) return;
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (m.type === "attributes") { if (m.attributeName === "style" || m.attributeName === "data-lg-ar" || m.attributeName === "data-lg-gap") continue; schedule(0); return; }
        for (var j = 0; j < m.addedNodes.length; j++) {
          var a = m.addedNodes[j];
          if (a.nodeType !== 1) continue;
          if ((a.tagName === "STYLE" || a.tagName === "LINK") && !a.getAttribute("data-lg")) { a.tagName === "LINK" ? fixLink(a) : fixStyle(a); }
          schedule(0); return;
        }
      }
    }).observe(DE, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden", "data-layout", "data-style", "data-dock", "data-kind", "style"] });
  }
})(window, document);

/*
 * الإصدار ١٧٫٣: رقم الآية داخل زخرفة نهايتها (۝) على المحرّكات القديمة.
 * خط المصحف يرسم «۝٢» شكلاً واحداً والرقم في داخله، لكن محرّك النصوص في WebView القديم (66) لا يجمعهما،
 * فتظهر الزخرفة فارغة والرقم بجانبها. نقيس ذلك مرة: إن كان «۝١٢٣» أعرض كثيراً من «۝» وحدها فالجمع لا يعمل،
 * فنفصل الرقم في عنصر ونضعه فوق مركز الزخرفة. في المحرّكات التي تجمعهما لا يتغير شيء.
 */
(function (W, D) {
  "use strict";
  var RE = /۝([٠-٩۰-۹0-9]+)/g, on = false, busy = false;
  function width(t) {
    var s = D.createElement("span");
    s.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;font:40px QuranFont;top:-999px";
    s.textContent = t; D.body.appendChild(s);
    var w = s.getBoundingClientRect().width; D.body.removeChild(s); return w;
  }
  function broken() {
    var force = W.location.search.match(/[?&]ayahsplit=([01])/);
    if (force) return force[1] === "1";
    var a = width("۝"), b = width("۝١٢٣");
    return a > 0 && b > a * 1.25;
  }
  function wrap(node) {
    var t = node.nodeValue; RE.lastIndex = 0;
    if (t.indexOf("۝") < 0 || !RE.test(t)) return;
    var p = node.parentNode; if (!p || (p.className && /\bam-[xn]\b/.test(p.className))) return;
    var f = D.createDocumentFragment(), last = 0, m; RE.lastIndex = 0;
    while ((m = RE.exec(t))) {
      if (m.index > last) f.appendChild(D.createTextNode(t.slice(last, m.index)));
      var x = D.createElement("span"); x.className = "am-x"; x.appendChild(D.createTextNode("۝"));
      var n = D.createElement("span"); n.className = "am-n am-n" + Math.min(3, m[1].length); n.textContent = m[1];
      x.appendChild(n); f.appendChild(x); last = m.index + m[0].length;
    }
    if (last < t.length) f.appendChild(D.createTextNode(t.slice(last)));
    p.replaceChild(f, node);
  }
  function scan(root) {
    if (!root) return;
    if (root.nodeType === 3) { wrap(root); return; }
    if (root.nodeType !== 1 || /^(SCRIPT|STYLE|TEXTAREA|INPUT|TITLE)$/.test(root.tagName) || root.isContentEditable) return;
    if ((root.textContent || "").indexOf("۝") < 0) return;
    var w = D.createTreeWalker(root, 4, null, false), list = [], n;
    while ((n = w.nextNode())) if (n.nodeValue.indexOf("۝") >= 0) list.push(n);
    list.forEach(function (x) { var p = x.parentNode; if (p && !/^(SCRIPT|STYLE|TEXTAREA)$/.test(p.tagName)) wrap(x); });
  }
  function start() {
    if (on || !D.body) return; on = true;
    D.documentElement.classList.add("ayah-split");
    var st = D.createElement("style");
    st.textContent = ".am-x{position:relative;display:inline-block;text-indent:0;white-space:nowrap;line-height:normal;vertical-align:baseline}" +
      ".am-x .am-n{position:absolute;left:0;right:0;top:58%;display:block;text-align:center;font-size:.68em;line-height:1;margin-top:-.25em;letter-spacing:0}" +
      ".am-x .am-n2{font-size:.56em;margin-top:-.25em}.am-x .am-n3{font-size:.42em;margin-top:-.25em}";
    D.head.appendChild(st);
    busy = true; scan(D.body); busy = false;
    new MutationObserver(function (list) {
      if (busy) return; busy = true;
      try {
        for (var i = 0; i < list.length; i++) {
          var m = list[i];
          if (m.type === "characterData") scan(m.target);
          else for (var j = 0; j < m.addedNodes.length; j++) scan(m.addedNodes[j]);
        }
      } catch (e) {}
      busy = false;
    }).observe(D.body, { childList: true, subtree: true, characterData: true });
  }
  function check() {
    try { if (broken()) start(); } catch (e) {}
  }
  function go() {
    if (D.fonts && D.fonts.load) D.fonts.load("40px QuranFont", "۝١").then(check, check); else setTimeout(check, 1500);
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", go); else go();
})(window, document);
