# الجاسوس المصري (SPY RAAD)

WarEra public-API spy tool: who is on a pill, per-country average damage, expected damage over the next 6 hours, pill-peak comparison.

## Data
Everything comes from the public WarEra API (api2.warera.io), no API key, no account.

- `countries`: `country.getAllCountries` — population, weekly country damage, wars, pacts.
- `players`: `user.getUsersByCountry` (paginated ids) then `user.getUserById` per player — weekly damage, attack, health, and the exact pill/debuff windows (`buffs.buffEndAt`, `buffs.debuffEndAt`).
- Game numbers from `gameConfig.getGameConfig`: pill `cocain` = +60% attack, 8h buff, 15.5h debuff.

## Rate limit
The public API answers roughly 100–120 player requests a minute per IP. The world is ~22,800 players, so a full refresh takes ~3.5 hours of continuous crawling. The collector is resumable and sharded for that reason.

## Collect + build
```
cd collector
BUDGET=600 WORKERS=8 python3 crawl_priority.py   # crawl players, Egypt first
python3 build.py                                 # writes ../data/snapshot.json
python3 -c "import json;s=json.load(open('../data/snapshot.json'));open('../data.js','w').write('window.SNAP='+json.dumps(s,ensure_ascii=False)+';')"
```

## Numbers on screen
- **Real**: weekly damage, population, pill/debuff state and end times, attack, health.
- **Estimate** (tagged «تقدير»): a country whose players are not crawled yet shows a flat 6-hour baseline (weekly ÷ 28).
- Expected 6h per player: `weekly/168 × (buffedHours×1.6 + normalHours + debuffedHours×0.4)`.
