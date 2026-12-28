#!/bin/sh
# Runs on an emulator in CI: opens the real app and draws the widget, saving pictures of both.
set -ex
mkdir -p shots
adb install -r apk/debug/app-debug.apk
adb install -r apk/androidTest/debug/app-debug-androidTest.apk
adb logcat -c
adb shell am start -W -n com.inaivuit.naazhigai/.MainActivity
sleep 25
adb exec-out screencap -p > shots/app.png
adb logcat -d | grep -E 'chromium|AndroidRuntime|naazhigai' | tail -40 > shots/log.txt || true
adb shell am instrument -w com.inaivuit.naazhigai.test/androidx.test.runner.AndroidJUnitRunner | tee shots/widget-test.txt
adb pull /sdcard/Android/data/com.inaivuit.naazhigai/files/widget.png shots/widget.png
grep -q '^OK' shots/widget-test.txt
! grep -q 'FATAL EXCEPTION' shots/log.txt
