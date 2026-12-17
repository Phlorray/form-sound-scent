import * as T from 'three';

// Both instruments are display models. No device input or captured images.
export function recognition(scene){
  const reader=new T.Group(),sensor=new T.Group();
  reader.position.set(5.989,1.67,-1.82);reader.rotation.y=-Math.PI/2;
  sensor.position.set(-5.989,3.75,-2.30);sensor.rotation.y=Math.PI/2;
  scene.add(reader,sensor);
  const alloy=new T.MeshStandardMaterial({color:0xc4b49d,metalness:.68,roughness:.34});
  const shell=new T.MeshStandardMaterial({color:0x333b42,roughness:.42,metalness:.54});
  const glass=new T.MeshStandardMaterial({color:0x111923,roughness:.16,metalness:.4});
  const light=new T.MeshBasicMaterial({color:0xffdaa8});
  function mesh(g,geo,mat,x,y,z){
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);g.add(m);return m
  }
  function plate(g,w,h,r,depth,z,mat){
    const path=new T.Shape(),a=w/2,b=h/2;
    path.moveTo(-a+r,-b);path.lineTo(a-r,-b);path.quadraticCurveTo(a,-b,a,-b+r);
    path.lineTo(a,b-r);path.quadraticCurveTo(a,b,a-r,b);
    path.lineTo(-a+r,b);path.quadraticCurveTo(-a,b,-a,b-r);
    path.lineTo(-a,-b+r);path.quadraticCurveTo(-a,-b,-a+r,-b);
    return mesh(g,new T.ExtrudeGeometry(path,{depth,bevelSegments:3,bevelThickness:.0018,bevelSize:.0018,curveSegments:6}),mat,0,0,z)
  }
  function lens(g,y,z){
    mesh(g,new T.RingGeometry(.013,.016,32),alloy,0,y,z);
    mesh(g,new T.CircleGeometry(.013,32),new T.MeshBasicMaterial({color:0x070e14}),0,y,z);
    mesh(g,new T.CircleGeometry(.006,32),new T.MeshBasicMaterial({color:0x2b4456}),0,y,z+.0002);
    mesh(g,new T.CircleGeometry(.002,16),new T.MeshBasicMaterial({color:0xa5bcca}),-.003,y+.003,z+.0005);
    mesh(g,new T.CircleGeometry(.0024,16),light,.047,y,z)
  }
  plate(sensor,.168,.056,.022,.034,0,shell);
  plate(sensor,.16,.048,.019,.004,.035,glass);lens(sensor,0,.042);
  plate(reader,.31,.487,.023,.032,0,shell);
  plate(reader,.33,.507,.026,.016,.032,alloy);
  plate(reader,.319,.496,.021,.004,.049,glass);lens(reader,.214,.056);
  const c=document.createElement('canvas');c.width=512;c.height=690;
  const pen=c.getContext('2d'),bg=pen.createRadialGradient(230,250,30,256,350,390);
  bg.addColorStop(0,'#263d50');bg.addColorStop(1,'#0b1119');pen.fillStyle=bg;pen.fillRect(0,0,512,690);
  pen.translate(256,326);pen.strokeStyle='#d3e9f2';pen.lineWidth=2.4;pen.lineCap='round';
  for(const flip of [-1,1]){
    pen.save();pen.scale(flip,1);
    pen.stroke(new Path2D('M0 -184 C96 -184 135 -114 130 -26 S104 128 42 164 Q21 180 0 180 M34 -27 Q76 -57 103 -35 M43 -10 Q64 2 86 -13 M0 43 L20 38 M0 91 Q19 95 41 85'));
    pen.strokeStyle='#f6d8ac';pen.lineWidth=3;
    pen.stroke(new Path2D('M140 -242 H183 V-199 M140 242 H183 V199'));
    pen.fillStyle='#ffe3b7';
    for(const [x,y] of [[64,-10],[20,38],[41,85],[97,-38],[34,-27],[117,47],[76,134]]){
      pen.beginPath();pen.arc(x,y,4,0,Math.PI*2);pen.fill()
    }
    pen.restore()
  }
  pen.stroke(new Path2D('M0 -13 L-8 23'));
  pen.fillStyle='#a9c8d1';for(let i=-3;i<=3;i++)pen.fillRect(i*14-2,296,4,4);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  mesh(reader,new T.PlaneGeometry(.29,.391),new T.MeshBasicMaterial({map:tex}),0,-.015,.056);
  const scan=mesh(reader,new T.PlaneGeometry(.198,.001),new T.MeshBasicMaterial({color:0xfbe4bc,transparent:true}),0,0,.057);
  return {reader,sensor,step(t){
    scan.position.y=.111*Math.sin(t*1.32);
    scan.material.opacity=.12+.52*Math.cos(t*1.32)**2
  }}
}
