#!/bin/sh
# Runs on an emulator in CI: opens the real app, tries the widgets, wallpaper and reminders, and saves pictures.
set -ex
APP=com.inaivuit.naazhigai
mkdir -p shots
adb root
adb wait-for-device
adb install -r apk/debug/app-debug.apk
adb install -r apk/androidTest/debug/app-debug-androidTest.apk
# Mid-morning on தமிழ்ப் புத்தாண்டு in Chennai, so the pictures look as they would there.
adb shell settings put global auto_time 0
adb shell settings put global auto_time_zone 0
adb shell cmd alarm set-timezone Asia/Kolkata
adb shell date "@1807677900"
# Another app's "isn't responding" box would cover what is being tested. Our own hangs are looked for in the log, at the end.
adb shell settings put global hide_error_dialogs 1
adb logcat -c
adb shell am start -W -n $APP/.MainActivity
sleep 25
adb exec-out screencap -p > shots/app.png
adb shell am instrument -w --no-hidden-api-checks $APP.test/androidx.test.runner.AndroidJUnitRunner | tee shots/test.txt
for f in widget0 widget1 widget2 widget3 scenes wide birth share jathagam passing pdf-save pdf-saved porutham match-save match-saved ten store-classic store-wheel store-rings store-vattil store-phone store-bell; do adb pull /sdcard/Android/data/$APP/files/$f.png shots/ || true; done
for f in ninaivu-kattam porutham; do adb pull /sdcard/Download/$f.pdf shots/ || true; done
grep -q '^OK' shots/test.txt

# The wallpaper, on the real home screen.
adb shell input keyevent HOME
sleep 6
adb exec-out screencap -p > shots/home.png
adb shell dumpsys wallpaper > shots/wallpaper.txt
grep -q "naazhigai.Wallpaper" shots/wallpaper.txt

# Android's own preview, as the "Preview and set" button opens it.
adb shell am start -W -a android.service.wallpaper.CHANGE_LIVE_WALLPAPER --ecn android.service.wallpaper.extra.LIVE_WALLPAPER_COMPONENT $APP/.Wallpaper
sleep 5
adb exec-out screencap -p > shots/preview.png
adb shell input keyevent HOME

# The bell, with the app closed: set the phone's clock to a few seconds before the next one and wait for it.
adb shell appops set $APP SCHEDULE_EXACT_ALARM allow
adb shell settings put global auto_time 0
BELL=$(adb shell cat /sdcard/Android/data/$APP/files/bell.txt | tr -d '\r')
adb shell date "@$(( BELL - 12 ))"
adb shell am broadcast -f 32 -a android.intent.action.TIME_SET -n $APP/.Reminders
sleep 2
adb shell dumpsys alarm | grep -A8 "$APP" | head -60 > shots/alarms.txt || true
adb shell am kill $APP
for i in 1 2 3 4 5 6 7 8 9 10; do
  sleep 3
  adb shell dumpsys notification --noredact > shots/notifications.txt
  if grep -q "NotificationRecord.*pkg=$APP" shots/notifications.txt; then break; fi
done
adb shell cmd statusbar expand-notifications
sleep 3
adb exec-out screencap -p > shots/bell.png
adb logcat -d | grep -E 'chromium|AndroidRuntime|naazhigai|System.out' | tail -80 > shots/log.txt || true
grep "NotificationRecord.*pkg=$APP" shots/notifications.txt | grep -q 'bell-mani'
adb logcat -d > all.txt
if grep -E "FATAL EXCEPTION|ANR in $APP" all.txt; then exit 1; fi
