package om.mosque.clock;

import android.app.UiModeManager;
import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.os.Build;
import android.util.DisplayMetrics;
import android.webkit.WebView;

/** كشف نوع الجهاز: تلفاز/صندوق ← «شاشة المسجد»، جوال ← «المصلي»، لوحي ← «تابلت». */
final class DeviceInfo {
    private DeviceInfo() {}

    static boolean isTv(Context c) {
        UiModeManager m = (UiModeManager) c.getSystemService(Context.UI_MODE_SERVICE);
        if (m != null && m.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION) return true;
        PackageManager pm = c.getPackageManager();
        if (pm.hasSystemFeature(PackageManager.FEATURE_LEANBACK)) return true;
        if (pm.hasSystemFeature("android.software.leanback_only")) return true;
        if (Build.VERSION.SDK_INT >= 21 && pm.hasSystemFeature(PackageManager.FEATURE_TELEVISION)) return true;
        // صناديق رخيصة لا تعلن أنها تلفاز: لا شاشة لمس = تُدار بالريموت
        return !pm.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN);
    }

    static int smallestWidthDp(Context c) { return c.getResources().getConfiguration().smallestScreenWidthDp; }

    static String detectMode(Context c) {
        if (isTv(c)) return "screen";
        return smallestWidthDp(c) >= 600 ? "tablet" : "phone";
    }

    /** قطر الشاشة التقريبي بالبوصة (للمعلومة فقط؛ التلفاز يعلن كثافة اصطلاحية) */
    static double diagonalInches(Context c) {
        DisplayMetrics dm = c.getResources().getDisplayMetrics();
        double w = dm.widthPixels / (double) dm.xdpi, h = dm.heightPixels / (double) dm.ydpi;
        return Math.round(Math.sqrt(w * w + h * h) * 10) / 10.0;
    }

    static String appVersion(Context c) {
        try {
            PackageInfo pi = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
            return pi.versionName;
        } catch (Exception e) { return "?"; }
    }

    /** الإصدار ١٥٫١: ذاكرة الجهاز بالميغابايت (0 إن تعذّر) */
    static int ramMb(Context c) {
        try {
            android.app.ActivityManager am = (android.app.ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
            android.app.ActivityManager.MemoryInfo mi = new android.app.ActivityManager.MemoryInfo();
            am.getMemoryInfo(mi);
            return (int) (mi.totalMem / (1024L * 1024L));
        } catch (Exception e) { return 0; }
    }

    /** الإصدار ١٥٫١: هل يعلن النظام أن الجهاز محدود الذاكرة */
    static boolean lowRam(Context c) {
        try {
            android.app.ActivityManager am = (android.app.ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
            return am != null && am.isLowRamDevice();
        } catch (Exception e) { return false; }
    }

    /** الإصدار ١٥٫١: الدقة الفعلية للإخراج بالبكسل (أكبر بُعد)، مثل 1920 أو 3840 */
    @SuppressWarnings("deprecation")
    static int displayPx(Context c) {
        try {
            android.view.WindowManager wm = (android.view.WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
            android.graphics.Point p = new android.graphics.Point();
            wm.getDefaultDisplay().getRealSize(p);
            return Math.max(p.x, p.y);
        } catch (Exception e) { return 0; }
    }

    /** الإصدار ١٥٫١: معدل تحديث الشاشة الحالي (Hz) */
    @SuppressWarnings("deprecation")
    static int refreshHz(Context c) {
        try {
            android.view.WindowManager wm = (android.view.WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
            return Math.round(wm.getDefaultDisplay().getRefreshRate());
        } catch (Exception e) { return 0; }
    }

    /**
     * الإصدار ١٥٫١: رقم وضع عرض بدقة 1080p (أكبر بُعد 1920) بأقرب معدل تحديث للحالي، أو 0 إن لم يوجد
     * أو كانت الشاشة لا تدعم أعلى من 1080p أصلاً. يعطي الرقم نفسه قبل التحويل وبعده، فلا يتكرر تبديل الوضع.
     */
    @SuppressWarnings("deprecation")
    static int mode1080Id(Context c) {
        if (Build.VERSION.SDK_INT < 23) return 0;
        try {
            android.view.WindowManager wm = (android.view.WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
            android.view.Display d = wm.getDefaultDisplay();
            android.view.Display.Mode cur = d.getMode();
            android.view.Display.Mode[] all = d.getSupportedModes();
            int maxPx = 0;
            for (android.view.Display.Mode m : all) maxPx = Math.max(maxPx, Math.max(m.getPhysicalWidth(), m.getPhysicalHeight()));
            if (maxPx <= 1920) return 0; // الشاشة ليست 4K أصلاً
            android.view.Display.Mode best = null;
            for (android.view.Display.Mode m : all) {
                if (Math.max(m.getPhysicalWidth(), m.getPhysicalHeight()) != 1920) continue;
                if (best == null || Math.abs(m.getRefreshRate() - cur.getRefreshRate()) < Math.abs(best.getRefreshRate() - cur.getRefreshRate())) best = m;
            }
            return best == null ? 0 : best.getModeId();
        } catch (Exception e) { return 0; }
    }

    /** الإصدار الرئيسي لمحرك WebView (مثل 120)، أو 0 إن تعذّر */
    static int webViewMajor(Context c) {
        try {
            PackageInfo pi = Build.VERSION.SDK_INT >= 26 ? WebView.getCurrentWebViewPackage() : null;
            String v = pi != null ? pi.versionName : null;
            if (v == null) {
                String ua = android.webkit.WebSettings.getDefaultUserAgent(c);
                java.util.regex.Matcher m = java.util.regex.Pattern.compile("Chrome/(\\d+)").matcher(ua);
                return m.find() ? Integer.parseInt(m.group(1)) : 0;
            }
            return Integer.parseInt(v.split("\\.")[0]);
        } catch (Exception e) { return 0; }
    }
}
