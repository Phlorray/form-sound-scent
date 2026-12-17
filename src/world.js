import {recognition} from './recognition.js';
import * as T from 'three';
import {createHall} from './hall.js';
import {createSilk} from './veil.js';
import {createFace} from './face.js';
import {createMembrane} from './membrane.js';
import {createScent} from './scent.js';

export function createWorld(host,count=12,lang='zh'){
  const scene=new T.Scene(),renderer=new T.WebGLRenderer({alpha:false,antialias:true,powerPreference:'high-performance'});
  const camera=new T.PerspectiveCamera(50,innerWidth/innerHeight,.035,45);
  camera.rotation.order='YXZ';
  host.appendChild(renderer.domElement);
  let res=1,low=false,last=0,frames=0,warmed=false;
  function resize(){
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.8,Math.sqrt(2750000/(innerWidth*innerHeight)))*res);
    renderer.setSize(innerWidth,innerHeight)
  }
  resize();
  const hall=createHall(scene,renderer);
  const silk=createSilk(scene,hall.grain),face=createFace(),mem=createMembrane();
  let scent=createScent(count,lang);
  function language(next){scent.language(next);lang=next}
  face.group.position.set(-5.99,2,-2.3);face.group.rotation.y=Math.PI/2;
  scent.group.position.set(0,0,1.2);mem.group.position.set(0,2.45,-.6);
  scene.add(face.group,scent.group,mem.group);
  function setCount(n){
    if(n===count)return;
    const next=createScent(n,lang);
    next.group.position.copy(scent.group.position);
    scene.remove(scent.group);
    const old=new Set();
    scent.group.traverse(o=>{
      if(o.isInstancedMesh)old.add(o);
      if(o.geometry)old.add(o.geometry);
      if(o.material){old.add(o.material);if(o.material.map)old.add(o.material.map)}
    });
    for(const asset of old)asset.dispose();
    scent=next;scene.add(next.group);count=n;
  }
  const instruments=recognition(scene);
  function configure(options){
    hall.signage.visible=options.wall;
    hall.signage.position.y=options.reader?.45:0;
    mem.rig.visible=options.rig;
    face.float(options.burst);
    instruments.reader.visible=options.reader;
    instruments.sensor.visible=options.sensor;
  }
  const ray=new T.Raycaster(),floorPlane=new T.Plane(new T.Vector3(0,1,0),0);
  function pick(x,y){
    ray.setFromCamera(new T.Vector2(2*x/innerWidth-1,1-2*y/innerHeight),camera);
    // GPU deformed fabric and the transparent plume have different silhouettes from their base meshes.
    const v=new T.Vector3();
    if(ray.ray.intersectBox(new T.Box3(new T.Vector3(-6,.76,-3.21),new T.Vector3(-5.14,3.24,-1.39)),v))return 1;
    if(ray.ray.intersectBox(new T.Box3(new T.Vector3(-.91,1.84,-1.20),new T.Vector3(.91,3.07,-.03)),v))return 2;
    if(ray.ray.intersectBox(new T.Box3(new T.Vector3(-1.10,.05,.1),new T.Vector3(1.10,1.04,2.30)),v)||ray.ray.intersectSphere(new T.Sphere(new T.Vector3(0,1.22,1.2),.36),v))return 3;
    if(instruments.reader.visible&&ray.ray.intersectBox(new T.Box3(new T.Vector3(5.84,1.34,-2.06),new T.Vector3(6,2,-1.58)),v))return 4;
    return ray.ray.intersectPlane(floorPlane,new T.Vector3())
  }
  function draw(t,m){
    silk(t,m);mem.update(t,m);scent.update(t,m);face.update(t,m,performance.now()*.001);instruments.step(t);
    hall.draw(camera,t,m,low);
    const now=performance.now();frames++;
    if(!last)last=now;
    if(now-last>1900){
      const fps=frames*1000/(now-last);
      window.stats={fps:Math.round(fps),draws:renderer.info.render.calls,tris:renderer.info.render.triangles,res};
      if(warmed&&fps<28&&!low){low=true;res=.86;resize()}
      if(warmed&&fps<18&&res>.7&&innerWidth*innerHeight>840000){res=.70;resize()}
      if(fps>51&&res<1){res=1;low=false;resize()}
      warmed=true;
      frames=0;last=now
    }
  }
  return {camera,resize,draw,pick,configure,setCount,language,receive:id=>face.receive(id),resetFace:()=>face.reset(),canvas:renderer.domElement}
}
