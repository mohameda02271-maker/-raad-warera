# MISBAR — notes for the next agent

Verified against the live Dev API (`https://apidev.warera.io/trpc`) and the live page. Nothing here is inferred from RAAD.

## Build
- Live: `/misbar/` (root link) and `/misbar/v2/` (identical build, kept in sync).
- Source of truth for the build lives outside the repo; both paths are deployed from the same two files (`index.html`, `app.js`).
- `/misbar/v1/` is the previous full build and stays untouched as the rollback.
- No secrets, no account use, no game actions. Read-only public API calls.

## tRPC endpoints the page calls
All are GET with `?input=<urlencoded JSON>`; `?input` is omitted for void procedures.

| path | input | returns / notes |
|---|---|---|
| `user.getUserById` | `{userId}` | full player doc: `skills.*` (value/total/equipment/overflow/militaryRankPercent/ammoPercent/buffsPercent/currentBarValue/hourlyBarRegen), `leveling` (level/totalXp/prestigeLevel), `stats.wealth`, `rankings.{userDamages,weeklyUserDamages,userBounty}`, `dates.lastConnectionAt/lastSkillsResetAt`, `militaryRank`, `mu`, `country`, `createdAt`. 404 "Users not found." for an unknown id. |
| `user.getUserLite` | `{userId}` | small profile (username, country). **Rate-limited: 429 when called in bursts** (see below). |
| `user.getUsersByCountry` | `{countryId, limit}` | page of `{items:[{_id}]}` — ids only, no names. |
| `search.searchUsers` | `{searchText, limit}` | plain JSON array of **user id strings** (not objects), e.g. `["6ae38e5cc65b1d0f6aadb439"]`. Empty array when nothing matches. This is what the name field relies on: 1 id → load it, >1 → picker. |
| `inventory.fetchCurrentEquipment` | `{userId}` | equipped items by slot (`weapon/helmet/gloves/chest/pants/boots`) with `code`, `skills`, `state`, `maxState`. |
| `gameConfig.getGameConfig` | none | `skills.<name>.levels` (cumulative `totalCost`), `battle.{pointsToWinRound,healthCost,roundsToWin}`, `items.<code>.{productionPoints,productionNeeds,flatStats,isTradable}`. |
| `gameStat.getPpMoneyValue` | none | number, money value of one production point (≈0.3902). |
| `itemTrading.getPrices` | none | flat map `{itemCode: price}` (24 items). Intermittently answers 429. |
| `itemTrading.getItemTrading` | `{itemCode}` | `{values:[{valueAt, avgValue, totalValue, totalQuantity, transactionsCount}]}` for the last ~30 days. |
| `rankingSnapshot.getHistory` | `{entityId, rankingType, range}` | daily rows `{day, rank, value, count}`. `rankingType` from a fixed enum (`userDamages`, `userBounty`, `weeklyUserDamages`, …); there is **no** daily/weekly bounty type. `range` must be `7d`, `30d`, `90d` or `1y` — anything else is a 400. Values are cumulative, so a day's damage is the delta between consecutive days. |
| `ranking.getRankingPage` | `{rankingType, limit}` | `{items:[{mu|user, rank, value, tier}], nextCursor, itemCount}`. Used for `muWeeklyDamages`. |
| `mu.getById` | `{muId}` | unit doc: `name`, `country`, `user` (owner id), `members[]`. |
| `muMember.getByMu` | `{muId}` | array of members with `totalDamagesCount`, `monthlyDamagesCount`, `weeklyDamagesCount`, `totalHelpCount` (counted from when they joined the unit). |
| `muLeague.getMuLeague` | `{muId}` | `{yearWeek, weekEndsAt, rows:[{mu, rank, points, seats, division 0-15, move, pot}]}`. |
| `country.getAllCountries` | none | array of countries (`_id`, `name`, `code`). |
| `country.getCountryById` | `{countryId}` | country doc: population, `rankings.countryWealth/countryDamages/weeklyCountryDamages`, `averageDevelopment`, `unrest`, `govType`, `warsWith[]`, `defensivePacts[]`. |
| `region.getRegionsObject` | none | map `regionId -> {name, country}`. |
| `battle.getBattles` | `{isActive?, countryId?, limit, cursor?}` | `{items:[battle], nextCursor}`. Battle has `attacker/defender.{country,damages,hitCount}`, `currentRound.{number,attackerPoints,defenderPoints,lastHits[]}`, `roundsHistory`, `isActive`, `endedAt`. No per-user battle history exists. |
| `battle.getLiveBattleData` | `{battleId}` | `{round:{attackerPoints, defenderPoints, nextTickAt, actualTickPoints, attackerDamages, defenderDamages}}`. |
| `battleRanking.getRanking` | `{battleId, dataType:"damage", type:"user", side:"attacker"|"defender"|"merged", limit}` | `{items:[{user, value, rank, lootItem?}], nextCursor, itemCount}` — per-user damage in that battle; `lootItem` is the item the rank won. |
| `battleLootSummary.getByBattleAndUser` | `{battleId, userId}` | `{totalDmg, hits, case1Count, case2Count, totalMoneyFromBounty, totalMoneyFromContract, poolLoot[]}`. **404 "Battlelootsummaries not found." on running battles and on finished battles the user did not fight in** — the page asks `battleRanking` first and only then reads the summary. |
| `war.getById` | `{warId}` | `{attacker/defender:{country, damages, wonBattlesCount}}`. |
| `company.getCompanies` | `{userId}` | array of company ids. |
| `company.getById` | `{companyId}` | company doc: `itemCode`, `name`, `production` (per hour), `estimatedValue`, `isFull`. |

Things the Dev API does **not** expose (checked by probing, not assumed): any pill/buff history (`pill.*`, `user.getPills`, `booster.*` → 404; the game client only has the `user.consumeBuff` mutation and `items.cocain.flatStats.buffDurationHours`), any per-user battle list (`battle.getUserBattles`, `user.getBattles` → 404), and a skill-reset cooldown.

## Rate limit
- `user.getUserLite` returns **429** when the page fires the enemy sheet / rankings in a burst.
- The page keeps its own token bucket at **45 requests/minute** (burst 45) and caches player names (`nameCache`) and player docs (`userCache`) in memory for the session.
- Do not raise the bucket back to 70/min: that produced visible 429s in the console.

## Pills calendar (local only, on purpose)
- `localStorage` key: `misbar.pills.<playerId>` → `{"YYYY-MM-DD": {seen, pilled, buffPercent, buffEnd, reads, readAt}}`.
- One entry per day; repeated loads that day only increment `reads`. `pilled` stays true once an active buff was seen that day.
- `pilled` is written from `skills.attack.buffsPercent > 0` or a future `buffEndAt` at the moment of the read. A snapshot without a buff means "no buff observed at that moment", **not** "no pill taken today" — the block says this in words.
- It is deliberately local-only. An earlier version published a daily `pills.json` on the public site; that file and the wake that wrote it were removed, and the URLs 404. **Do not reintroduce any public file that records a player's buff/pill state.**

## Build/simulation basis
- The build plan and hit model are derived from the API's own skill tables (`gameConfig`), the player's skill totals, `battle.healthCost` and market prices. The obfuscated `buildopt` worker is the starting point for the simulation logic; its code is not shipped and is not credited publicly (public credit is the official WarEra API).
- **Numbers are checked against the Dev API, never against RAAD.** Where the game and the simulation disagree, the game wins and the page says so.
- The page is Dev-server only. Its health/league/population numbers differ from the main game by design and must not be "fixed".

## Do not touch
- `/misbar/v1/` — previous full build, kept as the rollback path.
- No secrets in the repo, no account use, no game actions: the page is read-only.
- The page never prints raw API responses; every failure goes through one Arabic message.
