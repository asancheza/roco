import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,chooseJob,jobOffers,canChooseJob,interact,step,orderFor} from '../src/game.js';
import {HIGHWAY_ROUTES,highwayFork,highwayX,highwayHeight,highwayYaw} from '../src/highway.js';
import {VEHICLES} from '../src/fleet.js';
import {emptyProfile,recordRun,writeProfile,readProfile,PROFILE_KEY} from '../src/profile.js';
import {masteryFor,equipCosmetic,masteryTitle,runAdvice} from '../src/mastery.js';

const playing=(vehicle='roco',level=6)=>({...newGame(level,'balanced','arcade',vehicle),phase:'playing'});
function deliver(state) {
  const stop=orderFor(state).stop;
  Object.assign(state,{x:stop.x,z:stop.z,y:highwayHeight(stop.z,state.level)});
  return interact(state);
}
test('live offers change the exit and reward risk without resetting elapsed time or cargo',()=>{
  const state=playing();
  assert.equal(jobOffers(state).length,2);
  assert.equal(state.highwayExit,0);
  state.parcelElapsed=7;state.condition=92;
  const near=jobOffers(state)[0],far=jobOffers(state)[1];
  assert.ok(far.distance>near.distance*2);
  assert.equal(chooseJob(state,'express'),true);
  assert.equal(state.highwayExit,1);
  assert.equal(state.parcelElapsed,7);assert.equal(state.condition,92);
  assert.equal(chooseJob(state,'local'),true);
  assert.equal(state.highwayExit,0);
  chooseJob(state,'express');
  state.z=near.stop.z+99;
  assert.equal(canChooseJob(state),false);
  assert.equal(chooseJob(state,'local'),false);
  const event=deliver(state);
  assert.equal(event.premium,800);
  assert.equal(state.contracts,1);
  assert.equal(state.highwayExit,2);assert.equal(state.offerExit,2);
  assert.equal(state.job,'local');assert.equal(state.condition,100);
  assert.equal(state.parcelElapsed,0);
  assert.ok(event.seconds>=10&&event.seconds<=25);
  const budget=state.deliveryBudget;
  chooseJob(state,'local');
  assert.equal(state.deliveryBudget,budget,'Selecting the current job must not alter its tip budget');
  chooseJob(state,'express');chooseJob(state,'local');
  assert.equal(state.deliveryBudget,budget,'Switching back must restore the original budget');
  state.phase='paused';
  assert.equal(chooseJob(state,'express'),false);
  assert.deepEqual(jobOffers({...state,mode:'route'}),[]);
});
test('rush deadlines and VIP care must be met, but failed contracts still complete the service',()=>{
  for(const [vehicle,good,bad] of [['roco',100,100],['car',95,94],['truck',95,94]]) {
    const success=playing(vehicle),failure=playing(vehicle);
    chooseJob(success,'express');chooseJob(failure,'express');
    success.condition=good;failure.condition=bad;
    if(vehicle==='roco')failure.parcelElapsed=jobOffers(failure)[1].budget+.01;
    assert.equal(deliver(success).premium,800);
    const event=deliver(failure);
    assert.equal(event.premium,0);
    assert.equal(failure.delivered,1);assert.ok(event.seconds>=10);
  }
});
test('every vehicle can follow a turbo fork on every highway with no new solid obstacles',()=>{
  for(const vehicle of VEHICLES)for(const level of Object.keys(HIGHWAY_ROUTES).map(Number)) {
    const state=playing(vehicle.id,level),bonuses=[];
    for(let tick=0;tick<1500&&state.z>-146;tick++) {
      const x=highwayFork(state.z-10,level).x-state.x;
      bonuses.push(...step(state,{x,z:-10,boost:true},1/60).bonuses);
    }
    assert.equal(state.forks,1,`${vehicle.id} / ${level}`);
    assert.equal(state.collisions,0);
    assert.ok(bonuses.some((bonus)=>bonus.label==='TURBO FORK'&&bonus.points>=300));
    assert.ok(state.boostTimer>0);
    const count=state.forks;
    state.z=-130;state.x=highwayFork(state.z,level).x;state.y=highwayHeight(state.z,level);
    for(let tick=0;tick<60;tick++)step(state,{x:0,z:-1},1/60);
    assert.equal(state.forks,count,'Backing up cannot farm the same fork');
  }
});
test('the main road is valid, clean corners reward accurate driving, and pause freezes style progress',()=>{
  const state=playing('roco',8);
  for(let tick=0;tick<15*60;tick++) {
    const target=highwayX(state.z-8,state.level),dx=target-state.x;
    step(state,{x:dx,z:-8,boost:true},1/60);
  }
  assert.ok(state.corners>0);assert.equal(state.forks,0);
  assert.equal(state.collisions,0);assert.ok(state.peakCombo>1);
  const paused={...state,phase:'paused'};
  const before=structuredClone(paused);
  step(paused,{x:1,z:-1,boost:true},.05);
  assert.deepEqual(paused,before);
  const airborne=playing('roco',8),z=-100,yaw=highwayYaw(z,8);
  assert.ok(Math.abs(highwayYaw(z-20,8)-highwayYaw(z+20,8))>.012);
  Object.assign(airborne,{x:highwayX(z,8),z,y:highwayHeight(z,8)+3,
    vx:-Math.sin(yaw)*30,vz:-Math.cos(yaw)*30,cornerTimer:2.99});
  step(airborne,{x:-Math.sin(yaw),z:-Math.cos(yaw),boost:true},1/60);
  assert.equal(airborne.corners,0,'Airborne driving cannot earn a clean corner');
  assert.equal(airborne.cornerTimer,0);
});
test('mastery unlocks cosmetics per vehicle, survives legacy migration and never changes driving stats',()=>{
  const values=new Map(),storage={getItem:(key)=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
  const old=emptyProfile();delete old.mastery;
  writeProfile(storage,old);
  let profile=readProfile(storage);
  assert.deepEqual(profile.mastery,{});
  const state={...playing('car'),phase:'finished',timeLeft:0,delivered:5,scores:[100,95,90,90,100],flows:3,forks:1,peakCombo:5};
  profile=recordRun(profile,state);
  assert.equal(masteryTitle(masteryFor(profile,'car')),'Flow master');
  assert.equal(masteryFor(profile,'roco').deliveries,0);
  for(const id of ['ocean','sunset','glow','alloy'])profile=equipCosmetic(profile,'car',id);
  assert.throws(()=>equipCosmetic(profile,'bike','ocean'),/locked/);
  const look=masteryFor(profile,'car');
  assert.equal(look.paint,'sunset');assert.equal(look.lights,true);assert.equal(look.wheels,true);
  writeProfile(storage,profile);
  assert.deepEqual(readProfile(storage),profile);
  const factory=playing('car'),custom={...playing('car'),cosmetics:look};
  for(let tick=0;tick<60;tick++)for(const run of [factory,custom])step(run,{x:-Math.sin(highwayYaw(run.z,run.level)),z:-1,boost:true},1/60);
  for(const key of ['x','z','vx','vz','battery','points'])assert.equal(factory[key],custom[key]);
  for(const malformed of [{car:{...look,paint:'unknown'}},{bike:{...masteryFor(profile,'bike'),lights:true}},{unknown:look}]) {
    storage.setItem(PROFILE_KEY,JSON.stringify({...profile,mastery:malformed}));
    assert.throws(()=>readProfile(storage),/invalid format/);
  }
  assert.match(runAdvice({...state,missedExits:1}),/exit lane earlier/);
  assert.match(runAdvice({...state,collisions:1}),/Keep your combo/);
  assert.match(runAdvice({...state,contracts:1,missedExits:0,collisions:0}),/Great contract work/);
  assert.match(runAdvice({...state,level:1}),/smooth pickups/);
  assert.match(runAdvice({...state,mode:'route',flows:0,forks:0}),/Try Time Attack/);
});
