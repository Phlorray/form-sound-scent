import * as T from 'three';

// All lengths in metres. Local centreline runs along -Z.
export function studio(renderer){
  // Soft boxes and a pair of tall windows. Reflected by the glass, not the visible sky.
  const w=256,h=128, data=new Uint16Array(w*h*4);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=i/w,y=j/h;
    const panel=(a,b,rx,ry,k)=> k*Math.exp(-Math.pow(Math.abs(x-a)/rx,8)-Math.pow(Math.abs(y-b)/ry,6));
    const cold=panel(.14,.64,.019,.19,4)+panel(.18,.64,.006,.19,3)+panel(.68,.61,.034,.155,3)+panel(.48,.68,.13,.034,1.8);
    const warm=panel(.85,.64,.016,.13,5.3)+panel(.288,.62,.033,.19,3.4)+panel(.3,.85,.195,.04,2.2);
    const base=.04+.17*Math.pow(y,4)+.16*Math.exp(-Math.pow((y-.22)/.14,2));
    const p=(j*w+i)*4;
    [base+cold*.76+warm,base+cold*.86+warm*.87,base+cold+warm*.72,1].forEach((v,k)=>data[p+k]=T.DataUtils.toHalfFloat(v))
  }
  const a=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType);
  a.mapping=T.EquirectangularReflectionMapping;a.needsUpdate=true;
  const pm=new T.PMREMGenerator(renderer),env=pm.fromEquirectangular(a);
  pm.dispose();a.dispose();return env.texture
}

const vertex=`
varying vec3 wp;
void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`;
const frag=`
varying vec3 wp;
uniform sampler2D noiseMap;
uniform vec3 tint;
uniform float t;
float bell(vec2 v){return exp(-dot(v,v));}
float sq(float a){return a*a;}
float grain(vec2 u){return texture2D(noiseMap,u).r-.5;}
vec3 srgb(vec3 c){return pow(max(c,vec3(0.0)),vec3(2.2));}
#ifdef FLOOR
uniform sampler2D mirror;
uniform mat4 reflectVP;
#endif
void main(){
vec3 p=wp;
vec2 uv=p.xy;
#ifdef SIDE
uv=p.zy;
#endif
#ifdef FLOOR
uv=p.xz;
#endif
float n=grain(uv*.217)*.065+grain(uv*.034)*.12+grain(uv*1.01)*.042+grain(uv*4.1)*.029;
vec3 c;
#ifdef FLOOR
vec3 amb=vec3(.161,.165,.18)+tint*.102;
float pool=bell((uv-vec2(0,1.1))*vec2(.29,.23));
c=amb+vec3(.165,.141,.115)*pool;
c+=vec3(.105,.10,.09)*bell((uv-vec2(0,-9.))*vec2(.40,.26));
c+=vec3(.048,.062,.077)*exp(-sq((abs(p.x)-4.35)*.74));
c+=.078*bell((uv-vec2(-5.,-2.3))*.6);
c-=.091*bell((uv-vec2(-5.5,-2.3))*vec2(1.9,1.1));
c+=vec3(.078,.083,.092)*exp(-sq((p.x-.58)*3.5)-sq((p.z+4.)*.29));
c+=vec3(.13,.104,.076)*exp(-sq(p.x*1.21)-sq((p.z+6.)*.4));
c+=.049*exp(-sq((abs(p.x)-3.73)*.88)-sq((p.z+5.)*.43));
c+=tint*.067*exp(-sq((abs(p.x)-2.6+sin(p.z*.8+t*.24)*.6)*1.81)-sq((p.z-.5)*.51));
c*=1.-.57*bell((uv-vec2(5.13,-1.82))*vec2(1.96,.68));
c*=1.-.42*bell((uv-vec2(.0,-11.4))*vec2(1.21,2.38));
c*=.56+.44*smoothstep(.0,1.85,6.-abs(p.x));
c+=n*.54+grain(uv*vec2(.18,1.7))*.043;
vec2 joint=abs(fract(uv/3.+.5)-.5)*3.;
c-=.025*(1.-smoothstep(.0,.006,min(joint.x,joint.y)));
vec4 proj=reflectVP*vec4(wp,1.);
vec2 q=proj.xy/proj.w*.5+.5;
vec2 jitter=texture2D(noiseMap,uv*.6).rg-.5;
float f=clamp(distance(wp,cameraPosition)*.19,0.,2.);
vec3 reflected=textureLod(mirror,clamp(q+jitter*vec2(.018,.052),.002,.998),1.5+f).rgb;
c=mix(c,pow(max(reflected,vec3(0.)),vec3(.4545)),.28+.22*smoothstep(1.,9.,distance(wp,cameraPosition)));
float d=length(uv-vec2(0.,1.2));
c*=1.-.40*exp(-sq(d/1.43))-.32*exp(-sq((d-1.04)/.18));
c*=1.-.46*exp(-sq((p.z+6.)*2.6))*smoothstep(1.26,1.59,abs(p.x));
c*=1.-.25*exp(-sq((p.z-8.)*2.4));
c*=1.-.16*exp(-sq((abs(p.x)-5.84)*1.35));
#else
float h=p.y;
float wall=smoothstep(.0,.22,h)*(.83+.17*smoothstep(0.,1.,h));
float wash=max(0.,1.-abs(h-2.35)*.26);
c=vec3(.079,.101,.128)+vec3(.061,.076,.089)*wash;
c+=tint*.094*wash;
#ifdef SIDE
float l=uv.x;
float pool=exp(-sq((l+2.3)/(.84+max(4.7-h,0.)*.29))-sq((h-2.23)/1.96));
float other=exp(-sq((l-4.8)/1.47)-sq((h-2.25)/2.28));
c+=vec3(.22,.196,.16)*(pool+other*.54);
if(p.x>4.){
 c+=vec3(.097,.081,.054)*bell(vec2((l+1.66)*.55,(h-2.32)*1.4));
 c*=1.-.31*bell(vec2((l+1.82)*.64,(h-.45)*3.));
}
c+=.034*exp(-sq((h-5.4)/.37));
c*=.72+.28*smoothstep(.0,1.,min(8.-l,l+6.));
c+=.038*exp(-sq((h-.24)/.2));
#else
float glow=exp(-sq((abs(p.x)-3.64)/(.40+.21*(5.9-h)))-sq((h-2.88)/1.93));
c+=vec3(.125,.116,.098)*glow;
c+=vec3(.045,.052,.065)*exp(-sq((abs(p.x)-3.55)/1.95)-sq((h-2.3)/2.6));
c*=1.-.33*(1.-smoothstep(.0,.48,abs(p.x)-1.3))*(1.-smoothstep(3.39,3.84,h));
c+=vec3(.04,.05,.065)*exp(-sq((abs(p.x)-1.3)/1.4)-sq((h-3.8)/2.4));
c*=.75+.25*smoothstep(.0,1.2,6.-abs(p.x));
if(p.z < -6.05){
 c=vec3(.212,.232,.255)+.389*vec3(1.,.89,.77)*bell(vec2(p.x*.98,(h-1.83)*.61));
 c+=vec3(.135,.173,.2)*exp(-sq((p.x-1.35)/.24));
}
#endif
float caustic=sin(uv.x*1.247+t*.36+sin(h*.25+t*.37))*.33+sin(uv.x*.57-t*.199)*.26;
c+=.071*tint*exp(-sq((h-4.-caustic)*1.8));
c+=n*.175;
float joints=abs(fract((uv.x+.0)/3.+.5)-.5);
c-=.019*(1.-smoothstep(.0,.0016,joints));
c*=wall*(.53+.47*smoothstep(0.,1.45,6.-h));
#endif
gl_FragColor=vec4(srgb(c),1.);
#include <colorspace_fragment>
}`;

function makeNoise(){
  let seed=32168;
  const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0) / 4294967296);
  const size=512,buf=new Uint8Array(size*size*4);
  for(let k=0;k<2;k++){
    const vals=new Float32Array(size*size);
    for(let n=4;n<=size;n*=2){
      let rnd=Float32Array.from({length:n*n},()=>rng()-.5);
      for(let j=0;j<size;j++)for(let i=0;i<size;i++){
        const x=n*i/size,y=n*j/size,u=x|0,v=y|0,a=x-u,b=y-v;
        const s=(dx,dy)=>rnd[((v+dy)%n)*n+(u+dx)%n];
        vals[j*size+i]+=((s(0,0)*(1-a)+s(1,0)*a)*(1-b)+(s(0,1)*(1-a)+s(1,1)*a)*b);
      }
    }
    for(let i=0;i<vals.length;i++){buf[i*4+k]=T.MathUtils.clamp(128+vals[i]*58,0,255);buf[i*4+3]=255}
  }
  const tex=new T.DataTexture(buf,size,size);tex.generateMipmaps=true;tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;return tex;
}

export function createHall(scene,renderer){
  scene.background=new T.Color(0x182331);scene.environment=studio(renderer);scene.environmentIntensity=.68;
  const hemi=new T.HemisphereLight(0xd8e5ff,0xc6b5a1,.84);scene.add(hemi);
  const sun=new T.DirectionalLight(0xfff2df,1.63);sun.position.set(-3,5,3);scene.add(sun);
  function spot(x,y,z,u,v,w,col,power,angle){
    const light=new T.SpotLight(col,power,12,angle,.83,2);
    light.position.set(x,y,z);light.target.position.set(u,v,w);scene.add(light,light.target);return light
  }
  const table=spot(.6,4.55,2,0,1,1.2,0xffedda,22,.65);

  spot(-3.4,4.4,.1,-5.7,2.14,-2.3,0xffeddd,15,.69);
  const fill=new T.DirectionalLight(0x9bcaff,.44);fill.position.set(1,1,-3);scene.add(fill);
  const grain=makeNoise();
  const mirror=new T.WebGLRenderTarget(640,400,{minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true});
  const back=new T.PerspectiveCamera(),mat=new T.Matrix4();
  const un={t:{value:0},noiseMap:{value:grain},mirror:{value:mirror.texture},reflectVP:{value:mat},tint:{value:new T.Vector3(.45,.59,.98)}};
  function concrete(d){return new T.ShaderMaterial({vertexShader:vertex,fragmentShader:frag,defines:d,uniforms:un,side:T.DoubleSide})}
  const front=concrete({}),side=concrete({SIDE:1});
  const basic=color=>new T.MeshBasicMaterial({color}),regular=(color,metalness=.08,roughness=.8)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const recess=regular(0x11181e), graphite=regular(0x2b333d),silver=regular(0x939292,.82,.29),lit=basic(0xfff2d7);
  const cube=new T.BoxGeometry(1,1,1);
  function box(x,y,z,w,h,d,material){const o=new T.Mesh(cube,material);o.scale.set(w,h,d);o.position.set(x,y,z);scene.add(o);return o}
  const floor=new T.Mesh(new T.PlaneGeometry(12.2,22),concrete({FLOOR:1}));floor.rotation.x=-Math.PI/2;floor.position.z=-2;scene.add(floor);
  box(0,6.15,0,12.2,.3,16.4,regular(0x161d26));
  box(0,3,8.1,12,6,.2,front);
  for(const s of [-1,1]){
    box(s*6.1,3,1,.2,6,14,side);
    box(s*3.65,3,-6.1,4.7,6,.2,front);
    box(s*1.445,1.809,-6.36,.32,3.618,.748,graphite);
    box(s*3.66,.031,-5.98,4.72,.062,.035,recess);
    box(s*5.985,.035,1,.035,.07,14,recess);
    box(s*5.985,5.66,1,.035,.028,14,recess);
    box(s*5.979,5.642,1,.035,.012,14,silver);
    box(s*2.62,2,-9.2,.2,4,5.6,side);
    box(s*1.298,1.77,-6.63,.022,3.54,.021,s===1?basic(0xb5c5d7):silver);
    // Flush ceiling loudspeakers mounted against the track.
    for(const z of [-5.69,6.88]){
      box(s*5.58,5.956,z,.52,.088,.39,recess);
      box(s*5.58,5.906,z,.46,.014,.33,graphite);
    }
    box(s*4.66,5.91,1,.055,.1,14,recess);
    for(const z of [-4,-1,2,5]){
      const cyl=new T.Mesh(new T.CylinderGeometry(.075,.075,.27,16),graphite);
      cyl.rotation.z=s*-.36;cyl.position.set(s*4.66,5.74,z);scene.add(cyl);
      const lens=new T.Mesh(new T.CircleGeometry(.064,16),lit);
      lens.rotation.x=Math.PI/2;lens.position.y=-.137;cyl.add(lens)
    }
  }
  box(0,4.81,-6.1,2.6,2.38,.2,front);box(0,3.7,-6.36,3.21,.168,.748,graphite);
  box(0,2,-12.11,5.2,4,.2,front);box(0,3.94,-9.5,5.2,.15,6,graphite);
  const stone=regular(0xb5b1ac,.045,.39),trim=regular(0xc1a986,.75,.31);
  stone.onBeforeCompile=s=>{
    s.uniforms.veins={value:grain};
    s.vertexShader='varying vec3 stoneP;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      stoneP=position;`);
    s.fragmentShader='varying vec3 stoneP;uniform sampler2D veins;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uvRock=vec2(stoneP.x+stoneP.y*.42,stoneP.z+stoneP.y*.63);
      vec2 warp=texture2D(veins,uvRock*.32).rg-.5;
      vec2 v=texture2D(veins,uvRock*vec2(.33,.84)+warp*.078).rg-.5;
      float fine=texture2D(veins,uvRock*3.8).r-.5;
      float l=uvRock.y*3.8-uvRock.x*1.75+v.x*.86+warp.y*1.16+fine*.055;
      float pulse=abs(sin(l*3.14159));
      float seam=exp(-pulse*21.)*.28+exp(-pulse*4.)*.11;
      diffuseColor.rgb*=1.+v.y*.19+fine*.037-seam*(.68+.45*warp.x);
      diffuseColor.rgb+=vec3(.09,.072,.045)*exp(-abs(sin(l*3.14159+.21+v.y))*24.);`)
  };
  function seat(x,z,len,yaw){
    const group=new T.Group();group.position.set(x,0,z);group.rotation.y=yaw;scene.add(group);
    function slab(length,width,r,y,h,bevel,material){
      const a=length/2-bevel,b=width/2-bevel,outline=new T.Shape();
      outline.moveTo(-a+r,-b);outline.lineTo(a-r,-b);
      outline.absarc(a-r,-b+r,r,-Math.PI/2,0);outline.lineTo(a,b-r);
      outline.absarc(a-r,b-r,r,0,Math.PI/2);outline.lineTo(-a+r,b);
      outline.absarc(-a+r,b-r,r,Math.PI/2,Math.PI);outline.lineTo(-a,-b+r);
      outline.absarc(-a+r,-b+r,r,Math.PI,1.5*Math.PI);
      const g=new T.ExtrudeGeometry(outline,{depth:h-2*bevel,bevelSegments:4,curveSegments:8,bevelSize:bevel,bevelThickness:bevel});
      g.rotateX(-Math.PI/2);const mesh=new T.Mesh(g,material);mesh.position.y=y+bevel;group.add(mesh)
    }
    slab(len-.42,.32,.09,0,.037,.004,recess);
    slab(len-.38,.34,.10,.037,.331,.012,graphite);
    slab(len-.34,.36,.11,.368,.009,.002,trim);
    slab(len-.29,.38,.115,.377,.016,.002,recess);
    slab(len,.51,.132,.393,.092,.014,stone);
  }
  seat(0,-11.42,1.84,0);seat(5.13,-1.82,2.45,Math.PI/2);
  const signage=new T.Group();signage.visible=false;scene.add(signage);
  const textCanvas=document.createElement('canvas');
  textCanvas.width=1536;textCanvas.height=768;
  const cx=textCanvas.getContext('2d'),img=new Image();
  img.onload=()=>{
    cx.shadowOffsetY=5;cx.shadowBlur=5;cx.shadowColor='#101419';
    cx.drawImage(img,192,80,1152,374);
    cx.textAlign='center';cx.fillStyle='#f8f0da';cx.font='48px "Segoe UI",sans-serif';
    cx.fillText('F O R M      S O U N D      S C E N T',768,547);
    cx.fillStyle='#e5dbc2';cx.font='32px "Segoe UI",sans-serif';
    cx.fillText('A I E 3 9 0 5      ·      2 0 2 6',768,665);
    const plate=new T.CanvasTexture(textCanvas);plate.colorSpace=T.SRGBColorSpace;plate.anisotropy=8;
    const title=new T.Mesh(new T.PlaneGeometry(2.57,1.285),new T.MeshBasicMaterial({map:plate,transparent:true,depthWrite:false,opacity:.89}));
    title.position.set(5.994,2.28,-1.82);title.rotation.y=-Math.PI/2;signage.add(title)
  };
  img.src=new URL('../assets/sign.svg',import.meta.url).href;
  box(0,.035,7.98,12,.07,.035,recess);
  // A shallow lit reveal at the end of the opposite wall.
  box(0,2,7.97,3.4,4,.05,recess);box(0,1.96,7.92,3.24,3.9,.07,graphite);
  box(0,3.94,7.875,3.24,.014,.025,lit);
  const dir=new T.Vector3(),up=new T.Vector3(),aim=new T.Vector3();
  let last=-10;
  return {grain,signage,draw(camera,t,m,low){
    un.t.value=t;un.tint.value.set(.32+.38*m.joy+.65*m.anger+.25*m.fear,.43+.35*m.joy-.11*m.anger,.75+.21*m.sad-.42*m.anger+.19*m.fear);
    fill.color.setRGB(.24+.68*m.anger+.2*m.joy,.47+.14*m.joy-.32*m.anger,1.-.72*m.anger);
    fill.intensity=.52+m.pulse*.09;
    if(t-last>(low?.27:.09)||back.position.distanceToSquared(aim.set(camera.position.x,-camera.position.y,camera.position.z))>.04||Math.abs(camera.fov-back.fov)>.2){
      back.fov=camera.fov;
      last=t;
      let w=low?256:512;const h=Math.round(w/camera.aspect);
      mirror.setSize(w,Math.min(h,800));
      floor.visible=false;back.projectionMatrix.copy(camera.projectionMatrix);back.position.copy(camera.position);back.position.y*=-1;
      camera.getWorldDirection(dir);dir.y*=-1;up.set(0,1,0).applyQuaternion(camera.quaternion);up.y*=-1;
      back.up.copy(up);back.lookAt(aim.copy(back.position).add(dir));back.updateMatrixWorld();
      mat.multiplyMatrices(back.projectionMatrix,back.matrixWorldInverse);
      renderer.setRenderTarget(mirror);renderer.render(scene,back);renderer.setRenderTarget(null);floor.visible=true;
    }
    renderer.render(scene,camera);
  }};
}
