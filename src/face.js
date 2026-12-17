import * as THREE from 'three';

// Individually cut and edged plaster plates on a recessed armature.
// Positions & projected texture coordinates are in mount-local metric space.
const url = path => new URL('../assets/face/'+path, import.meta.url).href;
const prelude = /* glsl */ `
  uniform float uClock;
  uniform float uFloat;
  uniform float uArrival;
  uniform vec4 uMix;
  uniform float uDemoStart;
  uniform float uResetAt;
  centroid varying vec3 vBase;
  centroid varying vec4 vEdges, vEdges2;
  centroid varying float vReturn;
  flat varying vec3 vTile;
  flat varying vec3 vContribution;
`;
const deformation = /* glsl */ `
  vec3 transformed = position;
  vBase = position;
  vReturn=detail.y;
  vContribution=visitor;
  vEdges = seams; vEdges2 = seams2;
  float key = detail.x;
  // Rigid motion for each whole tessera, including its bevels and side walls.
  float phase=key*117.9;
  float age=uClock-uArrival-.09*fract(phase);
  float wave=smoothstep(0.,.18,age)*(1.-smoothstep(.18,.85,age));
  float floatAmount=uFloat*pivot.w*(.31+.125*sin(.98*uClock+phase)+.32*wave);
  float a=floatAmount*.36*sin(phase*2.);
  mat2 turn=mat2(cos(a),sin(a),-sin(a),cos(a));
  transformed.xy=pivot.xy+turn*(position.xy-pivot.xy);
  vec2 outward=normalize(pivot.xy+vec2(.0001));
  transformed+=floatAmount*vec3(outward*(.139+.054*cos(phase)),.17+.058*sin(phase));
  transformed.z += (key-.5)*.007;
  vTile = vec3(key, detail.y, 0.);
`;
const helpers = /* glsl */ `
  uniform sampler2D uPortrait;
  uniform vec4 uAlignment[20];
  float mineral(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1167,.0892,.1084));
    q+=dot(q,q.yzx+28.91);
    return fract((q.x+q.y)*q.z);
  }
  float ash(vec2 p){
    vec2 a=floor(p),u=fract(p);u=u*u*(3.-2.*u);
    return mix(mix(mineral(a),mineral(a+vec2(1.,0.)),u.x),
               mix(mineral(a+vec2(0.,1.)),mineral(a+vec2(1.,1.)),u.x),u.y)-.5;
  }
  vec3 faceAt(vec2 q, float id,float blur){
    vec4 cal=uAlignment[int(clamp(id,0.,19.))];
    vec2 uv=cal.xy+q*cal.zw;
    vec2 cell=vec2(mod(id,5.),3.-floor(id*.2));
    return texture2D(uPortrait,(cell+clamp(uv,.025,.975))*vec2(.2,.25),blur).rgb;
  }
`;
const surface = /* glsl */ `
  // A bevel profile rolled over a small radius for the corners of each piece.

  float radius=.007+.006*vTile.x;
  vec4 c1=max(radius-vEdges,0.);
  vec4 c2=max(radius-vEdges2,0.);

  vec4 near4=min(vEdges,vEdges2);
  vec2 near2=min(near4.xy,near4.zw);
  float raw=min(near2.x,near2.y);
  float d=radius-sqrt(dot(c1,c1)+dot(c2,c2))+max(raw-radius,0.);
  float aa=max(fwidth(d)*.76,.00012);
  // Natural wear across adjoining edges keeps the eye sockets and lip
  // line intact. Use object space so wear patterns never track the camera.
  vec2 st=vBase.xy+.084*vBase.z;
  float plaster=sin(17.*st.x+3.*sin(7.*st.y))*cos(22.*st.y-2.*sin(st.x*9.))+.38*sin(28.*st.x-14.*st.y);
  float patina=.39+.61*smoothstep(-.81,.43,plaster);
  vec2 uneven=st+vBase.z*vec2(.28,-.21);
  float fiber=ash(uneven*155.);
  float chalk=ash(uneven*71.);
  d+=.0018*fiber+.0032*chalk;
  float line=(1.-smoothstep(.00071-aa,.00071+aa,d))*patina;
  float join=(1.-smoothstep(.0003,.007+aa,d))*patina;
  float grout=(1.-.42*line-.17*join)*mix(.24,1.,smoothstep(-1.,1.,vTile.y));
  // A little surface tooth; avoid aliasing when seen from far away.
  vec2 grainUV=vec2(vBase.x+vBase.z*.53,vBase.y-vBase.z*.31)*610.;
  float grain=(mineral(floor(grainUV))-.5)*clamp(1.35-length(fwidth(grainUV))*.28,0.,1.);
  float key=vTile.x;
  vec2 q=vBase.xy-vec2(0.,.113);
  // Individual, asynchronous shutters. An idle tessera holds its state for
  // several seconds. No cyclic drift or common transition across the cast.
  float demo=step(0.,uDemoStart);
  float idleClock=mix(uClock,uDemoStart,demo);
  float period=6.5+8.5*mineral(vec2(key*127.,.317));
  float tick=idleClock+period*2.*mineral(vec2(key*501.,.412));
  float n=floor(tick/period);
  float state=mod(n,2.);
  float exposure=mix(1.-state,state,smoothstep(0.,.135,mod(tick,period)));
  float idle=1.-.56*smoothstep(0.,.69,uClock-uDemoStart)*demo;
  exposure*=idle*smoothstep(0.,.3,uClock-uResetAt);
  float idA=floor(20.*mineral(vec2(key*179.,floor((n-1.)*.5))));
  float present=step(-.5,vContribution.x);
  float age=uClock-vContribution.y;
  float fade=smoothstep(0.,.34,age)*present;
  float replacing=step(-.5,vContribution.z);
  float arrived=max(fade,replacing);
  float glint=present*exp(-pow(abs(age-.17-vBase.x*.04-vBase.y*.05)*9.,2.));
  float afterglow=present*smoothstep(.09,.25,age)*(1.-smoothstep(.26,.59,age));
  vec3 previous=faceAt(q,mix(idA,vContribution.z,replacing),mix(1.05,-.4,replacing));
  vec3 portrait=mix(previous,faceAt(q,max(vContribution.x,0.),-.4),fade);
  vec3 tint=uMix.x*vec3(1.,.81,.71)+uMix.y*vec3(.64,.8,1.)+uMix.z*vec3(.99,.57,.48)+uMix.w*vec3(.81,.72,1.);
  float front=smoothstep(.21,.5,vBase.z);
  float projection=mix(front*.68*exposure,mix(.63,.9,front),arrived);
  vec3 hue=clamp(vec3(.14)+sqrt(portrait)*1.16,0.,1.13);
  vec3 tone=mix(hue,vec3(.93,.9,.91),.13)*(.53+.57*tint);
  // Retain the colour and local contrast of each contributor's image. The
  // pale underglaze is still visible in the shadows and on worn edges.
  vec3 imprint=.113+pow(max(portrait,vec3(.0)),vec3(.76))*1.20;
  tone=mix(tone,imprint*(.88+.12*tint),arrived);
  vec3 scatter=mix(vec3(.55,.63,.94),vec3(.98,.76,.71),key);
  float eyeArc=abs(abs(vBase.x)-.325);
  float eyeMask=(1.-smoothstep(.076,.19,eyeArc))*exp(-pow(abs((q.y+.7*eyeArc*eyeArc-.016)/.07),2.));
  float lid = q.y+2.2*eyeArc*eyeArc-.064;
  float lash=(1.-smoothstep(.094,.157,eyeArc))*exp(-pow(abs(lid)/.012,2.));
  float mouthArc=vBase.y+.613+.21*q.x*q.x;
  float softLip=exp(-pow(abs(mouthArc)/.064,2.))*(1.-smoothstep(.11,.23,abs(q.x)));
  float crease=exp(-pow(abs(mouthArc+.003)/.011,2.))*(1.-smoothstep(.11,.23,abs(q.x)));
  float eyeAO=eyeMask*(.71+max(0.,min(1.,q.y*18.)));
  diffuseColor.rgb*=grout*(.95+.084*key+grain*.109+.05*chalk+.06*fiber)*mix(vec3(1.),tone,projection)*(1.-(.35-.14*arrived)*eyeAO-.13*lash-.16*softLip-.38*crease);
  diffuseColor.rgb+=grout*projection*(scatter-.63)*mix(.33,.025,arrived);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.99,.60,.67),softLip*projection*(1.-.74*arrived));
  float edgeLight=(1.-smoothstep(.001,.016+aa,d));
  totalEmissiveRadiance+=vec3(1.,.79,.56)*grout*(glint*(.37+.25*edgeLight)+afterglow*(.06+.11*edgeLight));
`;
const polish = /* glsl */ `
  // Handmade bevel normal in view coordinates, including the eye surfaces.
  vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition);
  vec3 r1=cross(dy,normal), r2=cross(normal,dx);
  float det=dot(dx,r1);
  float height=-.00184*join + .000098*grain+fiber*.00032+chalk*.00039;
  vec3 grad=sign(det)*(dFdx(height)*r1+dFdy(height)*r2);
  normal=normalize(max(abs(det),1.e-12)*normal-grad);
`;

function decode(buffer) {
  const [count,nidx,nb,nbi] = new Uint32Array(buffer,0,4);
  const field=new Int16Array(buffer,16,count*16);
  let cursor=16+count*32;
  const surf=new THREE.BufferGeometry();
  const xyz=new Float32Array(3*count),norm=new Float32Array(3*count);
  const sides=[0,1].map(()=>new Float32Array(4*count)), tiles=new Float32Array(2*count);
  for(let i=0;i<count;i++){
    const k=i*16;
    for(let a=0;a<3;a++){
      xyz[3*i+a]=field[k+a]/(32767*.75);
      norm[3*i+a]=field[k+3+a]/32767;
    }

    tiles[2*i]=field[k+6]/32767;
    tiles[2*i+1]=field[k+7]/32767;
    for(let j=0;j<2;j++)for(let k2=0;k2<4;k2++)sides[j][4*i+k2]=field[k+8+4*j+k2]/65534;
  }
  surf.setAttribute('position',new THREE.BufferAttribute(xyz,3));
  surf.setAttribute('normal',new THREE.BufferAttribute(norm,3));
  sides.forEach((s,i)=>surf.setAttribute(['seams','seams2'][i],new THREE.BufferAttribute(s,4)));
  surf.setAttribute('detail',new THREE.BufferAttribute(tiles,2));
  surf.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer,cursor,nidx),1));
  cursor+=nidx*2;
  const backing=new THREE.BufferGeometry();
  const pos=new Float32Array(new Int16Array(buffer,cursor,nb*3));
  cursor+=nb*6;
  for(let i=0;i<pos.length;i++)pos[i]/=24000;
  backing.setAttribute('position',new THREE.BufferAttribute(pos,3));
  backing.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer,cursor,nbi),1));
  backing.computeVertexNormals();
  return [surf,backing,buildReturn(pos,new Uint16Array(buffer,cursor+2*nbi))];
}

// Six arrivals cover the entire relief. Allocate neighbours in small patches,
// with dedicated first-arrival patches around the eyes, nose and mouth.
function installProjection(surf){
  const {position,detail}=surf.attributes;
  const field=new THREE.BufferAttribute(new Float32Array(position.count*3),3);
  const pieces=new Map();
  for(let i=0;i<position.count;i++){
    field.setXYZ(i,-1,-100,-1);
    const key=detail.getX(i);
    if(!pieces.has(key))pieces.set(key,{sum:new THREE.Vector3(),count:0,vertices:[]});
    const piece=pieces.get(key);
    piece.vertices.push(i);
    if(detail.getY(i)>0){
      piece.sum.x+=position.getX(i);
      piece.sum.y+=position.getY(i);
      piece.sum.z+=position.getZ(i);
      piece.count++;
    }
  }
  const pivot=new THREE.BufferAttribute(new Float32Array(position.count*4),4);
  const pool=[...pieces.values()];
  for(const piece of pool){
    const p=piece.sum.divideScalar(piece.count||1);
    const key=detail.getX(piece.vertices[0]);
    const jitter=Math.abs(Math.sin(key*487.3));
    // Follow the narrowing jaw and keep the brow, mouth and nose in register.
    const width=.85-.25*THREE.MathUtils.smoothstep(-p.y,.22,1.13);
    const radius=Math.hypot(p.x/width,(p.y-.015)/1.20);
    const edge=THREE.MathUtils.smoothstep(radius,.74,.97);
    const weight=edge*(.13+.87*jitter**3);
    for(const i of piece.vertices)pivot.setXYZW(i,p.x,p.y,p.z,weight);
  }
  surf.setAttribute('pivot',pivot);
  const slots=Array.from({length:6},()=>[]);
  function take(x,y,n,slot){
    const dist=({sum:p})=>(p.x-x)**2+(p.y-y)**2;
    pool.sort((a,b)=>dist(a)-dist(b));
    slots[slot].push(...pool.splice(0,n))
  }
  const landmarks=[[-.325,.114],[.325,.147],[.01,-.244],[-.405,-.271],[.405,-.271],[.01,-.61]];
  for(const [x,y] of landmarks)take(x,y,4,0);
  // Golden-angle centres keep the next set spread across the entire mask.
  for(let i=0;pool.length;i++){
    const r=Math.sqrt(((i*37)%97+.5)/97);
    const next=slots.reduce((best,g,j)=>g.length<slots[best].length?j:best,0);
    take(.82*r*Math.cos(i*2.4),1.17*r*Math.sin(i*2.4),3,next)
  }
  for(const g of slots)g.sort((a,b)=>b.sum.y-a.sum.y);
  surf.setAttribute('visitor',field);
  let count=0;
  function add(id,t){
    const slot=slots[count++%slots.length];
    slot.forEach(({vertices},order)=>{
      for(const i of vertices)field.setXYZ(i,id,t+.185*order/slot.length,field.getX(i));
    });
    field.needsUpdate=true;
  }
  add.reset=()=>{
    count=0;
    for(let i=0;i<position.count;i++)field.setXYZ(i,-1,-100,-1);
    field.needsUpdate=true;
  };
  return add;
}
// Fitted stepped reveal. A graphite shell rests on an elliptical wall bracket.
// Each strip follows the actual nonplanar outside contour of the cast.
function buildReturn(points,perimeter){
  const face = new THREE.MeshStandardMaterial({color:0xbdb3a7,roughness:.8,side:THREE.DoubleSide});
  const steel = new THREE.MeshStandardMaterial({color:0xb6aba0,metalness:.68,roughness:.36,side:THREE.DoubleSide});
  const graphite = new THREE.MeshStandardMaterial({color:0x393a40,metalness:.36,roughness:.62,side:THREE.DoubleSide});
  const profile=[
    [1,0,0],[1,.034,0],[.995,.041,0],[.979,.041,1],[.969,.046,1],[.963,.074,1],
    [.929,.08,2],[.905,.15,2],[.869,.245,2],[.875,.257,1],[.875,.287,1],
    [.857,.292,2],[.82,.70,2],[.83,.71,1],[.83,.738,1],[.80,.741,2],[.775,1,2]
  ];
  const coords=[],indexes=[];
  const geometry=new THREE.BufferGeometry();
  for(let i=1;i<profile.length;i++){
    const prev=profile[i-1],curr=profile[i];
    const start=indexes.length,map=new Map();
    const vertex=(k,q)=>{
      const key=k*2+q;
      if(map.has(key))return map.get(key);
      const [scale,t]=q?curr:prev;
      const id=coords.length/3;
      coords.push(points[k*3]*scale,points[k*3+1]*scale,THREE.MathUtils.lerp(points[k*3+2],.053,t));
      map.set(key,id);
      return id;
    };
    for(let j=0;j<perimeter.length;j+=2){
      const a=perimeter[j],b=perimeter[j+1];
      indexes.push(vertex(a,0),vertex(a,1),vertex(b,0),vertex(b,0),vertex(a,1),vertex(b,1));
    }
    const last=geometry.groups.at(-1);
    if(last && last.materialIndex===curr[2])last.count+=indexes.length-start;
    else geometry.addGroup(start,indexes.length-start,curr[2]);
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
  geometry.setIndex(indexes);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry,[face,steel,graphite]);
}

function contactShadow() {
  const mat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vUv;void main(){
      vec2 p=(vUv-.5)*vec2(3.52,3.21);
      p.x*=1.-p.y*.146;
      float a=.63*(1.-smoothstep(.81,1.1,length(p)))+.29*(1.-smoothstep(.81,1.55,length(p-vec2(.063,-.05))));
      gl_FragColor=vec4(.01,.013,.019,a);
    }`
  });
  const o=new THREE.Mesh(new THREE.PlaneGeometry(3.1,3.9),mat);
  o.position.set(.035,-.055,.008);
  o.raycast=()=>{};
  return o;
}
export function createFace() {
  const group=new THREE.Group();
  group.name='群体肖像 · Porcelain relief';
  group.add(contactShadow());
  const mountMat=new THREE.MeshStandardMaterial({color:0x43413c,metalness:.54,roughness:.6});
  const mountingPlate=new THREE.Mesh(new THREE.CylinderGeometry(.76,.76,.065,48),mountMat);
  mountingPlate.rotation.x=Math.PI/2;
  mountingPlate.scale.z=1.31;
  mountingPlate.position.set(0,.042,.033);
  group.add(mountingPlate);
  const atlas=new THREE.TextureLoader().load(url('fictional-faces.png'));
  atlas.colorSpace=THREE.SRGBColorSpace;
  // Left & right pupil-centre X, mean pupil Y, and mouth Y, measured on
  // each original seed portrait (portrait-seeds/manifest.json).
  const alignment=[
    [.365,.6379,.4607,.7395],[.3649,.6218,.4664,.7393],[.365,.6303,.4496,.754],[.376,.6319,.4632,.7297],
    [.3859,.638,.4444,.733],[.374,.6336,.4251,.7021],[.3689,.6347,.4133,.7093],[.3619,.6395,.4222,.7134],
    [.3681,.6218,.4136,.6974],[.3744,.6371,.4377,.7313],[.3663,.6327,.415,.6975],[.3651,.6327,.4309,.7156],
    [.3671,.622,.4225,.6968],[.3696,.6325,.411,.6994],[.3836,.6349,.4206,.6923],[.3703,.6382,.4157,.7072],
    [.3672,.623,.4114,.6958],[.3643,.6213,.4159,.7019],[.3654,.6279,.4191,.7242],[.3754,.6402,.4111,.7047]
  ].map(([l,r,y,lip])=>new THREE.Vector4((l+r)/2,1-y,(r-l)/.65,(lip-y)/.726));
  const uniforms={
    uFloat:{value:0},uArrival:{value:-10},uClock:{value:0},uDemoStart:{value:-1},uResetAt:{value:-100},uMix:{value:new THREE.Vector4(.5,.5,0,0)},
    uAlignment:{value:alignment},
    uPortrait:{value:atlas}
  };
  const ceramic=new THREE.MeshStandardMaterial({
    color:0xe5e0d9,roughness:.86,metalness:0,side:THREE.DoubleSide,envMapIntensity:.27
  });
  ceramic.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=prelude+'attribute vec4 pivot, seams, seams2;attribute vec2 detail;attribute vec3 visitor;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',deformation);
    shader.fragmentShader=prelude+helpers+shader.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n'+surface)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+polish)
      .replace('#include <opaque_fragment>',`
        if(vTile.y<0.){
          float edgeShade=.094+.094*smoothstep(-.19,1.,vReturn)+.021*fiber;
          outgoingLight=mix(outgoingLight*.28,vec3(1.,.883,.86)*edgeShade,.8);
        }
        #include <opaque_fragment>
      `);
  };
  const backingMat=new THREE.MeshStandardMaterial({color:0x655f57,roughness:.85,side:THREE.DoubleSide});
  const queued=[];
  let project;
  group.userData.ready=fetch(url('relief.bin')).then(r=>{
    if(!r.ok)throw new Error('Missing bas-relief mesh '+r.status);
    return r.arrayBuffer();
  }).then(buffer=>{
    const [surf,backing,frame]=decode(buffer);
    project=installProjection(surf);
    for(const id of queued)project(id,uniforms.uClock.value);
    queued.length=0;
    const sculpture=new THREE.Mesh(surf,ceramic);
    sculpture.castShadow=true; sculpture.receiveShadow=true;
    sculpture.name='Fitted plaster pieces';
    group.add(new THREE.Mesh(backing,backingMat),frame,sculpture);
  });
  let floating=false;
  const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
  function update(t,m,realTime=t){
    uniforms.uFloat.value+=((floating&&!reduce?1:0)-uniforms.uFloat.value)*Math.min(1,8*Math.max(0,realTime-uniforms.uClock.value));
    uniforms.uClock.value=realTime;
    uniforms.uMix.value.set(m.joy,m.sad,m.anger,m.fear);
  }
  function receive(index){
    const id=THREE.MathUtils.clamp(Math.floor(Number(index)||0),0,19);
    uniforms.uArrival.value=uniforms.uClock.value;
    if(uniforms.uDemoStart.value<0)uniforms.uDemoStart.value=uniforms.uClock.value;
    if(project)project(id,uniforms.uClock.value);
    else queued.push(id);
  }
  function reset(){
    queued.length=0;
    project?.reset();
    uniforms.uDemoStart.value=-1;
    uniforms.uArrival.value=-10;
    uniforms.uResetAt.value=uniforms.uClock.value;
  }
  return {group,update,receive,reset,float:on=>floating=on};
}
