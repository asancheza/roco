# Roco — World Tour / Fleet Edition

[Jugar en el navegador](https://alejandrosanchezacosta.com/roco/) · [Miami Express](https://alejandrosanchezacosta.com/roco/play/?city=miami) · [Código fuente](https://github.com/asancheza/roco)

Arcade 3D de transporte con ocho vehículos originales: Roco, bici cargo, moto express, coche taxi, 4x4, Cyber pickup angular, camión de mudanzas y AI taxi autónomo. Doce destinos, siete autopistas continuas, contrarreloj, pedidos dobles, mejoras y combos. Interfaz de grafito inspirada en Linear y mundos de colores. Incluye una portada y el juego en `play/`. Three.js y Vite; sin modelos externos, fuentes remotas, cuentas ni servicios de backend. Open source con licencia MIT.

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

## Ejecutar

Requiere Node.js 20.19+ o 22.12+.

```sh
npm install
npm run dev
```

Abre la dirección local que indique Vite para la portada; `/play/` abre el juego. `npm run build` genera ambas páginas en `dist/`; `npm run preview` permite probarlas. Las rutas relativas funcionan también al desplegar en un subdirectorio de GitHub Pages.

`npm test` comprueba físicas, colisiones, salidas libres, pedidos, turbos, rampas, combos, objetivos, elevación, fantasmas y migración de partidas. Con el servidor de desarrollo abierto, `npx playwright install chromium` y `npm run smoke` recorren las seis rutas urbanas con teclado en Chromium y comprueban portada, controles móviles y récords tras recargar. `ROCO_URL` cambia la URL base y `ROCO_SCREENSHOTS` permite guardar capturas.

`npm run smoke:arcade` recorre la autopista con teclado, entrega en un desvío sin pulsar F, continúa más allá del mapa original, espera al fin de la cuenta atrás y comprueba los récords al recargar, los pedidos dobles en móvil y el modo de ruta libre.

`npm run smoke:world` conduce por las seis nuevas autopistas, comprueba la primera entrega automática, los objetivos y el modo libre con elevación. También valida los enlaces, las imágenes de la portada y la migración de un perfil publicado de seis ciudades.

`npm run smoke:fleet` conduce los siete vehículos con teclado, completa sus servicios automáticos, espera el fin de un turno de mudanzas y comprueba su fantasma y récord tras recargar. También completa tres viajes de taxi en Noruega, recoge pasajeros y muebles en Madrid, prueba la bici con controles táctiles y verifica ambas portadas.

## Ciudades

Bahía Bonita sirve como introducción. Madrid reinterpreta Gran Vía, Callao y Plaza de España con el Edificio España, Carrión, Cines Callao y Metrópolis. San Francisco tiene una cuadrícula de casas victorianas y un puente rojo; Bangkok, un canal y un mercado; Río, fachadas de colores, montañas y un paseo marítimo; Miami, arquitectura art déco y playa.

Son escenarios estilizados, no reproducciones cartográficas. Las rutas urbanas crecen desde 62 × 62 hasta 156 × 156 unidades. Todas las ciudades pueden elegirse desde el principio. Los turnos con al menos tres entregas abren equipos del taller; récords y medallas son locales a este navegador y se guardan por separado para cada modo.

La expansión añade Tokio (autopista elevada y neones), Arizona/Ruta 66 (mesas, cactus y motel), Noruega/Atlantic Road (islotes y puentes ondulados), Costa Amalfitana (terrazas, arcos y acantilados), Dubái (skyline escalonado y desierto) e Islandia (roca volcánica y auroras). Cada carretera tiene curvas, colores, elevaciones, geometría y nombres de salida propios. Sus enlaces usan `?city=tokyo`, `route66`, `norway`, `amalfi`, `dubai` e `iceland`.

## Contrarreloj y autopistas

### Flota y servicios

Todos los vehículos están disponibles desde el principio en el garaje. Cada uno tiene modelo procedural, ruedas animadas y diferencias reales de velocidad, turbo, respuesta al giro y protección. La bici es muy ágil y vulnerable; la moto gana velocidad; el taxi destaca en recta; el 4x4 protege mejor; la pickup angular combina turbo y giros amplios; el camión responde más despacio sin perder el ritmo arcade. Los equipos del taller se aplican además del vehículo.

Roco, bici y moto llevan los pedidos originales. Coche, 4x4, pickup y AI taxi transportan **pasajeros visibles a bordo**: golpes, frenazos y curvas bruscas reducen su confort. El camión lleva **muebles y cajas**: la mudanza paga más, pero su carga es más delicada. En ciudad, recoge en el marcador con F y vuelve a usar F en el destino. Solo los repartos permiten pedidos dobles con G.

En autopista empiezas con carga o pasajero; cada salida completa el servicio y despacha el siguiente automáticamente, sin aparcar ni regresar al almacén. Los tres servicios ganan 10–25 segundos por destino en contrarreloj y completan tres destinos en ruta libre. Los pasajeros y muebles reaccionan a la conducción brusca también en autopista; los pedidos originales siguen asegurados.

Récords y fantasmas se separan por vehículo, ciudad y modo. Los récords y trayectorias anteriores siguen perteneciendo a Roco; ampliar la flota no los sobrescribe. Los vehículos nuevos usan hasta 300 muestras adaptativas por fantasma para acotar el espacio de la flota completa; las trazas anteriores de Roco conservan su límite de 1.200. La selección se guarda localmente. Los enlaces admiten `?vehicle=bike`, `moto`, `car`, `offroad`, `cyber`, `truck`, `robotaxi` o `roco`, combinables con `city`.

El contrarreloj clásico empieza con **90 segundos**. Cada entrega suma **10–25 segundos**, según distancia, rapidez y cuidado; las nuevas Quick runs mantienen siempre sus 90 segundos fijos. En el modo clásico los pedidos siguen después de la tercera entrega; el turno termina al agotarse el reloj. Pausar o cambiar de pestaña detiene la cuenta atrás. En las ciudades, **F** recoge un pedido y **G** acepta dos: el segundo también se deteriora mientras lo llevas, pero puedes entregar ambos sin volver a Miga.

**Siete autopistas cambian de dinámica:** carreteras con curvas, sin borde frontal ni límite longitudinal. Doce tramos reutilizables generan el escenario alrededor del robot mientras avanzas; las salidas aparecen cada 420 unidades. La cámara baja mira hacia delante. Con **Classic movement**, W sigue la dirección de la autopista y A/D cambia de carril; con **Steering**, W acelera y A/D gira el vehículo. **Shift** activa el turbo. La carga está asegurada y no hay conos, barreras ni peatones cruzando.

Arrancas con el primer pedido cargado. Entra en el desvío señalado para entregar automáticamente a ocho unidades del punto; recibes tiempo y el siguiente destino sin volver a la cafetería. Si te pasas una salida por 90 unidades, se señala la siguiente: no necesitas dar marcha atrás. La ruta urbana de Miami sigue disponible en el modo libre.

Las seis nuevas carreteras también permiten **Ruta libre**: tres entregas directas, sin cuenta atrás. Los puentes, salidas, sombra, robot y cámara siguen la misma elevación.

En contrarreloj, mantener más del 110% de la velocidad base de tu vehículo y equipo, hacia delante y dentro de la calzada durante 2,5 segundos de conducción rápida activa **Speed Flow**: puntos y un nivel de combo, hasta ×5. Aflojar hace bajar el progreso; no se gana estando quieto ni en pausa. Las entregas consecutivas añaden una bonificación creciente hasta 300 puntos base; perder una salida o chocar rompe esa racha.

Cada turno contrarreloj tiene tres objetivos con recompensas únicas: en autopista, tres entregas, tres Speed Flow y 1,5 km; en ciudad, tres entregas, tres aceleradores y dos pedidos al 90%. Un fantasma translúcido reproduce la trayectoria de tu mejor puntuación al repetir una autopista en contrarreloj. Se guarda localmente al terminar el turno, con un máximo de 1.200 muestras por destino y muestreo adaptativo para mantener acotado el almacenamiento. Los récords de las versiones anteriores de tres y seis ciudades se conservan al ampliar a doce destinos.

## Jugar

- WASD o flechas: movimiento relativo a la cámara con Classic; acelerar, frenar/marcha atrás y girar con Steering.
- Mayúsculas: turbo; la batería se recarga al dejar de usarlo.
- Espacio: saltar obstáculos bajos.
- F o botón táctil F: recoger/entregar cerca del marcador.
- Arrastrar el fondo o Q/E: girar la cámara.
- R o botón táctil R: volver al centro de la autopista sin avanzar ni saltar salidas; en ciudad, detenerse y volver a la última posición segura.
- Escape o botón de pausa: pausar/reanudar.

En **Ruta libre**, recoge cada pedido en Miga y sigue el marcador hasta su destino. El turno tiene tres entregas y no hay cuenta atrás. Ganas puntos por entregas, propinas por rapidez, derrapes limpios, rampas y pasar cerca de vecinos sin chocar. Los combos llegan hasta ×5, caducan tras diez segundos sin puntuar y se pierden al chocar.

El café se derrama al girar fuerte; el helado se derrite y la pizza pierde temperatura. Los círculos verdes dan 2,4 segundos de superturbo y recargan batería, con doce segundos de recuperación. Las rampas permiten superar barreras; los charcos reducen agarre y velocidad. Chocar resta puntos y cuidado, pero no bloquea el turno. El taller permite elegir motor sport, batería XL o suspensión protectora.

Hay peatones, perros, otros robots y vecinos que saludan al recibir pedidos. El sonido es opcional, generado localmente y desactivado inicialmente. El juego no incluye analítica ni sube tus puntuaciones a un servidor. Si el almacenamiento local no está disponible, se muestra un aviso y el progreso solo vive en la página abierta.

## Publicar

El workflow `.github/workflows/pages.yml` ejecuta las pruebas, construye la portada y el juego y despliega `dist/` a GitHub Pages al subir cambios a `main`. El repositorio debe tener Pages habilitado con GitHub Actions como origen.

Es un prototipo web, no un proyecto importable en Godot. Personaje y geometría son procedurales; las imágenes de la portada son capturas del propio juego. No incluye assets de Mario ni Crazy Taxi.

## Licencia

[MIT](LICENSE). Puedes usar, modificar y redistribuir el proyecto conservando el aviso de licencia. Las dependencias mantienen sus respectivas licencias.
