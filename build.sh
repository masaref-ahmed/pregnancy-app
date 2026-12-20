#!/bin/bash
# Builds the signed APK. No secrets live in this file.
set -e
cd "$(dirname "$0")"

JAVA_HOME="${JAVA_HOME:-/tmp/jdk-17.0.21.1+2}"
ANDROID_SDK="${ANDROID_SDK:-/tmp/sdk/android}"
BT="$ANDROID_SDK/build-tools/34.0.0"
PLAT="$ANDROID_SDK/platforms/android-34/android.jar"

[ -d "$JAVA_HOME" ] || { echo "JAVA_HOME not found: $JAVA_HOME (pass JAVA_HOME=/path)" >&2; exit 1; }
[ -f "$PLAT" ] || { echo "Android SDK not found: $PLAT (pass ANDROID_SDK=/path)" >&2; exit 1; }

KS="${KEYSTORE:-keystore.jks}"
if [ ! -f "$KS" ]; then
  echo "ERROR: no keystore at $KS" >&2
  echo "The build needs the same keystore the earlier versions were signed with, or updates will not install over them." >&2
  echo "Put keystore.jks next to build.sh, or pass KEYSTORE=/path/to/app.jks" >&2
  exit 1
fi

if [ -n "$KS_PASS" ]; then
  PASS="$KS_PASS"
elif [ -f "${KS_PASS_FILE:-.keystore.pass}" ]; then
  PASS="$(cat "${KS_PASS_FILE:-.keystore.pass}")"
else
  echo "ERROR: no keystore password. Create .keystore.pass next to build.sh or pass KS_PASS." >&2
  exit 1
fi

VFILE="version.code"
if [ -f "$VFILE" ]; then VC=$(( $(cat "$VFILE") + 1 )); else VC="${VERSION_CODE:-1}"; fi
echo "$VC" > "$VFILE"

rm -rf build && mkdir -p build/gen build/classes build/res
sed "s/android:versionCode=\"[0-9]*\"/android:versionCode=\"$VC\"/" AndroidManifest.xml > build/AndroidManifest.xml

"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link -o build/app-unsigned.apk -I "$PLAT" --manifest build/AndroidManifest.xml \
  -A assets --java build/gen --auto-add-overlay build/res.zip
"$JAVA_HOME/bin/javac" -encoding UTF-8 -source 8 -target 8 -bootclasspath "$PLAT" -classpath build/gen -d build/classes \
  $(find src build/gen -name '*.java')
"$BT/d8" --lib "$PLAT" --min-api 23 --output build $(find build/classes -name '*.class')
( cd build && zip -q -X app-unsigned.apk classes.dex )
"$BT/zipalign" -f -p 4 build/app-unsigned.apk build/app-aligned.apk
"$BT/apksigner" sign --ks "$KS" --ks-pass "pass:$PASS" --key-pass "pass:$PASS" \
  --out build/pregnancy-app.apk build/app-aligned.apk
"$BT/apksigner" verify --print-certs build/pregnancy-app.apk | head -3
echo "versionCode $VC"
ls -la build/pregnancy-app.apk
