# MISBAR — notes for the next agent

Verified against the live Dev API (`https://apidev.warera.io/trpc`) and the live page. Nothing here is inferred from RAAD.

## Build
- Live: `/misbar/` (root link, six pages: `index/player/intel/country/battles/market/sim.html`).
- Source of truth for the build lives outside the repo; the deployed files are the seven pages + `app.js` (copied to `app.<md5-10>.js`) + `ver.txt`.
- Frozen historical copies, not the live build and not kept in sync: `/misbar/v1/` (rollback), `/misbar/v2/` (Dec 14 single page), `/misbar/next/` (Dec 17), `/misbar/classic/` (pre-split). They still carry the old alliance gate; nobody links to them.

## 1 Jan 2027: the alliance gate is gone
- He withdrew it in the app chat: «و عايز افتحه ل اي دوله عادي مش لازم دول حلف مصر». Removed from the page entirely: no viewer country check, no alliance read on boot, no blocked state, no gate card in any of the seven pages. `allianceOfEgypt()` stays because the الحلف card needs the alliance's country list; it no longer gates anything.
- Anything that used the gate's `state.viewerCountry` now takes it from the loaded player (`loadPlayer`).

## 1 Jan 2027 (evening): the skill split, rebuilt on RAAD's method + a case-farming plan
- He said the point distribution was wrong («توزيع النقط بتاعت المهارات هنا غلط جدا») and that he knows the method from RAAD («المفروض انا عارف الطريقه كويس من رعد»). RAAD is the reference; the old planner was not RAAD's method at all.
- **What the old planner did wrong** (all four found in `bestAllocation`, replaced by `planAlloc`):
  1. It scored **damage per hit only**. RAAD's optimizer scores a whole session, hits × damage per hit, so health, hunger, armor and dodge — which buy hits — counted for nothing and the plan set them to 0.
  2. It searched **four skills** (attack, precision, crit chance, crit damage). His points in health, hunger, armor, dodge and loot were invisible.
  3. Its budget was **the cost of those four skills + `availableSkillPoints`**, not his real `leveling.totalSkillPoints`. His plan spent 14 points out of a real total he never saw.
  4. It had no overflow rule: precision above 100 is +4 attack per point and crit chance above 100 is +4 crit damage per point (buildopt, and RAAD v9.5). Both are now applied in `planPerHit`.
- **The method now** (`planAlloc`): budget = `leveling.totalSkillPoints` − the points already in the economy skills (production, energy, companies, entrepreneurship, management, stamina), which the plan leaves alone; values, costs and `unlockAtLevel` from `gameConfig.skills[n].levels`; caps from buildopt (attack/precision/crit chance/crit damage 8, armor and health 6, dodge 7, loot 6); objective = session damage. The hit side and the damage side are independent, so it searches each and joins them on the budget (11 ms on a 172-point player in node).
- **Parity check**: RAAD's own `calcHitDamage` + session arithmetic transcribed and run next to `planScore` on one player — per-hit 861.610, hits 140, session damage 120,625, identical to the last decimal. RAAD's `enumerate`/caps/budget were read line by line; the only deliberate difference is that RAAD assumes a T6 gear set while Misbar uses the gear the player actually wears.
- **Two plans on the page**, same table, so the trade is visible: «أقوى ضرر» (max session damage) and «أكبر عدد صناديق» (max expected cases, then whatever is left on damage).
- **What drives cases (measured, not assumed)**: the per-hit roll at the loot-chance skill's percentage. Across 31 players in 3 finished battles, `battleLootSummary` gave 96 cases over 779 hits, and hits × lootChance% predicted 95.8; a damage model or a per-20-hits pool model missed by 1.7×. So the case plan buys hits (health, hunger, armor, dodge) and the loot skill, and nothing in the attack tree.
  - Not established: `gameConfig.battle` carries pool parameters (`hitFor1CaseInPool` 20, `casesPer1kDamagesInPool` 1, `rankingsLootPercentPer1kDmg` 1.5) and `poolLoot` came back empty on every summary read, so a damage term at the end of a battle cannot be ruled out. The page says the case number is the per-hit part only.
- **Two number bugs fixed in `session()`**: it fed `totalAfterSoftCap` (already armor/(armor+40)*100) back into the same curve, double-counting the reduction (hits were ~47% too high); and it started from `currentBarValue`, so the plan depended on how full the bars happened to be when the page was opened. It now uses the raw `total` and a full bar, which is RAAD's session.
- **The table**: it now lists every skill that has points, shows levels and points in separate rows («مجموع المستويات» vs «النقط»), and the totals add up to their own columns. The old one printed a levels column with a points total (7 levels under a 13), which is what he spotted.

## 1 Jan 2027 (late): the player and the last simulation are kept
- He said the simulate tab does not remember the player («بعمل محاكه مش بيحفظ تسجل اللاعب»). Until now the only carrier of the player was `?player=` in the address: a bare link, another tab or a reload started from an empty page.
- One store, three keys, no second mechanism:
  - `misbar.player.v1` `{id, name, at}` — written on every successful `loadPlayer`, read by `boot()` when the address has no `?player=`, and then written back into the address so tab links keep carrying it. `go()` falls back to it too. A 404 (server reset) calls `forgetPlayer()` so a dead id is not retried on every reload.
  - `misbar.sim.v1` `{food, pill, battle}` — the simulation settings, restored into `sim` and into the three controls (`syncSimControls`) so the page opens on the same window and food he last used.
  - `misbar.simLast.v1` — the last finished run: player name and id, time, food/pill/battle, the budget, and both plans' numbers with their per-skill rows.
- The saved run is shown when there is no live one (no player yet, or a failed read) by `renderLastRun()`, with its player, its time and a line saying it is not a live read. A fresh run replaces it and re-saves.
- Verified in a headless Chrome session driven over CDP: run one load with `?player=`, then load the bare address — the player comes back, the address is rewritten to `?player=…`, and the simulation re-runs by itself; then load a dead id — the key is dropped and the saved run is drawn with its stamp.

## 1 Jan 2027 (late, second pass): the gear optimizer
- He asked for the simulation to try every suitable gear piece («هليه بقا يعمل محاكه و يجرب كل قطع الجير المناسبه»). New card «أفضل طقم جير» under the plan on the sim page.
- Built the way RAAD's Builds optimizer is built: a candidate list per slot read from `gameConfig.items` (6 codes a slot, 36 in all), every combination scored by the whole session (46,656 sets), and a piece he already wears keeps its real roll while a piece he does not wear is scored at the middle of its `dynamicStats` range.
- Two things the Dev server settles for it: **no level gate** — nothing in `gameConfig.items` limits a piece by player level, so every tier of every slot is wearable and "suitable" is the slot itself; and **no gear price** — `gameStat.getEquipmentAvgByCode` answers 0 and the order book has no gear (two-day-old market), so the card never quotes a cost, only what each change buys.
- Output: best set for damage, best set for cases, both against what he wears, then a one-slot-at-a-time shopping list with the damage and case gain of each swap (the plan is re-run for each swap, so both numbers are that set's own best).
- With no cost to trade against, the best set for both plans is the top tier in every slot; the useful part is the shopping list and the per-slot gain. The card says this rather than pretending the two sets differ.
- Fixed on the way: `ITEM_AR.jet` was «فحم» (coal) — `jet` is the mythic weapon in `gameConfig.items`, so it now reads «طائرة».

## 1 Jan 2027 (night): the player database and the pill table
- He asked for a database of every player on the Dev server («اعمل داتا بيز يجمع فيها كل لاعب ف السيرفر») and then for the pill table it feeds («الجدول بتاع الحبه»).
- **Collector**: `misbar/collect/players.mjs`, plain node, no dependencies. Reads the world start from a country's `createdAt`, lists every player country by country, then reads each player document and their worn gear. Same-tick calls go out as one batched tRPC request (the server counts a batch as one) and the loop backs off on `ratelimit-remaining`, so a full sweep is ~98 requests and about two minutes. First run: **775 players** in `world-202612311332`.
- **Store**: `misbar/data/<world>/<YYYY-MM-DD>.json` (full snapshot, overwritten by later runs the same day) + `misbar/data/<world>/pills.json` (every pill actually seen, with the time it was seen, last 40 per player) + `misbar/data/index.json` (worlds, days, latest). The world id is the world's own start date, so a reset opens a new folder and the old world stays readable and unmixed.
- Per player: level, all skill levels, worn gear with its rolls and durability, lifetime and weekly damage, money, health and hunger bars, buff/debuff codes, percentages and end times, country, unit, last connection.
- **Schedule**: `.github/workflows/misbar-players.yml`, every six hours. Six because a pill lasts eight hours and a single daily read would miss most of them; each run appends what it sees.
- **Pill table** on the استخبارات page (`#pillCard`): reads `data/index.json` then `data/<world>/pills.json` — never the game — so it works when the API is throttled and keeps a player who logged off. Groups: about to end (<90 min), on a pill, recently ended, each with the percentage, the time left and how many pills are on record. It says plainly that a day with no entry means "not seen buffed at a read", not "no pill".
- Not observable, and the card does not pretend otherwise: whether a player is *holding* an unspent pill — the API publishes no inventory.

## Dev-server resets (this one: world created 2026-12-31 13:32 UTC)
- A reset re-creates every country, so **country `createdAt` is the world start**. `noteWorld()` keeps that stamp (`localStorage misbar.world.v1`) and, when it changes, drops the local caches that describe the old world: the scanned name index (`misbar.nameIndex.v1`) and the pins (`misbar.pins.v1`, which hold country and battle ids that no longer exist). Player ids survive a reset (accounts persist), so the pill calendar and the watch list stay valid.
- `freshNote()` prints the reset time under the cumulative numbers on the player card and the الحلف card while the world is younger than 14 days. Those counters (damage, bounty, country wealth) are counted from the reset, not from account age.
- A `?player=` id from before a reset 404s: the card now says so in words and drops the parameter from the URL instead of repeating a dead read.
- `gameStat.getPpMoneyValue` answers **0** on a fresh server (nothing traded yet). The market card shows «—» with «السيرفر لسه مطلعش قيمة» instead of a 0 that looks like a price.
- Other numbers that look broken but are honest on a fresh world: weekly damage ≈ lifetime damage, 30-day price history with one or two rows, empty `rankingSnapshot.getHistory`, no MU league history, few live hits for the measured-hit line.
- No secrets, no account use, no game actions. Read-only public API calls.

## tRPC endpoints the page calls
All are GET with `?input=<urlencoded JSON>`; `?input` is omitted for void procedures.
Same-tick calls are sent together as one batch (see "Data layer" below).

| path | input | returns / notes |
|---|---|---|
| `user.getUserById` | `{userId}` | full player doc: `skills.*` (value/total/equipment/overflow/militaryRankPercent/ammoPercent/buffsPercent/currentBarValue/hourlyBarRegen), `leveling` (level/totalXp/prestigeLevel), `stats.wealth`, `rankings.{userDamages,weeklyUserDamages,userBounty}`, `dates.lastConnectionAt/lastSkillsResetAt`, `militaryRank`, `mu`, `country`, `createdAt`. 404 "Users not found." for an unknown id. |
| `user.getUserLite` | `{userId}` | small profile (username, country). Batching and the 120 s cache keep the burst that used to return 429 out of the picture. |
| `user.getUsersByCountry` | `{countryId, limit, cursor}` | page of `{items:[{_id}]}` — ids only, no names. |
| `search.searchUsers` | `{searchText}` | plain JSON array of **user id strings** (not objects), e.g. `["6ae38e5cc65b1d0f6aadb439"]`. Empty array when nothing matches. This is what the name field relies on: 1 id → load it, >1 → picker. |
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

## Data layer (batched reads)
- One HTTP request per tick of same-tick calls. A batch is
  `GET /trpc/a,b?batch=1&input={"0":{...},"1":{...}}` and answers one array of
  `{result:{data}}` / `{error:{...}}` in call order; the server counts it as ONE request.
  A single call stays `/trpc/a?input=...`.
- Void-input procedures (`gameConfig.getGameConfig`, `gameStat.getPpMoneyValue`,
  `country.getAllCountries`, `region.getRegionsObject`, `itemTrading.getPrices`) must be
  sent with NO input key: the server answers 400 "Expected void, received object" otherwise.
  A void procedure inside a batch works (verified with a 3-procedure batch).
- Pacing follows the server's own headers, not a fixed bucket: `ratelimit-limit: 100`,
  `ratelimit-policy: 100;w=60`, `ratelimit-remaining`, `ratelimit-reset` (seconds).
  On 429/503 the layer waits out `retry-after` / `ratelimit-reset` and retries once.
- Per-procedure response cache above the client (short TTLs: config/countries/regions 10 min,
  prices 60 s, player docs 30 s, MU/war/company 1-2 min). Explicit reloads clear it
  (`clearApiCache()` in loadPlayer, the معركة/السوق/المحاكاة buttons).
- In-flight de-duplication by procedure+input, so two tabs asking for the same doc share a call.
- Reference: `@wareraprojects/api` 0.5.0 (tRPC client, batching, rate-limit headers) and
  https://warera.realmarijn.nl/api-explorer. Measured with the page on the Dev server:
  a full sweep of all five tabs is ~18 HTTP requests for ~115 procedure calls
  (the old one-request-per-call build needed 108+ and did not finish the country tab in 25 s).

## Pills calendar
- **Current state comes from the API, always**: `buffs.buffCodes` / `buffs.buffEndAt` /
  `buffs.debuffCodes` / `buffs.debuffEndAt` on `user.getUserById`, percentages from
  `skills.attack.buffsPercent` / `debuffsPercent`. The block renders that on every load with a
  live countdown, so it works on a browser with empty storage. (The old code read
  `u.buffEndAt` / `u.dates.buffEndAt`, which do not exist, so the end time never showed.)
- `buffs` is `{}` when nothing is running, so "no buff" is a real API answer, not a failed read.
- **There is no pill/buff history in the API.** No buff/pill procedure exists in the SDK's 149
  procedures or the explorer (only the current-state fields above), and
  `transaction.getPaginatedTransactions` answers 401 "API token required" without a key and has
  no buff/pill transaction type. The calendar can only record forward.
- History stays local on purpose: `localStorage` key `misbar.pills.<playerId>` →
  `{"YYYY-MM-DD": {seen, pilled, buffPercent, buffEnd, reads, readAt}}`, one entry per day,
  repeated loads only increment `reads`. A snapshot without a buff means "no buff observed at
  that moment", **not** "no pill taken today" — the block says so in words.
- Do not reintroduce any public file that records a player's buff/pill state.

## Expected damage on the readiness card (29 Dec 2026)
- He asked for the damage, not the hit count: «انا عايز اعرف فيه دامج قد اي زي متوقع مش كام ضربه» (app chat 29 Dec 21:51). The الحلف card now leads with «الضرر المتوقع» = available hits × expected damage per hit, and every player row shows his own expected damage.
- **The game never publishes damage per hit.** The base is the page's buildopt hit model (attack total × precision/crit), scaled by `HIT_CAL` (1.21). That factor was measured, not guessed: the last hits of every live round in `battle.getBattles` carry the damage each hit actually did, and over 539 hits from 73 live battles on 29 Dec the model ran about 20% under the real damage (median ratio 1.21, weighted 1.66 — the spread per player is wide, so treat a single row as ±50% and a whole card as ±20%).
- The card recomputes the factor on every load from the alliance's own hitters when three or more of them appear in the live feed, and uses a player's own measured per-hit (shrunk toward the model, `SHRINK_HITS`) when he has at least three real hits there. The note under the card says how many real hits and battles the number was measured on.
- Damage per hit is NOT proportional to attack power alone: measured ratios of real damage to attack power ran from 0.24 to 31 across 96 players (buffs/debuffs and gear move it). Do not "simplify" this into hits × attack × constant.
- Still hits-only: the battle intel card (`renderIntelBattle`) shows available hits per side; it has `ready` per row already and can take the same treatment if he asks.
- `ver.txt` and the hashed `app.<md5-10>.js` name are the cache-bust pair: edit `app.js`, bump `BUILD` to the same stamp as `ver.txt`, re-copy to the new hash name, and update the `<script src>` in every page.

## Build/simulation basis
- The build plan and hit model are derived from the API's own skill tables (`gameConfig`), the player's skill totals, `battle.healthCost` and market prices. The obfuscated `buildopt` worker is the starting point for the simulation logic; its code is not shipped and is not credited publicly (public credit is the official WarEra API).
- **Numbers are checked against the Dev API, never against RAAD.** Where the game and the simulation disagree, the game wins and the page says so.
- The page is Dev-server only. Its health/league/population numbers differ from the main game by design and must not be "fixed".

## Do not touch
- `/misbar/v1/` — previous full build, kept as the rollback path. `misbar/` and `misbar/v2/` are the same two files and must stay identical.
- No secrets in the repo, no account use, no game actions: the page is read-only.
- The page never prints raw API responses; every failure goes through one Arabic message.

## Contract facts corrected against the SDK / explorer / live Dev API
- `battle.getBattles` does accept `countryId` (undocumented in the explorer, verified live: 100 of
  100 rows involve that country). It also accepts `isActive`, `limit` (1-100), `cursor`.
  **Without `isActive` it returns active and finished battles together** (a `countryId, limit: 60`
  call returned 60 rows of which 2 were active). The wars card counts `battles` from that mixed
  list while labelling them "معركة جارية" — left as is because changing the filter changes the
  displayed count; it needs his OK.
- `search.searchUsers` takes `searchText` only. An extra `limit` is accepted and ignored
  (identical results with and without it).
- `company.getCompanies` takes `{userId, perPage, cursor}` and returns `{items: [companyIds]}`.
- `company.getById` answers the company document.
- `user.getUsersByCountry` takes `{countryId, limit, cursor}`; items carry only `_id, createdAt`.
- `battleRanking.getRanking` takes `{battleId?, roundId?, warId?, dataType, type, side, limit?}`;
  `limit` is honoured (6 -> 6 rows, 50 -> all 9 on a small battle).
- `battleLootSummary.getByBattleAndUser` answers a document for a **running** battle the player
  fought in (verified); it 404s when there is no summary for that player and battle.
- `rankingSnapshot.getHistory` needs `entityId, rankingType, range` (7d/30d/90d/1y); `userBounty`
  works.
- `itemTrading.getItemTrading` 404s for a code with no trading record (`toolbox`).
- `tradingOrder.getTopOrdersPerItemCode({itemCodes, limit})` is a real bulk endpoint, but it
  returns order-book sides, not the 30-day averages السوق shows today, so it is not a
  like-for-like swap. The market tab already reads prices + 10 item histories in ONE request.
- A batch carries at most **50 calls**: a 182-call batch answers `431` (header too large) and a
  120-call POST answers `413 Batch size too large (max 50)`. A 50-call GET batch (4.1 KB URL)
  answers 200, so the layer batches at 50.
- The ratelimit headers count **HTTP requests, not procedures**: a batch of 10 calls moved
  `ratelimit-remaining` by 1. Limit is `100;w=60` on the Dev server.
- `search.searchAnything` is prefix-only too, and wildcards (`%x%`, `*x*`) are not honoured:
  `ayyubi` answers nothing, `_Ayyubi_` answers him. That is why the player search falls back to
  matching inside the published player lists (below) instead of asking the server again.
- Name fallback: `user.getUsersByCountry({countryId, limit<=100, cursor})` gives a country's
  player ids (default page 10, max 100, `nextCursor`), and `user.getUserLite` gives each name,
  level and country. The Dev server holds **676 players across 182 countries** (largest country
  47), so the page reads Egypt's alliance + the viewer's country first (86 names, ~1 request),
  and the whole server only when that misses (677 names, ~18 requests, ~5 s), then caches the
  index in localStorage for six hours. A per-country cap of 300 ids and a total cap of 2500
  names keep it bounded if the real server is ever much bigger.
