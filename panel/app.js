/* لوحة تحكم ساعات المساجد (الإصدار ١٧): Supabase عبر REST مباشرة، بلا مكتبات خارجية */
(function () {
  "use strict";
  var CFG = window.MC_PANEL || {}, BASE = String(CFG.url || "").replace(/\/$/, ""), KEY = CFG.key;
  var SK = "mcPanel.session";
  var $ = function (id) { return document.getElementById(id); };
  var qa = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  var ONLINE_MS = 5 * 60000;
  var me = null, data = { devices: [], mosques: [], commands: [], people: [], sups: [], pub: [] };

  // ——— الجلسة ———
  var session = null;
  try { session = JSON.parse(localStorage.getItem(SK) || "null"); } catch (e) {}
  function saveSession(s) { session = s; if (s) localStorage.setItem(SK, JSON.stringify(s)); else localStorage.removeItem(SK); }
  function authFetch(path, body) {
    return fetch(BASE + "/auth/v1/" + path, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(authErr(j)); return j; }); });
  }
  function authErr(j) {
    var m = (j && (j.msg || j.error_description || j.message || j.error)) || "تعذّر الاتصال";
    if (/Invalid login/i.test(m)) return "البريد أو كلمة المرور غير صحيحة";
    if (/Email not confirmed/i.test(m)) return "أكّد بريدك أولاً من الرسالة التي وصلتك";
    if (/already registered/i.test(m)) return "هذا البريد مسجّل، استخدم «دخول»";
    if (/Password should/i.test(m)) return "كلمة المرور قصيرة أو ضعيفة";
    return m;
  }
  function keep(j) { saveSession({ at: j.access_token, rt: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000 - 60000, email: j.user && j.user.email }); }
  function token() {
    if (!session) return Promise.reject(new Error("سجّل الدخول"));
    if (Date.now() < session.exp) return Promise.resolve(session.at);
    return authFetch("token?grant_type=refresh_token", { refresh_token: session.rt }).then(function (j) { keep(j); return j.access_token; })
      .catch(function (e) { saveSession(null); showLogin(); throw e; });
  }
  function api(path, opt) {
    opt = opt || {};
    return token().then(function (t) {
      return fetch(BASE + "/rest/v1/" + path, {
        method: opt.method || "GET",
        headers: Object.assign({ apikey: KEY, Authorization: "Bearer " + t, "Content-Type": "application/json" }, opt.headers || {}),
        body: opt.body ? JSON.stringify(opt.body) : undefined
      });
    }).then(function (r) {
      if (r.status === 204) return null;
      return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok) throw new Error((j && (j.message || j.hint)) || ("خطأ " + r.status));
        return j;
      });
    });
  }
  var rpc = function (fn, args) { return api("rpc/" + fn, { method: "POST", body: args || {} }); };

  // ——— أدوات العرض ———
  var toastT;
  function toast(t) { var el = $("toast"); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { el.hidden = true; }, 3500); }
  function ago(iso) {
    if (!iso) return "—";
    var m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (m < 1) return "الآن"; if (m < 60) return "قبل " + m + " د";
    var h = Math.round(m / 60); if (h < 48) return "قبل " + h + " س";
    return "قبل " + Math.round(h / 24) + " يوم";
  }
  function when(iso) { if (!iso) return ""; var d = new Date(iso); return d.toLocaleDateString("ar-OM", { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString("ar-OM", { hour: "numeric", minute: "2-digit" }); }
  function online(d) { return d.last_seen && Date.now() - new Date(d.last_seen).getTime() < ONLINE_MS; }
  function devName(d) { return d.label || d.screen_name || (d.info && d.info.screenName) || "شاشة " + String(d.id).slice(0, 4); }
  function mosqueName(id) { var m = data.mosques.filter(function (x) { return x.id === id; })[0]; return m ? m.name : "—"; }
  // ——— الإصدار ١٨: آخر إصدار مواقيت ومحتوى وصل لكل شاشة، وتنبيه للمتأخرة ———
  var CK = { marquee: "الشريط", adhkar: "الأذكار", fatawa: "الفتاوى", tafsir: "التفسير" };
  function pubOf(kind, key) { var x = data.pub.filter(function (p) { return p.kind === kind && p.key === key; })[0]; return x || null; }
  function pubState(d) {
    var i = d.info && d.info.pub, out = { stale: [], ok: [], i: i };
    if (!i) { out.unknown = true; return out; }
    var t = pubOf("times", String(i.wilayah || "").trim());
    if (t) {
      if (i.freeze) out.ok.push("المواقيت مجمّدة يدوياً");
      else if ((+i.times || 0) < +t.version) out.stale.push("المواقيت (عندها " + (i.times || "لا شيء") + " والمنشور " + t.version + ")");
      else out.ok.push("المواقيت " + i.times);
    }
    Object.keys(CK).forEach(function (k) {
      var c = pubOf("content", k); if (!c) return;
      var v = i.content && i.content[k] || 0;
      if (v < +c.version) out.stale.push(CK[k] + " (عندها " + (v || "لا شيء") + " والمنشور " + c.version + ")"); else out.ok.push(CK[k] + " " + v);
    });
    if (i.last && Date.now() - i.last > 48 * 3600000) out.stale.push("آخر فحص " + ago(new Date(i.last).toISOString()));
    return out;
  }
  function pubChip(d) {
    var p = pubState(d);
    if (p.unknown) return data.pub.length ? '<span class="chip" title="الشاشة بإصدار أقدم من ١٨">المواقيت: غير معروف</span>' : "";
    if (p.stale.length) return '<span class="chip warn" title="' + esc(p.stale.join(" • ")) + '">⚠ نسخة قديمة: ' + esc(p.stale[0].split(" (")[0]) + (p.stale.length > 1 ? " +" + (p.stale.length - 1) : "") + "</span>";
    return p.i.times ? '<span class="chip ok" title="' + esc(p.ok.join(" • ")) + '">المواقيت ' + esc(p.i.times) + "</span>" : "";
  }
  // دقة الوقت: الفرق بين ما تعرضه الشاشة ووقت الخادم لحظة آخر اتصال
  function timeChip(d) {
    if (d.shown_offset_ms == null) return '<span class="chip">الوقت: لم يُقَس</span>';
    var s = d.shown_offset_ms / 1000, a = Math.abs(s), cls = a <= 2 ? "ok" : a <= 30 ? "warn" : "bad";
    var txt = a <= 2 ? "الوقت دقيق" : (s > 0 ? "متقدمة " : "متأخرة ") + (a < 120 ? Math.round(a) + " ث" : Math.round(a / 60) + " د");
    return '<span class="chip ' + cls + '" title="الفرق عن وقت الخادم عند آخر اتصال">' + txt + "</span>";
  }
  var ST = { pending: ["بانتظار الشاشة", "wait"], delivered: ["وصل للشاشة", "wait"], executed: ["نُفِّذ", "ok"], failed: ["فشل", "bad"], cancelled: ["أُلغي", ""], expired: ["انتهت مهلته", "warn"] };
  var KN = { announce: "إعلان", remove_announcement: "حذف إعلان", settings: "إعدادات", brightness: "سطوع", time_sync: "مزامنة الوقت", time_adjust: "تصحيح الوقت", screen: "الشاشة", update_app: "تحديث التطبيق", reload: "إعادة تشغيل" };
  function cmdSummary(c) {
    var p = c.payload || {};
    if (c.kind === "announce" && p.ann) return (p.ann.kind === "obituary" ? "وفاة: " : "") + (p.ann.title || "") + (p.ann.title && p.ann.text ? " — " : "") + (p.ann.text || "").slice(0, 80);
    if (c.kind === "remove_announcement") return p.all ? "كل إعلانات اللوحة" : "إعلان";
    if (c.kind === "time_adjust") return (p.seconds > 0 ? "+" : "") + p.seconds + " ث";
    if (c.kind === "screen") return { iqama: "معاينة الإقامة", rest: "سكون", wake: "إيقاظ" }[p.mode] || p.mode || "";
    if (c.kind === "settings" || c.kind === "brightness") return Object.keys(p.patch || {}).join("، ");
    return "";
  }

  // ——— الدخول ———
  var signup = false;
  function showLogin() { ["app", "pending"].forEach(function (x) { $(x).hidden = true; }); $("login").hidden = false; $("logout").hidden = $("refresh").hidden = true; $("who").textContent = ""; }
  $("lToggle").onclick = function () {
    signup = !signup; $("lNameRow").hidden = !signup;
    $("lGo").textContent = signup ? "إنشاء الحساب" : "دخول";
    $("lToggle").textContent = signup ? "لديك حساب؟ دخول" : "ليس لديك حساب؟ إنشاء حساب";
    $("lPass").autocomplete = signup ? "new-password" : "current-password";
  };
  $("lForgot").onclick = function () {
    var e = $("lEmail").value.trim(); if (!e) { msg("lMsg", "اكتب بريدك أولاً", true); return; }
    authFetch("recover", { email: e }).then(function () { msg("lMsg", "أُرسل رابط تغيير كلمة المرور إلى بريدك"); }, function (x) { msg("lMsg", x.message, true); });
  };
  function msg(id, t, bad) { var el = $(id); el.textContent = t || ""; el.className = "msg " + (bad ? "err" : "ok"); }
  $("loginForm").onsubmit = function (ev) {
    ev.preventDefault();
    var e = $("lEmail").value.trim(), p = $("lPass").value;
    $("lGo").disabled = true; msg("lMsg", "");
    var go = signup
      ? authFetch("signup", { email: e, password: p, data: { name: $("lName").value.trim() } }).then(function (j) {
          if (j.access_token) { keep(j); return start(); }
          msg("lMsg", "أُنشئ الحساب. افتح الرسالة التي وصلت بريدك لتأكيده ثم ادخل."); if (signup) $("lToggle").click();
        })
      : authFetch("token?grant_type=password", { email: e, password: p }).then(function (j) { keep(j); return start(); });
    go.catch(function (x) { msg("lMsg", x.message, true); }).then(function () { $("lGo").disabled = false; });
  };
  $("logout").onclick = function () {
    token().then(function (t) { return fetch(BASE + "/auth/v1/logout", { method: "POST", headers: { apikey: KEY, Authorization: "Bearer " + t } }); }).catch(function () {});
    saveSession(null); showLogin();
  };

  function start() {
    return rpc("mc_me").then(function (p) {
      me = p;
      $("who").textContent = (p.name || p.email) + " • " + (p.role === "admin" ? "المدير" : p.role === "supervisor" ? "مشرف" : "بانتظار الموافقة");
      $("logout").hidden = false; $("login").hidden = true;
      document.body.classList.toggle("admin", p.role === "admin");
      if (p.role === "pending") { $("pending").hidden = false; $("app").hidden = true; return; }
      $("pending").hidden = true; $("app").hidden = false; $("refresh").hidden = false;
      return load();
    }).catch(function (e) { showLogin(); msg("lMsg", e.message, true); });
  }

  // ——— التحميل ———
  function load() {
    var admin = me && me.role === "admin";
    var jobs = [
      api("mc_mosques?select=*&order=name"),
      api("mc_devices?select=id,mosque_id,label,app_version,screen_name,info,first_seen,last_seen,shown_offset_ms,device_offset_ms,time_level,paired_at&order=last_seen.desc"),
      api("mc_commands?select=*&order=id.desc&limit=300"),
      admin ? api("mc_profiles?select=*&order=created_at") : Promise.resolve([]),
      admin ? api("mc_mosque_supervisors?select=*") : Promise.resolve([]),
      rpc("mc_public_index").catch(function () { return []; }) // الإصدار ١٨: إصدارات المواقيت والمحتوى المنشورة
    ];
    return Promise.all(jobs).then(function (r) {
      data.mosques = r[0] || []; data.devices = r[1] || []; data.commands = r[2] || []; data.people = r[3] || []; data.sups = r[4] || []; data.pub = r[5] || [];
      render();
    }).catch(function (e) { toast(e.message); });
  }
  $("refresh").onclick = function () { load().then(function () { toast("حُدِّثت البيانات"); }); };
  setInterval(function () { if (!document.hidden && me && me.role !== "pending") load(); }, 30000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden && me && me.role !== "pending") load(); });

  window.MCP = { rpc: rpc, api: api, toast: toast, esc: esc, ago: ago, data: function () { return data; }, me: function () { return me; }, reload: function () { return load(); } };
  function render() { renderScreens(); renderTargets(); renderQueue(); if (me.role === "admin") { renderMosques(); renderPeople(); } }

  // ——— الشاشات ———
  function openCount(devId) { return data.commands.filter(function (c) { return c.device_id === devId && (c.status === "pending" || c.status === "delivered"); }).length; }
  function renderScreens() {
    var f = $("filter").value.trim(), devs = data.devices;
    var on = devs.filter(online).length, open = data.commands.filter(function (c) { return c.status === "pending" || c.status === "delivered"; }).length;
    var bad = devs.filter(function (d) { return d.shown_offset_ms != null && Math.abs(d.shown_offset_ms) > 30000; }).length;
    $("stats").innerHTML = [[data.mosques.length, "مسجد"], [devs.length, "شاشة"], [on, "متصلة الآن"], [open, "أمر ينتظر"]].map(function (x) { return '<div class="stat"><b>' + x[0] + "</b><span>" + x[1] + "</span></div>"; }).join("") +
      (bad ? '<div class="stat" style="grid-column:1/-1"><span class="chip bad">' + bad + " شاشة وقتها مختلف أكثر من 30 ثانية</span></div>" : "");
    var html = "";
    data.mosques.forEach(function (m) {
      var list = devs.filter(function (d) { return d.mosque_id === m.id; }).filter(function (d) { return !f || (m.name + " " + devName(d) + " " + (m.city || "")).indexOf(f) >= 0; });
      if (f && !list.length && m.name.indexOf(f) < 0) return;
      html += '<div class="mosque"><h2>🕌 ' + esc(m.name) + " <small>" + esc(m.city || "") + " • " + list.length + " شاشة</small></h2>";
      if (!list.length) html += '<div class="item sub">لا شاشات مربوطة بعد. اضغط «ربط شاشة».</div>';
      list.forEach(function (d) {
        var oc = openCount(d.id);
        html += '<div class="dev" data-dev="' + d.id + '"><i class="dot' + (online(d) ? " on" : "") + '"></i><span class="name">' + esc(devName(d)) + "</span>" +
          "<span>" + (online(d) ? '<span class="chip ok">متصلة</span>' : '<span class="chip">آخر اتصال ' + ago(d.last_seen) + "</span>") + "</span>" +
          '<div class="meta">' + timeChip(d) + pubChip(d) + (oc ? '<span class="chip wait">' + oc + " أمر ينتظر</span>" : "") + "<span>الإصدار " + esc(d.app_version || "—") + "</span></div></div>";
      });
      html += "</div>";
    });
    if (!data.mosques.length) html = '<div class="empty">' + (me.role === "admin" ? "ابدأ بإضافة مسجد من قسم «المساجد»، ثم اربط شاشاته." : "لا مساجد معيّنة لك بعد.") + "</div>";
    $("screens").innerHTML = html;
    qa("[data-dev]", $("screens")).forEach(function (el) { el.onclick = function () { showDevice(el.getAttribute("data-dev")); }; });
  }
  $("filter").oninput = renderScreens;

  function showDevice(id) {
    var d = data.devices.filter(function (x) { return x.id === id; })[0]; if (!d) return;
    var i = d.info || {}, cmds = data.commands.filter(function (c) { return c.device_id === id; }).slice(0, 8);
    var kv = [["المسجد", mosqueName(d.mosque_id)], ["الحالة", online(d) ? "متصلة الآن" : "آخر اتصال " + ago(d.last_seen) + " (" + when(d.last_seen) + ")"],
      ["دقة الوقت", d.shown_offset_ms == null ? "—" : (d.shown_offset_ms / 1000).toFixed(1) + " ث عن الخادم (المعروض)"],
      ["ساعة الجهاز", d.device_offset_ms == null ? "—" : (d.device_offset_ms / 1000).toFixed(1) + " ث" + (i.timeSource ? " • المصدر: " + i.timeSource : "")],
      ["التطبيق", (d.app_version || "—") + (i.app ? " (" + i.app + ")" : "")], ["الاسم في الشاشة", i.mosqueName || "—"], ["الشاشة", (i.screen || "") + " " + (i.orientation === "portrait" ? "عمودي" : i.orientation ? "أفقي" : "")],
      ["الجهاز", i.android ? (i.device ? i.device + " • " : "") + "أندرويد " + i.android : "—"],
      ["التحديث عن بعد", !i.updateMode ? "—" : ({ owner: "صامت (مالك الجهاز)", silent: "صامت (أندرويد ١٢ فأحدث)", confirm: "يحتاج ضغطة «تحديث» على الشاشة", none: "من المتجر" }[i.updateMode] || i.updateMode) +
        (i.canReopen === false ? " • لا تعود الساعة وحدها: امنح إذن «الظهور فوق التطبيقات»" : i.canReopen ? " • تعود الساعة وحدها" : "")],
      ["إعلانات اللوحة فيها", i.cloudAnns == null ? "—" : i.cloudAnns], ["رُبطت", when(d.paired_at)]];
    // الإصدار ١٨: آخر إصدار مواقيت ومحتوى وصلها
    var ps = pubState(d);
    if (ps.unknown) kv.push(["المواقيت والمحتوى", "لا تبلّغ (تحتاج الإصدار ١٨)"]);
    else {
      kv.push(["المواقيت", (ps.i.wilayah || "—") + " • الإصدار " + (ps.i.times || "لا شيء") + (ps.i.timesDate ? " (" + ps.i.timesDate + ")" : "") + (ps.i.freeze ? " • تجميد يدوي" + (ps.i.available ? "، وصل " + ps.i.available + " ولم يُطبَّق" : "") : "")]);
      kv.push(["آخر فحص", ps.i.last ? ago(new Date(ps.i.last).toISOString()) : "—"]);
      if (ps.stale.length) kv.push(["⚠ متأخرة", ps.stale.join(" • ")]);
    }
    $("devBody").innerHTML = "<h2>" + esc(devName(d)) + '</h2><dl class="kv">' + kv.map(function (x) { return "<dt>" + x[0] + "</dt><dd>" + esc(x[1]) + "</dd>"; }).join("") + "</dl>" +
      "<h3>آخر الأوامر</h3>" + (cmds.length ? cmds.map(cmdItem).join("") : '<p class="hint">لا أوامر بعد.</p>') +
      '<div class="row end"><button class="lite" id="dRename">تغيير الاسم</button>' + (me.role === "admin" ? '<button class="lite danger" id="dUnpair">فك الربط</button>' : "") +
      '<button class="primary" id="dSend">إرسال لها</button><button class="lite" id="dClose">إغلاق</button></div>';
    var dlg = $("devDlg"); dlg.showModal();
    $("dClose").onclick = function () { dlg.close(); };
    $("dSend").onclick = function () { dlg.close(); selected = {}; selected[id] = true; tab("send"); renderTargets(); };
    $("dRename").onclick = function () {
      var n = prompt("اسم الشاشة", d.label || ""); if (n == null) return;
      rpc("mc_rename_device", { p_device: id, p_label: n }).then(function () { dlg.close(); toast("حُفظ الاسم"); load(); }, function (e) { toast(e.message); });
    };
    if ($("dUnpair")) $("dUnpair").onclick = function () {
      if (!confirm("فك ربط هذه الشاشة؟ تُلغى أوامرها المنتظرة، وتحتاج رمز ربط جديداً.")) return;
      rpc("mc_unpair_device", { p_device: id }).then(function () { dlg.close(); toast("فُكّ الربط"); load(); }, function (e) { toast(e.message); });
    };
    bindCancel($("devBody"));
  }

  // ——— الربط ———
  $("pairOpen").onclick = function () {
    if (!data.mosques.length) { toast("أضف مسجداً أولاً"); return; }
    $("pMosque").innerHTML = data.mosques.map(function (m) { return '<option value="' + m.id + '">' + esc(m.name) + "</option>"; }).join("");
    $("pCode").value = ""; $("pLabel").value = ""; msg("pMsg", ""); $("pairDlg").showModal(); $("pCode").focus();
  };
  $("pGo").onclick = function (ev) {
    ev.preventDefault();
    var code = $("pCode").value.replace(/\D/g, "");
    if (code.length !== 6) { msg("pMsg", "الرمز ستة أرقام", true); return; }
    $("pGo").disabled = true;
    rpc("mc_pair_device", { p_code: code, p_mosque: $("pMosque").value, p_label: $("pLabel").value.trim() || null })
      .then(function () { $("pairDlg").close(); toast("رُبطت الشاشة ✓ تظهر حالتها عند اتصالها القادم"); load(); }, function (e) { msg("pMsg", e.message, true); })
      .then(function () { $("pGo").disabled = false; });
  };

  // ——— الإرسال ———
  var selected = {}, kind = "announce";
  function renderTargets() {
    var html = "";
    data.mosques.forEach(function (m) {
      var list = data.devices.filter(function (d) { return d.mosque_id === m.id; });
      if (!list.length) return;
      var all = list.every(function (d) { return selected[d.id]; });
      html += '<label class="chk tm"><input type="checkbox" data-m="' + m.id + '"' + (all ? " checked" : "") + "> " + esc(m.name) + "</label>";
      list.forEach(function (d) { html += '<label class="chk" style="padding-right:26px"><input type="checkbox" data-d="' + d.id + '"' + (selected[d.id] ? " checked" : "") + "> " + esc(devName(d)) + ' <i class="dot' + (online(d) ? " on" : "") + '" style="width:9px;height:9px"></i></label>'; });
    });
    $("targets").innerHTML = html || '<p class="hint">لا شاشات مربوطة بعد.</p>';
    qa("[data-d]", $("targets")).forEach(function (c) { c.onchange = function () { selected[c.getAttribute("data-d")] = c.checked; renderTargets(); }; });
    qa("[data-m]", $("targets")).forEach(function (c) { c.onchange = function () { data.devices.forEach(function (d) { if (d.mosque_id === c.getAttribute("data-m")) selected[d.id] = c.checked; }); renderTargets(); }; });
    var n = ids().length; $("targetCount").textContent = n ? "مختار: " + n + " شاشة" : "اختر شاشة واحدة على الأقل";
    renderAnnPick();
  }
  function ids() { return data.devices.filter(function (d) { return selected[d.id]; }).map(function (d) { return d.id; }); }
  $("selAll").onclick = function () { data.devices.forEach(function (d) { selected[d.id] = true; }); renderTargets(); };
  $("selNone").onclick = function () { selected = {}; renderTargets(); };
  // الإعلانات المرسلة سابقاً إلى الشاشات المختارة (لحذفها)
  function renderAnnPick() {
    var sel = ids(), seen = {}, opts = '<option value="">كل إعلانات اللوحة</option>';
    data.commands.forEach(function (c) {
      if (c.kind !== "announce" || sel.indexOf(c.device_id) < 0 || c.status === "cancelled") return;
      var a = (c.payload || {}).ann || {}, id = a.id || String(c.id);
      if (seen[id]) return; seen[id] = 1;
      opts += '<option value="' + esc(id) + '">' + esc((a.title || a.text || "").slice(0, 60)) + "</option>";
    });
    $("annPick").innerHTML = opts;
  }
  qa("#kinds button").forEach(function (b) {
    b.onclick = function () {
      kind = b.getAttribute("data-kind");
      qa("#kinds button").forEach(function (x) { x.classList.toggle("on", x === b); });
      qa(".kform").forEach(function (f) { f.hidden = f.id !== "f-" + kind; });
      msg("sendMsg", "");
    };
  });
  var fm = function (id) { return $("f-" + id); };
  fm("brightness").nightDim.oninput = function () { $("ndv").textContent = Math.round(this.value * 100) + "%"; };
  fm("brightness").restDim.oninput = function () { $("rdv").textContent = Math.round(this.value * 100) + "%"; };
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  // يبني الأمر من النموذج: [kind, payload] أو يرمي رسالة للمستخدم
  function build() {
    var f = fm(kind === "time" ? "time" : kind);
    if (kind === "announce") {
      if (!f.text.value.trim()) throw new Error("اكتب نص الإعلان");
      if (f.from.value && f.to.value && f.to.value < f.from.value) throw new Error("تاريخ النهاية قبل البداية");
      var a = { id: newId(), title: f.title.value.trim(), text: f.text.value.trim(), kind: f.kind.value, show: f.show.value, priority: +f.priority.value };
      if (f.kind.value === "urgent") a.urgent = true;
      if (f.from.value) a.from = f.from.value; if (f.to.value) a.to = f.to.value;
      return ["announce", { ann: a }];
    }
    if (kind === "obituary") {
      if (!f.title.value.trim()) throw new Error("اكتب اسم المتوفى");
      var o = { id: newId(), title: f.title.value.trim(), text: f.text.value.trim(), kind: "obituary", show: "both", priority: 2 };
      if (f.to.value) o.to = f.to.value;
      return ["announce", { ann: o }];
    }
    if (kind === "remove_announcement") return ["remove_announcement", f.id.value ? { id: f.id.value } : { all: true }];
    if (kind === "settings") {
      var p = {};
      if (f.mosqueName.value.trim()) p.mosqueName = f.mosqueName.value.trim();
      if (f.hijriOffset.value !== "") p.hijriOffset = +f.hijriOffset.value;
      ["fajr", "dhuhr", "asr", "maghrib", "isha"].forEach(function (k) { var v = f["iq." + k].value; if (v !== "") { p.iqama = p.iqama || {}; p.iqama[k] = +v; } });
      if (f.annMode.value) p.annMode = f.annMode.value;
      if (f.nightRest.value) p.nightRest = f.nightRest.value === "true";
      if (f.json.value.trim()) {
        var j; try { j = JSON.parse(f.json.value); } catch (e) { throw new Error("صيغة JSON غير صحيحة"); }
        if (!j || typeof j !== "object" || Array.isArray(j)) throw new Error("JSON يجب أن يكون كائناً {…}");
        Object.keys(j).forEach(function (k) { p[k] = j[k]; });
      }
      if (!Object.keys(p).length) throw new Error("لم تغيّر أي إعداد");
      return ["settings", { patch: p }];
    }
    if (kind === "brightness") return ["brightness", { patch: { autoBright: f.autoBright.checked, nightDim: +f.nightDim.value, restDim: +f.restDim.value, dimDuringPrayer: f.dimDuringPrayer.checked } }];
    if (kind === "time") {
      if (f.t.value === "sync") return ["time_sync", {}];
      var s = +f.seconds.value;
      if (!s || Math.abs(s) > 3600) throw new Error("اكتب الثواني (حتى ساعة)");
      return ["time_adjust", { seconds: s }];
    }
    if (kind === "screen") return f.mode.value === "reload" ? ["reload", {}] : ["screen", { mode: f.mode.value, seconds: +f.seconds.value || 60 }];
    if (kind === "update_app") {
      var u = f.url.value.trim(); if (u && !/^https:\/\//.test(u)) throw new Error("الرابط يجب أن يبدأ بـ https://");
      return ["update_app", u ? { url: u } : {}];
    }
    throw new Error("نوع غير معروف");
  }
  $("sendBtn").onclick = function () {
    var t = ids(), c;
    if (!t.length) { msg("sendMsg", "اختر شاشة واحدة على الأقل", true); return; }
    try { c = build(); } catch (e) { msg("sendMsg", e.message, true); return; }
    var exp = +$("expires").value || null;
    $("sendBtn").disabled = true;
    rpc("mc_send_command", { p_devices: t, p_kind: c[0], p_payload: c[1], p_expires_hours: exp }).then(function (n) {
      var on = data.devices.filter(function (d) { return t.indexOf(d.id) >= 0 && online(d); }).length;
      msg("sendMsg", "✓ حُفظ الأمر لـ " + n + " شاشة. " + (on ? on + " متصلة الآن وستنفّذه خلال دقيقتين، " : "") + (n - on ? (n - on) + " تنفّذه عند أول اتصال." : ""));
      var f = fm(kind === "time" ? "time" : kind); if (f && (kind === "announce" || kind === "obituary")) f.reset();
      load();
    }, function (e) { msg("sendMsg", e.message, true); }).then(function () { $("sendBtn").disabled = false; });
  };

  // ——— طابور الأوامر ———
  function cmdItem(c) {
    var s = ST[c.status] || [c.status, ""], d = data.devices.filter(function (x) { return x.id === c.device_id; })[0];
    return '<div class="item"><div class="head"><b>' + esc(KN[c.kind] || c.kind) + '</b><span class="chip ' + s[1] + '">' + s[0] + "</span></div>" +
      '<div class="sub">' + esc(mosqueName(c.mosque_id)) + " • " + esc(d ? devName(d) : "") + " • " + when(c.created_at) + (c.done_at ? " ← " + when(c.done_at) : "") + "</div>" +
      (cmdSummary(c) ? "<div>" + esc(cmdSummary(c)) + "</div>" : "") + (c.result ? '<div class="sub">النتيجة: ' + esc(c.result) + "</div>" : "") +
      (c.status === "pending" || c.status === "delivered" ? '<div class="row end"><button class="lite danger" data-cancel="' + c.id + '">إلغاء</button></div>' : "") + "</div>";
  }
  function bindCancel(root) {
    qa("[data-cancel]", root).forEach(function (b) {
      b.onclick = function () { rpc("mc_cancel_command", { p_id: +b.getAttribute("data-cancel") }).then(function () { toast("أُلغي الأمر"); if ($("devDlg").open) $("devDlg").close(); load(); }, function (e) { toast(e.message); }); };
    });
  }
  function renderQueue() {
    var st = $("qStatus").value;
    var list = data.commands.filter(function (c) { return !st || (st === "open" ? c.status === "pending" || c.status === "delivered" : c.status === st); });
    $("queue").innerHTML = list.length ? list.map(cmdItem).join("") : '<div class="empty">لا أوامر.</div>';
    bindCancel($("queue"));
  }
  $("qStatus").onchange = renderQueue;

  // ——— المساجد ———
  $("mosqueForm").onsubmit = function (ev) {
    ev.preventDefault(); var f = ev.target;
    api("mc_mosques", { method: "POST", body: { name: f.name.value.trim(), city: f.city.value.trim() || null }, headers: { Prefer: "return=minimal" } })
      .then(function () { f.reset(); toast("أُضيف المسجد"); load(); }, function (e) { toast(e.message); });
  };
  function renderMosques() {
    $("mosques").innerHTML = data.mosques.map(function (m) {
      var n = data.devices.filter(function (d) { return d.mosque_id === m.id; }).length;
      var sups = data.sups.filter(function (s) { return s.mosque_id === m.id; }).map(function (s) { var p = data.people.filter(function (x) { return x.id === s.user_id; })[0]; return p ? p.name || p.email : ""; });
      return '<div class="item"><div class="head"><b>' + esc(m.name) + '</b><span class="sub">' + esc(m.city || "") + " • " + n + ' شاشة</span></div><div class="sub">المشرفون: ' + esc(sups.join("، ") || "—") + '</div><div class="row end"><button class="lite" data-ren="' + m.id + '">تعديل</button><button class="lite danger" data-del="' + m.id + '">حذف</button></div></div>';
    }).join("") || '<div class="empty">لا مساجد بعد.</div>';
    qa("[data-ren]", $("mosques")).forEach(function (b) {
      b.onclick = function () {
        var m = data.mosques.filter(function (x) { return x.id === b.getAttribute("data-ren"); })[0];
        var n = prompt("اسم المسجد", m.name); if (!n || !n.trim()) return;
        var c = prompt("الولاية", m.city || "");
        api("mc_mosques?id=eq." + m.id, { method: "PATCH", body: { name: n.trim(), city: c == null ? m.city : c.trim() || null }, headers: { Prefer: "return=minimal" } }).then(load, function (e) { toast(e.message); });
      };
    });
    qa("[data-del]", $("mosques")).forEach(function (b) {
      b.onclick = function () {
        if (!confirm("حذف المسجد؟ تبقى شاشاته بلا مسجد وتحتاج ربطاً جديداً.")) return;
        api("mc_mosques?id=eq." + b.getAttribute("data-del"), { method: "DELETE" }).then(load, function (e) { toast(e.message); });
      };
    });
  }

  // ——— الحسابات ———
  function renderPeople() {
    $("people").innerHTML = data.people.map(function (p) {
      var mine = data.sups.filter(function (s) { return s.user_id === p.id; }).map(function (s) { return s.mosque_id; });
      var role = '<select data-role="' + p.id + '"' + (p.id === me.id ? " disabled" : "") + ">" + [["pending", "بانتظار الموافقة"], ["supervisor", "مشرف"], ["admin", "مدير"]].map(function (r) { return '<option value="' + r[0] + '"' + (p.role === r[0] ? " selected" : "") + ">" + r[1] + "</option>"; }).join("") + "</select>";
      var ms = p.role === "supervisor" ? '<div class="targets" style="max-height:160px;margin-top:6px">' + data.mosques.map(function (m) { return '<label class="chk"><input type="checkbox" data-sup="' + p.id + '" data-mq="' + m.id + '"' + (mine.indexOf(m.id) >= 0 ? " checked" : "") + "> " + esc(m.name) + "</label>"; }).join("") + "</div>" : "";
      return '<div class="item"><div class="head"><b>' + esc(p.name || "") + '</b><span class="sub" dir="ltr">' + esc(p.email || "") + "</span></div>" + role + ms + "</div>";
    }).join("") || '<div class="empty">لا حسابات.</div>';
    qa("[data-role]", $("people")).forEach(function (s) {
      s.onchange = function () {
        if (s.value === "admin" && !confirm("المدير يملك كل الصلاحيات على كل المساجد. متأكد؟")) { renderPeople(); return; }
        api("mc_profiles?id=eq." + s.getAttribute("data-role"), { method: "PATCH", body: { role: s.value }, headers: { Prefer: "return=minimal" } }).then(function () { toast("حُفظ الدور"); load(); }, function (e) { toast(e.message); });
      };
    });
    qa("[data-sup]", $("people")).forEach(function (c) {
      c.onchange = function () {
        var u = c.getAttribute("data-sup"), m = c.getAttribute("data-mq");
        (c.checked ? api("mc_mosque_supervisors", { method: "POST", body: { mosque_id: m, user_id: u }, headers: { Prefer: "return=minimal" } })
          : api("mc_mosque_supervisors?mosque_id=eq." + m + "&user_id=eq." + u, { method: "DELETE" })).then(function () { toast("حُفظ"); load(); }, function (e) { toast(e.message); });
      };
    });
  }

  // ——— السجل ———
  var AN = { "mc_mosques.insert": "أضاف مسجداً", "mc_mosques.update": "عدّل مسجداً", "mc_mosques.delete": "حذف مسجداً", "mc_mosque_supervisors.insert": "عيّن مشرفاً", "mc_mosque_supervisors.delete": "أزال مشرفاً", "mc_profiles.update": "غيّر دور حساب", "mc_devices.update": "ربط شاشة أو غيّر اسمها", "mc_devices.delete": "حذف شاشة", "command.cancel": "ألغى أمراً", "public_publish": "نشر ملفاً عاماً (مواقيت أو محتوى)" };
  function loadAudit() {
    api("mc_audit_log?select=*&order=id.desc&limit=200").then(function (l) {
      $("audit").innerHTML = (l || []).map(function (a) {
        var act = AN[a.action] || (a.action.indexOf("command.") === 0 ? "أرسل: " + (KN[a.action.slice(8)] || a.action.slice(8)) + (a.details && a.details.devices ? " إلى " + a.details.devices + " شاشة" : "") : a.action);
        return '<div class="item"><div class="head"><b>' + esc(act) + '</b><span class="sub">' + when(a.at) + '</span></div><div class="sub">' + esc(a.user_email || "النظام") + (a.mosque_id ? " • " + esc(mosqueName(a.mosque_id)) : "") + "</div>" +
          '<details><summary>التفاصيل</summary><pre>' + esc(JSON.stringify(a.details, null, 1)) + "</pre></details></div>";
      }).join("") || '<div class="empty">السجل فارغ.</div>';
    }, function (e) { toast(e.message); });
  }

  // ——— التبويبات ———
  function tab(t) {
    qa("#tabs button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-tab") === t); });
    qa("[data-pane]").forEach(function (p) { p.hidden = p.getAttribute("data-pane") !== t; });
    if (t === "audit") loadAudit();
    if (t === "files" && window.MCFiles) MCFiles.show();
    scrollTo(0, 0);
  }
  qa("#tabs button").forEach(function (b) { b.onclick = function () { tab(b.getAttribute("data-tab")); }; });

  // ——— البدء ———
  if (!BASE || !KEY) { showLogin(); msg("lMsg", "اللوحة غير مُعدّة (config.js)", true); return; }
  // العودة من رابط تأكيد البريد أو استعادة كلمة المرور: الجلسة في العنوان
  var h = new URLSearchParams(location.hash.slice(1));
  if (h.get("access_token")) {
    keep({ access_token: h.get("access_token"), refresh_token: h.get("refresh_token"), expires_in: +h.get("expires_in") || 3600 });
    history.replaceState(null, "", location.pathname);
    if (h.get("type") === "recovery") {
      var np = prompt("اكتب كلمة المرور الجديدة (٨ أحرف على الأقل)");
      if (np && np.length >= 8) token().then(function (t) { return fetch(BASE + "/auth/v1/user", { method: "PUT", headers: { apikey: KEY, Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify({ password: np }) }); }).then(function () { toast("تغيّرت كلمة المرور"); });
    }
  }
  if (session) start(); else showLogin();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});
})();
