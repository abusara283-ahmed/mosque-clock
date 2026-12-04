package om.mosque.clock;

import android.Manifest;
import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * الإصدار ١٦٫٤: حفظ ملف من الصفحة في مجلد «التنزيلات/ساعة المسجد».
 * WebView في التطبيق لا ينزّل روابط download ولا blob، فكانت أزرار التنزيل (قالب الفتاوى، النسخة الاحتياطية، السجل…) لا تستجيب.
 * - أندرويد ١٠ فأحدث: MediaStore.Downloads بلا أي إذن.
 * - أقدم من ١٠: مجلد التنزيلات العام إن سُمح بالتخزين، وإلا مجلد التطبيق في الذاكرة (ويُطلب الإذن للمرة التالية).
 */
final class FileSaver {
    static final String DIR = "ساعة المسجد";
    private static final int REQ_STORAGE = 42;
    private FileSaver() { }

    static String safeName(String name) {
        String n = name == null ? "" : name.replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]+", "-").trim();
        if (n.isEmpty() || n.startsWith(".")) n = "ملف" + n;
        return n.length() > 120 ? n.substring(n.length() - 120) : n;
    }

    static String save(Activity a, String name, String mime, String text) {
        JSONObject r = new JSONObject();
        try {
            String n = safeName(name);
            String type = mime == null || mime.isEmpty() ? "text/plain" : mime.split(";")[0].trim();
            byte[] data = (text == null ? "" : text).getBytes(StandardCharsets.UTF_8);
            String path;
            if (Build.VERSION.SDK_INT >= 29) {
                ContentResolver cr = a.getContentResolver();
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, n);
                v.put(MediaStore.MediaColumns.MIME_TYPE, type);
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/" + DIR);
                v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                Uri uri = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) throw new Exception("تعذّر إنشاء الملف");
                try (OutputStream o = cr.openOutputStream(uri)) {
                    if (o == null) throw new Exception("تعذّر فتح الملف");
                    o.write(data);
                }
                ContentValues done = new ContentValues();
                done.put(MediaStore.MediaColumns.IS_PENDING, 0);
                cr.update(uri, done, null, null);
                String shown = n;
                try (Cursor c = cr.query(uri, new String[]{MediaStore.MediaColumns.DISPLAY_NAME}, null, null, null)) {
                    if (c != null && c.moveToFirst()) shown = c.getString(0); // إن وُجد ملف بالاسم نفسه يضيف النظام رقماً
                }
                path = "Download/" + DIR + "/" + shown;
            } else {
                File dir;
                boolean granted = Build.VERSION.SDK_INT < 23
                        || a.checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED;
                if (granted) dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), DIR);
                else {
                    dir = new File(a.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), DIR);
                    final Activity act = a;
                    a.runOnUiThread(() -> { try { act.requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, REQ_STORAGE); } catch (Exception ignored) { } });
                }
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("تعذّر إنشاء مجلد التنزيلات");
                File f = unique(dir, n);
                try (FileOutputStream o = new FileOutputStream(f)) { o.write(data); }
                String root = Environment.getExternalStorageDirectory().getAbsolutePath();
                path = f.getAbsolutePath().startsWith(root) ? f.getAbsolutePath().substring(root.length() + 1) : f.getAbsolutePath();
            }
            r.put("ok", true);
            r.put("path", path);
            final String msg = "حُفظ في: " + path;
            a.runOnUiThread(() -> Toast.makeText(a, msg, Toast.LENGTH_LONG).show());
        } catch (Exception e) {
            try { r.put("ok", false); r.put("error", String.valueOf(e.getMessage())); } catch (Exception ignored) { }
        }
        return r.toString();
    }

    private static File unique(File dir, String n) {
        File f = new File(dir, n);
        int dot = n.lastIndexOf('.');
        String base = dot > 0 ? n.substring(0, dot) : n, ext = dot > 0 ? n.substring(dot) : "";
        for (int i = 1; f.exists() && i < 500; i++) f = new File(dir, base + " (" + i + ")" + ext);
        return f;
    }
}
