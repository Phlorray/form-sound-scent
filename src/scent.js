import * as T from 'three'
import {mergeGeometries} from '../vendor/three/addons/utils/BufferGeometryUtils.js'

// The eight pump timing scores in static/scent-math.mjs, transposed to bottle order.
// The weights describe an authored blend, not a measurement of airborne concentration.
const essences = [
  ['SWEET ORANGE', 0xf2cd95, .66, [55, 0,25, 0]],
  ['YLANG YLANG',  0xf9e3bd, .79, [20, 0,10, 0]],
  ['LAVENDER',     0xf8eddc, .70, [ 0,45, 0, 0]],
  ['MINT',         0xf6f1e8, .85, [ 0, 0,10,20]],
  ['CEDAR',        0xe3bd8d, .69, [ 0,20,55,30]],
  ['WHITE TEA',    0xf0e0c7, .76, [ 0,25, 0,50]],
  ['LEMON',        0xf8dcac, .82, [15, 0, 0, 0]],
  ['GARDENIA',     0xfbf0db, .70, [10,10, 0, 0]],
  // Virtual extensions. Each additional quartet contributes 25 relative
  // units per mood, so interpolation preserves the intended mix of moods.
  ['BERGAMOT',     0xf6d7a6, .80, [13, 3, 5, 0]],
  ['NEROLI',       0xfaf1d2, .72, [ 9, 8, 0, 4]],
  ['SANDALWOOD',   0xebc798, .64, [ 3,10,12, 7]],
  ['VETIVER',      0xdfb985, .74, [ 0, 4, 8,14]],
  ['FRANKINCENSE', 0xf2dcbb, .77, [ 2, 4, 9, 8]],
  ['ROSE',         0xf3e2c1, .71, [12,12, 0, 0]],
  ['CLARY SAGE',   0xf9efde, .84, [ 3, 7, 2,11]],
  ['JUNIPER',      0xf9eace, .73, [ 8, 2,14, 6]]
]
const names = ['香橙','依兰','薰衣草','薄荷','雪松','白茶','柠檬','栀子花',
  '佛手柑','橙花','檀香','岩兰草','乳香','玫瑰','鼠尾草','杜松子']
const channels = count=>[8,12,16].includes(count)?count:12
const ratio=(i,m)=>{
  const [j,s,a,f]=essences[i][3]
  return j*(m.joy||0)+s*(m.sad||0)+a*(m.anger||0)+f*(m.fear||0)
}
export function getRecipe(count=12,m={}){
  const raw=Array.from({length:channels(count)},(_,i)=>Math.max(0,ratio(i,m)))
  if(!raw.some(Boolean))raw.fill(1)
  const sum=raw.reduce((x,y)=>x+y,0)
  const exact=raw.map(v=>v*100/sum)
  const rounded=exact.map(Math.floor)
  const due=100-rounded.reduce((x,y)=>x+y,0)
  const ids=raw.map((_,i)=>i).sort((a,b)=>(exact[b]-rounded[b])-(exact[a]-rounded[a]))
  for(let i=0;i<due;i++)rounded[ids[i]]++
  return rounded.map((value,i)=>({name:names[i], en:essences[i][0], value}))
}
const tau = 2 * Math.PI
const TOP = .88, R = 1.12, RACK = .805
const WIDTH=.70, HEIGHT=1.12, CHAMBER=.71

// Procedural frost and contact shadows in table coordinates. Keep fine etching legible
// close up without forcing eight label meshes or a second transparent decal pass.
function stock(size){
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  return canvas.getContext('2d')
}
function finish(ctx) {
  const t = new T.CanvasTexture(ctx.canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
function grain(ctx, amount){
  let seed = 1291
  const size = ctx.canvas.width, image = ctx.getImageData(0,0,size,size)
  for (let i=0; i<image.data.length; i+=4){
    seed = Math.imul(seed,1664525) + 1013904223 | 0
    const s = amount * seed / 2147483648
    image.data[i] += s; image.data[i+1] += s; image.data[i+2] += s
  }
  ctx.putImageData(image,0,0)
}
// Bake the limestone's fine veining once. Periodic noise closes the seam
// around the plinth and lets the tablet retain its engraved outer edge.
function mineralSheet(){
  const n=640, ctx=stock(n), img=ctx.createImageData(n,n)
  let seed=4378
  const field=Float32Array.from({length:256*256},()=>{
    seed=Math.imul(seed,1664525)+1013904223|0
    return seed/2147483648
  })
  function noise(x,y,mask){
    const X=Math.floor(x),Y=Math.floor(y)
    let a=x-X,b=y-Y
    a*=a*(3-2*a);b*=b*(3-2*b)
    const i=X&mask,j=(X+1)&mask,k=(Y&255)<<8,l=((Y+1)&255)<<8
    return (1-b)*((1-a)*field[k+i]+a*field[k+j])+b*((1-a)*field[l+i]+a*field[l+j])
  }
  for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++,k+=4){
    const u=x/n,v=y/n
    const warp=.09*noise(2*u,3*v+52,1)+.028*noise(8*u,9*v,7)+.012*noise(16*u,17*v,15)+.003*noise(64*u,58*v,63)
    const U=u+warp, V=v+1.22*warp
    const cloud=noise(U*4,V*6,3)+.46*noise(U*8,V*11,7)+.17*noise(U*24,V*26,7)
    const fissure=cloud+.095*noise(U*64,V*72,63)+.039*noise(U*128,V*109,127)
    const vein=Math.max(0,1-Math.abs(fissure-.21)*6)
    const hairline=Math.max(0,1-Math.abs(fissure-.33)*16)
    const tint=3.9*cloud-9*vein*vein+5*hairline
    img.data[k]=208+tint*1.14;img.data[k+1]=204+tint;img.data[k+2]=202+tint*.81
    img.data[k+3]=255
  }
  ctx.putImageData(img,0,0)
  return ctx.canvas
}
function tableTexture(angles, mineral, lang){
  const size = 2048, ctx = stock(size)
  ctx.drawImage(mineral,0,0,size,size)
  ctx.translate(size*.5,size*.5)
  ctx.scale(size/(2*R),size/(2*R))
  function circle(x, y, r, color, width=0){
    ctx.beginPath();ctx.arc(x,y,r,0,tau)
    if (width) {ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
    else {ctx.fillStyle=color;ctx.fill()}
  }
  function shade(x, y, r){
    const g = ctx.createRadialGradient(x,y,0,x,y,r*1.85)
    g.addColorStop(0,'#211810e8');g.addColorStop(.51,'#19140ff0')
    g.addColorStop(.556,'#201a1582');g.addColorStop(.72,'#301f1326')
    g.addColorStop(1,'#392e2100')
    circle(x,y,r*1.85,g)
  }
  // Broad light from above and to the left. Only the metal caps cast dense
  // shadows, with a lighter skewed penumbra below the glass.
  function penumbra(x,z,r){
    ctx.save()
    ctx.translate(x,z);ctx.rotate(-.76);ctx.scale(1.51,.98)
    const g=ctx.createRadialGradient(0,0,0,0,0,r)
    g.addColorStop(0,'#2c1e1c2e');g.addColorStop(.55,'#33242d16');g.addColorStop(1,'#35242100')
    circle(0,0,r,g)
    ctx.restore()
  }
  penumbra(.095,-.124,.33)
  for(const a of angles)penumbra(Math.sin(a)*RACK+.062,Math.cos(a)*RACK-.08,.133)
  for (const r of [.314, .320, .778, .966, 1.065]) circle(0,0,r,'#6f54367a',.0015)
  for (let i=0;i<192;i++){
    ctx.rotate(tau/192)
    ctx.fillStyle=i%6?'#705d4150':'#8066449e'
    ctx.fillRect(0,1.047,.0015,i%6?.006:.014)
  }
  shade(0,0,.337*CHAMBER)
  angles.forEach((a,i)=>{
    ctx.save()
    ctx.rotate(-a)
    ctx.fillStyle='#62432c77'
    ctx.fillRect(-.004,.23,.008,.50)
    ctx.fillStyle='#f7f0e9'
    ctx.fillRect(-.002,.23,.004,.50)
    shade(0,RACK,.136*WIDTH)
    // Faint tangential caustic below the outer edge of each vessel.
    const caustic=ctx.createRadialGradient(0,RACK+.008,.126*WIDTH,0,RACK+.008,.16*WIDTH)
    caustic.addColorStop(0,'#ffe8c000');caustic.addColorStop(.45,'#ffe8c022')
    caustic.addColorStop(.60,'#fff7da2e');caustic.addColorStop(1,'#ffe8c000')
    circle(0,RACK,.187*WIDTH,caustic)
    ctx.textAlign='center'
    ctx.fillStyle='#513d2e'
    ctx.scale(.001,.001)
    ctx.font=lang==='zh'?'500 23px "Noto Sans SC", "PingFang SC", sans-serif':'500 20px Arial'
    const title=lang==='zh'?names[i].split('').join('  '):essences[i][0].split('').join(' ')
    ctx.fillText(String(i+1).padStart(2,'0')+'    '+title,0,1016,314)
    ctx.restore()
  })
  grain(ctx,4.5)
  return finish(ctx)
}
function surfaceTexture(mineral){
  const ctx = stock(1024)
  const g = ctx.createLinearGradient(0,0,0,1024)
  for(const [p,c] of [[0,'#ceccc9'],[.036,'#eeebe5'],[.5,'#d5d4d4'],[.93,'#b5b6b9'],[1,'#858487']]) g.addColorStop(p,c)
  ctx.fillStyle=g
  ctx.fillRect(0,0,1024,1024)
  ctx.globalAlpha=.62
  ctx.drawImage(mineral,0,0,1024,1024)
  grain(ctx,6)
  const t=finish(ctx)
  t.wrapS=T.RepeatWrapping
  t.repeat.x=3
  return t
}

// A studio light field on the glass. Back-facing studio lights, ceiling, tabletop
// and two soft boxes are represented analytically instead of tracing nested panes.
function optics(oil,uniforms){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    defines:oil?{OIL:1}:{},
    vertexShader:`
      varying vec3 N,V,point;
      varying vec2 st;
      #ifdef OIL
        attribute vec3 shade;
        varying vec3 tint;
      #endif
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        V=cameraPosition-p.xyz;
        N=mat3(modelMatrix)*normal;
        point=position;
        st=uv;
        #ifdef OIL
          tint=shade;
        #endif
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 N,V,point;
      varying vec2 st;
      #ifdef OIL
        varying vec3 tint;
        uniform float feedTime,channelCount,essenceWeights[16];
      #endif
      float bell(float x){return exp(-x*x);}
      float softBox(vec3 r,vec2 dir,float h,float w,float s){
        vec2 xz=normalize(r.xz+vec2(.00001));
        float x=length(xz-normalize(dir));
        return (1.-smoothstep(w,w+s,x))*(1.-smoothstep(.31,.62,abs(h-r.y)));
      }
      void main(){
        vec3 n=normalize(N),v=normalize(V);
        #ifdef OIL
          // The nearest active capillary sends a small ring over the mixing cup.
          // Phase and radius follow the same fall as the instanced droplets.
          if(dot(point.xz,point.xz)<.0142 && n.y>.3){
            float turn=fract(atan(point.x,point.z)/6.2831853)*channelCount;
            float slot=min(channelCount-1.,floor(turn));
            float a=(slot+.5)*6.2831853/channelCount;
            vec2 offset=point.xz-.09585*vec2(sin(a),cos(a));
            float phase=fract(feedTime*.74+slot*.38197-.25);
            float d=length(offset);
            float radial=d-.098*phase;
            float envelope=essenceWeights[int(slot)]*(1.-smoothstep(.18,.73,phase));
            n=normalize(n+vec3(offset.x,0.,offset.y)/max(.001,d)*
              (.12*envelope*bell(radial*69.)*sin(425.*radial)));
          }
        #endif
        vec3 r=reflect(-v,n);
        float f=clamp(1.-dot(n,v),0.,1.);
        float edge=pow(f,3.);
        float h=r.y;
        vec3 window=vec3(.86,.92,1.)*(
          softBox(r,vec2(-.91,.58),.035,.059,.054)*.75+
          softBox(r,vec2(-.76,.72),.06,.011,.019)*.76+
          softBox(r,vec2(.28,-.8),-.01,.037,.036)*.65+
          softBox(r,vec2(.9,-.12),.11,.165,.12)*.24)
          +vec3(1.,.86,.69)*(
          softBox(r,vec2(.85,.65),.02,.036,.026)*.75+
          softBox(r,vec2(-.52,-.85),.4,.18,.034)*.48+
          smoothstep(.934,.99,h)*.32);
        vec3 env=mix(vec3(.21,.27,.375),vec3(.82,.75,.66),1.-smoothstep(-.27,-.055,h));
        float canopy=bell((h-.47-.18*r.x+.095*r.z)*8.);
        env+=vec3(.25,.42,.67)*canopy;
        float w=max(window.r,window.b);
        #ifdef OIL
          // The liquid transmits the pale table at the foot and reflects the
          // darker room at grazing angles. The main wall spans UV 3/7..4/7.
          float y=clamp((st.y*7.-3.),0.,1.);
          float rim=bell((y-.987)*43.);
          float heel=bell((y-.042)*13.);
          float horizon=smoothstep(.64,.84,y-.45*v.y+f*.11);
          float facing=clamp(dot(n,v),0.,1.);
          vec3 transmittance=mix(tint,tint*tint,.35*facing);
          vec3 col=transmittance*(.36+.22*y+.43*heel+.23*rim-.24*horizon);
          vec3 bent=refract(-v,n,.705);
          float caustic=softBox(bent,vec2(.53,-.91),-.14,.053,.22)
            +softBox(bent,vec2(-.42,-.88),-.18,.04,.17);
          // Warm edge absorption through the oil, cooler highlights reflected
          // by the meniscus. Internal reflection lifts the narrow lower lip.
          float lens=bell((y-.08-.10*f)*18.)*smoothstep(.12,.6,f);
          col=col*(.93-.78*f)+caustic*transmittance*(.32-.14*y);
          col+=window*.16+edge*.15*env+transmittance*lens*.38;
          float lip=1.-smoothstep(.851,.876,st.y);
          float pool=bell((r.x+.28*r.z)*5.);
          vec3 surface=tint*(.31+.17*facing+.22*lip)+env*(.125+.11*edge)+window*.4;
          surface+=vec3(.10,.106,.12)*(pool+.77*canopy);
          col=mix(col,surface,smoothstep(.18,.78,n.y));
          float density=clamp(1.-tint.b,0.,.9);
          float opacity=.44+.36*density+.23*f+.13*rim+.15*heel-.08*max(n.y,0.);
          gl_FragColor=vec4(col,clamp(opacity,.45,.95));
        #else
          // The second, slightly offset reflection represents the inner glass
          // wall. Darker edges separate the clear body from the quartz surface.
          float secondary=softBox(r,vec2(-.81,.668),-.06,.01,.024)
            +softBox(r,vec2(.82,.7),-.04,.012,.018);
          float contour=bell((f-.67)*9.);
          float rim=bell((f-.84)*13.);
          vec3 reflectance=env*(.22+edge*.49)+window*.73;
          reflectance+=vec3(.032,.052,.066)*(1.-f)+secondary*.30+rim*.21;
          reflectance*=1.-contour*.5;
          float alpha=clamp(.067+.31*f*f+.47*edge+.64*w+.1*abs(n.y)
            +.21*secondary+.15*contour+.10*canopy,.065,.94);
          // A slight cool body colour, kept away from the polished highlights.
          float haze=(1.-smoothstep(.1,.68,alpha))*(.72+.28*f);
          reflectance=mix(reflectance,vec3(.28,.37,.45),.24*haze);
          gl_FragColor=vec4(reflectance,alpha+.077*haze);
        #endif
        #include <colorspace_fragment>
      }`
  })
}

function plume(){
  // Cylindrical billboard with drifting translucent wisps from the radial vent.
  const material = new T.ShaderMaterial({
    uniforms:{clock:{value:0}, force:{value:0}, breeze:{value:0}, tint:{value:new T.Color(0xffe8cd)}},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      varying vec2 st;
      void main(){
        st=uv;
        vec3 base=modelMatrix[3].xyz;
        vec3 right=normalize(cross(vec3(0.,1.,0.),cameraPosition-base));
        vec3 p=base+vec3(0.,uv.y*.69,0.)+right*(uv.x-.5)*.71;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      uniform float clock,force,breeze;
      uniform vec3 tint;
      float hash(vec2 p){
        vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),a=fract(p);
        a=a*a*(3.-2.*a);
        return mix(mix(hash(i),hash(i+vec2(1,0)),a.x),mix(hash(i+vec2(0,1)),hash(i+1.),a.x),a.y);
      }
      void main(){
        float y=st.y,t=clock;
        float x=st.x-.5-y*(.093*sin(5.*y-t*.84)+.085*sin(10.*y-1.4*t)+breeze*.094);
        vec2 p=vec2(x*9.,y*5.-t*1.3);
        float n=noise(p+noise(p*1.8));
        x+=(n-.5)*(.033+.23*y);
        float width=.05+y*.20;
        float d=x/width;
        float waft=exp(-d*d*1.85)*(.22+n*.67+.32*noise(p*3.1));
        float edge=abs(d-.6*sin(12.*y-1.5*t+2.*n));
        waft+=.14*exp(-edge*edge*14.);
        // Vapour leaves the annular gap then merges into the drifting column.
        float vent=(abs(x)-.078*max(0.,1.-y*10.))/.027;
        waft+=.41*exp(-vent*vent)*(1.-smoothstep(.01,.12,y));
        float a=waft*(1.-smoothstep(.03,.99,y))*smoothstep(.0,.012,y)*(.31+force*.14);
        a*=1.-smoothstep(.36,.49,abs(st.x-.5));
        gl_FragColor=vec4(tint,a);
        #include <colorspace_fragment>
      }`
  })
  const steam=new T.Mesh(new T.PlaneGeometry(.71,.69),material)
  steam.frustumCulled=false
  steam.renderOrder=5
  steam.position.y=TOP+.708
  return steam
}

export function createScent(count=12,lang='zh'){
  count=channels(count)
  const angles=Array.from({length:count},(_,i)=>(i+.5)*tau/count)
  const group = new T.Group()
  group.name='香 · Scent'
  const batches = new Map()
  function add(g,m,x=0,z=0,a=0,y=TOP){
    if(m===satin||m===bright||m===stem){
      const centers=new T.BufferAttribute(new Float32Array(2*g.attributes.position.count),2)
      if(x||z)for(let i=0;i<centers.count;i++)centers.setXY(i,x,z)
      g.setAttribute('originXZ',centers)
    }
    if(a)g.rotateY(a)
    g.translate(x,y,z)
    if(!batches.has(m))batches.set(m,[])
    batches.get(m).push(g)
    return g
  }
  const metal=(color,roughness,metalness=.8)=>new T.MeshStandardMaterial({color,roughness,metalness})
  const satin=metal(0xc7bdb1,.29,.8)
  const bright=metal(0xfde7d2,.185,.84)
  const bevel=metal(0xbfbdbc,.53,.11)
  const stem=metal(0xa69b8a,.27,.72)
  const bronze=metal(0x574738,.47,.66)
  const black=metal(0x201b19,.44,.49)
  const feed = new Float32Array(16), clock = {value:0}
  const blend={essenceWeights:{value:feed},channelCount:{value:count},feedTime:clock}
  const glass=optics(false,{}), oil=optics(true,blend)
  const mineral=mineralSheet()
  const stone=new T.MeshStandardMaterial({map:surfaceTexture(mineral),color:0xd0ced0,roughness:.65})
  const top=new T.MeshStandardMaterial({map:tableTexture(angles,mineral,lang),color:0xdedcdb,roughness:.57,metalness:.08})
  function language(next){
    if(next===lang)return
    const previous=top.map
    top.map=tableTexture(angles,mineral,next)
    lang=next
    previous.dispose()
  }
  // The glow beneath each socket follows the proportions in the selected blend.
  // An inlaid light guide leads from that socket to the corresponding drip nozzle.
  top.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,blend)
    shader.fragmentShader='uniform float essenceWeights[16]; uniform float channelCount; uniform float feedTime;\n'+
      shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 p=(vMapUv-.5)*vec2(2.24,-2.24);
        float turn=fract(atan(p.x,p.y)/6.2831853)*channelCount;
        float index=floor(turn);
        float flow=essenceWeights[int(min(channelCount-1.,index))];
        float radius=length(p);
        float lateral=radius*(fract(turn)-.5)*6.2831853/channelCount;
        vec2 delta=vec2(lateral,radius-.805);
        float glow=exp(-abs(length(delta)-.091)*39.);
        float lead=fract(feedTime*.74+index*.38197);
        float arc=abs(radius-mix(.82,.205,lead));
        float line=(1.-smoothstep(.0015,.0045,abs(lateral)))*
          smoothstep(.236,.259,radius)*(1.-smoothstep(.704,.722,radius));
        outgoingLight+=flow*vec3(1.,.598,.243)*
          (.31*glow+(.11+.75*exp(-arc*22.))*line);
        #include <opaque_fragment>
      `)
  }
  // Tall strip lights as seen in machined metal, including the brushed falloff
  // orthogonal to the lathe marks. The room map supplies the softer reflections.
  for(const mat of [satin,bright,stem])mat.onBeforeCompile=(shader)=>{
    shader.vertexShader='varying vec3 metalPoint; attribute vec2 originXZ;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        metalPoint=position-vec3(originXZ.x,0.,originXZ.y);
      `)
    shader.fragmentShader='varying vec3 metalPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 viewRay = reflect(-normalize(vViewPosition),normal);
      vec3 ray=inverseTransformDirection(viewRay,viewMatrix);
      float width=abs(ray.y);
      vec2 xz=normalize(ray.xz+0.00001);
      float brush=pow(max(0.,dot(xz,vec2(-.838,.546))),20.)*.34
        +pow(max(0.,dot(xz,vec2(.794,.608))),48.)*.42
        +pow(max(0.,dot(xz,vec2(-.423,-.906))),13.)*.32
        +pow(max(0.,dot(xz,vec2(.679,-.734))),65.)*.5;
      outgoingLight=outgoingLight*.82 + brush*diffuseColor.rgb*(1.-smoothstep(.3,.88,width));
      // Subtle brushed highlights follow the machining direction. Suppress
      // high frequencies in the distance to prevent temporal aliasing.
      float axis=length(metalPoint.xz);
      float upward=abs(inverseTransformDirection(normal,viewMatrix).y);
      float zone=mix(metalPoint.y,axis,smoothstep(.3,.9,upward));
      float detail=(1.-smoothstep(.001,.004,fwidth(zone)));
      outgoingLight*=1.+detail*(.04*sin(zone*2380.)+.028*sin(zone*3251.));
      // The recessed lip of the cap catches the edge of the ceiling light.
      float ringShade=smoothstep(.953,.985,metalPoint.y)*(1.-smoothstep(.994,1.03,metalPoint.y));
      float seat=exp(-abs(metalPoint.y-.924)*96.)*(.6+.4*upward);
      outgoingLight*=1.-.16*seat-.12*ringShade;
      outgoingLight+=vec3(.061,.083,.108)*exp(-pow(abs(ray.y-.63)*5.,2.));
      vec3 highlight=max(outgoingLight-.57,vec3(0.));
      outgoingLight=min(outgoingLight,vec3(.57))+.40*(1.-exp(-highlight*2.5));
      #include <opaque_fragment>
    `)
  }
  const glow=new T.MeshBasicMaterial({color:0xffddb2})
  const lathe=(profile,n=64)=>new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),n)
  // Quarter-circle fillet in world space. Compensate for the separate radial
  // and vertical scales of the two families of glassware before revolving.
  function shoulder(wall, shelf, radius, sx, sy, steps){
    return Array.from({length:steps+1},(_,i)=>{
      const a=i*Math.PI/(2*steps)
      return [wall-radius*(1-Math.cos(a))/sx, shelf-radius*(1-Math.sin(a))/sy]
    })
  }
  function ring(r,y,w,n=96){
    return new T.TorusGeometry(r,w,5,Math.min(n,Math.ceil(11+r*305))).rotateX(Math.PI/2).translate(0,y,0)
  }
  function flange(r,y,h,b=.0015,n=64){
    return lathe([[0,y],[r-b,y],[r,y+b],[r,y+h-b],[r-b,y+h],[0,y+h]],Math.min(n,Math.ceil(12+r*270)))
  }
  function liquid(r,base,h,color,n=48){
    const g=lathe([[0,base],[r-.008,base],[r-.003,base+.002],[r,base+.008],[r,h],[r-.001,h+.0003],[r-.004,h-.002],[0,h-.002]],n)
    const colors=new T.BufferAttribute(new Float32Array(3*g.attributes.position.count),3)
    const c = new T.Color(color)
    for (let i=0;i<colors.count;i++)colors.setXYZ(i,c.r,c.g,c.b)
    g.setAttribute('shade',colors)
    return g
  }

  // Recessed foot with a warm seam and a bullnose top. A separate machinable
  // bronze service ring permits access to the pumps beneath the upper slab.
  add(flange(1.063,.0,.043,.003,160),black,0,0,0,0)
  add(ring(1.062,.032,.003,160),glow,0,0,0,0)
  const side=lathe([[1.073,.036],[1.109,.036],[1.117,.038],[1.12,.042],[1.12,.836],[1.119,.84],[1.114,.844],[1.10,.844]],160)
  for(let i=0;i<side.attributes.uv.count;i++)side.attributes.uv.setY(i,(side.attributes.position.getY(i)-.036)/.808)
  add(side,stone,0,0,0,0)
  add(flange(1.113,.842,.008,.001,160),bronze,0,0,0,0)
  add(ring(1.112,.846,.0016,160),bright,0,0,0,0)
  add(lathe([[1.102,-.032],[1.117,-.032],[1.12,-.029],[1.12,-.01],[1.119,-.005],[1.116,-.0015],[1.111,-.0002],[1.106,0]],160),bevel)
  const slab = new T.CircleGeometry(1.108,160).rotateX(-Math.PI/2)
  const uv=slab.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,.5+slab.attributes.position.getX(i)/(2*R),.5-slab.attributes.position.getZ(i)/(2*R))
  add(slab,top)

  const indicators=new T.InstancedMesh(ring(.117*WIDTH,.014*HEIGHT,.0024,48),new T.MeshBasicMaterial(),count)
  group.add(indicators)
  const drops=new T.InstancedMesh(new T.SphereGeometry(.0044,10,7),bright.clone(),count)
  drops.frustumCulled=false
  group.add(drops)
  const chamber=(g,m,a=0)=>add(g.scale(CHAMBER,1,CHAMBER),m,0,0,a)
  angles.forEach((a,i)=>{
    const x=RACK*Math.sin(a),z=RACK*Math.cos(a)
    const vial=(g,m)=>add(g.scale(WIDTH,HEIGHT,WIDTH),m,x,z)
    indicators.setMatrixAt(i,new T.Matrix4().makeTranslation(x,TOP,z))
    // Weighted glass foot over a light guide and a hidden feed-through.
    vial(flange(.133,.0006,.008,.002),stem)
    vial(flange(.124,.008,.006),bright)
    vial(flange(.113,.013,.003,.0006),satin)
    vial(flange(.021,.015,.021,.002,32),bright)
    vial(flange(.009,.034,.012,.001,16),stem)
    vial(lathe([[0,.016],[.093,.016],[.101,.017],[.106,.019],[.108,.023],[.108,.032],
      ...shoulder(.108,.246,.019,WIDTH,HEIGHT,7),
      [.075,.246],[.069,.247],[.064,.249],[.062,.252],[.061,.256],[.061,.27]],44),glass)
    vial(liquid(.102,.035,.035+.2*essences[i][2],essences[i][1],40),oil)
    vial(ring(.104,.029,.0021,56),glass)
    vial(flange(.064,.265,.006,.001),black)
    vial(flange(.069,.27,.048,.002),satin)
    vial(ring(.069,.275,.0009,40),bright)
    vial(ring(.069,.312,.00085,40),bright)
    vial(flange(.022,.317,.005,.001,32),bronze)
    vial(flange(.019,.320,.006,.001,32),bright)
    vial(flange(.008,.324,.026,.001,24),satin)
    vial(flange(.005,.348,.003,.001,16),black)
    // One feed spout per essence bends into the common mixing cup.
    const nozzle=new T.CurvePath()
    const p=(y,z)=>new T.Vector3(0,y,z)
    nozzle.add(new T.LineCurve3(p(.035,.213),p(.119,.213)))
    nozzle.add(new T.QuadraticBezierCurve3(p(.119,.213),p(.143,.213),p(.143,.189)))
    nozzle.add(new T.LineCurve3(p(.143,.189),p(.143,.145)))
    nozzle.add(new T.QuadraticBezierCurve3(p(.143,.145),p(.143,.135),p(.132,.135)))
    chamber(new T.TubeGeometry(nozzle,14,.0041,7,false),bright,a)
    chamber(flange(.011,.038,.021,.0015,20).translate(0,0,.213),satin,a)
    chamber(flange(.007,.056,.009,.0015,18).translate(0,0,.213),bronze,a)
    chamber(flange(.005,.126,.011,.001,16).translate(0,0,.135),satin,a)
    chamber(ring(.009,.061,.001,20).translate(0,0,.213),bright,a)
  })

  chamber(flange(.335,.001,.016,.003,128),stem)
  chamber(flange(.321,.017,.021,.005,128),bevel)
  chamber(flange(.299,.037,.008,.002,128),satin)
  chamber(ring(.301,.037,.002,128),bright)
  chamber(ring(.261,.045,.002,128),bronze)
  chamber(ring(.258,.045,.0018,128),glow)
  chamber(lathe([[.167,.044],[.174,.045],[.176,.05],[.176,.076],[.174,.08],[.17,.081],[.167,.077],[.167,.061],[.16,.056],[0,.056]],96),satin)
  chamber(liquid(.167,.056,.073,0xf1d7ae,96),oil)
  chamber(flange(.061,.046,.031,.002),stem)
  chamber(flange(.056,.076,.014,.002),bright)
  chamber(flange(.048,.089,.006,.001),bronze)
  chamber(lathe([[.045,.092],[.045,.11],[.036,.139],[.031,.166],[.031,.616],[.039,.661]],64),glass)
  chamber(ring(.043,.104,.0013,64),glass)
  // Straight wall, a soft shoulder and a short flat ledge below the diffuser.
  chamber(lathe([[.272,.042],[.279,.043],[.284,.046],[.286,.05],
    ...shoulder(.286,.64,.061,CHAMBER,1,12),
    [.155,.64],[.133,.641],[.12,.644],[.112,.65],[.107,.658],[.105,.679]],128),glass)
  chamber(ring(.284,.055,.002,128),glass)
  chamber(ring(.28,.062,.0016,128),glass)
  chamber(ring(.276,.049,.0015,128),bright)
  chamber(ring(.195,.64,.00155,128),glass)
  chamber(ring(.11,.657,.0021,96),bright)
  // A low annular crown and a continuous open diffuser slot, divided by fins.
  const crown=g=>g.translate(0,.11,0)
  chamber(crown(flange(.062,.528,.025,.003)),stem)
  chamber(crown(flange(.102,.551,.021,.002)),bronze)
  chamber(crown(flange(.113,.567,.012,.003,96)),bright)
  chamber(crown(lathe([[.113,.574],[.119,.577],[.12,.581],[.118,.585],[.11,.589],[.099,.592],[.097,.591],[.097,.582]],96)),satin)
  chamber(crown(flange(.101,.579,.006,.001,96)),black)
  chamber(crown(lathe([[.061,.58],[.061,.595],[.059,.597],[.045,.599],[.026,.6],[0,.6]],96)),satin)
  chamber(crown(ring(.055,.598,.0009)),bright)
  for (let i=0;i<48;i++){
    chamber(crown(new T.BoxGeometry(.004,.004,.039).rotateX(.112).rotateY(.21).translate(0,.592,.079)),satin,tau*i/48)
  }
  for(const [material,parts] of batches){
    const mesh=new T.Mesh(parts.length>1?mergeGeometries(parts):parts[0],material)
    if(material===glass)mesh.renderOrder=3
    if(material===oil)mesh.renderOrder=2
    group.add(mesh)
    if(parts.length>1)parts.forEach(g=>g.dispose())
  }
  const steam = plume()
  group.add(steam)
  const u=steam.material.uniforms
  const tmp=new T.Matrix4()
  const cold=new T.Color('#584f45'), hot=new T.Color('#ffdf96'), tmpColor=new T.Color()
  const sky=new T.Color('#bddeff'), sun=new T.Color('#ffe3c7')
  function update(t,m){
    const {joy,sad,anger,fear,pulse=0}=m
    u.clock.value=t
    clock.value=t
    u.force.value=joy*.53+anger+fear*.36+pulse*.18
    u.breeze.value=anger+.32*joy-.46*sad-.82*fear
    u.tint.value.copy(sky).lerp(sun,joy+anger)
    for(let i=0;i<count;i++){
      const power=ratio(i,m)/55
      const phase=(t*.74+i*.38197)%1
      const h=Math.min(phase*4,1)
      const size=power>.045 && phase<.25 ? (.66+.34*power)*Math.sin(Math.PI*h)**.35 : 0
      const angle=angles[i]
      tmp.makeScale(size,size*1.55,size)
      tmp.setPosition(.135*CHAMBER*Math.sin(angle),TOP+.125-.049*h*h,.135*CHAMBER*Math.cos(angle))
      drops.setMatrixAt(i,tmp)
      feed[i]=Math.sqrt(Math.max(power,0))
      indicators.setColorAt(i,tmpColor.copy(cold).lerp(hot,Math.min(1,feed[i]*1.31)))
    }
    drops.instanceMatrix.needsUpdate=true
    indicators.instanceColor.needsUpdate=true
  }
  update(0,{joy:1,sad:0,anger:0,fear:0})
  return {group, update, language}
}
