#!/bin/sh
# بيولّد version.json من SG_BUILD اللي جوه index.html.
# أي نشر جديد لمجلد solo-preview لازم يشغّل الملف ده (أو يكتب نفس الرقم)
# عشان ميكانيزم «في نسخة جديدة» يفضل شغال.
set -e
cd "$(dirname "$0")"
BUILD=$(sed -n "s/^const SG_BUILD = '\([^']*\)'.*/\1/p" index.html | head -1)
if [ -z "$BUILD" ]; then echo "مش لاقي SG_BUILD في index.html" >&2; exit 1; fi
printf '{"build":"%s"}' "$BUILD" > version.json
echo "version.json = $BUILD"
