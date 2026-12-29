#!/bin/bash
set -euo pipefail
root=$PWD
v=$(node -p "'katalyst v'+require('./package.json').version")
work=$(mktemp -d "${TMPDIR:-/tmp}/katalyst-apple.XXXXXXXX")
unzip -q "artifacts/$v.swiftpm.zip" -d "$work"
cd "$work/$v.swiftpm"
xcodebuild -quiet -scheme katalyst -configuration Release -destination generic/platform=iOS -derivedDataPath "$work/build" CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO build
cd "$work"
mkdir Payload
app=Payload/katalyst.app
ditto build/Build/Products/Release-iphoneos/katalyst.app "$app"
cmp "$app/index.html" "$root/artifacts/$v.html"
test "$(plutil -extract DTPlatformName raw "$app/Info.plist")" = iphoneos
test "$(plutil -extract CFBundleShortVersionString raw "$app/Info.plist")" = "${v#*v}"
plutil -extract UIDeviceFamily json -o - "$app/Info.plist" |node -e 'let a=JSON.parse(require("fs").readFileSync(0));if(!a.includes(1)||!a.includes(2))process.exit(1);console.log("iPhone + iPad",a)'
if codesign -dv "$app" 2>/dev/null;then exit 1;fi
zip -qXry "$v.ipa" Payload
mv "$v.ipa" "$root/artifacts/"
echo "$v.ipa 未签名"
