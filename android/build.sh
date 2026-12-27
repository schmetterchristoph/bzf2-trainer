#!/usr/bin/env bash
# Baut die signierte APK nach android/build/<Name>-<Version>.apk
# Werkzeuge (Ubuntu): apt install default-jdk aapt apksigner zipalign dalvik-exchange android-sdk-platform-23
# KEYSTORE und KEYPASS_FILE zeigen auf den Signaturschlüssel. Er gehört nicht ins Repository.
# Nur eine mit demselben Schlüssel signierte APK lässt sich als Update installieren.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${KEYSTORE:?Pfad zum Signaturschluessel fehlt}" "${KEYPASS_FILE:?Pfad zur Passwortdatei fehlt}"
JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
V=$(sed -n 's/^const VERSION="\([0-9]*\.[0-9]*\).*/\1/p' app.js)
[ -n "$V" ] || { echo "VERSION in app.js nicht gefunden"; exit 1; }
CODE=$(( ${V%.*} * 1000 + ${V#*.} ))
NAME=BZF2-Trainer
HUELLE=2 # kleinste HUELLE aus Inhalt.java, mit der diese Seiten laufen; höher heißt: neue APK nötig
B=android/build; rm -rf "$B"; mkdir -p "$B/assets" "$B/classes" "$B/dex"

cp app.js fragen.js notizen.js erklaerungen.js spl.js praxis.js android/bridge.js android/fonts/*.woff2 "$B/assets/"
for f in platzkarte.png oeffentlich.js; do [ ! -f "$f" ] || cp "$f" "$B/assets/"; done
python3 - "$B/assets/index.html" <<'P'
import re,sys
s=open("index.html",encoding="utf-8").read()
font="".join(f'@font-face{{font-family:"Open Sans";font-weight:{w};src:url(open-sans-latin-{w}-normal.woff2) format("woff2")}}' for w in(400,600,700))
s,a=re.subn(r'<link rel="stylesheet" href="https://fonts\.googleapis[^>]*>',f"<style>{font}</style>",s)
s=s.replace("android/fonts/","")
s=re.sub(r'<link rel="(manifest|apple-touch-icon|icon)"[^>]*>',"",s)
s=re.sub(r'<meta name="(theme-color|(apple-)?mobile-web-app-[a-z-]*)"[^>]*>',"",s)
s,b=re.subn(r'<script src="(oeffentlich|fragen)\.js">',r'<script src="bridge.js"></script><script src="\1.js">',s,count=1)
assert "fonts.googleapis" not in s and s.count("@font-face")==3 and b==1,"index.html hat sich geaendert, build.sh anpassen"
open(sys.argv[1],"w",encoding="utf-8").write(s)
P

javac -nowarn --release 8 -cp "$JAR" -d "$B/classes" $(find android/src -name '*.java')
dalvik-exchange --dex --min-sdk-version=24 --output="$B/dex/classes.dex" "$B/classes"
aapt package -f -M android/AndroidManifest.xml -S android/res -A "$B/assets" -I "$JAR" -0 arsc \
  --min-sdk-version 24 --target-sdk-version 34 --version-code "$CODE" --version-name "$V" -F "$B/roh.apk"
(cd "$B/dex" && aapt add ../roh.apk classes.dex >/dev/null)
zipalign -f 4 "$B/roh.apk" "$B/ausgerichtet.apk"
APK="$B/$NAME-$V.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass "file:$KEYPASS_FILE" --out "$APK" "$B/ausgerichtet.apk"
apksigner verify --verbose "$APK" | head -5
# Fertige APK und Versionsnummer ins Repository legen, dort sucht der Update-Knopf
mkdir -p apk
cp "$APK" "apk/$NAME.apk" # fester Name zum Weitergeben, ältere Fassungen bleiben für alte Links liegen
cp "$APK" apk/; echo "{\"version\":\"$V\",\"huelle\":$HUELLE}" > version.json
# Inhaltspaket für das Update ohne Installation. Beide Apps laden es aus dem öffentlichen Repository.
if [ -f oeffentlich.js ]; then
  mkdir -p inhalt; Z="$PWD/inhalt/$V.zip"; rm -f "$Z"; echo "$V" > "$B/assets/version.txt"
  (cd "$B/assets" && zip -qr9X "$Z" . -x bridge.js 'platzkarte*')
  openssl dgst -sha256 -sign <(openssl pkcs12 -in "$KEYSTORE" -passin "file:$KEYPASS_FILE" -nocerts -nodes 2>/dev/null) -out "inhalt/$V.sig" "$Z"
  ls inhalt/*.zip | sort -V | head -n -3 | while read -r f; do rm -f "$f" "${f%.zip}.sig"; done # die letzten drei genügen
fi
ls -l apk version.json
