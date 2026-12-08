package om.mosque.clock;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.InputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * الإصدار ١٦٫١٠: قياس انحراف ساعة الجهاز عن التوقيت الدقيق دون أي مكتبة.
 * - NTP (SNTP) من عدة خوادم ويُختار أقصرها زمن ذهاب وإياب؛ وإن حُجب منفذ ١٢٣ فـ HTTPS
 *   (cloudflare trace بدقة الملّي ثانية، ثم ترويسة Date بدقة الثانية).
 * - يعيد القياس فور التقاط الشبكة (NetworkCallback) دون حاجة لفتح أي شيء.
 * - يحفظ لحظة القياس على الساعة الرتيبة (elapsedRealtime) فلا يتأثر بتغيير ساعة الجهاز.
 * - الصفحة تقرأ النتيجة عبر AndroidClock.timeSync() وتبني النموذج الكامل (التعويض والتصحيح المجدول) في timesync.js،
 *   ثم تعيد الفارق المصحّح عبر setTimeState فيرسله /api/time للشاشات التابعة والجوال.
 * - أحداث الجوال (مزامنة بوقت الجوال أو ضبط يدوي) تُصفّ هنا وتأخذها الصفحة عبر timeEvents().
 */
final class TimeSync {
    private static final String[] SERVERS = { "time.google.com", "time.cloudflare.com", "pool.ntp.org" };
    private static volatile long offset, rtt, at, atElapsed, acc;
    private static volatile String server = "", kind = "";
    private static volatile boolean running;
    private static volatile long lastTry;

    // الحالة المصحّحة من الصفحة (لـ /api/time)
    private static volatile long corrOffset = 0, corrAcc = -1;
    private static volatile String corrSrc = "device", corrLevel = "gray";
    private static final List<String> events = new ArrayList<>();

    static String json() {
        try {
            JSONObject o = new JSONObject().put("running", running).put("lastTry", lastTry);
            if (at != 0) {
                o.put("offset", offset).put("rtt", rtt).put("at", at).put("server", server).put("kind", kind).put("acc", acc)
                 .put("age", SystemClock.elapsedRealtime() - atElapsed);
            }
            return o.toString();
        } catch (Exception e) { return ""; }
    }

    static void refresh() {
        synchronized (TimeSync.class) { if (running) return; running = true; }
        lastTry = System.currentTimeMillis();
        new Thread(() -> {
            try {
                if (!ntpBest()) { if (!traceCloudflare()) dateHeader(); }
            } finally { running = false; }
        }, "mc-timesync").start();
    }

    // ——— إعادة القياس فور عودة الشبكة ———
    private static boolean watching;
    static synchronized void watchNetwork(Context c) {
        if (watching) return;
        try {
            ConnectivityManager cm = (ConnectivityManager) c.getApplicationContext().getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null || Build.VERSION.SDK_INT < 24) return;
            final Handler h = new Handler(Looper.getMainLooper());
            cm.registerDefaultNetworkCallback(new ConnectivityManager.NetworkCallback() {
                @Override public void onAvailable(Network n) { h.postDelayed(TimeSync::refresh, 3000); }
            });
            watching = true;
        } catch (Exception ignored) { }
    }

    // ——— NTP ———
    private static boolean ntpBest() {
        long bestRtt = Long.MAX_VALUE, bestOff = 0, bestEl = 0; String best = null;
        for (String s : SERVERS) {
            long[] r = query(s);
            if (r != null && r[1] < bestRtt) { bestRtt = r[1]; bestOff = r[0]; bestEl = r[2]; best = s; }
            if (best != null && bestRtt < 60) break; // قياس ممتاز يكفي
        }
        if (best == null) return false;
        save(bestOff, bestRtt, bestEl, best, "ntp", bestRtt / 2 + 20);
        return true;
    }

    private static void save(long off, long r, long el, String srv, String k, long a) {
        offset = off; rtt = r; atElapsed = el; server = srv; kind = k; acc = a;
        at = System.currentTimeMillis();
    }

    /** {offset, rtt, elapsed} أو null */
    private static long[] query(String host) {
        try (DatagramSocket sock = new DatagramSocket()) {
            sock.setSoTimeout(4000);
            InetAddress addr = InetAddress.getByName(host);
            byte[] buf = new byte[48];
            buf[0] = 0x1B; // LI=0, VN=3, Mode=3 (عميل)
            long t1 = System.currentTimeMillis(), e1 = SystemClock.elapsedRealtime();
            writeTs(buf, 40, t1);
            sock.send(new DatagramPacket(buf, buf.length, addr, 123));
            DatagramPacket resp = new DatagramPacket(buf, buf.length);
            sock.receive(resp);
            long e4 = SystemClock.elapsedRealtime();
            long t4 = t1 + (e4 - e1); // نهاية القياس بالساعة الرتيبة (لا تتأثر بقفزة أثناءه)
            int stratum = buf[1] & 0xff;
            if (stratum == 0 || stratum > 15) return null; // «قبلة الموت» أو خادم غير متزامن
            long t2 = readTs(buf, 32), t3 = readTs(buf, 40);
            if (t2 <= 0 || t3 <= 0) return null;
            long off = ((t2 - t1) + (t3 - t4)) / 2;
            long r = (t4 - t1) - (t3 - t2);
            if (r < 0 || r > 3000) return null;
            return new long[] { off, r, e4 };
        } catch (Exception e) { return null; }
    }

    // ——— HTTPS ———
    private static boolean traceCloudflare() {
        HttpURLConnection c = null;
        try {
            long t1 = System.currentTimeMillis(), e1 = SystemClock.elapsedRealtime();
            c = (HttpURLConnection) new URL("https://www.cloudflare.com/cdn-cgi/trace").openConnection();
            c.setConnectTimeout(5000); c.setReadTimeout(5000); c.setUseCaches(false);
            String body;
            try (InputStream in = c.getInputStream()) {
                byte[] b = new byte[4096]; int n, len = 0;
                while ((n = in.read(b, len, b.length - len)) > 0) { len += n; if (len >= b.length) break; }
                body = new String(b, 0, len, StandardCharsets.UTF_8);
            }
            long e2 = SystemClock.elapsedRealtime(), t2 = t1 + (e2 - e1);
            for (String line : body.split("\n")) {
                if (line.startsWith("ts=")) {
                    long srv = (long) (Double.parseDouble(line.substring(3).trim()) * 1000);
                    long r = t2 - t1;
                    save(srv + r / 2 - t2, r, e2, "cloudflare.com", "https", r / 2 + 40);
                    return true;
                }
            }
        } catch (Exception ignored) {
        } finally { if (c != null) c.disconnect(); }
        return false;
    }

    private static boolean dateHeader() {
        HttpURLConnection c = null;
        try {
            long t1 = System.currentTimeMillis(), e1 = SystemClock.elapsedRealtime();
            c = (HttpURLConnection) new URL("https://www.google.com/generate_204").openConnection();
            c.setConnectTimeout(5000); c.setReadTimeout(5000); c.setUseCaches(false); c.setRequestMethod("HEAD");
            c.getResponseCode();
            long srv = c.getHeaderFieldDate("Date", 0);
            long e2 = SystemClock.elapsedRealtime(), t2 = t1 + (e2 - e1);
            if (srv <= 0) return false;
            long r = t2 - t1;
            // دقة الترويسة ثانية: نأخذ منتصف الثانية
            save(srv + 500 + r / 2 - t2, r, e2, "google.com", "https", r / 2 + 600);
            return true;
        } catch (Exception e) { return false; }
        finally { if (c != null) c.disconnect(); }
    }

    // ——— الحالة المصحّحة وأحداث الجوال ———
    static void setState(String json) {
        try {
            JSONObject o = new JSONObject(json);
            corrOffset = o.optLong("offset", 0); corrAcc = o.optLong("acc", -1);
            corrSrc = o.optString("src", "device"); corrLevel = o.optString("level", "gray");
        } catch (Exception ignored) { }
    }
    /** لـ /api/time: الوقت المصحّح، ووقت الجهاز الخام (لمزامنة الجوال)، والدقة المقدّرة */
    static String apiTime() {
        long raw = System.currentTimeMillis();
        try {
            return new JSONObject().put("now", raw + corrOffset).put("raw", raw).put("acc", corrAcc).put("src", corrSrc).put("level", corrLevel).toString();
        } catch (Exception e) { return "{\"now\":" + raw + "}"; }
    }
    static void addEvent(JSONObject e) {
        synchronized (events) { if (events.size() < 20) events.add(e.toString()); }
    }
    static String takeEvents() {
        synchronized (events) {
            JSONArray a = new JSONArray();
            for (String s : events) { try { a.put(new JSONObject(s)); } catch (Exception ignored) { } }
            events.clear();
            return a.toString();
        }
    }

    private static final long OFFSET_1900 = 2208988800L;
    private static long readTs(byte[] b, int o) {
        long sec = 0, frac = 0;
        for (int i = 0; i < 4; i++) sec = (sec << 8) | (b[o + i] & 0xff);
        for (int i = 4; i < 8; i++) frac = (frac << 8) | (b[o + i] & 0xff);
        return (sec - OFFSET_1900) * 1000L + (frac * 1000L) / 0x100000000L;
    }
    private static void writeTs(byte[] b, int o, long ms) {
        long sec = ms / 1000L + OFFSET_1900, frac = (ms % 1000L) * 0x100000000L / 1000L;
        for (int i = 3; i >= 0; i--) { b[o + i] = (byte) (sec & 0xff); sec >>= 8; }
        for (int i = 7; i >= 4; i--) { b[o + i] = (byte) (frac & 0xff); frac >>= 8; }
    }
}
