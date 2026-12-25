function point(state) {
  return [state.elapsed,state.x,state.y,state.z,state.heading].map((n)=>Math.round(n*1000)/1000);
}
export function newReplay(state) {return {interval:0.25,limit:state.course||state.vehicle&&state.vehicle!=='roco'?300:1200,samples:[point(state)]};}
export function captureReplay(replay,state) {
  if(state.elapsed-replay.samples.at(-1)[0]<replay.interval) return;
  replay.samples.push(point(state));
  if(replay.samples.length>=replay.limit) {
    replay.samples=replay.samples.filter((_,i)=>i%2===0);
    replay.interval*=2;
  }
}
export function replayAt(samples,time) {
  if(!samples||samples.length<2||time<samples[0][0]||time>samples.at(-1)[0]) return null;
  let low=0,high=samples.length-1;
  while(high-low>1) {
    const mid=Math.floor((low+high)/2);
    if(samples[mid][0]<=time)low=mid;else high=mid;
  }
  const a=samples[low],b=samples[high],t=(time-a[0])/(b[0]-a[0]);
  const angle=Math.atan2(Math.sin(b[4]-a[4]),Math.cos(b[4]-a[4]));
  return {x:a[1]+(b[1]-a[1])*t,y:a[2]+(b[2]-a[2])*t,z:a[3]+(b[3]-a[3])*t,heading:a[4]+angle*t};
}
export function replayTimeAtZ(samples,z) {
  if(!samples||samples.length<2||!Number.isFinite(z))return null;
  for(let i=1;i<samples.length;i++) {
    const a=samples[i-1],b=samples[i];
    if(b[3]<a[3]&&z<=a[3]&&z>=b[3])
      return a[0]+(b[0]-a[0])*(a[3]-z)/(a[3]-b[3]);
  }
  return null;
}
