import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {emptyProfile} from '../src/profile.js';
import {highwayFork,highwayYaw,highwayX,highwayStop} from '../src/highway.js';

const base=(process.env.ROCO_URL||'http://127.0.0.1:5173').replace(/\/$/,'');
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1440,height:960}});
const legacy=emptyProfile();
delete legacy.mastery;
legacy.records[1]={score:5000,time:80,average:90,medal:'gold'};
legacy.arcadeRecords[6]={score:1000,time:90,average:100,medal:'bronze',delivered:1};
await page.addInitScript((profile)=>{
  if(!localStorage.getItem('roco-progress-v1'))localStorage.setItem('roco-progress-v1',JSON.stringify(profile));
  const connect=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(destination,...args) {
    const result=connect.call(this,destination,...args);
    if(destination instanceof AudioDestinationNode&&!window.__soundProbe) {
      const analyser=this.context.createAnalyser();
      analyser.fftSize=2048;
      connect.call(this,analyser);
      window.__soundProbe=analyser;
    }
    return result;
  };
},legacy);
const errors=[],held=new Set();
page.on('pageerror',(error)=>errors.push(error.message));
page.on('console',(message)=>{if(message.type()==='error')errors.push(message.text());});
const snapshot=()=>page.evaluate(()=>window.__roco.snapshot());
async function keys(next=[]) {
  for(const key of held)if(!next.includes(key)){await page.keyboard.up(key);held.delete(key);}
  for(const key of next)if(!held.has(key)){await page.keyboard.down(key);held.add(key);}
}
async function capture(name) {
  if(!process.env.ROCO_SCREENSHOTS)return;
  await mkdir(process.env.ROCO_SCREENSHOTS,{recursive:true});
  await page.screenshot({path:`${process.env.ROCO_SCREENSHOTS}/${name}.png`});
}
async function soundLevel() {
  return page.evaluate(()=>{
    const samples=new Float32Array(2048);
    window.__soundProbe.getFloatTimeDomainData(samples);
    return Math.sqrt(samples.reduce((sum,n)=>sum+n*n,0)/samples.length);
  });
}
async function driveToExit(number) {
  const target=highwayStop(number,6);
  for(let tick=0;tick<800;tick++) {
    const state=await snapshot();
    if(state.highwayExit>number){await keys();return state;}
    assert.equal(state.phase,'playing','The clock expired before the service exit');
    const progress=Math.max(0,Math.min(1,(target.z+100-state.z)/40));
    const offset=state.z>target.z+60?progress*14:14+20*Math.sin(Math.max(0,Math.min(1,(state.z-target.z+60)/120))*Math.PI);
    const error=highwayX(state.z,6)+target.side*offset-state.x;
    await keys(['w','Shift',...(error>1?['d']:error<-1?['a']:[])]);
    await page.waitForTimeout(60);
  }
  assert.fail('Could not reach service exit');
}
try {
  await page.goto(`${base}/play/?city=tokyo&vehicle=roco`);
  await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
  await page.locator('#start').click();
  assert.equal(await page.locator('[data-cosmetic="ocean"]').isDisabled(),true);
  await page.locator('#start-run').click();
  assert.match(await page.locator('#record-chase').innerText(),/TO YOUR BEST/);
  await page.keyboard.press('2');
  assert.equal((await snapshot()).job,'express');
  assert.equal((await snapshot()).highwayExit,1);
  assert.equal(await page.locator('#job-1').getAttribute('aria-pressed'),'true');
  await page.locator('#sound').click();
  await page.waitForTimeout(600);
  assert.ok(await soundLevel()>.001,'Enabled engine and music must produce an audio signal');
  await page.keyboard.press('Escape');
  const frozen=await snapshot();
  await page.waitForTimeout(600);
  assert.ok(await soundLevel()<.0005,'Pause must silence the driving mix');
  assert.equal((await snapshot()).elapsed,frozen.elapsed);
  await page.locator('#resume').click();
  await page.locator('#sound').click();
  await page.waitForTimeout(500);
  assert.ok(await soundLevel()<.0005,'Mute must silence the driving mix');
  await capture('loop-live-offers');

  for(let tick=0;tick<600;tick++) {
    const state=await snapshot();
    if(state.z<-146)break;
    const target=highwayFork(state.z-7,state.level),yaw=highwayYaw(state.z,state.level);
    const error=target.x-state.x+Math.sin(yaw)*7-state.vx*.12;
    await keys(['w','Shift',...(error>.7?['d']:error<-.7?['a']:[])]);
    await page.waitForTimeout(60);
  }
  await keys();
  assert.equal((await snapshot()).forks,1,'Real keyboard driving must earn the turbo-fork reward');
  assert.equal((await snapshot()).collisions,0);
  await capture('loop-turbo-fork');
  let state=await driveToExit(1);
  assert.equal(state.delivered,1);
  assert.equal(state.contracts,1,'A rush contract must pay its premium after actual driving');
  for(const exit of [2,3]) {
    state=await driveToExit(exit);
    assert.equal(state.delivered,exit);
  }
  assert.ok(state.flows>=3);
  assert.match(await page.locator('#record-chase').innerText(),/PERSONAL BEST/);
  await capture('loop-record-chase');
  await page.waitForFunction(()=>window.__roco.snapshot().phase==='finished',null,{timeout:180000});
  assert.equal(await page.evaluate(()=>document.activeElement.id),'again');
  assert.match(await page.locator('#run-advice').innerText(),/\S+/);
  assert.match(await page.locator('#mastery-result').innerText(),/Ocean paint/);
  let profile=await page.evaluate(()=>window.__roco.profile());
  assert.equal(profile.mastery.roco.deliveries,3);
  assert.ok(profile.mastery.roco.flows>=3);
  assert.equal(profile.mastery.roco.forks,1);
  assert.deepEqual(profile.records[1],legacy.records[1]);
  await capture('loop-finish-unlocks');
  await page.keyboard.press('r');
  state=await snapshot();
  assert.equal(state.phase,'playing');assert.equal(state.vehicle,'roco');
  assert.equal(state.level,6);assert.equal(state.mode,'arcade');assert.equal(state.delivered,0);
  await page.keyboard.press('Escape');await page.locator('#pause-garage').click();
  await page.locator('#leave-shift').click();
  for(const id of ['ocean','glow','alloy']) {
    const button=page.locator(`[data-cosmetic="${id}"]`);
    assert.equal(await button.isDisabled(),false);
    await button.click();
    assert.equal(await page.locator(`[data-cosmetic="${id}"]`).getAttribute('aria-pressed'),'true');
  }
  await capture('loop-earned-cosmetics');
  await page.locator('#start-run').click();
  assert.deepEqual((await snapshot()).cosmetics,{paint:'ocean',lights:true,wheels:true});
  await capture('loop-custom-roco');
  await page.reload();
  await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
  profile=await page.evaluate(()=>window.__roco.profile());
  assert.equal(profile.mastery.roco.paint,'ocean');
  assert.equal(profile.mastery.roco.lights,true);assert.equal(profile.mastery.roco.wheels,true);
  assert.equal(await page.locator('#sound-label').innerText(),'OFF');
  await page.setViewportSize({width:390,height:844});
  await page.locator('#start').click();
  await page.locator('[data-vehicle="bike"]').click();
  assert.equal(await page.locator('[data-cosmetic="ocean"]').isDisabled(),true);
  await page.locator('[data-vehicle="roco"]').click();
  assert.equal(await page.locator('[data-cosmetic="ocean"]').getAttribute('aria-pressed'),'true');
  await page.locator('#start-run').click();
  await page.locator('#job-summary').click();await page.locator('#job-1').click();
  assert.equal((await snapshot()).job,'express');
  const objective=await page.locator('.objective-card').boundingBox(),board=await page.locator('#job-board').boundingBox();
  assert.ok(objective.x+objective.width<=390/2-12);
  assert.ok(board.x>=390/2+12,'Touch job choices must leave the center lane visible');
  const forward=await page.locator('[data-key="KeyW"]').boundingBox();
  await page.mouse.move(forward.x+forward.width/2,forward.y+forward.height/2);
  await page.mouse.down();await page.waitForTimeout(400);await page.mouse.up();
  assert.ok((await snapshot()).z<30);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await capture('loop-mobile-driving');
  for(const [width,height] of [[768,960],[640,640],[601,640]]) {
    await page.setViewportSize({width,height});
    await page.goto(`${base}/play/?city=tokyo&vehicle=truck`);
    await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
    await page.locator('#start').click();await page.locator('#start-run').click();
    await page.locator('#job-summary').click();await page.locator('#job-1').click();
    const overlaps=await page.evaluate(()=>{
      const board=document.getElementById('job-board').getBoundingClientRect();
      return [...document.querySelectorAll('.run-stats,.level-chip,.arcade-score,.turn-goals,.map-card,.objective-card,.bot-status')]
        .filter((element)=>{
          const box=element.getBoundingClientRect();
          return board.left<box.right&&board.right>box.left&&board.top<box.bottom&&board.bottom>box.top;
        }).map((element)=>element.className);
    });
    assert.deepEqual(overlaps,[],`${width} × ${height}: job choices must not cover other HUD panels`);
  }
  assert.deepEqual(errors,[]);
  console.log('Actual job selection, rush premium, turbo fork, audio/mute/pause, three services, record chase, mastery unlocks, immediate retry, saved cosmetics, mobile touch play and tablet HUD clearance passed.');
}catch(error) {
  console.error('Loop state:',await snapshot().catch(()=>null));
  await capture('loop-failure');
  throw error;
}finally{await browser.close();}
