#!/bin/bash
# Starts the test app on an Android emulator and takes pictures: start, a second page, back, and offline.
set -euo pipefail
mkdir -p shots
npx next start -p 3000 >/tmp/site.log 2>&1 &
emulator -avd phone -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect >/tmp/emulator.log 2>&1 &
adb wait-for-device
timeout 420 bash -c 'until [ "$(adb shell getprop sys.boot_completed | tr -d "\r")" = 1 ]; do sleep 3; done'
adb reverse tcp:3000 tcp:3000
adb install -r mobile/android/app/build/outputs/apk/debug/app-debug.apk
adb logcat -c
shot() { sleep "$2"; adb exec-out screencap -p > "shots/$1.png"; }
page() { adb logcat -d | grep -c "Loading app at" || true; }
adb shell am start -W -n com.futero.app/.MainActivity
shot 1-start 25
read -r W H < <(adb shell wm size | sed -E 's/.*: ([0-9]+)x([0-9]+).*/\1 \2/')
adb shell input tap $((W * 3 / 10)) $((H * 93 / 100)); shot 2-matches 8
adb shell input keyevent BACK; shot 3-back 5
adb shell input keyevent BACK; sleep 3
adb shell dumpsys activity activities | grep -m1 -i "topResumedActivity" | tee shots/after-back.txt
if grep -q com.futero.app shots/after-back.txt; then echo "::error::Back on the home screen should leave the app"; exit 1; fi
adb shell am force-stop com.futero.app; adb reverse --remove-all
adb shell am start -W -n com.futero.app/.MainActivity; shot 4-offline 12
adb logcat -d | grep -iE "FATAL|AndroidRuntime|Capacitor.*(error|exception)|chromium.*(Error|error)" | tail -30 | tee shots/errors.txt
! grep -q "FATAL EXCEPTION" shots/errors.txt
