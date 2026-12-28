import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {HIGHWAY_ROUTES,highwayX,highwayHeight,highwayStop} from '../src/highway.js';

const base=(process.env.ROCO_URL||'http://127.0.0.1:5173').replace(/\/$/,'');
const browser=await chromium.launch({args:process.platform==='darwin'?['--use-angle=metal']:[]});
const page=await browser.newPage({viewport:{width:1440,height:960}});
const errors=[];
page.on('pageerror',(error)=>errors.push(error.message));
page.on('console',(message)=>{if(message.type()==='error')errors.push(message.text());});
await page.addInitScript(()=>{
  if(localStorage.getItem('roco-progress-v1'))return;
  const records=Array(6).fill(null),arcadeRecords=Array(6).fill(null);
  records[1]={score:5000,time:80,average:90,medal:'gold'};
  arcadeRecords[5]={score:2500,time:115,average:100,medal:'bronze',delivered:1};
  localStorage.setItem('roco-progress-v1',JSON.stringify({version:1,unlocked:1,equipment:'sport',records,arcadeRecords}));
});
const held=new Set();
async function keys(next=[]) {
  for(const key of held)if(!next.includes(key)){await page.keyboard.up(key);held.delete(key);}
  for(const key of next)if(!held.has(key)){await page.keyboard.down(key);held.add(key);}
}
const snapshot=()=>page.evaluate(()=>window.__roco.snapshot());
async function capture(name,asset=false) {
  for(const folder of [process.env.ROCO_SCREENSHOTS,asset?process.env.ROCO_ASSETS:null]) {
    if(!folder)continue;
    await mkdir(folder,{recursive:true});
    await page.screenshot({path:`${folder}/${name}.png`});
  }
}
async function start(slug,mode='arcade') {
  await keys();
  await page.goto(`${base}/play/?city=${slug}`);
  await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
  assert.equal(await page.locator('#error').isVisible(),false);
  assert.equal(await page.locator('.intro-routes a').count(),3);
  assert.match(await page.locator('#intro h1').innerText(),/The world/);
  await page.locator('#start').click();
  assert.equal(await page.locator('.level-card').count(),12);
  await page.locator(`[data-mode="${mode}"]`).click();
  await page.locator('#start-run').click();
}
async function driveToExit(level,number) {
  const target=highwayStop(number,level);
  for(let tick=0;tick<650;tick++) {
    const state=await snapshot();
    if(state.delivered>number){await keys();return state;}
    assert.equal(state.phase,'playing',`${HIGHWAY_ROUTES[level].name} stopped before delivery ${number+1}`);
    assert.equal(state.highwayExit,number,'Controller missed its delivery exit');
    const progress=Math.max(0,Math.min(1,(target.z+100-state.z)/40));
    const offset=state.z>target.z+60?progress*14:14+20*Math.sin(Math.max(0,Math.min(1,(state.z-target.z+60)/120))*Math.PI);
    const error=highwayX(state.z,level)+target.side*offset-state.x;
    await keys(['w','Shift',...(error>1?['d']:error<-1?['a']:[])]);
    await page.waitForTimeout(70);
  }
  assert.fail(`Delivery ${number+1} not reached in ${HIGHWAY_ROUTES[level].name}`);
}
try {
  for(const [key,route] of Object.entries(HIGHWAY_ROUTES)) {
    const level=Number(key);
    if(level===5)continue;
    await start(route.slug);
    const profile=await page.evaluate(()=>window.__roco.profile());
    assert.equal(profile.records.length,12);
    assert.equal(profile.arcadeRecords.length,12);
    assert.equal(profile.records[1].score,5000);
    assert.equal(profile.arcadeRecords[5].score,2500);
    assert.equal(profile.equipment,'sport');
    let state=await snapshot();
    assert.equal(state.level,level);
    assert.equal(state.stage,'delivery');
    assert.equal(state.y,highwayHeight(state.z,level));
    await keys(['w','Shift']);
    await page.waitForFunction(()=>window.__roco.snapshot().flows>0);
    await keys();
    await capture(route.slug,true);
    state=await driveToExit(level,0);
    assert.equal(state.collisions,0);
    assert.equal(state.condition,100);
    assert.ok(state.timeEarned>=10);
    assert.ok(state.flows>=1);
    assert.ok(state.missions.find((goal)=>goal.id==='flow').value>=1);
    assert.ok(Math.abs(state.y-highwayHeight(state.z,level))<.1);
    assert.equal(state.stage,'delivery');
    console.log(`${route.name}: real keyboard driving, Speed Flow and automatic elevated exit delivery passed.`);
  }
  await start('norway','route');
  for(let delivery=0;delivery<3;delivery++)await driveToExit(8,delivery);
  assert.equal((await snapshot()).phase,'finished');
  assert.equal((await snapshot()).timeLeft,90);
  assert.ok((await page.evaluate(()=>window.__roco.profile())).records[8]);
  console.log('Norway free route: three deliveries without a depot return or countdown passed.');

  await page.setViewportSize({width:390,height:844});
  await start('iceland');
  await page.keyboard.press('Escape');
  await page.locator('#pause-garage').click();
  await page.locator('#leave-shift').click();
  await page.locator('[data-filter="highway"]').click();
  assert.equal(await page.locator('.level-card:visible').count(),7);
  await capture('world-tour-mobile-garage');
  await page.locator('#start-run').click();
  assert.equal(await page.locator('.touch-controls').isVisible(),true);
  assert.equal(await page.locator('#turn-goals').evaluate((details)=>details.open),false);
  await page.locator('#turn-goals summary').click();
  assert.equal(await page.locator('#goal-2').isVisible(),true);
  await page.locator('#turn-goals summary').click();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const before=await snapshot(),button=await page.locator('[data-key="KeyW"]').boundingBox();
  await page.mouse.move(button.x+button.width/2,button.y+button.height/2);
  await page.mouse.down();await page.waitForTimeout(350);await page.mouse.up();
  assert.ok((await snapshot()).z<before.z);
  await capture('world-tour-mobile');

  await page.setViewportSize({width:1440,height:960});
  await page.goto(base);
  await page.locator('.city-card').last().scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>[...document.images].every((image)=>image.complete&&image.naturalWidth>0));
  assert.equal(await page.locator('.city-card').count(),12);
  assert.equal(await page.locator('.city-card[href*="city=iceland"]').count(),1);
  await page.evaluate(()=>window.scrollTo(0,0));
  await capture('world-tour-website');
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.deepEqual(errors,[]);
  console.log('Published-profile migration, seven-highway filter, mobile touch driving and all twelve landing destinations passed.');
} catch(error) {
  await capture('world-tour-failure');
  throw error;
} finally {
  await browser.close();
}
