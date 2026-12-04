#!/bin/bash
# smoke test: boot the server on a throwaway world and exercise the core loops.
# Usage: bash test/smoke.sh   (exit 0 = all passed)
set -u
cd "$(dirname "$0")/.."
PORT=${SMOKE_PORT:-3399}
DATA=$(mktemp /tmp/raad-smoke-XXXX.json)
rm -f "$DATA"
RAAD_TEST_HARNESS=1 ADMIN_SECRET=s DATA_FILE="$DATA" PORT=$PORT node server.js > /tmp/raad-smoke.log 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null; rm -f "$DATA"' EXIT
for i in $(seq 1 40); do curl -s -o /dev/null "http://localhost:$PORT/" && break; sleep 0.25; done

PASS=0; FAIL=0
api() { curl -s -X POST "http://localhost:$PORT$1" -H 'content-type: application/json' -d "$2" ${3:+-H "x-token: $3"}; }
ok() { # label json
  if echo "$2" | jq -e '.ok==true' > /dev/null 2>&1; then PASS=$((PASS+1)); else FAIL=$((FAIL+1)); echo "FAIL: $1 -> $(echo "$2" | head -c 140)"; fi
}
okv() { # label json jq-expr
  if echo "$2" | jq -e "$3" > /dev/null 2>&1; then PASS=$((PASS+1)); else FAIL=$((FAIL+1)); echo "FAIL: $1 -> $(echo "$2" | head -c 140)"; fi
}

T1=$(api /api/register '{"name":"owner","pass":"p","secret":"s"}' | jq -r .token)
[ "$T1" != "null" ] && [ -n "$T1" ] && PASS=$((PASS+1)) || { FAIL=$((FAIL+1)); echo "FAIL: register owner"; }
ok "claim admin" "$(api /api/claim '{"secret":"s"}' "$T1")"
ok "pick country" "$(api /api/country '{"country":"Egypt"}' "$T1")"
T2=$(api /api/register '{"name":"player2","pass":"p","secret":""}' | jq -r .token)
ok "p2 country" "$(api /api/country '{"country":"Libya"}' "$T2")"

ok "give" "$(api /api/admin/give '{"name":"owner","money":20000,"ammo":50,"bars":true}' "$T1")"
ok "president" "$(api /api/admin/president '{"country":"Egypt","name":"owner"}' "$T1")"
ok "buy weapon" "$(api /api/buy '{"kind":"weapon","id":2}' "$T1")"
ok "buy armor" "$(api /api/buy '{"kind":"armor","id":1}' "$T1")"
ok "buy food" "$(api /api/buy '{"kind":"food","id":"meal"}' "$T1")"
ok "eat" "$(api /api/eat '{"food":"meal"}' "$T1")"
ok "skill up" "$(api /api/skill '{"id":"attack"}' "$T1")"
ok "work" "$(api /api/work '{}' "$T1")"
ok "daily" "$(api /api/daily '{}' "$T1")"

LYR=$(curl -s "http://localhost:$PORT/api/mapdata" | jq -r '.defs.Libya.regions[0].id')
ok "declare war" "$(api /api/admin/war "{\"from\":\"Egypt\",\"to\":\"Libya\",\"regionId\":\"$LYR\"}" "$T1")"
okv "hit lands or misses cleanly" "$(api /api/hit '{"warId":1,"ammo":"light"}' "$T1")" '.ok==true and has("dmg")'
ok "admin hit" "$(api /api/admin/hit '{"warId":1,"name":"owner","ammo":"mid"}' "$T1")"

api /api/buy '{"kind":"weapon","id":1}' "$T1" >/dev/null; ok "second weapon" "$(api /api/buy '{"kind":"weapon","id":2}' "$T1")"
ok "market sell" "$(api /api/market/sell '{"kind":"weapon","idx":1,"price":500}' "$T1")"
ok "market buy" "$(curl -s "http://localhost:$PORT/api/state" -H "x-token: $T2" > /dev/null; api /api/admin/give '{"name":"player2","money":2000}' "$T1" > /dev/null; api /api/market/buy '{"id":1}' "$T2")"
ok "chat" "$(api /api/chat '{"channel":"global","text":"smoke"}' "$T1")"
ok "factory" "$(api /api/factory '{"type":"mine"}' "$T1")"
ok "company" "$(api /api/company/create '{"type":"mine","name":"smoke co"}' "$T1")"
ok "alliance" "$(api /api/alliance/create '{"name":"smoke alliance"}' "$T1")"
okv "state shape" "$(curl -s -H "x-token: $T1" "http://localhost:$PORT/api/state")" '.you.country=="Egypt" and (.wars|length)>=1 and (.market|length)>=0 and (.ranks|length)>0'
okv "profile" "$(curl -s -H "x-token: $T1" "http://localhost:$PORT/api/profile?name=owner")" '.profile.name=="owner" and (.profile.totalDamage>=0)'
okv "mapdata 176" "$(curl -s "http://localhost:$PORT/api/mapdata")" '(.defs|keys|length)==176'

# persistence: state survives a reload from disk
kill $SRV 2>/dev/null; sleep 0.4
ADMIN_SECRET=s DATA_FILE="$DATA" PORT=$PORT node server.js >> /tmp/raad-smoke.log 2>&1 &
SRV=$!
for i in $(seq 1 40); do curl -s -o /dev/null "http://localhost:$PORT/" && break; sleep 0.25; done
T1B=$(api /api/login '{"name":"owner","pass":"p"}' | jq -r .token)
okv "world survives restart" "$(curl -s -H "x-token: $T1B" "http://localhost:$PORT/api/state")" '.you.country=="Egypt" and (.wars|length)>=1'

# gate check: a server started WITHOUT the harness flag must 404 the harness route (admin token, valid body)
kill $SRV 2>/dev/null; sleep 0.4
ADMIN_SECRET=s DATA_FILE="$DATA" PORT=$PORT node server.js >> /tmp/raad-smoke.log 2>&1 &
SRV=$!
for i in $(seq 1 40); do curl -s -o /dev/null "http://localhost:$PORT/" && break; sleep 0.25; done
T1C=$(api /api/login '{"name":"owner","pass":"p"}' | jq -r .token)
CODE=$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://localhost:$PORT/api/admin/hit" -H 'content-type: application/json' -H "x-token: $T1C" -d '{"warId":1,"name":"owner","ammo":"mid"}')
[ "$CODE" = "404" ] && PASS=$((PASS+1)) || { FAIL=$((FAIL+1)); echo "FAIL: admin/hit without flag returned $CODE (want 404)"; }
okv "other admin routes still work without flag" "$(api /api/admin/give '{"name":"owner","money":1}' "$T1C")" '.ok==true'

echo "smoke: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
