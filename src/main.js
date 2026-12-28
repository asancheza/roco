import './style.css';
import * as THREE from 'three';
import { createWorld } from './world.js';
import { STOPS, depotFor, stopForIndex, newGame, orderFor, targetFor, distanceToTarget, interact, resetPosition, step, resultFor, formatTime, canInteract,jobOffers,canChooseJob,chooseJob } from './game.js';
import { LEVELS, EQUIPMENT, BOOST_PADS, RAMPS, actorsAt, hazardBoxes } from './levels.js';
import { emptyProfile, readProfile, writeProfile, recordRun, recordsFor,runRecord,ghostFor,saveGhost,MEDALS } from './profile.js';
import {highwayX as centerX,highwayYaw as roadYaw,highwayHeight as roadHeight,highwayStop as exitAt,highwayFork as forkAt,highwayRoute,HIGHWAY_ROUTES,isHighway,highwayCamera,highwayGuidance} from './highway.js';
import {newReplay,captureReplay,replayAt,replayTimeAtZ} from './replay.js';
import {VEHICLES,vehicleFor,serviceFor,steeringFor} from './fleet.js';
import {COSMETICS,AVATARS,LIVERIES,masteryFor,masteryTitle,unlockedCosmetic,equipCosmetic,equipStyle,runAdvice} from './mastery.js';
import {createDrivingAudio} from './driving-audio.js';
import {QUICK_COURSES,LONG_COURSE,POWER_COURSE,courseFor,challengeKey,roadSection,courseCoach,readChallengeLink,challengeURL,courseDuration,advancedCourse,courseDistrict} from './courses.js';
import {sectionResults} from './sections.js';
import {canAutodrive,setAutodrive,autodriveInput} from './autodrive.js';
import {POWER_ITEMS,usePower,pulseTarget} from './powers.js';

const $ = (id) => document.getElementById(id);
let profile = emptyProfile();
let storageError = '';
try {
  profile = readProfile(localStorage);
} catch (error) {
  console.error('Roco progress could not be loaded:', error);
  storageError = 'Progress could not be loaded. You can play, but your previous records are unavailable.';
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
let incomingChallenge=null;
try {
  incomingChallenge=readChallengeLink(location.search);
} catch(error) {
  console.warn('Roco challenge link is invalid:',error);
  $('challenge-notice').textContent='This challenge link is invalid. Try Quick play or choose a destination instead.';
  $('challenge-notice').classList.remove('hidden');
}
let activeCourse=incomingChallenge?.course??null,activeMix=incomingChallenge?.mix??0,friendTarget=incomingChallenge?.target??null;
const linkedSelection=!incomingChallenge&&new URLSearchParams(location.search).get('quick')!=='1'
  &&(requestedCity>=0||VEHICLES.some((vehicle)=>vehicle.id===requestedVehicle));
if(incomingChallenge) {
  const course=courseFor(incomingChallenge.course);
  $('quick-play').innerHTML=`Accept challenge · ${courseDuration(course.id)}s <span>↗</span>`;
  $('quick-note').textContent=`${course.name} · ${vehicleFor(course.vehicle).name} · goal mix ${activeMix+1}. Same course, ride and equipment.${friendTarget===null?'':` Beat ${friendTarget.toLocaleString('en-US')} points.`}`;
} else if(linkedSelection) {
  $('quick-play').innerHTML=`Drive this ${requestedCity>=0?'destination':'vehicle'} <span>↗</span>`;
  $('quick-note').textContent=`${LEVELS[selectedLevel].name} · ${vehicleFor(profile.vehicle).name}. Open the garage to start your selected ride or change its setup.`;
}
function freshRun() {
  const run=newGame(selectedLevel,profile.equipment,selectedMode,profile.vehicle,activeCourse,activeMix,profile.handling);
  const {paint,lights,wheels,avatar='classic',livery='plain'}=masteryFor(profile,run.vehicle);
  return {...run,cosmetics:{paint,lights,wheels,avatar,livery}};
}
let state = freshRun();
const highwayX=(z,level)=>centerX(z,level,state.course),highwayYaw=(z,level)=>roadYaw(z,level,state.course);
const highwayHeight=(z,level)=>roadHeight(z,level,state.course),highwayStop=(index,level)=>exitAt(index,level,state.course);
const highwayFork=(z,level)=>forkAt(z,level,state.course);
let world;
let replay;
let cityFilter='all';
let cameraYaw = 0.58;
let toastUntil = 0;
let bonusUntil=0;
let soundEnabled = false;
let audio;
let drivingAudio;
let celebrationUntil=0;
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
  $('error-text').textContent = `Roco needs a browser with WebGL 2 and hardware acceleration. ${error instanceof Error ? error.message : String(error)}`;
  $('error').classList.remove('hidden');
}
function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('visible');
  toastUntil = performance.now() + 3200;
}
function showBonus(bonus) {
  if(!bonus) return;
  if(['COIN','DRONE PULSED'].includes(bonus.label))return;
  $('bonus-pop').textContent=bonus.points?`${bonus.label} +${bonus.points.toLocaleString('en-US')} · ×${bonus.combo}`:bonus.label;
  $('bonus-pop').classList.add('visible');
  bonusUntil=performance.now()+1800;
}
function beep(kind = 'pickup') {
  if (!soundEnabled || !audio) return;
  const now = audio.currentTime;
  const notes = kind === 'hit' ? [140, 90] : kind === 'hop' ? [380, 600] : kind === 'boost' ? [300,600,900] : kind==='perfect'?[659,784,988,1318,1568]:kind==='flow'?[659,988]:kind === 'pickup' ? [440, 554, 660] : [523, 659, 784, 1047];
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
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
  });
}
function persist() {
  try {
    writeProfile(localStorage,profile);
    storageError = '';
    $('storage-notice').classList.add('hidden');
  } catch (error) {
    console.error('Roco progress could not be saved:',error);
    storageError = 'Progress could not be saved. It will only last while this page stays open.';
    $('storage-notice').textContent=storageError;
    $('storage-notice').classList.remove('hidden');
  }
}
function renderQuality() {
  const setting=world.quality();
  for(const select of document.querySelectorAll('[data-graphics]'))select.value=profile.graphics;
  for(const note of document.querySelectorAll('[data-quality-note]'))note.textContent=
    `${setting.effective==='low'?'Low: 1x resolution cap, no dynamic shadows.':'High: up to 2x resolution, dynamic shadows.'} Same roads, targets and physics. Auto uses Low on touch screens, High otherwise.`;
}
function renderGarage() {
  const mix=profile.quickRuns%3;
  $('course-list').innerHTML=[...QUICK_COURSES,courseFor(LONG_COURSE),courseFor(POWER_COURSE)].map((course)=>{
    const record=profile.challenges[challengeKey(course.id,mix)];
    return `<button class="course-card" data-course="${course.id}"><strong>${course.name} ↗</strong><span>${courseDuration(course.id)}s · ${vehicleFor(course.vehicle).name} · goal mix ${mix+1}</span><small>${course.description}</small><span>${record?`Best: ${record.score.toLocaleString('en-US')} points`:'Fixed equipment · your first record'}</span></button>`;
  }).join('');
  const service=serviceFor({vehicle:profile.vehicle});
  $('level-list').innerHTML=LEVELS.map((level,i)=>{
    const record=recordsFor(profile,selectedMode,profile.vehicle,profile.handling)[i];
    const recordText=record?`${MEDALS[record.medal]} · ${selectedMode==='arcade'?record.delivered+' '+(record.delivered===1?service.unit:service.plural):formatTime(record.time)}<br>${record.score.toLocaleString('en-US')} points`:'Your first run is waiting';
    const highway=isHighway({level:i,mode:selectedMode});
    const hidden=cityFilter==='highway'&&!highway||cityFilter==='city'&&highway;
    return `<button class="level-card${hidden?' hidden':''}" data-level="${i}" aria-pressed="${i===selectedLevel}" data-theme="${level.theme}"><span class="city-art" aria-hidden="true">${['☀','▥','≋','◇','♧','◒','▤','⌁','≋','◠','▥','✧'][i]}</span><span class="route-number">${String(i+1).padStart(2,'0')} · ${highway?'EXPRESS':'CITY'}</span><strong>${level.name}</strong><span class="route-subtitle">${highway?'Open-ended highway · ':''}${level.subtitle}</span><span class="route-record">${recordText}</span></button>`;
  }).join('');
  $('vehicle-list').innerHTML=VEHICLES.map((vehicle)=>`<button class="vehicle-card" data-vehicle="${vehicle.id}" aria-pressed="${vehicle.id===profile.vehicle}"><img src="../images/vehicle-${vehicle.id}.png" width="720" height="440" alt="" /><strong>${vehicle.name}</strong><span>${serviceFor({vehicle:vehicle.id}).name}</span></button>`).join('');
  const vehicle=vehicleFor(profile.vehicle);
  for(const button of document.querySelectorAll('[data-handling]'))button.setAttribute('aria-pressed',String(button.dataset.handling===profile.handling));
  $('autodrive-choice').classList.toggle('hidden',!canAutodrive({vehicle:profile.vehicle,level:selectedLevel,mode:selectedMode,course:null}));
  $('vehicle-summary').textContent=`${vehicle.description} Speed ${Math.round(vehicle.speed*100)}% · Agility ${Math.round(vehicle.handling*100)}% · Impact damage ${Math.round(vehicle.protection*100)}%. Baseline: Roco = 100%. Separate records for each vehicle and mode.`;
  const mastery=masteryFor(profile,profile.vehicle);
  $('driver-style').classList.toggle('hidden',['roco','robotaxi'].includes(profile.vehicle));
  for(const [slot,catalog] of [['avatar',AVATARS],['livery',LIVERIES]]) {
    $(`${slot}-list`).innerHTML=catalog.map((item)=>`<button class="style-card" data-style="${item.id}" data-slot="${slot}" aria-pressed="${item.id===(mastery[slot]??catalog[0].id)}">${item.name}</button>`).join('');
  }
  $('style-summary').textContent=`${vehicle.name}: ${LIVERIES.find((item)=>item.id===(mastery.livery??'plain')).name}${['roco','robotaxi'].includes(vehicle.id)?'':` · ${AVATARS.find((item)=>item.id===(mastery.avatar??'classic')).name}`}. Cosmetic only. Preview below.`;
  $('mastery-title').textContent=`${masteryTitle(mastery)} · ${mastery.deliveries} jobs · ${mastery.runs} shifts`;
  const challenges={deliveries:'completed jobs',clean:'jobs at 90% care',flows:'Speed Flows',forks:'turbo forks'};
  $('cosmetic-list').innerHTML=COSMETICS.map((item)=>{
    const unlocked=unlockedCosmetic(mastery,item);
    const selected=item.slot==='paint'?mastery.paint===item.id:mastery[item.slot];
    return `<button class="cosmetic-card" data-cosmetic="${item.id}" aria-pressed="${selected}" ${unlocked?'':'disabled'}><strong>${item.name}</strong><span>${unlocked?'Cosmetic only · '+(selected?'equipped':'equip'):`${Math.min(item.target,mastery[item.stat])} / ${item.target} ${challenges[item.stat]}`}</span></button>`;
  }).join('');
  $('route-mode-description').textContent=`No countdown. Three ${service.plural} at your own pace.`;
  $('arcade-mode-description').textContent=`Every ${service.unit} adds time. Streaks, goals and your personal-best ghost on highways.`;
  $('start-run').innerHTML=`${service.id==='passenger'?'Pick up passengers':service.id==='moving'?'Start moving':"Let's deliver"} <span>↗</span>`;
  $('equipment-list').innerHTML=EQUIPMENT.map((gear)=>{
    const locked=gear.unlock>profile.unlocked;
    return `<button class="equipment-card" data-gear="${gear.id}" aria-pressed="${gear.id===profile.equipment}" ${locked?'disabled':''}><strong>${gear.name}${locked?' · locked':''}</strong><span>${locked?`Complete ${LEVELS[gear.unlock-1].name} to unlock.`:gear.description}</span></button>`;
  }).join('');
  const level=LEVELS[selectedLevel];
  $('level-goal').textContent=isHighway({level:selectedLevel,mode:selectedMode})
    ?`${highwayRoute(selectedLevel).name}: W accelerates, A/D ${profile.handling==='steering'&&profile.vehicle!=='roco'?'steers the wheels':'changes lanes'}. ${service.id==='parcel'?'Deliver orders':service.id==='passenger'?'Drop off and pick up passengers':'Unload and load furniture'} automatically at each exit. ${selectedMode==='arcade'?'Turbo + clean driving = Speed Flow.':`Three ${service.plural}, no countdown.`}`
    :selectedMode==='arcade'
    ?`Start with 90 s. Each ${service.unit} adds 10–25 s. ${service.id==='parcel'?'F picks up one order; G accepts two.':`F: ${service.action.toLowerCase()} / complete job.`} Gold: 6 ${service.plural} and 85% care.`
    :`No countdown: three ${service.plural}. Gold: under ${formatTime(level.gold)} with 85% care.`;
  for(const button of document.querySelectorAll('[data-mode]')) button.setAttribute('aria-pressed',String(button.dataset.mode===selectedMode));
  $('garage-save-note').textContent=storageError||'Records and medals are saved only in this browser.';
  $('city-name').textContent=level.city;
  $('city-time').textContent=level.time;
  const phase=state.phase;
  state=freshRun();
  state.phase=phase;
  if(world) {world.configure(selectedLevel,selectedMode);world.preview(state,$('vehicle-preview'));}
  renderQuality();
}
function openGarage() {
  if(state.phase==='playing') return;
  keys.clear();
  jumpRequested=false;
  activeCourse=null;friendTarget=null;
  state=freshRun();
  state.phase='menu';
  $('garage').classList.remove('hidden');
  $('finish').classList.add('hidden');
  $('pause-panel').classList.add('hidden');
  $('abandon-panel').classList.add('hidden');
  $('hud').classList.add('hidden');
  $('pause').classList.add('hidden');
  $('intro').classList.add('hidden');
  $('intro-footer').classList.add('hidden');
  document.body.classList.remove('playing','boosting','quick-run','modern-run','braking','grip-recovered','power-run');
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
function requestGarage() {
  if(state.phase!=='paused'){openGarage();return;}
  $('pause-panel').classList.add('hidden');
  $('abandon-panel').classList.remove('hidden');
  $('keep-shift').focus();
}
function keepShift() {
  $('abandon-panel').classList.add('hidden');
  if(state.phase==='paused')pause();
}
function start() {
  state = freshRun();
  replay=isHighway(state)&&state.mode==='arcade'?newReplay(state):null;
  world.configure(state.level,state.mode);
  state.phase = 'playing';
  if(canAutodrive(state)&&$('autodrive-enabled').checked)setAutodrive(state,true);
  keys.clear();
  jumpRequested = false;
  $('intro').classList.add('hidden');
  $('intro-footer').classList.add('hidden');
  $('finish').classList.add('hidden');
  $('pause-panel').classList.add('hidden');
  $('abandon-panel').classList.add('hidden');
  $('garage').classList.add('hidden');
  $('hud').classList.remove('hidden');
  $('turn-goals').open=false;
  $('job-board').open=false;
  $('pause').classList.remove('hidden');
  $('pause').setAttribute('aria-label','Pause game');
  document.body.classList.remove('perfect-service');
  celebrationUntil=0;
  document.body.classList.add('playing');
  document.body.classList.toggle('highway-run',isHighway(state));
  document.body.classList.toggle('quick-run',Boolean(state.course));
  document.body.classList.toggle('modern-run',advancedCourse(state.course));
  document.body.classList.toggle('power-run',Boolean(state.powers));
  const hasBrake=advancedCourse(state.course)||steeringFor(state);
  $('touch-brake').classList.toggle('hidden',!hasBrake);
  for(const button of document.querySelectorAll('[data-key="KeyS"]'))button.setAttribute('aria-label',hasBrake?'Brake, then reverse':'Reverse');
  $('share-url').classList.add('hidden');$('share-status').textContent='';
  cameraYaw = 0.58;
  cameraReady = false;
  toast(state.course?`${courseDuration(state.course)} seconds. No extra time. Your first goal: get rolling!`:`${LEVELS[state.level].name}: ${LEVELS[state.level].subtitle}`);
  $('city-name').textContent=LEVELS[state.level].city;
  $('city-time').textContent=LEVELS[state.level].time;
  $('level-number').textContent=state.course?`${courseDuration(state.course)===90?'QUICK RUN':'LONG TOUR'} · ${courseDuration(state.course)}s · MIX ${state.mix+1}`:`DESTINATION ${String(state.level+1).padStart(2,'0')} / ${LEVELS.length}`;
  $('level-name').textContent=state.course?courseFor(state.course).name:LEVELS[state.level].name;
  $('equipment-name').textContent=`${vehicleFor(state.vehicle).name} · ${EQUIPMENT.find((gear)=>gear.id===state.equipment).name}${steeringFor(state)?' · Steering':''}`;
  updateUI();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}
function startCourse(course,mix=profile.quickRuns%3,target=null) {
  activeCourse=course;activeMix=mix;friendTarget=target;
  start();
}
function quickPlay() {
  if(linkedSelection){openGarage();return;}
  startCourse(incomingChallenge?.course??QUICK_COURSES[0].id,incomingChallenge?.mix??profile.quickRuns%3,incomingChallenge?.target??null);
}
function recover() {
  if(state.phase!=='playing')return;
  resetPosition(state);
  toast('Back on the road. Keep going!');
}
async function shareRun() {
  const url=challengeURL(location.href,state.course,state.mix,resultFor(state).score);
  $('share-url').value=url;$('share-url').classList.remove('hidden');
  try {
    await navigator.clipboard.writeText(url);
    $('share-status').textContent=`Link copied. Your friend gets the same course, ride, goals and ${courseDuration(state.course)}-second limit.`;
  } catch(error) {
    console.warn('Roco could not copy the challenge link:',error);
    $('share-status').textContent='Copy the link below to challenge a friend. Automatic clipboard access is unavailable.';
    $('share-url').focus();$('share-url').select();
  }
}
function pause() {
  if (!['playing', 'paused'].includes(state.phase)) return;
  const paused = state.phase === 'playing';
  state.phase = paused ? 'paused' : 'playing';
  $('pause-panel').classList.toggle('hidden', !paused);
  $('pause').setAttribute('aria-label', paused ? 'Resume game' : 'Pause game');
  keys.clear();
  jumpRequested = false;
  dragging = null;
  if (paused) $('resume').focus();
  else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  if(paused)drivingAudio?.silence();
}
function toggleAutodrive() {
  if(state.phase!=='playing'||!canAutodrive(state))return;
  setAutodrive(state,!state.autoDriving);
  keys.clear();updateUI();
  toast(state.autoDriving?'Autodrive ON. Choose jobs with 1 / 2. Steer to take over. No records or mastery.':'Manual control. This assisted ride remains outside records and mastery.');
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
}
function activateItem() {
  if(!state.powers||state.phase!=='playing')return;
  const item=usePower(state);
  if(!item){toast('Empty slot. Collect a surprise box on the main road.');return;}
  beep(item.id==='pulse'?'flow':'boost');
  toast(`${item.name}${item.duration?` · ${item.duration} seconds`:state.powers.discs.at(-1)?.target!==null?' · target locked.':' · straight shot; no target in range.'}`);
  updateUI();
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
}
function acceptJob(id) {
  if(!chooseJob(state,id))return;
  beep('pickup');
  $('job-board').open=false;
  updateUI();
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
}
function action(doubleOrder=false) {
  const event = interact(state,doubleOrder);
  if (!event) return;
  world.celebrate(state.x, state.z,state.y);
  beep(event.perfect?'perfect':event.type);
  if(event.perfect) {
    celebrationUntil=performance.now()+900;
    document.body.classList.add('perfect-service');
  }
  for(const bonus of event.bonuses??[]) {showBonus(bonus);toast(`${bonus.label}: +${bonus.points} points`);}
  showBonus(event.bonus);
  const service=serviceFor(state);
  if (event.type === 'pickup') toast(state.queuedParcel?'Double order! Two stops without returning to Miga.':service.id==='passenger'?`${event.stop.customer} is on board. ${event.parcel.hint}`:service.id==='moving'?`Furniture loaded! ${event.parcel.hint}`:`${event.parcel.name} for ${event.stop.customer}. ${event.parcel.hint}`);
  else if (event.type === 'delivered') toast(`${service.delivered}. ${event.seconds?'+'+event.seconds+' seconds. ':''}${event.express?'Next exit!':event.nextDelivery?'Head to the second stop.':'Return to the pickup point for your next job.'}`);
  else finishTurn();
  updateUI();
}
function finishTurn() {
    const result = resultFor(state);
    const arcade=state.mode==='arcade';
    const service=serviceFor(state);
    const previous=runRecord(profile,state);
    const oldMastery=masteryFor(profile,state.vehicle);
    if(!state.assisted)profile=recordRun(profile,state);
    const mastery=masteryFor(profile,state.vehicle);
    const unlocks=COSMETICS.filter((item)=>unlockedCosmetic(mastery,item)&&!unlockedCosmetic(oldMastery,item));
    if(!state.assisted&&arcade&&isHighway(state)&&replay?.samples.length>=2&&(!previous||result.score>=previous.score)) {
      saveGhost(profile,state,replay.samples);
    }
    if(!state.assisted)persist();
    $('final-time').textContent = formatTime(state.elapsed);
    $('final-condition').textContent = `${result.average}%`;
    $('final-score').textContent = result.score.toLocaleString('en-US');
    $('final-deliveries').textContent=state.delivered;
    $('final-time-earned').textContent=state.course?`${state.missions.filter((goal)=>goal.done).length} / 3`:`+${state.timeEarned}s`;
    $('final-time-earned').previousElementSibling.textContent=state.course?'GOALS':'TIME EARNED';
    $('arcade-result').classList.toggle('hidden',!arcade);
    $('finish-title').innerHTML=arcade?'Time up!<br /><em>One more run?</em>':'Great work,<br /><em>little one.</em>';
    $('medal-stamp').className=`finish-stamp ${result.medal}`;
    $('medal-label').textContent=`${LEVELS[state.level].city} · ${result.medal==='none'?'SHIFT COMPLETE':MEDALS[result.medal].toUpperCase()+' MEDAL'}`;
    $('unlock-message').textContent=arcade?`${state.delivered} ${state.delivered===1?service.unit:service.plural} · ${state.timeEarned} bonus seconds earned.${state.delivered<3?' Complete 3 jobs in one shift to unlock garage upgrades.':''}`:state.level<LEVELS.length-1
      ? `${LEVELS[state.level+1].name} is waiting. ${state.level===0?'Sport motor and XL battery are now available in the garage.':state.level===1?'Pro suspension is now available in the garage.':'Keep the streak going!'}`
      : 'From Gran Vía to the northern lights. The whole world knows Roco!';
    if(state.course)$('unlock-message').textContent=`${courseFor(state.course).name} · goal mix ${state.mix+1} · ${courseDuration(state.course)}s fixed. Gold: all 3 goals, ${state.course===LONG_COURSE?5:2} jobs and 90% care.`;
    $('power-result').classList.toggle('hidden',!state.powers);
    if(state.powers)$('power-result').textContent=`${state.powers.coins} coins · ${state.powers.targets} drones pulsed · ${state.powers.boxes} surprise boxes. Power Ride records only; classic records are unchanged.`;
    const rows=sectionResults(state),oldRows=previous?.sections??[],bests=previous?.sectionBests??[];
    $('section-results').classList.toggle('hidden',!state.sections);
    $('section-summary').textContent='Compared with the same sections in your personal-best run. Partial sections are not section records.';
    $('section-rows').replaceChildren(...rows.map((row)=>{
      const element=document.createElement('tr'),old=oldRows.find((item)=>item.index===row.index&&!item.partial);
      const best=bests.find((item)=>item.index===row.index),delta=old&&!row.partial?row.score-old.score:null;
      const values=[`${row.index+1} · ${row.kind}${row.partial?' (partial)':''}`,`${row.duration.toFixed(1)}s`,
        `${row.score.toLocaleString('en-US')}${!row.partial&&(!best||row.score>best.score)?' · BEST':''}`,
        delta===null?'—':`${delta>=0?'+':''}${delta.toLocaleString('en-US')}`,
        `${row.jobs} jobs · ${row.skills} skills · ${row.missed} missed`];
      for(const value of values){const cell=document.createElement('td');cell.textContent=value;element.append(cell);}
      return element;
    }));
    $('record-message').textContent=!previous||result.score>previous.score?`New record with ${vehicleFor(state.vehicle).name}!`:`Your record: ${previous.score.toLocaleString('en-US')} points${arcade?' · '+previous.delivered+' '+(previous.delivered===1?service.unit:service.plural):' · best time '+formatTime(recordsFor(profile,state.mode,state.vehicle,state.handling)[state.level].time)}`;
    if(steeringFor(state))$('record-message').textContent+=' Steering records only; classic records unchanged.';
    $('run-advice').textContent=`${previous&&result.score<=previous.score?`${(previous.score-result.score+1).toLocaleString('en-US')} points from a new best. `:''}${runAdvice(state)}`;
    if(state.course&&friendTarget!==null)$('run-advice').textContent=`${result.score>friendTarget?'Friend beaten!':`${(friendTarget-result.score+1).toLocaleString('en-US')} more points to beat your friend.`} ${runAdvice(state)}`;
    $('mastery-result').textContent=unlocks.length?`Unlocked: ${unlocks.map((item)=>item.name).join(' · ')}. Equip in the garage!`
      :`${masteryTitle(mastery)} · ${mastery.deliveries} lifetime jobs with ${vehicleFor(state.vehicle).name}.`;
    $('again').className='primary-button';
    $('next-level').className='secondary-button';
    $('save-notice').textContent=storageError||'Your record and medal have been saved in this browser.';
    if(state.assisted) {
      $('record-message').textContent='Autodrive ride complete. Competitive records unchanged.';
      $('mastery-result').textContent='Assisted ride: no mastery rewards.';
      $('save-notice').textContent='Autodrive scores are for this ride only and are not saved.';
    }
    $('next-level').classList.toggle('hidden',Boolean(state.course)||state.level===LEVELS.length-1);
    $('new-mix').classList.toggle('hidden',!state.course);
    $('share-run').classList.toggle('hidden',!state.course);
    $('finish').classList.remove('hidden');
    $('again').focus();
    $('interaction').classList.add('hidden');
    keys.clear();
    jumpRequested=false;
    document.body.classList.remove('boosting');
    drivingAudio?.silence();
}
function updateUI() {
  $('power-card').classList.toggle('hidden',!state.powers||state.phase==='finished');
  if(state.powers) {
    const p=state.powers,item=POWER_ITEMS.find((entry)=>entry.id===p.item);
    $('power-name').textContent=item?.name??'EMPTY SLOT';
    $('power-use').disabled=!item||state.phase!=='playing';
    const target=item?.id==='pulse'?pulseTarget(state):null;
    $('power-use').textContent=item?.id==='pulse'?'FIRE · E':item?'USE · E':'FIND A BOX';
    $('power-card').classList.toggle('target-locked',Boolean(target));
    const hit=p.lastHit&&p.lastHit.until>state.elapsed;
    $('power-card').classList.toggle('power-hit',Boolean(hit));
    $('power-counts').textContent=`POWER RIDE · ${p.coins} COINS · ${p.targets} HITS`;
    const active=POWER_ITEMS.filter((entry)=>entry.duration&&p[entry.id]>0);
    $('power-effects').textContent=hit?`HIT CONFIRMED · +${p.lastHit.points} points`
      :item?.id==='pulse'?target?`Target locked · ${Math.round(state.z-target.z)} m ahead`:'No target in range. Fire straight, or wait for a lock.'
      :active.length?active.map((entry)=>`${entry.name}: ${p[entry.id].toFixed(1)}s`).join(' · ')
      :item?'One slot. Use it before collecting another box.':'Boxes on the main road. Dodge drones or pulse them.';
  }
  const parcel = orderFor(state);
  const service=serviceFor(state);
  const stop = parcel.stop;
  const pickup = state.stage === 'pickup';
  const distance = Math.round(distanceToTarget(state));
  ui.delivered.textContent = state.delivered;
  $('run-service-label').textContent=service.plural.toUpperCase();
  $('final-deliveries').previousElementSibling.textContent=service.plural.toUpperCase();
  const arcade=state.mode==='arcade',express=isHighway(state);
  $('autodrive-toggle').classList.toggle('hidden',!canAutodrive(state));
  $('autodrive-toggle').setAttribute('aria-pressed',String(state.autoDriving));
  $('autodrive-toggle').textContent=`Autodrive ${state.autoDriving?'ON':'OFF'} · T${state.assisted?' · NO RECORDS':''}`;
  ui.timer.textContent = formatTime(arcade?Math.ceil(state.timeLeft):state.elapsed);
  ui.timer.classList.toggle('urgent',arcade&&state.timeLeft<=15);
  $('timer-label').textContent=state.course?`${courseDuration(state.course)}s FIXED`:arcade?'TIME LEFT':'YOUR TIME';
  $('delivery-total').classList.toggle('hidden',arcade);
  ui['task-label'].textContent = express?'NEXT EXIT':pickup ? service.pickup.toUpperCase() : `${service.unit.toUpperCase()} ${state.delivered + 1}${arcade?state.queuedParcel?' · DOUBLE':'':' OF 3'}`;
  ui['task-title'].textContent = pickup ? service.pickup : stop.name;
  ui['task-description'].textContent = pickup ? `Next: ${parcel.name.toLowerCase()} for ${stop.customer}.` : `${parcel.name} for ${stop.customer} · ${Math.floor(state.parcelElapsed)} s on the road`;
  $('task-icon').textContent=pickup?'↗':parcel.icon;
  ui.distance.textContent = `${distance} m`;
  ui.progress.style.width = `${pickup ? 0 : state.condition}%`;
  ui.progress.style.background = state.condition < 40 ? '#ee997f' : '#b7ee79';
  ui['cargo-label'].textContent = pickup ? 'NO CARGO' : parcel.metric;
  ui['cargo-value'].textContent = pickup ? 'Ready to roll' : `${Math.round(state.condition)}%`;
  $('parcel-hint').textContent=express?`W: accelerate · A/D: ${steeringFor(state)?'steer':'lanes'} · Shift: turbo. Automatic service at the green ring. ${service.id==='parcel'?'Cargo secured.':parcel.hint}`:pickup&&arcade&&service.id==='parcel'?'F: one order · G: two orders. Two stops without returning to Miga.':pickup?`F: ${service.action.toLowerCase()}. Follow the marker to your destination.`:parcel.hint;
  ui['battery-value'].textContent = `${Math.round(state.battery)}/${state.capacity}`;
  ui.battery.style.width = `${state.battery/state.capacity*100}%`;
  $('turbo-label').textContent=state.boostTimer>0?`SUPER ${state.boostTimer.toFixed(1)}s`:'TURBO';
  document.body.classList.toggle('boosting',state.boosting&&state.phase==='playing');
  $('arcade-points').textContent=state.points.toLocaleString('en-US');
  const best=runRecord(profile,state)?.score;
  const hasBest=friendTarget!==null||best!==undefined;
  const current=arcade?state.points:resultFor(state).score;
  const target=friendTarget??best??([500,1000,2500,5000,10000].find((goal)=>goal>current)??(Math.floor(current/5000)+1)*5000);
  $('record-chase').textContent=state.assisted?'ASSISTED PRACTICE · NO RECORDS':hasBest&&current>target?`${friendTarget!==null?'FRIEND BEATEN':'PERSONAL BEST'} +${(current-target).toLocaleString('en-US')}`
    :`${Math.max(0,target-current+(hasBest?1:0)).toLocaleString('en-US')} TO ${friendTarget!==null?'YOUR FRIEND':hasBest?'YOUR BEST':'NEXT MILESTONE'}${arcade?'':' · PROJECTED'}`;
  const offers=jobOffers(state),choosing=canChooseJob(state);
  $('job-board').classList.toggle('hidden',!offers.length||state.phase==='finished');
  if(offers.length) {
    const chosen=offers[state.job==='express'?1:0];
    $('job-summary').textContent=`${state.job==='express'?'Express':'Local'} · Exit ${chosen.exit+1} ${chosen.stop.side>0?'RIGHT':'LEFT'}${choosing?' · 1 / 2':' · locked'}`;
    if(!choosing)$('job-board').open=false;
    $('job-board-label').textContent=choosing?'CHOOSE YOUR JOB · 1 / 2':'JOB LOCKED · TAKE YOUR EXIT';
    for(const [i,offer] of offers.entries()) {
      const button=$(`job-${i}`);
      button.disabled=!choosing;
      button.setAttribute('aria-pressed',String(state.job===offer.id));
      button.querySelector('strong').textContent=`${i+1} · ${offer.title}`;
      button.querySelector('span').textContent=`Exit ${offer.exit+1} · ${Math.round(Math.max(0,state.z-offer.stop.z))} m${offer.premium?' · +800 base':''}`;
      button.querySelector('small').textContent=offer.requirement;
    }
    const offer=offers[state.job==='express'?1:0];
    $('contract-status').textContent=state.job==='express'?offer.care?`VIP CONTRACT · KEEP ${offer.care}% CARE`:`RUSH · ${Math.max(0,Math.ceil(offer.budget-state.parcelElapsed))}s · 800 × COMBO`:'LOCAL JOB · SWITCH TO EXPRESS BEFORE THE EXIT';
    if(state.course&&state.job==='local'&&!advancedCourse(state.course))$('contract-status').textContent=courseCoach(state);
  }
  $('combo-pill').textContent=`×${state.combo}`;
  $('combo-fill').style.width=`${state.comboTimer*10}%`;
  const remaining=Math.max(0,Math.ceil(state.deliveryBudget-state.parcelElapsed));
  $('rush-clock').textContent=pickup?service.action.toUpperCase():remaining?`TIP · ${remaining}s`:'NO SPEED BONUS';
  $('rush-clock').classList.toggle('urgent',!pickup&&remaining<10);
  ui.speed.innerHTML = `${Math.round(Math.hypot(state.vx, state.vz) * 3.6)} <small>km/h</small>`;
  $('turn-goals').classList.toggle('hidden',!arcade);
  $('flow-status').textContent=express?`SPEED FLOW · ${state.flows} · STREAK ${state.deliveryStreak}`:'SHIFT GOALS';
  $('flow-fill').style.width=`${express?state.flowTimer/2.5*100:0}%`;
  const fork=express?highwayFork(state.z,state.level,state.course):null;
  $('driving-line').textContent=express?fork.progress>0&&fork.progress<1?`${fork.grade} FORK · ${Math.min(100,Math.round(state.forkDistance/fork.required*100))}% LINE`:`${state.corners} clean corners · ${state.forks} turbo forks`:'Clean turns protect your cargo and combo';
  if(state.course) {
    const section=roadSection(state.z,state.course);
    $('flow-status').textContent=`${section.kind.toUpperCase()} · ${state.missions.filter((goal)=>goal.done).length}/3 GOALS`;
    if(section.kind==='sweeper')$('driving-line').textContent=state.grip<1?'LIFT TURBO · KEEP YOUR GRIP':`YELLOW APEX · ${state.apexes} nailed · ${state.momentum} fast exits`;
  }
  const modern=advancedCourse(state.course);
  const guide=express?highwayGuidance(state):null;
  if(guide?.kind==='exit')ui['task-description'].textContent=guide.instruction;
  $('driving-coach').classList.toggle('hidden',!modern);
  if(modern) {
    const district=courseDistrict(state.z,state.course);
    $('coach-label').textContent=district??courseFor(state.course).name;
    $('coach-text').textContent=state.elapsed<5?courseCoach(state):guide.kind==='road'?courseCoach(state):guide.label;
    $('driving-coach').dataset.kind=guide.kind;
    const pending=state.missions.find((mission)=>!mission.done);
    $('active-goal').textContent=guide.kind==='exit'?guide.instruction:pending?`${pending.title} · ${pending.value}/${pending.target}`:'ALL GOALS COMPLETE';
    document.body.classList.toggle('braking',state.braking&&state.phase==='playing');
    document.body.classList.toggle('grip-recovered',state.gripRecovery>0&&state.phase==='playing');
  }
  $('split-status').classList.toggle('hidden',!modern);
  if(modern) {
    const record=runRecord(profile,state),tracker=state.sections;
    const sectorBest=record?.sectionBests?.find((row)=>row.index===tracker.index);
    const net=state.points-tracker.start.points;
    const ghostTime=replayTimeAtZ(ghostFor(profile,state.level,state.vehicle,state.course,state.mix,state.handling),state.z);
    const delta=ghostTime===null?null:ghostTime-state.elapsed;
    $('split-status').textContent=`SECTION ${tracker.index+1}: ${net.toLocaleString('en-US')} pts${sectorBest?` / BEST ${sectorBest.score.toLocaleString('en-US')}`:''} · ${delta===null?'NO GHOST SPLIT':`${Math.abs(delta).toFixed(1)}s ${delta>=0?'AHEAD':'BEHIND'}`}`;
  }
  document.body.style.setProperty('--flow-level',String(Math.min(1,Math.hypot(state.vx,state.vz)/35)));
  for(const [i,mission] of state.missions.entries()) {
    const item=$(`goal-${i}`);
    const value=mission.id==='distance'?`${(mission.value/1000).toFixed(1)} / 1.5 km`:`${mission.value} / ${mission.target}`;
    item.textContent=`${mission.done?'✓ ':''}${mission.title} · ${mission.done?'+'+mission.reward:value}`;
    item.classList.toggle('done',mission.done);
  }
  const near = canInteract(state);
  ui.interaction.classList.toggle('hidden', !near);
  $('double-order').classList.toggle('hidden',!near||!pickup||!arcade||service.id!=='parcel');
  ui['interaction-text'].textContent = pickup ? service.action : service.id==='passenger'?`Drop off ${stop.customer}`:service.id==='moving'?'Unload furniture':`Deliver to ${stop.customer}`;
  ui['target-tag-label'].textContent = express?`EXIT ${state.highwayExit+1} · ${stop.side>0?'RIGHT':'LEFT'}`:pickup ? service.pickup.toUpperCase() : stop.customer.toUpperCase();
  ui['target-tag-distance'].textContent = `${distance} m`;
  $('touch-interact').style.background = near ? '#d5fa76' : '';
  $('touch-interact').style.color=near?'#18221b':'';
  if(!modern)drawMap();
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
    map.strokeStyle='#83dfed';map.lineWidth=4;
    const firstFork=highwayFork(state.z,state.level);
    if(state.mode==='arcade')for(let index=firstFork.index;index<=firstFork.index+1;index++) {
      const sample=highwayFork(highwayStop(index,state.level).z+80,state.level),start=sample.start;
      map.beginPath();
      for(let i=0;i<=24;i++) {
        const z=start-i*sample.length/24,[x,y]=toMap(highwayFork(z,state.level).x,z);
        if(i===0)map.moveTo(x,y);else map.lineTo(x,y);
      }
      map.stroke();
    }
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
  const wasNarrow=viewportWidth<=600;
  viewportWidth = innerWidth;
  viewportHeight = innerHeight;
  if(viewportWidth<=600&&!wasNarrow)$('turn-goals').open=false;
  world.renderer.setSize(viewportWidth, viewportHeight);
  world.camera.aspect = viewportWidth / viewportHeight;
  world.camera.updateProjectionMatrix();
  cameraReady = false;
}
function moveCamera(dt, time) {
  const intro = state.phase === 'intro' || state.phase === 'menu';
  const narrow = viewportWidth < 600 || viewportHeight > viewportWidth;
  if(isHighway(state)) {
    const plan=advancedCourse(state.course)?highwayCamera(state,narrow,reducedMotion):null;
    cameraYaw=plan?.yaw??highwayYaw(state.z,state.level);
    const back=plan?.back??23;
    cameraGoal.set(state.x+Math.sin(cameraYaw)*back,(plan?.height??8.5)+highwayHeight(state.z+back,state.level,plan?state.course:null)+state.y*.1,state.z+Math.cos(cameraYaw)*back);
    lookGoal.set(plan?.lookX??state.x-Math.sin(cameraYaw)*30,2+highwayHeight(plan?.lookZ??state.z-30,state.level,plan?state.course:null),plan?.lookZ??state.z-Math.cos(cameraYaw)*30);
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
  const fov=advancedCourse(state.course)?highwayCamera(state,narrow,reducedMotion).fov
    :(isHighway(state)?60:42)+(!reducedMotion&&state.phase==='playing'?(state.boosting?5:0)+Math.min(2,state.combo*.4):0);
  world.camera.fov+=(fov-world.camera.fov)*(1-Math.exp(-4*dt));
  world.camera.updateProjectionMatrix();
  world.updateOcclusion(intro ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3(state.x, 1.3 + state.y, state.z), world.camera.position, dt);
}
function frame(timestamp) {
  const dt = Math.min((timestamp - (lastFrame || timestamp)) / 1000, 0.2);
  lastFrame = timestamp;
  const time = timestamp / 1000;
  if (state.phase === 'playing') {
    if(isHighway(state)) cameraYaw=highwayYaw(state.z,state.level,advancedCourse(state.course)?state.course:null);
    else {
      if (keys.has('KeyQ')) cameraYaw += dt * 1.7;
      if (keys.has('KeyE')) cameraYaw -= dt * 1.7;
    }
    const horizontal = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    const reverse=keys.has('KeyS')||keys.has('ArrowDown');
    const steering=steeringFor(state);
    const forwardSpeed=steering?state.vx*Math.sin(state.heading)+state.vz*Math.cos(state.heading)
      :-state.vx*Math.sin(cameraYaw)-state.vz*Math.cos(cameraYaw);
    const brake=(advancedCourse(state.course)||steering)&&(keys.has('KeyB')||reverse&&forwardSpeed>1);
    const vertical = Number(reverse&&!brake) - Number(keys.has('KeyW') || keys.has('ArrowUp'));
    const input = state.autoDriving?autodriveInput(state):{
      x: horizontal * Math.cos(cameraYaw) + vertical * Math.sin(cameraYaw),
      z: -horizontal * Math.sin(cameraYaw) + vertical * Math.cos(cameraYaw),
      hop: keys.has('Space') || jumpRequested, boost: keys.has('ShiftLeft') || keys.has('ShiftRight'),brake,
      ...(steering?{steer:horizontal,throttle:-vertical}:{}),
    };
    const event={hit:false,hopped:false,pad:false,ramp:false,actor:false,expired:false,missedExit:false,bonuses:[]};
    const ticks=Math.max(1,Math.ceil(dt/0.05));
    for(let i=0;i<ticks;i++) {
      const next=step(state,input,dt/ticks,world.obstacles);
      for(const key of ['hit','hopped','pad','ramp','actor','expired','missedExit']) event[key] ||= next[key];
      event.bonuses.push(...next.bonuses);
    }
    jumpRequested = false;
    if (event.hit) { beep('hit'); toast(state.powers?'Drone or road contact! Dodge ahead; a shield protects your combo.':event.actor?'Coming through! Share the sidewalk.':state.stage === 'delivery' ? `Oops! ${orderFor(state).hint}` : 'That way is blocked! Look for a gap.'); }
    if (event.hopped) beep('hop');
    if (event.pad) {beep('boost');toast('SUPERBOOST! 2.4 seconds of extra speed and a battery top-up.');}
    if (event.ramp) {beep('hop');toast('Airborne! A shortcut with style.');}
    for(const bonus of event.bonuses) {
      showBonus(bonus);
      if(bonus.label==='TURBO FORK') {beep('boost');world.celebrate(state.x,state.z,state.y);}
      else if(['SPEED FLOW','CLEAN CORNER','YELLOW APEX','FAST EXIT','DRONE PULSED'].includes(bonus.label))beep('flow');
    }
    if(replay)captureReplay(replay,state);
    if(event.missedExit) toast('Missed exit. Keep going to the next one!');
    if(event.expired) finishTurn();
    else if(isHighway(state)&&canInteract(state)) action();
  }
  moveCamera(dt, time);
  const animationTime=['intro','menu'].includes(state.phase)?time:state.elapsed;
  const screen = world.animate(animationTime, state.phase === 'paused' ? 0 : dt, state, targetFor(state));
  const ghostActive=!state.assisted&&isHighway(state)&&state.mode==='arcade'&&['playing','paused'].includes(state.phase);
  const trace=ghostFor(profile,state.level,state.vehicle,state.course,state.mix,state.handling);
  const ghost=ghostActive?replayAt(trace,state.elapsed):null;
  world.showGhost(ghost,state.vehicle);
  $('ghost-status').classList.toggle('hidden',!ghostActive);
  $('ghost-status').textContent=ghost?`YOUR BEST · ${ghost.z>=state.z?'YOU LEAD BY':'GHOST LEADS BY'} ${Math.round(Math.abs(ghost.z-state.z))} m`
    :trace?'Ghost: best run complete':'Set a record with this vehicle to unlock your ghost';
  world.renderer.render(world.scene, world.camera);
  drivingAudio?.update(state,soundEnabled);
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
  if(timestamp>celebrationUntil)document.body.classList.remove('perfect-service');
  requestAnimationFrame(frame);
}

$('start').addEventListener('click', openGarage);
$('quick-play').addEventListener('click',quickPlay);
$('long-play').addEventListener('click',()=>startCourse(LONG_COURSE));
$('autodrive-toggle').addEventListener('click',toggleAutodrive);
$('course-list').addEventListener('click',(event)=>{
  const button=event.target.closest('[data-course]');
  if(button)startCourse(button.dataset.course);
});
$('new-mix').addEventListener('click',()=>{
  if(state.powers){startCourse(POWER_COURSE,(state.mix+1)%3);return;}
  const next=(QUICK_COURSES.findIndex((course)=>course.id===state.course||course.level===state.level)+1)%QUICK_COURSES.length;
  startCourse(QUICK_COURSES[next].id,(state.mix+1)%3);
});
$('power-play').addEventListener('click',()=>startCourse(POWER_COURSE));
$('power-use').addEventListener('click',activateItem);
$('share-run').addEventListener('click',shareRun);
$('start-run').addEventListener('click', start);
$('close-garage').addEventListener('click', closeGarage);
$('pause-garage').addEventListener('click', requestGarage);
$('keep-shift').addEventListener('click',keepShift);
$('leave-shift').addEventListener('click',openGarage);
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
$('handling-list').addEventListener('click',(event)=>{
  const button=event.target.closest('[data-handling]');
  if(!button)return;
  profile.handling=button.dataset.handling;
  persist();renderGarage();
  $('handling-list').querySelector(`[data-handling="${profile.handling}"]`).focus({preventScroll:true});
});
for(const select of document.querySelectorAll('[data-graphics]'))select.addEventListener('change',()=>{
  world.setQuality(select.value);profile.graphics=select.value;
  persist();renderQuality();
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
  if(profile.vehicle==='robotaxi')$('autodrive-enabled').checked=true;
  persist();
  renderGarage();
  $('vehicle-list').querySelector(`[data-vehicle="${profile.vehicle}"]`).focus({preventScroll:true});
});
for(const id of ['avatar-list','livery-list'])$(id).addEventListener('click',(event)=>{
  const button=event.target.closest('[data-style]');
  if(!button)return;
  profile=equipStyle(profile,profile.vehicle,button.dataset.slot,button.dataset.style);
  persist();renderGarage();
  $(id).querySelector(`[data-style="${button.dataset.style}"]`).focus({preventScroll:true});
});
$('again').addEventListener('click', start);
$('restart').addEventListener('click', start);
$('resume').addEventListener('click', pause);
$('pause').addEventListener('click', pause);
$('touch-interact').addEventListener('click',()=>action());
$('touch-recover').addEventListener('click',recover);
$('double-order').addEventListener('click',()=>action(true));
$('job-0').addEventListener('click',()=>acceptJob('local'));
$('job-1').addEventListener('click',()=>acceptJob('express'));
$('cosmetic-list').addEventListener('click',(event)=>{
  const button=event.target.closest('[data-cosmetic]');
  if(!button||button.disabled)return;
  profile=equipCosmetic(profile,profile.vehicle,button.dataset.cosmetic);
  persist();renderGarage();
  $('cosmetic-list').querySelector(`[data-cosmetic="${button.dataset.cosmetic}"]`).focus({preventScroll:true});
});
$('reload').addEventListener('click', () => location.reload());
$('sound').addEventListener('click', async () => {
  try {
    if (!audio) {audio = new AudioContext();drivingAudio=createDrivingAudio(audio);}
    if (audio.state === 'suspended') await audio.resume();
    soundEnabled = !soundEnabled;
    if(!soundEnabled)drivingAudio.silence();
    $('sound-label').textContent = soundEnabled ? 'ON' : 'OFF';
    $('sound').setAttribute('aria-label', soundEnabled ? 'Mute sound' : 'Enable sound');
    $('sound').setAttribute('aria-pressed', String(soundEnabled));
    if (soundEnabled) beep();
  } catch (error) {
    console.error('Roco audio failed:', error);
    toast('Sound could not be enabled in this browser.');
  }
});
const handled = new Set(['KeyW','KeyA','KeyS','KeyD','KeyB','KeyT','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space','KeyF','KeyG','KeyR','KeyQ','KeyE','Escape','Digit1','Digit2']);
window.addEventListener('keydown', (event) => {
  if(!$('abandon-panel').classList.contains('hidden')) {
    if(event.code==='Escape'){event.preventDefault();keepShift();}
    else if(event.code==='Tab') {
      event.preventDefault();
      (document.activeElement===$('keep-shift')?$('leave-shift'):$('keep-shift')).focus();
    }
    return;
  }
  if (!handled.has(event.code) || event.target.closest('input, textarea, select')) return;
  if (event.code === 'Space' && event.target.closest('button, a')) return;
  if(state.phase==='menu') {
    if(event.code==='Escape') {event.preventDefault();closeGarage();}
    return;
  }
  if(state.phase==='finished'&&event.code==='KeyR'&&!event.repeat){event.preventDefault();start();return;}
  if (state.phase === 'intro' || state.phase === 'finished') return;
  event.preventDefault();
  if (event.code === 'Escape' && !event.repeat) { pause(); return; }
  if (state.phase !== 'playing') return;
  if(state.powers&&event.code==='KeyE') {if(!event.repeat)activateItem();return;}
  if(event.code==='KeyT'&&!event.repeat){toggleAutodrive();return;}
  if(state.autoDriving&&['KeyW','KeyA','KeyS','KeyD','KeyB','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(event.code)) {
    setAutodrive(state,false);toast('You have control. This assisted ride has no records or mastery.');
  }
  keys.add(event.code);
  if (event.code === 'Space' && !event.repeat) jumpRequested = true;
  if (event.repeat) return;
  if(event.code==='Digit1'||event.code==='Digit2')acceptJob(event.code==='Digit1'?'local':'express');
  if (event.code === 'KeyF') action();
  if (event.code === 'KeyG'&&state.stage==='pickup'&&serviceFor(state).id==='parcel') action(true);
  if (event.code === 'KeyR') recover();
});
window.addEventListener('keyup', (event) => { keys.delete(event.code); });
window.addEventListener('blur', () => { keys.clear(); if (state.phase === 'playing') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state.phase === 'playing') pause(); });
for (const button of document.querySelectorAll('[data-key]')) {
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (state.phase !== 'playing') return;
    if(state.autoDriving&&button.dataset.key!=='ShiftLeft')setAutodrive(state,false);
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
canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); if (state.phase === 'playing') pause(); showError(new Error('The graphics context was lost. Reload to play again.')); });

try {
  world = createWorld(canvas);
  world.setQuality(profile.graphics);
  renderQuality();
  world.configure(state.level,state.mode);
  $('city-name').textContent=LEVELS[state.level].city;
  $('city-time').textContent=LEVELS[state.level].time;
  window.addEventListener('resize', resize);
  resize();
  $('loading').classList.add('hidden');
  if(new URLSearchParams(location.search).get('quick')==='1'&&!new URLSearchParams(location.search).has('challenge'))quickPlay();
  requestAnimationFrame(frame);
  if (import.meta.env.DEV) {
    window.__roco = {
      snapshot: () => structuredClone(state),
      obstacles: () => structuredClone(world.obstacles),
      renderer: () => ({ calls: world.renderer.info.render.calls, triangles: world.renderer.info.render.triangles }),
      quality: () => world.quality(),
      playerScreen: () => {
        const point=new THREE.Vector3(state.x,state.y+1,state.z).project(world.camera);
        return {x:(point.x*.5+.5)*viewportWidth,y:(-point.y*.5+.5)*viewportHeight};
      },
      profile: () => structuredClone(profile),
    };
  }
} catch (error) {
  showError(error);
}
