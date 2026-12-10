#!/bin/sh
set -e
PORT="${PORT:-8080}"
DATA=/mosquitto/data
mkdir -p "$DATA"
chown -R mosquitto:mosquitto "$DATA" 2>/dev/null || true

if [ -n "$MQTT_USER" ] && [ -n "$MQTT_PASS" ]; then
  mosquitto_passwd -b -c "$DATA/passwd" "$MQTT_USER" "$MQTT_PASS"
  chmod 600 "$DATA/passwd"
  echo "[funday-broker] auth on for user $MQTT_USER"
else
  echo "[funday-broker] WARNING: no MQTT_USER/MQTT_PASS set, refusing anonymous is still on but there is no passwd file"
fi

sed "s/__PORT__/$PORT/" /etc/mosquitto/mosquitto.conf.template > /etc/mosquitto/mosquitto.conf
echo "[funday-broker] websockets listener on port $PORT"
exec mosquitto -c /etc/mosquitto/mosquitto.conf
