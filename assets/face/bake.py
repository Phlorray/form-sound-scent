"""Generate an indexed tessellated wall relief from the project's MIT-licensed GLB.
Python 3.10+, numpy. From project root: python gallery-nocturne/assets/face/bake.py
Alternatively pass the paths to sculpture-head.glb and portrait-seeds/ on the CLI.
"""
from pathlib import Path
import json,struct,numpy as np,sys,shutil
here=Path(__file__).resolve().parent
base=here.parents[2]/'work'/'exhibition-source'/'static'
model=Path(sys.argv[1]) if len(sys.argv)>1 else base/'models'/'sculpture-head.glb'
seeds=Path(sys.argv[2]) if len(sys.argv)>2 else base/'portrait-seeds'
shutil.copyfile(model.with_name('sculpture-head-LICENSE.txt'), here/'sculpture-head-LICENSE.txt')
shutil.copyfile(seeds/'fictional-faces.png',here/'fictional-faces.png')
shutil.copyfile(seeds/'README.md',here/'seeds.md')
GLB=model.read_bytes()
off=20+struct.unpack('<I',GLB[12:16])[0]
j=json.loads(GLB[20:off])
def read(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]
    dt={5126:'f',5123:'H'}[a['componentType']]
    return np.frombuffer(GLB,dt,v['byteLength']//np.dtype(dt).itemsize,off+8+v['byteOffset']).reshape(-1,3)

p=read(0).astype(float)
f=read(3).astype(int)
# Adapt expression geometry to a continuous plaster bas-relief.
es=np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]])
ee,ii,c=np.unique(np.sort(es,axis=1),axis=0,return_index=True,return_counts=True)
border=es[ii[c==1]]
orig_n=len(p)
for direction in (-1,1):
    poly=border[(p[border[:,0],0]*direction>.12)&(p[border[:,0],0]*direction<.65)&(np.abs(p[border[:,0],1]-.34)<.12)]
    points=poly[:,0]
    eye=p[points]
    center=eye.mean(axis=0);center[2]=.341
    old=poly.copy()
    for t in [.99,.96,.90,.8,.65,.46,.27,.12]:
        ring=center+t*(eye-center)
        ring[:,2]-=.019*np.sqrt(1.-t*t)+.009*np.sin(np.pi*t)
        keys={idx:len(p)+k for k,idx in enumerate(points)}
        new=np.array([[keys[a],keys[b]] for a,b in poly])
        p=np.vstack([p,ring])
        links=[]
        for (a,b),(c,d) in zip(old,new):links.extend([[b,a,c],[c,d,b]])
        f=np.vstack([f,links])
        old=new
    f=np.vstack([f,[[b,a,len(p)] for a,b in old]])
    p=np.vstack([p,center-[0,0,.019]])
x,y,z=p.T.copy()
# Subtle stylisation of apertures. Shadow is in the sculpt, not drawn on.
ex=np.abs(x)-.39
ey=y-.34+.54*ex**2
e=np.exp(-((ex/.205)**4+(ey/.2)**2))
p[:,1]+=e*((y-.34)*.38+ex*.095)
p[:,2]+=e*(.024*np.exp(-((ey-.07)/.028)**2)-.042*np.exp(-((ey-.108)/.026)**2)+.019*np.exp(-((ey+.055)/.031)**2))
s=np.exp(-((x/.24)**4+((y+.48)/.2)**2))
ling=y+.49-.021*np.exp(-((np.abs(x)-.08)/.071)**2)
p[:,2]+=s*(.039*np.exp(-((ling-.043)/.056)**2)+.041*np.exp(-((ling+.076)/.05)**2))
p[:,1]-=.013*np.exp(-(x/.1)**2-((y+.508)/.16)**2)
p[:,0]*=1.+.08*np.exp(-(x/.43)**4-((y+.51)/.15)**2)
x,y,z=p.T.copy()
cap=np.maximum(y-.32,0)/.88
p[:,1]=(y+.43*cap**2+1.2)*2.4/2.83-1.2
p[:,0]=x*.852*(1-.035*np.maximum(0,-y))
p[:,2]=(z+.553)*.56+.085

norms=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]])
n=np.zeros_like(p)
for i in range(3):np.add.at(n,f[:,i],norms)
n/=np.maximum(1e-9,np.linalg.norm(n,axis=1)[:,None])
# The dressed ocular inserts are satin-finished, with softly burnished edges.
eye_n=n[orig_n:]
rounded=p[orig_n:]-np.stack([np.sign(x[orig_n:])*.293,x[orig_n:]*0+.1,x[orig_n:]*0+.241],axis=1)
rounded/=np.linalg.norm(rounded,axis=1)[:,None]
eye_n[:]=rounded*.94+eye_n*.06
# Curvilinear tile coordinates. More surface allotted to the temples and jaw.
X,Y,Z=p.T

u=X*(1+.50*np.maximum(.22-z,0))+.018*np.sin(5*Y+2*X)+.011*np.sin(3*Y-4*X)+.016*np.sin(4*X+Y)
v=Y+.019*np.sin(X*4+Y*2)+.008*np.sin(6*X-Y)-.010*np.cos(3*X+Y*2)+.012*np.cos(5*Y-2*X)+.022*np.sin(2*X)+.13*np.maximum(.23-z,0)*Y
# Developed clay surface. Stagger the cut along the local high-frequency
# ridges so neighbouring boundaries still fit, without ruler-straight edges.
u+=.0047*np.cos(42*X+17*Y)*np.sin(38*Y-14*X)+.0022*np.cos(93*Y-43*X)+.0017*np.sin(175*Y+49*X)
v+=.0056*np.sin(37*Y+17*X)*np.cos(44*X-27*Y)+.0023*np.sin(70*X+63*Y)+.0015*np.cos(186*X+56*Y)
arr=np.column_stack([p,n,u,v])
verts=[];inds=[];idx={}
def add(q):
    key=(round(q[0],6),round(q[1],6),round(q[2],6),q[6],q[7]<0)
    if key not in idx:
        idx[key]=len(verts)
        verts.append(q)
    return idx[key]
def clip(poly,plane):
    out=[]
    if not poly:return out
    a,b,c=plane
    A=poly[-1];va=A[-2]*a+A[-1]*b+c
    for B in poly:
        vb=B[-2]*a+B[-1]*b+c
        if (va>0)!=(vb>0):
            out.append(A+(B-A)*(va/(va-vb)))
        if vb>0:out.append(B)
        A,va=B,vb
    return out
def emit(poly, planes, seed):
    ids=[]; pts=[]
    for q in poly:
        edge=planes[:,0]*q[6]+planes[:,1]*q[7]+planes[:,2]
        a=np.empty(16);a[:6]=q[:6];a[6:8]=[seed,1.];a[8:]=.35;a[8:8+len(edge)]=edge
        pts.append(a)
        ids.append(add(a))
    for i in range(1,len(ids)-1):inds.append((ids[0],ids[i],ids[i+1]))
    # Extrude vertical join walls. Keep the original tip as the bevel anchor.
    for i,b in enumerate(pts):
        a=pts[i-1]
        if min(np.maximum(a[8:],b[8:]))>.00001:continue
        inside=[]
        for w in [a,b]:
            s=w.copy();s[:3]-=s[3:6]*.028;s[7]=-1;inside.append(add(s))
        ia,ib=ids[i-1],ids[i]
        # Last vertex is on the vertical return for the shader's flat wall tag.
        inds.extend([(ia,inside[0],inside[1]),(ib,ia,inside[1])])
rng=np.random.default_rng(2154)
fuv=arr[f,6:];low=fuv.min(axis=1);high=fuv.max(axis=1)
# Unequal hand-set paper tesserae. A planar partition in the developed face
# coordinates keeps pieces continuous over cheeks and ears, with no running seams.
tiles=0

def cells():
    # Make larger parent slabs oriented on a dispersed field. Short asymmetric
    # cuts cross each slab, so joins stop at uneven distances and rarely align.
    verts={}
    for a in range(-6,7):
        for b in range(-6,7):
            x=a*.302+.07;y=b*.308+.00
            x+=.026*np.sin(8*y+2*x)+.031*np.cos(6*x-4*y)
            y+=.033*np.cos(4*x-2*y)+.014*np.cos(5*x-4*y)
            verts[a,b]=np.array([x,y])+rng.uniform(-.039,.039,2)
    def split(poly,v0,v1):
        A,B,C,D=poly
        e=A*(1-v0)+B*v0
        f=D*(1-v1)+C*v1
        return np.array([A,e,f,D]),np.array([e,B,C,f])
    for a in range(-6,6):
        for b in range(-6,6):
            poly=np.array([verts[a,b],verts[a+1,b],verts[a+1,b+1],verts[a,b+1]])
            if rng.random()<.5:poly=np.roll(poly,1,axis=0)
            parts=split(poly,*rng.uniform(.38,.62,2))
            for right in parts:
                strip=np.roll(right,1,axis=0)
                lo,hi=np.linalg.norm(strip[1]-strip[0]),np.linalg.norm(strip[2]-strip[3])
                if (lo+hi)<.51 and rng.random()<.47:
                    yield strip
                elif (lo+hi)>.64 and rng.random()<.51:
                    third,rest=split(strip,*rng.uniform(.28,.38,2))
                    yield third
                    yield from split(rest,*rng.uniform(.42,.58,2))
                else:
                    yield from split(strip,*rng.uniform(.36,.64,2))
# A corner cut occasionally interrupts the larger pieces, leaving angular
# remnants between the quadrangles. Use a separate RNG to preserve layout.
def fragments():
    cuts=np.random.default_rng(48)
    for slab in cells():
        if cuts.random()>.18:
            yield slab
            continue
        A,B,C,D=np.roll(slab,cuts.integers(4),axis=0)
        e,f=cuts.uniform(.39,.68,2)
        E=A+e*(B-A);F=A+f*(D-A)
        yield np.array([F,A,E])
        yield np.array([E,B,C,D,F])
for bounds in fragments():
    lo=bounds.min(axis=0);hi=bounds.max(axis=0)
    keep=(low[:,0]<=hi[0])&(high[:,0]>=lo[0])&(low[:,1]<=hi[1])&(high[:,1]>=lo[1])
    if not keep.any():continue
    delta=np.roll(bounds,-1,axis=0)-bounds
    normal=np.column_stack([-delta[:,1],delta[:,0]])/np.linalg.norm(delta,axis=1)[:,None]
    planes=np.column_stack([normal,-np.sum(normal*bounds,axis=1)])
    assert len(planes)<=8
    seed=rng.random()
    sel=np.flatnonzero(keep)
    values=fuv[sel]@normal.T+planes[:,2]
    viable=np.min(np.max(values,axis=1),axis=1)>0
    cut=np.min(values,axis=1)<0
    oldcount=len(verts)
    for it,flags in zip(sel[viable],cut[viable]):
        poly=list(arr[f[it]])
        for plane in planes[flags]:poly=clip(poly,plane)
        if len(poly)>2:emit(poly,planes,seed)
    tiles+=int(len(verts)>oldcount)
    # Shrink each tessera by a few millimetres to reveal the recessed support.
    # The gap and the bevel are geometry; tiny chips get a much narrower gap.
    if len(verts)>oldcount:
        piece=np.asarray(verts[oldcount:])
        top=piece[piece[:,7]>0,:3]
        center=(top.min(axis=0)+top.max(axis=0))*.5
        role=np.linalg.norm(center[:2]*[.91,.64])
        edgeScale=.006+.013*min(1,role*1.38)+.009*np.sin(34*seed)**2
        near=np.min(piece[:,8:],axis=1)
        bevel=.0028*np.clip(1.-near/.008,0,1)**2
        error=np.cos(47*piece[:,0]-42*piece[:,1]+5*seed)
        offset=(.002+role*.009)*np.sin(94*seed)+.00055*error-bevel
        piece[:,:3]-=edgeScale*(piece[:,:3]-center)
        piece[:,:3]+=offset[:,None]*piece[:,3:6]
        verts[oldcount:]=list(piece)
# Sculpted rear shell, full edge return, no floating parts.
es=np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]])
ee,ii,c=np.unique(np.sort(es,axis=1),axis=0,return_index=True,return_counts=True)
perimeter=es[ii[c==1]]
perimeter=perimeter[(np.abs(p[perimeter[:,0],0])>.68)|(np.abs(p[perimeter[:,0],1])>.42)]
back=p-n*.017
vtx=np.array(verts)
vtx[:,8:]=np.clip(vtx[:,8:]*2,0,1)
vtx[:,:3]*=.75
pos=np.round(vtx*32767).astype('<i2')
support=back;bf=f
assert len(pos)<65536 and len(support)<65536
with open(here/'relief.bin','wb') as dst:
    dst.write(struct.pack('<4I',len(pos),len(inds)*3,len(support),len(bf)*3))
    dst.write(pos.tobytes());dst.write(np.array(inds,'<u2').tobytes())
    dst.write(np.round(support*24000).astype('<i2').tobytes());dst.write(bf.astype('<u2').tobytes())
    dst.write(perimeter.astype('<u2').tobytes())
print('tiles',tiles,'vertices',len(pos),'faces',len(inds),'perimeter',len(perimeter))
