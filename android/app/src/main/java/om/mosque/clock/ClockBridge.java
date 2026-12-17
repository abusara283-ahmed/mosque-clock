package om.mosque.clock;

import android.app.ActivityManager;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.widget.Toast;

import org.json.JSONObject;

/**
 * جسر بين صفحات الساعة والتطبيق (window.AndroidClock). متزامن عمداً ليبقى متوافقاً مع صفحات الإصدار ٨.
 * - الوضع (شاشة/جوال/تابلت) وصفحة البداية.
 * - التشغيل التلقائي، الظهور فوق التطبيقات، البطارية، الشاشة الرئيسية، تثبيت الشاشة.
 * - تنبيهات الأذان والإقامة (إذن الإشعارات والمنبّهات الدقيقة).
 */
public class ClockBridge {
    /** أقل إصدار WebView تعمل عليه الواجهة. الإصدار ١٧٫٢: صار ٦٦ بعد طبقة التوافق js/legacy.js (جُرّبت على Chromium 66) */
    static final int MIN_WEBVIEW = 66;
    private final MainActivity a;
    ClockBridge(MainActivity a) { this.a = a; }

    private boolean overlayGranted() { return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(a); }

    private boolean batteryIgnored() {
        if (Build.VERSION.SDK_INT < 23) return true;
        PowerManager pm = (PowerManager) a.getSystemService(Context.POWER_SERVICE);
        return pm != null && pm.isIgnoringBatteryOptimizations(a.getPackageName());
    }

    private boolean isHome() {
        Intent i = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
        ResolveInfo r = a.getPackageManager().resolveActivity(i, PackageManager.MATCH_DEFAULT_ONLY);
        return r != null && r.activityInfo != null && a.getPackageName().equals(r.activityInfo.packageName);
    }

    private boolean deviceOwner() {
        DevicePolicyManager dpm = (DevicePolicyManager) a.getSystemService(Context.DEVICE_POLICY_SERVICE);
        return dpm != null && dpm.isDeviceOwnerApp(a.getPackageName());
    }

    private boolean lockTaskActive() {
        ActivityManager am = (ActivityManager) a.getSystemService(Context.ACTIVITY_SERVICE);
        if (am == null) return false;
        if (Build.VERSION.SDK_INT >= 23) return am.getLockTaskModeState() != ActivityManager.LOCK_TASK_MODE_NONE;
        return false;
    }

    @JavascriptInterface
    public String status() {
        JSONObject o = new JSONObject();
        try {
            o.put("app", "android");
            o.put("flavor", BuildConfig.FLAVOR);
            o.put("version", DeviceInfo.appVersion(a));
            o.put("sdk", Build.VERSION.SDK_INT);
            o.put("release", Build.VERSION.RELEASE);
            o.put("model", Build.MANUFACTURER + " " + Build.MODEL);
            o.put("mode", Prefs.effectiveMode(a));
            o.put("modeSetting", Prefs.mode(a));
            o.put("modeChosen", Prefs.modeChosen(a));
            o.put("detected", DeviceInfo.detectMode(a));
            o.put("tv", DeviceInfo.isTv(a));
            o.put("sw", DeviceInfo.smallestWidthDp(a));
            // الإصدار ١٧٫١: تكبير الخط من إعدادات الهاتف، تحترمه صفحة الإعدادات وحدها (الـ WebView مثبّت على ١٠٠٪ لشاشة الساعة)
            o.put("fontScale", (double) a.getResources().getConfiguration().fontScale);
            o.put("inches", DeviceInfo.diagonalInches(a));
            int wv = DeviceInfo.webViewMajor(a);
            o.put("webview", wv);
            // الإصدار ١٥٫١: قدرات الجهاز لاختيار وضع الأداء من أول ثانية
            o.put("ramMb", DeviceInfo.ramMb(a));
            o.put("cores", Runtime.getRuntime().availableProcessors());
            o.put("lowRam", DeviceInfo.lowRam(a));
            o.put("displayPx", DeviceInfo.displayPx(a));
            o.put("refreshHz", DeviceInfo.refreshHz(a));
            o.put("out1080", Prefs.out1080(a));
            o.put("can1080", DeviceInfo.mode1080Id(a) != 0);
            o.put("webviewOk", wv == 0 || wv >= MIN_WEBVIEW);
            o.put("minWebview", MIN_WEBVIEW);
            // شاشة المسجد
            o.put("bootStart", Prefs.bootStartSetting(a));
            o.put("keepFront", Prefs.keepFrontSetting(a));
            o.put("overlay", overlayGranted());
            o.put("batteryIgnored", batteryIgnored());
            o.put("isHome", isHome());
            o.put("pinned", lockTaskActive());
            o.put("deviceOwner", deviceOwner());
            // الإصدار ١٧٫٨: طريقة تثبيت التحديث وهل تعود الساعة وحدها بعده
            o.put("updateMode", Updater.mode(a));
            o.put("canReopen", Updater.canReopen(a));
            o.put("startUrl", Prefs.startUrl(a));
            o.put("lastError", ClockPlugin.lastError);
            // تنبيهات المصلي
            o.put("notify", PrayerAlarms.notificationsAllowed(a));
            o.put("exact", PrayerAlarms.canExact(a));
            o.put("alarms", PrayerAlarms.list(a).length());
            JSONObject n = PrayerAlarms.next(a);
            o.put("nextAlarm", n == null ? 0 : n.optLong("at"));
        } catch (Exception ignored) { }
        return o.toString();
    }

    /** الصفحة التي تُفتح حسب الوضع (يستعملها start.html) */
    @JavascriptInterface
    public String startPage() { return a.startPage(); }

    // ——— الإصدار ١٠: لوحة الإمام من الجوال (RemoteServer) والسطوع ———
    private RemoteServer rs() { return RemoteServer.get(a); }
    @JavascriptInterface public String remoteSettings() { return rs().settingsJson(); }
    @JavascriptInterface public String remoteSeed(String json) { return String.valueOf(rs().seedSettings(json)); }
    @JavascriptInterface public String remotePut(String json) { return String.valueOf(rs().putSettings(json)); }
    @JavascriptInterface public String remoteAnnouncements() { String s = rs().announcementsJson(); return s == null ? "" : s; }
    @JavascriptInterface public boolean remotePutAnnouncements(String json) { return rs().putAnnouncements(json); }
    @JavascriptInterface public String remoteInfo() { return rs().info().toString(); }
    @JavascriptInterface public void setRemoteEnabled(boolean on) { RemoteServer.setEnabled(a, on); rs().startIfWanted(); }
    @JavascriptInterface public String newRemotePin() { return RemoteServer.newPin(a); }
    @JavascriptInterface public void setBrightness(float v) { a.setWindowBrightness(v); }
    /** الإصدار ١٢: كتم أصوات الإشعارات والنظام في الجهاز أثناء الصلاة ثم إعادتها (لا يمسّ صوت الساعة نفسها) */
    @JavascriptInterface public void setQuiet(boolean on) {
        try {
            android.media.AudioManager am = (android.media.AudioManager) a.getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            // الإصدار ١٦٫٧: في التلفاز وصناديقه (وبعض الأجهزة ذات مستوى الصوت الواحد) أصوات النظام والإشعارات
            // مربوطة بصوت الوسائط نفسه، فكتمها كان يكتم الأذان والإقامة. لا نكتم شيئاً هناك.
            if (on && (Build.VERSION.SDK_INT >= 21 && am.isVolumeFixed() || isTv())) return;
            int[] streams = { android.media.AudioManager.STREAM_NOTIFICATION, android.media.AudioManager.STREAM_SYSTEM };
            for (int st : streams) {
                try {
                    if (Build.VERSION.SDK_INT >= 23) am.adjustStreamVolume(st, on ? android.media.AudioManager.ADJUST_MUTE : android.media.AudioManager.ADJUST_UNMUTE, 0);
                    else am.setStreamMute(st, on);
                } catch (SecurityException e) { /* بعض الأجهزة تشترط إذن «عدم الإزعاج»: نتجاهل بهدوء */ }
            }
        } catch (Exception e) { /* لا شيء */ }
    }
    private boolean isTv() {
        try {
            android.app.UiModeManager um = (android.app.UiModeManager) a.getSystemService(Context.UI_MODE_SERVICE);
            if (um != null && um.getCurrentModeType() == android.content.res.Configuration.UI_MODE_TYPE_TELEVISION) return true;
            return a.getPackageManager().hasSystemFeature("android.software.leanback");
        } catch (Exception e) { return false; }
    }
    /** الإصدار ١١: آخر قياس لانحراف ساعة الجهاز عن التوقيت الدقيق (JSON أو فارغ إن لم يُقس بعد) */
    /** الإصدار ١٦٫٤: حفظ ملف نصي في التنزيلات (القوالب، النسخة الاحتياطية، السجل). يعيد JSON {ok, path, error} */
    @JavascriptInterface public String saveFile(String name, String mime, String text) { return FileSaver.save(a, name, mime, text); }
    @JavascriptInterface public String timeSync() { return TimeSync.json(); }
    @JavascriptInterface public void timeSyncNow() { TimeSync.refresh(); }
    /** الإصدار ١٦٫١٠: ساعة رتيبة (تشمل السكون) لحفظ الوقت الصحيح عند تغيّر ساعة الجهاز */
    @JavascriptInterface public long elapsed() { return android.os.SystemClock.elapsedRealtime(); }
    /** الإصدار ١٧٫١١: مجموع قفزات ساعة الجهاز المحفوظ (يشمل ما حدث والصفحة مغلقة) وعدد مرات الإقلاع */
    @JavascriptInterface public String clockFrame() { return ClockFrame.json(a); }
    /** الفارق المصحّح والدقة من الصفحة، ليرسلهما /api/time للشاشات التابعة والجوال */
    @JavascriptInterface public void setTimeState(String json) { TimeSync.setState(json); }
    /** أحداث الوقت من الجوال (مزامنة بوقته أو ضبط يدوي) */
    @JavascriptInterface public String timeEvents() { return TimeSync.takeEvents(); }

    @JavascriptInterface
    public void setMode(String m) { Prefs.setMode(a, m); a.applyModeAndReload(); }

    @JavascriptInterface public void setBootStart(boolean v) { Prefs.setBootStart(a, v); }
    /** الإصدار ١٥٫١: إخراج 1080p على صناديق 4K */
    @JavascriptInterface public void setOut1080(boolean v) { Prefs.setOut1080(a, v); a.runOnUiThread(a::applyDisplayMode); }
    @JavascriptInterface public void setKeepFront(boolean v) { Prefs.setKeepFront(a, v); if (!v) KeepAliveReceiver.cancel(a); }
    @JavascriptInterface public void setFrontDelaySeconds(int s) { Prefs.setFrontDelayMs(a, s * 1000L); }
    @JavascriptInterface public String getStartUrl() { return Prefs.startUrl(a); }

    /** رابط بديل للساعة، مثل http://192.168.1.10:8080/ (فارغ = الملفات المضمّنة) */
    @JavascriptInterface
    public void setStartUrl(String url) {
        String u = url == null ? "" : url.trim();
        if (u.length() > 0 && !u.matches("(?i)^https?://.+")) { toast("الرابط يجب أن يبدأ بـ http:// أو https://"); return; }
        Prefs.setStartUrl(a, u);
        a.applyModeAndReload();
    }

    @JavascriptInterface
    public void requestOverlay() {
        if (overlayGranted()) { toast("الإذن ممنوح ✓"); return; }
        open(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + a.getPackageName())),
                new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION),
                "هذا الجهاز لا يعرض صفحة الإذن. استخدم «جعلها الشاشة الرئيسية» بدلاً منه.");
    }

    @JavascriptInterface
    public void requestIgnoreBattery() {
        if (batteryIgnored()) { toast("مستثناة من توفير البطارية ✓"); return; }
        Intent direct = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + a.getPackageName()));
        Intent list = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
        // نسخة المتجر لا تطلب الاستثناء مباشرة (سياسة Google Play)، بل تفتح القائمة ليختار المستخدم «ساعة المسجد»
        if ("play".equals(BuildConfig.FLAVOR)) open(list, new Intent(Settings.ACTION_SETTINGS), "افتح الإعدادات ← البطارية واستثنِ ساعة المسجد");
        else open(direct, list, "تعذّر فتح إعدادات البطارية");
    }

    /** إعدادات «التشغيل التلقائي» الخاصة ببعض الشركات (شاومي، أوبو، فيفو، هواوي، سامسونج…) */
    @JavascriptInterface
    public void openVendorAutostart() {
        String[][] known = {
                {"com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"},
                {"com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"},
                {"com.oplus.safecenter", "com.oplus.safecenter.permission.startup.StartupAppListActivity"},
                {"com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"},
                {"com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"},
                {"com.huawei.systemmanager", "com.huawei.systemmanager.optimize.process.ProtectActivity"},
                {"com.samsung.android.lool", "com.samsung.android.sm.ui.battery.BatteryActivity"},
                {"com.asus.mobilemanager", "com.asus.mobilemanager.MainActivity"},
                {"com.letv.android.letvsafe", "com.letv.android.letvsafe.AutobootManageActivity"},
        };
        PackageManager pm = a.getPackageManager();
        for (String[] k : known) {
            Intent i = new Intent().setComponent(new ComponentName(k[0], k[1])).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if (pm.resolveActivity(i, 0) != null) {
                try { a.startActivity(i); return; } catch (Exception ignored) { }
            }
        }
        open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + a.getPackageName())),
                new Intent(Settings.ACTION_SETTINGS), "لا توجد إعدادات تشغيل تلقائي خاصة بهذا الجهاز");
    }

    /** يفعّل (أو يلغي) كون الساعة «الشاشة الرئيسية» ثم يفتح اختيار التطبيق الرئيسي */
    @JavascriptInterface
    public void makeHome() {
        PackageManager pm = a.getPackageManager();
        ComponentName alias = new ComponentName(a, a.getPackageName() + ".HomeAlias");
        boolean home = isHome();
        pm.setComponentEnabledSetting(alias, home ? PackageManager.COMPONENT_ENABLED_STATE_DISABLED : PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
        if (home) { toast("لم تعد الساعة الشاشة الرئيسية"); return; }
        Intent pick = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
        open(new Intent(Settings.ACTION_HOME_SETTINGS), Intent.createChooser(pick, "اختر «ساعة المسجد» كشاشة رئيسية"),
                "اضغط زر الشاشة الرئيسية واختر «ساعة المسجد» ثم «دائماً»");
    }

    /** تثبيت الشاشة (kiosk): يمنع الخروج بأزرار النظام. بدون «مالك الجهاز» يطلب أندرويد تأكيداً، ويُلغى بالضغط المطوّل على رجوع + نظرة عامة. */
    @JavascriptInterface
    public void setPinned(final boolean on) {
        Prefs.setPinned(a, on);
        a.runOnUiThread(() -> a.applyLockTask(on, true));
    }

    /** يلغي وضع «مالك الجهاز» (إن ضُبط بأمر adb) فيعود الجهاز عادياً ويمكن حذف التطبيق */
    @JavascriptInterface
    public void clearDeviceOwner() {
        a.runOnUiThread(() -> {
            try {
                a.applyLockTask(false, true);
                Prefs.setPinned(a, false);
                DevicePolicyManager dpm = (DevicePolicyManager) a.getSystemService(Context.DEVICE_POLICY_SERVICE);
                if (dpm != null && dpm.isDeviceOwnerApp(a.getPackageName())) dpm.clearDeviceOwnerApp(a.getPackageName());
                toast("أُلغي وضع مالك الجهاز");
            } catch (Exception e) { toast("تعذّر الإلغاء"); }
        });
    }

    // ——— تنبيهات الأذان (وضع المصلي) ———

    /** يطلب إذن الإشعارات (أندرويد ١٣ فأحدث)، أو يفتح إعداداتها إن رُفض سابقاً */
    @JavascriptInterface
    public void requestNotifications() {
        if (PrayerAlarms.notificationsAllowed(a)) { toast("الإشعارات مسموحة ✓"); return; }
        a.runOnUiThread(() -> a.askNotificationPermission());
    }

    /** يفتح صفحة «المنبّهات والتذكيرات» (أندرويد ١٢ فأحدث) ليُسمح بالتنبيه في الدقيقة نفسها */
    @JavascriptInterface
    public void requestExactAlarms() {
        if (PrayerAlarms.canExact(a)) { toast("المنبّهات الدقيقة مسموحة ✓"); return; }
        if (Build.VERSION.SDK_INT >= 31) {
            open(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + a.getPackageName())),
                    new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + a.getPackageName())),
                    "افتح إعدادات التطبيق ← المنبّهات والتذكيرات");
        }
    }

    @JavascriptInterface
    public void openNotificationSettings() {
        Intent i;
        if (Build.VERSION.SDK_INT >= 26) i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, a.getPackageName());
        else i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + a.getPackageName()));
        open(i, new Intent(Settings.ACTION_SETTINGS), "تعذّر فتح إعدادات الإشعارات");
    }

    /** JSON: [{id, at, kind, title, body}] — يُرجع عدد المواعيد المحفوظة */
    @JavascriptInterface
    public int scheduleAlarms(String json) {
        PrayerAlarms.ensureChannels(a);
        return PrayerAlarms.save(a, json);
    }

    @JavascriptInterface public void clearAlarms() { PrayerAlarms.clear(a); }

    /** إشعار تجريبي فوري بصوت القناة المختارة */
    @JavascriptInterface
    public void testNotification(String kind) {
        if (!PrayerAlarms.notificationsAllowed(a)) { requestNotifications(); return; }
        PrayerAlarms.ensureChannels(a);
        try {
            JSONObject o = new JSONObject().put("kind", kind == null ? "adhan" : kind)
                    .put("title", "تجربة: حان الآن أذان الظهر").put("body", "هكذا يصلك تنبيه الأذان والتطبيق مغلق.");
            PrayerAlarms.show(a, o);
        } catch (Exception ignored) { }
    }

    @JavascriptInterface public void exitApp() { a.runOnUiThread(() -> a.exitApp()); }
    @JavascriptInterface public void reload() { a.applyModeAndReload(); }
    @JavascriptInterface public void toastMessage(String m) { toast(m); }

    // ——— الإصدار ١٦٫٥: تحديث التطبيق عن بعد ———
    /** {name, code, flavor, canInstall, owner} */
    @JavascriptInterface
    public String appVersion() {
        JSONObject o = new JSONObject();
        try {
            android.content.pm.PackageInfo pi = a.getPackageManager().getPackageInfo(a.getPackageName(), 0);
            o.put("name", pi.versionName);
            o.put("code", Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode);
            o.put("flavor", BuildConfig.FLAVOR);
            o.put("canInstall", Updater.canInstall(a));
            o.put("owner", Updater.deviceOwner(a));
            o.put("updateMode", Updater.mode(a));
            o.put("canReopen", Updater.canReopen(a));
            o.put("sdk", Build.VERSION.SDK_INT);
            o.put("release", Build.VERSION.RELEASE);
            o.put("model", Build.MANUFACTURER + " " + Build.MODEL);
        } catch (Exception ignored) {}
        return o.toString();
    }
    /** ينزّل ملف APK من الرابط (https فقط) ويثبّته: بصمت لمالك الجهاز، أو بشاشة التثبيت */
    @JavascriptInterface public void installUpdate(String url) { Updater.start(a, url); }
    @JavascriptInterface public String updateState() { return Updater.state(); }

    /** الإصدار ١٤: مشاركة نص (جدول الشهر) عبر واتساب أو غيره */
    @JavascriptInterface
    public void shareText(final String text) {
        a.runOnUiThread(() -> {
            try {
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("text/plain");
                i.putExtra(Intent.EXTRA_TEXT, text);
                a.startActivity(Intent.createChooser(i, "مشاركة الجدول"));
            } catch (Exception e) { toast("تعذّرت المشاركة"); }
        });
    }

    /** الإصدار ١٤: مشاركة صورة PNG (جدول الشهر) مرسلة من الصفحة بترميز base64 */
    @JavascriptInterface
    public void shareImage(final String base64, final String name) {
        a.runOnUiThread(() -> {
            try {
                byte[] bytes = android.util.Base64.decode(base64, android.util.Base64.DEFAULT);
                java.io.File dir = new java.io.File(a.getCacheDir(), "share");
                if (!dir.exists()) dir.mkdirs();
                String safe = (name == null || name.isEmpty() ? "mosque-month" : name.replaceAll("[^A-Za-z0-9._-]", "_")) + ".png";
                java.io.File f = new java.io.File(dir, safe);
                java.io.FileOutputStream out = new java.io.FileOutputStream(f);
                out.write(bytes);
                out.close();
                // FileProvider عبر الانعكاس حتى يُترجم الكود مقابل android.jar وحده
                Uri uri = (Uri) Class.forName("androidx.core.content.FileProvider")
                        .getMethod("getUriForFile", android.content.Context.class, String.class, java.io.File.class)
                        .invoke(null, a, a.getPackageName() + ".fileprovider", f);
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("image/png");
                i.putExtra(Intent.EXTRA_STREAM, uri);
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                a.startActivity(Intent.createChooser(i, "مشاركة الجدول"));
            } catch (Exception e) { toast("تعذّرت مشاركة الصورة"); }
        });
    }

    private void open(final Intent first, final Intent second, final String fail) {
        a.runOnUiThread(() -> {
            try { first.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); a.startActivity(first); return; } catch (Exception ignored) { }
            try { second.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); a.startActivity(second); return; } catch (Exception ignored) { }
            Toast.makeText(a, fail, Toast.LENGTH_LONG).show();
        });
    }

    private void toast(final String m) {
        a.runOnUiThread(() -> Toast.makeText(a, m, Toast.LENGTH_SHORT).show());
    }
}
