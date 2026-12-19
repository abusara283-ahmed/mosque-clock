/* الإصدار ١٨: نشر جدول المواقيت لكل ولاية وملفات المحتوى لكل الشاشات (المدير فقط) */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var P = function () { return window.MCP; };
  var CC = window.ClockContent, PUB = window.ClockPub, PT = window.PrayerTimes;
  var KINDS = ["marquee", "adhkar", "fatawa", "tafsir"];
  function esc(s) { return P().esc(s); }
  function toast(t) { P().toast(t); }
  function ar(n) { return String(n).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; }); }
  function download(name, text, type) {
    var a = document.createElement("a"), b = new Blob([text], { type: type || "text/plain;charset=utf-8" });
    a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function readBytes(file, cb) { var fr = new FileReader(); fr.onload = function () { cb(null, fr.result); }; fr.onerror = function () { cb(fr.error || new Error("read")); }; fr.readAsArrayBuffer(file); }
  var list = [];
  function pubOf(kind, key) { return list.filter(function (x) { return x.kind === kind && x.key === key; })[0] || null; }
  function refresh() {
    return P().rpc("mc_public_admin_list").then(function (l) { list = l || []; render(); }, function (e) { toast(e.message); });
  }

  // ——— الولايات ———
  function fillWil() {
    var sel = $("tWil"); if (sel.options.length) return;
    var g = {};
    (window.OMAN_CITIES || []).forEach(function (c) { (g[c[3] || "أخرى"] = g[c[3] || "أخرى"] || []).push(c[0]); });
    sel.innerHTML = Object.keys(g).map(function (k) { return '<optgroup label="' + esc(k) + '">' + g[k].map(function (w) { return "<option>" + esc(w) + "</option>"; }).join("") + "</optgroup>"; }).join("");
  }
  // نص الملف → جدول: JSON (ملف مواقيت أو { "01-01": [...] })، أو prayer-table.js، أو CSV
  function parseTable(text) {
    var t = String(text || "").replace(/^\uFEFF/, "").trim(), m;
    if ((m = /PRAYER_TABLE\s*=\s*(\{[\s\S]*\})\s*;?\s*$/.exec(t))) t = m[1];
    if (t.charAt(0) === "{") {
      var o; try { o = JSON.parse(t); } catch (e) { o = null; }
      if (o && o.table) return o.table;
      if (o) return o;
    }
    var r = PT.parseCSV(t);
    if (!r.count) throw new Error("لم أجد في الملف أياماً بستة أوقات");
    return r.table;
  }
  var tPending = null;
  $("tPick").onclick = function () { $("tFile").click(); };
  $("tFile").onchange = function (e) {
    var f = e.target.files[0]; e.target.value = ""; if (!f) return;
    readBytes(f, function (err, buf) {
      if (err) return toast("تعذّرت قراءة الملف");
      var d = CC.decode(buf), w = $("tWil").value, box = $("tPrev"), h = "<h3>جدول «" + esc(w) + "» من الملف «" + esc(f.name) + "»</h3>";
      tPending = null;
      try {
        if (!d.ok) throw new Error(d.err);
        var tbl = parseTable(d.text);
        var g = PUB.checkTimes({ kind: PUB.KIND, wilayah: w, version: 1, date: "2000-01-01", table: tbl }, w);
        var days = Object.keys(g.table).length, cur = pubOf("times", w);
        var k0 = Object.keys(g.table).sort()[0];
        tPending = { w: w, table: g.table, days: days };
        h += "<p>✓ " + ar(days) + " يوماً، كل أيام السنة موجودة، والأوقات مرتبة.</p><ul><li>" + esc(k0) + ": " + esc(g.table[k0].join(" • ")) + "</li></ul>";
        h += cur ? "<p>المنشور الآن لهذه الولاية: الإصدار " + esc(cur.version) + " (" + esc(cur.date) + ").</p>" : "<p>لم يُنشر جدول لهذه الولاية من قبل.</p>";
        h += '<div class="row"><button class="primary" data-a="pub">نشر لكل شاشات «' + esc(w) + '»</button><button class="lite" data-a="cancel">إلغاء</button></div>';
      } catch (x) {
        h += '<p class="err">✗ ' + esc(x.message) + "</p><p>لم يُنشر شيء.</p>" + '<div class="row"><button class="lite" data-a="cancel">إغلاق</button></div>';
      }
      box.innerHTML = h; box.hidden = false;
    });
  };
  $("tPrev").onclick = function (e) {
    var a = e.target.getAttribute && e.target.getAttribute("data-a"); if (!a) return;
    if (a === "pub" && tPending) {
      e.target.disabled = true;
      P().rpc("mc_public_publish", { p_kind: "times", p_key: tPending.w, p_body: { wilayah: tPending.w, table: tPending.table }, p_items: tPending.days })
        .then(function (r) { toast("نُشر جدول " + tPending.w + " • الإصدار " + r.version); $("tPrev").hidden = true; tPending = null; refresh(); P().reload(); }, function (x) { toast(x.message); e.target.disabled = false; });
      return;
    }
    $("tPrev").hidden = true; tPending = null;
  };

  // ——— المحتوى ———
  var cKind = null, cPending = null;
  function renderKinds() {
    $("cKinds").innerHTML = KINDS.map(function (k) {
      var K = CC.KINDS[k], cur = pubOf("content", k);
      return '<div class="kind"><h3>' + esc(K.title) + "</h3>" +
        '<div class="sub">' + (cur ? "المنشور: الإصدار " + esc(cur.version) + " • " + ar(cur.items || 0) + " عنصراً • " + esc(cur.date) : "لم يُنشر بعد") + "</div>" +
        '<div class="row"><button class="primary" data-up="' + k + '">رفع ملف</button>' +
        (cur ? '<button class="lite" data-down="' + k + '">تنزيل المنشور</button>' : "") +
        '<button class="lite" data-tpl="' + k + '">تنزيل القالب</button>' +
        (cur && cur.prev ? '<button class="lite" data-restore="' + k + '">استعادة السابقة</button>' : "") + "</div></div>";
    }).join("");
  }
  $("cKinds").onclick = function (e) {
    var b = e.target; if (!b.getAttribute) return;
    var up = b.getAttribute("data-up"), dn = b.getAttribute("data-down"), tp = b.getAttribute("data-tpl"), rs = b.getAttribute("data-restore");
    if (up) { cKind = up; $("cFile").click(); }
    if (tp) download(CC.KINDS[tp].file.replace(".txt", "-قالب.txt"), CC.template(tp));
    if (dn) P().rpc("mc_public_get", { p_kind: "content", p_key: dn }).then(function (r) { if (r && r.body) download((r.body.name || CC.KINDS[dn].file), r.body.text); }, function (x) { toast(x.message); });
    if (rs) {
      if (!confirm("استعادة النسخة السابقة من «" + CC.KINDS[rs].title + "»؟ تُنشر لكل الشاشات، والحالية تبقى في السجل فيمكن إعادتها.")) return;
      P().rpc("mc_public_restore", { p_kind: "content", p_key: rs }).then(function (r) { toast("استُعيدت • الإصدار " + r.version); refresh(); }, function (x) { toast(x.message); });
    }
  };
  $("cFile").onchange = function (e) {
    var f = e.target.files[0]; e.target.value = ""; if (!f || !cKind) return;
    var k = cKind;
    readBytes(f, function (err, buf) {
      if (err) return toast("تعذّرت قراءة الملف");
      var d = CC.decode(buf), box = $("cPrev"), K = CC.KINDS[k], h = "<h3>" + esc(K.title) + ": معاينة «" + esc(f.name) + "»</h3>";
      cPending = null;
      var v = d.ok ? CC.validate(k, d.text) : { ok: false, errors: [d.err], warnings: [], preview: [] };
      if (v.ok) {
        cPending = { k: k, text: d.text, name: f.name, count: v.count };
        h += "<p>✓ الترميز UTF-8 • " + ar(v.count) + " عنصراً</p>";
        if (v.preview.length) h += "<ul>" + v.preview.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>";
        if (v.warnings.length) h += "<ul>" + v.warnings.slice(0, 12).map(function (x) { return '<li class="warn">' + esc(x) + "</li>"; }).join("") + "</ul>";
        h += '<div class="row"><button class="primary" data-a="pub">نشر لكل الشاشات</button><button class="lite" data-a="cancel">إلغاء</button></div>';
      } else {
        h += "<ul>" + v.errors.map(function (x) { return '<li class="err">✗ ' + esc(x) + "</li>"; }).join("") + "</ul><p>لم يُنشر شيء.</p>" + '<div class="row"><button class="lite" data-a="cancel">إغلاق</button></div>';
      }
      box.innerHTML = h; box.hidden = false; box.scrollIntoView({ block: "nearest" });
    });
  };
  $("cPrev").onclick = function (e) {
    var a = e.target.getAttribute && e.target.getAttribute("data-a"); if (!a) return;
    if (a === "pub" && cPending) {
      e.target.disabled = true;
      P().rpc("mc_public_publish", { p_kind: "content", p_key: cPending.k, p_body: { text: cPending.text, name: cPending.name }, p_items: cPending.count })
        .then(function (r) { toast("نُشر «" + CC.KINDS[cPending.k].title + "» • الإصدار " + r.version); $("cPrev").hidden = true; cPending = null; refresh(); P().reload(); }, function (x) { toast(x.message); e.target.disabled = false; });
      return;
    }
    $("cPrev").hidden = true; cPending = null;
  };

  function render() {
    renderKinds();
    var devs = P().data().devices || [];
    $("pubList").innerHTML = list.length ? list.map(function (x) {
      var name = x.kind === "times" ? "مواقيت " + x.key : (CC.KINDS[x.key] || {}).title || x.key;
      var stale = devs.filter(function (d) {
        var i = d.info && d.info.pub; if (!i) return false;
        if (x.kind === "times") return String(i.wilayah || "").trim() === x.key && !i.freeze && (+i.times || 0) < +x.version;
        return (+(i.content && i.content[x.key]) || 0) < +x.version;
      }).length;
      return '<div class="pubrow"><b>' + esc(name) + "</b><span>الإصدار " + esc(x.version) + " • " + esc(x.date) + " • " + ar(x.items || 0) + (x.kind === "times" ? " يوماً" : " عنصراً") + "</span>" +
        (stale ? '<span class="chip warn">' + ar(stale) + " شاشة مربوطة لم تصلها بعد</span>" : '<span class="chip ok">وصلت للمربوطة</span>') +
        (x.kind === "times" && x.prev ? '<button class="lite" data-trestore="' + esc(x.key) + '">استعادة السابق</button>' : "") + "</div>";
    }).join("") : '<p class="hint">لم يُنشر شيء بعد.</p>';
  }
  $("pubList").onclick = function (e) {
    var w = e.target.getAttribute && e.target.getAttribute("data-trestore"); if (!w) return;
    if (!confirm("استعادة جدول «" + w + "» السابق ونشره لكل شاشاتها؟")) return;
    P().rpc("mc_public_restore", { p_kind: "times", p_key: w }).then(function (r) { toast("استُعيد • الإصدار " + r.version); refresh(); }, function (x) { toast(x.message); });
  };

  window.MCFiles = { show: function () { fillWil(); refresh(); } };
})();
