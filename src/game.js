import { LEVELS, EQUIPMENT, PARCELS, BOOST_PADS, actorsAt, hazardBoxes, rampAt } from './levels.js';
import { highwayX,highwayHeight,highwayStop,highwayFork,highwayYaw,isHighway,HIGHWAY_EXIT_SPACING } from './highway.js';
import {vehicleFor,serviceFor,steeringFor,DRIVING_FEEL} from './fleet.js';
import {courseFor,challengeKey,courseGoals,roadSection,SECTION_LENGTH,courseDuration,advancedCourse,poweredCourse} from './courses.js';
import {newSections,trackSections} from './sections.js';
import {newPowers,stepPowers} from './powers.js';

export const DEPOT = { x: -12, z: 8, name: 'Miga · coffee & bread' };
export const STOPS = [
  { x: -20, z: -13, name: 'The blue house', customer: 'Nora', item: 'Breakfast for Nora', color: 0x7bbec5 },
  { x: 18, z: -16, name: 'Alma Flowers', customer: 'Alma', item: 'Coffee for Alma', color: 0xde9a9c },
  { x: 22, z: 17, name: "Leo's corner", customer: 'Leo', item: 'A snack for Leo', color: 0xe9b968 },
];
export const SPAWN = { x: 0, z: 12 };
export const INTERACTION_RADIUS = 2.8;
export const WORLD_LIMIT = 31;
export function depotFor(level) { return LEVELS[level].depot??DEPOT; }

export function newGame(level = 0, equipment = 'balanced', mode = 'route', vehicle = 'roco',course=null,mix=0,handling='arcade') {
  if(!['arcade','steering'].includes(handling))throw new RangeError('Unknown driving controls');
  if(course!==null) {
    const preset=courseFor(course);
    challengeKey(course,mix);
    level=preset.level;vehicle=preset.vehicle;equipment='balanced';mode='arcade';
  }
  if (!Number.isInteger(level) || !LEVELS[level]) throw new RangeError('Unknown destination');
  const gear = EQUIPMENT.find((item) => item.id === equipment);
  if (!gear) throw new RangeError('Unknown equipment');
  if(!['route','arcade'].includes(mode)) throw new RangeError('Unknown mode');
  vehicleFor(vehicle);
  const state={
    level, equipment, mode, vehicle,course,mix:course?mix:0,capacity: gear.capacity,
    handling:course||vehicle==='roco'?'arcade':handling,steering:0,
    apexes:0,momentum:0,apexClosed:-1,apexPending:-1,grip:1,cleanChain:0,bestCleanChain:0,
    timeLeft:courseDuration(course),timeEarned:0,deliveryDistance:0,queuedParcel:null,highwayExit:0,
    braking:false,routeLane:'road',gripRecovery:0,autoDriving:false,assisted:false,
    distance:0,flowTimer:0,flows:0,cleanDeliveries:0,deliveryStreak:0,
    offerExit:0,offerBudget:40,job:'local',jobOrigin:null,contracts:0,perfectJobs:0,missedExits:0,
    forks:0,forkIndex:-1,forkDistance:0,forkClosed:-1,corners:0,cornerTimer:0,peakCombo:1,
    phase: 'intro', stage: 'pickup', delivered: 0, elapsed: 0,
    condition: 100, battery: gear.capacity, scores: [], collisions: 0, parcelElapsed: 0,
    boostTimer: 0, boosting: false, padCooldowns: {}, boosts: 0, jumps: 0,
    points:0,combo:1,comboTimer:0,styleCooldown:0,driftTime:0,nearMisses:{},deliveryBudget:0,
    turn: 0, acceleration: 0, drift: 0, happy: 0, surprised: 0, suspension: 0, suspensionV: 0,
    x: (LEVELS[level].spawn??SPAWN).x, z: (LEVELS[level].spawn??SPAWN).z, vx: 0, vz: 0, y: 0, vy: 0,
    heading: 0, hitCooldown: 0, hopHeld: false, lastSafe: { ...(LEVELS[level].spawn??SPAWN) },
  };
  if(isHighway(state)) {
    state.x=highwayX(30,level,course);
    state.z=30;
    state.y=highwayHeight(30,level,course);
    state.heading=Math.PI;
    state.stage='delivery';
    state.deliveryDistance=Math.hypot(highwayStop(0,level,course).x-state.x,highwayStop(0,level,course).z-state.z);
    state.deliveryBudget=40;
    state.lastSafe={x:state.x,z:state.z};
    state.jobOrigin={x:state.x,z:state.z};
  }
  if(steeringFor(state))state.heading=isHighway(state)?Math.PI+highwayYaw(state.z,level):Math.PI+.58;
  const service=serviceFor(state);
  state.missions=[
    {id:'deliveries',title:`Complete 3 ${service.plural}`,target:3,value:0,done:false,reward:500},
    isHighway(state)?{id:'flow',title:'Trigger 3 Speed Flows',target:3,value:0,done:false,reward:400}
      :{id:'pads',title:'Use 3 boost pads',target:3,value:0,done:false,reward:400},
    isHighway(state)?{id:'distance',title:'Travel 1.5 km',target:1500,value:0,done:false,reward:600}
      :{id:'care',title:`Complete 2 ${service.plural} at 90%`,target:2,value:0,done:false,reward:600},
  ];
  if(course)state.missions=courseGoals(mix,course);
  if(advancedCourse(course))state.sections=newSections(state);
  if(poweredCourse(course))state.powers=newPowers();
  return state;
}

export function orderFor(state) {
  const order = LEVELS[state.level].orders[state.mode==='arcade'?state.delivered%STOPS.length:Math.min(state.delivered, STOPS.length - 1)];
  const cargo=serviceFor(state).cargo??{...PARCELS[order.type],type:order.type};
  return { ...cargo, stop: isHighway(state)?{...STOPS[order.stop],...highwayStop(state.highwayExit,state.level,state.course)}:stopForIndex(state.level,order.stop), stopIndex: order.stop };
}

export function stopForIndex(level,index) {
  const location=LEVELS[level].destinations?.[index];
  return location?{...STOPS[index],x:location[0],z:location[1],name:location[2]}:STOPS[index];
}
export function targetFor(state) {
  return state.stage === 'pickup' ? {...depotFor(state.level),name:serviceFor(state).pickup} : orderFor(state).stop;
}

export function baseSpeedFor(state) {
  const gear=EQUIPMENT.find((item)=>item.id===state.equipment);
  return (LEVELS[state.level].speed*(gear.speedMultiplier??1)+gear.speed)*vehicleFor(state.vehicle).speed;
}

export function distanceToTarget(state) {
  const target = targetFor(state);
  return Math.hypot(target.x - state.x, target.z - state.z);
}
export function jobOffers(state) {
  if(state.mode!=='arcade'||!isHighway(state))return [];
  const origin=state.jobOrigin??state;
  return ['local','express'].map((id,i)=>{
    const stop=highwayStop(state.offerExit+i,state.level,state.course);
    const distance=Math.hypot(stop.x-origin.x,stop.z-origin.z);
    const service=serviceFor(state);
    const careful=service.id!=='parcel';
    return {id,exit:state.offerExit+i,stop,distance,
      title:i?careful?'VIP · careful cargo':'Rush delivery':'Local · next exit',
      budget:i?Math.ceil(distance/((LEVELS[state.level].turbo+EQUIPMENT.find((gear)=>gear.id===state.equipment).turbo)*vehicleFor(state.vehicle).turbo)*1.5+8):state.offerBudget,
      premium:i?800:0,care:i&&careful?95:0,
      requirement:i?careful?'95% care · +800 base points':'Beat the deadline · +800 base points':'Shorter trip · standard fare'};
  });
}
export function canChooseJob(state) {
  return state.phase==='playing'&&state.mode==='arcade'&&isHighway(state)
    &&state.z>highwayStop(state.offerExit,state.level,state.course).z+100;
}
export function chooseJob(state,id) {
  if(!['local','express'].includes(id))throw new RangeError('Unknown job offer');
  if(!canChooseJob(state))return false;
  const offer=jobOffers(state).find((item)=>item.id===id);
  state.job=id;
  state.highwayExit=offer.exit;
  state.deliveryDistance=offer.distance;
  state.deliveryBudget=offer.budget;
  return true;
}
function dispatchHighway(state) {
  state.offerExit=state.highwayExit;
  state.job='local';
  state.jobOrigin={x:state.x,z:state.z};
  state.condition=100;
  state.parcelElapsed=0;
  state.deliveryDistance=distanceToTarget(state);
  state.deliveryBudget=20+state.deliveryDistance/baseSpeedFor(state)*2.2;
  state.offerBudget=state.deliveryBudget;
}
export function interactionRadiusFor(state) {return isHighway(state)?8:INTERACTION_RADIUS;}
export function canInteract(state) {
  const floor=isHighway(state)?highwayHeight(state.z,state.level,state.course):0;
  return state.phase==='playing'&&distanceToTarget(state)<=interactionRadiusFor(state)&&Math.abs(state.y-floor)<=0.6;
}

export function interact(state, doubleOrder=false) {
  if (!canInteract(state)) return null;
  if (state.stage === 'pickup') {
    state.stage = 'delivery';
    state.condition = 100;
    state.parcelElapsed = 0;
    state.deliveryDistance=Math.hypot(orderFor(state).stop.x-state.x,orderFor(state).stop.z-state.z);
    state.deliveryBudget=20+state.deliveryDistance/baseSpeedFor(state)*2.2;
    if(doubleOrder&&state.mode==='arcade'&&serviceFor(state).id==='parcel') {
      const first=orderFor(state).stop,next=orderFor({...state,delivered:state.delivered+1}).stop;
      const distance=Math.hypot(next.x-first.x,next.z-first.z);
      state.queuedParcel={condition:100,parcelElapsed:0,deliveryDistance:distance,deliveryBudget:state.deliveryBudget+distance/baseSpeedFor(state)*2.2};
    }
    state.happy = 1.5;
    return { type: 'pickup', stop: orderFor(state).stop, parcel: orderFor(state) };
  }
  const stop = orderFor(state).stop;
  const tip=Math.max(0,Math.ceil(state.deliveryBudget-state.parcelElapsed))*12;
  const seconds=state.mode==='arcade'&&!state.course?Math.min(25,Math.max(10,Math.round(8+state.deliveryDistance/4+(tip>0?3:0)+(state.condition>=85?2:0)))):0;
  state.timeLeft+=seconds;
  state.timeEarned+=seconds;
  state.deliveryStreak+=1;
  const streak=state.mode==='arcade'?Math.min(300,(state.deliveryStreak-1)*50):0;
  const service=serviceFor(state);
  const contract=state.job==='express'&&isHighway(state)&&state.mode==='arcade';
  const offer=contract?jobOffers(state)[1]:null;
  const premium=offer&&(offer.care?state.condition>=offer.care:state.parcelElapsed<=offer.budget)?offer.premium:0;
  if(premium)state.contracts+=1;
  const perfect=state.condition>=95&&tip>0;
  if(perfect)state.perfectJobs+=1;
  const label=premium?'CONTRACT COMPLETE':perfect?'PERFECT SERVICE':service.delivered;
  const bonus=award(state,service.base+Math.round(state.condition*service.care)+tip+streak+premium,seconds?`${label} · +${seconds}s`:label,true);
  state.scores.push(Math.round(state.condition));
  state.delivered += 1;
  if(state.condition>=90) state.cleanDeliveries+=1;
  state.cleanChain=state.condition>=90?state.cleanChain+1:0;
  state.bestCleanChain=Math.max(state.bestCleanChain,state.cleanChain);
  const bonuses=updateMissions(state);
  if(isHighway(state)) state.highwayExit+=1;
  state.happy = 2.5;
  if (state.mode!=='arcade'&&state.delivered === STOPS.length) {
    state.phase = 'finished';
    return { type: 'finished', stop, bonus,bonuses,perfect,premium };
  }
  if(state.queuedParcel) {
    Object.assign(state,state.queuedParcel);
    state.queuedParcel=null;
    return {type:'delivered',stop,bonus,bonuses,seconds,nextDelivery:true};
  }
  if(isHighway(state)) {
    dispatchHighway(state);
    return {type:'delivered',stop,bonus,bonuses,seconds,nextDelivery:true,express:true,perfect,premium};
  }
  state.stage = 'pickup';
  return { type: 'delivered', stop, bonus,bonuses, seconds,perfect,premium };
}

function updateMissions(state) {
  if(state.mode!=='arcade') return [];
  const values={deliveries:state.delivered,flow:state.flows,distance:state.distance,pads:state.boosts,care:state.cleanDeliveries,
    precision:state.forks+state.apexes,forks:state.forks,chain:state.bestCleanChain,apexes:state.apexes,
    momentum:state.momentum,contracts:state.contracts,combo:state.peakCombo,
    coins:state.powers?.coins??0,targets:state.powers?.targets??0};
  const bonuses=[];
  for(const mission of state.missions) {
    mission.value=Math.min(mission.target,values[mission.id]);
    if(!mission.done&&mission.value>=mission.target) {
      mission.done=true;
      state.points+=mission.reward;
      bonuses.push({points:mission.reward,label:'GOAL COMPLETE',combo:1});
    }
  }
  return bonuses;
}
function award(state,amount,label,grow=false) {
  const points=Math.round(amount*state.combo);
  state.points+=points;
  const combo=state.combo;
  if(grow) state.combo=Math.min(5,state.combo+1);
  state.peakCombo=Math.max(state.peakCombo,state.combo);
  state.comboTimer=10;
  return {points,label,combo};
}
export function resetPosition(state) {
  const express=isHighway(state);
  state.z = express?state.z:state.lastSafe.z;
  state.x = express?highwayX(state.z,state.level,state.course):state.lastSafe.x;
  if(express) {
    state.heading=Math.PI+highwayYaw(state.z,state.level,state.course);
    state.lastSafe={x:state.x,z:state.z};
  }
  state.vx = 0;
  state.vz = 0;
  state.y = express?highwayHeight(state.z,state.level,state.course):0;
  state.vy = 0;
  state.boostTimer = 0;
  state.suspension = 0;
  state.suspensionV = 0;
  state.steering=0;
}

export function circleHitsBox(x, z, box, radius = 0.72) {
  const nearX = Math.max(box.minX, Math.min(x, box.maxX));
  const nearZ = Math.max(box.minZ, Math.min(z, box.maxZ));
  return Math.hypot(x - nearX, z - nearZ) < radius;
}

function advance(state, input, dt, obstacles) {
  const event = { hit: false, hopped: false, pad: false, ramp: false, landed: false, actor: false, expired:false,missedExit:false, bonuses:[] };
  if (state.phase !== 'playing') return event;
  dt = Math.max(0, Math.min(dt, 0.05));
  if(state.mode==='arcade') {
    dt=Math.min(dt,state.timeLeft);
    state.timeLeft=Math.max(0,state.timeLeft-dt);
    if(state.timeLeft<1e-8) {
      state.elapsed=state.course?courseDuration(state.course):state.elapsed+dt;
      state.timeLeft=0;
      state.phase='finished';
      state.vx=state.vz=0;
      state.boosting=false;
      event.expired=true;
      return event;
    }
  }
  if (!dt) return event;
  const level = LEVELS[state.level];
  const express=isHighway(state);
  const gear = EQUIPMENT.find((item) => item.id === state.equipment);
  const vehicle=vehicleFor(state.vehicle),service=serviceFor(state);
  const advanced=advancedCourse(state.course),feel=DRIVING_FEEL[state.vehicle];
  const protection=gear.protection*vehicle.protection;
  const previousTime=state.elapsed;
  state.elapsed += dt;
  if(isHighway(state)&&state.z<highwayStop(state.highwayExit,state.level,state.course).z-90) {
    state.highwayExit+=1;
    state.missedExits+=1;
    state.queuedParcel=null;
    state.condition=100;
    state.parcelElapsed=0;
    state.deliveryStreak=0;
    state.cleanChain=0;
    dispatchHighway(state);
    event.missedExit=true;
  }
  state.comboTimer=Math.max(0,state.comboTimer-dt);
  if(state.comboTimer===0) state.combo=1;
  state.styleCooldown=Math.max(0,state.styleCooldown-dt);
  for(const id of Object.keys(state.nearMisses)) state.nearMisses[id]=Math.max(0,state.nearMisses[id]-dt);
  state.hitCooldown = Math.max(0, state.hitCooldown - dt);
  state.happy = Math.max(0, state.happy - dt);
  state.surprised = Math.max(0, state.surprised - dt);
  state.boostTimer = Math.max(0, state.boostTimer - dt);
  for (const id of Object.keys(state.padCooldowns)) state.padCooldowns[id] = Math.max(0, state.padCooldowns[id] - dt);
  for (const pad of BOOST_PADS) {
    if(isHighway(state)) break;
    if((pad.unlock??0)>state.level) continue;
    if (!state.padCooldowns[pad.id] && state.y < 0.7 && Math.hypot(state.x-pad.x,state.z-pad.z) < pad.radius) {
      state.boostTimer = 2.4;
      state.battery = Math.min(state.capacity, state.battery + 35);
      state.padCooldowns[pad.id] = 12;
      state.boosts += 1;
      event.pad = true;
      event.bonuses.push(award(state,40,'BOOST PICKUP'));
    }
  }
  const steering=steeringFor(state)&&Number.isFinite(input.throttle);
  if(steering) {
    const speed=Math.hypot(state.vx,state.vz),forward=state.vx*Math.sin(state.heading)+state.vz*Math.cos(state.heading);
    state.steering+=(Math.max(-1,Math.min(1,input.steer??0))-state.steering)*(1-Math.exp(-7*vehicle.handling*dt));
    const direction=Math.abs(forward)>.2?Math.sign(forward):Math.sign(input.throttle);
    state.heading-=state.steering*direction*1.9*vehicle.handling*Math.min(1,speed/5)/(1+speed/35)*dt;
    input={...input,x:Math.sin(state.heading)*input.throttle,z:Math.cos(state.heading)*input.throttle};
  }
  const length = Math.hypot(input.x, input.z);
  const braking=(advanced||steering)&&Boolean(input.brake);
  state.braking=braking;
  const superTurbo=state.powers?.turbo>0;
  const boosting = !braking&&length > 0 && (superTurbo||state.boostTimer > 0 || (input.boost && state.battery > 1));
  state.boosting = boosting;
  const wet = !express&&state.y < 0.3 && level.puddles.some((p) => Math.hypot(state.x-p.x,state.z-p.z) < p.radius);
  const section=state.course?roadSection(state.z,state.course):null;
  const turning=section?.kind==='sweeper'&&section.progress>.2&&section.progress<.85;
  let shoulder=false,followingFork=false,expressLane=false;
  if(state.course) {
    const fork=highwayFork(state.z,state.level,state.course);
    const stop=highwayStop(Math.max(0,Math.round((-state.z-180)/HIGHWAY_EXIT_SPACING)),state.level,state.course);
    const slip=stop.side*(14+20*Math.sin(Math.max(0,Math.min(1,(state.z-stop.z+60)/120))*Math.PI));
    const onFork=fork.progress>0&&fork.progress<1&&Math.abs(state.x-fork.x)<fork.width/2+1;
    followingFork=onFork;
    expressLane=advanced&&fork.progress>0&&fork.progress<1&&!onFork
      &&Math.abs(state.x-highwayX(state.z,state.level,state.course))<12;
    const onExit=Math.abs(state.z-stop.z)<65&&Math.abs(state.x-highwayX(state.z,state.level,state.course)-slip)<6;
    shoulder=Math.abs(state.x-highwayX(state.z,state.level,state.course))>15&&!onFork&&!onExit;
  }
  const oldGrip=state.grip;
  state.grip=shoulder?.65:turning&&boosting&&!followingFork?.5:1;
  state.gripRecovery=Math.max(0,state.gripRecovery-dt);
  if(advanced&&oldGrip<1&&state.grip===1&&Math.hypot(state.vx,state.vz)>5)state.gripRecovery=.65;
  state.routeLane=followingFork?'cut':expressLane?'express':shoulder?'shoulder':'road';
  const speed = (boosting ? (level.turbo + gear.turbo + (state.boostTimer > 0 ? 2 : 0))*vehicle.turbo : baseSpeedFor(state))
    * (wet ? 0.78 : shoulder?.65:1)*(expressLane?1.1:1)*(superTurbo?1.25:1);
  const draining = boosting && state.boostTimer === 0&&!superTurbo;
  state.battery = Math.max(0, Math.min(state.capacity, state.battery + (draining ? -28 : 17) * dt));
  const response=advanced||steering?(braking?feel.brake:length?feel.throttle*(turning&&boosting&&!followingFork?.5:1):4)
    :(wet ? 2.4 : length ? 6.3*(turning&&boosting&&!followingFork?.5:1) : 10)*vehicle.handling;
  const blend = 1 - Math.exp(-response*dt);
  const dx = !braking&&length ? input.x / length : 0;
  const dz = !braking&&length ? input.z / length : 0;
  const oldVX = state.vx, oldVZ = state.vz;
  state.vx += (dx * speed - state.vx) * blend;
  state.vz += (dz * speed - state.vz) * blend;
  const velocity = Math.hypot(state.vx, state.vz);
  const oldSpeed = Math.hypot(oldVX, oldVZ);
  state.acceleration = (velocity - oldSpeed) / dt;
  const lateral = oldSpeed > 1 ? Math.abs((state.vx-oldVX)*oldVZ-(state.vz-oldVZ)*oldVX) / (oldSpeed*dt) : 0;
  state.drift = Math.min(1, lateral / 22) * Math.min(1, velocity / 5);
  state.driftTime=state.drift>0.45&&velocity>8?state.driftTime+dt:0;
  if(state.driftTime>0.3&&state.styleCooldown===0) {
    event.bonuses.push(award(state,100,'CLEAN DRIFT',true));
    state.styleCooldown=3;
    state.driftTime=0;
  }
  state.turn = steering?-state.steering*Math.min(1,velocity/5):0;
  if (!steering&&velocity > 0.15) {
    const goal = Math.atan2(state.vx, state.vz);
    const delta = Math.atan2(Math.sin(goal - state.heading), Math.cos(goal - state.heading));
    state.turn = Math.max(-1, Math.min(1, delta));
    state.heading += delta * (1 - Math.exp(-11*vehicle.handling * dt));
  }
  const surface=(x,z)=>isHighway(state)?{height:highwayHeight(z,state.level,state.course),progress:0,ramp:null}:rampAt(x,z);
  const before = surface(state.x, state.z);
  const grounded = state.y <= before.height + 0.02 && state.vy <= 0;
  if (input.hop && !state.hopHeld && grounded) {
    state.vy = 6.2;
    state.jumps += 1;
    event.hopped = true;
  }
  state.hopHeld = Boolean(input.hop);
  const previousY = state.y;
  state.vy -= 19 * dt;
  state.y = Math.max(0, state.y + state.vy * dt);
  const actors = actorsAt(state.level, state.elapsed,state.mode);
  const solids = isHighway(state)?[]:[...obstacles, ...hazardBoxes(state.level,state.mode), ...actors.map((a) => ({ minX: a.x-a.radius, maxX: a.x+a.radius, minZ: a.z-a.radius, maxZ: a.z+a.radius, height: a.height, actor: true }))];
  // Land on low props instead of trapping the robot inside their collision boxes.
  let support = 0;
  for (const box of solids) {
    if (!box.actor && box.height <= previousY + 0.03 && state.y <= box.height && circleHitsBox(state.x,state.z,box,vehicle.radius*5/6))
      support = Math.max(support, box.height);
  }
  if (state.y < support) state.y = support;
  let actorHit = false;
  const blocked = (x, z) => (isHighway(state)?Math.abs(x-highwayX(z,state.level,state.course))>62||z>90:Math.abs(x)>level.limit||Math.abs(z)>level.limit)
    || surface(x,z).height > Math.max(before.height, state.y) + 0.45
    || solids.some((box) => {
      const hit = box.height > state.y + 0.15 && circleHitsBox(x, z, box,vehicle.radius);
      if (hit && box.actor) actorHit = true;
      return hit;
    });
  let hit = false;
  const startX=state.x,startZ=state.z;
  const nextX = state.x + state.vx * dt;
  if (blocked(nextX, state.z)) { state.vx *= -0.22; hit = true; }
  else state.x = nextX;
  const nextZ = state.z + state.vz * dt;
  if (blocked(state.x, nextZ)) { state.vz *= -0.22; hit = true; }
  else state.z = nextZ;
  const after = surface(state.x, state.z);
  state.distance+=Math.hypot(state.x-startX,state.z-startZ);
  if(isHighway(state)&&grounded&&!event.hopped) {state.y=after.height;state.vy=0;}
  if(state.mode==='arcade'&&isHighway(state)) {
    const base=baseSpeedFor(state);
    const fast=velocity>base*1.1&&state.vz<-base*.8&&Math.abs(state.x-highwayX(state.z,state.level,state.course))<14&&!hit;
    state.flowTimer=fast?state.flowTimer+dt:Math.max(0,state.flowTimer-dt*2);
    if(state.flowTimer>=2.5) {
      state.flowTimer=0;state.flows+=1;
      event.bonuses.push(award(state,100,'SPEED FLOW',true));
    }
    const yaw=highwayYaw(state.z,state.level,state.course);
    const aligned=velocity>base*.85&&(-state.vx*Math.sin(yaw)-state.vz*Math.cos(yaw))/velocity>.985;
    const curved=Math.abs(highwayYaw(state.z-20,state.level,state.course)-highwayYaw(state.z+20,state.level,state.course))>.012;
    state.cornerTimer=aligned&&curved&&grounded&&!event.hopped&&Math.abs(state.x-highwayX(state.z,state.level,state.course))<3&&!hit
      ?state.cornerTimer+dt:0;
    if(state.cornerTimer>=3) {
      state.cornerTimer=0;state.corners+=1;
      state.battery=Math.min(state.capacity,state.battery+12);
      event.bonuses.push(award(state,150,'CLEAN CORNER',true));
    }
    const fork=highwayFork(state.z,state.level,state.course);
    if(fork.index!==state.forkIndex) {state.forkIndex=fork.index;state.forkDistance=0;}
    if(state.z<=fork.start&&state.z>=fork.end&&fork.index>state.forkClosed) {
      const onLine=Math.abs(state.x-fork.x)<(state.course?fork.width/2:5)&&state.vz<-base*.7&&!hit&&Math.abs(state.y-after.height)<.3;
      state.forkDistance=onLine?state.forkDistance+Math.max(0,startZ-state.z):0;
      if(state.z<=fork.end+3) {
        state.forkClosed=fork.index;
        if(state.forkDistance>=fork.required) {
          state.forks+=1;state.boostTimer=2.4;
          state.battery=Math.min(state.capacity,state.battery+25);
          event.bonuses.push(award(state,fork.reward,'TURBO FORK',true));
        }
      }
    }
    if(section?.kind==='sweeper') {
      const apexZ=section.start-SECTION_LENGTH*.6,centered=Math.abs(state.x-highwayX(state.z,state.level,state.course));
      if(section.index>state.apexClosed&&Math.abs(state.z-apexZ)<7&&centered<2.8
        &&grounded&&!event.hopped&&!hit&&!boosting&&state.vz<-base*.4&&velocity>base*.55&&velocity<base*1.18) {
        state.apexClosed=section.index;state.apexPending=section.index;state.apexes+=1;
        state.battery=Math.min(state.capacity,state.battery+12);
        event.bonuses.push(award(state,200,'YELLOW APEX',true));
      }
      if(state.z<apexZ-8)state.apexClosed=Math.max(state.apexClosed,section.index);
      if(state.apexPending===section.index&&section.progress>.82&&boosting&&grounded&&!hit&&centered<5&&state.vz<-base*.4&&velocity>base*.9) {
        state.apexPending=-1;state.momentum+=1;
        event.bonuses.push(award(state,300,'FAST EXIT',true));
      }
    } else if(section&&state.apexPending<section.index)state.apexPending=-1;
  }
  if (before.ramp && !after.ramp && before.progress > 0.75 && grounded && !event.hopped
    && (before.ramp.axis === 'x' ? state.vx : state.vz) * before.ramp.direction > 3) {
    state.y = Math.max(state.y, before.height);
    state.vy = 3.6 + velocity * 0.16;
    state.jumps += 1;
    state.happy = 1;
    event.ramp = true;
    event.bonuses.push(award(state,150,'AIRTIME SHORTCUT',true));
  }
  const floor = Math.max(after.height, support);
  if (!event.ramp && state.y <= floor && state.vy < 0) {
    event.landed = previousY > floor + 0.02 || state.vy < -3;
    if (event.landed) {
      state.suspensionV = Math.min(4, -state.vy * 0.3);
      if (state.stage === 'delivery' && state.vy < -7&&(!express||service.id!=='parcel')) {
        const damage=(service.id==='moving'?6:service.id==='passenger'?4:orderFor(state).type==='coffee'?2:0)*protection;
        state.condition=Math.max(0,state.condition-damage);
        if(state.queuedParcel&&orderFor({...state,delivered:state.delivered+1}).type==='coffee')
          state.queuedParcel.condition=Math.max(0,state.queuedParcel.condition-2*protection);
      }
    }
    state.y = floor;
    state.vy = 0;
  } else if (grounded && !event.hopped && after.ramp && state.y < after.height + 0.15) {
    state.y = after.height;
    state.vy = 0;
  }
  const powers=stepPowers(state,dt,award);
  event.bonuses.push(...powers.bonuses);
  if(powers.hit&&!(state.powers.shield>0)) {hit=true;state.vx*=.65;state.vz*=.65;}
  const damagingHit = hit && velocity > 3 && state.hitCooldown === 0&&!(state.powers?.shield>0);
  if (damagingHit) {
    state.hitCooldown = 1;
    state.collisions += 1;
    state.surprised = 0.8;
    state.suspensionV = -2;
    state.combo=1;
    state.deliveryStreak=0;
    state.cleanChain=0;
    state.comboTimer=0;
    state.points=Math.max(0,state.points-100);
    if (state.stage === 'delivery'&&(!express||service.id!=='parcel')) {
      const damage=(boosting?12:6)*protection*(service.id==='moving'?1.5:1);
      state.condition=Math.max(0,state.condition-damage);
      if(state.queuedParcel) state.queuedParcel.condition=Math.max(0,state.queuedParcel.condition-damage);
    }
  }
  if(!hit && velocity>8 && state.y<0.7) {
    for(const actor of actors) {
      const gap=Math.hypot(actor.x-state.x,actor.z-state.z)-actor.radius;
      if(gap>0.95&&gap<1.8&&!state.nearMisses[actor.id]) {
        event.bonuses.push(award(state,75,'NEAR MISS',true));
        state.nearMisses[actor.id]=8;
      }
    }
  }
  if (state.stage === 'delivery') {
    state.parcelElapsed += dt;
    if(state.queuedParcel) state.queuedParcel.parcelElapsed+=dt;
    if((!express||service.id!=='parcel')&&!(state.powers?.shield>0)) {
      for(const [cargo,parcel] of [[state,orderFor(state)],...(state.queuedParcel?[[state.queuedParcel,orderFor({...state,delivered:state.delivered+1})]]:[])]) {
        const spill=parcel.type==='coffee'?Math.max(0,lateral-17)*.16*protection
          :parcel.type==='passenger'?(Math.max(0,lateral-20)*.1+Math.max(0,-state.acceleration-25)*.025)*protection
          :parcel.type==='moving'?(Math.max(0,lateral-16)*.2+Math.max(0,-state.acceleration-22)*.04)*protection:0;
        cargo.condition=Math.max(0,cargo.condition-(parcel.decay*(1+state.level*0.15)+spill)*dt);
      }
    }
  }
  state.suspensionV += (-state.suspension * 90 - state.suspensionV * 10) * dt;
  state.suspension = Math.max(-0.15, Math.min(0.15, state.suspension + state.suspensionV * dt));
  if (Math.abs(state.y-after.height)<0.02 && !hit && !solids.some((box) => circleHitsBox(state.x,state.z,box,vehicle.radius)))
    state.lastSafe = { x: state.x, z: state.z };
  event.hit = damagingHit;
  event.actor = damagingHit && actorHit;
  event.bonuses.push(...updateMissions(state));
  trackSections(state,startZ,previousTime);
  return event;
}

export function step(state,input,dt,obstacles=[]) {
  dt=Math.max(0,Math.min(dt,0.05));
  const speed=Math.max(Math.hypot(state.vx,state.vz),(LEVELS[state.level].turbo+6)*vehicleFor(state.vehicle).turbo*(state.powers?.turbo>0?1.25:1));
  const count=Math.max(1,Math.ceil(speed*dt/0.3));
  const combined={hit:false,hopped:false,pad:false,ramp:false,landed:false,actor:false,expired:false,missedExit:false,bonuses:[]};
  for(let i=0;i<count;i++) {
    const result=advance(state,input,dt/count,obstacles);
    for(const key of ['hit','hopped','pad','ramp','landed','actor','expired','missedExit']) combined[key] ||= result[key];
    combined.bonuses.push(...result.bonuses);
  }
  return combined;
}

export function resultFor(state) {
  const average = state.scores.length ? Math.round(state.scores.reduce((a, b) => a + b, 0) / state.scores.length) : 0;
  const level = LEVELS[state.level];
  if(state.course) {
    const goals=state.missions.filter((goal)=>goal.done).length;
    const medal=state.phase!=='finished'||state.points===0?'none'
      :goals===3&&state.delivered>=(courseDuration(state.course)>90?5:2)&&average>=90?'gold':goals>=2?'silver':'bronze';
    return {average,medal,score:Math.max(0,Math.round(state.points))};
  }
  if(state.mode==='arcade') {
    const medal=state.phase!=='finished'||state.delivered===0?'none':state.delivered>=6&&average>=85?'gold':state.delivered>=3&&average>=60?'silver':'bronze';
    return {average,medal,score:Math.max(0,Math.round(state.points))};
  }
  const complete = state.delivered === STOPS.length;
  const medal = !complete ? 'none' : average >= 85 && state.elapsed <= level.gold ? 'gold'
    : average >= 60 && state.elapsed <= level.silver ? 'silver' : 'bronze';
  return { average, medal, score: Math.max(0, Math.round(state.points+average * 30 + Math.max(0, 360 - state.elapsed) * 10)) };
}

export function formatTime(seconds) {
  const total = Math.floor(seconds);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
