#!/usr/bin/env bash
# فحص فعلي على محاكي أندرويد: تثبيت APK وفتحه، ثم التحقق من الصفحة المحمّلة داخل WebView.
# يكتب لقطات الشاشة والسجلات في emu/ ويفشل إن ظهرت صفحة الخطأ.
set -u
APK="$1"; OUT=emu; mkdir -p $OUT
PKG=om.mosque.clock
A() { timeout 30 adb "$@"; }
A install -r -g "$APK" || exit 1
A logcat -c
(timeout 300 adb logcat -v time > $OUT/logcat.txt 2>&1 &)
pages() {
  PID=$(A shell pidof $PKG | tr -d '\r')
  A forward --remove-all >/dev/null 2>&1
  A forward tcp:9222 localabstract:webview_devtools_remote_$PID >/dev/null 2>&1
  curl -s --max-time 5 http://127.0.0.1:9222/json | tr -d '\n' | grep -o '"url": *"[^"]*"' | head -1
}
shot() { A exec-out screencap -p > $OUT/$1.png; P=$(pages); echo "== $1: $P"; echo "$1 $P" >> $OUT/pages.txt; }

# 1) أول تشغيل: صفحة اختيار الوضع، ثم بعد ١٥ ثانية يفتح الوضع المقترح (جوال)
A shell am start -W -n $PKG/.MainActivity
sleep 8;  shot 1-start
sleep 25; shot 2-phone-auto
# 2) وضع الشاشة: من البداية، نختار الزر الأول (شاشة المسجد) بأسهم الريموت
A shell am force-stop $PKG; A shell pm clear $PKG >/dev/null
A shell am start -W -n $PKG/.MainActivity; sleep 6
for i in 1 2 3; do A shell input keyevent KEYCODE_DPAD_UP; done
shot 3-chooser
A shell input keyevent KEYCODE_ENTER; sleep 15; shot 4-screen-mode
sleep 20; shot 5-screen-mode-later

# 3) الإصدار ١٧٫٨: القائمة من زر الريموت (إعادة تحميل وإغلاق التطبيق في آخرها)
A shell input keyevent KEYCODE_MENU; sleep 2; shot 6-menu
A shell input keyevent KEYCODE_BACK; sleep 1

# 4) الإصدار ١٧٫٨: تحديث صامت بالطريقة نفسها (جلسة PackageInstaller) ثم عودة الساعة وحدها
A shell appops set $PKG REQUEST_INSTALL_PACKAGES allow
A shell appops set $PKG SYSTEM_ALERT_WINDOW allow
A push "$APK" /data/local/tmp/upd.apk >/dev/null
A shell "cat /data/local/tmp/upd.apk | run-as $PKG sh -c 'mkdir -p cache/update && cat > cache/update/test.apk'"
OLDPID=$(A shell pidof $PKG | tr -d '\r')
# إن لم تكن الساعة تعمل (تعثّر خطوة سابقة على المحاكي) نفتحها أولاً، فالفحص هنا للتحديث وعودتها بعده
if [ -z "$OLDPID" ]; then A shell am start -W -n $PKG/.MainActivity >/dev/null; sleep 10; OLDPID=$(A shell pidof $PKG | tr -d '\r'); fi
A shell am broadcast -n $PKG/.UpdateTestReceiver --es file test.apk
sleep 30
NEWPID=$(A shell pidof $PKG | tr -d '\r')
TOP=$(A shell dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity" | head -2 | tr -d '\r')
FOCUS=$(A shell dumpsys window | grep -E "mCurrentFocus" | head -1 | tr -d '\r')
shot 7-after-update
echo "update: oldpid=$OLDPID newpid=$NEWPID"; echo "top: $TOP"; echo "focus: $FOCUS"
echo "update-pid $OLDPID $NEWPID" >> $OUT/pages.txt
echo "update-top $TOP" >> $OUT/pages.txt
echo "update-focus $FOCUS" >> $OUT/pages.txt
sleep 2
echo "----- logcat (app) -----"
grep -E "Capacitor|MosqueClock|PackageInstaller|chromium|Console|AndroidRuntime|FATAL|lowmemorykiller|ActivityManager: (Kill|Process)" $OUT/logcat.txt | grep -v "Registering plugin" | tail -120
FAIL=0
grep -q "1-start .*start.html" $OUT/pages.txt || FAIL=1
grep -q "2-phone-auto .*m.html" $OUT/pages.txt || FAIL=1
grep -q "error.html" $OUT/pages.txt && FAIL=1
grep -q "main-frame load failed" $OUT/logcat.txt && FAIL=1
grep -q "FATAL EXCEPTION" $OUT/logcat.txt && FAIL=1
grep -q "4-screen-mode .*index.html" $OUT/pages.txt || echo "::warning::screen mode page not confirmed (see emu/)"
# التحديث: ثُبّت بلا نافذة تأكيد، وأُعيد تشغيل التطبيق، وعادت الساعة إلى الأمام وحدها
grep -q "update: prompt" $OUT/logcat.txt && { echo "::error::update asked for user confirmation"; FAIL=1; }
grep -q "update: error" $OUT/logcat.txt && { echo "::error::update failed (see logcat)"; FAIL=1; }
[ -n "$OLDPID" ] && [ -n "$NEWPID" ] && [ "$OLDPID" != "$NEWPID" ] || { echo "::error::app was not reinstalled/restarted"; FAIL=1; }
echo "$TOP $FOCUS" | grep -Eq "$PKG/[a-zA-Z.]*MainActivity" || { echo "::error::clock did not come back to the front after update"; FAIL=1; }
echo "$FOCUS" | grep -qi "packageinstaller" && { echo "::error::installer screen left on top"; FAIL=1; }
cat $OUT/pages.txt
echo "SMOKE_RESULT=$FAIL"
exit $FAIL
