import * as THREE from 'three';

// "Matter in suspension" — an installation-scale reading of the rolled
// surface in work/exhibition-source/static/music-visual.mjs. Metres, Y up.
// The sheet and the four cable shoes use the same parametric position.
const form = /* glsl */`
uniform vec4 mood; // joy, sadness, anger, fear
uniform float phase, pressure;
mat2 turn(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c,s,-s,c);
}
vec3 silk(vec2 st) {
  float t = phase, u = st.x, v = 2.0*st.y-1.0;
  float j = mood.x, s = mood.y, a = mood.z, f = mood.w;
  float middle = 1. - v*v;
  float tension = smoothstep(.4,1.,v);
  float swell = (.56 + .23*sin(t*.73) + .21*sin(t*1.31))*(1.-tension);
  float arc = 4.56 - .63*j + .75*s + .65*a + .94*f;
  float angle = 1.65 + (u - .5)*(arc - .41*swell);
  float w = angle + .18*sin(.82*t + 1.41*v);
  float crest = sin(2.25*w - v*2.04 + t);
  float fold = sin(5.15*angle - v*3.4 + .69*t + .7*crest);
  float pleat = sin(7.5*angle - v*4.2 + t*1.32);
  float wave = (.115+.05*j)*crest + (.049+.028*a)*fold
             + (.011+.043*a)*pleat/sqrt(.84+pleat*pleat);
  // A low wave crosses the middle; only the free edge picks up the tremble.
  wave += pressure*.061*middle*sin(4.*w-4.2*v-t*1.5);
  wave += .021*f*sin(13.0*angle-9.*v-3.6*t)*smoothstep(.4,1.,-v);
  float curl = v*v*(.12 + .087*sin(2.*angle + v + .52*t));
  float r = .585 + wave*(1. - .57*tension) + curl + .048*swell;
  r *= 1. - .23*f*(.6 + .4*sin(1.6*angle-t*.6));
  float h = .445 + .09*sin(angle*1.57-.52) + .061*cos(angle*2.74+.3*t);
  float y = v*h + .073*sin(3.4*angle - 2.2*v + .5*t)
          + .09*j*middle - .13*s*(1.-st.y) + .04*swell;
  vec3 p = vec3(cos(angle)*r, y, sin(angle)*r);
  p.xz = turn(.59*y + .38*f*v + .15*sin(2.*v-.55*t) - .22)*p.xz;
  p.yz = turn(-.22)*p.yz;
  p.x *= 1.08 + .15*j - .245*s - .13*f;
  p.y *= .98 + .26*s - .105*a;
  p.z *= .87;
  p.xy = turn(.28 - .1*j + .07*a - .39*f + .075*sin(.58*t))*p.xy;
  return p;
}
`;

const vertex = /* glsl */`
varying vec3 n, eye;
varying vec2 weave;
void main() {
  vec3 p = silk(uv);
  vec3 dx = silk(uv + vec2(.0004, 0.)) - p;
  vec3 dy = silk(uv + vec2(0., .0004)) - p;
  n = normalize(mat3(modelMatrix)*cross(dy,dx));
  vec4 wp = modelMatrix * vec4(p,1.);
  eye = cameraPosition - wp.xyz;
  weave = uv;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const fragment = /* glsl */`
uniform vec4 mood;
uniform float phase, pressure;
varying vec3 n, eye;
varying vec2 weave;

// Filter the weave at oblique angles to avoid moiré during a walk-around.
float filament(float coord) {
  float resolvable = 1.-smoothstep(.15,.65,fwidth(coord));
  return resolvable*(pow(.5+.5*cos(coord*6.283185),6.)-.2256);
}
float lobe(float x, float k) {return exp2(-x*x*k);}
void main() {
  vec3 N = normalize(n);
  vec3 V = normalize(eye), R = reflect(-V,N);
  vec2 st = weave;
  float j=mood.x,s=mood.y,a=mood.z,f=mood.w;
  float edge = pow(1.-clamp(abs(dot(V,N)),0.,1.),2.7);
  float aperture = min(min(st.x,1.-st.x)*2.65,min(st.y,1.-st.y));
  float selvedge = 1. - smoothstep(.0008,.0023+fwidth(aperture)*.86,aperture);
  float warp = filament(st.x*386.+.052*sin(st.y*34.));
  float weft = filament(st.y*163.+.09*sin(st.x*55.));
  float rib = filament(st.x*98.+.108*sin(st.y*11.+st.x*19.));
  float yarn = 1. + .51*warp + .34*weft + .27*rib;
  float fold = .5+.5*sin(13.*st.x+2.*st.y-.8*phase);
  float pressureWave = lobe(st.y-.5-.24*sin(6.*st.x-phase*1.4),58.);

  vec3 dye = vec3(.115,.392,.84)*j + vec3(.07,.255,.50)*s
           + vec3(.65,.143,.11)*a + vec3(.34,.155,.53)*f;
  vec3 foil = vec3(1.,.71,.385)*j + vec3(.47,.79,.97)*s
            + vec3(1.,.525,.29)*a + vec3(.65,.83,.85)*f;
  vec3 ice = mix(vec3(.6,.81,1.),vec3(1.,.63,.55),a);
  vec3 key = normalize(vec3(-.54,.92,.45));
  float broad = .5+.5*dot(N,key);
  float skylight = lobe(R.y-.65,14.)*(.5+.5*R.z);
  float bounce = lobe(R.y+.5,17.);
  float softbox = abs(dot(R,normalize(vec3(-.6,.87,.27))));
  float strip = (.46*lobe(softbox,80.)+.41*lobe(softbox,900.))*smoothstep(-.45,.75,R.z);
  float seam = lobe(dot(R,normalize(vec3(.87,.39,-.29))),232.)*smoothstep(-.35,.35,R.y);
  float reflection = lobe(R.x+.28,52.)*smoothstep(-.3,.8,-R.z);
  float shade = mix(.69,1.,fold)*(.87+.13*sin(112.*st.x+5.*st.y+phase*.3));

  vec3 col = dye*(.045 + .126*broad*broad + .125*fold + .33*bounce + .4*skylight)*shade;
  col += dye*pressureWave*(.066+pressure*.3);
  col += ice*(.48*reflection+.62*seam+.34*edge);
  col += foil*(strip + .27*edge + .055*skylight)*(.86+.22*pressure);
  col *= yarn;
  col += mix(ice,foil,fold)*(.6*selvedge+.11*lobe(aperture,880.));
  gl_FragColor=vec4(col,clamp(.68+.24*edge+.21*selvedge+.09*fold+.15*strip,0.,1.));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// Fine braided-steel cables run from fixed ceiling grippers to travelling
// clasps on the upper hem. The small drums take up the changing line lengths.
function suspension(uniforms) {
  const points=[], normals=[], anchors=[], faces=[];
  function spindle(anchor, rings) {
    const start=points.length/3, sides=12;
    rings.forEach(([y,r,top],i)=>{
      for(let k=0;k<sides;k++){
        const u=2*Math.PI*k/sides,c=Math.cos(u),s=Math.sin(u);
        points.push(c*r,y,s*r);
        normals.push(c,0,s);
        anchors.push(...anchor,top);
        if(!i)continue;
        const h=start+(i-1)*sides, p=h+k,q=h+(k+1)%sides;
        faces.push(p,p+sides,q,q,p+sides,q+sides);
      }
    });
  }
  for(const anchor of [[.01,.95,-.39],[.31,.57,.76],[.69,-.57,.76],[.99,-.95,-.39]]) {
    spindle(anchor,[[-.006,.0001,0],[.001,.013,0],[.018,.011,0],[.021,.006,0],[.044,.005,0],[.046,.002,0]]);
    spindle(anchor,[[-.067,.002,1],[-.067,.009,1],[-.038,.009,1],[-.03,.04,1],[.003,.04,1]]);
    // Analytic antialiasing keeps sub-pixel steel lines continuous at the entrance.
    const q=points.length/3;
    for(const top of [2,3]) for(const side of [-1,1]) {
      points.push(side,0,0);
      normals.push(0,1,0);
      anchors.push(...anchor,top);
    }
    faces.push(q,q+1,q+2,q+2,q+1,q+3);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geo.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geo.setAttribute('anchor',new THREE.Float32BufferAttribute(anchors,4));
  geo.setIndex(faces);
  uniforms.viewport = {value:new THREE.Vector2(1,1)};
  const rig=new THREE.Mesh(geo,new THREE.ShaderMaterial({
    uniforms,
    side:THREE.DoubleSide,
    transparent:true,
    forceSinglePass:true,
    depthWrite:false,
    vertexShader:form+`
      attribute vec4 anchor;
      uniform vec2 viewport;
      varying float shine;
      varying float wire;
      void main() {
        vec3 grip = silk(vec2(anchor.x,1.));
        vec3 socket = vec3(anchor.y,3.55,anchor.z);
        mat4 mvp=projectionMatrix*modelViewMatrix;
        shine=pow(abs(dot(normal,normalize(vec3(-.5,0.,.74)))),5.);
        wire=2.;
        if(anchor.w>1.5){
          vec4 start=mvp*vec4(grip+vec3(0.,.04,0.),1.);
          vec4 end=mvp*vec4(socket-vec3(0.,.066,0.),1.);
          vec2 direction=normalize((end.xy*start.w-start.xy*end.w)*viewport+vec2(1.e-6));
          vec4 p=mix(start,end,anchor.w-2.);
          float px=max(.95,.002*projectionMatrix[1].y*viewport.y/max(.1,p.w));
          p.xy+=position.x*vec2(direction.y,-direction.x)*2.*px*p.w/viewport;
          wire=position.x;
          gl_Position=p;
        }else{
          gl_Position = mvp*vec4(position+mix(grip,socket,anchor.w),1.);
        }
      }`,
    fragmentShader:`
      varying float shine;
      varying float wire;
      void main(){
        gl_FragColor=vec4(vec3(.087,.096,.12)+vec3(.42,.39,.33)*shine,1.);
        if(wire<1.5)gl_FragColor=vec4(.35,.36,.375,.66*(1.-smoothstep(.05,1.,abs(wire))));
        #include <colorspace_fragment>
      }`
  }));
  rig.onBeforeRender = renderer=>renderer.getDrawingBufferSize(uniforms.viewport.value);
  rig.renderOrder=-1;
  rig.name='Four-point suspension';
  rig.frustumCulled=false;
  return rig;
}

export function createMembrane() {
  const group = new THREE.Group();
  group.name='悬浮声场 · Matter in suspension';
  group.rotation.y=2.39;
  const uniforms = {
    phase: {value: 1.7},
    mood: {value: new THREE.Vector4(1,0,0,0)},
    pressure: {value: 0}
  };
  const geo = new THREE.PlaneGeometry(1.85,1.25,150,74);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(),1.54);
  const sheet = new THREE.Mesh(geo,new THREE.ShaderMaterial({
    uniforms,
    vertexShader:form+vertex,
    fragmentShader:fragment,
    transparent:true,
    side:THREE.DoubleSide,
    depthWrite:false
  }));
  sheet.name='Resonant textile';
  const rig=suspension(uniforms);rig.visible=false;group.add(sheet,rig);
  let previous;
  function update(t,m) {
    const dt=previous===undefined ? 0 : Math.max(0, Math.min(t-previous,.2));
    previous=t;
    uniforms.mood.value.set(m.joy,m.sad,m.anger,m.fear);
    const impulse = THREE.MathUtils.clamp(m.pulse||0,0,1);
    const envelope=uniforms.pressure;
    envelope.value += (impulse-envelope.value)*(1-Math.exp(-dt*(impulse>envelope.value ? 14 : 3)));
    uniforms.phase.value += dt*(.59*m.joy+.28*m.sad+.84*m.anger+.48*m.fear+.15*envelope.value);
  }
  return {group,update,rig};
}
