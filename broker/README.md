# Private broker for the plaza

One Mosquitto container, websockets only, username/password, retained state on a volume.

Railway steps (about five minutes, once):

1. New service from this repo, root directory `/broker` (it builds the Dockerfile here).
2. Add a volume mounted at `/mosquitto/data`. Without it every retained doc (music,
   cinema, hall) is lost on each deploy or restart.
3. Variables: `MQTT_USER` and `MQTT_PASS` (pick anything long and random), and
   `PORT=8080` only if Railway does not inject one.
4. Settings, Networking: generate a domain. The URL to use in the browser is
   `wss://<that-domain>/` (no port, TLS is Railway's).
5. Deploy, then open the logs: `[funday-broker] websockets listener on port ...`.

Client side: the page reads a broker from localStorage `fundayBroker`
(`{"url":"wss://...","user":"...","pass":"..."}`), or from `window.FUNDAY_BROKER`
set in index.html, and falls back to the public broker if the first one does not
answer within a few seconds.
