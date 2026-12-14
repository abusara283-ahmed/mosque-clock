package om.mosque.clock;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;

import java.io.File;

/**
 * نسخة التصحيح فقط (src/debug): لفحص المحاكي. يثبّت ملف APK موضوعاً في cache/update/ بالطريقة نفسها التي يستعملها
 * «تحديث التطبيق» (جلسة PackageInstaller وعلامة إعادة الفتح)، دون تنزيل من الإنترنت. لا يوجد في نسخة الإصدار.
 *   adb shell am broadcast -n om.mosque.clock/.UpdateTestReceiver --es file test.apk
 */
public class UpdateTestReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String name = intent != null ? intent.getStringExtra("file") : null;
        if (name == null || name.contains("/") || name.contains("..")) name = "test.apk";
        File f = new File(new File(context.getCacheDir(), "update"), name);
        Log.i("MosqueClock", "update-test: mode=" + Updater.mode(context) + " canReopen=" + Updater.canReopen(context) + " file=" + f.length());
        try {
            Prefs.markReopenAfterUpdate(context);
            Updater.session(context, f);
        } catch (Exception e) {
            Log.e("MosqueClock", "update-test failed", e);
        }
    }
}
