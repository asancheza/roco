import test from 'node:test';
import assert from 'node:assert/strict';
import {VEHICLES,vehicleFor,serviceFor} from '../src/fleet.js';
import {newGame,orderFor,targetFor,interact,step,baseSpeedFor,circleHitsBox,depotFor} from '../src/game.js';
import {LEVELS} from '../src/levels.js';
import {highwayHeight,highwayYaw,isHighway} from '../src/highway.js';
import {PROFILE_KEY,emptyProfile,readProfile,writeProfile,recordRun,recordsFor,ghostFor,saveGhost} from '../src/profile.js';

const idle={x:0,z:0};
function playing(vehicle,level=0,mode='route') {return {...newGame(level,'balanced',mode,vehicle),phase:'playing'};}
function drive(state,input,seconds) {
  for(let i=0;i<seconds*60;i++)step(state,{...idle,...input},1/60);
}
function visit(state,point) {
  Object.assign(state,{x:point.x,z:point.z,y:isHighway(state)?highwayHeight(point.z,state.level):0});
  return interact(state);
}
function storage() {
  const values=new Map();
  return {getItem:(key)=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
}

test('vehicles have measurable speed, response and collision resistance differences',()=>{
  assert.throws(()=>newGame(0,'balanced','route','missing'),/Unknown vehicle/);
  const car=playing('car'),bike=playing('bike'),truck=playing('truck');
  for(const state of [car,bike,truck]) {
    state.x=state.z=0;
    drive(state,{x:1},1);
  }
  assert.ok(car.x>truck.x*1.2);
  assert.ok(Math.hypot(car.vx,car.vz)>Math.hypot(bike.vx,bike.vz)*1.25);
  const agile=playing('bike'),heavy=playing('truck');
  for(const state of [agile,heavy]) {state.x=state.z=0;state.vz=8;step(state,{x:1,z:0},.05);}
  assert.ok(agile.vx>heavy.vx*1.5);
  const wall={minX:2,maxX:4,minZ:-5,maxZ:5,height:5};
  const plain=playing('car'),protectedCar=playing('offroad');
  for(const state of [plain,protectedCar]) {
    Object.assign(state,{stage:'delivery',x:2-vehicleFor(state.vehicle).radius-.02,z:0,vx:10});
    assert.equal(step(state,{x:1,z:0},.05,[wall]).hit,true);
    assert.equal(circleHitsBox(state.x,state.z,wall,vehicleFor(state.vehicle).radius),false);
  }
  assert.ok(protectedCar.condition>plain.condition);
});

test('all fleet services support urban pickups and exactly three free-route destinations',()=>{
  for(const vehicle of VEHICLES)for(let level=0;level<LEVELS.length;level++) {
    const state=playing(vehicle.id,level),service=serviceFor(state);
    const type=orderFor(state).type;
    if(service.id!=='parcel')assert.equal(type,service.id);
    for(let i=0;i<3;i++) {
      if(!isHighway(state)) {
        assert.match(targetFor(state).name,new RegExp(service.pickup));
        assert.equal(visit(state,depotFor(level)).type,'pickup');
      }
      assert.equal(visit(state,orderFor(state).stop).type,i===2?'finished':'delivered');
    }
    assert.equal(state.delivered,3);
    assert.equal(state.phase,'finished');
    assert.equal(state.timeLeft,90);
  }
});

test('passengers and furniture react to rough highway driving, while parcel cargo stays secured',()=>{
  const parcel=playing('roco',6,'arcade'),passenger=playing('car',6,'arcade'),moving=playing('truck',6,'arcade');
  for(const state of [parcel,passenger,moving]) {
    state.vz=-20;
    step(state,{x:1,z:0},.05);
  }
  assert.equal(parcel.condition,100);
  assert.ok(passenger.condition<100);
  assert.ok(moving.condition<100);
  const before=structuredClone(moving);
  moving.phase='paused';step(moving,{x:1,z:1,boost:true},.05);
  assert.deepEqual(moving,{...before,phase:'paused'});
});

test('every vehicle can earn Speed Flow and timed services without a depot return',()=>{
  for(const vehicle of VEHICLES) {
    const state=playing(vehicle.id,6,'arcade');
    for(let i=0;i<4*60;i++) {
      const yaw=highwayYaw(state.z,state.level);
      step(state,{x:-Math.sin(yaw),z:-Math.cos(yaw),boost:true},1/60);
    }
    assert.ok(state.flows>=1,`${vehicle.name} cannot earn Speed Flow`);
    assert.ok(baseSpeedFor(state)>0);
    const event=visit(state,orderFor(state).stop);
    assert.equal(event.type,'delivered');
    assert.equal(state.stage,'delivery');
    assert.ok(event.seconds>=10&&event.seconds<=25);
    assert.equal(state.delivered,1);
    assert.ok(state.timeEarned>=10);
  }
});

test('passengers and moving jobs cannot become double parcel orders and pay distinct fares',()=>{
  const points=[];
  for(const id of ['roco','car','truck']) {
    const state=playing(id,0,'arcade');
    Object.assign(state,{x:depotFor(0).x,z:depotFor(0).z});
    const pickup=interact(state,true);
    assert.equal(pickup.type,'pickup');
    assert.equal(Boolean(state.queuedParcel),id==='roco');
    state.deliveryBudget=0;
    points.push(visit(state,orderFor(state).stop).bonus.points);
  }
  assert.ok(points[2]>points[1]&&points[1]>points[0]);
});

test('fleet selection, per-vehicle mode records and ghosts survive reload without changing Roco records',()=>{
  const local=storage();
  let profile=emptyProfile();
  const legacy={...profile};delete legacy.vehicle;delete legacy.fleet;
  legacy.records[0]={score:2000,time:80,average:90,medal:'gold'};
  legacy.ghosts[6]=[[0,0,2,30,3.14],[.5,1,2,20,3.14]];
  writeProfile(local,legacy);
  profile=readProfile(local);
  assert.equal(profile.vehicle,'roco');
  assert.deepEqual(profile.records,legacy.records);
  assert.deepEqual(profile.ghosts,legacy.ghosts);
  const trace=[[0,0,1,30,3],[1,0,1,10,3]];
  for(const vehicle of VEHICLES.filter((item)=>item.id!=='roco')) {
    profile.vehicle=vehicle.id;
    const state={...playing(vehicle.id,6,'arcade'),phase:'finished',timeLeft:0,points:1234,elapsed:90};
    profile=recordRun(profile,state);
    saveGhost(profile,state,trace);
    assert.equal(recordsFor(profile,'arcade',vehicle.id)[6].score,1234);
    assert.equal(recordsFor(profile,'route',vehicle.id)[6],null);
    assert.deepEqual(ghostFor(profile,6,vehicle.id),trace);
  }
  writeProfile(local,profile);
  assert.deepEqual(readProfile(local),profile);
  assert.deepEqual(profile.records,legacy.records);
  assert.deepEqual(ghostFor(profile,6),legacy.ghosts[6]);
  assert.equal(profile.arcadeRecords[6],null);
  for(const partial of [{vehicle:'unknown'},{fleet:{bad:{}}},{fleet:{car:{records:[]}}}]) {
    local.setItem(PROFILE_KEY,JSON.stringify({...emptyProfile(),...partial}));
    assert.throws(()=>readProfile(local),/invalid format/);
  }
});
