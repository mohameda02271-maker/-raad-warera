#!/bin/bash
# local preview harness: start server, seed a world, screenshot
set -u
cd /downloads/raad-server
PORT=3112
DATA=/tmp/ui.json
rm -f "$DATA"
ADMIN_SECRET=s DATA_FILE="$DATA" PORT=$PORT node server.js > /tmp/ui.log 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
for i in $(seq 1 40); do curl -s -o /dev/null http://localhost:$PORT/ && break; sleep 0.25; done

api() { curl -s -X POST "http://localhost:$PORT$1" -H 'content-type: application/json' -d "$2" ${3:+-H "x-token: $3"}; }
reg() { api /api/register "{\"name\":\"$1\",\"pass\":\"p\",\"secret\":\"$2\"}" | jq -r .token; }

T1=$(api /api/register '{"name":"raad","pass":"p","secret":"s"}' | jq -r .token)
api /api/claim '{"secret":"s"}' "$T1" > /dev/null
join() { local t; t=$(reg "$1" ''); api /api/country "{\"country\":\"$2\"}" "$t" > /dev/null; echo "$t"; }
api /api/country '{"country":"Egypt"}' "$T1" > /dev/null
T2=$(join sara 'Egypt')
T3=$(join omar 'Syria')
T4=$(join lina 'Libya')
T5=$(join nour 'Saudi Arabia')
T6=$(join karim 'Turkey')
T7=$(join hala 'Morocco')

api /api/admin/president '{"country":"Egypt","name":"raad"}' "$T1" > /dev/null
api /api/admin/president '{"country":"Syria","name":"omar"}' "$T1" > /dev/null
api /api/admin/president '{"country":"Libya","name":"lina"}' "$T1" > /dev/null
api /api/admin/give '{"name":"raad","money":90000,"bars":true,"ammo":80}' "$T1" > /dev/null

# alliance: Egypt + Syria + Morocco
api /api/alliance/create '{"name":"حلف النيل"}' "$T1" > /dev/null
api /api/alliance/invite '{"country":"Syria"}' "$T1" > /dev/null
api /api/alliance/accept '{"id":1}' "$T3" > /dev/null
api /api/alliance/invite '{"country":"Morocco"}' "$T1" > /dev/null
api /api/alliance/accept '{"id":1}' "$T7" > /dev/null

# wars: Egypt -> Libya, Syria -> Turkey
LYR=$(curl -s http://localhost:$PORT/api/mapdata | jq -r '.defs.Libya.regions[0].id')
TRR=$(curl -s http://localhost:$PORT/api/mapdata | jq -r '.defs.Turkey.regions[0].id')
api /api/admin/war "{\"from\":\"Egypt\",\"to\":\"Libya\",\"regionId\":\"$LYR\"}" "$T1" > /dev/null
api /api/admin/war "{\"from\":\"Syria\",\"to\":\"Turkey\",\"regionId\":\"$TRR\"}" "$T1" > /dev/null

api /api/chat '{"channel":"global","text":"مبروك على الحلف الجديد"}' "$T2" > /dev/null
api /api/chat '{"channel":"global","text":"حد عنده حديد للبيع؟"}' "$T4" > /dev/null

echo "seed: wars=$(curl -s -H "x-token: $T1" http://localhost:$PORT/api/state | jq '.wars|length') country=$(curl -s -H "x-token: $T1" http://localhost:$PORT/api/state | jq -r '.you.country')"

mkdir -p /downloads/shots/v2
shot() { # name width height url-extra
  google-chrome --headless=new --hide-scrollbars --disable-gpu --no-sandbox \
    --force-device-scale-factor=1 --window-size=$2,$3 --virtual-time-budget=9000 \
    --screenshot=/downloads/shots/v2/$1.png "http://localhost:$PORT/?token=$T1$4" > /dev/null 2>&1
}
google-chrome --headless=new --hide-scrollbars --disable-gpu --no-sandbox --window-size=430,932 --virtual-time-budget=6000 --screenshot=/downloads/shots/v2/m-auth.png "http://localhost:$PORT/" >/dev/null 2>&1
shot m-map 430 932 ''
shot d-map 1440 900 ''
shot m-home 430 932 '&tab=home'
shot d-gov 1440 900 '&tab=gov'
shot m-war 430 932 '&tab=war'
shot d-market 1440 900 '&tab=market'
md5sum /downloads/shots/v2/*.png
echo "T1=$T1"
