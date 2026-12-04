#!/bin/bash
# local preview harness: start server, seed a world, screenshot
set -u
cd /downloads/raad-server
PORT=3112
DATA=/tmp/ui.json
rm -f "$DATA"
RAAD_TEST_HARNESS=1 ADMIN_SECRET=s DATA_FILE="$DATA" PORT=$PORT node server.js > /tmp/ui.log 2>&1 &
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

# richer world: gear for several players, landed hits with distinct names, fuller market
api /api/admin/give '{"name":"sara","money":9000,"bars":true,"ammo":40}' "$T1" > /dev/null
api /api/admin/give '{"name":"lina","money":9000,"bars":true,"ammo":40}' "$T1" > /dev/null
api /api/admin/give '{"name":"omar","money":9000,"bars":true,"ammo":40}' "$T1" > /dev/null
api /api/admin/give '{"name":"karim","money":9000,"bars":true,"ammo":40}' "$T1" > /dev/null
api /api/admin/give '{"name":"nour","money":9000}' "$T1" > /dev/null
api /api/buy '{"kind":"weapon","id":1}' "$T1" > /dev/null
api /api/buy '{"kind":"weapon","id":2}' "$T1" > /dev/null
api /api/buy '{"kind":"armor","id":1}' "$T1" > /dev/null
api /api/buy '{"kind":"food","id":"meal"}' "$T1" > /dev/null
api /api/buy '{"kind":"weapon","id":1}' "$T2" > /dev/null
api /api/buy '{"kind":"weapon","id":2}' "$T2" > /dev/null
api /api/buy '{"kind":"armor","id":1}' "$T2" > /dev/null
api /api/buy '{"kind":"weapon","id":2}' "$T4" > /dev/null
api /api/buy '{"kind":"armor","id":1}' "$T4" > /dev/null
api /api/buy '{"kind":"weapon","id":1}' "$T3" > /dev/null
api /api/buy '{"kind":"weapon","id":1}' "$T6" > /dev/null

ahit() { api /api/admin/hit "{\"warId\":$1,\"name\":\"$2\",\"ammo\":\"$3\"}" "$T1" | jq -c '{dmg,crit}'; }
ahit 1 raad mid
ahit 1 sara light
ahit 1 raad mid
ahit 1 lina light
ahit 1 sara light
ahit 1 lina light
ahit 2 omar light
ahit 2 karim light

# market: several sellers, several tiers
api /api/market/sell '{"kind":"weapon","idx":1,"price":900}' "$T2"; echo
api /api/buy '{"kind":"armor","id":2}' "$T4" > /dev/null
api /api/market/sell '{"kind":"armor","idx":1,"price":750}' "$T4"; echo
api /api/buy '{"kind":"weapon","id":4}' "$T1" > /dev/null
api /api/buy '{"kind":"weapon","id":3}' "$T1" > /dev/null
api /api/buy '{"kind":"weapon","id":3}' "$T1" > /dev/null
api /api/market/sell '{"kind":"weapon","idx":4,"price":8200}' "$T1"; echo
api /api/market/sell '{"kind":"weapon","idx":3,"price":3900}' "$T1"; echo
api /api/buy '{"kind":"armor","id":4}' "$T1" > /dev/null
api /api/buy '{"kind":"armor","id":4}' "$T1" > /dev/null
api /api/market/sell '{"kind":"armor","idx":4,"price":5200}' "$T1"; echo
api /api/buy '{"kind":"weapon","id":2}' "$T6" > /dev/null
api /api/market/sell '{"kind":"weapon","idx":1,"price":260}' "$T6"; echo
api /api/buy '{"kind":"weapon","id":3}' "$T5" > /dev/null
api /api/buy '{"kind":"weapon","id":3}' "$T5" > /dev/null
api /api/market/sell '{"kind":"weapon","idx":3,"price":2100}' "$T5"; echo
api /api/buy '{"kind":"armor","id":2}' "$T3" > /dev/null
api /api/buy '{"kind":"armor","id":2}' "$T3" > /dev/null
api /api/market/sell '{"kind":"armor","idx":2,"price":650}' "$T3"; echo
api /api/buy '{"kind":"armor","id":3}' "$T2" > /dev/null
api /api/buy '{"kind":"armor","id":3}' "$T2" > /dev/null
api /api/market/sell '{"kind":"armor","idx":3,"price":1450}' "$T2"; echo
api /api/admin/give '{"name":"raad","goods":{"iron":40,"wheat":60}}' "$T1" > /dev/null
api /api/admin/give '{"name":"sara","goods":{"wheat":25}}' "$T1" > /dev/null
api /api/market/sell '{"kind":"good","good":"iron","qty":5,"price":40}' "$T1" > /dev/null
api /api/market/sell '{"kind":"good","good":"wheat","qty":12,"price":9}' "$T2" > /dev/null

api /api/chat '{"channel":"global","text":"مبروك على الحلف الجديد"}' "$T2" > /dev/null
api /api/chat '{"channel":"global","text":"حد عنده حديد للبيع؟"}' "$T4" > /dev/null

echo "seed: wars=$(curl -s -H "x-token: $T1" http://localhost:$PORT/api/state | jq '.wars|length') country=$(curl -s -H "x-token: $T1" http://localhost:$PORT/api/state | jq -r '.you.country')"

mkdir -p /downloads/shots/v3
shot() { # name width height url-extra
  google-chrome --headless=new --hide-scrollbars --disable-gpu --no-sandbox \
    --force-device-scale-factor=1 --window-size=$2,$3 --virtual-time-budget=5000 \
    --screenshot=/downloads/shots/v3/$1.png "http://localhost:$PORT/?token=$T1$4" > /dev/null 2>&1
}
shot m-map 430 932 '&tab=map'
shot m-home 430 932 '&tab=home'
shot m-war 430 932 '&tab=war'
shot m-gov 430 932 '&tab=gov'
shot m-market 430 932 '&tab=market&mk=mkt'
shot m-inv 430 932 '&tab=market&mk=inv'
shot m-goods 430 932 '&tab=market&mk=goods'
shot m-cases 430 932 '&tab=market&mk=cases'
shot m-admin 430 932 '&tab=admin'
shot m-chat 430 932 '&tab=home&panel=chat'
shot m-ranks 430 932 '&tab=war&ranks=1'
shot m-battle 430 932 '&tab=war&battle=1'
shot d-home 1440 900 '&tab=home'
shot d-gov 1440 900 '&tab=gov'
shot d-market 1440 900 '&tab=market&mk=mkt'
shot d-war 1440 900 '&tab=war'
shot m-gov-tall 430 2400 '&tab=gov'
shot m-home-tall 430 3000 '&tab=home'
md5sum /downloads/shots/v3/*.png
echo "T1=$T1"
