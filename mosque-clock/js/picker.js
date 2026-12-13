/*
 * الإصدار ١٧٫٥: نافذة اختيار كبيرة بدل القوائم المنسدلة (select) في صفحات الإعدادات.
 *
 * المشكلة: القائمة المنسدلة الأصلية في أندرويد والتلفاز نافذة من النظام لا يصل إليها مؤشر «وضع الفأرة»،
 * فلا يمكن الاختيار منها، وقد تعلق الشاشة عليها.
 * الحل: تبقى القائمة الأصلية في الصفحة (مخفية) فتُحفظ وتُقرأ قيمتها كما كانت تماماً، ويظهر مكانها زر بنفس القيمة.
 * الزر يفتح نافذة داخل الصفحة نفسها: خيارات كبيرة في قائمة قابلة للتمرير، تعمل باللمس والفأرة ومؤشر الريموت والأسهم.
 * الرجوع (Esc أو زر الرجوع) يغلقها دون تغيير.
 * الواجهة: window.MCPicker { open(select), close(), isOpen(), refresh() }
 */
(function () {
  if (window.MCPicker) return;
  var doc = document, PROTO = HTMLSelectElement.prototype;
  var dVal = Object.getOwnPropertyDescriptor(PROTO, "value"), dIdx = Object.getOwnPropertyDescriptor(PROTO, "selectedIndex");
  var overlay = null, list = null, titleEl = null, current = null, inerted = [], lastFocus = null;

  function textOf(sel) {
    var o = sel.options[sel.selectedIndex];
    return o ? o.textContent.trim() : (sel.options[0] ? sel.options[0].textContent.trim() : "—");
  }
  function labelOf(sel) {
    var l = sel.closest("label"), t = "";
    if (l) [].forEach.call(l.childNodes, function (n) { if (n.nodeType === 3) t += n.textContent; });
    t = t.replace(/\s+/g, " ").trim();
    if (!t && sel.getAttribute("aria-label")) t = sel.getAttribute("aria-label");
    if (!t && sel.title) t = sel.title;
    return t || "اختر";
  }
  function sync(sel) {
    var b = sel._pk; if (!b) return;
    var t = textOf(sel);
    if (b.firstChild.textContent !== t) b.firstChild.textContent = t;
    b.disabled = sel.disabled;
    b.hidden = sel.hidden;
    b.style.display = sel.style.display === "none" ? "none" : "";
    b.title = labelOf(sel) + ": " + t;
  }
  function enhance(sel) {
    if (sel._pk || sel.multiple || sel.size > 1 || sel.hasAttribute("data-native")) return;
    var b = doc.createElement("button");
    b.type = "button"; b.className = "pk-btn"; b.setAttribute("aria-haspopup", "listbox");
    b.innerHTML = '<span class="pk-val"></span><i class="pk-arrow" aria-hidden="true"></i>';
    sel._pk = b; b._pkSel = sel;
    sel.classList.add("pk-src"); sel.tabIndex = -1; sel.setAttribute("aria-hidden", "true");
    sel.parentNode.insertBefore(b, sel.nextSibling);
    // أي تغيير برمجي للقيمة يظهر في الزر فوراً
    try {
      Object.defineProperty(sel, "value", { configurable: true, get: function () { return dVal.get.call(this); }, set: function (v) { dVal.set.call(this, v); sync(this); } });
      Object.defineProperty(sel, "selectedIndex", { configurable: true, get: function () { return dIdx.get.call(this); }, set: function (v) { dIdx.set.call(this, v); sync(this); } });
    } catch (e) {}
    sel.focus = function () { b.focus.apply(b, arguments); };
    sel.addEventListener("change", function () { sync(sel); });
    sel.addEventListener("input", function () { sync(sel); });
    b.addEventListener("click", function (e) { e.preventDefault(); open(sel); });
    if (window.MutationObserver) new MutationObserver(function () { sync(sel); }).observe(sel, { attributes: true, attributeFilter: ["disabled", "hidden", "style"], childList: true, subtree: true, characterData: true });
    sync(sel);
  }
  function scan(root) {
    [].forEach.call((root || doc).querySelectorAll("select"), enhance);
  }
  function refresh() { [].forEach.call(doc.querySelectorAll("select.pk-src"), sync); }

  function build() {
    overlay = doc.createElement("div");
    overlay.id = "pkOverlay"; overlay.className = "pk-overlay"; overlay.hidden = true;
    overlay.innerHTML = '<div class="pk-box" role="dialog" aria-modal="true"><div class="pk-head"><b class="pk-title" id="pkTitle"></b>' +
      '<button type="button" class="pk-close" id="pkClose">✕ إغلاق</button></div><div class="pk-list" id="pkList" role="listbox"></div>' +
      '<div class="pk-foot">اختر بالنقر أو بالأسهم و«موافق» • الرجوع للإغلاق دون تغيير</div></div>';
    doc.body.appendChild(overlay);
    list = overlay.querySelector("#pkList"); titleEl = overlay.querySelector("#pkTitle");
    overlay.querySelector("#pkClose").addEventListener("click", function () { close(); });
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) { close(); return; }
      var b = e.target.closest(".pk-opt"); if (!b || b.disabled) return;
      choose(+b.dataset.i);
    });
  }
  function open(sel) {
    if (!overlay) build();
    if (sel.disabled) return;
    current = sel; lastFocus = sel._pk || doc.activeElement;
    titleEl.textContent = labelOf(sel);
    list.innerHTML = "";
    var focusBtn = null, idx = 0;
    function addOpt(o) {
      var i = idx++;
      if (o.hidden) return;
      var b = doc.createElement("button");
      b.type = "button"; b.className = "pk-opt"; b.dataset.i = i; b.setAttribute("role", "option");
      b.textContent = o.textContent.trim() || "—"; b.disabled = o.disabled;
      if (i === sel.selectedIndex) { b.classList.add("on"); b.setAttribute("aria-selected", "true"); focusBtn = b; }
      list.appendChild(b);
    }
    [].forEach.call(sel.children, function (c) {
      if (c.tagName === "OPTGROUP") {
        var h = doc.createElement("div"); h.className = "pk-group"; h.textContent = c.label; list.appendChild(h);
        [].forEach.call(c.children, function (o) { if (o.tagName === "OPTION") addOpt(o); });
      } else if (c.tagName === "OPTION") addOpt(c);
    });
    // باقي الصفحة لا يُنقر ولا يُحدَّد ما دامت النافذة مفتوحة
    inerted = [].filter.call(doc.body.children, function (el) { return el !== overlay && !el.hasAttribute("inert") && !/^(SCRIPT|STYLE)$/.test(el.tagName) && !el.classList.contains("tv-cursor") && !el.classList.contains("tv-toast"); });
    inerted.forEach(function (el) { el.setAttribute("inert", ""); });
    overlay.hidden = false;
    doc.documentElement.classList.add("pk-open");
    var f = focusBtn || list.querySelector(".pk-opt:not([disabled])");
    if (f) {
      f.focus({ preventScroll: true });
      list.scrollTop = Math.max(0, f.offsetTop - list.clientHeight / 2 + f.offsetHeight / 2);
    }
  }
  function choose(i) {
    var sel = current; if (!sel) return;
    var changed = dIdx.get.call(sel) !== i;
    dIdx.set.call(sel, i); sync(sel);
    close();
    if (changed) {
      sel.dispatchEvent(new Event("input", { bubbles: true }));
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }
  function close() {
    if (!overlay || overlay.hidden) return false;
    overlay.hidden = true;
    doc.documentElement.classList.remove("pk-open");
    inerted.forEach(function (el) { el.removeAttribute("inert"); }); inerted = [];
    var back = current && current._pk; current = null;
    if (back && back.isConnected) back.focus({ preventScroll: true }); else if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    return true;
  }
  function isOpen() { return !!(overlay && !overlay.hidden); }

  var css = doc.createElement("style");
  css.textContent =
    "select.pk-src { display: none !important; }" +
    ".pk-btn { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; max-width: 100%; min-width: 0; overflow: hidden; box-sizing: border-box; min-height: calc(44px * var(--tz, 1)); margin: 0;" +
    " padding: 7px 12px; font: inherit; font-weight: 500; color: var(--text, #1f2a26); background: #fff; border: 1px solid var(--line, #d9d2c3); border-radius: 8px; text-align: right; cursor: pointer; line-height: 1.4; }" +
    ".pk-btn .pk-val { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }" +
    ".pk-btn .pk-arrow { flex: none; width: 0; height: 0; border-left: 6px solid transparent; border-right: 6px solid transparent; border-top: 8px solid var(--acc, #0b5a4b); }" +
    ".pk-btn:hover { border-color: var(--acc, #0b5a4b); }" +
    ".pk-btn[disabled] { opacity: .5; cursor: default; }" +
    ".ptable .pk-btn { min-height: 44px; padding: 5px 8px; }" +
    ".pk-overlay { position: fixed; inset: 0; top: 0; right: 0; bottom: 0; left: 0; z-index: 2147482000; background: rgba(6,20,16,.62); display: flex; align-items: center; justify-content: center; padding: 3vh 3vw; }" +
    ".pk-overlay[hidden] { display: none; }" +
    ".pk-box { width: 560px; max-width: 100%; max-height: 100%; display: flex; flex-direction: column; background: #fff; color: #1f2a26; border-radius: 16px; box-shadow: 0 20px 60px rgba(0,0,0,.4); overflow: hidden; font-size: calc(18px * var(--tz, 1)); }" +
    ".pk-head { display: flex; align-items: center; gap: 12px; padding: 14px 18px; background: #0b5a4b; color: #fff; }" +
    ".pk-title { flex: 1; font-size: 1.1em; }" +
    ".pk-close { flex: none; min-height: 48px; padding: 8px 18px; font: inherit; font-weight: 700; background: #fff; color: #0b5a4b; border: 0; border-radius: 10px; cursor: pointer; }" +
    ".pk-list { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 8px; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }" +
    ".pk-group { margin: 8px 6px 0; font-weight: 800; color: #6e4e0c; font-size: .92em; }" +
    ".pk-opt { flex: none; display: block; width: 100%; min-height: 58px; padding: 12px 18px; font: inherit; font-weight: 600; text-align: right; color: #1f2a26; background: #f4f1ea; border: 2px solid transparent; border-radius: 12px; cursor: pointer; line-height: 1.5; }" +
    ".pk-opt:hover, .pk-opt.tv-hover { border-color: #c8955c; background: #fbf3df; }" +
    ".pk-opt.on { background: #0b5a4b; color: #fff; }" +
    ".pk-opt.on::before { content: \"✓\"; margin-left: 10px; }" +
    ".pk-opt[disabled] { opacity: .45; cursor: default; }" +
    ".pk-foot { padding: 10px 18px; font-size: .8em; color: #454f4a; border-top: 1px solid #e2dccd; text-align: center; }" +
    "html.pk-open, html.pk-open body { overflow: hidden; }";
  (doc.head || doc.documentElement).appendChild(css);

  function start() {
    scan();
    if (window.MutationObserver) new MutationObserver(function (ms) {
      ms.forEach(function (m) { [].forEach.call(m.addedNodes, function (n) { if (n.nodeType !== 1) return; if (n.tagName === "SELECT") enhance(n); else if (n.querySelectorAll) scan(n); }); });
    }).observe(doc.body, { childList: true, subtree: true });
    addEventListener("resize", refresh);
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", start); else start();

  window.MCPicker = { open: open, close: close, isOpen: isOpen, refresh: refresh, enhance: enhance };
})();
