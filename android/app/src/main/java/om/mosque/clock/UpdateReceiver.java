package om.mosque.clock;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** الإصدار ١٧٫٨: يستقبل نتيجة جلسة تثبيت التحديث (Updater.session): طلب تأكيد، أو نجاح، أو فشل. غير مُصدَّر. */
public class UpdateReceiver extends BroadcastReceiver {
    static final String ACTION = "om.mosque.clock.UPDATE_STATUS";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !ACTION.equals(intent.getAction())) return;
        Updater.onStatus(context, intent);
    }
}
