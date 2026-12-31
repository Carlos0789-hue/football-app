#!/bin/bash
# Starts the test app on an iPhone simulator and takes pictures: start and offline.
set -euo pipefail
mkdir -p shots
npx next start -p 3000 >/tmp/site.log 2>&1 & SITE=$!
xcrun simctl list devices available | grep iPhone
ID=$(xcrun simctl list devices available | grep -E "iPhone [0-9]+ Pro \(" | tail -1 | grep -oE "[0-9A-F-]{36}")
xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" >/dev/null
xcrun simctl install "$ID" mobile/ios/App/build/Build/Products/Debug-iphonesimulator/App.app
shot() { sleep "$2"; xcrun simctl io "$ID" screenshot "shots/$1.png"; }
xcrun simctl launch "$ID" com.futero.app
shot 1-start 25
xcrun simctl terminate "$ID" com.futero.app
kill $SITE; pkill -f "next-server" || true; sleep 2
xcrun simctl launch "$ID" com.futero.app; shot 2-offline 12
xcrun simctl spawn "$ID" launchctl list | grep com.futero.app
