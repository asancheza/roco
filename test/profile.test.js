import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame } from '../src/game.js';
import { PROFILE_KEY, emptyProfile, readProfile, writeProfile, recordRun,recordsFor,runRecord,ghostFor,saveGhost } from '../src/profile.js';
import {LEVELS} from '../src/levels.js';

function storage() {
  const data=new Map();
  return {getItem:(key)=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
}
function finished(level=0,elapsed=60,scores=[100,100,100]) {
  return {...newGame(level),phase:'finished',delivered:3,elapsed,scores};
}
test('completed cities unlock the next destination and preserve independent bests',()=>{
  let profile=recordRun(emptyProfile(),finished());
  const first=structuredClone(profile.records[0]);
  assert.equal(profile.unlocked,1);
  assert.equal(first.medal,'gold');
  profile=recordRun(profile,finished(0,200,[50,50,50]));
  assert.deepEqual(profile.records[0],first);
  profile=recordRun(profile,finished(1));
  assert.equal(profile.unlocked,2);
  profile=recordRun(profile,finished(2));
  assert.equal(profile.unlocked,3);
  for(let level=3;level<LEVELS.length;level++) profile=recordRun(profile,finished(level));
  assert.equal(profile.unlocked,LEVELS.length-1);
  assert.ok(profile.records.every(Boolean));
  assert.throws(()=>recordRun(profile,newGame()),/has not finished/);
});
test('three-city and published six-city saves migrate without losing equipment or either mode record',()=>{
  const local=storage();
  for(const length of [3,6]) {
    const old={version:1,unlocked:1,equipment:'sport',records:Array(length).fill(null)};
    old.records[0]={score:5000,time:80,average:90,medal:'gold'};
    if(length===6) {
      old.arcadeRecords=Array(6).fill(null);
      old.arcadeRecords[5]={score:2500,time:115,average:100,medal:'bronze',delivered:1};
    }
    local.setItem(PROFILE_KEY,JSON.stringify(old));
    const migrated=readProfile(local);
    assert.equal(migrated.records.length,LEVELS.length);
    assert.deepEqual(migrated.records[0],old.records[0]);
    assert.equal(migrated.equipment,'sport');
    assert.equal(migrated.unlocked,1);
    assert.equal(migrated.arcadeRecords.length,LEVELS.length);
    if(length===6)assert.deepEqual(migrated.arcadeRecords[5],old.arcadeRecords[5]);
    assert.ok(migrated.ghosts.every((ghost)=>ghost===null));
  }
});
test('records and chosen equipment survive persistence',()=>{
  const local=storage();
  assert.deepEqual(readProfile(local),emptyProfile());
  const profile={...recordRun(emptyProfile(),finished()),equipment:'sport'};
  writeProfile(local,profile);
  assert.deepEqual(readProfile(local),profile);
});
test('steering controls isolate records and ghosts, preserve classic saves and validate preferences',()=>{
  const local=storage();
  const classic={...newGame(6,'balanced','arcade','car'),phase:'finished',elapsed:90,timeLeft:0,points:1000,delivered:1,scores:[100]};
  let profile=recordRun(emptyProfile(),classic);
  const original=[[0,0,0,30,Math.PI],[1,0,0,20,Math.PI]];
  saveGhost(profile,classic,original);
  const old=structuredClone(profile);delete old.handling;delete old.graphics;delete old.steering;
  writeProfile(local,old);
  const migrated=readProfile(local);
  assert.equal(migrated.handling,'arcade');assert.equal(migrated.graphics,'auto');
  assert.deepEqual(migrated.fleet,profile.fleet);
  const steering={...classic,handling:'steering',points:2000};
  profile=recordRun(profile,steering);
  const trace=[[0,0,0,30,Math.PI],[1,2,0,20,Math.PI+.2]];
  saveGhost(profile,steering,trace);
  assert.equal(runRecord(profile,classic).score,1000);assert.equal(runRecord(profile,steering).score,2000);
  assert.equal(recordsFor(profile,'arcade','car','steering')[6].score,2000);
  assert.deepEqual(ghostFor(profile,6,'car'),original);
  assert.deepEqual(ghostFor(profile,6,'car',null,0,'steering'),trace);
  assert.deepEqual(profile.fleet,migrated.fleet);
  profile.handling='steering';profile.graphics='low';
  writeProfile(local,profile);assert.deepEqual(readProfile(local),profile);
  for(const invalid of [{handling:'unknown'},{graphics:'unknown'},{steering:[]},{steering:{car:{}}}]) {
    writeProfile(local,{...profile,...invalid});assert.throws(()=>readProfile(local),/invalid format/);
  }
});
test('invalid or unavailable storage surfaces an error instead of faking a saved profile',()=>{
  const local=storage();
  local.setItem(PROFILE_KEY,'{broken');
  assert.throws(()=>readProfile(local));
  for(const partial of [{unlocked:LEVELS.length},{equipment:'sport'},{records:[null]},{records:[{score:20,time:-2,average:90,medal:'gold'},null,null]}]) {
    local.setItem(PROFILE_KEY,JSON.stringify({...emptyProfile(),...partial}));
    assert.throws(()=>readProfile(local),/invalid format/);
  }
  assert.throws(()=>writeProfile({setItem(){throw new Error('Storage blocked');}},emptyProfile()),/blocked/);
});

test('ghost storage preserves traces and rejects invalid or unbounded samples',()=>{
  const local=storage(),profile=emptyProfile();
  profile.ghosts[6]=[[0,0,2,30,3.14],[.5,1,2,20,3.14]];
  writeProfile(local,profile);
  assert.deepEqual(readProfile(local).ghosts,profile.ghosts);
  for(const trace of [[[0,0,0,0,0],[0,1,1,1,1]],[[0,0,0,0,0],[1,1,1,'bad',1]],Array.from({length:1201},(_,i)=>[i,0,0,0,0])]) {
    profile.ghosts[6]=trace;
    writeProfile(local,profile);
    assert.throws(()=>readProfile(local),/invalid format/);
  }
});

test('arcade records stay separate, survive reload and only unlock equipment after three deliveries',()=>{
  const local=storage();
  let profile=recordRun(emptyProfile(),{...newGame(0,'balanced','arcade'),phase:'finished',timeLeft:0,elapsed:90});
  assert.equal(profile.unlocked,0);
  assert.equal(profile.arcadeRecords[0].score,0);
  assert.equal(profile.records[0],null);
  profile=recordRun(profile,{...newGame(0,'balanced','arcade'),phase:'finished',timeLeft:0,delivered:6,elapsed:180,points:4000,scores:[90,90,90,90,90,90]});
  assert.equal(profile.unlocked,1);
  assert.equal(profile.arcadeRecords[0].medal,'gold');
  assert.equal(profile.arcadeRecords[0].delivered,6);
  writeProfile(local,profile);
  assert.deepEqual(readProfile(local),profile);
  const legacy={...profile};
  delete legacy.arcadeRecords;
  writeProfile(local,legacy);
  assert.ok(readProfile(local).arcadeRecords.every((r)=>r===null));
  assert.throws(()=>recordRun(profile,{...newGame(0,'balanced','arcade'),phase:'finished'}),/has not finished/);
});
