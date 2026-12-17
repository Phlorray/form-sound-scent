// "折返 / Refractions" • a live chamber miniature in 6/8.
// One conductor, four orchestrations. Bowed strings and horn: VSCO 2 CE (CC0).
const keys=['joy','sad','anger','fear'];
// Bass, moving inner voice, suspended third, cantus; the open D/A frame lets
// different modes share the pedal while the third occasionally shifts by a semitone.
const roots=[38,43,47,45,38,43,40,45];
const joy  =[[62,66,69,76],[59,62,69,74],[59,66,69,73],[57,64,71,76],[62,66,69,78],[59,62,69,76],[59,64,67,74],[57,64,69,71]];
const dusk =[[57,62,65,69],[55,62,65,70],[54,59,62,69],[57,62,64,69],[53,57,62,72],[55,62,65,69],[52,59,62,67],[57,62,64,71]];
const order=[0,1,2,3,4,5,6,7,4,1,6,3,2,5,0,7];
const samples={};
export class Chamber{
  constructor(){this.active=false;this.weights=[1,0,0,0];this.env=0;this.volume=.68}
  init(){
    const c=this.ctx=new AudioContext({latencyHint:'interactive'});
    this.master=c.createGain();this.master.gain.value=0;
    const comp=c.createDynamicsCompressor();
    comp.threshold.value=-16;comp.knee.value=10;comp.ratio.value=3;comp.attack.value=.02;comp.release.value=.23;
    this.an=c.createAnalyser();this.an.fftSize=1024;this.buffer=new Float32Array(this.an.fftSize);
    this.pan=c.createStereoPanner();this.direct=c.createGain();
    this.master.connect(comp).connect(this.an).connect(this.pan).connect(this.direct).connect(c.destination);
    const wet=c.createGain();wet.gain.value=.33;
    const reverb=c.createConvolver(),ir=c.createBuffer(2,Math.floor(c.sampleRate*3.7),c.sampleRate);
    // Short stone gallery early reflections, long low-passed tail.
    let seed=1487;
    for(let k=0;k<2;k++){
      let a=ir.getChannelData(k),prev=0;
      for(let j=0;j<a.length;j++){
        const time=j/c.sampleRate;
        seed=(seed*16807)%2147483647;
        prev=.67*prev+.33*(seed/1073741824-1);
        a[j]=time<.022?0:prev*Math.exp(-time*1.83)*Math.min(1,(time-.022)*30)
      }
    }
    reverb.buffer=ir;
    const soft=c.createBiquadFilter();soft.frequency.value=4700;
    reverb.connect(soft).connect(wet).connect(this.master);
    this.bus=keys.map((_,i)=>{
      const g=c.createGain();g.gain.value=this.weights[i];g.connect(this.master);g.connect(reverb);return g
    });
    const source=new URL('../assets/samples/',import.meta.url);
    this.loaded=fetch(new URL('manifest.json',source)).then(r=>r.json()).then(meta=>Promise.all(Object.values(meta.instruments).flat().filter(a=>a.instrument!=='trombone'&&(a.dynamic==='soft'||a.id==='cello-50-strong'||a.id==='horn-53-strong')).map(async a=>{
      const b=await (await fetch(new URL(a.url,source))).arrayBuffer();
      samples[a.id]={...a,b:await c.decodeAudioData(b)};
    }))).catch(e=>console.warn('Sample fallback',e));
  }
  async toggle(){
    if(!this.ctx)this.init();
    const c=this.ctx;
    this.active=!this.active;clearTimeout(this.sleep);
    if(this.active){
      await c.resume();
      if(!this.timer){
        // A slow sample download must not prevent muting or delay the synth.
        await Promise.race([this.loaded,new Promise(resolve=>setTimeout(resolve,1200))]);
        if(!this.active||this.timer)return;
        this.time=c.currentTime+.04;this.step=0;
        this.timer=setInterval(()=>this.tick(),70);this.tick()
      }
    }else this.sleep=setTimeout(()=>{if(!this.active)c.suspend()},840);
    this.level(this.volume);
  }
  level(n){
    this.volume=n;
    if(this.master)this.master.gain.setTargetAtTime(this.active?n*.89:0,this.ctx.currentTime,.13)
  }
  update(m,dt,camera){
    this.weights=keys.map(k=>m[k]);
    if(!this.ctx||!this.active)return .1+.05*Math.sin(performance.now()*.002);
    this.bus.forEach((g,i)=>g.gain.setTargetAtTime(Math.pow(this.weights[i],.78),this.ctx.currentTime,.09));
    if(camera){
      const {x,z}=camera.position,a=camera.rotation.y,len=Math.hypot(x,z+.6);
      const p=(-x*Math.cos(a)+(z+.6)*Math.sin(a))/Math.max(1,len);
      this.pan.pan.setTargetAtTime(p*.37,this.ctx.currentTime,.13);
      this.direct.gain.setTargetAtTime(.76+.28*Math.exp(-len*.2),this.ctx.currentTime,.27);
    }
    this.an.getFloatTimeDomainData(this.buffer);
    let e=0;
    for(const x of this.buffer)e+=x*x;
    e=Math.min(.96,Math.sqrt(e/this.buffer.length)*7.1);
    this.env+=(e-this.env)*(1-Math.exp(-dt*(e>this.env?13:4)));
    return this.env
  }
  tone(i,part,n,t,len,amp,pan,attack=.14){
    const c=this.ctx,env=c.createGain(),pos=c.createStereoPanner();pos.pan.value=pan;
    env.connect(pos).connect(this.bus[i]);
    let end=t+len;
    env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(amp,t+attack);
    const synth=part==='felt'||part==='glass'||part==='deep';
    if(synth)env.gain.exponentialRampToValueAtTime(.00008,end);
    else{
      const tail=Math.min(.72,len*.43);
      env.gain.setValueAtTime(amp*.90,end-tail);env.gain.linearRampToValueAtTime(0,end);
    }
    const variant=part.endsWith('!')?'strong':'soft',name=part.replace('!','');
    let pick;
    if(!synth)for(let a of Object.values(samples))if(a.instrument===name&&a.dynamic===variant&&(!pick||Math.abs(a.midi-n)<Math.abs(pick.midi-n)))pick=a;
    if(pick){
      const src=c.createBufferSource();src.buffer=pick.b;
      src.playbackRate.value=2**((n-pick.midi)/12);
      src.loop=true;src.loopStart=pick.loopStartSeconds;src.loopEnd=pick.loopEndSeconds;
      src.connect(env);src.start(t);src.stop(end+.03)
    }else{
      const ratios=part==='felt'?[1,2.002,3.005,4.014]:part==='glass'?[1,2.005,4.21]:[1,2.001];
      ratios.forEach((ratio,j)=>{
        const src=c.createOscillator(),g=c.createGain();
        src.frequency.value=440*2**((n-69)/12)*ratio;
        g.gain.value=part==='felt'?[.253,.126,.058,.017][j]:[.25,.062,.021,.012][j];
        src.connect(g).connect(env);src.start(t);src.stop(end+.02)
      });
    }
  }
  tick(){
    const c=this.ctx;if(!this.active)return;
    if(this.time<c.currentTime-.1)this.time=c.currentTime+.025;
    while(this.time<c.currentTime+.48){
      let [a,b,d,f]=this.weights;
      let q=.343*a+.465*b+.277*d+.395*f, step=this.step++,bar=Math.floor(step/6),s=step%6;
      let j=order[bar%order.length],pitch=roots[j],A=joy[j],B=dusk[j],t=this.time;
      this.time+=q;
      // Quiet variations on every return; full voices stay phase-aligned when the listener blends.
      const voice=(i,part,n,len,vol,pan,attack,lag=0)=>this.tone(i,part,n,t+lag,q*len,vol,pan,attack);
      if(!s){
        voice(0,'cello',pitch+12,7.9,.62,-.28,.45);
        voice(0,'violin',A[2],7,.44,.22,.55,.055);
        voice(0,'felt',A[0],6,.67,-.33,.013);
        voice(1,'cello',pitch+12,7.9,.72,-.28,.58);
        voice(1,'horn',B[0],6,.33,.24,.47,.16);
        voice(1,'violin',B[3],5.7,.42,.08,.46);
        voice(2,'horn!',pitch+12,5.4,.49,-.14,.24);
        voice(2,'cello!',pitch+12,3.5,.64,.24,.11);
        voice(2,'deep',pitch-2,5,.43,.06,.05);
        voice(3,'cello',pitch+12,8,.59,-.25,.46);
        voice(3,'violin',B[2]+12,7,.26,.32,.63);
        voice(3,'deep',pitch,7,.38,.08,.21)
      }
      if(s===1||s===3||s===4&&bar%2===0){
        voice(0,'felt',A[s===1?1:s===3?3:2]+(bar%4===3&&s===3?-12:0),5,s===3?.48:.37,.20,.016,.021);
      }
      if(s===2){
        if(bar%2===0)voice(0,'horn',A[1]-12,8,.32,.07,.49);
        voice(1,'felt',B[2],6,.39,-.06,.039);
        if(bar%2===1)voice(3,'glass',B[3]+13,8,.15,-.47,.11);
      }
      if(s===3){
        voice(2,'cello!',pitch+(bar%3?19:17),2.95,.46,.28,.13);
        voice(2,'horn',B[0],3.6,.4,-.21,.12);
        voice(3,'violin',B[2]+(bar%2===0?11:7),4.4,.22,-.31,.54,.04);
        if(bar%2===0)voice(1,'violin',B[2],7,.31,-.31,.57);
      }
      if(s===4&&bar%3!==1)voice(1,'felt',B[1],5,.28,.2,.03);
      if(s===1&&bar%8>=4)voice(0,'violin',A[3],4.2,.22,-.06,.33);
      if(s===2&&bar%4===2)voice(1,'glass',B[3]+7,9,.105,.34,.024);
      if(s===1&&bar%3===0)voice(2,'violin',B[1]+7,7,.26,.31,.22);
      if(s===5&&bar%2===1)voice(2,'felt',pitch+24,2,.78,-.2,.01);
      if(s===5&&bar%4===2)voice(0,'glass',A[3]+5,7,.14,-.24,.05);
      if((s===1&&bar%2||s===4)&&bar%3!==2)voice(3,'felt',B[1]+12,4,.27,s===4?.54:-.45,.046)
    }
  }
}
