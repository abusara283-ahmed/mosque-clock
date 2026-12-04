/* الإصدار ١٦٫٦: إطارات بطاقات الصلاة مستوحاة من العمارة والزخرفة الإسلامية.
   - البطاقة العالية (قوس السماء): محراب بعقد مدبّب، وفي رأسه نجمة ثمانية كالشُّرفة، وخط داخلي موازٍ.
   - الصف العريض (المقسوم): خرطوشة بطرفين مدبّبين (سداسية الشكل) كألواح الكتابة في المساجد، ونجمة ثمانية في كل طرف.
   يُرسم كل إطار بمقاس بطاقته الحقيقي بالبكسل (لا تمطيط)، ويُعاد عند تغيّر المقاس. */
(function (root) {
  var NS = "http://www.w3.org/2000/svg";
  function f(n) { return Math.round(n * 10) / 10; }
  function star8(cx, cy, R) {
    var d = "", r = R * 0.56;
    for (var k = 0; k < 16; k++) {
      var a = Math.PI / 8 * k - Math.PI / 2, q = k % 2 ? r : R;
      d += (k ? "L" : "M") + f(cx + q * Math.cos(a)) + " " + f(cy + q * Math.sin(a));
    }
    return d + "Z";
  }
  // عقد مدبّب فوق جدارين، وزاويتان سفليتان مدوّرتان
  function mihrab(x0, y0, x1, y1, rise, r) {
    var w = x1 - x0, cx = x0 + w / 2, ys = y0 + rise;
    return "M" + f(x0) + " " + f(y1 - r) + "V" + f(ys) +
      "C" + f(x0) + " " + f(ys - rise * 0.55) + " " + f(cx - w * 0.2) + " " + f(y0 + rise * 0.22) + " " + f(cx) + " " + f(y0) +
      "C" + f(cx + w * 0.2) + " " + f(y0 + rise * 0.22) + " " + f(x1) + " " + f(ys - rise * 0.55) + " " + f(x1) + " " + f(ys) +
      "V" + f(y1 - r) + "Q" + f(x1) + " " + f(y1) + " " + f(x1 - r) + " " + f(y1) +
      "H" + f(x0 + r) + "Q" + f(x0) + " " + f(y1) + " " + f(x0) + " " + f(y1 - r) + "Z";
  }
  // خرطوشة سداسية: طرفان مدبّبان
  function cartouche(x0, y0, x1, y1, e) {
    var my = (y0 + y1) / 2;
    return "M" + f(x0 + e) + " " + f(y0) + "H" + f(x1 - e) + "L" + f(x1) + " " + f(my) + "L" + f(x1 - e) + " " + f(y1) +
      "H" + f(x0 + e) + "L" + f(x0) + " " + f(my) + "Z";
  }
  // المسارات بمقاس البطاقة: fill (التعبئة والخط الخارجي) و inner (الخط الداخلي) و orn (الزخرفة)
  function shapes(w, h) {
    var p = 1.5, s = Math.min(w, h), i = Math.max(4, s * 0.045);
    if (w / h > 3) {
      var e = h * 0.3;
      return { kind: "cartouche", outer: cartouche(p, p, w - p, h - p, e), inner: cartouche(p + i, p + i, w - p - i, h - p - i, e - i * 0.45),
        orn: star8(p + e * 0.62, h / 2, h * 0.075) + star8(w - p - e * 0.62, h / 2, h * 0.075) };
    }
    var rise = Math.min(h * 0.2, w * 0.17), r = s * 0.06;
    return { kind: "mihrab", outer: mihrab(p, p, w - p, h - p, rise, r), inner: mihrab(p + i, p + i * 1.7, w - p - i, h - p - i, rise * 0.9, Math.max(2, r - i * 0.6)),
      orn: star8(w / 2, p, Math.max(5, s * 0.045)) };
  }

  function ensureDefs() {
    if (document.getElementById("pfDefs")) return;
    var svg = document.createElementNS(NS, "svg");
    svg.id = "pfDefs"; svg.setAttribute("width", "0"); svg.setAttribute("height", "0"); svg.setAttribute("aria-hidden", "true");
    svg.style.position = "absolute"; svg.style.width = "0"; svg.style.height = "0";
    svg.innerHTML = '<defs><linearGradient id="pfGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ecc46f" stop-opacity=".42"/><stop offset="1" stop-color="#ecc46f" stop-opacity=".12"/></linearGradient></defs>';
    document.body.appendChild(svg);
  }
  function drawCard(card) {
    var w = card.offsetWidth, h = card.offsetHeight;
    if (!w || !h) return;
    var fr = card.firstChild && card.firstChild.getAttribute && card.firstChild.getAttribute("class") === "p-frame" ? card.firstChild : null;
    var key = w + "x" + h;
    if (fr && fr.getAttribute("data-k") === key) return;
    var sh = shapes(w, h);
    if (!fr) { fr = document.createElementNS(NS, "svg"); fr.setAttribute("class", "p-frame"); fr.setAttribute("aria-hidden", "true"); card.insertBefore(fr, card.firstChild); }
    fr.setAttribute("viewBox", "0 0 " + w + " " + h);
    fr.setAttribute("data-k", key);
    fr.setAttribute("data-shape", sh.kind);
    fr.innerHTML = '<path class="pf-fill" d="' + sh.outer + '"/><path class="pf-line" d="' + sh.outer + '"/><path class="pf-in" d="' + sh.inner + '"/><path class="pf-orn" d="' + sh.orn + '"/>';
  }
  function draw(S) {
    var on = !S || S.cardFrame !== "plain";
    document.body.classList.toggle("pframe", on);
    var box = document.getElementById("prayers");
    if (!box) return;
    if (!on) { [].forEach.call(box.querySelectorAll(".p-frame"), function (x) { x.parentNode.removeChild(x); }); return; }
    ensureDefs();
    [].forEach.call(box.children, function (c) { if (c.classList && c.classList.contains("p")) drawCard(c); });
  }

  root.ClockFrames = { draw: draw, shapes: shapes, star8: star8 };
  if (typeof module !== "undefined" && module.exports) module.exports = root.ClockFrames;
})(typeof window !== "undefined" ? window : globalThis);
