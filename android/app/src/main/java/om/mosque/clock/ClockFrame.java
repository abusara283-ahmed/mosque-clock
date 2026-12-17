package om.mosque.clock;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.SystemClock;
import android.provider.Settings;

import org.json.JSONObject;

/**
 * الإصدار ١٧٫١١: سجلّ دائم لقفزات ساعة الجهاز، حتى لا يفسد تعلّم الانحراف.
 *
 * المشكلة: حين يتصل الجهاز بالإنترنت يضبط أندرويد ساعته فجأة (التاريخ والوقت التلقائي).
 * الصفحة تكشف القفزة بالساعة الرتيبة إن كانت تعمل لحظتها، لكن إن حدثت وهي مغلقة
 * (إعادة تحميل يومية، إعادة تشغيل التطبيق) ضاعت، فتعلّمت الصفحة انحرافاً قريباً من الصفر.
 *
 * الحل: يُحفظ هنا (ساعة الجهاز − الساعة الرتيبة) بعد كل فحص، ويُضاف أي تغيّر فيه إلى مجموع
 * القفزات «shift». يُستدعى عند الإقلاع، وعند إشعار تغيّر الوقت TIME_SET (ولو كانت الصفحة مغلقة)،
 * ومن الصفحة كل خمس ثوانٍ. وبعد كل إقلاع يُسجَّل إن كان الجهاز متصلاً بالشبكة والوقت التلقائي مفعّلاً،
 * لأن أندرويد قد يضبط الساعة حينها قبل أن يبدأ التطبيق (قفزة لا تُعرف).
 */
final class ClockFrame {
    private ClockFrame() {}
    private static final long MIN_STEP = 300; // أقل قفزة تُحتسب (م.ث)

    private static SharedPreferences p(Context c) { return c.getSharedPreferences("mosque_clock_time", Context.MODE_PRIVATE); }

    static synchronized void track(Context c) {
        try {
            SharedPreferences sp = p(c);
            long el = SystemClock.elapsedRealtime(), b = System.currentTimeMillis() - el;
            long lastEl = sp.getLong("el", -1), lastB = sp.getLong("b", 0), shift = sp.getLong("shift", 0);
            int boots = sp.getInt("boots", 0), steps = sp.getInt("steps", 0);
            boolean unsure = sp.getBoolean("unsure", false);
            SharedPreferences.Editor e = sp.edit();
            boolean newBoot = lastEl < 0 || el + 2000 < lastEl, changed = newBoot || el - lastEl > 600000L;
            if (newBoot) {
                // إقلاع جديد: لا يُعرف ما حدث للساعة قبله، إلا أنها لم تُضبط من الشبكة إن لم تكن متصلة أو كان الوقت التلقائي متوقفاً
                boots++;
                unsure = lastEl >= 0 && autoTime(c) && online(c);
                e.putInt("boots", boots).putBoolean("unsure", unsure);
            } else {
                long d = b - lastB;
                if (Math.abs(d) >= MIN_STEP) { shift += d; steps++; e.putLong("shift", shift).putInt("steps", steps); changed = true; }
                else b = lastB; // فروق القراءة الصغيرة لا تتراكم
            }
            // الكتابة عند التغيّر أو كل عشر دقائق فقط (لكشف الإقلاع يكفي أن يبقى المحفوظ أقل من الحالي)
            if (changed) e.putLong("b", b).putLong("el", el).apply();
        } catch (Exception ignored) { }
    }

    static String json(Context c) {
        track(c);
        try {
            SharedPreferences sp = p(c);
            return new JSONObject().put("shift", sp.getLong("shift", 0)).put("boots", sp.getInt("boots", 0))
                .put("steps", sp.getInt("steps", 0)).put("unsure", sp.getBoolean("unsure", false))
                .put("autoTime", autoTime(c)).toString();
        } catch (Exception e) { return ""; }
    }

    static boolean autoTime(Context c) {
        try { return Settings.Global.getInt(c.getContentResolver(), Settings.Global.AUTO_TIME, 1) == 1; } catch (Exception e) { return true; }
    }
    private static boolean online(Context c) {
        try {
            ConnectivityManager cm = (ConnectivityManager) c.getApplicationContext().getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return true;
            Network n = cm.getActiveNetwork();
            if (n == null) return false;
            NetworkCapabilities nc = cm.getNetworkCapabilities(n);
            return nc != null && nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        } catch (Exception e) { return true; }
    }
}
