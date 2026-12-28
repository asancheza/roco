import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {newGame} from '../src/game.js';
import {emptyProfile,recordRun} from '../src/profile.js';
import {highwayX,highwayStop} from '../src/highway.js';

const base=(process.env.ROCO_URL||'http://127.0.0.1:5173').replace(/\/$/,'');
const browser=await chromium.launch({args:process.platform==='darwin'?['--use-angle=metal']:[]});
const context=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:2});
const page=await context.newPage(),errors=[],held=new Set();
const legacy=recordRun(emptyProfile(),{...newGame(6,'balanced','arcade','car'),phase:'finished',elapsed:90,
  timeLeft:0,points:54321,delivered:2,scores:[100,100]});
legacy.fleet.car.ghosts[6]=[[0,0,0,30,Math.PI],[1,0,0,20,Math.PI]];
await page.addInitScript((profile)=>{
  if(!localStorage.getItem('roco-progress-v1'))localStorage.setItem('roco-progress-v1',JSON.stringify(profile));
},legacy);
page.on('pageerror',(error)=>errors.push(error.message));
page.on('console',(message)=>{if(message.type()==='error')errors.push(message.text());});
const snapshot=()=>page.evaluate(()=>window.__roco.snapshot());
const profile=()=>page.evaluate(()=>window.__roco.profile());
async function keys(next=[]) {
  for(const key of held)if(!next.includes(key)){await page.keyboard.up(key);held.delete(key);}
  for(const key of next)if(!held.has(key)){await page.keyboard.down(key);held.add(key);}
}
async function boot(query) {
  await keys();await page.goto(`${base}/play/${query}`);
  await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
}
async function capture(name) {
  if(!process.env.ROCO_SCREENSHOTS)return;
  await mkdir(process.env.ROCO_SCREENSHOTS,{recursive:true});
  await page.screenshot({path:`${process.env.ROCO_SCREENSHOTS}/${name}.png`});
}
async function naturalService(index) {
  for(let tick=0;tick<800;tick++) {
    const s=await snapshot();
    if(s.delivered>index){await keys();return s;}
    assert.equal(s.phase,'playing');assert.equal(s.highwayExit,index,'Natural steering missed its service exit');
    const stop=highwayStop(index,s.level),z=Math.max(stop.z,s.z-18);
    const progress=Math.max(0,Math.min(1,(150-(z-stop.z))/125));
    const x=highwayX(z,s.level)+stop.side*34*progress;
    const desired=Math.atan2(x-s.x,z-s.z);
    const delta=Math.atan2(Math.sin(desired-s.heading),Math.cos(desired-s.heading));
    await keys(['w',...(delta>.06?['a']:delta<-.06?['d']:[])]);
    await page.waitForTimeout(40);
  }
  assert.fail('Natural steering did not reach a service exit');
}
try {
  await boot('?city=tokyo&vehicle=car');await page.locator('#quick-play').click();
  assert.equal((await profile()).handling,'steering');
  await page.locator('[aria-label="Garage graphics quality"]').selectOption('high');
  const high=await page.evaluate(()=>window.__roco.quality());
  await page.locator('[aria-label="Garage graphics quality"]').selectOption('low');
  const low=await page.evaluate(()=>window.__roco.quality());
  assert.equal(high.shadows,true);assert.equal(low.shadows,false);
  assert.equal(high.width,low.width*2);assert.equal(high.height,low.height*2);
  assert.equal(high.width*high.height,low.width*low.height*4,'Low must render one quarter as many pixels at DPR 2');
  await page.locator('[data-handling="arcade"]').click();
  assert.match(await page.locator('[data-level="6"]').innerText(),/54,321/);
  await page.locator('[data-handling="steering"]').click();
  assert.doesNotMatch(await page.locator('[data-level="6"]').innerText(),/54,321/);
  await page.locator('[data-mode="route"]').click();await page.locator('#start-run').click();
  assert.equal((await snapshot()).handling,'steering');
  const start=await snapshot();
  await keys(['d']);await page.waitForTimeout(450);await keys();
  assert.equal((await snapshot()).x,start.x,'A stationary vehicle must not strafe');
  await keys(['w']);await page.waitForTimeout(600);await keys();
  await page.keyboard.press('Escape');
  const paused=await snapshot();
  await page.locator('[aria-label="Paused graphics quality"]').selectOption('high');
  await page.locator('[aria-label="Paused graphics quality"]').selectOption('low');
  assert.deepEqual(await snapshot(),paused,'Changing graphics must not change the paused run');
  await page.locator('#pause-garage').click();await page.waitForTimeout(250);
  assert.deepEqual(await snapshot(),paused,'Abandon confirmation must freeze the unfinished run');
  assert.equal(await page.locator('#abandon-panel').isVisible(),true);
  assert.equal(await page.locator('#keep-shift').evaluate((el)=>el===document.activeElement),true);
  await page.keyboard.press('Tab');
  assert.equal(await page.locator('#leave-shift').evaluate((el)=>el===document.activeElement),true);
  await page.keyboard.press('Escape');
  assert.equal((await snapshot()).phase,'playing');
  for(let i=0;i<3;i++)await naturalService(i);
  await page.waitForFunction(()=>window.__roco.snapshot().phase==='finished');
  const saved=await profile(),record=saved.steering.car.records[6];
  assert.ok(record.score>0);assert.deepEqual(saved.fleet,legacy.fleet);
  assert.match(await page.locator('#record-message').innerText(),/Steering records/);
  await capture('steering-finish');
  await page.locator('#again').click();await keys(['w']);await page.waitForTimeout(400);await keys();
  await page.keyboard.press('Escape');await page.locator('#pause-garage').click();await page.locator('#leave-shift').click();
  assert.equal((await snapshot()).phase,'menu');
  assert.deepEqual(await profile(),saved,'Abandoning cannot save an unfinished score or erase previous progress');
  await page.reload();await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
  assert.equal((await profile()).graphics,'low');
  assert.deepEqual((await profile()).steering.car.records[6],record);
  await page.locator('#start').click();await page.locator('[data-course="skyline-shift-v2"]').click();
  assert.equal((await snapshot()).handling,'arcade','Fixed challenges must ignore the steering preference');

  await boot('?challenge=power-ride-v1&mix=1');await page.locator('#quick-play').click();
  assert.equal(await page.locator('#job-board').evaluate((el)=>el.open),false);
  assert.equal(await page.locator('#turn-goals').evaluate((el)=>el.open),false);
  await page.locator('#job-summary').click();await page.locator('#job-1').click();
  assert.equal((await snapshot()).job,'express');
  assert.equal(await page.locator('#job-board').evaluate((el)=>el.open),false);
  await page.keyboard.press('1');assert.equal((await snapshot()).job,'local');
  await keys(['w']);
  await page.waitForFunction(()=>window.__roco.snapshot().powers.item==='pulse',null,{timeout:15000});
  await keys();
  assert.match(await page.locator('#power-effects').innerText(),/No target/);
  await keys(['w']);await page.waitForFunction(()=>document.getElementById('power-card').classList.contains('target-locked'),null,{timeout:10000});
  await keys();await capture('pulse-target-lock');
  assert.match(await page.locator('#power-effects').innerText(),/Target locked/);
  await page.locator('#power-use').click();
  await page.waitForFunction(()=>window.__roco.snapshot().powers.targets===1,null,{timeout:5000});
  assert.match(await page.locator('#power-effects').innerText(),/HIT CONFIRMED/);
  await capture('pulse-hit');
  await page.keyboard.press('Escape');const impact=await snapshot();await page.waitForTimeout(200);
  assert.deepEqual((await snapshot()).powers.lastHit,impact.powers.lastHit);
  await page.locator('#resume').click();await page.waitForTimeout(1800);
  assert.equal(await page.locator('#power-card').evaluate((el)=>el.classList.contains('power-hit')),false);
  assert.deepEqual(errors,[]);
  console.log('Real three-stop steering run, isolated saved records, legacy ghosts, fixed challenges, abandon cancel/confirm, compact jobs and pulse targeting/hit feedback passed. Low quality persisted and rendered exactly 75% fewer pixels at DPR 2 without shadows or simulation changes.');
}catch(error) {
  console.error('Refinement state:',await snapshot().catch(()=>null));await capture('refinements-failure');throw error;
}finally{await browser.close();}
