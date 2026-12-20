#!/bin/bash
set -e
export JAVA_HOME=/tmp/jdk-17.0.21.1+2
export PATH=$JAVA_HOME/bin:$PATH
BT=/tmp/sdk/android/build-tools/34.0.0
PLAT=/tmp/sdk/android/platforms/android-34/android.jar
cd /tmp/preg
rm -rf build && mkdir -p build/gen build/classes build/res
$BT/aapt2 compile --dir res -o build/res.zip
$BT/aapt2 link -o build/app-unsigned.apk -I $PLAT --manifest AndroidManifest.xml \
  -A assets --java build/gen --auto-add-overlay build/res.zip
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath $PLAT -classpath build/gen -d build/classes \
  $(find src build/gen -name '*.java')
$BT/d8 --lib $PLAT --min-api 21 --output build $(find build/classes -name '*.class')
cd build && zip -q -X app-unsigned.apk classes.dex && cd ..
$BT/zipalign -f -p 4 build/app-unsigned.apk build/app-aligned.apk
if [ ! -f keystore.jks ]; then
  keytool -genkeypair -keystore keystore.jks -alias preg -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass pregapp2026 -keypass pregapp2026 -dname "CN=Pregnancy App, O=Ahmed, C=EG" >/dev/null 2>&1
fi
$BT/apksigner sign --ks keystore.jks --ks-pass pass:pregapp2026 --key-pass pass:pregapp2026 \
  --out build/pregnancy-app.apk build/app-aligned.apk
$BT/apksigner verify --print-certs build/pregnancy-app.apk | head -3
ls -la build/pregnancy-app.apk
