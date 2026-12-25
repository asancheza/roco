import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {emptyProfile} from '../src/profile.js';
import {highwayX,highwayYaw,highwayStop} from '../src/highway.js';
import {powerObjects} from '../src/powers.js';

const base=(process.env.ROCO_URL||'http://127.0.0.1:5173').replace(/\/$/,'');
const browser=await chromium.launch({args:process.platform==='darwin'?['--use-angle=metal']:[]});
const context=await browser.newContext({viewport:{width:1440,height:960}});
await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(base).origin});
const page=await context.newPage(),errors=[],held=new Set();
const legacy=emptyProfile();legacy.unlocked=1;legacy.equipment='sport';legacy.vehicle='truck';
legacy.arcadeRecords[6]={score:12345,time:120,average:100,medal:'silver',delivered:3};
legacy.challenges['night-flow-v2:0']={score:500,time:90,average:100,medal:'bronze',delivered:1,runs:1,ghost:null};
await page.addInitScript((profile)=>{if(!localStorage.getItem('roco-progress-v1'))localStorage.setItem('roco-progress-v1',JSON.stringify(profile));},legacy);
page.on('pageerror',(error)=>errors.push(error.message));
page.on('console',(message)=>{if(message.type()==='error')errors.push(message.text());});
const snapshot=()=>page.evaluate(()=>window.__roco.snapshot());
async function keys(next=[]) {
  for(const key of held)if(!next.includes(key)){await page.keyboard.up(key);held.delete(key);}
  for(const key of next)if(!held.has(key)){await page.keyboard.down(key);held.add(key);}
}
async function capture(name,asset=false) {
  if(process.env.ROCO_SCREENSHOTS){await mkdir(process.env.ROCO_SCREENSHOTS,{recursive:true});await page.screenshot({path:`${process.env.ROCO_SCREENSHOTS}/${name}.png`});}
  if(asset&&process.env.ROCO_ASSETS)await page.screenshot({path:`${process.env.ROCO_ASSETS}/power-ride.png`});
}
async function follow(done) {
  for(let tick=0;tick<2200;tick++) {
    const s=await snapshot();if(done(s)){await keys();return s;}
    assert.equal(s.phase,'playing','Power Ride expired before reaching the objective');
    const z=s.z-7,x=highwayX(z,s.level,s.course),yaw=highwayYaw(s.z,s.level,s.course);
    const lateral=s.vx*Math.cos(yaw)-s.vz*Math.sin(yaw);
    const error=(x-s.x)*Math.cos(yaw)-(z-s.z)*Math.sin(yaw)-lateral*.18;
    await keys(['w','Shift',...(error>.6?['d']:error<-.6?['a']:[])]);
    await page.waitForTimeout(40);
  }
  assert.fail('Power Ride driving objective was not reached');
}
async function service(index) {
  const start=await snapshot(),stop=highwayStop(index,start.level,start.course);
  for(let tick=0;tick<1000;tick++) {
    const s=await snapshot();if(s.delivered>index){await keys();return;}
    assert.equal(s.phase,'playing');assert.equal(s.highwayExit,index,'The green service exit was missed');
    const yaw=highwayYaw(s.z,s.level,s.course);
    const lateral=(stop.x-s.x)*Math.cos(yaw)-(stop.z-s.z)*Math.sin(yaw);
    await keys([...(s.z-stop.z>65||Math.abs(lateral)<14?['w']:[]),...(lateral>1?['d']:lateral<-1?['a']:[])]);
    await page.waitForTimeout(40);
  }
  assert.fail('Powered service exit was not reached');
}
try {
  await page.goto(`${base}/play/`);await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
  await page.locator('#power-play').click();
  assert.equal((await snapshot()).course,'power-ride-v1');
  assert.equal(await page.locator('#power-card').isVisible(),true);
  await follow((s)=>s.powers.item==='shield');
  await page.keyboard.press('e');assert.ok((await snapshot()).powers.shield>7);
  await capture('power-shield');
  await page.keyboard.press('Escape');const paused=await snapshot();await page.waitForTimeout(300);
  assert.deepEqual((await snapshot()).powers,paused.powers);
  await page.locator('#resume').click();
  await follow((s)=>s.powers.item==='pulse');
  await page.locator('#power-use').click();
  assert.ok((await snapshot()).powers.discs.length>0);
  await service(0);assert.ok((await snapshot()).powers.targets>=1);
  await follow((s)=>s.powers.item==='turbo');
  await page.keyboard.press('e');
  await follow((s)=>s.powers.item==='magnet');
  assert.ok((await snapshot()).powers.boxes>=4);
  await capture('power-super-turbo',true);
  await page.locator('#power-use').click();assert.ok((await snapshot()).powers.magnet>7);
  await follow((s)=>s.z<-515);assert.ok((await snapshot()).powers.coins>=12);
  await capture('power-magnet');
  await service(1);
  await follow((s)=>s.powers.item==='pulse'||s.powers.item==='shield');
  if((await snapshot()).powers.item==='shield') {
    await page.keyboard.press('e');await follow((s)=>s.powers.item==='pulse');
  }
  await follow((s)=>powerObjects(s).drones.some((d)=>!d.hit&&d.z<s.z&&s.z-d.z<70));
  await page.keyboard.press('e');
  await follow((s)=>s.powers.targets>=2);await capture('power-two-drones');
  assert.equal((await snapshot()).missions.filter((goal)=>goal.done).length,3);
  await keys();await page.waitForFunction(()=>window.__roco.snapshot().phase==='finished',null,{timeout:110000});
  const finished=await snapshot();assert.equal(finished.elapsed,90);assert.equal(finished.timeEarned,0);
  assert.match(await page.locator('#power-result').innerText(),/drones pulsed/);
  let profile=await page.evaluate(()=>window.__roco.profile());
  assert.deepEqual(profile.arcadeRecords,legacy.arcadeRecords);
  assert.deepEqual(profile.challenges['night-flow-v2:0'],legacy.challenges['night-flow-v2:0']);
  assert.equal(profile.vehicle,'truck');assert.equal(profile.equipment,'sport');
  const record=profile.challenges['power-ride-v1:0'];assert.ok(record.score>1800);assert.ok(record.ghost.length<=300);
  await capture('power-finish');
  await page.locator('#share-run').click();
  assert.equal(new URL(await page.locator('#share-url').inputValue()).searchParams.get('challenge'),'power-ride-v1');
  await page.locator('#again').click();assert.equal((await snapshot()).mix,0);
  await page.reload();await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
  assert.deepEqual((await page.evaluate(()=>window.__roco.profile())).challenges['power-ride-v1:0'],record);
  await page.locator('#power-play').click();
  for(const [width,height] of [[1440,960],[768,960],[601,640],[390,844],[390,667]]) {
    await page.setViewportSize({width,height});
    const overlaps=await page.evaluate(()=>{
      const a=document.getElementById('power-card').getBoundingClientRect();
      return ['#driving-coach','#job-board','.bot-status','.touch-controls','.turn-goals'].filter((selector)=>{
        const box=document.querySelector(selector).getBoundingClientRect();
        return box.width&&box.height&&a.left<box.right&&a.right>box.left&&a.top<box.bottom&&a.bottom>box.top;
      });
    });
    assert.deepEqual(overlaps,[],`Power controls overlap at ${width} / ${height}`);
  }
  const button=await page.locator('[data-key="KeyW"]').boundingBox();
  await page.mouse.move(button.x+button.width/2,button.y+button.height/2);
  await page.mouse.down();await page.waitForTimeout(500);await page.mouse.up();
  assert.ok((await snapshot()).z<30);
  await capture('power-mobile');
  const mobileContext=await browser.newContext({viewport:{width:390,height:667},isMobile:true,hasTouch:true});
  const mobile=await mobileContext.newPage();mobile.on('pageerror',(error)=>errors.push(error.message));
  await mobile.goto(`${base}/play/?challenge=power-ride-v1&mix=0`);
  await mobile.waitForFunction(()=>window.__roco?.renderer().calls>0);
  await mobile.locator('#quick-play').click();
  const touch=await mobileContext.newCDPSession(mobile),forward=await mobile.locator('[data-key="KeyW"]').boundingBox();
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:forward.x+forward.width/2,y:forward.y+forward.height/2}]});
  await mobile.waitForFunction(()=>window.__roco.snapshot().powers.item==='shield',null,{timeout:15000});
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await mobile.locator('#power-use').tap();
  assert.ok((await mobile.evaluate(()=>window.__roco.snapshot())).powers.shield>7);
  await mobileContext.close();
  assert.deepEqual(errors,[]);
  console.log('Real shield, homing disc/drone hit, superturbo, magnet, two services and all goals passed. Real 90s finish, separate record/ghost, legacy-save preservation, sharing, reload and unobstructed desktop/tablet/mobile power controls passed.');
}catch(error) {
  console.error('Power Ride state:',await snapshot().catch(()=>null));await capture('power-failure');throw error;
}finally{await browser.close();}
