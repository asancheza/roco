import './style.css';
import * as THREE from 'three';
import { createWorld } from './world.js';
import { STOPS, depotFor, stopForIndex, newGame, orderFor, targetFor, distanceToTarget, interact, resetPosition, step, resultFor, formatTime, canInteract } from './game.js';
import { LEVELS, EQUIPMENT, BOOST_PADS, RAMPS, actorsAt, hazardBoxes } from './levels.js';
import { emptyProfile, readProfile, writeProfile, recordRun, recordsFor,ghostFor,saveGhost,MEDALS } from './profile.js';
import {highwayX,highwayYaw,highwayHeight,highwayStop,highwayRoute,HIGHWAY_ROUTES,isHighway} from './highway.js';
import {newReplay,captureReplay,replayAt} from './replay.js';
import {VEHICLES,vehicleFor,serviceFor} from './fleet.js';

const $ = (id) => document.getElementById(id);
let profile = emptyProfile();
let storageError = '';
try {
  profile = readProfile(localStorage);
} catch (error) {
  console.error('Roco progress could not be loaded:', error);
  storageError = 'No se pudo leer el progreso. Puedes jugar, pero tus récords anteriores no se han cargado.';
  $('storage-notice').textContent = storageError;
  $('storage-notice').classList.remove('hidden');
}
let selectedLevel = profile.unlocked;
let selectedMode='arcade';
const citySlugs=['bahia','madrid','sf','bangkok','rio',...Object.values(HIGHWAY_ROUTES).map((route)=>route.slug)];
const requestedCity=citySlugs.indexOf(new URLSearchParams(location.search).get('city'));
if(requestedCity>=0) selectedLevel=requestedCity;
const requestedVehicle=new URLSearchParams(location.search).get('vehicle');
if(VEHICLES.some((vehicle)=>vehicle.id===requestedVehicle))profile.vehicle=requestedVehicle;
let state = newGame(selectedLevel,profile.equipment,selectedMode,profile.vehicle);
let world;
let replay;
let cityFilter='all';
let cameraYaw = 0.58;
let toastUntil = 0;
let bonusUntil=0;
let soundEnabled = false;
let audio;
let lastFrame = 0;
let cameraReady = false;
let dragging = null;
let jumpRequested = false;
let viewportWidth = innerWidth;
let viewportHeight = innerHeight;
const keys = new Set();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const map = $('minimap').getContext('2d');
const cameraGoal = new THREE.Vector3();
const lookGoal = new THREE.Vector3();
const lookAt = new THREE.Vector3(0, 0, 0);
const ui = Object.fromEntries(['delivered', 'timer', 'task-label', 'distance', 'task-title', 'task-description', 'progress', 'cargo-label', 'cargo-value', 'battery-value', 'battery', 'speed', 'target-tag', 'target-tag-label', 'target-tag-distance', 'interaction', 'interaction-text'].map((id) => [id, $(id)]));

function showError(error) {
  console.error('Roco could not run:', error);
  $('loading').classList.add('hidden');
  $('error-text').textContent = `La demo necesita un navegador con WebGL 2 y aceleración gráfica. ${error instanceof Error ? error.message : String(error)}`;
  $('error').classList.remove('hidden');
}
function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('visible');
  toastUntil = performance.now() + 3200;
}
function showBonus(bonus) {
  if(!bonus) return;
  $('bonus-pop').textContent=`${bonus.label} +${bonus.points.toLocaleString('es-ES')} · ×${bonus.combo}`;
  $('bonus-pop').classList.add('visible');
  bonusUntil=performance.now()+1800;
}
function beep(kind = 'pickup') {
  if (!soundEnabled || !audio) return;
  const now = audio.currentTime;
  const notes = kind === 'hit' ? [140, 90] : kind === 'hop' ? [380, 600] : kind === 'boost' ? [300,600,900] : kind === 'pickup' ? [440, 554, 660] : [523, 659, 784, 1047];
  notes.forEach((frequency, index) => {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, now + index * 0.08);
    gain.gain.setValueAtTime(0, now + index * 0.08);
    gain.gain.linearRampToValueAtTime(0.055, now + index * 0.08 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.08 + 0.18);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(now + index * 0.08);
    oscillator.stop(now + index * 0.08 + 0.2);
  });
}
function persist() {
  try {
    writeProfile(localStorage,profile);
    storageError = '';
    $('storage-notice').classList.add('hidden');
  } catch (error) {
    console.error('Roco progress could not be saved:',error);
    storageError = 'No se ha podido guardar. El progreso solo durará mientras esta página siga abierta.';
    $('storage-notice').textContent=storageError;
    $('storage-notice').classList.remove('hidden');
  }
}
function renderGarage() {
  const service=serviceFor({vehicle:profile.vehicle});
  $('level-list').innerHTML=LEVELS.map((level,i)=>{
    const record=recordsFor(profile,selectedMode,profile.vehicle)[i];
    const recordText=record?`${MEDALS[record.medal]} · ${selectedMode==='arcade'?record.delivered+' '+(record.delivered===1?service.unit:service.plural):formatTime(record.time)}<br>${record.score.toLocaleString('es-ES')} puntos`:'Tu primera vuelta te espera';
    const highway=isHighway({level:i,mode:selectedMode});
    const hidden=cityFilter==='highway'&&!highway||cityFilter==='city'&&highway;
    return `<button class="level-card${hidden?' hidden':''}" data-level="${i}" aria-pressed="${i===selectedLevel}" data-theme="${level.theme}"><span class="city-art" aria-hidden="true">${['☀','▥','≋','◇','♧','◒','▤','⌁','≋','◠','▥','✧'][i]}</span><span class="route-number">${String(i+1).padStart(2,'0')} · ${highway?'EXPRESS':'CITY'}</span><strong>${level.name}</strong><span class="route-subtitle">${highway?'Carretera continua · ':''}${level.subtitle}</span><span class="route-record">${recordText}</span></button>`;
  }).join('');
  $('vehicle-list').innerHTML=VEHICLES.map((vehicle)=>`<button class="vehicle-card" data-vehicle="${vehicle.id}" aria-pressed="${vehicle.id===profile.vehicle}"><img src="../images/vehicle-${vehicle.id}.png" width="720" height="440" alt="" /><strong>${vehicle.name}</strong><span>${serviceFor({vehicle:vehicle.id}).name}</span></button>`).join('');
  const vehicle=vehicleFor(profile.vehicle);
  $('vehicle-summary').textContent=`${vehicle.description} Velocidad ${Math.round(vehicle.speed*100)}% · Agilidad ${Math.round(vehicle.handling*100)}% · Daño por golpe ${Math.round(vehicle.protection*100)}%. Referencia: Roco = 100%. Récords propios por vehículo y modo.`;
  $('route-mode-description').textContent=`Sin cuenta atrás. Tres ${service.plural} a tu ritmo.`;
  $('arcade-mode-description').textContent=`Cada ${service.unit} suma tiempo. Rachas, objetivos y tu fantasma récord en autopistas.`;
  $('start-run').innerHTML=`${service.id==='passenger'?'Vamos a llevar pasajeros':service.id==='moving'?'Empezar la mudanza':'Vamos a repartir'} <span>↗</span>`;
  $('equipment-list').innerHTML=EQUIPMENT.map((gear)=>{
    const locked=gear.unlock>profile.unlocked;
    return `<button class="equipment-card" data-gear="${gear.id}" aria-pressed="${gear.id===profile.equipment}" ${locked?'disabled':''}><strong>${gear.name}${locked?' · bloqueado':''}</strong><span>${locked?`Completa ${LEVELS[gear.unlock-1].name} para desbloquearlo.`:gear.description}</span></button>`;
  }).join('');
  const level=LEVELS[selectedLevel];
  $('level-goal').textContent=isHighway({level:selectedLevel,mode:selectedMode})
    ?`${highwayRoute(selectedLevel).name}: W acelera, A/D cambia de carril. ${service.id==='parcel'?'Entregas automáticas':service.id==='passenger'?'Deja y recoge pasajeros automáticamente':'Descarga y carga muebles automáticamente'} en cada salida. ${selectedMode==='arcade'?'Turbo + carretera limpia = Speed Flow.':`Tres ${service.plural} sin cuenta atrás.`}`
    :selectedMode==='arcade'
    ?`Empiezas con 90 s. Cada ${service.unit} suma 10–25 s. ${service.id==='parcel'?'F recoge uno; G acepta dos.':`F: ${service.action.toLowerCase()} / completar servicio.`} Oro: 6 ${service.plural} y 85% de cuidado.`
    :`Ruta sin reloj: tres ${service.plural}. Oro: menos de ${formatTime(level.gold)} y 85% de cuidado.`;
  for(const button of document.querySelectorAll('[data-mode]')) button.setAttribute('aria-pressed',String(button.dataset.mode===selectedMode));
  $('garage-save-note').textContent=storageError||'Récords y medallas guardados solo en este navegador.';
  $('city-name').textContent=level.city;
  $('city-time').textContent=level.time;
  const phase=state.phase;
  state=newGame(selectedLevel,profile.equipment,selectedMode,profile.vehicle);
  state.phase=phase;
  if(world) world.configure(selectedLevel,selectedMode);
}
function openGarage() {
  if(state.phase==='playing') return;
  keys.clear();
  jumpRequested=false;
  state=newGame(selectedLevel,profile.equipment,selectedMode,profile.vehicle);
  state.phase='menu';
  $('garage').classList.remove('hidden');
  $('finish').classList.add('hidden');
  $('pause-panel').classList.add('hidden');
  $('hud').classList.add('hidden');
  $('pause').classList.add('hidden');
  $('intro').classList.add('hidden');
  $('intro-footer').classList.add('hidden');
  document.body.classList.remove('playing','boosting');
  cameraReady=false;
  renderGarage();
  $('close-garage').focus();
}
function closeGarage() {
  state.phase='intro';
  $('garage').classList.add('hidden');
  $('intro').classList.remove('hidden');
  $('intro-footer').classList.remove('hidden');
  $('start').focus();
}
function start() {
  state = newGame(selectedLevel,profile.equipment,selectedMode,profile.vehicle);
  replay=isHighway(state)&&selectedMode==='arcade'?newReplay(state):null;
  world.configure(selectedLevel,selectedMode);
  state.phase = 'playing';
  keys.clear();
  jumpRequested = false;
  $('intro').classList.add('hidden');
  $('intro-footer').classList.add('hidden');
  $('finish').classList.add('hidden');
  $('pause-panel').classList.add('hidden');
  $('garage').classList.add('hidden');
  $('hud').classList.remove('hidden');
  $('turn-goals').open=viewportWidth>600;
  $('pause').classList.remove('hidden');
  document.body.classList.add('playing');
  cameraYaw = 0.58;
  cameraReady = false;
  toast(`${LEVELS[state.level].name}: ${LEVELS[state.level].subtitle}`);
  $('city-name').textContent=LEVELS[state.level].city;
  $('city-time').textContent=LEVELS[state.level].time;
  $('level-number').textContent=`DESTINO ${String(state.level+1).padStart(2,'0')} / ${LEVELS.length}`;
  $('level-name').textContent=LEVELS[state.level].name;
  $('equipment-name').textContent=`${vehicleFor(state.vehicle).name} · ${EQUIPMENT.find((gear)=>gear.id===state.equipment).name}`;
  updateUI();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}
function pause() {
  if (!['playing', 'paused'].includes(state.phase)) return;
  const paused = state.phase === 'playing';
  state.phase = paused ? 'paused' : 'playing';
  $('pause-panel').classList.toggle('hidden', !paused);
  $('pause').setAttribute('aria-label', paused ? 'Reanudar partida' : 'Pausar partida');
  keys.clear();
  jumpRequested = false;
  dragging = null;
  if (paused) $('resume').focus();
  else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}
function action(doubleOrder=false) {
  const event = interact(state,doubleOrder);
  if (!event) return;
  world.celebrate(state.x, state.z);
  beep(event.type);
  showBonus(event.bonus);
  for(const bonus of event.bonuses??[]) {showBonus(bonus);toast(`${bonus.label}: +${bonus.points} puntos`);}
  const service=serviceFor(state);
  if (event.type === 'pickup') toast(state.queuedParcel?'¡Pedido doble! Dos destinos sin volver a Miga.':service.id==='passenger'?`${event.stop.customer} sube a bordo. ${event.parcel.hint}`:service.id==='moving'?`¡Muebles cargados! ${event.parcel.hint}`:`${event.parcel.name} para ${event.stop.customer}. ${event.parcel.hint}`);
  else if (event.type === 'delivered') toast(`${service.delivered}. ${event.seconds?'+'+event.seconds+' segundos. ':''}${event.express?'¡Siguiente salida!':event.nextDelivery?'Sigue al segundo destino.':'Vuelve al punto de recogida por el siguiente servicio.'}`);
  else finishTurn();
  updateUI();
}
function finishTurn() {
    const result = resultFor(state);
    const arcade=state.mode==='arcade';
    const service=serviceFor(state);
    const previous=recordsFor(profile,state.mode,state.vehicle)[state.level];
    profile=recordRun(profile,state);
    if(arcade&&isHighway(state)&&replay?.samples.length>=2&&(!previous||result.score>=previous.score)) {
      saveGhost(profile,state,replay.samples);
    }
    persist();
    $('final-time').textContent = formatTime(state.elapsed);
    $('final-condition').textContent = `${result.average}%`;
    $('final-score').textContent = result.score.toLocaleString('es-ES');
    $('final-deliveries').textContent=state.delivered;
    $('final-time-earned').textContent=`+${state.timeEarned}s`;
    $('arcade-result').classList.toggle('hidden',!arcade);
    $('finish-title').innerHTML=arcade?'¡Tiempo fuera!<br /><em>¿Otra vuelta?</em>':'Buen trabajo,<br /><em>pequeño.</em>';
    $('medal-stamp').className=`finish-stamp ${result.medal}`;
    $('medal-label').textContent=`${LEVELS[state.level].city} · ${result.medal==='none'?'TURNO TERMINADO':'MEDALLA DE '+MEDALS[result.medal].toUpperCase()}`;
    $('unlock-message').textContent=arcade?`${state.delivered} ${state.delivered===1?service.unit:service.plural} · ${state.timeEarned} segundos extra ganados.${state.delivered<3?' Completa 3 servicios en un turno para abrir mejoras del taller.':''}`:state.level<LEVELS.length-1
      ? `${LEVELS[state.level+1].name} te espera. ${state.level===0?'Motor sport y batería XL disponibles en el taller.':state.level===1?'Suspensión pro disponible en el taller.':'¡Sigue encadenando entregas!'}`
      : 'De Gran Vía a las auroras de Islandia. ¡El mundo entero conoce a Roco!';
    $('record-message').textContent=!previous||result.score>previous.score?`¡Nuevo récord con ${vehicleFor(state.vehicle).name}!`:`Tu récord: ${previous.score.toLocaleString('es-ES')} puntos${arcade?' · '+previous.delivered+' '+(previous.delivered===1?service.unit:service.plural):' · mejor tiempo '+formatTime(recordsFor(profile,state.mode,state.vehicle)[state.level].time)}`;
    $('save-notice').textContent=storageError||'Tu récord y tu medalla se han guardado en este navegador.';
    $('next-level').classList.toggle('hidden',state.level===LEVELS.length-1);
    $('finish').classList.remove('hidden');
    (state.level<LEVELS.length-1?$('next-level'):$('again')).focus();
    $('interaction').classList.add('hidden');
    keys.clear();
    jumpRequested=false;
    document.body.classList.remove('boosting');
}
function updateUI() {
  const parcel = orderFor(state);
  const service=serviceFor(state);
  const stop = parcel.stop;
  const pickup = state.stage === 'pickup';
  const distance = Math.round(distanceToTarget(state));
  ui.delivered.textContent = state.delivered;
  $('run-service-label').textContent=service.plural.toUpperCase();
  $('final-deliveries').previousElementSibling.textContent=service.plural.toUpperCase();
  const arcade=state.mode==='arcade',express=isHighway(state);
  ui.timer.textContent = formatTime(arcade?Math.ceil(state.timeLeft):state.elapsed);
  ui.timer.classList.toggle('urgent',arcade&&state.timeLeft<=15);
  $('timer-label').textContent=arcade?'TIEMPO RESTANTE':'TU TIEMPO';
  $('delivery-total').classList.toggle('hidden',arcade);
  ui['task-label'].textContent = express?'SIGUIENTE SALIDA':pickup ? service.pickup.toUpperCase() : `${service.unit.toUpperCase()} ${state.delivered + 1}${arcade?state.queuedParcel?' · DOBLE':'':' DE 3'}`;
  ui['task-title'].textContent = pickup ? service.pickup : stop.name;
  ui['task-description'].textContent = pickup ? `Próximo: ${parcel.name.toLowerCase()} para ${stop.customer}.` : `${parcel.name} para ${stop.customer} · ${Math.floor(state.parcelElapsed)} s en ruta`;
  $('task-icon').textContent=pickup?'↗':parcel.icon;
  ui.distance.textContent = `${distance} m`;
  ui.progress.style.width = `${pickup ? 0 : state.condition}%`;
  ui.progress.style.background = state.condition < 40 ? '#ee997f' : '#b7ee79';
  ui['cargo-label'].textContent = pickup ? 'SIN CARGA' : parcel.metric;
  ui['cargo-value'].textContent = pickup ? 'Listo para rodar' : `${Math.round(state.condition)}%`;
  $('parcel-hint').textContent=express?`W: acelera · A/D: carril · Shift: turbo. Servicio automático en la salida. ${service.id==='parcel'?'Carga asegurada.':parcel.hint}`:pickup&&arcade&&service.id==='parcel'?'F: un pedido · G: dos pedidos. Dos destinos sin volver a Miga.':pickup?`F: ${service.action.toLowerCase()}. Sigue el marcador hasta el destino.`:parcel.hint;
  ui['battery-value'].textContent = `${Math.round(state.battery)}/${state.capacity}`;
  ui.battery.style.width = `${state.battery/state.capacity*100}%`;
  $('turbo-label').textContent=state.boostTimer>0?`SUPER ${state.boostTimer.toFixed(1)}s`:'TURBO';
  document.body.classList.toggle('boosting',state.boosting&&state.phase==='playing');
  $('arcade-points').textContent=state.points.toLocaleString('es-ES');
  $('combo-pill').textContent=`×${state.combo}`;
  $('combo-fill').style.width=`${state.comboTimer*10}%`;
  const remaining=Math.max(0,Math.ceil(state.deliveryBudget-state.parcelElapsed));
  $('rush-clock').textContent=pickup?service.action.toUpperCase():remaining?`PROPINA · ${remaining}s`:'SIN BONO DE TIEMPO';
  $('rush-clock').classList.toggle('urgent',!pickup&&remaining<10);
  ui.speed.innerHTML = `${Math.round(Math.hypot(state.vx, state.vz) * 3.6)} <small>km/h</small>`;
  $('turn-goals').classList.toggle('hidden',!arcade);
  $('flow-status').textContent=express?`SPEED FLOW · ${state.flows} · RACHA ${state.deliveryStreak}`:'OBJETIVOS DEL TURNO';
  $('flow-fill').style.width=`${express?state.flowTimer/2.5*100:0}%`;
  for(const [i,mission] of state.missions.entries()) {
    const item=$(`goal-${i}`);
    const value=mission.id==='distance'?`${(mission.value/1000).toFixed(1)} / 1,5 km`:`${mission.value} / ${mission.target}`;
    item.textContent=`${mission.done?'✓ ':''}${mission.title} · ${mission.done?'+'+mission.reward:value}`;
    item.classList.toggle('done',mission.done);
  }
  const near = canInteract(state);
  ui.interaction.classList.toggle('hidden', !near);
  $('double-order').classList.toggle('hidden',!near||!pickup||!arcade||service.id!=='parcel');
  ui['interaction-text'].textContent = pickup ? service.action : service.id==='passenger'?`Dejar a ${stop.customer}`:service.id==='moving'?'Descargar muebles':`Entregar a ${stop.customer}`;
  ui['target-tag-label'].textContent = express?`SALIDA ${state.highwayExit+1}`:pickup ? service.pickup.toUpperCase() : stop.customer.toUpperCase();
  ui['target-tag-distance'].textContent = `${distance} m`;
  $('touch-interact').style.background = near ? '#d5fa76' : '';
  $('touch-interact').style.color=near?'#18221b':'';
  drawMap();
}
function drawMap() {
  if(isHighway(state)) {
    map.fillStyle='#192b35';map.fillRect(0,0,300,300);
    map.fillStyle='#222832';map.fillRect(0,0,232,300);
    const toMap=(x,z)=>[150+(x-state.x)*2.1,235+(z-state.z)*0.65];
    map.strokeStyle='#4c5562';map.lineWidth=28;map.beginPath();
    for(let i=0;i<=70;i++) {
      const z=state.z+80-i*6,[x,y]=toMap(highwayX(z,state.level),z);
      if(i===0)map.moveTo(x,y);else map.lineTo(x,y);
    }
    map.stroke();
    const stop=highwayStop(state.highwayExit,state.level);
    const [x,y]=toMap(stop.x,stop.z);
    map.fillStyle='#b7ee79';map.beginPath();map.arc(Math.max(15,Math.min(285,x)),Math.max(20,y),8,0,Math.PI*2);map.fill();
    map.fillStyle='#eef1f7';map.beginPath();map.moveTo(150,225);map.lineTo(144,240);map.lineTo(156,240);map.closePath();map.fill();
    map.font='700 11px system-ui';map.fillText(highwayRoute(state.level).tag.toUpperCase(),16,285);
    return;
  }
  const scale = 118/(LEVELS[state.level].limit+2);
  const toMap = (x, z) => [150 + x * scale, 150 + z * scale];
  map.clearRect(0, 0, 300, 300);
  map.fillStyle = '#192b35'; map.fillRect(0, 0, 300, 300);
  map.fillStyle = '#252b33'; map.fillRect(31, 31, 238, 238);
  map.fillStyle = '#3c434b';
  const layout=LEVELS[state.level].layout;
  if(layout) {
    for(const road of layout.roads) {
      const [x,z]=toMap(road.x-road.w/2,road.z-road.d/2);
      map.fillRect(x,z,road.w*scale,road.d*scale);
    }
  } else {
    map.fillRect(135,32,30,236);
    for(const z of [-14,14]) map.fillRect(32,150+z*scale-12,236,24);
  }
  for (const box of world.obstacles.filter((item) => item.height > 5)) {
    const [x,z] = toMap(box.minX, box.minZ);
    map.fillStyle = '#545c63';
    map.fillRect(x, z, (box.maxX-box.minX)*scale, (box.maxZ-box.minZ)*scale);
  }
  if(!layout) {
    const [x,z]=toMap(9.5,-4.3);
    map.fillStyle='#a4b88a';map.fillRect(x,z,11*scale,12*scale);
    const [fx,fz]=toMap(0,-3);
    map.fillStyle='#9abfb8';map.beginPath();map.arc(fx,fz,3*scale,0,Math.PI*2);map.fill();
  }
  for(const box of hazardBoxes(state.level,state.mode)) {
    const [x,z]=toMap(box.minX,box.minZ);
    map.fillStyle=box.height>5?'#545c63':'#cc9169';map.fillRect(x-1,z-1,Math.max(2,(box.maxX-box.minX)*scale),Math.max(2,(box.maxZ-box.minZ)*scale));
  }
  for(const ramp of RAMPS) {
    const [x,z]=toMap(ramp.x,ramp.z);
    map.fillStyle='#9daf72';map.fillRect(x-4,z-4,8,8);
  }
  for(const pad of BOOST_PADS) {
    if((pad.unlock??0)>state.level) continue;
    const [x,z]=toMap(pad.x,pad.z);
    map.fillStyle=state.padCooldowns[pad.id]?'#aab49b':'#8ba85d';map.beginPath();map.arc(x,z,4,0,Math.PI*2);map.fill();
  }
  for(const actor of actorsAt(state.level,state.elapsed,state.mode)) {
    const [x,z]=toMap(actor.x,actor.z);
    map.fillStyle=actor.kind==='bot'?'#789cad':'#b49389';map.beginPath();map.arc(x,z,2.4,0,Math.PI*2);map.fill();
  }
  const target = targetFor(state);
  const [tx,tz] = toMap(target.x,target.z);
  const [px,pz] = toMap(state.x,state.z);
  map.setLineDash([4,5]); map.lineWidth=2; map.strokeStyle='#7d9a69';
  map.beginPath(); map.moveTo(px,pz); map.lineTo(tx,tz); map.stroke(); map.setLineDash([]);
  [depotFor(state.level),...STOPS.map((_,i)=>stopForIndex(state.level,i))].forEach((point,index) => {
    if(state.mode!=='arcade'&&index>0 && LEVELS[state.level].orders.slice(0,state.delivered).some((order)=>order.stop===index-1)) return;
    const [x,z]=toMap(point.x,point.z);
    const active=state.stage==='pickup'?index===0:index-1===orderFor(state).stopIndex;
    map.fillStyle=active?'#7d9e50':'#d6a475';
    map.beginPath(); map.arc(x,z,active?7:4,0,Math.PI*2); map.fill();
    map.strokeStyle='#fff9e9'; map.lineWidth=2; map.stroke();
  });
  map.save(); map.translate(px,pz); map.rotate(-state.heading);
  map.fillStyle='#29443f'; map.strokeStyle='#f5f8e9'; map.lineWidth=2.5;
  map.beginPath(); map.moveTo(0,9); map.lineTo(-6,-6); map.lineTo(0,-3); map.lineTo(6,-6); map.closePath(); map.fill(); map.stroke(); map.restore();
  map.fillStyle='#698371'; map.font='600 13px system-ui'; map.fillText('N',142,22);
}
function resize() {
  viewportWidth = innerWidth;
  viewportHeight = innerHeight;
  world.renderer.setSize(viewportWidth, viewportHeight);
  world.camera.aspect = viewportWidth / viewportHeight;
  world.camera.updateProjectionMatrix();
  cameraReady = false;
}
function moveCamera(dt, time) {
  const intro = state.phase === 'intro' || state.phase === 'menu';
  const narrow = viewportWidth < 600;
  if(isHighway(state)) {
    cameraYaw=highwayYaw(state.z,state.level);
    cameraGoal.set(state.x+Math.sin(cameraYaw)*23,8.5+highwayHeight(state.z+23,state.level)+state.y*.1,state.z+Math.cos(cameraYaw)*23);
    lookGoal.set(state.x-Math.sin(cameraYaw)*30,2+highwayHeight(state.z-30,state.level),state.z-Math.cos(cameraYaw)*30);
  } else if (intro) {
    const yaw = 0.63 + (reducedMotion ? 0 : Math.sin(time * 0.07) * 0.035);
    const distance = Math.max(narrow?61:66,LEVELS[state.level].limit*1.35);
    cameraGoal.set(Math.sin(yaw) * distance, Math.max(narrow?43:47,LEVELS[state.level].limit*0.85), Math.cos(yaw) * distance);
    lookGoal.set(narrow ? -5 : -8, 0, narrow ? 4 : -1);
  } else {
    const distance = narrow ? 20 : 19;
    cameraGoal.set(state.x + Math.sin(cameraYaw) * distance, 16.5 + state.y * 0.3, state.z + Math.cos(cameraYaw) * distance);
    lookGoal.set(state.x, 0.8, state.z);
  }
  if (!cameraReady) {
    world.camera.position.copy(cameraGoal);
    lookAt.copy(lookGoal);
    cameraReady = true;
  } else {
    world.camera.position.lerp(cameraGoal, reducedMotion ? 1 : 1 - Math.exp(-5 * dt));
    lookAt.lerp(lookGoal, reducedMotion ? 1 : 1 - Math.exp(-9 * dt));
  }
  world.camera.lookAt(lookAt);
  const fov=(isHighway(state)?60:42)+(!reducedMotion&&state.boosting&&state.phase==='playing'?4:0);
  world.camera.fov+=(fov-world.camera.fov)*(1-Math.exp(-4*dt));
  world.camera.updateProjectionMatrix();
  world.updateOcclusion(intro ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3(state.x, 1.3 + state.y, state.z), world.camera.position, dt);
}
function frame(timestamp) {
  const dt = Math.min((timestamp - (lastFrame || timestamp)) / 1000, 0.2);
  lastFrame = timestamp;
  const time = timestamp / 1000;
  if (state.phase === 'playing') {
    if(isHighway(state)) cameraYaw=highwayYaw(state.z,state.level);
    else {
      if (keys.has('KeyQ')) cameraYaw += dt * 1.7;
      if (keys.has('KeyE')) cameraYaw -= dt * 1.7;
    }
    const horizontal = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    const vertical = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'));
    const input = {
      x: horizontal * Math.cos(cameraYaw) + vertical * Math.sin(cameraYaw),
      z: -horizontal * Math.sin(cameraYaw) + vertical * Math.cos(cameraYaw),
      hop: keys.has('Space') || jumpRequested, boost: keys.has('ShiftLeft') || keys.has('ShiftRight'),
    };
    const event={hit:false,hopped:false,pad:false,ramp:false,actor:false,expired:false,missedExit:false,bonuses:[]};
    const ticks=Math.max(1,Math.ceil(dt/0.05));
    for(let i=0;i<ticks;i++) {
      const next=step(state,input,dt/ticks,world.obstacles);
      for(const key of ['hit','hopped','pad','ramp','actor','expired','missedExit']) event[key] ||= next[key];
      event.bonuses.push(...next.bonuses);
    }
    jumpRequested = false;
    if (event.hit) { beep('hit'); toast(event.actor?'¡Permiso, vecino! Comparte la acera.':state.stage === 'delivery' ? `¡Uy! ${orderFor(state).hint}` : '¡Ese camino está ocupado! Busca un hueco.'); }
    if (event.hopped) beep('hop');
    if (event.pad) {beep('boost');toast('¡SUPERTURBO! 2,4 segundos de velocidad extra y batería recargada.');}
    if (event.ramp) {beep('hop');toast('¡Por el aire! Un atajo con estilo.');}
    for(const bonus of event.bonuses) showBonus(bonus);
    if(replay)captureReplay(replay,state);
    if(event.missedExit) toast('Salida perdida. ¡Sigue hacia el próximo desvío!');
    if(event.expired) finishTurn();
    else if(isHighway(state)&&canInteract(state)) action();
  }
  moveCamera(dt, time);
  const animationTime=['intro','menu'].includes(state.phase)?time:state.elapsed;
  const screen = world.animate(animationTime, state.phase === 'paused' ? 0 : dt, state, targetFor(state));
  const ghostActive=isHighway(state)&&state.mode==='arcade'&&['playing','paused'].includes(state.phase);
  const trace=ghostFor(profile,state.level,state.vehicle);
  const ghost=ghostActive?replayAt(trace,state.elapsed):null;
  world.showGhost(ghost,state.vehicle);
  $('ghost-status').classList.toggle('hidden',!ghostActive);
  $('ghost-status').textContent=ghost?`TU RÉCORD · ${ghost.z>=state.z?'VAS DELANTE':'TE LLEVA'} ${Math.round(Math.abs(ghost.z-state.z))} m`
    :trace?'Fantasma: turno récord finalizado':'Marca tu récord con este vehículo para activar el fantasma';
  world.renderer.render(world.scene, world.camera);
  if (!['intro','menu'].includes(state.phase)) {
    updateUI();
    const inFront = screen.z < 1;
    ui['target-tag'].style.visibility = inFront && state.phase !== 'finished' ? 'visible' : 'hidden';
    const x = Math.max(85, Math.min(viewportWidth - 85, (screen.x * 0.5 + 0.5) * viewportWidth));
    const minY = viewportWidth < 600 ? 280 : 150;
    const y = Math.max(minY, Math.min(viewportHeight - 160, (-screen.y * 0.5 + 0.5) * viewportHeight));
    ui['target-tag'].style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  }
  if (timestamp > toastUntil) $('toast').classList.remove('visible');
  if(timestamp>bonusUntil) $('bonus-pop').classList.remove('visible');
  requestAnimationFrame(frame);
}

$('start').addEventListener('click', openGarage);
$('start-run').addEventListener('click', start);
$('close-garage').addEventListener('click', closeGarage);
$('pause-garage').addEventListener('click', openGarage);
$('finish-garage').addEventListener('click', openGarage);
$('next-level').addEventListener('click',()=>{selectedLevel=Math.min(LEVELS.length-1,state.level+1);start();});
$('level-list').addEventListener('click',(event)=>{
  const button=event.target.closest('[data-level]');
  if(!button||button.disabled) return;
  selectedLevel=Number(button.dataset.level);
  renderGarage();
});
$('city-filters').addEventListener('click',(event)=>{
  const button=event.target.closest('[data-filter]');
  if(!button)return;
  cityFilter=button.dataset.filter;
  for(const filter of document.querySelectorAll('[data-filter]'))filter.setAttribute('aria-pressed',String(filter===button));
  renderGarage();
});
$('mode-list').addEventListener('click',(event)=>{
  const button=event.target.closest('[data-mode]');
  if(!button) return;
  selectedMode=button.dataset.mode;
  renderGarage();
});
$('equipment-list').addEventListener('click',(event)=>{
  const button=event.target.closest('[data-gear]');
  if(!button||button.disabled) return;
  profile.equipment=button.dataset.gear;
  persist();
  renderGarage();
});
$('vehicle-list').addEventListener('click',(event)=>{
  const button=event.target.closest('[data-vehicle]');
  if(!button)return;
  profile.vehicle=button.dataset.vehicle;
  persist();
  renderGarage();
  $('vehicle-list').querySelector(`[data-vehicle="${profile.vehicle}"]`).focus({preventScroll:true});
});
$('again').addEventListener('click', start);
$('restart').addEventListener('click', start);
$('resume').addEventListener('click', pause);
$('pause').addEventListener('click', pause);
$('touch-interact').addEventListener('click',()=>action());
$('double-order').addEventListener('click',()=>action(true));
$('reload').addEventListener('click', () => location.reload());
$('sound').addEventListener('click', async () => {
  try {
    if (!audio) audio = new AudioContext();
    if (audio.state === 'suspended') await audio.resume();
    soundEnabled = !soundEnabled;
    $('sound-label').textContent = soundEnabled ? 'ON' : 'OFF';
    $('sound').setAttribute('aria-label', soundEnabled ? 'Desactivar sonido' : 'Activar sonido');
    $('sound').setAttribute('aria-pressed', String(soundEnabled));
    if (soundEnabled) beep();
  } catch (error) {
    console.error('Roco audio failed:', error);
    toast('No se pudo activar el sonido en este navegador.');
  }
});
const handled = new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space','KeyF','KeyG','KeyR','KeyQ','KeyE','Escape']);
window.addEventListener('keydown', (event) => {
  if (!handled.has(event.code) || event.target.closest('input, textarea, select')) return;
  if (event.code === 'Space' && event.target.closest('button, a')) return;
  if(state.phase==='menu') {
    if(event.code==='Escape') {event.preventDefault();closeGarage();}
    return;
  }
  if (state.phase === 'intro' || state.phase === 'finished') return;
  event.preventDefault();
  if (event.code === 'Escape' && !event.repeat) { pause(); return; }
  if (state.phase !== 'playing') return;
  keys.add(event.code);
  if (event.code === 'Space' && !event.repeat) jumpRequested = true;
  if (event.repeat) return;
  if (event.code === 'KeyF') action();
  if (event.code === 'KeyG'&&state.stage==='pickup'&&serviceFor(state).id==='parcel') action(true);
  if (event.code === 'KeyR') { resetPosition(state); toast('De vuelta al camino. ¡Seguimos!'); }
});
window.addEventListener('keyup', (event) => { keys.delete(event.code); });
window.addEventListener('blur', () => { keys.clear(); if (state.phase === 'playing') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state.phase === 'playing') pause(); });
for (const button of document.querySelectorAll('[data-key]')) {
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (state.phase !== 'playing') return;
    button.setPointerCapture(event.pointerId);
    keys.add(button.dataset.key);
    if (button.dataset.key === 'Space') jumpRequested = true;
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(name, () => { keys.delete(button.dataset.key); });
}
const canvas = $('world');
canvas.addEventListener('pointerdown', (event) => {
  if (state.phase !== 'playing') return;
  dragging = { x: event.clientX, id: event.pointerId };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
  if (!dragging || dragging.id !== event.pointerId) return;
  cameraYaw -= (event.clientX - dragging.x) * 0.007;
  dragging.x = event.clientX;
});
for (const name of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(name, () => { dragging = null; });
canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); if (state.phase === 'playing') pause(); showError(new Error('Se ha perdido el contexto gráfico. Recarga para volver a jugar.')); });

try {
  world = createWorld(canvas);
  world.configure(selectedLevel,selectedMode);
  $('city-name').textContent=LEVELS[selectedLevel].city;
  $('city-time').textContent=LEVELS[selectedLevel].time;
  window.addEventListener('resize', resize);
  resize();
  $('loading').classList.add('hidden');
  requestAnimationFrame(frame);
  if (import.meta.env.DEV) {
    window.__roco = {
      snapshot: () => structuredClone(state),
      obstacles: () => structuredClone(world.obstacles),
      renderer: () => ({ calls: world.renderer.info.render.calls, triangles: world.renderer.info.render.triangles }),
      profile: () => structuredClone(profile),
    };
  }
} catch (error) {
  showError(error);
}
