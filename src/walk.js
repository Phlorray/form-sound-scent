import * as T from 'three';
const {clamp,lerp,degToRad}=T.MathUtils;
const bez=t=>t*t*(3-2*t);
const V=(...a)=>new T.Vector3(...a);
const near=(a,b)=>a.distanceTo(b);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;

// Safe horizontal movement on either side of the island and into the alcove.
function constrain(p,from){
  const x=p.x,z=p.z;
  p.z=clamp(z,-10.56,7.6);
  p.x=clamp(x,-5.54,5.54);
  if(z< -5.55){
    const gap=z< -7.1?1.98:.97;
    if(Math.abs(from.x)>gap&&from.z>=-5.55)p.z=-5.55;
    else p.x=clamp(x,-gap,gap);
  }else if(from.z< -5.55&&Math.abs(x)>.97)p.x=clamp(x,-.97,.97);
  if(p.x< -4.78&&Math.abs(z+2.3)<1.21)p.x=-4.78;
  if(p.x>4.55&&Math.abs(z+1.82)<1.58)p.x=4.55;
  const radius=Math.hypot(x,z-1.2);
  if(radius<1.47){const angle=Math.atan2(x,z-1.2);p.x=1.47*Math.sin(angle);p.z=1.2+1.47*Math.cos(angle)}
  return p
}
export function navigation(world,onView,onTour,clean,restore,onTouch){
  const {canvas,camera:cam}=world;
  const keys=new Set(),points=new Map();
  let view=0,flight=null,yaw=0,pitch=0,desired=50,pinch=0,tour=false,elapsed=0,stage=0;
  const portrait=()=>cam.aspect<1.05;
  function pose(id,drift=0){
    const p=portrait(),r=cam.aspect;
    const distance=Math.max(1,.64/r);
    const shots=[
     [[0,1.79,7.42],[0,p?1.56:1.71,.0],p?Math.max(48,2*Math.atan(.219/r)*180/Math.PI):r<1.53?56:51],
     [[p?-1.25:-1.87,1.86,-1.53+drift],[-5.65,p?2.03:2.06,-2.30],p?Math.min(72,46*distance):54],
     [[p?2.41:1.28,2.08,p?1.70:2.31],[0,p?2.23:2.45,-.6],p?Math.min(78,51*distance):40],
     [[p?-1.19:0,p?2.19:2.14,p?3.51:3.68],[0,p?.90:1.10,1.2],p?Math.min(78,54*distance):40],
     [[4.33,1.64,-1.64],[5.96,1.67,-1.82],p?48:36],
     [[1.87,1.65,-1.15],[5.96,1.68,-1.82],p?Math.min(82,Math.max(56,2*Math.atan(.31/r)*180/Math.PI)):53]
    ];
    const [pos,dst,angle]=shots[id],eye=V(...pos),center=V(...dst);
    if(id!==1)eye.x+=drift;
    const d=center.clone().sub(eye).normalize();
    return {eye,yaw:Math.atan2(-d.x,-d.z),pitch:Math.asin(d.y),angle,center}
  }
  function mark(id){view=id;onView(id)}
  function setTour(b){tour=b;onTour(tour);elapsed=0}
  function stop(){if(flight)desired=cam.fov;flight=null;if(tour)setTour(false)}
  function move(p,duration){
    const a=cam.position.clone(),b=p.eye;
    const path=[a],delta=b.clone().sub(a),o=V(0,1.2,1.2);
    let lambda=clamp(((o.x-a.x)*delta.x+(o.z-a.z)*delta.z)/(delta.x**2+delta.z**2||1),0,1);
    if(Math.hypot(a.x+delta.x*lambda,a.z+delta.z*lambda-1.2)<1.46){
      const x=(a.x+b.x>0?1:-1)*1.87;
      if((b.z-1.2)*(a.z-1.2)<0){
        if(Math.abs(a.z-1.2)>1.3)path.push(V(x,1.72,1.2+1.42*Math.sign(a.z-1.2)));
        path.push(V(x,1.72,1.2+1.42*Math.sign(b.z-1.2)));
      }else path.push(V(x,1.72,1.2+1.72*Math.sign(b.z-1.2)))
    }
    if(a.z<-5.7&&b.z>-5.5)path.splice(1,0,V(0,1.7,-6.36),V(0,1.7,-5.31));
    if(b.z<-5.7&&a.z>-5.5)path.push(V(0,1.7,-5.31),V(0,1.7,-6.36));
    path.push(b);
    const curve=new T.CatmullRomCurve3(path);
    flight={curve,p,progress:0,duration:reduce?.01:duration,yaw,pitch,fov:cam.fov};
    desired=p.angle
  }
  function go(i,instant=false,guided=false){
    if(!guided)setTour(false);
    mark(i);const p=pose(i,guided?-.34:0);
    if(instant){
      flight=null;cam.position.copy(p.eye);yaw=p.yaw;pitch=p.pitch;desired=p.angle;cam.fov=desired;cam.updateProjectionMatrix();cam.rotation.set(pitch,yaw,0);return;
    }
    move(p,guided?4.1:clamp(.88+near(cam.position,p.eye)*.146,1.05,2.25))
  }
  function guide(){
    if(tour){stop();return}
    setTour(true);stage=0;go(1,false,true);
  }
  const itinerary=[1,2,3,0];
  function tick(dt){
    if(keys.size){
      const x=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
      const z=(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0);
      if(x||z){
        const v=V(x,0,z).normalize().applyAxisAngle(V(0,1,0),yaw);
        const next=cam.position.clone().addScaledVector(v,dt*2.05);
        cam.position.copy(constrain(next,cam.position));
      }
    }
    if(flight){
      const f=flight;f.progress+=dt/f.duration;
      const t=bez(Math.min(1,f.progress));
      cam.position.copy(constrain(f.curve.getPointAt(t),cam.position));
      yaw=f.yaw+wrap(f.p.yaw-f.yaw)*t;pitch=lerp(f.pitch,f.p.pitch,t);
      cam.fov=lerp(f.fov,f.p.angle,t);cam.updateProjectionMatrix();
      if(t>=1){flight=null;elapsed=0}
    }else if(tour){
      elapsed+=dt;
      const v=itinerary[stage],poseNow=pose(v,lerp(-.34,.34,bez(Math.min(1,elapsed/6.8))));
      cam.position.copy(poseNow.eye);yaw=poseNow.yaw;pitch=poseNow.pitch;
      if(elapsed>6.8){
        if(++stage===itinerary.length){setTour(false);go(0)}
        else go(itinerary[stage],false,true)
      }
    }else if(Math.abs(cam.fov-desired)>.005){
      cam.fov=lerp(cam.fov,desired,1-Math.exp(-dt*11));cam.updateProjectionMatrix()
    }
    cam.rotation.set(pitch,yaw,0)
  }
  function free(){stop();mark(-1)}
  function gap(){const [a,b]=points.values();return Math.hypot(a.x-b.x,a.y-b.y)}
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    points.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:0});
    if(points.size>1){pinch=gap();for(const q of points.values())q.moved=30}
  });
  canvas.addEventListener('pointermove',e=>{
    const p=points.get(e.pointerId);if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    p.x=e.clientX;p.y=e.clientY;p.moved+=Math.abs(dx)+Math.abs(dy);
    if(p.moved<5)return;
    if(view!==-1||flight)free();
    if(points.size>1){const n=gap();desired=clamp(desired*pinch/Math.max(1,n),22,83);pinch=n;return}
    const k=degToRad(cam.fov)/innerHeight*(e.pointerType==='touch'?1.78:1.34);
    yaw+=dx*k;pitch=clamp(pitch+dy*k,-1.32,1.44)
  });
  canvas.addEventListener('pointercancel',e=>points.delete(e.pointerId));
  canvas.addEventListener('pointerup',e=>{
    const p=points.get(e.pointerId);points.delete(e.pointerId);
    if(!p||p.moved>=5)return;
    if(clean()){restore();return}
    if(onTouch())return;
    const hit=world.pick(e.clientX,e.clientY);
    if(typeof hit==='number'){go(hit);return}
    if(hit&&hit.z<8.2&&hit.z>-12&&Math.abs(hit.x)<6.1&&(hit.z>=-6||Math.abs(hit.x)<1.4)){
      free();hit.y=1.66;
      const target=constrain(hit,cam.position);
      move({eye:target,pitch:clamp(pitch,-.16,.16),yaw,angle:portrait()?60:53},clamp(.48+near(cam.position,target)*.24,.68,3.3))
    }else if(tour)stop()
  });
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();free();desired=clamp(desired+e.deltaY*.03,22,84)
  },{passive:false});
  window.addEventListener('keydown',e=>{
    if(e.target.tagName==='INPUT'||e.ctrlKey||e.altKey||e.metaKey)return;
    if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){
      e.preventDefault();if(!e.repeat){free();keys.add(e.code)}
    }
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();points.clear()});
  return {go,guide,tick,stop,resize(){world.resize();if(view>=0&&!tour)go(view,true)}}
}
