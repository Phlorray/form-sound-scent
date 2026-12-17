import {createWorld} from './world.js';
import {navigation} from './walk.js';
import {Chamber} from './score.js';
import {languages} from './language.js';
import {colorist} from './palette.js';

const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on));

// The model uses the unanimated SVG. Only the header gets these slow changes
// to the extremities of the strokes. Keep the counters and stems in place.
async function animateSignature(){
  const response=await fetch(new URL('../assets/sign.svg',import.meta.url));
  if(!response.ok)return;
  const svg=new DOMParser().parseFromString(await response.text(),'image/svg+xml').documentElement;
  if(svg.nodeName!=='svg')return;
  svg.setAttribute('aria-hidden','true');
  const tips=[
    [[319,176,0,-10],[375,162,0,-6],[540,183,1,-2],[572,169,2,-7],[582,181,1,-7],[569,199,1,-8]],
    [[510,238,3,9],[568,230,1,7],[553,236,1,6],[729,98,3,-8],[692,54,-1,-5],[697,81,0,-6]],
    [[697,174,0,9],[731,166,0,5],[730,163,0,5],[891,87,2,-11],[861,118,2,-6],[862,129,2,-6],[892,142,1,5]]
  ];
  svg.querySelectorAll('path').forEach((p,i)=>{
    const d=p.getAttribute('d');
    function shift(k){
      let copy=d;
      for(const [x,y,dx,dy] of tips[i])copy=copy.replaceAll(x+' '+y,(x+dx*k)+' '+(y+dy*k));
      return copy
    }
    const a=document.createElementNS(svg.namespaceURI,'animate');
    a.setAttribute('attributeName','d');a.setAttribute('values',[shift(-.6),shift(.85),shift(-.6)].join(';'));
    a.setAttribute('calcMode','spline');a.setAttribute('keySplines','.42 0 .58 1;.42 0 .58 1');
    a.setAttribute('dur',[5.9,6.7,5.4][i]+'s');a.setAttribute('begin',(-1.5*i)+'s');a.setAttribute('repeatCount','indefinite');p.append(a)
  });
  $('#brand img').replaceWith(document.importNode(svg,true))
}
if(!matchMedia('(prefers-reduced-motion:reduce)').matches)animateSignature().catch(()=>{});
let world,count=12,guest=1,joined=0,developing=false,joinTimer,current=0,guided=false;
const ctx=new Chamber(),about=$('#about'),palette=$('#palette'),mix=$('#mix');
let quiet=false,toastTimer,viewTimer;
const config=new URLSearchParams(location.search);
if([8,12,16].includes(+config.get('bottles')))count=+config.get('bottles');
let lang=config.get('lang');
if(!languages[lang]||!['en','zh'].includes(lang)){
  try{lang=localStorage.getItem('gallery-lang')}catch{}
  if(!['en','zh'].includes(lang))lang='zh'
}
let t=languages[lang],target=[1,0,0,0],m={joy:1,sad:0,anger:0,fear:0,pulse:0};
const renderMood=colorist(Math.max(0,languages.en.moods.findIndex(k=>k.toLowerCase()===config.get('mood'))),w=>target=w);
function tell(s){
  clearTimeout(toastTimer);$('#notice').textContent=s;$('#notice').classList.add('show');
  toastTimer=setTimeout(()=>$('#notice').classList.remove('show'),2300)
}
const prefs=$('#prefs'),settings=$('#settings');
const defaults={art:true,rig:false,wall:false,reader:true,sensor:true,burst:true};
const options={...defaults};
function apply(){
  document.body.classList.toggle('art-title',options.art);
  all('[data-art]').forEach(b=>pressed(b,b.dataset.art===String(options.art)));
  all('[data-opt]').forEach(b=>b.setAttribute('aria-checked',String(options[b.dataset.opt])));
  all('[data-vials]').forEach(b=>pressed(b,+b.dataset.vials===count));
  world?.configure(options)
}
function changeCount(n){
  world.setCount(n);count=n;
  renderMood(t,lang,count);apply();
  if(current===3)credit(current)
}
all('[data-art]').forEach(b=>b.onclick=()=>{options.art=b.dataset.art==='true';apply()});
all('[data-opt]').forEach(b=>b.onclick=()=>{
  const key=b.dataset.opt;options[key]=!options[key];apply()
});
all('[data-vials]').forEach(b=>b.onclick=()=>changeCount(+b.dataset.vials));
$('#defaults').onclick=()=>{Object.assign(options,defaults);changeCount(12)};
prefs.onclick=()=>{
  const opened=!settings.hidden;shut();
  if(!opened){settings.hidden=false;prefs.setAttribute('aria-expanded',true);settings.scrollTop=0}
};
function shut(){
  const wasOpen=!about.hidden||!palette.hidden||!settings.hidden;
  about.hidden=palette.hidden=settings.hidden=true;
  prefs.setAttribute('aria-expanded',false);
  mix.setAttribute('aria-expanded',false);
  return wasOpen
}
function showAbout(){
  const opened=!about.hidden;shut();if(!opened)about.hidden=false
}
mix.onclick=()=>{
  const opened=!palette.hidden;shut();
  if(!opened){palette.hidden=false;mix.setAttribute('aria-expanded',true)}
};
$('#intro').onclick=$('#brand').onclick=showAbout;
all('.close').forEach(b=>b.onclick=shut);
function clean(){
  shut();quiet=!quiet;$('#controls').inert=quiet;document.body.classList.toggle('clean',quiet);
  if(quiet){$('#room').focus();tell(t.restore)}
}
$('#hide').onclick=clean;
function full(){
  if(!document.fullscreenElement)document.documentElement.requestFullscreen().catch(()=>tell(t.noFull));
  else document.exitFullscreen()
}
if(!document.fullscreenEnabled)$('#full').hidden=true;
$('#full').onclick=full;
const audio=$('#audio');
function showAudio(){
  audio.setAttribute('aria-label',ctx.active?t.stop:t.start);pressed(audio,ctx.active);
  audio.querySelector('span').textContent=audio.getAttribute('aria-busy')==='true'?t.tuning:ctx.active?t.playing:t.start
}
async function sound(){
  pendingStart=false;
  const request=++audioRequest;
  try{
    const task=ctx.toggle();
    audio.setAttribute('aria-busy',String(ctx.active&&!ctx.timer));
    showAudio();await task;
  }catch(e){
    if(request===audioRequest){ctx.active=false;tell(t.error)}
    console.warn(e)
  }finally{
    if(request===audioRequest){audio.removeAttribute('aria-busy');showAudio()}
  }
}
let pendingStart=true,audioRequest=0;
function startScore(){
  try{ctx.init()}catch{pendingStart=false;return}
  const playIfAllowed=()=>{
    if(pendingStart&&ctx.ctx.state==='running')sound()
  };
  ctx.ctx.addEventListener('statechange',playIfAllowed);
  playIfAllowed();
  // A blocked AudioContext must resume inside a trusted user gesture.
  function unlock(event){
    if(!pendingStart||audio.contains(event.target)||event.target.id==='level'||event.code==='KeyM')return;
    if(event.type==='pointerdown'&&event.pointerType!=='mouse')return;
    if(event.type==='keydown'&&(event.ctrlKey||event.metaKey||event.altKey))return;
    if(event.isTrusted)sound()
  }
  for(const event of ['pointerdown','pointerup','touchend','keydown','click'])window.addEventListener(event,unlock,true)
}
audio.onclick=sound;
$('#level').oninput=e=>{
  const v=Number(e.target.value);
  e.target.style.setProperty('--level',v+'%');$('output').textContent=v;
  ctx.level(v/100);if(v&&!ctx.active)sound()
};
function updatePortrait(){
  const b=$('#join');if(!b)return;
  b.firstChild.style.backgroundPosition=(guest%5)*25+'% '+Math.floor(guest/5)*100/3+'%';
  b.lastChild.textContent=developing?t.waiting:joined?t.next:t.join;
  b.lastChild.textContent+=joined&&joined<6?'  '+joined+'/6':'';
  b.disabled=developing;$('#reset').hidden=!joined
}
function credit(id){
  const el=$('#credit');
  if(!t.art[id]){el.hidden=true;return}
  el.innerHTML='<strong>'+t.art[id]+'</strong><p>'+t.text[id]+'</p>';
  if(id===1){
    el.insertAdjacentHTML('beforeend','<div class="portrait"><button id="join"><i></i><span></span></button><button id="reset">'+t.reset+'</button></div>');
    updatePortrait();
    $('#join').onclick=()=>{
      world.receive(guest);developing=true;joined++;updatePortrait();
      joinTimer=setTimeout(()=>{guest=(guest+7)%20;developing=false;updatePortrait()},590)
    };
    $('#reset').onclick=()=>{
      clearTimeout(joinTimer);world.resetFace();developing=false;joined=0;guest=1;updatePortrait();$('#join').focus()
    }
  }
  if(id===3){
    const box=document.createElement('div');box.className='sizes';
    for(const n of [8,12,16]){
      const b=document.createElement('button');b.textContent=n+t.unit;
      pressed(b,count===n);
      b.onclick=()=>changeCount(n);
      box.appendChild(b)
    }
    el.appendChild(box)
  }
}
function selectView(id){
  current=id;
  all('[data-view]').forEach((b,i)=>pressed(b,id===i));
  clearTimeout(viewTimer);$('#credit').hidden=true;
  credit(id);
  if(t.art[id])viewTimer=setTimeout(()=>{$('#credit').hidden=false},720)
}
function tour(active){
  guided=active;pressed($('#tour'),active);$('#tour span').textContent=active?t.end:t.tour;
  $('#glyph').setAttribute('d',active?'M11 11h10v10H11Z':'M13 10.8l8 5.2-8 5.2Z')
}
function localize(){
  t=languages[lang];document.documentElement.lang=lang==='zh'?'zh-CN':'en';
  $('#notice').classList.remove('show');
  all('[data-t]').forEach(e=>e.textContent=t[e.dataset.t]);
  all('[data-view]').forEach((e,i)=>e.querySelector('span').textContent=t.views[i]);
  for(const [selector,key] of Object.entries({'#room':'room','#prefs':'settings','#intro,#brand':'introButton','#lang':'lang','#full':'full','#hide':'hide','.close':'close','nav':'nav'})){
    all(selector).forEach(el=>{
      el.setAttribute('aria-label',t[key]);if(el.tagName==='BUTTON')el.title=t[key]
    })
  }
  $('#tip').textContent=t.tip;
  credit(current);tour(guided);showAudio();renderMood(t,lang,count);world?.language(lang)
}
$('#lang').onclick=()=>{
  lang=lang==='zh'?'en':'zh';try{localStorage.setItem('gallery-lang',lang)}catch{}
  if(config.has('lang')){
    const url=new URL(location.href);url.searchParams.set('lang',lang);history.replaceState(null,'',url)
  }
  localize()
};
function init(){
  world=createWorld($('#room'),count,lang);
  startScore();
  apply();
  const nav=navigation(world,selectView,tour,()=>quiet,clean,shut);
  all('[data-view]').forEach((b,i)=>b.onclick=()=>{shut();nav.go(i)});
  $('#tour').onclick=()=>{shut();nav.guide()};
  $('#wallview').onclick=()=>{shut();nav.go(5)};
  const idx=['hall','face','sound','scent','reader','bench'].indexOf(config.get('view'));nav.go(Math.max(0,idx),true);
  localize();
  const names=['joy','sad','anger','fear'];names.forEach((k,i)=>m[k]=target[i]);
  if(config.has('clean')){clean();$('#notice').classList.remove('show')}
  const tip=$('#tip');if(idx<=0)tip.classList.add('show');
  requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(()=>tip.classList.remove('show'),5600)));
  window.addEventListener('pointerdown',()=>tip.classList.remove('show'),{once:true});
  window.addEventListener('resize',nav.resize);
  window.addEventListener('keydown',e=>{
    if(e.target.tagName==='INPUT'&&e.key!=='Escape'||e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
    if(e.code==='KeyH')clean();
    if(e.code==='KeyF'&&document.fullscreenEnabled)full();
    if(e.code==='KeyM')sound();
    if(e.key==='Escape'){if(quiet)clean();else if(!shut())nav.go(0)}
    if(/^[0-3]$/.test(e.key)){shut();nav.go(Number(e.key))}
  });
  world.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();tell(t.lost)});
  world.canvas.addEventListener('webglcontextrestored',()=>location.reload());
  let clock=0,prev=performance.now();
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  function frame(now){
    const dt=Math.min(.14,Math.max((now-prev)/1000,0));prev=now;
    clock+=dt*(reduced?.38:1);
    names.forEach((k,i)=>m[k]+=(target[i]-m[k])*(1-Math.exp(-dt*2.4)));
    nav.tick(dt);m.pulse=ctx.update(m,dt,world.camera);world.draw(clock,m);
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame);
  requestAnimationFrame(()=>{document.body.classList.add('ready');setTimeout(()=>$('#load').hidden=true,640)});
}
try{init()}catch(e){console.error(e);$('#load').innerHTML='<img src="./assets/sign.svg" alt="色声香"><p>'+t.gl+'</p>'}
