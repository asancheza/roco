import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,step,interact,orderFor,baseSpeedFor,chooseJob,resetPosition} from '../src/game.js';
import {QUICK_COURSES,LONG_COURSE,courseDuration,courseDistrict,challengeURL,readChallengeLink} from '../src/courses.js';
import {HIGHWAY_ROUTES,highwayX,highwayHeight,highwayYaw,highwayFork,highwayCamera,highwayGuidance} from '../src/highway.js';
import {replayTimeAtZ,newReplay,captureReplay} from '../src/replay.js';
import {sectionResults} from '../src/sections.js';
import {emptyProfile,recordRun,readProfile,writeProfile} from '../src/profile.js';
import {equipStyle,masteryFor} from '../src/mastery.js';
import {autodriveInput,setAutodrive,canAutodrive} from '../src/autodrive.js';

function playing(course=QUICK_COURSES[0].id) {return {...newGame(0,'balanced','arcade','roco',course),phase:'playing'};}
function place(state,z,speed=baseSpeedFor(state)) {
  const yaw=highwayYaw(z,state.level,state.course);
  Object.assign(state,{z,x:highwayX(z,state.level,state.course),y:highwayHeight(z,state.level,state.course),vx:-Math.sin(yaw)*speed,vz:-Math.cos(yaw)*speed});
  return {x:-Math.sin(yaw),z:-Math.cos(yaw)};
}
test('technical cuts are shorter than the wide express road, with reachable graded rewards',()=>{
  for(const course of [...QUICK_COURSES,{id:LONG_COURSE}])for(let index=0;index<3;index++) {
    const state=playing(course.id),fork=highwayFork(-60-index*420,state.level,course.id);
    let road=0,cut=0;
    for(let i=1;i<=160;i++) {
      const a=fork.start-i+1,b=a-1;
      road+=Math.hypot(1,highwayX(b,state.level,course.id)-highwayX(a,state.level,course.id));
      cut+=Math.hypot(1,highwayFork(b,state.level,course.id).x-highwayFork(a,state.level,course.id).x);
    }
    assert.ok(cut<road,`${course.id} ${index}: cut ${cut}, main ${road}`);
    place(state,fork.start+2);
    for(let tick=0;tick<1400&&state.z>fork.end-1;tick++) {
      const ahead=highwayFork(state.z-7,state.level,course.id);
      step(state,{x:ahead.x-state.x,z:-7,boost:true},1/60);
    }
    assert.equal(state.collisions,0);assert.equal(state.forks,1,`${course.id} ${fork.grade}`);
  }
  const main=playing(),cut=playing();
  place(main,-60,0);place(cut,-60,0);cut.x=highwayFork(-60,cut.level,cut.course).x;
  const direction={x:0,z:-1,boost:true};
  step(main,direction,.05);step(cut,direction,.05);
  assert.equal(main.routeLane,'express');assert.equal(cut.routeLane,'cut');
  assert.ok(Math.hypot(main.vx,main.vz)>Math.hypot(cut.vx,cut.vz));
});
test('braking overrides turbo without draining battery or reversing, and legacy physics stay unchanged',()=>{
  const run=playing(),drive=place(run,-210,24),before=run.battery;
  for(let i=0;i<20;i++)step(run,{...drive,boost:true,brake:true},1/60);
  assert.equal(run.braking,true);assert.equal(run.boosting,false);
  assert.ok(Math.hypot(run.vx,run.vz)<3);assert.ok(run.battery>=before);assert.ok(run.vz<=0);
  const old=playing('night-flow-v1'),control=playing('night-flow-v1');
  place(old,-210,24);place(control,-210,24);
  step(old,{...drive,brake:true},.05);step(control,drive,.05);
  assert.equal(old.vx,control.vx);assert.equal(old.vz,control.vz);
  const recovery=playing();place(recovery,-350,15);
  step(recovery,{...drive,boost:true},.02);assert.ok(recovery.grip<1);
  step(recovery,drive,.02);assert.equal(recovery.grip,1);assert.ok(recovery.gripRecovery>0);
});
test('camera anticipates junctions and guidance prioritizes the green exit over other hints',()=>{
  const run=playing();place(run,-110,20);
  const camera=highwayCamera(run),mobile=highwayCamera(run,true);
  assert.ok(camera.back>23);assert.ok(camera.height>8.5);assert.ok(camera.lookZ<run.z-40);
  assert.ok(mobile.height>camera.height);assert.ok(camera.fov<=67);
  assert.equal(highwayGuidance(run).kind,'exit');
  place(run,-430);assert.equal(highwayGuidance(run).kind,'apex');
  run.highwayExit=1;assert.equal(highwayGuidance(run).kind,'apex','Early preparation must not obscure the immediate yellow apex');
  assert.ok(Number.isFinite(highwayCamera(run).lookX));
  run.boosting=true;
  assert.ok(highwayCamera(run,false,true).fov<highwayCamera(run).fov);
});
test('exit guidance prepares early, then explains the green lane and exact automatic-service zone',()=>{
  const run=playing(),stop=orderFor(run).stop;
  for(const [ahead,phase,word] of [[190,'prepare',/exit-side/],[70,'turn',/green lane/],[0,'service',/automatic/],[-20,'service',/ring/]]) {
    place(run,stop.z+ahead);
    const guide=highwayGuidance(run);
    assert.equal(guide.kind,'exit');assert.equal(guide.phase,phase);assert.match(guide.instruction,word);
    assert.equal(guide.x,stop.x);assert.equal(guide.z,stop.z);
  }
  place(run,stop.z-45);assert.notEqual(highwayGuidance(run).kind,'exit');
});
test('steering vehicles cannot strafe at rest, turn progressively at speed, and reverse without rotating the body',()=>{
  const run={...newGame(6,'balanced','route','car',null,0,'steering'),phase:'playing'};
  const start=structuredClone(run);
  for(let i=0;i<60;i++)step(run,{steer:1,throttle:0,x:1,z:0},1/60);
  assert.equal(run.x,start.x);assert.equal(run.z,start.z);assert.equal(run.heading,start.heading);
  for(let i=0;i<60;i++)step(run,{steer:0,throttle:1},1/60);
  assert.ok(run.z<start.z-8);assert.ok(Math.hypot(run.vx,run.vz)>10);
  const before=run.heading;
  for(let i=0;i<30;i++)step(run,{steer:1,throttle:1},1/60);
  assert.ok(run.heading<before-.1);assert.ok(run.heading>before-1);
  for(let i=0;i<80;i++)step(run,{steer:0,throttle:0,brake:true,boost:true},1/60);
  assert.equal(run.boosting,false);assert.ok(Math.hypot(run.vx,run.vz)<.1);
  const heading=run.heading;
  for(let i=0;i<100;i++)step(run,{steer:0,throttle:-1},1/60);
  assert.ok(run.vx*Math.sin(run.heading)+run.vz*Math.cos(run.heading)<-10);
  assert.ok(Math.abs(run.heading-heading)<.02,'Reverse must not turn the vehicle around');
  const reverse=run.heading;
  for(let i=0;i<30;i++)step(run,{steer:1,throttle:-1},1/60);
  assert.ok(run.heading>reverse+.1,'Reversing must invert the steering yaw');
  resetPosition(run);assert.equal(run.steering,0);
  for(const vehicle of ['roco','car']) {
    assert.deepEqual(newGame(0,'sport','arcade',vehicle,QUICK_COURSES[0].id,0,'steering'),
      newGame(0,'sport','arcade',vehicle,QUICK_COURSES[0].id),'Fixed courses retain their original handling');
  }
  assert.equal(newGame(0,'balanced','route','roco',null,0,'steering').handling,'arcade');
});
test('highway recovery returns to the current road without skipping distance, jobs or pickups',()=>{
  for(const course of [null,'night-flow-v1','night-flow-v2','power-ride-v1',LONG_COURSE]) {
    const run=course?playing(course):{...newGame(8,'balanced','arcade'),phase:'playing'};
    place(run,-95,20);
    run.x+=45;run.y+=4;run.vy=3;run.boostTimer=2;
    run.lastSafe={x:run.x,z:run.z};
    const before=structuredClone(run);
    resetPosition(run);
    assert.equal(run.x,highwayX(before.z,run.level,course));
    assert.equal(run.z,before.z);
    assert.equal(run.y,highwayHeight(run.z,run.level,course));
    assert.equal(run.heading,Math.PI+highwayYaw(run.z,run.level,course));
    assert.equal(run.vx,0);assert.equal(run.vz,0);assert.equal(run.vy,0);assert.equal(run.boostTimer,0);
    for(const key of ['elapsed','distance','points','highwayExit','delivered','powers'])assert.deepEqual(run[key],before[key]);
  }
});
test('section splits only record first forward crossings, preserve partials and compare ghost time at equal distance',()=>{
  const run=playing();place(run,-269,20);
  step(run,{x:0,z:-1},.05);step(run,{x:0,z:-1},.05);
  assert.equal(run.sections.completed.length,1);
  const row=run.sections.completed[0];assert.equal(row.index,0);assert.ok(row.duration>0);
  place(run,-268,0);step(run,{x:0,z:-1},.05);assert.equal(run.sections.completed.length,1);
  place(run,-271,0);step(run,{x:0,z:-1},.05);assert.equal(run.sections.completed.length,1);
  run.points+=400;
  assert.equal(sectionResults(run).at(-1).partial,true);
  assert.equal(sectionResults(run).at(-1).score,400);
  const paused=structuredClone(run);run.phase='paused';paused.phase='paused';
  step(run,{x:0,z:-1},.05);assert.deepEqual(run,paused);
  const trace=[[0,0,0,30,0],[2,0,0,10,0],[3,0,0,20,0],[5,0,0,-10,0]];
  assert.equal(replayTimeAtZ(trace,15),1.5);
  assert.equal(replayTimeAtZ(trace,0),4+1/3);
  assert.equal(replayTimeAtZ(trace,-20),null);assert.equal(replayTimeAtZ(null,0),null);
});
test('four-minute tour has distinct districts, fixed timing, bounded ghosts and independent persisted section records',()=>{
  const run=playing(LONG_COURSE);
  assert.equal(run.timeLeft,240);
  assert.deepEqual([20,-1250,-2450].map((z)=>courseDistrict(z,LONG_COURSE)),['Downtown','Harbor','Coast']);
  const stop=orderFor(run).stop;Object.assign(run,{x:stop.x,z:stop.z,y:highwayHeight(stop.z,run.level,run.course)});
  assert.equal(interact(run).seconds,0);assert.equal(run.timeLeft,240);
  const replay=newReplay(run);
  for(let tick=0;tick<4801&&run.phase==='playing';tick++){step(run,{x:0,z:0},.05);captureReplay(replay,run);}
  assert.equal(run.elapsed,240);assert.equal(run.phase,'finished');assert.ok(replay.samples.length<=300);
  let profile=emptyProfile();profile.challenges['night-flow-v1:0']={score:10,time:90,average:100,medal:'bronze',delivered:1,runs:1,ghost:null};
  profile=recordRun(profile,run);
  assert.equal(profile.challenges['night-flow-v1:0'].score,10);
  assert.equal(profile.challenges[`${LONG_COURSE}:0`].time,240);
  const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
  writeProfile(storage,profile);assert.deepEqual(readProfile(storage),profile);
  const link=challengeURL('https://example.com/play/',LONG_COURSE,2,100);
  assert.equal(courseDuration(readChallengeLink(new URL(link).search).course),240);
});
test('AI taxi autonomously serves highway passengers, manual takeover cannot recover record eligibility',()=>{
  for(const level of Object.keys(HIGHWAY_ROUTES).map(Number)) {
    const highway={...newGame(level,'balanced','arcade','robotaxi'),phase:'playing'};
    setAutodrive(highway,true);assert.equal(chooseJob(highway,'express'),true);
    for(let tick=0;tick<12000&&highway.delivered<3&&highway.phase==='playing';tick++){
      step(highway,autodriveInput(highway),1/60);interact(highway);
    }
    assert.equal(highway.delivered,3,`Autodrive Express service on highway ${level}`);
    assert.equal(highway.collisions,0);
  }
  const run={...newGame(6,'balanced','route','robotaxi'),phase:'playing'};
  assert.equal(canAutodrive(run),true);setAutodrive(run,true);
  for(let tick=0;tick<12000&&run.phase==='playing';tick++) {
    step(run,autodriveInput(run),1/60);
    interact(run);
  }
  assert.equal(run.delivered,3);assert.equal(run.phase,'finished');assert.equal(run.collisions,0);
  assert.equal(run.assisted,true);setAutodrive(run,false);assert.equal(run.assisted,true);
  assert.throws(()=>recordRun(emptyProfile(),run),/Assisted/);
  assert.throws(()=>setAutodrive(playing(),true),/only available/);
  assert.equal(canAutodrive(newGame(1,'balanced','route','robotaxi')),false);
  const cyber={...newGame(6,'balanced','route','cyber'),phase:'playing'};
  assert.equal(canAutodrive(cyber),false);
});
test('driver avatars and body liveries persist independently per vehicle without changing driving stats',()=>{
  let profile=emptyProfile();
  profile=equipStyle(profile,'car','avatar','courier');
  profile=equipStyle(profile,'car','livery','checker');
  assert.equal(masteryFor(profile,'car').avatar,'courier');assert.equal(masteryFor(profile,'car').livery,'checker');
  assert.equal(masteryFor(profile,'moto').avatar,'classic');
  const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
  writeProfile(storage,profile);assert.deepEqual(readProfile(storage),profile);
  assert.equal(baseSpeedFor(newGame(6,'balanced','arcade','car')),baseSpeedFor({...newGame(6,'balanced','arcade','car'),cosmetics:masteryFor(profile,'car')}));
  assert.throws(()=>equipStyle(profile,'car','avatar','bad'),/Unknown/);
  const bad=structuredClone(profile);bad.mastery.car.livery='bad';writeProfile(storage,bad);assert.throws(()=>readProfile(storage),/invalid format/);
});
