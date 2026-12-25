export function createDrivingAudio(context) {
  const master=context.createGain(),engine=context.createOscillator(),motor=context.createGain();
  const wind=context.createBufferSource(),windGain=context.createGain(),filter=context.createBiquadFilter();
  const limiter=context.createDynamicsCompressor();
  limiter.threshold.value=-16;limiter.ratio.value=8;
  master.gain.value=0;master.connect(limiter).connect(context.destination);
  engine.type='triangle';motor.gain.value=0;
  engine.connect(motor).connect(master);engine.start();
  const buffer=context.createBuffer(1,context.sampleRate*2,context.sampleRate);
  const samples=buffer.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  wind.buffer=buffer;wind.loop=true;windGain.gain.value=0;
  filter.type='lowpass';filter.frequency.value=700;
  wind.connect(filter).connect(windGain).connect(master);wind.start();
  let beat=0,nextBeat=0,active=false;
  function silence() {
    if(!active)return;
    active=false;
    master.gain.setTargetAtTime(0,context.currentTime,.025);
    nextBeat=0;
  }
  function note(frequency,time,length,volume,type='sine') {
    const oscillator=context.createOscillator(),gain=context.createGain();
    oscillator.type=type;oscillator.frequency.value=frequency;
    gain.gain.setValueAtTime(0,time);
    gain.gain.linearRampToValueAtTime(volume,time+.012);
    gain.gain.exponentialRampToValueAtTime(.0001,time+length);
    oscillator.connect(gain).connect(master);
    oscillator.start(time);oscillator.stop(time+length+.02);
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
  }
  return {silence,update(state,enabled) {
    if(!enabled||state.phase!=='playing'||context.state!=='running') {silence();return;}
    const now=context.currentTime,speed=Math.hypot(state.vx,state.vz),combo=state.combo;
    if(!active){master.gain.setTargetAtTime(.55,now,.06);active=true;}
    const bicycle=state.vehicle==='bike',heavy=state.vehicle==='truck'||state.vehicle==='offroad';
    engine.type=state.vehicle==='moto'?'sawtooth':bicycle?'sine':'triangle';
    engine.frequency.setTargetAtTime((heavy?35:state.vehicle==='moto'?80:55)+speed*(bicycle?7:4)+(state.boosting?28:0),now,.08);
    motor.gain.setTargetAtTime(bicycle?Math.min(.018,speed*.0008):.025+Math.min(.04,speed*.001),now,.08);
    windGain.gain.setTargetAtTime(Math.min(.05,speed*.0012)+(state.braking?.015:state.gripRecovery>0?.012:0),now,.08);
    filter.frequency.setTargetAtTime((state.braking?1200:500)+speed*25,now,.1);
    if(!nextBeat||nextBeat<now-.2)nextBeat=now;
    if(nextBeat<now+.08) {
      const step=beat++%8,root=[110,130.81,146.83,130.81][Math.floor(beat/8)%4];
      note(root*(step%2?2:1),nextBeat,.18,.065,'triangle');
      if(combo>=3)note(root*[4,5,6,8][step%4],nextBeat,.13,.025);
      if(step%2===0)note(55,nextBeat,.09,.08);
      nextBeat+=60/(96+combo*9)/2;
    }
  }};
}
