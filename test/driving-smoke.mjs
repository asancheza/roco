import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {highwayX,highwayYaw,highwayFork,highwayStop} from '../src/highway.js';
import {courseDistrict,QUICK_COURSES,LONG_COURSE} from '../src/courses.js';

const base=(process.env.ROCO_URL||'http://127.0.0.1:5173').replace(/\/$/,'');
const browser=await chromium.launch({args:process.platform==='darwin'?['--use-angle=metal']:[]});
const context=await browser.newContext({viewport:{width:1440,height:960}});
await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(base).origin});
const page=await context.newPage();
const held=new Set(),errors=[];
page.on('pageerror',(error)=>errors.push(error.message));
page.on('console',(message)=>{if(message.type()==='error')errors.push(message.text());});
const snapshot=()=>page.evaluate(()=>window.__roco.snapshot());
async function keys(next=[]) {
  for(const key of held)if(!next.includes(key)){await page.keyboard.up(key);held.delete(key);}
  for(const key of next)if(!held.has(key)){await page.keyboard.down(key);held.add(key);}
}
async function capture(name,hero=false) {
  if(process.env.ROCO_SCREENSHOTS){await mkdir(process.env.ROCO_SCREENSHOTS,{recursive:true});await page.screenshot({path:`${process.env.ROCO_SCREENSHOTS}/${name}.png`});}
  if(hero&&process.env.ROCO_ASSETS)await page.screenshot({path:`${process.env.ROCO_ASSETS}/quick-run.png`});
}
async function drive(done,line=(s)=>({x:highwayX(s.z-7,s.level,s.course),z:s.z-7}),boost=()=>true) {
  for(let tick=0;tick<4500;tick++) {
    const state=await snapshot();
    if(done(state)){await keys();return state;}
    assert.equal(state.phase,'playing','Clock expired before the driving objective');
    const target=line(state),yaw=highwayYaw(state.z,state.level,state.course);
    const lateral=state.vx*Math.cos(yaw)-state.vz*Math.sin(yaw);
    const error=(target.x-state.x)*Math.cos(yaw)-(target.z-state.z)*Math.sin(yaw)-lateral*.18;
    await keys(['w',...(boost(state)?['Shift']:[]),...(error>.6?['d']:error<-.6?['a']:[])]);
    await page.waitForTimeout(60);
  }
  assert.fail('Drive did not reach its target');
}
async function service(index) {
  const initial=await snapshot(),stop=highwayStop(index,initial.level,initial.course);
  for(let tick=0;tick<900;tick++) {
    const state=await snapshot();
    if(state.delivered>index){await keys();return state;}
    assert.equal(state.phase,'playing');assert.equal(state.highwayExit,index,'The planned service exit was missed');
    const yaw=highwayYaw(state.z,state.level,state.course);
    const lateral=(stop.x-state.x)*Math.cos(yaw)-(stop.z-state.z)*Math.sin(yaw);
    const forward=state.z-stop.z>65||Math.abs(lateral)<14;
    await keys([...(forward?['w']:[]),...(lateral>1?['d']:lateral<-1?['a']:[])]);
    await page.waitForTimeout(60);
  }
  assert.fail('Automatic service was not reached');
}
async function boot(url='/play/?quick=1') {
  await keys();await page.goto(`${base}${url}`);
  await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
}
try {
  if(!process.env.ROCO_SMOKE_EXTRAS) {
  await boot('/play/');
  for(const [width,height] of [[1440,960],[768,960],[640,640],[601,640],[390,844],[390,667]]) {
    await page.setViewportSize({width,height});
    const box=await page.locator('#intro').boundingBox(),header=await page.locator('.topbar').boundingBox();
    assert.ok(box.y>=header.height&&box.y+box.height<=height,`Intro ${width} / ${height}`);
  }
  await page.setViewportSize({width:1440,height:960});await page.locator('#quick-play').click();
  assert.equal((await snapshot()).course,'night-flow-v2');
  assert.equal(await page.locator('#turn-goals').evaluate((element)=>element.open),false);
  assert.equal(await page.locator('.objective-card').isVisible(),false);
  assert.match(await page.locator('#coach-text').innerText(),/BRAKE|Brake|slow down/);
  await keys(['w','Shift']);await page.waitForTimeout(900);await keys();
  const moving=await snapshot();await keys(['b','Shift']);await page.waitForTimeout(500);await keys();
  const braked=await snapshot();
  assert.ok(Math.hypot(braked.vx,braked.vz)<Math.hypot(moving.vx,moving.vz)*.3);
  assert.ok(braked.battery>=moving.battery);assert.equal(braked.boosting,false);
  await page.keyboard.press('Escape');await page.locator('#restart').click();
  let state=await drive((s)=>s.z<-142,(s)=>({x:highwayFork(s.z-7,s.level,s.course).x,z:s.z-7}));
  assert.equal(state.forks,1);
  await capture('driving-technical-cut');
  await service(0);
  await drive((s)=>s.z<-555,undefined,(s)=>s.z>-380||s.apexes>0&&s.z<-502);
  state=await snapshot();assert.equal(state.apexes,1);assert.equal(state.momentum,1);
  await service(1);
  await drive((s)=>s.z<-730);await capture('driving-clean-hud',true);
  state=await snapshot();assert.ok(state.sections.completed.length>=2);
  await keys();await page.waitForFunction(()=>window.__roco.snapshot().phase==='finished',null,{timeout:110000});
  state=await snapshot();assert.equal(state.elapsed,90);assert.equal(state.timeEarned,0);
  assert.equal(await page.locator('#section-results').isVisible(),true);
  await page.locator('#section-results summary').click();
  assert.ok(await page.locator('#section-rows tr').count()>=3);
  const profile=await page.evaluate(()=>window.__roco.profile()),record=profile.challenges['night-flow-v2:0'];
  assert.ok(record.sections.length>=3);assert.ok(record.sectionBests.length>=2);
  await capture('driving-section-results');
  await page.locator('#share-run').click();const link=await page.locator('#share-url').inputValue();
  assert.equal(new URL(link).searchParams.get('challenge'),'night-flow-v2');
  await page.locator('#again').click();
  await drive((s)=>s.z<-30);
  assert.doesNotMatch(await page.locator('#split-status').innerText(),/NO GHOST/);
  await page.reload();await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
  assert.deepEqual((await page.evaluate(()=>window.__roco.profile())).challenges['night-flow-v2:0'],record);
  console.log('Real braking, technical cut, yellow apex, 90s finish, sector records, same-distance ghost gap and reload passed.');
  }

  for(const course of QUICK_COURSES) {
    await boot(`/play/?challenge=${course.id}&mix=2&target=1000`);
    await page.locator('#quick-play').click();
    assert.equal((await snapshot()).vehicle,course.vehicle);
    await keys(['w']);await page.waitForTimeout(600);await keys();
    assert.ok((await snapshot()).z<30);
  }
  for(const [width,height] of [[1440,960],[768,960],[601,640],[390,844],[390,667]]) {
    await page.setViewportSize({width,height});await boot();
    const overlaps=await page.evaluate(()=>{
      const board=document.getElementById('driving-coach').getBoundingClientRect();
      return ['.run-stats','.arcade-score','#job-board','.touch-controls','.bot-status'].filter((selector)=>{
        const element=document.querySelector(selector),box=element.getBoundingClientRect();
        return box.width&&box.height&&board.left<box.right&&board.right>box.left&&board.top<box.bottom&&board.bottom>box.top;
      });
    });
    assert.deepEqual(overlaps,[],`Guidance overlaps at ${width} / ${height}`);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
  const forward=await page.locator('[data-key="KeyW"]').boundingBox();
  await page.mouse.move(forward.x+forward.width/2,forward.y+forward.height/2);
  await page.mouse.down();await page.waitForTimeout(500);await page.mouse.up();
  const speed=Math.hypot((await snapshot()).vx,(await snapshot()).vz);
  const brake=await page.locator('#touch-brake').boundingBox();
  await page.mouse.move(brake.x+brake.width/2,brake.y+brake.height/2);
  await page.mouse.down();await page.waitForTimeout(400);await page.mouse.up();
  assert.ok(Math.hypot((await snapshot()).vx,(await snapshot()).vz)<speed*.3);
  await capture('driving-mobile-hud');
  await page.setViewportSize({width:1440,height:960});
  await boot('/play/?city=tokyo&vehicle=car');await page.locator('#start').click();
  const before=await page.locator('#vehicle-preview').screenshot();
  await page.locator('[data-slot="avatar"][data-style="courier"]').click();
  await page.locator('[data-slot="livery"][data-style="checker"]').click();
  const after=await page.locator('#vehicle-preview').screenshot();assert.notDeepEqual(before,after);
  assert.equal((await page.evaluate(()=>window.__roco.profile())).mastery.car.avatar,'courier');
  await capture('driving-avatar-garage');
  await page.reload();await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
  await page.locator('#start').click();
  assert.equal(await page.locator('[data-style="courier"]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('[data-style="checker"]').getAttribute('aria-pressed'),'true');
  console.log('All fixed vehicles, unobstructed desktop/tablet/mobile HUD, touch braking and visible persistent driver/body customization passed.');

  await boot('/play/?city=tokyo&vehicle=robotaxi');await page.locator('#start').click();
  await page.locator('[data-mode="route"]').click();await page.locator('#start-run').click();
  assert.equal((await snapshot()).autoDriving,true);
  const saved=await page.evaluate(()=>window.__roco.profile());
  await page.waitForFunction(()=>window.__roco.snapshot().delivered>=1,null,{timeout:40000});
  await capture('driving-autonomous-taxi');
  await page.keyboard.press('a');assert.equal((await snapshot()).autoDriving,false);
  assert.equal((await snapshot()).assisted,true);await page.locator('#autodrive-toggle').click();
  await page.keyboard.press('Escape');const paused=await snapshot();await page.waitForTimeout(250);
  assert.equal((await snapshot()).z,paused.z);await page.locator('#resume').click();
  await page.waitForFunction(()=>window.__roco.snapshot().phase==='finished',null,{timeout:100000});
  assert.equal((await snapshot()).delivered,3);
  assert.deepEqual(await page.evaluate(()=>window.__roco.profile()),saved);
  assert.match(await page.locator('#record-message').innerText(),/records unchanged/);
  await capture('driving-autodrive-result');
  console.log('AI taxi autonomously serves three passengers; takeover, resume and assisted record/mastery exclusion passed.');

  await boot('/play/');await page.locator('#long-play').click();let state=await snapshot();
  assert.equal(state.course,LONG_COURSE);assert.ok(Math.abs(state.timeLeft+state.elapsed-240)<1e-6);
  await page.keyboard.press('Escape');await page.locator('#restart').click();
  await drive((s)=>s.z<-100);await capture('driving-tour-downtown');
  await drive((s)=>s.z<-1250);assert.equal(courseDistrict((await snapshot()).z,LONG_COURSE),'Harbor');
  await capture('driving-tour-harbor');
  await drive((s)=>s.z<-2450);assert.equal(courseDistrict((await snapshot()).z,LONG_COURSE),'Coast');
  await capture('driving-tour-coast');
  await keys();await page.waitForFunction(()=>window.__roco.snapshot().phase==='finished',null,{timeout:270000});
  state=await snapshot();assert.equal(state.elapsed,240);assert.equal(state.timeEarned,0);
  assert.equal(await page.locator('#final-time').innerText(),'04:00');
  const tourRecord=(await page.evaluate(()=>window.__roco.profile())).challenges[`${LONG_COURSE}:${state.mix}`];
  assert.equal(tourRecord.time,240);assert.ok(tourRecord.ghost.length<=300);
  await page.locator('#share-run').click();
  assert.equal(new URL(await page.locator('#share-url').inputValue()).searchParams.get('challenge'),LONG_COURSE);
  assert.deepEqual(errors,[]);
  console.log('Real four-minute tour crosses downtown, harbor and coast, ends at 240s and saves its independent record/ghost/share link.');
}catch(error) {
  console.error('Driving smoke state:',await snapshot().catch(()=>null));await capture('driving-failure');throw error;
}finally{await browser.close();}
