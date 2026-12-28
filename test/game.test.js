import test from 'node:test';
import assert from 'node:assert/strict';
import { DEPOT, STOPS, depotFor, newGame, orderFor, interact, step, resetPosition, resultFor, circleHitsBox } from '../src/game.js';
import { LEVELS, RAMPS, hazardBoxes, actorsAt, rampAt } from '../src/levels.js';
import {highwayX,highwayYaw,highwayStop,highwayHeight,HIGHWAY_ROUTES,isHighway} from '../src/highway.js';

const idle = { x: 0, z: 0, boost: false, hop: false };
const wall = { minX: 2, maxX: 4, minZ: -5, maxZ: 5, height: 5 };
function playing() { return { ...newGame(), phase: 'playing', x: 0, z: 0 }; }
function drive(state, input, seconds, boxes = []) {
  for (let i = 0; i < Math.round(seconds * 60); i++) step(state, { ...idle, ...input }, 1 / 60, boxes);
}
function visit(state, point) { Object.assign(state, { x: point.x, z: point.z, y: isHighway(state)?highwayHeight(point.z,state.level):0 }); return interact(state); }

test('requires a nearby pickup before each delivery and completes exactly three', () => {
  const state = playing();
  assert.equal(interact(state), null);
  assert.equal(visit(state, STOPS[0]), null);
  for (let i = 0; i < 3; i++) {
    assert.equal(visit(state, DEPOT).type, 'pickup');
    assert.equal(state.condition, 100);
    state.condition = 100 - i * 10;
    assert.equal(visit(state, STOPS[(i + 1) % 3]), null);
    assert.equal(visit(state, STOPS[i]).type, i === 2 ? 'finished' : 'delivered');
  }
  assert.equal(state.phase, 'finished');
  assert.equal(state.delivered, 3);
  assert.deepEqual(state.scores, [100, 90, 80]);
  assert.equal(interact(state), null);
  assert.equal(resultFor(state).average, 90);
});

test('normalized diagonal movement is not faster than straight movement', () => {
  const straight = playing(), diagonal = playing();
  drive(straight, { x: 1 }, 1);
  drive(diagonal, { x: 1, z: 1 }, 1);
  assert.ok(Math.abs(straight.x - Math.hypot(diagonal.x, diagonal.z)) < 0.001);
});

test('solid buildings block the bot, including while jumping, and damage cargo', () => {
  const state = playing();
  state.stage = 'delivery';
  drive(state, { x: 1, hop: true }, 1, [wall]);
  assert.ok(state.x < 2 - 0.7);
  assert.ok(state.condition < 100);
  assert.ok(state.condition >= 88);
  assert.ok(!circleHitsBox(state.x, state.z, wall));
});

test('a hop clears low obstacles and requires a new button press to jump again', () => {
  const state = playing();
  const curb = { ...wall, minX: 0.9, maxX: 1.2, height: 0.3 };
  drive(state, { x: 1, hop: true }, 0.5, [curb]);
  assert.ok(state.x > 1.3);
  drive(state, { hop: true }, 0.5);
  assert.equal(state.y, 0);
  assert.equal(step(state, { ...idle, hop: true }, 1 / 60).hopped, false);
  step(state, idle, 1 / 60);
  assert.equal(step(state, { ...idle, hop: true }, 1 / 60).hopped, true);
});

test('turbo uses battery, idle recharges it, and both are bounded', () => {
  const boosted = playing(), normal = playing();
  drive(boosted, { x: 1, boost: true }, 1);
  drive(normal, { x: 1 }, 1);
  assert.ok(boosted.x > normal.x);
  assert.ok(boosted.battery < 100);
  drive(boosted, {}, 10);
  assert.equal(boosted.battery, 100);
  drive(boosted, { x: 1, boost: true }, 10);
  assert.ok(boosted.battery >= 0);
});

test('pause freezes simulation and interaction; reset removes residual motion', () => {
  const state = playing();
  drive(state, { z: 1 }, 0.5);
  state.phase = 'paused';
  const before = structuredClone(state);
  step(state, { ...idle, x: 1, hop: true }, 1);
  assert.deepEqual(state, before);
  assert.equal(visit(state, DEPOT), null);
  resetPosition(state);
  assert.deepEqual({ x: state.x, z: state.z }, state.lastSafe);
  assert.equal(state.vx, 0);
  assert.equal(state.vz, 0);
});

test('long frame gaps cannot tunnel through a wall or advance time by seconds', () => {
  const state = playing();
  state.vx = 11;
  state.x = 1;
  step(state, { ...idle, x: 1 }, 5, [wall]);
  assert.ok(state.x < 1.3);
  assert.equal(state.elapsed, 0.05);
});

test('the fastest equipment cannot tunnel through a thin wall at a full physics tick',()=>{
  const state={...newGame(5,'sport'),phase:'playing',x:0,z:60,vx:36};
  const thinWall={minX:0.8,maxX:0.85,minZ:55,maxZ:65,height:5};
  step(state,{...idle,x:1,boost:true},0.05,[thinWall]);
  assert.ok(state.x<=0.08);
  assert.ok(!circleHitsBox(state.x,state.z,thinWall));
});

test('each city changes routes, obstacles and speed, with three distinct parcel mechanics', () => {
  for(let level=0;level<LEVELS.length;level++) {
    const state=newGame(level);
    state.phase='playing';
    const types=[];
    for(let i=0;i<3;i++) {
      const parcel=orderFor(state);
      types.push(parcel.type);
      if(!isHighway(state)) assert.equal(visit(state,depotFor(level)).parcel.type,parcel.type);
      assert.equal(visit(state,parcel.stop).type,i===2?'finished':'delivered');
    }
    assert.equal(new Set(types).size,3);
    assert.equal(state.phase,'finished');
  }
  const first=playing(),last={...newGame(2),phase:'playing',x:0,z:0};
  drive(first,{x:1},0.5);
  drive(last,{x:1},0.5);
  assert.ok(last.x>first.x);
  assert.ok(LEVELS[2].hazards.length>LEVELS[0].hazards.length);
  assert.notDeepEqual(LEVELS[0].orders,LEVELS[1].orders);
});

test('ice melts, pizza cools more slowly, coffee spills on hard turns', () => {
  const ice={...playing(),delivered:2,stage:'delivery',x:-12,z:8};
  const pizza={...playing(),delivered:1,stage:'delivery',x:-12,z:8};
  const coffee={...playing(),stage:'delivery',x:-12,z:8};
  drive(ice,{},5);drive(pizza,{},5);drive(coffee,{},5);
  assert.ok(ice.condition<pizza.condition);
  assert.equal(coffee.condition,100);
  coffee.vx=10;
  step(coffee,{...idle,z:1},0.05);
  assert.ok(coffee.condition<100);
  const protectedCoffee={...newGame(0,'suspension'),phase:'playing',stage:'delivery',x:-12,z:8,vx:10};
  step(protectedCoffee,{...idle,z:1},0.05);
  assert.ok(protectedCoffee.condition>coffee.condition);
});

test('turbo pads grant a temporary faster boost without draining battery and cannot retrigger immediately', () => {
  const state={...playing(),x:0,z:17,battery:30};
  const event=step(state,{...idle,z:1},0.05);
  assert.equal(event.pad,true);
  assert.equal(state.boosts,1);
  assert.ok(state.battery>60);
  assert.ok(state.boostTimer>2);
  assert.equal(step(state,idle,0.05).pad,false);
  state.x=-12;state.z=8;
  drive(state,{},3);
  assert.equal(state.boostTimer,0);
  state.x=0;state.z=17;
  assert.equal(step(state,idle,0.05).pad,false);
  state.x=-12;state.z=8;drive(state,{},10);
  state.x=0;state.z=17;
  assert.equal(step(state,idle,0.05).pad,true);
});

test('equipment gives measurable speed, battery capacity and impact protection', () => {
  const standard=playing(),sport={...newGame(0,'sport'),phase:'playing',x:0,z:0};
  drive(standard,{x:1},0.5);drive(sport,{x:1},0.5);
  assert.ok(sport.x>standard.x*1.15);
  assert.equal(newGame(0,'battery').capacity,160);
  const plain={...playing(),stage:'delivery'};
  const protectedBot={...newGame(0,'suspension'),phase:'playing',stage:'delivery',x:0,z:0};
  drive(plain,{x:1},0.5,[wall]);drive(protectedBot,{x:1},0.5,[wall]);
  assert.ok(protectedBot.condition>plain.condition);
});

test('ramps have an ascending surface and launch the robot over a high barrier', () => {
  const ramp=RAMPS[0];
  assert.ok(rampAt(ramp.x,ramp.z+1).height>rampAt(ramp.x,ramp.z-1).height);
  const state={...playing(),x:ramp.x,z:ramp.z-ramp.length/2-1};
  let launched=false;
  for(let i=0;i<120;i++) {
    const event=step(state,{...idle,z:1,boost:true},1/60);
    if(event.ramp) launched=true;
  }
  assert.equal(launched,true);
  assert.ok(state.z>-3,'The park barrier should be behind the robot');
  assert.ok(state.jumps>=1);
});

test('landing on a low obstacle does not imprison the robot in its collider', () => {
  const state={...playing(),x:3,z:0,y:0.8,vy:-2};
  const crate={...wall,height:0.65};
  step(state,idle,0.05,[crate]);
  step(state,idle,0.05,[crate]);
  assert.equal(state.y,0.65);
  drive(state,{x:1},0.5,[crate]);
  assert.ok(state.x>4.7);
});

test('moving neighbors are deterministic, level-dependent and react as soft obstacles', () => {
  assert.equal(actorsAt(0,0).length,3);
  assert.equal(actorsAt(2,0).length,7);
  assert.notDeepEqual(actorsAt(0,0),actorsAt(0,1));
  assert.deepEqual(actorsAt(1,4),actorsAt(1,4));
  const person=actorsAt(0,0)[0];
  const state={...playing(),x:person.x,z:person.z-1.3,vz:6};
  const event=step(state,{...idle,z:1},0.05);
  assert.equal(event.actor,true);
  assert.ok(state.surprised>0.7);
});

test('all destination spawns, pickups and deliveries are outside solid buildings',()=>{
  for(let level=0;level<LEVELS.length;level++) {
    const state=newGame(level);
    const points=[state,depotFor(level),...LEVELS[level].orders.map((order,index)=>orderFor({...state,delivered:index}).stop)];
    for(const point of points)
      assert.ok(!hazardBoxes(level).some((box)=>circleHitsBox(point.x,point.z,box)),`${LEVELS[level].name} has a blocked spawn or delivery at ${point.x}, ${point.z}`);
  }
});

test('world highways keep the robot on elevated curves and support three direct deliveries',()=>{
  for(const key of Object.keys(HIGHWAY_ROUTES)) {
    const level=Number(key);
    if(level===5)continue;
    const state={...newGame(level),phase:'playing'};
    assert.equal(state.stage,'delivery');
    let minY=state.y,maxY=state.y;
    for(let i=0;i<1200;i++) {
      const yaw=highwayYaw(state.z,level);
      step(state,{...idle,x:-Math.sin(yaw),z:-Math.cos(yaw),boost:true},1/60);
      minY=Math.min(minY,state.y);maxY=Math.max(maxY,state.y);
      assert.ok(Math.abs(state.y-highwayHeight(state.z,level))<.001);
    }
    assert.ok(state.z<-300,`Continuous driving failed in ${LEVELS[level].name}`);
    assert.equal(state.collisions,0);
    if(level!==10)assert.ok(maxY-minY>.5,'Elevated road must actually rise and fall');
    for(let delivery=0;delivery<3;delivery++) {
      const stop=orderFor(state).stop;
      Object.assign(state,{x:stop.x,z:stop.z,y:highwayHeight(stop.z,level)+1});
      assert.equal(interact(state),null,'Cannot deliver while jumping above a bridge');
      state.y=highwayHeight(stop.z,level)-1;
      assert.equal(interact(state),null,'Cannot deliver from below the bridge');
      state.y=highwayHeight(stop.z,level);
      assert.equal(interact(state).type,delivery===2?'finished':'delivered');
      assert.equal(state.stage,'delivery');
    }
    assert.equal(state.phase,'finished');
    state.lastSafe={x:highwayX(-300,level),z:-300};
    resetPosition(state);
    assert.equal(state.y,highwayHeight(state.z,level));
  }
});

test('Speed Flow rewards forward fast driving, completes goals once and freezes on pause',()=>{
  const state={...newGame(6,'balanced','arcade'),phase:'playing',timeLeft:300};
  for(let i=0;i<2400;i++) {
    const yaw=highwayYaw(state.z,state.level);
    step(state,{...idle,x:-Math.sin(yaw),z:-Math.cos(yaw),boost:true},1/60);
  }
  assert.ok(state.flows>=3);
  assert.equal(state.missions.find((goal)=>goal.id==='flow').done,true);
  assert.equal(state.combo,5);
  assert.ok(state.points>600);
  const before=structuredClone(state);
  state.phase='paused';
  drive(state,{z:-1,boost:true},10);
  assert.equal(state.points,before.points);
  assert.equal(state.distance,before.distance);
  assert.equal(state.flowTimer,before.flowTimer);
  state.phase='playing';
  state.vx=state.vz=0;
  drive(state,{},10);
  assert.equal(state.points,before.points,'Completed goal must not award twice or reward idle play');
  const backwards={...newGame(6,'sport','arcade'),phase:'playing'};
  drive(backwards,{z:1,boost:true},1.5);
  assert.equal(backwards.flows,0);
});

test('highway delivery streaks reset on a missed exit and goals grant one-time rewards',()=>{
  const state={...newGame(8,'balanced','arcade'),phase:'playing'};
  for(let i=0;i<3;i++)visit(state,orderFor(state).stop);
  assert.equal(state.missions.find((goal)=>goal.id==='deliveries').done,true);
  assert.equal(state.deliveryStreak,3);
  assert.equal(state.cleanDeliveries,3);
  Object.assign(state,{z:highwayStop(state.highwayExit,8).z-91,x:highwayX(highwayStop(state.highwayExit,8).z-91,8)});
  assert.equal(step(state,idle,1/60).missedExit,true);
  assert.equal(state.deliveryStreak,0);
});

test('arcade fares reward fast delivery, keep combos and drop them on collision',()=>{
  const fast=playing(),slow=playing();
  visit(fast,DEPOT);visit(slow,DEPOT);
  slow.parcelElapsed=slow.deliveryBudget+5;
  const first=visit(fast,orderFor(fast).stop),late=visit(slow,orderFor(slow).stop);
  assert.ok(first.bonus.points>late.bonus.points);
  assert.equal(fast.combo,2);
  const before=fast.points;
  Object.assign(fast,{x:0,z:0,vx:10});
  drive(fast,{x:1},0.3,[wall]);
  assert.equal(fast.combo,1);
  assert.ok(fast.points<before);
});

test('medals require completing the level and meeting both care and time thresholds', () => {
  const state=playing();
  assert.equal(resultFor(state).medal,'none');
  Object.assign(state,{phase:'finished',delivered:3,scores:[90,90,90],elapsed:LEVELS[0].gold});
  assert.equal(resultFor(state).medal,'gold');
  state.elapsed+=0.1;
  assert.equal(resultFor(state).medal,'silver');
  state.scores=[59,59,59];
  assert.equal(resultFor(state).medal,'bronze');
});

test('arcade clock counts down only while playing and expires exactly once',()=>{
  const state={...newGame(1,'balanced','arcade'),phase:'playing'};
  drive(state,{},3);
  assert.ok(Math.abs(state.timeLeft-87)<1e-8);
  state.phase='paused';
  const before=structuredClone(state);
  drive(state,{},1);
  assert.deepEqual(state,before);
  state.phase='playing';
  state.timeLeft=0.02;
  assert.equal(step(state,idle,0.05).expired,true);
  assert.equal(state.timeLeft,0);
  assert.equal(state.phase,'finished');
  assert.equal(step(state,idle,0.05).expired,false);
  assert.equal(interact(state),null);
  assert.equal(resultFor(state).score,0);
});

test('arcade deliveries add 10–25 seconds and continue beyond three deliveries',()=>{
  const state={...newGame(1,'balanced','arcade'),phase:'playing',timeLeft:5};
  for(let i=0;i<7;i++) {
    visit(state,depotFor(1));
    const time=state.timeLeft;
    const event=visit(state,orderFor(state).stop);
    assert.ok(event.seconds>=10&&event.seconds<=25);
    assert.equal(state.timeLeft,time+event.seconds);
    assert.equal(state.phase,'playing');
    assert.equal(state.delivered,i+1);
  }
  assert.equal(state.timeEarned,state.timeLeft-5);
  assert.throws(()=>newGame(0,'balanced','other'),/Unknown mode/);
});

test('double orders carry both parcels and preserve the second parcel condition and elapsed time',()=>{
  const state={...newGame(1,'balanced','arcade'),phase:'playing',...depotFor(1)};
  assert.equal(interact(state,true).type,'pickup');
  assert.ok(state.queuedParcel);
  drive(state,{},4);
  state.vx=10;
  step(state,{...idle,z:1},0.05);
  const queued=structuredClone(state.queuedParcel);
  assert.ok(queued.condition<100,'The queued coffee also spills when turning');
  assert.ok(queued.parcelElapsed>4);
  const event=visit(state,orderFor(state).stop);
  assert.equal(event.nextDelivery,true);
  assert.equal(state.stage,'delivery');
  assert.equal(state.queuedParcel,null);
  assert.equal(state.condition,queued.condition);
  assert.equal(state.parcelElapsed,queued.parcelElapsed);
  assert.equal(orderFor(state).type,'coffee');
  visit(state,orderFor(state).stop);
  assert.equal(state.delivered,2);
  assert.equal(state.stage,'pickup');
  const route={...playing(),...DEPOT};
  interact(route,true);
  assert.equal(route.queuedParcel,null,'The original route remains single-order');
});

test('Miami Express has a clear motorway, secured cargo and direct dispatch to the next exit',()=>{
  const state={...newGame(5,'balanced','arcade'),phase:'playing'};
  assert.ok(orderFor(state).stop.name.startsWith('Exit'));
  for(let i=0;i<2400;i++) {
    const yaw=highwayYaw(state.z);
    step(state,{...idle,x:-Math.sin(yaw),z:-Math.cos(yaw),boost:true},1/60);
  }
  assert.ok(state.z<-500,'The highway must continue far beyond the old square map');
  assert.ok(Math.abs(state.x-highwayX(state.z))<1);
  assert.equal(state.collisions,0);
  assert.equal(state.condition,100);
  assert.deepEqual(hazardBoxes(5,'arcade'),[]);
  assert.ok(hazardBoxes(5,'route').some((box)=>box.kind==='barrier'));
  assert.ok(state.highwayExit>0,'Missing an exit must let the driver continue, not turn back');
  const index=state.highwayExit;
  const event=visit(state,orderFor(state).stop);
  assert.equal(event.express,true);
  assert.equal(state.stage,'delivery');
  assert.equal(state.delivered,1);
  assert.deepEqual(orderFor(state).stop.x,highwayStop(index+1).x);
  assert.equal(orderFor(state).stop.z,highwayStop(index+1).z);
});
