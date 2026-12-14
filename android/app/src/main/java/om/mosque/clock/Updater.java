package om.mosque.clock;

import android.app.PendingIntent;
import android.app.admin.DevicePolicyManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;


import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * الإصدار ١٦٫٥: تحديث التطبيق عن بعد.
 * تنزّل الصفحة رابط ملف APK الأحدث (من صفحة إصدارات المشروع أو رابط يختاره المسؤول)، فيُنزَّل هنا إلى مجلد مؤقت ثم يُثبَّت
 * بجلسة PackageInstaller (لا بشاشة «فتح ملف APK» التي تنتهي بنافذة «تم تثبيت التطبيق» وتبقى فوق الساعة):
 *  - «مالك الجهاز»: صامت تماماً على كل الإصدارات.
 *  - أندرويد ١٢ فأحدث: صامت أيضاً، لأن التطبيق يحدّث نفسه (USER_ACTION_NOT_REQUIRED مع إذن UPDATE_PACKAGES_WITHOUT_USER_ACTION).
 *  - غير ذلك: نافذة تأكيد واحدة («تحديث») ثم لا شيء بعدها.
 *  وإن لم يُسمح للتطبيق بتثبيت التطبيقات (أندرويد ٨ فأحدث) تُفتح شاشة السماح أولاً.
 * الإصدار ١٧٫٨: بعد التثبيت يعيد BootReceiver (MY_PACKAGE_REPLACED) فتح الساعة وحدها. أندرويد ١٠ فأحدث يسمح بذلك
 * إن مُنح إذن «الظهور فوق التطبيقات»، أو كانت الساعة الشاشة الرئيسية، أو مالكة الجهاز.
 * التحديث لا يمرّ إلا إن كان موقّعاً بمفتاح التطبيق نفسه (أندرويد يرفض غير ذلك)، فلا يمكن استبداله بتطبيق آخر.
 * الحالة تُقرأ من الصفحة بـ AndroidClock.updateState().
 */
final class Updater {
    private Updater() {}
    private static volatile String state = "{\"step\":\"idle\"}";
    private static volatile boolean busy = false;

    static String state() { return state; }

    private static void set(String step, String msg, int pct) {
        JSONObject o = new JSONObject();
        try { o.put("step", step); o.put("msg", msg == null ? "" : msg); o.put("pct", pct); o.put("at", System.currentTimeMillis()); } catch (Exception ignored) {}
        state = o.toString();
        android.util.Log.i("MosqueClock", "update: " + step + " " + (msg == null ? "" : msg));
    }

    static boolean deviceOwner(Context c) {
        DevicePolicyManager dpm = (DevicePolicyManager) c.getSystemService(Context.DEVICE_POLICY_SERVICE);
        return dpm != null && dpm.isDeviceOwnerApp(c.getPackageName());
    }

    static boolean canInstall(Context c) {
        if ("play".equals(BuildConfig.FLAVOR)) return false; // نسخة المتجر تتحدث من المتجر
        if (deviceOwner(c)) return true;
        return Build.VERSION.SDK_INT < 26 || c.getPackageManager().canRequestPackageInstalls();
    }

    static void start(final MainActivity a, final String url) {
        if ("play".equals(BuildConfig.FLAVOR)) { set("error", "نسخة المتجر تتحدث من Google Play", 0); return; }
        if (url == null || !url.startsWith("https://")) { set("error", "رابط التحديث يجب أن يبدأ بـ https://", 0); return; }
        if (busy) return;
        busy = true;
        set("download", "جارٍ تنزيل التحديث…", 0);
        new Thread(() -> {
            try {
                File dir = new File(a.getCacheDir(), "update");
                if (!dir.isDirectory() && !dir.mkdirs()) throw new Exception("no dir");
                File f = new File(dir, "mosque-clock-update.apk");
                download(url, f);
                set("install", "اكتمل التنزيل، جارٍ التثبيت…", 100);
                a.runOnUiThread(() -> install(a, f));
            } catch (Exception e) {
                set("error", "تعذّر تنزيل التحديث: " + e.getMessage(), 0);
            } finally {
                busy = false;
            }
        }, "mc-update").start();
    }

    private static void download(String url, File out) throws Exception {
        String u = url;
        for (int hop = 0; hop < 6; hop++) { // روابط GitHub تحوّل إلى خادم الملفات
            HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(20000); c.setReadTimeout(30000);
            c.setRequestProperty("User-Agent", "mosque-clock-updater");
            int code = c.getResponseCode();
            if (code >= 300 && code < 400) {
                String loc = c.getHeaderField("Location"); c.disconnect();
                if (loc == null || !loc.startsWith("https://")) throw new Exception("تحويل غير آمن");
                u = loc; continue;
            }
            if (code != 200) { c.disconnect(); throw new Exception("HTTP " + code); }
            long total = c.getContentLengthLong(), got = 0; int last = -1;
            try (InputStream in = c.getInputStream(); OutputStream os = new FileOutputStream(out)) {
                byte[] buf = new byte[64 * 1024]; int n;
                while ((n = in.read(buf)) > 0) {
                    os.write(buf, 0, n); got += n;
                    int pct = total > 0 ? (int) (got * 100 / total) : 0;
                    if (pct != last) { last = pct; set("download", "جارٍ تنزيل التحديث…", pct); }
                }
            } finally { c.disconnect(); }
            if (got < 100 * 1024) throw new Exception("الملف صغير جداً، ليس تطبيقاً");
            return;
        }
        throw new Exception("تحويلات كثيرة");
    }

    private static void install(MainActivity a, File f) {
        try {
            if (!deviceOwner(a) && Build.VERSION.SDK_INT >= 26 && !a.getPackageManager().canRequestPackageInstalls()) {
                set("permission", "اسمح لساعة المسجد بتثبيت التحديثات، ثم ارجع واضغط «تنزيل التحديث وتثبيته» مرة أخرى", 100);
                Intent p = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.getPackageName()));
                p.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                a.startActivity(p);
                return;
            }
            Prefs.markReopenAfterUpdate(a);
            try {
                session(a, f);
            } catch (Exception e) {
                // بعض الأجهزة القديمة أو المعدّلة ترفض الجلسة: نرجع لشاشة التثبيت المعتادة
                viewIntent(a, f);
            }
        } catch (Exception e) {
            Prefs.clearReopenAfterUpdate(a);
            set("error", "تعذّر بدء التثبيت: " + e.getMessage(), 0);
        }
    }

    /** طريقة ما قبل ١٧٫٨: شاشة تثبيت ملف APK (تنتهي بنافذة «تم تثبيت التطبيق»). احتياط فقط. */
    private static void viewIntent(MainActivity a, File f) throws Exception {
        // FileProvider عبر الانعكاس حتى يُترجم الكود مقابل android.jar وحده (كما في ClockBridge)
        Uri uri = (Uri) Class.forName("androidx.core.content.FileProvider")
                .getMethod("getUriForFile", android.content.Context.class, String.class, File.class)
                .invoke(null, a, a.getPackageName() + ".fileprovider", f);
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(uri, "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        a.startActivity(i);
        set("prompt", "اضغط «تحديث» في شاشة أندرويد لإكمال التثبيت", 100);
    }

    /** كيف سيُثبَّت التحديث على هذا الجهاز: owner (صامت) | silent (صامت، أندرويد ١٢+) | confirm (تأكيد واحد) | none */
    static String mode(Context c) {
        if ("play".equals(BuildConfig.FLAVOR)) return "none";
        if (deviceOwner(c)) return "owner";
        return Build.VERSION.SDK_INT >= 31 ? "silent" : "confirm";
    }

    /** هل تستطيع الساعة أن تفتح نفسها بعد التحديث (وبعد الإقلاع) دون لمس؟ */
    static boolean canReopen(Context c) {
        if (Build.VERSION.SDK_INT < 29 || deviceOwner(c)) return true;
        if (Settings.canDrawOverlays(c)) return true;
        Intent h = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
        android.content.pm.ResolveInfo r = c.getPackageManager().resolveActivity(h, android.content.pm.PackageManager.MATCH_DEFAULT_ONLY);
        return r != null && r.activityInfo != null && c.getPackageName().equals(r.activityInfo.packageName);
    }

    /** نتيجة الجلسة تصل إلى UpdateReceiver: طلب تأكيد، أو نجاح (والتطبيق يُعاد تشغيله)، أو فشل */
    static void onStatus(Context c, Intent intent) {
        int st = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirm != null) {
                confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try { c.startActivity(confirm); } catch (Exception e) { set("error", "تعذّر فتح نافذة التأكيد: " + e.getMessage(), 0); return; }
            }
            set("prompt", "اضغط «تحديث» في نافذة أندرويد، وتعود الساعة وحدها بعد التثبيت", 100);
        } else if (st == PackageInstaller.STATUS_SUCCESS) {
            set("silent", "ثُبّت التحديث، وتعود الساعة وحدها بعد ثوانٍ", 100);
        } else {
            Prefs.clearReopenAfterUpdate(c);
            String m = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
            set("error", st == PackageInstaller.STATUS_FAILURE_ABORTED ? "أُلغي التحديث" : "تعذّر التثبيت" + (m != null ? ": " + m : ""), 0);
        }
    }

    /**
     * التثبيت بجلسة PackageInstaller. لمالك الجهاز صامت دائماً. وفي أندرويد ١٢ فأحدث نطلب «بلا تأكيد» لأن التطبيق يحدّث نفسه؛
     * إن لم يسمح النظام بذلك يصل STATUS_PENDING_USER_ACTION فنفتح نافذة التأكيد (زر «تحديث» واحد بلا شاشة «تم التثبيت» بعده).
     */
    static void session(Context a, File f) throws Exception {
        PackageInstaller pi = a.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        sp.setAppPackageName(a.getPackageName());
        if (Build.VERSION.SDK_INT >= 31) sp.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = pi.createSession(sp);
        try (PackageInstaller.Session s = pi.openSession(id)) {
            try (InputStream in = new FileInputStream(f); OutputStream out = s.openWrite("app", 0, f.length())) {
                byte[] buf = new byte[64 * 1024]; int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                s.fsync(out);
            }
            // نية صريحة (مطلوبة لـ PendingIntent قابل للتعديل في أندرويد ١٤ فأحدث)، والنظام يضيف إليها نتيجة الجلسة
            Intent done = new Intent(a, UpdateReceiver.class).setAction(UpdateReceiver.ACTION);
            int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            PendingIntent pend = PendingIntent.getBroadcast(a, id, done, fl);
            s.commit(pend.getIntentSender());
        }
        set("install", "يُثبَّت التحديث الآن…", 100);
    }
}
