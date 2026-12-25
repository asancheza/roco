export const COURSES=[
  {id:'night-flow-v1',name:'Night Flow',level:6,vehicle:'roco',description:'Tokyo neon, a yellow apex and an open-sky tunnel.',sections:['launch','sweeper','tunnel','bridge','coast','split']},
  {id:'atlantic-line-v1',name:'Atlantic Line',level:8,vehicle:'moto',description:'A motorbike, ocean bridges and precision forks.',sections:['launch','bridge','sweeper','coast','tunnel','split']},
  {id:'skyline-shift-v1',name:'Skyline Shift',level:10,vehicle:'car',description:'Smooth VIP trips through Dubai and its canal links.',sections:['launch','tunnel','sweeper','split','bridge','coast']},
];
for(const course of [...COURSES])COURSES.push({...course,id:course.id.replace('-v1','-v2'),advanced:true,duration:90});
COURSES.push({id:'harbor-tour-v1',name:'Harbor Tour',level:5,vehicle:'car',advanced:true,duration:240,
  description:'Four minutes: downtown avenues, working harbor and ocean coast.',
  sections:['launch','sweeper','tunnel','split','bridge','split','sweeper','tunnel','coast','sweeper','bridge','coast'],
  districts:['Downtown','Harbor','Coast']});
export const LONG_COURSE='harbor-tour-v1';
export const POWER_COURSE='power-ride-v1';
COURSES.push({id:POWER_COURSE,name:'Power Ride',level:6,vehicle:'roco',advanced:true,powers:true,duration:90,
  description:'Surprise boxes, coins and rival drones. One item: choose when to use it.',
  sections:['launch','sweeper','tunnel','bridge','coast','split']});
export const QUICK_COURSES=COURSES.filter((course)=>course.advanced&&course.duration===90&&!course.powers);
export function poweredCourse(course) {return Boolean(course&&courseFor(course).powers);}
export function courseDuration(course) {return course?courseFor(course).duration??90:90;}
export function advancedCourse(course) {return Boolean(course&&courseFor(course).advanced);}
export function courseDistrict(z,course) {
  const preset=courseFor(course),section=roadSection(z,course);
  return preset.districts?.[Math.floor(section.index/4)%preset.districts.length]??null;
}
export const SECTION_LENGTH=300;
const MIXES=[
  [
    {id:'flow',title:'Trigger 2 Speed Flows',target:2,reward:300},
    {id:'deliveries',title:'Complete 2 jobs',target:2,reward:600},
    {id:'precision',title:'Land a fork or a yellow apex',target:1,reward:900},
  ],
  [
    {id:'forks',title:'Follow 2 complete cyan forks',target:2,reward:600},
    {id:'chain',title:'Chain 2 jobs at 90% care',target:2,reward:600},
    {id:'apexes',title:'Lift turbo for a yellow apex',target:1,reward:600},
  ],
  [
    {id:'contracts',title:'Complete an Express contract',target:1,reward:600},
    {id:'momentum',title:'Yellow apex, then turbo out',target:1,reward:900},
    {id:'combo',title:'Reach a x5 multiplier',target:5,reward:300},
  ],
];
export function courseFor(id) {
  const course=COURSES.find((item)=>item.id===id);
  if(!course)throw new RangeError('Unknown 90-second course');
  return course;
}
export function challengeKey(course,mix) {
  courseFor(course);
  if(!Number.isInteger(mix)||mix<0||mix>=MIXES.length)throw new RangeError('Unknown goal mix');
  return `${course}:${mix}`;
}
export function courseGoals(mix,course=null) {
  if(!Number.isInteger(mix)||mix<0||mix>=MIXES.length)throw new RangeError('Unknown goal mix');
  if(course===POWER_COURSE)return [
    {id:'coins',title:`Collect ${[12,18,12][mix]} coins`,target:[12,18,12][mix],reward:600},
    {id:'targets',title:`Pulse ${[2,1,3][mix]} rival drone${mix===1?'':'s'}`,target:[2,1,3][mix],reward:600},
    {id:'deliveries',title:'Complete 2 jobs',target:2,reward:600},
  ].map((goal)=>({...goal,value:0,done:false}));
  return MIXES[mix].map((goal)=>({...goal,
    ...(course===LONG_COURSE&&goal.id==='deliveries'?{title:'Complete 5 trips',target:5}:{}),
    value:0,done:false}));
}
export function roadSection(z,course) {
  const route=courseFor(course),index=Math.max(0,Math.floor((30-z)/SECTION_LENGTH));
  const start=30-index*SECTION_LENGTH,progress=Math.max(0,Math.min(1,(start-z)/SECTION_LENGTH));
  return {index,start,end:start-SECTION_LENGTH,progress,kind:route.sections[index%route.sections.length],side:index%2?1:-1};
}
export function courseCoach(state) {
  if(!state.course)return '';
  if(state.powers) {
    if(state.elapsed<5)return 'W: drive · E / USE: your item. Collect a surprise box on the main road.';
    if(state.powers.item==='pulse')return 'Pulse ready. Use E with a rival drone ahead; the disc tracks its target.';
    if(state.powers.item)return 'One item equipped. Use E when it helps; occupied slots skip new boxes.';
    return 'Coins recharge turbo. Collect a surprise box; dodge the rival drones.';
  }
  if(advancedCourse(state.course)) {
    if(state.elapsed<5)return 'W / forward: drive. Shift: turbo. B / BRAKE: slow down.';
    if(state.routeLane==='cut')return 'Technical cut: stay on the cyan pavement. Shorter, narrower, no lane bonus.';
    if(state.routeLane==='express')return 'Express road: longer, wider, +10% speed. Carry your momentum.';
  }
  if(state.elapsed<5)return 'Hold W / forward to drive. Add Shift / turbo on the open road.';
  if(state.z>-140&&!state.forks)return 'Optional: follow the whole cyan fork. The main road is always safe.';
  if(!state.delivered&&!state.missedExits)return 'Move onto the green exit. Your job completes automatically.';
  const section=roadSection(state.z,state.course);
  if(section.kind==='sweeper')return state.apexPending===section.index
    ?'Apex nailed. Hold turbo through the end of the yellow section!'
    :advancedCourse(state.course)?'Brake before the yellow apex. Release the brake, then turbo out.'
    :'Follow the yellow line. Release turbo at the apex, then accelerate out.';
  if(state.missedExits&&!state.delivered)return 'Missed an exit? Keep going and take the next green one.';
  if(!state.contracts&&state.elapsed<35)return 'Choose 2 / Express for a bigger fare, or keep the nearby Local job.';
  return {launch:'Build your multiplier on the open road.',tunnel:'Open-sky tunnel. Keep your line and carry speed.',
    bridge:'Elevated link. Look ahead and keep the steering smooth.',coast:'Coastal stretch. Recharge or chase another Speed Flow.',
    split:'Precision forks pay more. Take the cyan line only if you want the risk.'}[section.kind];
}
export function readChallengeLink(search) {
  const params=new URLSearchParams(search),course=params.get('challenge');
  if(course===null)return null;
  const mix=Number(params.get('mix')??'0');
  if(!/^[0-2]$/.test(params.get('mix')??'0'))throw new RangeError('Unknown goal mix');
  challengeKey(course,mix);
  const target=params.get('target');
  if(target!==null&&!/^(0|[1-9]\d{0,6})$/.test(target))throw new RangeError('Invalid score to beat');
  return {course,mix,target:target===null?null:Number(target)};
}
export function challengeURL(base,course,mix,score=null) {
  challengeKey(course,mix);
  if(score!==null&&(!Number.isInteger(score)||score<0||score>9999999))throw new RangeError('Invalid score to share');
  const url=new URL(base);
  url.search='';url.hash='';
  url.searchParams.set('challenge',course);url.searchParams.set('mix',String(mix));
  if(score!==null)url.searchParams.set('target',String(score));
  return url.href;
}
