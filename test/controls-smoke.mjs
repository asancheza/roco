import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {highwayX,highwayYaw} from '../src/highway.js';

const base=(process.env.ROCO_URL||'http://127.0.0.1:5173').replace(/\/$/,'');
const browser=await chromium.launch({args:process.platform==='darwin'?['--use-angle=metal']:[]});
const page=await browser.newPage({viewport:{width:1440,height:960}}),errors=[];
function watch(page) {
  page.on('pageerror',(error)=>errors.push(error.message));
  page.on('console',(message)=>{if(message.type()==='error')errors.push(message.text());});
}
watch(page);
const snapshot=(page)=>page.evaluate(()=>window.__roco.snapshot());
const forwardSpeed=(state)=>-state.vx*Math.sin(highwayYaw(state.z,state.level,state.course))
  -state.vz*Math.cos(highwayYaw(state.z,state.level,state.course));
async function boot(page,query) {
  await page.goto(`${base}/play/${query}`);
  await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
}
async function hold(page,key,ms) {
  await page.keyboard.down(key);await page.waitForTimeout(ms);await page.keyboard.up(key);
}
async function touchHold(page,session,key,ms) {
  const box=await page.locator(`[data-key="${key}"]`).boundingBox();
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
  await page.waitForTimeout(ms);
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
}
async function clearHud(page,label) {
  const result=await page.evaluate(()=>{
    const selectors=['.dpad','.touch-actions','.bot-status','#driving-coach','#power-card','#job-board','.run-stats','.arcade-score','#turn-goals','.objective-card','.map-card','.level-chip'];
    const boxes=selectors.map((selector)=>{
      const box=document.querySelector(selector).getBoundingClientRect();
      return {selector,x:box.x,y:box.y,w:box.width,h:box.height};
    }).filter((box)=>box.w&&box.h);
    const player=window.__roco.playerScreen();
    const playerBoxes=boxes.filter((box)=>!['.dpad','.touch-actions'].includes(box.selector));
    for(const button of document.querySelectorAll('.touch-controls button')) {
      const box=button.getBoundingClientRect();
      if(box.width&&box.height)playerBoxes.push({selector:button.getAttribute('aria-label'),x:box.x,y:box.y,w:box.width,h:box.height});
    }
    return {
      playerOutside:player.x<10||player.y<10||player.x>innerWidth-10||player.y>innerHeight-10,
      outside:boxes.filter((box)=>box.x<0||box.y<0||box.x+box.w>innerWidth||box.y+box.h>innerHeight),
      overlaps:boxes.flatMap((a,i)=>boxes.slice(i+1).filter((b)=>
        a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y).map((b)=>[a.selector,b.selector])),
      hidesPlayer:playerBoxes.filter((box)=>box.x<player.x+10&&box.x+box.w>player.x-10
        &&box.y<player.y+10&&box.y+box.h>player.y-10).map((box)=>box.selector),
    };
  });
  assert.deepEqual(result,{playerOutside:false,outside:[],overlaps:[],hidesPlayer:[]},label);
}
try {
  for(const course of ['night-flow-v2','power-ride-v1']) {
    await boot(page,`?challenge=${course}`);await page.locator('#quick-play').click();
    await hold(page,'w',1200);
    assert.ok(forwardSpeed(await snapshot(page))>10);
    await hold(page,'s',2200);
    const reverse=await snapshot(page);
    assert.ok(forwardSpeed(reverse)<-10,'S must keep reversing instead of repeatedly braking at walking speed');
    assert.equal(reverse.braking,false);
    await page.keyboard.press('Escape');await page.locator('#restart').click();
    await hold(page,'d',1400);await page.waitForTimeout(600);
    const before=await snapshot(page);
    assert.ok(Math.abs(before.x-highwayX(before.z,before.level,before.course))>10);
    await page.keyboard.press('r');
    const after=await snapshot(page);
    assert.ok(Math.abs(after.x-highwayX(after.z,after.level,after.course))<.01);
    assert.ok(Math.abs(after.z-before.z)<.1,'Recovery must not skip the road or an exit');
    assert.equal(after.highwayExit,before.highwayExit);
    assert.equal(after.delivered,before.delivered);
  }
  for(const [query,level,vehicle] of [
    ['?city=iceland&vehicle=truck',11,'truck'],['?vehicle=moto',0,'moto'],['?city=tokyo&vehicle=robotaxi',6,'robotaxi'],
  ]) {
    await boot(page,query);await page.locator('#quick-play').click();
    assert.equal((await snapshot(page)).phase,'menu');
    await page.locator('#start-run').click();
    const state=await snapshot(page);
    assert.equal(state.level,level);assert.equal(state.vehicle,vehicle);assert.equal(state.course,null);
  }
  await boot(page,'?quick=1&city=iceland&vehicle=truck');
  assert.equal((await snapshot(page)).course,'night-flow-v2');
  await boot(page,'?challenge=atlantic-line-v1&city=iceland&vehicle=truck');
  await page.locator('#quick-play').click();
  assert.equal((await snapshot(page)).course,'atlantic-line-v1');
  assert.equal((await snapshot(page)).vehicle,'moto');

  for(const [width,height] of [[320,568],[390,667],[390,844],[844,390],[768,1024]]) {
    const context=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width,height}});
    const mobile=await context.newPage();watch(mobile);
    await boot(mobile,'?challenge=power-ride-v1');
    await mobile.locator('#quick-play').tap();
    await mobile.waitForFunction(()=>window.__roco.snapshot().elapsed>.1);
    assert.equal(await mobile.locator('.touch-controls').isVisible(),true,`Touch controls: ${width} / ${height}`);
    await clearHud(mobile,`Power HUD: ${width} / ${height}`);
    const session=await context.newCDPSession(mobile);
    const forward=await mobile.locator('[data-key="KeyW"]').boundingBox();
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:forward.x+forward.width/2,y:forward.y+forward.height/2}]});
    await mobile.waitForFunction(()=>window.__roco.snapshot().powers.item==='shield',null,{timeout:15000});
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await mobile.locator('#power-use').tap();
    assert.ok((await snapshot(mobile)).powers.shield>7);
    await clearHud(mobile,`Active shield HUD: ${width} / ${height}`);
    await touchHold(mobile,session,'KeyD',900);
    await mobile.locator('#touch-recover').tap();
    const recovered=await snapshot(mobile);
    assert.ok(Math.abs(recovered.x-highwayX(recovered.z,recovered.level,recovered.course))<.01);
    await touchHold(mobile,session,'KeyS',1200);
    assert.ok(forwardSpeed(await snapshot(mobile))<-6,'Touch Down must sustain reverse');
    await boot(mobile,'?city=tokyo&vehicle=car');
    await mobile.locator('#quick-play').tap();await mobile.locator('#start-run').tap();
    await mobile.waitForFunction(()=>window.__roco.snapshot().elapsed>.1);
    assert.equal((await mobile.evaluate(()=>window.__roco.quality())).effective,'low');
    await clearHud(mobile,`Classic taxi HUD: ${width} / ${height}`);
    const before=await snapshot(mobile);
    await touchHold(mobile,session,'KeyW',500);
    assert.ok((await snapshot(mobile)).z<before.z);
    const heading=(await snapshot(mobile)).heading,touches=[];
    for(const [id,key] of [[1,'KeyW'],[2,'KeyD']]) {
      const box=await mobile.locator(`[data-key="${key}"]`).boundingBox();
      touches.push({id,x:box.x+box.width/2,y:box.y+box.height/2});
    }
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:touches});
    await mobile.waitForTimeout(600);
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.ok((await snapshot(mobile)).heading<heading-.1,'Two-finger touch must accelerate and steer, not strafe');
    await touchHold(mobile,session,'KeyB',600);
    assert.ok(Math.hypot((await snapshot(mobile)).vx,(await snapshot(mobile)).vz)<2,'Touch B must brake a steering vehicle');
    await context.close();
  }
  assert.deepEqual(errors,[]);
  console.log('Keyboard brake-to-reverse, real roadside recovery, destination/vehicle links and legacy challenge precedence passed. Phone, landscape and tablet touch driving, item use and recovery have unobstructed HUDs.');
}finally{await browser.close();}
