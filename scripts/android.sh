#!/bin/bash
set -euo pipefail
export JAVA_HOME=${JAVA_HOME:-/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home}
sdk=${ANDROID_HOME:-/opt/homebrew/share/android-commandlinetools}
export PATH="$JAVA_HOME/bin:$sdk/build-tools/36.0.0:$PATH"
jar="$sdk/platforms/android-36/android.jar"
version=$(node -p "require('./package.json').version")
code=$(node -p "require('./package.json').version.split('.').reduce((v,n)=>v*100+Number(n),0)")
v="katalyst v$version"
work=$(mktemp -d "${TMPDIR:-/tmp}/katalyst-droid.XXXXXXXX")
mkdir -p "$work"/{classes,assets,dex,res/drawable-nodpi}
cp "artifacts/$v.html" "$work/assets/index.html"
cp dist/icon-192.png "$work/res/drawable-nodpi/icon.png"
aapt2 compile --dir "$work/res" -o "$work/res.zip"
aapt2 link -I "$jar" -A "$work/assets" --manifest android/AndroidManifest.xml --min-sdk-version 28 --target-sdk-version 36 --version-code "$code" --version-name "$version" -o "$work/base.apk" "$work/res.zip"
javac -encoding UTF-8 --release 11 -classpath "$jar" -d "$work/classes" android/MainActivity.java
d8 --min-api 28 --lib "$jar" --output "$work/dex" "$work"/classes/app/katalyst/biology/*.class
(cd "$work/dex";zip -qX ../base.apk classes.dex)
zipalign -f -p 4 "$work/base.apk" "$work/aligned.apk"
keys="${KATALYST_KEY_DIR:-$HOME/.android/katalyst-signing}"
if [[ ! -d "$keys" ]];then
  (umask 077
   mkdir -p "$keys"
   openssl rand -hex 32 > "$keys/pass"
   keytool -genkeypair -keystore "$keys/release.p12" -alias katalyst -keyalg RSA -keysize 3072 -validity 10950 -storepass:file "$keys/pass" -dname "CN=katalyst")
fi
out="artifacts/$v.apk"
apksigner sign --ks "$keys/release.p12" --ks-pass "file:$keys/pass" --ks-key-alias katalyst --out "$out" "$work/aligned.apk"
apksigner verify --verbose "$out"
unzip -p "$out" assets/index.html |cmp - "artifacts/$v.html"
aapt dump badging "$out"|head -5 || true
