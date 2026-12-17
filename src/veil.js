import * as T from 'three';

// Three widths of silk, stretched between pairs of tracks. Envelope vanishes at the bindings.
const vs=`
varying vec3 wp;
varying vec2 st;
uniform vec4 ends;
uniform vec4 fall;
uniform vec4 mood;
uniform float pulse;
uniform float t;
uniform float id;
void main(){
  st=uv;
  float u=uv.x, v=uv.y;
  float a=u*3.14159, b=v*3.14159;
  float k=sin(a), off=id*1.462;
  float theta=1.6*a+off-v*1.3;
  float swing=t*.53+off;
  float wave=.54*sin(3.6*a+v*2.2-swing)+.27*sin(1.6*a-b*1.16+swing*.84)+.19*sin(4.7*a+b*1.23+swing*.8);
  float flutter=sin(a*5.+b*2.1-t*1.3)*.5+.5;
  float sag=mix(fall.x,fall.y,v)+.28*sin(theta)*sin(b)+(.5-u)*1.82;
  sag+=mood.y*.16+mood.w*.08*sin(b*2.8-a*3.)-mood.x*.1;
  float y=mix(mix(ends.x,ends.y,v),mix(ends.z,ends.w,v),u)-k*sag;
  y+=k*(.17*sin(theta*2.2+b*.49)+.08*sin(theta*.95+b*1.83)+.035*sin(b*3.+off+u*4.));
  y+=k*(wave*(.29+.14*mood.z)+.065*flutter*mood.z+pulse*.072*cos(2.7*a-t));
  float z=mix(fall.z,fall.w,v)+k*(.30*sin(2.1*a+off+v*2.4)+wave*.14);
  float x=(u-.5)*11.8;
  wp=vec3(x,y,z);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;
const fs=`
varying vec3 wp;
varying vec2 st;
uniform sampler2D fibers;
uniform float id;
uniform float t;
uniform float pulse;
uniform vec4 mood;
void main(){
  vec3 norm=normalize(cross(dFdx(wp),dFdy(wp)));
  vec3 gaze=normalize(cameraPosition-wp);
  float incidence=abs(dot(norm,gaze));
  float rim=pow(1.-incidence,2.);
  float a=st.x,b=st.y;
  float p=b+sin(a*5.6+id*.82+b*2.+t*.35)*.23;
  float sweep=sin(a*8.+id*2.-t*.59+p*2.)*.18+sin(a*3.+t*.32-id*3.)*.28;
  float seam=min(b,1.-b);
  float hem=exp(-seam/max(.0013,fwidth(b)*.76));
  float line1=exp(-abs(b-.41+sweep)*15.);
  float line2=exp(-abs(b-.59+sweep*.87)*6.);
  float line3=exp(-abs(p-.48-sin(t*.28+a*6.+id)*.3)*30.);
  float shine=pow(abs(dot(norm,normalize(gaze+normalize(vec3(.13,.74,-.65))))),9.);
  float lobe=exp(-pow(abs(a-.49-.28*sin(t*.34+id+b*1.23)),2.)*12.);
  vec3 hue=mood.x*vec3(.18,.555,.984)+mood.y*vec3(.132,.39,.84)+mood.z*vec3(.92,.39,.27)+mood.w*vec3(.55,.38,.86);
  float warm=clamp(1.1*sin(a*6.+t*.27+p*1.2+id*3.1)-.55+float(id<.5)*.36,0.,.93);
  vec3 col=mix(hue,vec3(1.,.85,.70),warm);
  float noise=texture2D(fibers,vec2(a*.68,b*3.)).r-.5;
  float weave=(texture2D(fibers,vec2(a*.69,b*13.)).g-.5)*.7+noise*.68;
  float strand=sin(1670.*p)*.032*clamp(1.-fwidth(p)*300.,0.,1.);
  float light=.57*rim+.4*line1+.24*line2+.15*line3+.23*shine+.11*lobe+.66*hem;
  light*=.77+.23*lobe+.11*pulse;
  vec3 c=mix(col,vec3(.94,.96,1.),.16+.53*rim+.27*hem);
  float f=.29+light*.82+strand+weave*.105;
  c=c*f+vec3(.12,.125,.134);
  c=mix(c,vec3(.94,.954,.98),.31*hem+.16*shine);
  float opacity=clamp(.22+light*.78+weave*.16,.1,.91);
  gl_FragColor=vec4(pow(c,vec3(2.2)),opacity);
  #include <colorspace_fragment>
}`;
export function createSilk(scene,grain){
  const uniforms={t:{value:0},pulse:{value:0},mood:{value:new T.Vector4(1,0,0,0)},fibers:{value:grain}};
  const geom=new T.PlaneGeometry(1,1,144,44);
  const metal=new T.MeshStandardMaterial({color:0x677685,metalness:.69,roughness:.35});
  [[5.51,5.84,5.82,5.27,2.06,1.62,.87,3.05],
   [5.74,5.49,5.39,5.8,1.05,1.24,-5.66,-2.17],
   [5.85,5.54,5.61,5.86,1.16,1.48,3.53,6.78]].forEach((cfg,id)=>{
    const ends=new T.Vector4(...cfg.slice(0,4)),fall=new T.Vector4(...cfg.slice(4));
    const mesh=new T.Mesh(geom,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      uniforms:{...uniforms,id:{value:id},ends:{value:ends},fall:{value:fall}},vertexShader:vs,fragmentShader:fs}));
    mesh.frustumCulled=false;mesh.renderOrder=-6;
    mesh.position.z=(cfg[6]+cfg[7])/2;scene.add(mesh);
    for(const s of [0,1]){
      let a=new T.Vector3(s?5.9:-5.9,cfg[s*2],cfg[6]),b=new T.Vector3(a.x,cfg[s*2+1],cfg[7]);
      let rod=new T.Mesh(new T.CylinderGeometry(.015,.015,b.distanceTo(a)+.08,10),metal);rod.position.lerpVectors(a,b,.5);
      rod.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());scene.add(rod);
      for(const p of [a,b]){
        let bracket=new T.Mesh(new T.BoxGeometry(.11,.047,.07),metal);bracket.position.copy(p);bracket.position.x*=1.008;scene.add(bracket)
      }
    }
  });
  let clock=0,last=0;
  return (time,m)=>{
    clock+=(time-last)*(.77+.14*m.joy+.45*m.anger-.18*m.sad);last=time;
    uniforms.t.value=clock;uniforms.pulse.value=m.pulse;
    uniforms.mood.value.set(m.joy,m.sad,m.anger,m.fear)
  }
}
