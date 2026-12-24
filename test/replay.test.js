import test from 'node:test';
import assert from 'node:assert/strict';
import {newReplay,captureReplay,replayAt} from '../src/replay.js';

test('best-run ghost interpolates position and takes the short rotation across the angle seam',()=>{
  const samples=[[0,0,2,30,3],[2,4,4,10,-3]];
  const pose=replayAt(samples,1);
  assert.deepEqual({x:pose.x,y:pose.y,z:pose.z},{x:2,y:3,z:20});
  assert.ok(Math.abs(pose.heading-Math.PI)<.001);
  assert.equal(replayAt(samples,-1),null);
  assert.equal(replayAt(samples,3),null);
  assert.equal(replayAt(null,0),null);
});
test('long-run capture stays bounded, preserves the start and retains monotonic timestamps',()=>{
  const state={elapsed:0,x:0,y:0,z:30,heading:Math.PI};
  const replay=newReplay(state);
  for(let i=1;i<=20000;i++) {
    state.elapsed=i*.25;state.z=30-i;
    captureReplay(replay,state);
  }
  assert.ok(replay.samples.length<1200);
  assert.equal(replay.samples[0][0],0);
  assert.ok(replay.samples.at(-1)[0]>4990);
  assert.ok(replay.samples.every((sample,i)=>i===0||sample[0]>replay.samples[i-1][0]));
});
test('expanded fleet ghosts keep a smaller storage budget without dropping the beginning or end',()=>{
  const state={vehicle:'truck',elapsed:0,x:0,y:0,z:30,heading:Math.PI};
  const replay=newReplay(state);
  for(let i=1;i<=20000;i++) {
    state.elapsed=i*.25;state.z=30-i;
    captureReplay(replay,state);
  }
  assert.ok(replay.samples.length<300);
  assert.equal(replay.samples[0][0],0);
  assert.ok(replay.samples.at(-1)[0]>=state.elapsed-replay.interval);
  const pose=replayAt(replay.samples,4000);
  assert.ok(Math.abs(pose.z-(30-4000*4))<.001);
});
