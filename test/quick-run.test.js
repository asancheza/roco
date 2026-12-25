import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,step,interact,orderFor,baseSpeedFor,resultFor} from '../src/game.js';
import {highwayX,highwayYaw,highwayHeight,highwayFork} from '../src/highway.js';
import {COURSES,courseGoals,roadSection,challengeKey,challengeURL,readChallengeLink} from '../src/courses.js';
import {emptyProfile,recordRun,runRecord,ghostFor,saveGhost,readProfile,writeProfile} from '../src/profile.js';
import {newReplay,captureReplay} from '../src/replay.js';

const playing=(course=COURSES[0].id,mix=0)=>({...newGame(0,'sport','route','truck',course,mix),phase:'playing'});
function place(state,z,speed=baseSpeedFor(state)) {
  const yaw=highwayYaw(z,state.level,state.course);
  Object.assign(state,{x:highwayX(z,state.level,state.course),z,y:highwayHeight(z,state.level,state.course),
    vx:-Math.sin(yaw)*speed,vz:-Math.cos(yaw)*speed});
  return {x:-Math.sin(yaw),z:-Math.cos(yaw)};
}
test('quick courses lock the ride and equipment and end at 90 seconds despite deliveries and pause',()=>{
  for(const course of COURSES.filter((course)=>!course.advanced)) {
    const state=playing(course.id);
    assert.equal(state.level,course.level);assert.equal(state.vehicle,course.vehicle);
    assert.equal(state.equipment,'balanced');assert.equal(state.mode,'arcade');
    const stop=orderFor(state).stop;
    Object.assign(state,{x:stop.x,z:stop.z,y:highwayHeight(stop.z,state.level,state.course)});
    assert.equal(interact(state).seconds,0);
    assert.equal(state.timeLeft,90);assert.equal(state.timeEarned,0);
    state.phase='paused';const paused=structuredClone(state);
    step(state,{x:0,z:-1},.05);assert.deepEqual(state,paused);
    state.phase='playing';
    for(let i=0;i<1801&&state.phase==='playing';i++)step(state,{x:0,z:0},.05);
    assert.equal(state.phase,'finished');assert.equal(state.timeLeft,0);
    assert.equal(state.elapsed,90);
  }
  assert.throws(()=>playing('unknown'),/Unknown/);
  assert.throws(()=>playing(COURSES[0].id,3),/Unknown/);
});
test('lifting at a yellow apex and accelerating out earns each skill reward only once',()=>{
  const state=playing(),input=place(state,-450);
  const apex=step(state,input,.02);
  assert.equal(state.apexes,1);assert.equal(state.apexPending,1);
  assert.ok(apex.bonuses.some((bonus)=>bonus.label==='YELLOW APEX'));
  const exit=step(state,{...place(state,-520),boost:true},.02);
  assert.equal(state.momentum,1);assert.ok(exit.bonuses.some((bonus)=>bonus.label==='FAST EXIT'));
  step(state,place(state,-450),.02);
  assert.equal(state.apexes,1);assert.equal(state.apexPending,-1);
  for(const failure of ['turbo','air','wide','reverse']) {
    const run=playing(),drive=place(run,-450);
    if(failure==='air')run.y+=3;
    if(failure==='wide')run.x+=6;
    if(failure==='reverse'){run.vx*=-1;run.vz*=-1;drive.x*=-1;drive.z*=-1;}
    step(run,{...drive,boost:failure==='turbo'},.02);
    assert.equal(run.apexes,0,failure);
  }
});
test('quick roads have continuous varied sections, graded reachable forks and non-blocking shoulders',()=>{
  for(const course of COURSES.filter((course)=>!course.advanced)) {
    assert.equal(new Set(Array.from({length:6},(_,i)=>roadSection(20-i*300,course.id).kind)).size,6);
    for(let boundary=30;boundary>-1800;boundary-=300) {
      assert.ok(Math.abs(highwayX(boundary-.001,course.level,course.id)-highwayX(boundary+.001,course.level,course.id))<.01);
      assert.ok(Math.abs(highwayHeight(boundary-.001,course.level,course.id)-highwayHeight(boundary+.001,course.level,course.id))<.01);
    }
    const forks=[0,1,2].map((index)=>highwayFork(-60-index*420,course.level,course.id));
    assert.deepEqual(forks.map((fork)=>fork.width),[10,8,6]);
    assert.deepEqual(forks.map((fork)=>fork.reward),[300,400,550]);
    for(const fork of forks) {
      assert.equal(highwayFork(fork.start-.001,course.level,course.id).index,fork.index,'Each longer fork must start at its visible entry');
      const state=playing(course.id);
      place(state,fork.start+5);
      for(let tick=0;tick<1500&&state.z>fork.end-1;tick++) {
        const ahead=highwayFork(state.z-7,state.level,state.course);
        step(state,{x:ahead.x-state.x,z:-7,boost:true},1/60);
      }
      assert.equal(state.forks,1,`${course.id} / ${fork.grade}`);
      assert.equal(state.collisions,0);
    }
  }
  const road=playing(),shoulder=playing();
  const direction=place(road,-20);place(shoulder,-20);shoulder.x+=50;
  for(let i=0;i<30;i++)for(const state of [road,shoulder])step(state,{...direction,boost:true},1/60);
  assert.ok(Math.hypot(shoulder.vx,shoulder.vz)<Math.hypot(road.vx,road.vz));
  assert.equal(shoulder.collisions,0);
});
test('goal mixes vary, award only once and quick records and ghosts cannot overwrite classic banks',()=>{
  const goals=[0,1,2].map(courseGoals);
  assert.equal(new Set(goals.map((mix)=>mix.map((goal)=>goal.id).join())).size,3);
  for(const mix of goals)assert.equal(mix.reduce((sum,goal)=>sum+goal.reward,0),1800);
  const values=new Map(),storage={getItem:(key)=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
  const legacy=emptyProfile();delete legacy.challenges;delete legacy.quickRuns;
  legacy.arcadeRecords[6]={score:12345,time:120,average:100,medal:'silver',delivered:3};
  legacy.ghosts[6]=[[0,0,0,0,0],[1,1,0,-10,0]];
  writeProfile(storage,legacy);
  let profile=readProfile(storage),state=playing();
  const input=place(state,-20);
  state.flows=2;
  const first=step(state,input,.02);
  assert.equal(first.bonuses.filter((bonus)=>bonus.label==='GOAL COMPLETE').length,1);
  assert.equal(step(state,input,.02).bonuses.filter((bonus)=>bonus.label==='GOAL COMPLETE').length,0);
  const replay=newReplay(state);
  for(let i=1;i<=360;i++){state.elapsed=i/4;captureReplay(replay,state);}
  assert.ok(replay.samples.length<=300);
  Object.assign(state,{phase:'finished',elapsed:90,timeLeft:0,delivered:2,scores:[100,100]});
  profile=recordRun(profile,state);saveGhost(profile,state,replay.samples);
  assert.equal(profile.quickRuns,1);
  assert.deepEqual(profile.arcadeRecords,legacy.arcadeRecords);
  assert.deepEqual(profile.ghosts,legacy.ghosts);
  assert.equal(profile.unlocked,legacy.unlocked);
  assert.equal(runRecord(profile,state).score,resultFor(state).score);
  assert.deepEqual(ghostFor(profile,state.level,state.vehicle,state.course,state.mix),replay.samples);
  assert.equal(ghostFor(profile,state.level,state.vehicle,state.course,1),null);
  writeProfile(storage,profile);assert.deepEqual(readProfile(storage),profile);
  assert.equal(profile.challenges[challengeKey(state.course,state.mix)].time,90);
});
test('challenge links reproduce the exact course, mix and score, and reject malformed input',()=>{
  for(const course of COURSES)for(const mix of [0,1,2]) {
    const url=challengeURL('https://example.com/roco/play/?vehicle=truck#old',course.id,mix,0);
    assert.deepEqual(readChallengeLink(new URL(url).search),{course:course.id,mix,target:0});
    assert.equal(new URL(url).hash,'');assert.equal(new URL(url).searchParams.has('vehicle'),false);
  }
  for(const query of ['?challenge=unknown','?challenge=night-flow-v1&mix=3','?challenge=night-flow-v1&target=-1',
    '?challenge=night-flow-v1&target=1.5','?challenge=night-flow-v1&target=10000000'])assert.throws(()=>readChallengeLink(query));
  assert.equal(readChallengeLink('?city=tokyo'),null);
});
