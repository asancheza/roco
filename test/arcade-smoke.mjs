import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {highwayX,highwayStop} from '../src/highway.js';

const base=(process.env.ROCO_URL||'http://127.0.0.1:5173').replace(/\/$/,'');
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1440,height:960}});
const errors=[];
page.on('pageerror',(error)=>errors.push(error.message));
page.on('console',(message)=>{if(message.type()==='error')errors.push(message.text());});
const held=new Set();
async function keys(next) {
  for(const key of held) if(!next.includes(key)) {await page.keyboard.up(key);held.delete(key);}
  for(const key of next) if(!held.has(key)) {await page.keyboard.down(key);held.add(key);}
}
const snapshot=()=>page.evaluate(()=>window.__roco.snapshot());
async function capture(name) {
  if(!process.env.ROCO_SCREENSHOTS)return;
  await mkdir(process.env.ROCO_SCREENSHOTS,{recursive:true});
  await page.screenshot({path:`${process.env.ROCO_SCREENSHOTS}/${name}.png`});
}
try {
  await page.goto(`${base}/play/?city=miami`);
  await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
  await page.locator('#start').click();
  await page.locator('#start-run').click();
  assert.equal((await snapshot()).mode,'arcade');
  assert.equal((await snapshot()).stage,'delivery');
  await page.keyboard.press('Escape');
  const paused=(await snapshot()).timeLeft;
  await page.waitForTimeout(300);
  assert.equal((await snapshot()).timeLeft,paused);
  await page.keyboard.press('Escape');
  await keys(['w','Shift']);
  await page.waitForFunction(()=>window.__roco.snapshot().z<-20);
  await keys([]);
  await capture('roco-highway');
  await page.setViewportSize({width:960,height:640});
  let delivered=false;
  for(let tick=0;tick<400;tick++) {
    const state=await snapshot(),exit=highwayStop(0);
    if(state.delivered>0) {delivered=true;break;}
    const progress=Math.max(0,Math.min(1,(exit.z+100-state.z)/40));
    const offset=state.z>exit.z+60?progress*14:14+20*Math.sin(Math.max(0,Math.min(1,(state.z-exit.z+60)/120))*Math.PI);
    const error=highwayX(state.z)+exit.side*offset-state.x;
    await keys(['w','Shift',...(error>1?['d']:error<-1?['a']:[])]);
    await page.waitForTimeout(100);
  }
  await keys([]);
  assert.ok(delivered,'Entering the exit must deliver automatically, without F');
  let state=await snapshot();
  assert.ok(state.z<-140);
  assert.ok(state.timeEarned>=10&&state.timeEarned<=25);
  assert.equal(state.stage,'delivery');
  assert.ok(state.points>0);
  console.log('Highway exit delivered automatically; time and points awarded.');
  await capture('roco-highway-delivery');
  for(let tick=0;tick<600;tick++) {
    state=await snapshot();
    if(state.z<-710)break;
    assert.equal(state.phase,'playing');
    const error=highwayX(state.z)-state.x;
    await keys(['w','Shift',...(error>1?['d']:error<-1?['a']:[])]);
    await page.waitForTimeout(100);
  }
  await keys([]);
  state=await snapshot();
  assert.ok(state.z<-710,'Streaming road must continue beyond the original map');
  assert.ok(state.highwayExit>=2,'Missing an exit must advance to the next one');
  assert.equal(state.collisions,0);
  assert.equal(state.condition,100);
  await capture('roco-highway-streaming');
  await page.waitForFunction(()=>window.__roco.snapshot().phase==='finished',null,{timeout:160000});
  await page.locator('#finish').waitFor();
  assert.equal((await snapshot()).timeLeft,0);
  assert.match(await page.locator('#finish-title').innerText(),/Time up/);
  let profile=await page.evaluate(()=>window.__roco.profile());
  assert.equal(profile.arcadeRecords[5].delivered,1);
  assert.equal(profile.records[5],null);
  assert.ok(profile.ghosts[5].length>2);
  await capture('roco-arcade-finished');
  await page.reload();
  await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
  profile=await page.evaluate(()=>window.__roco.profile());
  assert.equal(profile.arcadeRecords[5].delivered,1);
  await page.locator('#start').click();
  await page.locator('#start-run').click();
  await page.waitForFunction(()=>document.getElementById('ghost-status').textContent.includes('YOUR BEST'));
  await capture('roco-best-run-ghost');
  console.log('Timeout results and separate arcade records survive reload.');

  await page.setViewportSize({width:390,height:844});
  await page.goto(`${base}/play/?city=madrid`);
  await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
  await page.locator('#start').click();
  await page.locator('#start-run').click();
  for(let tick=0;tick<220;tick++) {
    state=await snapshot();
    if(state.queuedParcel)break;
    const dx=-20-state.x,dz=6-state.z;
    if(Math.hypot(dx,dz)<4)await page.keyboard.press('g');
    const aimX=dx-state.vx*.12,aimZ=dz-state.vz*.12;
    const x=aimX*Math.cos(.58)-aimZ*Math.sin(.58),z=aimX*Math.sin(.58)+aimZ*Math.cos(.58);
    const threshold=Math.max(Math.abs(x),Math.abs(z))*.42;
    await keys([...(x>threshold?['d']:x<-threshold?['a']:[]),...(z>threshold?['s']:z<-threshold?['w']:[])]);
    await page.waitForTimeout(75);
  }
  await keys([]);
  await page.waitForTimeout(200);
  assert.ok((await snapshot()).queuedParcel);
  assert.equal((await snapshot()).stage,'delivery');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await capture('roco-arcade-mobile');
  await page.keyboard.press('Escape');
  await page.locator('#pause-garage').click();
  await page.locator('#leave-shift').click();
  await page.locator('[data-mode="route"]').click();
  await page.locator('#start-run').click();
  assert.equal((await snapshot()).mode,'route');
  assert.equal(await page.locator('#delivery-total').isVisible(),true);
  console.log('Madrid spawn, mobile double-order pickup and original route mode work.');
  assert.deepEqual(errors,[]);
} catch(error) {
  await capture('roco-arcade-failure');
  throw error;
} finally {
  await browser.close();
}
