#!/bin/sh
# Compiles and links resources + manifest with aapt2 (no Gradle). usage: BT=<build-tools dir> JAR=<android.jar> sh tests/aapt_check.sh
set -e
cd "$(dirname "$0")/.."; T=$(mktemp -d "${TESTTMP:-/tmp}/aapt.XXXXXX"); trap 'rm -rf "$T"' EXIT
"$BT/aapt2" compile --dir app/src/main/res -o "$T/res.zip"
sed 's/${applicationId}/com.eastasia.festivalwidget/; s/<manifest /<manifest package="com.eastasia.festivalwidget" /' app/src/main/AndroidManifest.xml > "$T/AndroidManifest.xml"
"$BT/aapt2" link -I "$JAR" --manifest "$T/AndroidManifest.xml" --min-sdk-version 26 --target-sdk-version 35 -A app/src/main/assets -o "$T/out.apk" "$T/res.zip"
"$BT/aapt2" dump badging "$T/out.apk" | grep -E "^package|sdkVersion|targetSdk|uses-permission|application-label|provides-component"
"$BT/aapt2" dump badging "$T/out.apk" | grep -q INTERNET && { echo "INTERNET present"; exit 1; } || echo "aapt2 link OK, no INTERNET"
