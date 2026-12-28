import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,step} from '../src/game.js';
import {POWER_COURSE,QUICK_COURSES,challengeURL,readChallengeLink} from '../src/courses.js';
import {newPowers,powerObjects,usePower,pulseTarget} from '../src/powers.js';
import {highwayX,highwayHeight,highwayYaw} from '../src/highway.js';
import {emptyProfile,recordRun,readProfile,writeProfile} from '../src/profile.js';
import {sectionResults} from '../src/sections.js';

const playing=(mix=0)=>({...newGame(0,'balanced','arcade','roco',POWER_COURSE,mix),phase:'playing'});
function place(state,z,x=highwayX(z,state.level,state.course)) {
  Object.assign(state,{z,x,y:highwayHeight(z,state.level,state.course),vx:0,vz:0});
}
test('surprise boxes equip one item, skip occupied slots and preserve activation on pause',()=>{
  const state=playing();place(state,-30);
  step(state,{x:0,z:0},.01);assert.equal(state.powers.item,'shield');assert.equal(state.powers.boxes,1);
  place(state,-165);step(state,{x:0,z:0},.01);
  assert.equal(state.powers.item,'shield');assert.equal(state.powers.boxes,1);
  assert.equal(usePower(state).id,'shield');assert.equal(state.powers.shield,8);
  step(state,{x:0,z:0},.01);assert.equal(state.powers.item,'pulse');
  state.phase='paused';const paused=structuredClone(state);
  assert.equal(usePower(state),null);step(state,{x:0,z:-1,boost:true},.05);assert.deepEqual(state,paused);
  assert.throws(()=>usePower({...newGame(),phase:'playing'}),/only available/);
  for(const [id,z] of [['turbo',-300],['magnet',-435]]) {
    const run=playing();place(run,z);step(run,{x:0,z:0},.01);
    assert.equal(run.powers.item,id);assert.equal(usePower(run).id,id);
  }
});
test('magnet attracts the other lanes, coins recharge battery and reverse driving cannot farm pickups',()=>{
  const normal=playing(),magnet=playing();
  normal.battery=magnet.battery=0;magnet.powers.magnet=8;
  for(const run of [normal,magnet]){place(run,-45);step(run,{x:0,z:0},.01);}
  assert.equal(normal.powers.coins,1);assert.equal(magnet.powers.coins,3);
  assert.ok(magnet.battery>=6);assert.equal(magnet.points,75);
  for(const run of [normal,magnet]) {
    const coins=run.powers.coins;place(run,-1600);step(run,{x:0,z:0},.01);
    const after=run.powers.coins;place(run,-45);step(run,{x:0,z:0},.01);
    assert.equal(run.powers.coins,after);assert.ok(after>=coins);
    assert.ok(run.powers.collected.length<=100);assert.ok(run.powers.taken.length<=8);
  }
});
test('super turbo is stronger without draining battery, and braking overrides it',()=>{
  const run=playing(),control=playing();place(run,-620);place(control,-620);
  run.powers.turbo=4;run.battery=control.battery=20;
  const yaw=highwayYaw(run.z,run.level,run.course),input={x:-Math.sin(yaw),z:-Math.cos(yaw)};
  for(let i=0;i<20;i++){step(run,input,.02);step(control,input,.02);}
  assert.ok(Math.hypot(run.vx,run.vz)>Math.hypot(control.vx,control.vz)*1.5);
  assert.ok(run.battery>=20);assert.ok(run.powers.turbo<4);
  for(let i=0;i<30;i++)step(run,{...input,brake:true,boost:true},.02);
  assert.equal(run.boosting,false);assert.ok(Math.hypot(run.vx,run.vz)<1);
});
test('a homing disc visibly travels, slows a moving drone and only awards its first hit',()=>{
  const run=playing();place(run,-60);run.powers.item='pulse';
  const initial=powerObjects(run).drones[0].z;
  usePower(run);assert.equal(run.powers.discs[0].target,0);assert.equal(run.powers.targets,0);
  for(let i=0;i<180;i++)step(run,{x:0,z:0},.01);
  assert.equal(run.powers.targets,1);assert.equal(run.powers.discs.length,0);assert.ok(run.points>=250);
  assert.equal(run.powers.lastHit.points,250);
  assert.ok(run.powers.lastHit.until>run.elapsed);
  const hit=structuredClone(run.powers.lastHit);
  run.phase='paused';step(run,{x:0,z:-1},.05);assert.deepEqual(run.powers.lastHit,hit);run.phase='playing';
  assert.equal(sectionResults(run).at(-1).skills,1);
  const drone=powerObjects(run).drones[0];assert.equal(drone.stunned,true);assert.ok(drone.z<initial);
  const before=drone.z;
  for(let i=0;i<100;i++)step(run,{x:0,z:0},.01);
  assert.ok(Math.abs(powerObjects(run).drones[0].z-before)<1);
  run.powers.item='pulse';usePower(run);assert.equal(run.powers.discs[0].target,null);
  for(let i=0;i<200;i++)step(run,{x:0,z:0},.01);
  assert.equal(run.powers.targets,1);assert.equal(run.powers.discs.length,0);
  assert.deepEqual(run.powers.lastHit,hit,'A repeat strike cannot display another reward');
});
test('pulse targeting ignores behind, distant, off-lane and already-hit rivals and matches the actual shot',()=>{
  const run=playing();place(run,-60);
  const rivals=[{id:1,x:run.x,z:run.z+1},{id:2,x:run.x,z:run.z-100},
    {id:3,x:run.x+24,z:run.z-5},{id:4,x:run.x,z:run.z-5,hit:true},
    {id:5,x:run.x,z:run.z-50},{id:6,x:run.x+10,z:run.z-20}];
  assert.equal(pulseTarget(run,rivals).id,6);
  assert.equal(pulseTarget(run,rivals.slice(0,4)),null);
  run.powers.item='pulse';
  const target=pulseTarget(run);usePower(run);
  assert.equal(run.powers.discs[0].target,target.id);
  place(run,30);run.powers.item='pulse';
  assert.equal(pulseTarget(run),null);usePower(run);
  assert.equal(run.powers.discs.at(-1).target,null);
});
test('an untracked disc can hit a drone it physically reaches, never an imaginary target',()=>{
  const run=playing();place(run,-90);
  const drone=powerObjects(run).drones[0];
  run.powers.discs.push({x:drone.x,z:drone.z+.1,life:1,target:null});
  step(run,{x:0,z:0},.01);
  assert.equal(run.powers.targets,1);assert.equal(run.powers.discs.length,0);
});
test('shield blocks a rival contact penalty and preserves the combo',()=>{
  const normal=playing(),shield=playing();
  for(const run of [normal,shield]) {
    run.elapsed=1;run.timeLeft=89;
    const drone=powerObjects(run).drones[0];place(run,drone.z,drone.x);
    run.vz=-12;run.combo=4;run.comboTimer=10;run.points=500;
  }
  shield.powers.shield=8;
  step(normal,{x:0,z:-1},.01);step(shield,{x:0,z:-1},.01);
  assert.equal(normal.collisions,1);assert.equal(normal.combo,1);assert.equal(normal.points,400);
  assert.equal(shield.collisions,0);assert.equal(shield.combo,4);assert.equal(shield.points,500);
});
test('powered course has deterministic boxes and its own fixed-time goals, links and persisted record bank',()=>{
  assert.equal(QUICK_COURSES.length,3);
  for(const mix of [0,1,2]) {
    const run=playing(mix);assert.deepEqual(powerObjects(run),powerObjects(playing(mix)));
    assert.notEqual(powerObjects(run).boxes[0].item,powerObjects(playing((mix+1)%3)).boxes[0].item);
    assert.deepEqual(run.missions.map((goal)=>goal.id),['coins','targets','deliveries']);
    const link=readChallengeLink(new URL(challengeURL('https://example.com/play/',POWER_COURSE,mix,500)).search);
    assert.deepEqual(link,{course:POWER_COURSE,mix,target:500});
  }
  const run=playing();run.powers.coins=12;run.powers.targets=2;run.delivered=2;
  step(run,{x:0,z:0},.01);assert.equal(run.missions.filter((goal)=>goal.done).length,3);
  for(let i=0;i<1801&&run.phase==='playing';i++)step(run,{x:0,z:0},.05);
  assert.equal(run.elapsed,90);
  const profile=emptyProfile();profile.challenges['night-flow-v2:0']={score:500,time:90,average:100,medal:'bronze',delivered:1,runs:1,ghost:null};
  const saved=recordRun(profile,run);
  assert.deepEqual(saved.records,profile.records);assert.deepEqual(saved.arcadeRecords,profile.arcadeRecords);
  assert.deepEqual(saved.challenges['night-flow-v2:0'],profile.challenges['night-flow-v2:0']);
  assert.ok(saved.challenges[`${POWER_COURSE}:0`].score>=1800);
  const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
  writeProfile(storage,saved);assert.deepEqual(readProfile(storage),saved);
  assert.equal(newGame(6,'balanced','arcade','roco').powers,undefined);
  assert.deepEqual(newPowers(),newPowers());
});
