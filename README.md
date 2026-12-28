# Roco — World Tour / Fleet Edition

[Play in your browser](https://alejandrosanchezacosta.com/roco/) · [Miami Express](https://alejandrosanchezacosta.com/roco/play/?city=miami) · [Source code](https://github.com/asancheza/roco)

A 3D arcade transport game with eight original vehicles: Roco, a cargo bike, an express motorbike, a taxi car, a 4x4, an angular Cyber pickup, a moving truck and a self-driving AI taxi. Twelve destinations, seven continuous highways, time attack, double orders, upgrades and combos. A Linear-inspired graphite interface and colorful worlds. Includes a landing page and the game in `play/`. Three.js and Vite; no external models, remote fonts, accounts or backend services. Open source under the MIT license.

The website and in-game UI are in English, including menus, controls, accessibility labels, shift results and error messages. Local place names keep their original spelling. Existing saved progress, records and ghosts are preserved. Destination and vehicle links offer a primary garage action that retains that selection; they do not silently start Tokyo's fixed Quick course. Touch controls are available on tablets and landscape phones as well as narrow screens.

## Quick runs: one click, 90 seconds

The main home's **Quick play** button opens `/play/?quick=1` directly on Tokyo's highway, without a garage or a tutorial modal. In-game coaching explains movement, turbo, the optional cyan line and automatic green-exit service while you drive. These runs always end after **90 seconds of active play**: deliveries pay points but never extend the clock. Pause and hidden-tab pause still freeze the simulation.

Three versioned courses fix the road, ride and Balanced equipment for everyone: **Night Flow** (Tokyo / Roco), **Atlantic Line** (Norway / express motorbike) and **Skyline Shift** (Dubai / city taxi). Three equally weighted goal mixes rotate between new Quick runs. **R / One more run** retries exactly the same course and mix; **New course + goals** changes both. Each combination has separate local records and a ghost capped at 300 adaptive samples. Completed runs still earn vehicle cosmetics, but cannot overwrite classic mode records, ghosts, equipment selection or destination progression.

Each course combines six 300-unit section types: launch, sweeper, open-sky tunnel, elevated bridge, coast and split. Yellow sweepers add real bends and less steering grip under turbo; lift turbo at the centered yellow apex for 200 base points, then accelerate out for another 300. Both rewards pay once per section and require grounded forward driving. Rough shoulders slow you without adding solid obstacles. Cyan forks offer warm-up, flow and precision lines: 160 units long, widths 10 / 8 / 6, with rewards of 300 / 400 / 550 base points after following 112 continuous units. The main road is always valid.

**Challenge a friend** copies a link with the versioned course, goal mix and score to beat, for example `play/?challenge=night-flow-v2&mix=0&target=12000`. The recipient gets the same vehicle, equipment, geometry, goals and time limit regardless of saved equipment. Clipboard failures show a selectable link instead. Scores remain local: this is friendly, honor-system competition, not an authenticated or cheat-resistant leaderboard. There are no accounts, analytics or new network services.

For a human playtest, give five new players the Quick play link without explaining the controls. Observe their first successful exit, any unclear instruction and whether they voluntarily start a second and third run. Automated driving checks are not evidence that the game is fun or that real players return.

`npm run smoke:quick` preserves the original v1 challenge and uses actual keys to complete a cyan fork, a delivery, a yellow apex and Fast Exit, then a second delivery. It checks generated tunnel/bridge/coast sections, waits for the real 90-second finish and verifies classic-save isolation, the separate ghost, copying and manually selecting a challenge link, fixed friend challenges, a new mix and phone/tablet controls. It uses the same development-server setup as the other smoke scripts.

## Driving edition: new routes, a long tour and personal style

Quick play and the garage now use **v2** of the three courses. Original `*-v1` challenge links retain their original geometry and handling; their records are never merged into v2. The new camera looks ahead into bends and green exits. Asphalt arrows and one central instruction replace the bulky objective card and minimap. Expand the goal card to see all three goals.

V2 and the long tour have a genuinely **shorter, narrow technical cut** versus a **longer, wide main road with +10% speed**. Both converge before the service exit. **B / the touch brake**, or S / Down while moving, brakes before reversing and overrides turbo. Acceleration, braking and body lean vary by vehicle. Optional locally synthesized engine, wind and grip-recovery sound remains silent on pause and mute.

**Harbor Tour** (`play/?challenge=harbor-tour-v1`) is a fixed **240-second** Miami taxi course. Its twelve-section cycle connects procedural Downtown, Harbor and Coast districts, with skyline blocks, harbor cranes and an open water edge. It is not a new city or a geographically accurate map. No delivery adds time; Gold requires five trips, all three goals and 90% care.

New courses track first forward crossings of each 300-unit section. The HUD shows a real time gap against the personal-best ghost at the same longitudinal position, never extrapolated timing. Finish results show net section points, jobs, skills and missed exits against the best-scoring run. Best individual section scores are stored separately; a final partial section appears in the breakdown but cannot become a section record. Old saves without section data still migrate.

The **AI taxi** is a distinct eighth vehicle with passengers, a rooftop sensor and no human driver. It is not a Cyber pickup upgrade. On **classic highways only**, optional **Autodrive** steers the main road and serves exits; choose Local / Express yourself. **T / its HUD button** toggles it, and manual movement takes over immediately. Its controller is a deterministic local game simulation, not an external AI service or a recreation of Tesla software. The AI taxi can also be driven manually, including in cities. Any Autodrive activation permanently marks that shift as assisted: no record, ghost or mastery is written, even after manual takeover.

The garage previews the actual selected 3D model. **Classic driver, Neon courier and Coast explorer** avatars and **Clean body, Racing stripes and Taxi checker** decorations save independently per vehicle. Roco and the driverless AI taxi have no human-avatar selector. These choices never change driving physics or fair challenge equipment.

`npm run smoke:driving` uses real keyboard input for the new cut, braking, yellow apex, 90-second finish, section records and ghost gap. It checks responsive and touch controls, visible customization and reload, autonomous passenger service with manual takeover and no competitive writes, then drives the actual **four-minute** tour through all three districts. `ROCO_SCREENSHOTS` saves evidence; `ROCO_ASSETS=public/images` refreshes the current quick-run hero.

## Power Ride: original items and rival drones

**Power Ride** (`play/?challenge=power-ride-v1`) is a separate, fixed **90-second Tokyo / Roco** course, available from the play home and garage. It never adds items, drones or coins to classic courses. Its score, section records, ghost and share links use their own versioned challenge bank; old saves and records remain unchanged. Retry keeps the same goal mix; **New course + goals** rotates Power Ride goals without leaving the mode.

Surprise boxes on the main road equip **one item**. An occupied slot skips new boxes. Press **E** or the **USE** button to activate it: **Bubble shield** protects the combo and cargo for eight seconds; **Super turbo** gives four seconds of extra speed without draining battery; **Coin magnet** attracts coins within thirteen units for eight seconds; **Pulse disc** tracks an unhit rival drone ahead within one hundred units, slowing it for six seconds and awarding 250 base points once per drone. A disc without a target still launches and expires, without a fake hit. Brake overrides superturbo.

Three-lane coin rows award 25 base points and two battery each. Moving, swaying drones can cause soft contact, a lost combo and a 100-point penalty; shielded or stunned contact does not. The three goal mixes combine coins, pulsed drones and two deliveries. Boxes and drone paths are deterministic for the shared course and mix, not remote randomness. One-time pickups and hit rewards cannot be farmed by reversing. Active objects, projectile lifetimes and retired identifiers stay bounded; pause freezes item timers, drones and discs. Models, effects and sounds are original and procedural, with no external assets or services.

`npm run smoke:power` uses real driving to equip and activate all four items, pulse two drones, complete two service exits and all goals, then wait for the actual 90-second finish. It verifies isolated records/ghosts, legacy save preservation, sharing and reload; checks desktop/tablet/phone HUD clearance; and uses real phone touch input to collect and activate a shield. `ROCO_SCREENSHOTS` saves evidence and `ROCO_ASSETS=public/images` refreshes the Power Ride hero.

`npm run smoke:controls` checks brake-to-reverse and road recovery with real keys, destination/vehicle link selection and legacy challenge precedence. It also drives with actual touch input on small phones, landscape phones and tablets, activates a shield, recovers to the road and verifies that HUD panels do not overlap the controls, each other or the projected player. The narrow-screen course camera keeps the vehicle in view while looking ahead into bends.

## Driving clarity and lighter rendering

Green exit directions begin 200 units before service, then explain the slip lane and automatic service. Earlier signs, road arrows and a bright **eight-unit green service ring** mark the same original delivery zone; no road geometry or service radius changes. Goals and Local / Express job choices start collapsed. The job summary keeps the chosen exit and side visible; expand it or press **1 / 2** to change jobs.

The garage offers **Steering** for the seven road vehicles: W accelerates, A/D progressively turns the vehicle, S brakes before reversing, and B brakes. Steering alone cannot move a stopped vehicle; reverse preserves the body's heading and reverses the steering response. **Classic movement** retains camera-relative controls and original records. Roco and all versioned fixed courses always retain their original handling. New profiles prefer Steering; existing saves keep Classic. Steering records and highway ghosts have their own per-vehicle/mode/destination banks, so they cannot overwrite classic scores or traces. Cosmetic mastery remains shared per vehicle.

Pulse discs now show a target ring, lock status and distance using the same target selection as the actual shot. Without a lock, the UI explicitly says the disc fires straight. Confirmed first hits display a short impact ring and the actual awarded points inline instead of another central popup; pause freezes the effect and reduced-motion mode disables its expansion.

Leaving an unfinished paused shift for the garage requires confirmation. **Keep playing / Escape** preserves and resumes the same shift; **Leave and open garage** discards only unfinished progress. Previously saved records and cosmetics remain intact.

**Auto / High / Low graphics** can be changed in the garage or while paused and persist locally. Low caps pixel ratio at 1 and disables dynamic shadows; High caps it at 2 with shadows. At device pixel ratio 2, Low renders exactly 75% fewer pixels. Auto chooses Low for touch screens and High otherwise, using a heuristic, not a real-device performance benchmark. Quality never removes gameplay objects or changes simulation, routes, powers or competitive records.

`npm run smoke:refinements` uses real controls to finish a three-stop Steering run, verifies separate saved records and classic ghosts, checks quality changes and pixel counts without advancing a paused run, cancels and confirms abandonment, and collects/fires a pulse with real no-target, lock and confirmed-hit feedback.

## Classic modes: one more run

Highway Time Attack offers two jobs without stopping: **1 / Local** takes the next exit; **2 / Express** skips to a further exit for an optional 800-base-point contract premium, multiplied by your combo. Rush deliveries must beat their displayed deadline; passenger and moving contracts need at least 95% care. Switching closes 100 units before the local exit and never resets cargo condition, elapsed job time or the original Local tip budget. Failing the premium condition still allows a standard fare on arrival. Ordinary completed jobs still add 10–25 seconds.

Optional **cyan turbo forks** are driveable side routes, not obstacles. Follow at least 85 units of their 120-unit line at speed for 300 base points, 25 battery and 2.4 seconds of superboost. Each fork pays once. Accurate fast cornering on the main road earns 150 base points and 12 battery; the original road stays open. Neither challenge runs during pause.

Each vehicle earns its own **mastery** when a shift finishes: Ocean paint at 3 completed jobs, Sunset paint at 5 jobs with at least 90% care, Aurora lights at 3 Speed Flows and Gold wheels at 1 turbo fork. Titles progress from Rookie to Local hero, Road artist and Flow master. Cosmetics never change physics, fares or equipment. Select them in the garage; all vehicles remain available. Existing saves migrate without changing records or ghosts.

The HUD shows points remaining to the vehicle's personal best (or score milestones for a first run); Free ride explicitly labels its score as projected. Results include a driving tip and newly unlocked cosmetics. **One more run** is the focused primary action; **R** also immediately retries the same vehicle, mode and destination. Optional locally generated engine, wind and combo-driven music start only after enabling sound and fall silent on pause, mute or shift end. No external audio, analytics or accounts.

`npm run smoke:loop` drives an Express contract and a turbo fork with real keyboard input, completes three services, waits for actual timeout and verifies mastery rewards, instant retry and saved cosmetics. It also measures the driving audio signal on play, pause and mute, then checks mobile job buttons and touch driving. Requires the development server and Chromium, like the other smoke scripts.

## Running

Requires Node.js 20.19+ or 22.12+.

```sh
npm install
npm run dev
```

Open the local address shown by Vite for the landing page; `/play/` opens the game. `npm run build` generates both pages in `dist/`; `npm run preview` lets you try them out. Relative paths also work when deploying to a GitHub Pages subdirectory.

`npm test` checks physics, collisions, unobstructed exits, orders, turbos, ramps, combos, goals, elevation, ghosts and save migration. With the development server running, `npx playwright install chromium` and `npm run smoke` drive all six city routes with keyboard input in Chromium and check the landing page, mobile controls and records after reloading. `ROCO_URL` changes the base URL and `ROCO_SCREENSHOTS` lets you save screenshots.

`npm run smoke:arcade` drives the highway with keyboard input, delivers at an exit without pressing F, continues beyond the original map, waits for the countdown to finish and checks records after reloading, double orders on mobile and Free ride mode.

`npm run smoke:world` drives all six new highways and checks the first automatic delivery, goals and Free ride mode with elevation. It also validates links, landing-page images and migration of a profile from the published six-city version.

`npm run smoke:fleet` drives all seven vehicles with keyboard input, completes their automatic services, waits for a moving shift to end and checks its ghost and record after reloading. It also completes three taxi trips in Norway, picks up passengers and furniture in Madrid, tries the bike with touch controls and verifies both landing pages.

## Cities

Bahía Bonita serves as an introduction. Madrid reimagines Gran Vía, Callao and Plaza de España with the Edificio España, Carrión, Cines Callao and Metrópolis. San Francisco has a grid of Victorian houses and a red bridge; Bangkok, a canal and a market; Rio, colorful facades, mountains and a waterfront promenade; Miami, art deco architecture and a beach.

These are stylized settings, not geographically accurate recreations. City routes grow from 62 × 62 to 156 × 156 units. All cities are available from the start. Shifts with at least three deliveries unlock workshop equipment; records and medals are local to this browser and saved separately for each mode.

The expansion adds Tokyo (an elevated highway and neon lights), Arizona/Route 66 (mesas, cacti and a motel), Norway/Atlantic Road (islets and rolling bridges), the Amalfi Coast (terraces, arches and cliffs), Dubai (a tiered skyline and desert) and Iceland (volcanic rock and auroras). Each road has its own bends, colors, elevations, geometry and exit names. Their links use `?city=tokyo`, `route66`, `norway`, `amalfi`, `dubai` and `iceland`.

## Time attack and highways

### Fleet and services

All vehicles are available in the garage from the start. Each has a procedural model, animated wheels and real differences in speed, turbo, steering response and protection. The bike is very agile and vulnerable; the motorbike offers more speed; the taxi excels on straights; the 4x4 offers better protection; the angular pickup combines turbo with wide turns; the truck responds more slowly without losing the arcade pace. Workshop equipment applies on top of the vehicle's attributes.

Roco, the bike and the motorbike carry the original orders. The car, 4x4, pickup and AI taxi carry **visible passengers on board**: impacts, hard braking and sharp turns reduce their comfort. The truck carries **furniture and boxes**: moving jobs pay more, but their cargo is more delicate. In cities, pick up at the marker with F and use F again at the destination. Only delivery jobs allow double orders with G.

On highways, you start with cargo or a passenger; each exit completes the service and automatically assigns the next one, without parking or returning to the warehouse. All three service types earn 10–25 seconds per destination in time attack and complete three destinations in Free ride. Passengers and furniture also react to rough driving on highways; the original orders remain secured.

Records and ghosts are separated by vehicle, city and mode. Previous records and traces still belong to Roco; expanding the fleet does not overwrite them. New vehicles use up to 300 adaptive samples per ghost to bound storage for the entire fleet; previous Roco traces retain their 1,200-sample limit. The selection is saved locally. Links support `?vehicle=bike`, `moto`, `car`, `offroad`, `cyber`, `truck`, `robotaxi` or `roco`, combined with `city`.

Classic time attack starts with **90 seconds**. Each delivery adds **10–25 seconds**, depending on distance, speed and care; the new Quick runs always keep their fixed 90 seconds. In classic mode, orders continue after the third delivery; the shift ends when the clock runs out. Pausing or switching tabs stops the countdown. In cities, **F** picks up one order and **G** accepts two: the second also deteriorates while you carry it, but you can deliver both without returning to Miga.

**Seven highways change the dynamics:** winding roads with no forward boundary or longitudinal limit. Twelve reusable sections generate the scenery around the robot as you move; exits appear every 420 units. The low camera looks ahead. With **Classic movement**, W follows the highway's direction and A/D changes lanes; with **Steering**, W accelerates and A/D turns the vehicle. **Shift** activates turbo. Cargo is secured and there are no cones, barriers or pedestrians crossing.

You start with the first order loaded. Take the marked exit to deliver automatically within eight units of the service point; you receive time and the next destination without returning to the cafe. If you pass an exit by 90 units, the next one is marked: you do not need to reverse. Miami's city route remains available in Free ride mode.

The six new roads also support **Free ride**: three direct deliveries, with no countdown. Bridges, exits, the shadow, the robot and the camera all follow the same elevation.

In time attack, maintaining more than 110% of your vehicle and equipment's base speed, moving forward and staying on the road for 2.5 seconds of fast driving activates **Speed Flow**: points and one combo level, up to ×5. Slowing down reduces progress; none is earned while stationary or paused. Consecutive deliveries add a growing bonus of up to 300 base points; missing an exit or crashing breaks that streak.

Each time attack shift has three goals with one-time rewards: on highways, three deliveries, three Speed Flows and 1.5 km; in cities, three deliveries, three boosts and two orders at 90% care. A translucent ghost replays the path of your best-scoring run when you repeat a highway in time attack. It is saved locally at the end of the shift, with a maximum of 1,200 samples per destination and adaptive sampling to keep storage bounded. Records from the previous three- and six-city versions are preserved when expanding to twelve destinations.

## Playing

- WASD or arrow keys: camera-relative movement with Classic; accelerate, brake/reverse and turn with Steering.
- Shift: turbo; the battery recharges when you stop using it.
- Space: jump over low obstacles.
- F or the F touch button: pick up/deliver near the marker.
- Drag the background or use Q/E: rotate the camera.
- R or the R touch button: return to the center of the highway without moving forward or skipping exits; in cities, stop and return to the last safe position.
- Escape or the pause button: pause/resume.

In **Free ride**, pick up each order at Miga and follow the marker to its destination. The shift has three deliveries and no countdown. You earn points for deliveries, speed-based tips, clean drifts, ramps and passing close to neighbors without colliding. Combos reach up to ×5, expire after ten seconds without scoring and are lost on collision.

Coffee spills during sharp turns; ice cream melts and pizza cools down. Green rings grant 2.4 seconds of superturbo and recharge the battery, with a twelve-second cooldown. Ramps let you clear barriers; puddles reduce grip and speed. Collisions cost points and care, but do not prevent you from completing the shift. The workshop lets you choose a sport engine, an XL battery or protective suspension.

There are pedestrians, dogs, other robots and neighbors who wave when receiving orders. Sound is optional, generated locally and off by default. The game has no analytics and does not upload your scores to a server. If local storage is unavailable, a warning appears and progress exists only in the open page.

## Publishing

The `.github/workflows/pages.yml` workflow runs tests, builds the landing page and game, and deploys `dist/` to GitHub Pages when changes are pushed to `main`. The repository must have Pages enabled with GitHub Actions as its source.

This is a web prototype, not a project that can be imported into Godot. The character and geometry are procedural; landing-page images are screenshots of the game itself. It includes no Mario or Crazy Taxi assets.

## License

[MIT](LICENSE). You may use, modify and redistribute the project while retaining the license notice. Dependencies retain their respective licenses.
