import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {emptyProfile} from '../src/profile.js';
import {highwayX,highwayYaw,highwayStop,highwayFork,highwayHeight} from '../src/highway.js';
import {roadSection} from '../src/courses.js';

const base=(process.env.ROCO_URL||'http://127.0.0.1:5173').replace(/\/$/,'');
const browser=await chromium.launch({args:process.platform==='darwin'?['--use-angle=metal']:[]});
const context=await browser.newContext({viewport:{width:1440,height:960},locale:'es-ES'});
await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(base).origin});
const page=await context.newPage(),errors=[],held=new Set();
const legacy=emptyProfile();
delete legacy.challenges;delete legacy.quickRuns;
legacy.vehicle='truck';legacy.unlocked=1;legacy.equipment='sport';
legacy.arcadeRecords[6]={score:12345,time:120,average:100,medal:'silver',delivered:3};
legacy.ghosts[6]=[[0,0,0,0,0],[1,1,0,-10,0]];
await page.addInitScript((profile)=>{
  if(!localStorage.getItem('roco-progress-v1'))localStorage.setItem('roco-progress-v1',JSON.stringify(profile));
},legacy);
page.on('pageerror',(error)=>errors.push(error.message));
page.on('console',(message)=>{if(message.type()==='error')errors.push(message.text());});
const snapshot=()=>page.evaluate(()=>window.__roco.snapshot());
async function keys(next=[]) {
  for(const key of held)if(!next.includes(key)){await page.keyboard.up(key);held.delete(key);}
  for(const key of next)if(!held.has(key)){await page.keyboard.down(key);held.add(key);}
}
async function capture(name,asset=false) {
  if(process.env.ROCO_SCREENSHOTS) {
    await mkdir(process.env.ROCO_SCREENSHOTS,{recursive:true});
    await page.screenshot({path:`${process.env.ROCO_SCREENSHOTS}/${name}.png`});
  }
  if(asset&&process.env.ROCO_ASSETS)await page.screenshot({path:`${process.env.ROCO_ASSETS}/quick-run.png`});
}
async function followUntil(done,line=(state)=>({x:highwayX(state.z-7,state.level,state.course),z:state.z-7}),boost=()=>true) {
  for(let tick=0;tick<2000;tick++) {
    const state=await snapshot();
    if(done(state)){await keys();return state;}
    assert.equal(state.phase,'playing','The clock expired before the driving objective');
    const target=line(state),yaw=highwayYaw(state.z,state.level,state.course);
    const lateral=state.vx*Math.cos(yaw)-state.vz*Math.sin(yaw);
    const error=(target.x-state.x)*Math.cos(yaw)-(target.z-state.z)*Math.sin(yaw)-lateral*.18;
    await keys(['w',...(boost(state)?['Shift']:[]),...(error>.6?['d']:error<-.6?['a']:[])]);
    await page.waitForTimeout(60);
  }
  assert.fail('Driving objective was not reached');
}
async function serviceExit(index) {
  const initial=await snapshot(),stop=highwayStop(index,initial.level,initial.course);
  for(let tick=0;tick<800;tick++) {
    const state=await snapshot();
    if(state.delivered>index){await keys();return state;}
    assert.equal(state.phase,'playing');
    assert.equal(state.highwayExit,index,'The driver must not miss the planned exit');
    const error=stop.x-state.x,yaw=highwayYaw(state.z,state.level,state.course);
    const lateral=error*Math.cos(yaw)-(stop.z-state.z)*Math.sin(yaw);
    const steer=lateral>1?'d':lateral<-1?'a':null;
    const approach=state.z-stop.z;
    const forward=approach>65||Math.abs(lateral)<14;
    await keys([...(forward?['w']:[]),...(steer?[steer]:[])]);
    await page.waitForTimeout(60);
  }
  assert.fail('Automatic service was not reached');
}
try {
  await page.goto(`${base}/play/?challenge=night-flow-v1&mix=0`);
  await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  for(const [width,height] of [[1440,960],[768,960],[640,640],[601,640],[390,844],[390,667]]) {
    await page.setViewportSize({width,height});
    const layout=await page.evaluate(()=>{
      const intro=document.getElementById('intro').getBoundingClientRect();
      const header=document.querySelector('.topbar').getBoundingClientRect();
      return {top:intro.top,headerBottom:header.bottom,bottom:intro.bottom,height:innerHeight,overflow:document.documentElement.scrollWidth>innerWidth};
    });
    assert.ok(layout.top>=layout.headerBottom&&layout.bottom<=layout.height,`${width} / ${height}: ${JSON.stringify(layout)}`);
    assert.equal(layout.overflow,false);
  }
  await page.setViewportSize({width:1440,height:960});
  await page.locator('#quick-play').click();
  let state=await snapshot();
  assert.equal(state.course,'night-flow-v1');assert.equal(state.vehicle,'roco');
  assert.equal(state.equipment,'balanced');assert.equal(state.mix,0);
  assert.equal(await page.locator('#garage').isVisible(),false);
  assert.match(await page.locator('#record-chase').innerText(),/NEXT MILESTONE/);
  assert.equal(await page.locator('#job-board').evaluate((element)=>element.open),false);
  await page.locator('#job-summary').click();
  assert.match(await page.locator('#contract-status').innerText(),/Hold W/);
  await page.keyboard.press('2');assert.equal((await snapshot()).job,'express');
  await page.keyboard.press('1');
  state=await followUntil((s)=>s.z<-142,(s)=>({x:highwayFork(s.z-7,s.level,s.course).x,z:s.z-7}));
  assert.equal(state.forks,1,'Real keys must complete the wider warm-up fork');
  await capture('quick-warmup-fork');
  state=await serviceExit(0);
  assert.equal(state.delivered,1);assert.equal(state.timeEarned,0);
  assert.ok(Math.abs(state.timeLeft+state.elapsed-90)<1e-5);
  console.log('Direct entry, fixed ride, first actual fork and automatic service passed.');

  state=await followUntil((s)=>s.z<-555,undefined,(s)=>s.z>-390||s.apexes>0&&roadSection(s.z,s.course).progress>.76);
  assert.equal(state.apexes,1,'Lifting turbo must earn the centered yellow apex');
  assert.equal(state.momentum,1,'Accelerating out must earn the Fast Exit');
  await capture('quick-yellow-apex');
  state=await serviceExit(1);
  assert.equal(state.delivered,2);assert.equal(state.timeEarned,0);
  assert.equal(state.missions.filter((goal)=>goal.done).length,3);
  await followUntil((s)=>s.z<-730);
  await capture('quick-tunnel',true);
  await followUntil((s)=>s.z<-1040);
  state=await snapshot();
  assert.equal(roadSection(state.z,state.course).kind,'bridge');
  assert.ok(Math.abs(state.y-highwayHeight(state.z,state.level,state.course))<.05);
  await capture('quick-elevated-link');
  console.log('Actual yellow-apex/Fast Exit, second service, tunnel and elevated link passed.');
  await keys();await page.keyboard.press('Escape');
  const paused=await snapshot();await page.waitForTimeout(400);
  assert.equal((await snapshot()).elapsed,paused.elapsed);
  await page.locator('#resume').click();
  await followUntil((s)=>s.z<-1380);
  await capture('quick-coast');
  await keys();
  await page.waitForFunction(()=>window.__roco.snapshot().phase==='finished',null,{timeout:100000});
  state=await snapshot();
  assert.equal(state.elapsed,90);assert.equal(state.timeLeft,0);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'again');
  assert.equal(await page.locator('#final-time').innerText(),'01:30');
  assert.equal(await page.locator('#final-time-earned').innerText(),'3 / 3');
  assert.match(await page.locator('#medal-label').innerText(),/GOLD/);
  let profile=await page.evaluate(()=>window.__roco.profile());
  assert.deepEqual(profile.arcadeRecords,legacy.arcadeRecords);
  assert.deepEqual(profile.ghosts,legacy.ghosts);
  assert.equal(profile.vehicle,'truck');assert.equal(profile.equipment,'sport');
  assert.equal(profile.unlocked,1);assert.equal(profile.quickRuns,1);
  const record=profile.challenges['night-flow-v1:0'];
  assert.ok(record.score>0);assert.ok(record.ghost.length>=2&&record.ghost.length<=300);
  await page.locator('#share-run').click();
  await page.waitForFunction(()=>document.getElementById('share-status').textContent.includes('Link copied'));
  const link=await page.locator('#share-url').inputValue();
  assert.equal(new URL(link).searchParams.get('target'),String(state.points));
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),link);
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new DOMException('Denied by test','NotAllowedError');}}}));
  await page.locator('#share-run').click();
  await page.waitForFunction(()=>document.getElementById('share-status').textContent.includes('Automatic clipboard access is unavailable'));
  assert.equal(await page.locator('#share-url').inputValue(),link);
  await capture('quick-finish-and-share');
  await page.locator('#new-mix').click();
  state=await snapshot();
  assert.equal(state.course,'atlantic-line-v2');assert.equal(state.mix,1);assert.equal(state.vehicle,'moto');
  await keys(['w','Shift']);await page.waitForTimeout(600);await keys();
  assert.ok((await snapshot()).z<30);
  await page.keyboard.press('Escape');await page.locator('#restart').click();
  assert.equal((await snapshot()).course,'atlantic-line-v2');assert.equal((await snapshot()).mix,1);
  console.log('Real 90-second finish, isolated record/ghost, clipboard and manual fallback, new mix and exact restart passed.');

  await page.goto(link);
  await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
  assert.match(await page.locator('#quick-note').innerText(),/Beat/);
  await page.locator('#quick-play').click();
  state=await snapshot();
  assert.equal(state.course,'night-flow-v1');assert.equal(state.mix,0);assert.equal(state.vehicle,'roco');
  assert.match(await page.locator('#record-chase').innerText(),/YOUR FRIEND/);
  await page.keyboard.press('Escape');await page.locator('#pause-garage').click();
  await page.locator('#leave-shift').click();
  assert.equal(await page.locator('.course-card').count(),5);
  await page.locator('[data-course=\"skyline-shift-v2\"]').click();
  state=await snapshot();assert.equal(state.vehicle,'car');assert.equal(state.level,10);
  await keys(['w','Shift']);await page.waitForTimeout(600);await keys();
  assert.ok((await snapshot()).z<30);
  await page.reload();await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
  profile=await page.evaluate(()=>window.__roco.profile());
  assert.equal(profile.challenges['night-flow-v1:0'].score,record.score);
  await page.goto(`${base}/play/?challenge=missing`);
  await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
  assert.equal(await page.locator('#challenge-notice').isVisible(),true);
  assert.equal((await snapshot()).course,null);
  await page.goto(`${base}/play/?quick=1`);
  await page.waitForFunction(()=>window.__roco?.snapshot().phase==='playing');
  assert.equal((await snapshot()).mix,1,'New Quick play rotates the goal mix');
  for(const [width,height] of [[768,960],[601,640],[390,844],[390,667]]) {
    await page.setViewportSize({width,height});
    const overlaps=await page.evaluate(()=>{
      const board=document.getElementById('job-board').getBoundingClientRect();
      return [...document.querySelectorAll('.run-stats,.level-chip,.arcade-score,.turn-goals,.map-card,.objective-card,.bot-status,.touch-controls')]
        .filter((element)=>{const box=element.getBoundingClientRect();return board.left<box.right&&board.right>box.left&&board.top<box.bottom&&board.bottom>box.top;})
        .map((element)=>element.className);
    });
    assert.deepEqual(overlaps,[],`${width} / ${height}`);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
  await page.locator('#job-summary').click();await page.locator('#job-1').click();assert.equal((await snapshot()).job,'express');
  const button=await page.locator('[data-key=\"KeyW\"]').boundingBox();
  await page.mouse.move(button.x+button.width/2,button.y+button.height/2);
  await page.mouse.down();await page.waitForTimeout(400);await page.mouse.up();
  assert.ok((await snapshot()).z<30);
  await capture('quick-mobile-play');
  assert.deepEqual(errors,[]);
  console.log('Friend link, all three fixed rides, persistence, invalid-link notice, rotating goals and responsive touch play passed.');
}catch(error) {
  console.error('Quick run state:',await snapshot().catch(()=>null));
  await capture('quick-failure');
  throw error;
}finally{await browser.close();}
