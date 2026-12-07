/* Laila's Lab 3D: a real-time 3D bedroom and avatar (three.js, physically based materials, soft shadows,
   ambient occlusion, bloom, filmic tone mapping). index.html loads this file on demand and falls back to the
   flat artwork if the device cannot run WebGL. The decorations she unlocks that are not modelled in 3D are
   drawn from the same artwork the flat room uses and stand in the scene as lit cut-outs. */
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

/* ---------- helpers ---------- */
const loadImg=svg=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)});
async function svgCanvas(svg,w,h){const i=await loadImg(svg);const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(i,0,0,w,h);return c}
const texOf=(c,aniso)=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso||8;return t};
const col=h=>new THREE.Color(h);
const lerpHex=(a,b,k)=>col(a).lerp(col(b),k);
function rand(seed){let s=seed;return()=>(s=(s*16807)%2147483647)/2147483647}
export const webglOk=(()=>{try{const c=document.createElement('canvas');return !!(c.getContext('webgl2'))}catch(e){return false}})();

/* ---------- materials ---------- */
const M={
  skin:c=>new THREE.MeshPhysicalMaterial({color:col(c),roughness:.52,sheen:.6,sheenColor:col('#ffb59a'),sheenRoughness:.45}),
  cloth:(c,r)=>new THREE.MeshPhysicalMaterial({color:col(c),roughness:r==null?.82:r,sheen:.7,sheenColor:col('#ffffff'),sheenRoughness:.6}),
  hair:c=>new THREE.MeshPhysicalMaterial({color:col(c),roughness:.42,sheen:1,sheenColor:lerpHex(c,'#ffffff',.5),sheenRoughness:.35,clearcoat:.25,clearcoatRoughness:.4}),
  wood:(c,r)=>new THREE.MeshPhysicalMaterial({color:col(c),roughness:r==null?.5:r,clearcoat:.35,clearcoatRoughness:.35}),
  paint:(c,r)=>new THREE.MeshStandardMaterial({color:col(c),roughness:r==null?.62:r}),
  gold:()=>new THREE.MeshStandardMaterial({color:col('#E3B94F'),metalness:1,roughness:.28}),
};

/* ---------- the camera, matched to the flat room so every decoration lines up ----------
   World units are meters; one flat-room unit is a centimeter. The camera looks straight ahead and the picture is shifted
   up (a lens shift, like an architect's camera), so vertical lines stay vertical. */
const FOV=28,CAMZ=6.62,HC=1.15,WALLH=2.06;
/* LX: how far the room reaches to the left of the bed wall's zero; FW: the whole width, in flat-room units */
let LX=124,FW=604,XC=1.78,ASP=604/330;
const TAN=Math.tan(FOV*Math.PI/360),P11=1/TAN,SHIFT=1-(WALLH-HC)/(CAMZ*TAN);
let P00=P11/ASP;
function setFrame(lx){if(lx===LX)return false;LX=lx;FW=480+lx;XC=(480-lx)/200;ASP=FW/330;P00=P11/ASP;return true}
const sx=x=>((x+LX)/FW)*2-1,sy=y=>1-(y/330)*2;
const planePt=(x,y,z)=>{const d=CAMZ-z;return new THREE.Vector3(XC+sx(x)*d/P00,HC+(sy(y)-SHIFT)*d/P11,z)};
const floorZ=y=>CAMZ+HC*P11/(sy(y)-SHIFT);
const X2=x=>planePt(x,0,0).x;           /* world x of a flat-room x at the wall */

/* ---------- procedural textures ---------- */
function floorTexture(){
  const W=1024,H=1024,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d'),r=rand(11);
  const rows=8,rh=H/rows;
  for(let i=0;i<rows;i++){
    let px=-r()*300;
    while(px<W){
      const len=300+r()*380,t=.5+r()*.5,base=`hsl(${28+r()*5},${46+r()*10}%,${52+t*10}%)`;
      x.fillStyle=base;x.fillRect(px,i*rh,len,rh);
      for(let k=0;k<26;k++){x.strokeStyle=`rgba(${90+r()*30|0},${55+r()*20|0},30,${.05+r()*.1})`;x.lineWidth=1+r()*1.5;const yy=i*rh+r()*rh;x.beginPath();x.moveTo(px,yy);x.bezierCurveTo(px+len*.3,yy+(r()-.5)*6,px+len*.6,yy+(r()-.5)*6,px+len,yy+(r()-.5)*4);x.stroke()}
      x.fillStyle='rgba(60,32,16,.55)';x.fillRect(px,i*rh,len,2);x.fillRect(px+len-2,i*rh,2,rh);
      px+=len;
    }
    x.fillStyle='rgba(60,32,16,.5)';x.fillRect(0,i*rh,W,2);
  }
  const t=texOf(c,16);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;
}
function glowTexture(){
  const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
  x.fillStyle='#000';x.fillRect(0,0,256,256);
  const g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,'#fff');g.addColorStop(1,'#fff');
  x.filter='blur(14px)';x.fillStyle=g;x.fillRect(58,40,140,176);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}

/* ---------- the avatar ----------
   Built in the units of the flat avatar artwork (a figure 204 units tall, centre line x = 60) so the face, chest and accessory
   art lines up exactly. A unit is scaled to meters by the caller. */
const L=(x,y)=>[x-60,196-y];
function limb(a,b,r,mat){
  const A=new THREE.Vector3(a[0],a[1],a[2]||0),B=new THREE.Vector3(b[0],b[1],b[2]||0),len=A.distanceTo(B);
  const g=new THREE.CapsuleGeometry(r,Math.max(.1,len-2*r),6,16),m=new THREE.Mesh(g,mat);
  m.position.copy(A).add(B).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),B.clone().sub(A).normalize());
  m.castShadow=true;return m;
}
function ball(x,y,z,r,mat,sc){const m=new THREE.Mesh(new THREE.SphereGeometry(r,20,16),mat);m.position.set(x,y,z);if(sc)m.scale.set(...sc);m.castShadow=true;return m}
/* a patch of artwork on a curved surface: vx/vy give the visible rectangle in avatar units, zf(x,y) the surface depth there */
function decalPatch(vx1,vy1,vx2,vy2,zf,map,nx,ny){
  const g=new THREE.PlaneGeometry(vx2-vx1,vy2-vy1,nx,ny),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)/(vx2-vx1)+.5,v=p.getY(i)/(vy2-vy1)+.5,ax=vx1+u*(vx2-vx1),ay=vy2-v*(vy2-vy1);
    const [lx,ly]=L(ax,ay);p.setXYZ(i,lx,ly,zf(ax,ay));
  }
  g.computeVertexNormals();
  const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map,transparent:true,alphaTest:.03,roughness:.7,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,depthWrite:true}));
  return m;
}
const CURL_STYLES={
  /* shell: [count, curl radius, how far up/back the shell reaches, scale], locks: corkscrews hanging down, extra: special parts */
  curly:{shell:[110,6.6,1.0,1.28],locks:[[34,52,52,3,3],[28,60,46,3,2.6]]},
  curls3a:{shell:[96,6.2,1.0,1.25],locks:[[35,50,56,3.4,2.1],[29,62,46,3,1.8]]},
  curls3b:{shell:[96,5.2,1.0,1.22],locks:[[36,48,66,3,4.6],[32,52,60,3,4.2],[28,56,54,3,3.8]]},
  coils3c:{shell:[170,5.4,1.0,1.42],locks:[]},
  curlpuffs:{shell:[44,5.4,.82,1.1],puffs:[[-36,31,13],[36,31,13]],locks:[[31,50,24,2.4,1.8]]},
  curlpony:{shell:[48,5.4,.72,1.08],puffs:[[0,22,18]],pony:1,locks:[[30,50,24,2.4,1.8]]},
  twistout:{shell:[96,6,1.0,1.25],locks:[[36,50,56,3,1.4],[30,58,50,3,1.3],[24,64,40,3,1.2]]},
  knots:{shell:[0,0,0,1],knots:1,locks:[]},
};
function hairGroup(spec,mat){
  const G=new THREE.Group(),r=rand(7),S=spec.style;
  const HX=60,HY=62,RX=28,RY=31,RZ=27;
  const cap=(s)=>{const m=ball(0,196-HY+1.5,-2.5,1,mat,[RX*s,RY*s*.98,RZ*s]);return m};
  const spiral=(cx,cy,cz,R,turns,dir)=>{ /* one corkscrew curl lying on the surface */
    const pts=[];for(let i=0;i<=24;i++){const t=i/24,a=t*turns*Math.PI*2,rr=R*(.2+.8*t);pts.push(new THREE.Vector3(cx+rr*Math.cos(a)*dir.x,cy+rr*Math.sin(a)*dir.y,cz+(1-t)*R*.5))}
    return pts};
  if(CURL_STYLES[S]){
    const C=CURL_STYLES[S];
    if(!C.knots){
      /* a solid base so no skin shows through, then curls on top */
      const base=cap(1.06);base.scale.z*=1.0;G.add(base);
      const [n,cr,reach,sc]=C.shell;
      for(let i=0;i<n;i++){
        const k=(i+.5)/n,phi=Math.acos(1-2*k)*reach+(1-reach)*0,th=i*2.399963;
        let x=Math.sin(phi)*Math.cos(th),y=Math.cos(phi),z=Math.sin(phi)*Math.sin(th);
        /* keep the face clear: skip the front-lower zone */
        if(z>.25&&y<.55)continue;
        if(z>.55&&y<.75)continue;
        const q=new THREE.Mesh(new THREE.IcosahedronGeometry(cr*(.8+r()*.45),1),mat);
        q.position.set(x*RX*sc*.93,196-HY+y*RY*sc*.95,z*RZ*sc*.93-(z>0?4:0));q.castShadow=true;G.add(q);
        const tor=new THREE.Mesh(new THREE.TorusGeometry(cr*.62,cr*.2,8,14),mat);tor.position.copy(q.position).multiplyScalar(1.02);tor.position.y+=0;tor.lookAt(tor.position.clone().multiplyScalar(2).add(new THREE.Vector3(0,196-HY,0).multiplyScalar(-1)));tor.rotation.z=r()*6;G.add(tor);
      }
    }
    (C.puffs||[]).forEach(([px,py,pr])=>{
      for(let i=0;i<22;i++){const th=i*2.399963,k=(i+.5)/22,ph=Math.acos(1-2*k);const q=new THREE.Mesh(new THREE.IcosahedronGeometry(pr*.34*(.8+r()*.4),1),mat);q.position.set(px+Math.sin(ph)*Math.cos(th)*pr*.82,196-py+Math.cos(ph)*pr*.82,Math.sin(ph)*Math.sin(th)*pr*.82-4);q.castShadow=true;G.add(q)}
      G.add(ball(px,196-py,-4,pr*.78,mat));
    });
    if(C.pony){
      for(let i=0;i<4;i++){
        const pts=[];for(let k=0;k<=30;k++){const t=k/30;pts.push(new THREE.Vector3(26+i*5-12+Math.sin(t*14+i)*3.4,196-30-t*62,-18+Math.cos(t*14+i)*3.4-i))}
        const tube=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),60,6.6-i*.5,10,false),mat);tube.castShadow=true;G.add(tube);
      }
    }
    if(C.knots){
      const pts=[[0,22],[-16,26],[16,26],[-28,36],[28,36],[-34,52],[34,52],[-22,34],[22,34],[0,34],[-10,28],[10,28]];
      G.add(cap(1.03));
      pts.forEach(([x,y],i)=>{const a=Math.atan2(y-48,x);const q=new THREE.Mesh(new THREE.SphereGeometry(6.8,16,12),mat);q.position.set(x,196-y,-6+(i>4?12:0));q.castShadow=true;G.add(q);
        const t=new THREE.Mesh(new THREE.TorusGeometry(3.6,.9,6,12),M.hair(spec.hair));t.position.copy(q.position);t.position.z+=5.5;G.add(t)});
    }
    (C.locks||[]).forEach(([lx,ly,len,amp,turns])=>{
      [-1,1].forEach(s=>{
        const pts=[],N=Math.round(turns*14);
        for(let i=0;i<=N;i++){const t=i/N;pts.push(new THREE.Vector3(s*(lx+amp*Math.sin(t*turns*Math.PI*2)*(1-.3*t)+t*3),196-ly-len*t,-3+amp*Math.cos(t*turns*Math.PI*2)*1.4-2))}
        const tube=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),N*3,4.4*(1-.3*0),10,false),mat);tube.castShadow=true;G.add(tube);
      });
    });
  }else if(S==='puffs'){
    G.add(cap(1.04));
    [-1,1].forEach(s=>{G.add(ball(s*38,196-32,-4,12,mat));for(let i=0;i<22;i++){const th=i*2.399963,k=(i+.5)/22,ph=Math.acos(1-2*k);const q=new THREE.Mesh(new THREE.IcosahedronGeometry(4.2*(.8+r()*.4),1),mat);q.position.set(s*38+Math.sin(ph)*Math.cos(th)*11,196-32+Math.cos(ph)*11,Math.sin(ph)*Math.sin(th)*11-4);q.castShadow=true;G.add(q)}});
  }else if(S==='braids'){
    G.add(cap(1.04));
    [-1,1].forEach(s=>{for(let i=0;i<7;i++){const t=i/6;const m=ball(s*(30-8*t),196-(66+54*t),-4-2*t,6.5,mat,[1,1.15,1]);G.add(m)}});
  }else if(S==='long'){
    G.add(cap(1.05));
    const back=new THREE.Mesh(new THREE.SphereGeometry(1,28,20),mat);back.scale.set(38,60,16);back.position.set(0,196-92,-12);back.castShadow=true;G.add(back);
  }else if(S==='pony'){
    G.add(cap(1.05));
    const pts=[];for(let k=0;k<=24;k++){const t=k/24;pts.push(new THREE.Vector3(26+t*16,196-48-t*52+Math.sin(t*3)*2,-16-t*4))}
    const tube=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),48,7,12,false),mat);tube.castShadow=true;G.add(tube);
    G.add(ball(24,196-48,-14,8,mat));
  }else if(S==='buns'){
    G.add(cap(1.05));
    [-1,1].forEach(s=>G.add(ball(s*32,196-26,-2,15,mat)));
  }else{G.add(cap(1.06))}
  return G;
}
/* a relaxed hand: palm, four fingers and a thumb, turned a little so the front view shows the palm */
function hand(s,skinM){
  const H=new THREE.Group();H.position.set(s*40.3,196-133.4,2.4);H.scale.setScalar(1.2);H.rotation.y=-s*.7;H.rotation.z=s*.05;
  H.add(ball(0,-3.2,0,1,skinM,[2.6,4.2,4.4]));
  [[-3.1,4.6],[-1.05,5.5],[1.05,5.2],[3.1,4]].forEach(([z,len],i)=>H.add(limb([0,-6.2,z*.92],[(i%2?.25:-.25),-6.2-len,z*1.08],1.25,skinM)));
  H.add(limb([0,-2.2,3.9],[.5,-5.4,5.9],1.5,skinM));
  return H;
}
/* a scarf around the neck: a thick collar with a short tail and two stripes down the front */
function scarf3d(cols){
  const G=new THREE.Group(),a=M.cloth(cols[0],.85),b=M.cloth(cols[1],.85);
  const pts=[];for(let i=0;i<24;i++){const t=i/24*Math.PI*2;pts.push(new THREE.Vector3(Math.cos(t)*18.5,196-90.5,Math.sin(t)*13.5))}
  const r1=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,true),48,3.6,12,true),a);r1.castShadow=true;G.add(r1);
  const tail=new THREE.Mesh(new RoundedBoxGeometry(9,24,3,2,1.2),a);tail.position.set(7,196-103,15.4);tail.rotation.z=.07;tail.castShadow=true;G.add(tail);
  [-3,3].forEach(y=>{const st=new THREE.Mesh(new RoundedBoxGeometry(9.4,2.2,3.4,2,.8),b);st.position.set(7+.2,196-103+y*1.4-3,15.5);st.rotation.z=.07;G.add(st)});
  return G;
}
/* the whole figure, standing with its feet on y = 0 */
async function buildAvatar(spec,opt){
  opt=opt||{};
  const G=new THREE.Group();
  const skinM=M.skin(spec.skin),topM=M.cloth(spec.ca),botM=M.cloth(spec.cb),hairM=M.hair(spec.hair);
  /* legs, socks, shoes */
  G.userData.legs=[];
  [49,71].forEach(x=>{
    const [lx]=L(x,0),hip=196-160,leg=new THREE.Group();leg.position.set(0,hip,0);G.add(leg);G.userData.legs.push(leg);
    leg.add(limb([lx,196-160-hip,0],[lx,196-184-hip,0],5.2,skinM));
    leg.add(limb([lx,196-180-hip,0],[lx,196-191-hip,0],5.8,M.cloth('#F7F4FB',.9)));
    const sh=new THREE.Mesh(new RoundedBoxGeometry(14,8,22,4,3),M.cloth('#FFFFFF',.55));sh.position.set(lx,196-193-hip,5);sh.castShadow=true;leg.add(sh);
    const so=new THREE.Mesh(new RoundedBoxGeometry(14.4,2.6,22.4,2,1.2),M.cloth('#D6CEE8',.9));so.position.set(lx,196-196.5-hip,5);leg.add(so);
  });
  /* skirt (or long hem for robes) and torso */
  const skirt=new THREE.Mesh(new THREE.CylinderGeometry(31,41,spec.long?44:32,40,1,false),topM);skirt.scale.z=.78;skirt.position.set(0,196-(spec.long?150:144),0);skirt.castShadow=true;G.add(skirt);
  const tor=new THREE.Mesh(new THREE.CylinderGeometry(20,29,38,32,1,false),topM);tor.scale.z=.68;tor.position.set(0,196-111,0);tor.castShadow=true;G.add(tor);
  const sh=new THREE.Mesh(new THREE.SphereGeometry(20.5,28,16,0,Math.PI*2,0,Math.PI/2),topM);sh.scale.set(1,.45,.68);sh.position.set(0,196-92,0);G.add(sh);
  const neck=new THREE.Mesh(new THREE.CylinderGeometry(6.6,7.4,10,16),skinM);neck.position.set(0,196-89,0);G.add(neck);
  /* arms */
  [-1,1].forEach(s=>{
    const sl=spec.long?132:119;
    G.add(limb([s*27,196-103,0],[s*40,196-135,2],4.8,skinM));
    G.add(limb([s*27,196-103,0],[s*38.4,196-sl,1],6.2,topM));
    G.add(hand(s,skinM));
    G.add(ball(s*28,196-103,0,7,topM));
  });
  /* head */
  const head=ball(0,196-62,0,1,skinM,[28,31,27]);G.add(head);
  [-1,1].forEach(s=>G.add(ball(s*27.6,196-64,-1,4.2,skinM,[1,1.3,.8])));
  /* face art, wrapped over the front of the head */
  if(opt.maps&&opt.maps.face){
    const zf=(x,y)=>{const a=(x-60)/28,b=(y-62)/31,q=1-a*a-b*b;return q>0?27*Math.sqrt(q)+.25:-5};
    G.add(decalPatch(32,31,88,93,zf,opt.maps.face,28,30));
  }
  G.add(hairGroup(spec,hairM));
  if(spec.scarf)G.add(scarf3d(spec.scarf));
  /* chest art (numbers, stripes, logos) */
  if(opt.maps&&opt.maps.top){
    const zf=(x,y)=>{const hw=20+9*Math.max(0,Math.min(1,(y-92)/38)),a=(x-60)/hw,q=1-a*a;return q>0?.68*hw*Math.sqrt(q)+.5:-4};
    G.add(decalPatch(27,91,93,131,zf,opt.maps.top,24,10));
  }
  /* accessories and held things from the artwork, standing just in front of the body */
  if(opt.maps&&opt.maps.acc){
    const m=new THREE.Mesh(new THREE.PlaneGeometry(120,204),new THREE.MeshStandardMaterial({map:opt.maps.acc,transparent:true,alphaTest:.03,roughness:.6,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));
    m.position.set(0,196-102,36);m.castShadow=false;G.add(m);
  }
  return G;
}
async function avatarMaps(spec){
  const k=2;
  const [face,top,acc]=await Promise.all([svgCanvas(spec.face(56*6,62*6),56*6,62*6),svgCanvas(spec.top(66*6,40*6),66*6,40*6),svgCanvas(spec.acc(120*4,204*4),120*4,204*4)]);
  return{face:texOf(face),top:texOf(top),acc:texOf(acc)};
}
/* frees everything a thrown-away picture held on the graphics card: shapes, materials, every picture on them, and each
   light's shadow map. (The shared room lighting texture is the renderer's own and is left alone.) */
function disposeTree(o){o.traverse(n=>{if(n.geometry)n.geometry.dispose();if(n.isLight&&n.dispose)n.dispose();if(n.material){[].concat(n.material).forEach(m=>{for(const k in m){const t=m[k];if(k!=='envMap'&&t&&t.isTexture&&!t.isRenderTargetTexture)t.dispose()}m.dispose()})}})}

/* ---------- a portrait of the avatar (home screen, avatar maker, tiny badges) ---------- */
let snap=null;
function snapRenderer(){
  if(snap)return snap;
  const canvas=document.createElement('canvas');
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene();
  const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.55;
  const key=new THREE.DirectionalLight('#fff3e0',2.6);key.position.set(-120,300,260);key.castShadow=true;key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-120,right:120,top:260,bottom:-20,near:10,far:900});key.shadow.bias=-.0006;key.shadow.normalBias=.6;scene.add(key);
  const rim=new THREE.DirectionalLight('#9fb6ff',1.6);rim.position.set(160,160,-220);scene.add(rim);
  const fill=new THREE.DirectionalLight('#ffd6e8',.5);fill.position.set(200,60,200);scene.add(fill);
  snap={renderer,scene,canvas,cache:new Map(),group:null};
  return snap;
}
/* vb = [x, y, w, h] in avatar units (the SVG viewBox being replaced); returns a canvas w x h */
export async function avatarPortrait(spec,vb,w,h){
  const key=JSON.stringify([spec.skin,spec.hair,spec.style,spec.ca,spec.cb,spec.long,vb,w,h,spec.face(1,1).length,spec.acc(1,1).length,spec.top(1,1).length]);
  const S=snapRenderer();
  if(S.cache.has(key))return S.cache.get(key);
  const maps=await avatarMaps(spec),g=await buildAvatar(spec,{maps});
  if(S.group){S.scene.remove(S.group);disposeTree(S.group)}
  S.group=g;S.scene.add(g);
  S.renderer.setPixelRatio(1);S.renderer.setSize(w,h,false);
  const [vx,vy,vw,vh]=vb,cx=vx+vw/2-60,cy=196-(vy+vh/2);
  const cam=new THREE.OrthographicCamera(-vw/2,vw/2,vh/2,-vh/2,10,2000);
  cam.position.set(cx+0,cy,600);cam.lookAt(cx,cy,0);
  S.renderer.render(S.scene,cam);
  const out=document.createElement('canvas');out.width=w;out.height=h;out.getContext('2d').drawImage(S.canvas,0,0);
  if(S.cache.size>30)S.cache.delete(S.cache.keys().next().value);
  S.cache.set(key,out);
  return out;
}

/* ---------- the room ---------- */
let R3=null;   /* the one renderer for the room, reused every time the Room screen is drawn */
function room3dRenderer(){
  if(R3)return R3;
  const canvas=document.createElement('canvas');canvas.className='room3d';
  const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.82;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene();
  const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.03).texture;scene.environmentIntensity=.42;
  const camera=new THREE.PerspectiveCamera(FOV,ASP,.1,60);camera.position.set(XC,HC,CAMZ);
  R3={canvas,renderer,scene,camera,content:null,composer:null,w:0,h:0,pick:[],parX:0,parY:0,raf:0,on:null};
  canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect(),still=canvas.parentElement&&canvas.parentElement.classList.contains('arranging');R3.parX=still?0:((e.clientX-r.left)/r.width-.5)*.25;R3.parY=still?0:((e.clientY-r.top)/r.height-.5)*.25;req()});
  canvas.addEventListener('pointerleave',()=>{R3.parX=R3.parY=0;req()});
  /* draw again whenever the box changes size (a turned tablet, a resized window) */
  if(window.ResizeObserver)R3.ro=new ResizeObserver(()=>req());
  window.addEventListener('resize',()=>req());
  return R3;
}
function req(){if(!R3||R3.raf)return;R3.raf=requestAnimationFrame(()=>{R3.raf=0;draw()})}
function applyCamera(){
  const c=R3.camera;
  c.position.set(XC+R3.parX*.5,HC-R3.parY*.16,CAMZ);
  c.updateProjectionMatrix();c.projectionMatrix.elements[9]=-SHIFT;c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
}
function draw(){
  if(!R3||!R3.canvas.isConnected||!R3.content)return;
  const box=R3.canvas.parentElement;if(!box.clientWidth)return;
  if(R3.ro&&R3.watched!==box){R3.ro.disconnect();R3.ro.observe(box);R3.watched=box}
  const w=Math.max(200,Math.round(box.clientWidth)),h=Math.round(w/ASP);
  if(w!==R3.w){
    R3.w=w;R3.h=h;const dpr=Math.min(2,window.devicePixelRatio||1);
    R3.renderer.setPixelRatio(dpr);R3.renderer.setSize(w,h,false);R3.canvas.style.width=w+'px';R3.canvas.style.height=h+'px';
    R3.camera.aspect=ASP;
    if(R3.composer){R3.composer.passes.forEach(p=>p.dispose&&p.dispose());R3.composer.dispose&&R3.composer.dispose();R3.composer=null}
  }
  applyCamera();
  if(!R3.composer){
    const dpr=R3.renderer.getPixelRatio(),W=Math.round(w*dpr),H=Math.round(h*dpr);
    const rt=new THREE.WebGLRenderTarget(W,H,{type:THREE.HalfFloatType,samples:4});
    const comp=new EffectComposer(R3.renderer,rt);comp.setPixelRatio(dpr);comp.setSize(w,h);
    comp.addPass(new RenderPass(R3.scene,R3.camera));
    comp.addPass(new UnrealBloomPass(new THREE.Vector2(w,h),.16,.5,.96));
    comp.addPass(new OutputPass());
    R3.composer=comp;
  }
  R3.composer.render();
}

function softShadow(x,y,z,w,d,o){
  const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),gr=g.createRadialGradient(64,64,4,64,64,62);
  gr.addColorStop(0,'rgba(40,20,50,.55)');gr.addColorStop(1,'rgba(40,20,50,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,opacity:o==null?1:o}));
  m.rotation.x=-Math.PI/2;m.position.set(x,y+.004,z);m.renderOrder=1;return m;
}

/* ---------- artwork with real depth ----------
   Each decoration the flat room draws becomes its own bevelled, lit relief (a height field grown from the shape's own outline), so it
   catches light, casts and receives shadows and shifts with the camera like the rest of the scene. The picture itself is the texture. */
function reliefLayer(canvas,cfg,pick){
  const W=FW,H=330,cw=canvas.width,ch=canvas.height,fx=(cw/W)|0,fy=(ch/H)|0,out=new THREE.Group();
  const data=canvas.getContext('2d').getImageData(0,0,cw,ch).data;
  const N=W*H,mask=new Uint8Array(N);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){let a=0;for(let j=0;j<fy;j++)for(let i=0;i<fx;i++){const v=data[((y*fy+j)*cw+x*fx+i)*4+3];if(v>a)a=v}mask[y*W+x]=a>80?1:0}
  /* group touching shapes into one object (dilate, then flood fill) */
  const tmp=new Uint8Array(N),dil=new Uint8Array(N),RD=3;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){let v=0;for(let k=-RD;k<=RD&&!v;k++){const xx=x+k;if(xx>=0&&xx<W&&mask[y*W+xx])v=1}tmp[y*W+x]=v}
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){let v=0;for(let k=-RD;k<=RD&&!v;k++){const yy=y+k;if(yy>=0&&yy<H&&tmp[yy*W+x])v=1}dil[y*W+x]=v}
  const lab=new Int32Array(N),comps=[],stack=[];
  for(let i=0;i<N;i++){
    if(!dil[i]||lab[i])continue;
    const id=comps.length+1,bb={x0:W,y0:H,x1:0,y1:0,n:0};comps.push(bb);lab[i]=id;stack.push(i);
    while(stack.length){
      const p=stack.pop(),px=p%W,py=(p/W)|0;
      if(mask[p]){bb.n++;if(px<bb.x0)bb.x0=px;if(py<bb.y0)bb.y0=py;if(px+1>bb.x1)bb.x1=px+1;if(py+1>bb.y1)bb.y1=py+1}
      if(px>0&&dil[p-1]&&!lab[p-1]){lab[p-1]=id;stack.push(p-1)}
      if(px<W-1&&dil[p+1]&&!lab[p+1]){lab[p+1]=id;stack.push(p+1)}
      if(py>0&&dil[p-W]&&!lab[p-W]){lab[p-W]=id;stack.push(p-W)}
      if(py<H-1&&dil[p+W]&&!lab[p+W]){lab[p+W]=id;stack.push(p+W)}
    }
  }
  /* distance to the outline */
  const D=new Float32Array(N);for(let i=0;i<N;i++)D[i]=mask[i]?1e4:0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(!mask[i])continue;let d=D[i];
    if(x>0)d=Math.min(d,D[i-1]+1);
    if(y>0){d=Math.min(d,D[i-W]+1);if(x>0)d=Math.min(d,D[i-W-1]+1.414);if(x<W-1)d=Math.min(d,D[i-W+1]+1.414)}
    D[i]=d}
  for(let y=H-1;y>=0;y--)for(let x=W-1;x>=0;x--){const i=y*W+x;if(!mask[i])continue;let d=D[i];
    if(x<W-1)d=Math.min(d,D[i+1]+1);
    if(y<H-1){d=Math.min(d,D[i+W]+1);if(x<W-1)d=Math.min(d,D[i+W+1]+1.414);if(x>0)d=Math.min(d,D[i+W-1]+1.414)}
    D[i]=d}
  const tex=texOf(canvas,16);
  const mat=new THREE.MeshStandardMaterial({map:tex,roughness:cfg.rough==null?.6:cfg.rough,metalness:0,alphaTest:.42,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:cfg.emi==null?.3:cfg.emi,envMapIntensity:.7});
  for(const bb of comps){
    if(bb.n<3)continue;
    const x0=Math.max(0,bb.x0-2),y0=Math.max(0,bb.y0-2),x1=Math.min(W,bb.x1+2),y1=Math.min(H,bb.y1+2),bw=x1-x0,bh=y1-y0;
    let stp=1;while((bw/stp)*(bh/stp)>16000)stp++;
    const nx=Math.ceil(bw/stp),ny=Math.ceil(bh/stp);
    let maxd=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const d=D[y*W+x];if(mask[y*W+x]&&d>maxd)maxd=d}
    const Rr=Math.min(cfg.R,Math.max(1.6,(maxd-.5)*.95)),zi=cfg.zOf(bb),zc=zi.z,dy=zi.dy||0;
    const u=planePt(1,0,zc).x-planePt(0,0,zc).x,Hh=Rr*u*(cfg.k||.8);
    const at=(x,y)=>x<0||y<0||x>=W||y>=H||!mask[y*W+x]?0:Math.max(0,D[y*W+x]-.5);
    let hs=new Float32Array((nx+1)*(ny+1));
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const X=Math.min(x1,x0+i*stp),Y=Math.min(y1,y0+j*stp);
      const d=(at(X-1,Y-1)+at(X,Y-1)+at(X-1,Y)+at(X,Y))/4,t=Math.min(1,d/Rr);
      hs[j*(nx+1)+i]=Math.sqrt(1-(1-t)*(1-t));
    }
    const sm=new Float32Array(hs.length);
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){let s=0,c=0;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const ii=i+a,jj=j+b;if(ii>=0&&jj>=0&&ii<=nx&&jj<=ny){s+=hs[jj*(nx+1)+ii];c++}}sm[j*(nx+1)+i]=s/c}
    hs=sm;
    const pos=new Float32Array((nx+1)*(ny+1)*3),uv=new Float32Array((nx+1)*(ny+1)*2),idx=[];
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const X=Math.min(x1,x0+i*stp),Y=Math.min(y1,y0+j*stp),k=j*(nx+1)+i,p=planePt(X-LX,Y,zc+hs[k]*Hh);
      pos[k*3]=p.x;pos[k*3+1]=p.y+dy;pos[k*3+2]=p.z;uv[k*2]=X/W;uv[k*2+1]=1-Y/330;
    }
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      let cov=0;const X=x0+i*stp,Y=y0+j*stp;
      for(let y=Y;y<Math.min(H,Y+stp)&&!cov;y++)for(let x=X;x<Math.min(W,X+stp);x++)if(mask[y*W+x]){cov=1;break}
      if(!cov)continue;
      const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;idx.push(a,c,b,b,c,d);
    }
    if(!idx.length)continue;
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    const m=new THREE.Mesh(g,mat);m.castShadow=cfg.cast!==false&&!!zi.cast;m.receiveShadow=true;m.userData={area:cfg.area,layer:canvas};
    out.add(m);pick.push(m);
    if(zi.blob){
      const wx=planePt((bb.x0+bb.x1)/2-LX,0,zc).x,w=(bb.x1-bb.x0)*u*1.25;
      out.add(softShadow(wx,zi.top||0,zc,w,Math.max(.1,Math.min(.32,w*.5)),.8));
    }
  }
  return out;
}
/* a soft drop shadow for things that hang on the wall: the artwork's own outline, blurred, a little down and to the right */
function wallShadow(canvas,z,op){
  const FWn=FW,H2=FWn>>1,s=document.createElement('canvas');s.width=H2;s.height=165;const g=s.getContext('2d');
  g.drawImage(canvas,0,0,H2,165);g.globalCompositeOperation='source-in';g.fillStyle='#2a1235';g.fillRect(0,0,H2,165);
  const b=document.createElement('canvas');b.width=FWn;b.height=330;const h=b.getContext('2d');
  try{h.filter='blur(2.5px)'}catch(e){}
  h.drawImage(s,0,0,FWn,330);
  const bl=planePt(-LX,330,z),tr=planePt(480,0,z),m=new THREE.Mesh(new THREE.PlaneGeometry(tr.x-bl.x,tr.y-bl.y),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(b),transparent:true,opacity:op||.4,depthWrite:false}));
  m.position.set((bl.x+tr.x)/2+.022,(bl.y+tr.y)/2-.03,z);m.renderOrder=1;return m;
}

/* ---------- real models for the bigger things she can put on the floor ----------
   Built in flat-room units (1 unit = 1 cm at the wall) standing on y = 0, then scaled to fit where they stand. */
function canvasTex(w,h,draw,rep){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=texOf(c,8);if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep[0],rep[1])}return t;
}
const wickerTex=()=>canvasTex(256,128,(g,w,h)=>{
  g.fillStyle='#C8955E';g.fillRect(0,0,w,h);
  for(let r=0;r<8;r++)for(let c=0;c<16;c++){const x=c*16,y=r*16,o=(r+c)%2;g.fillStyle=o?'#D7A76C':'#B5844F';g.fillRect(x+1,y+1,14,6);g.fillStyle=o?'#B5844F':'#D7A76C';g.fillRect(x+1,y+9,14,6);g.fillStyle='rgba(60,30,10,.35)';g.fillRect(x,y+7,16,2)}
},[3,1.4]);
const globeTex=()=>canvasTex(512,256,(g,w,h)=>{
  g.fillStyle='#3F94D8';g.fillRect(0,0,w,h);
  g.fillStyle='rgba(255,255,255,.18)';for(let y=32;y<h;y+=32)g.fillRect(0,y,w,1);for(let x=0;x<w;x+=43)g.fillRect(x,0,1,h);
  g.fillStyle='#7CCB8A';const r=rand(5);
  [[110,90,48,32],[150,150,26,40],[300,80,60,30],[330,150,34,44],[400,100,40,26],[440,170,26,14],[60,60,26,14],[255,40,30,10],[250,220,90,12]].forEach(([x,y,rx,ry])=>{g.beginPath();g.ellipse(x,y,rx,ry,r()-.5,0,Math.PI*2);g.fill()});
  g.fillStyle='#fff';g.fillRect(0,0,w,14);g.fillRect(0,h-16,w,16);
});
const ballTex=()=>canvasTex(512,256,(g,w,h)=>{
  g.fillStyle='#fff';g.fillRect(0,0,w,h);g.fillStyle='#22222c';
  [[0,.5],[.2,.5],[.4,.5],[.6,.5],[.8,.5],[.1,.12],[.3,.12],[.5,.12],[.7,.12],[.9,.12],[.1,.88],[.5,.88]].forEach(([u,v])=>{
    const cx=u*w,cy=v*h,rx=30/Math.max(.4,Math.sin(v*Math.PI)),ry=26;g.beginPath();for(let i=0;i<5;i++){const a=-Math.PI/2+i*Math.PI*2/5;g.lineTo(cx+Math.cos(a)*rx,cy+Math.sin(a)*ry)}g.closePath();g.fill()});
});
const netTex=()=>canvasTex(256,256,(g,w,h)=>{
  g.clearRect(0,0,w,h);g.strokeStyle='#14284B';g.lineWidth=5;
  for(let i=-8;i<16;i++){g.beginPath();g.moveTo(i*32,0);g.lineTo(i*32+h,h);g.stroke();g.beginPath();g.moveTo(i*32+h,0);g.lineTo(i*32,h);g.stroke()}
},[4,1.6]);
function starShape(r,ri){const s=new THREE.Shape();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?ri:r;i?s.lineTo(Math.cos(a)*q,Math.sin(a)*q):s.moveTo(Math.cos(a)*q,Math.sin(a)*q)}s.closePath();return s}
function soccerBall(r){const m=new THREE.Mesh(new THREE.SphereGeometry(r,40,28),new THREE.MeshPhysicalMaterial({map:ballTex(),roughness:.38,clearcoat:.5,clearcoatRoughness:.3}));m.position.y=r;return m}
function hamper(c,rimc){
  const g=new THREE.Group(),fm=M.cloth(c,.9);fm.side=THREE.DoubleSide;
  const body=new THREE.Mesh(new THREE.CylinderGeometry(16.5,15,40,40,1,true),fm);body.position.y=20;g.add(body);
  const bot=new THREE.Mesh(new THREE.CylinderGeometry(15,15,1.5,32),fm);bot.position.y=.8;g.add(bot);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(16.5,2.6,10,40),M.cloth(rimc,.85));rim.rotation.x=Math.PI/2;rim.position.y=40;g.add(rim);
  const inn=new THREE.Mesh(new THREE.CylinderGeometry(15,15,1,32),M.paint('#5a3a5a',1));inn.position.y=34;g.add(inn);
  const cl=new THREE.Mesh(new THREE.SphereGeometry(11,20,14),M.cloth('#FFFFFF',.9));cl.scale.set(1.2,.6,1);cl.position.set(2,37,0);g.add(cl);
  return g;
}
/* ---------- Christmas ---------- */
const glow=(c,i)=>new THREE.MeshStandardMaterial({color:col(c),emissive:col(c),emissiveIntensity:i,roughness:.35});
const shiny=c=>new THREE.MeshPhysicalMaterial({color:col(c),roughness:.22,metalness:.55,clearcoat:.8,clearcoatRoughness:.15});
function xmasTree(){
  const g=new THREE.Group(),r=rand(11);
  const pot=new THREE.Mesh(new THREE.CylinderGeometry(10,8,14,32),M.paint('#B71F34',.45));pot.position.y=7;g.add(pot);
  const band=new THREE.Mesh(new THREE.TorusGeometry(9.8,1,8,40),M.gold());band.rotation.x=Math.PI/2;band.position.y=12.4;g.add(band);
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(3,3.6,10,14),M.wood('#6B3E1E',.8));trunk.position.y=17;g.add(trunk);
  const green=new THREE.MeshPhysicalMaterial({color:col('#17663A'),roughness:.7,sheen:.8,sheenColor:col('#7FD08A'),flatShading:true});
  /* four tiers of branches with a ragged lower edge */
  const tiers=[[27,30,34],[22.5,28,48],[17.5,25,62],[12,22,75]];
  tiers.forEach(([rad,h,y])=>{
    const geo=new THREE.ConeGeometry(rad,h,44,5,false),p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),py=p.getY(i),z=p.getZ(i),d=Math.hypot(x,z);if(d<.5)continue;
      const a=Math.atan2(z,x),low=(h/2-py)/h,k=1+(.1*Math.sin(a*13+y)+(r()-.5)*.09)*low;
      p.setXYZ(i,x*k,py-(py<-h/2+1?Math.abs(Math.sin(a*11+y))*2.6:0),z*k);
    }
    geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,green);m.position.y=y;g.add(m);
  });
  /* surface radius of the tree at a height, for hanging things on it */
  const radAt=y=>Math.max(...tiers.map(([rad,h,cy])=>y<cy-h/2||y>cy+h/2?0:rad*(cy+h/2-y)/h));
  const bead=[];for(let i=0;i<=150;i++){const t=i/150,y=25+t*54,a=t*Math.PI*7,q=radAt(y)+1;bead.push(new THREE.Vector3(Math.cos(a)*q,y+Math.sin(t*40)*.7,Math.sin(a)*q))}
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bead),300,.55,6,false),M.gold()));
  const bc=['#E5283D','#F2C14E','#2F7BE0','#F4F1FA','#C23FA8'];
  for(let i=0;i<30;i++){const y=23+((i*7.3)%56),a=i*2.399963,q=radAt(y)+.6,b=new THREE.Mesh(new THREE.SphereGeometry(i%3?2.1:2.7,18,12),shiny(bc[i%5]));b.position.set(Math.cos(a)*q,y,Math.sin(a)*q);g.add(b)}
  const lc=['#FFE08A','#FF6B8A','#7FD0FF','#9BF29B'];
  for(let i=0;i<34;i++){const y=24+((i*11.7)%60),a=i*2.399963+1.2,q=radAt(y)+.5,l=new THREE.Mesh(new THREE.SphereGeometry(.8,8,6),glow(lc[i%4],3));l.position.set(Math.cos(a)*q,y,Math.sin(a)*q);g.add(l)}
  const st=new THREE.Mesh(new THREE.ExtrudeGeometry(starShape(7,3),{depth:1.6,bevelEnabled:true,bevelThickness:.6,bevelSize:.5,bevelSegments:2}),glow('#FFC933',1.5));
  st.rotation.z=Math.PI;st.position.set(0,91,-.8);g.add(st);
  const gl=new THREE.PointLight(col('#FFD98A'),.25,1.2,2);gl.position.set(0,55,34);g.add(gl);
  return g;
}
function presentPile(){
  const g=new THREE.Group();
  const box=(w,h,d,x,y,z,c,rib,turn)=>{
    const b=new THREE.Group();b.position.set(x,y,z);b.rotation.y=turn;
    const body=new THREE.Mesh(new RoundedBoxGeometry(w,h,d,3,1.2),M.paint(c,.38));body.position.y=h/2;b.add(body);
    const rm=shiny(rib);
    const r1=new THREE.Mesh(new RoundedBoxGeometry(w*.16,h+.7,d+.7,2,.3),rm);r1.position.y=h/2;b.add(r1);
    const r2=new THREE.Mesh(new RoundedBoxGeometry(w+.5,h+.5,d*.16,2,.3),rm);r2.position.y=h/2;b.add(r2);
    [-1,1].forEach(s=>{const l=new THREE.Mesh(new THREE.TorusGeometry(w*.14,w*.04,8,24),rm);l.position.set(s*w*.13,h+w*.1,0);l.rotation.z=s*-.75;b.add(l)});
    const k=new THREE.Mesh(new THREE.SphereGeometry(w*.07,12,8),rm);k.position.y=h+w*.04;b.add(k);
    g.add(b);
  };
  box(21,17,18,-8,0,0,'#D7263D','#FFD24D',.35);
  box(15,12,14,11,0,5,'#2B6FD0','#F4F1FA',-.4);
  box(13,11,12,-6,17.2,0,'#1F8A4C','#E5283D',-.15);
  return g;
}
function snowman(){
  const g=new THREE.Group(),sn=new THREE.MeshPhysicalMaterial({color:col('#F4F7FF'),roughness:.85,sheen:.5,sheenColor:col('#CFE0FF')}),dk=M.paint('#1E1E28',.5);
  const ball=(r,y,m)=>{const s=new THREE.Mesh(new THREE.SphereGeometry(r,36,26),m||sn);s.position.y=y;g.add(s);return s};
  ball(15,13.6);ball(11,34);ball(8.4,50);
  const dot=(x,y,z,r)=>{const s=new THREE.Mesh(new THREE.SphereGeometry(r,10,8),dk);s.position.set(x,y,z);g.add(s)};
  dot(-2.8,52.4,7.7,1.1);dot(2.8,52.4,7.7,1.1);
  [-2.8,-1.2,.4,2].forEach((x,i)=>dot(x+.4,[47,45.9,45.9,47][i],7.7,.55));
  [37.5,32].forEach(y=>dot(0,y,10.7,1.2));dot(0,20,14,1.3);
  const nose=new THREE.Mesh(new THREE.ConeGeometry(1.5,8,14),M.paint('#FF8A1F',.5));nose.rotation.x=Math.PI/2;nose.rotation.z=-.35;nose.position.set(1.2,49.6,11.6);g.add(nose);
  const sc=M.cloth('#D7263D',.9),ring=new THREE.Mesh(new THREE.TorusGeometry(7.4,2.1,10,36),sc);ring.rotation.x=Math.PI/2;ring.position.y=43.4;g.add(ring);
  const tail=new THREE.Mesh(new RoundedBoxGeometry(4.4,14,2,2,.9),sc);tail.position.set(5.6,36.6,10);tail.rotation.set(-.18,0,.16);g.add(tail);
  const brim=new THREE.Mesh(new THREE.CylinderGeometry(9,9,1.2,32),dk);brim.position.y=57.2;g.add(brim);
  const top=new THREE.Mesh(new THREE.CylinderGeometry(5.8,5.8,9.6,32),dk);top.position.y=62.4;g.add(top);
  const hb=new THREE.Mesh(new THREE.CylinderGeometry(6,6,2,32),M.cloth('#1F8A4C',.7));hb.position.y=59;g.add(hb);
  const wd=M.wood('#5A3A1E',.85),stick=(a,b)=>{const va=new THREE.Vector3(...a),vb=new THREE.Vector3(...b),d=vb.clone().sub(va),m=new THREE.Mesh(new THREE.CylinderGeometry(.6,.85,d.length(),8),wd);m.position.copy(va).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());g.add(m)};
  [-1,1].forEach(s=>{stick([s*9,36,0],[s*23,43,2]);stick([s*18,40.5,1.3],[s*21,47,1.5])});
  return g;
}
/* the free trim: pine garland with bows and baubles along the top of the wall, and hanging snowflakes */
function christmasTrim(built,pick){
  const zw=.06,r=rand(23),add=(m,hit)=>{if(hit!==false){m.userData.area='walls';pick.push(m)}built.add(m);return m};
  const SW=LX>124?6:5,WD=(490+LX+6)/SW,X0=-(LX+6);
  const sag=(k,t)=>[X0+k*WD+t*WD,1+42*t*(1-t)];
  const N=SW*46,needles=new THREE.InstancedMesh(new THREE.ConeGeometry(.006,.075,5),new THREE.MeshStandardMaterial({color:col('#ffffff'),roughness:.8}),N*9);
  const mx=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),one=new THREE.Vector3(1,1,1),greens=['#14562F','#1F7A46','#2F9255'];
  let n=0;
  for(let k=0;k<SW;k++)for(let i=0;i<46;i++){
    const[x,y]=sag(k,i/45),p=planePt(x,y,zw);
    for(let j=0;j<9;j++){
      e.set((r()-.5)*1.6,(r()-.5)*1.2,(j%2?1:-1)*(Math.PI/2-(.35+r()*.75)));q.setFromEuler(e);
      mx.compose(new THREE.Vector3(p.x+(r()-.5)*.035,p.y+(r()-.5)*.04,p.z+(r()-.5)*.035),q,one);
      needles.setMatrixAt(n,mx);needles.setColorAt(n,col(greens[(r()*3)|0]));n++;
    }
  }
  needles.castShadow=true;needles.instanceMatrix.needsUpdate=true;add(needles,false);
  const red=shiny('#E5283D'),gold=M.gold();
  for(let k=0;k<SW;k++){
    [.22,.5,.78].forEach((t,i)=>{const[x,y]=sag(k,t),p=planePt(x,y+5,zw+.045),b=add(new THREE.Mesh(new THREE.SphereGeometry(.032,20,14),i===1?gold:red));b.position.copy(p);
      const c=add(new THREE.Mesh(new THREE.CylinderGeometry(.01,.01,.016,10),gold),false);c.position.set(p.x,p.y+.034,p.z)});
  }
  const bm=M.cloth('#C8142E',.55);
  for(let k=0;k<=SW;k++){
    const p=planePt(X0+k*WD,5,zw+.06),b=new THREE.Group();b.position.copy(p);
    [-1,1].forEach(s=>{
      const loop=new THREE.Mesh(new THREE.TorusGeometry(.04,.014,8,24),bm);loop.scale.set(1.35,.8,1);loop.position.x=s*.055;loop.rotation.z=s*.35;b.add(loop);
      const tl=new THREE.Mesh(new RoundedBoxGeometry(.028,.12,.01,2,.004),bm);tl.position.set(s*.032,-.07,-.005);tl.rotation.z=s*.35;b.add(tl);
    });
    b.add(new THREE.Mesh(new THREE.SphereGeometry(.022,14,10),bm));
    b.traverse(o=>{if(o.isMesh){o.castShadow=true;o.userData.area='walls';pick.push(o)}});built.add(b);
  }
  const ice=new THREE.MeshStandardMaterial({color:col('#EAF6FF'),emissive:col('#BFE2FF'),emissiveIntensity:.55,roughness:.2,metalness:.2});
  const u=planePt(1,0,.09).x-planePt(0,0,.09).x;
  [[-3,46,7],[126,40,7],[364,44,7],[462,28,5.5]].forEach(([x,y,s])=>{
    const f=new THREE.Group(),L=s*u;
    for(let a=0;a<6;a++){
      const arm=new THREE.Group();arm.rotation.z=a*Math.PI/3;
      const sp=new THREE.Mesh(new THREE.BoxGeometry(L*.13,L,L*.1),ice);sp.position.y=L/2;arm.add(sp);
      [-1,1].forEach(d=>{const br=new THREE.Mesh(new THREE.BoxGeometry(L*.09,L*.38,L*.08),ice);br.position.set(d*L*.12,L*.66,0);br.rotation.z=-d*.8;arm.add(br)});
      f.add(arm);
    }
    f.position.copy(planePt(x,y,.09));f.traverse(o=>{if(o.isMesh){o.castShadow=true;o.userData.area='walls';pick.push(o)}});built.add(f);
    const top=planePt(x,4,.09),th=new THREE.Mesh(new THREE.CylinderGeometry(.0015,.0015,Math.max(.01,top.y-f.position.y-L),5),M.paint('#D9D3EA',.6));
    th.position.set(f.position.x,(top.y+f.position.y+L)/2,f.position.z);built.add(th);
  });
}
/* the full-size tree. decor: ids of what she has hung (see DECOR in index.html); boxes: wrapped presents around it */
function bigTree(decor,boxes){
  const g=new THREE.Group(),r=rand(31),has=id=>decor.includes(id);
  const TIERS=[[58,52,60],[52,50,86],[45,48,112],[38,46,138],[31,42,164],[23,38,188],[15,34,210]];
  const radAt=y=>Math.max(0,...TIERS.map(([a,h,c])=>y<c-h/2||y>c+h/2?0:a*(c+h/2-y)/h));
  const add=(m,x,y,z)=>{if(x!=null)m.position.set(x,y,z);g.add(m);return m};
  const mesh=(geo,mat,x,y,z)=>add(new THREE.Mesh(geo,mat),x,y,z);
  mesh(new THREE.CylinderGeometry(15,11.5,22,36),M.paint('#B71F34',.45),0,11,0);
  const band=mesh(new THREE.TorusGeometry(15,1.5,8,44),M.gold(),0,20.5,0);band.rotation.x=Math.PI/2;
  mesh(new THREE.CylinderGeometry(4.6,5.6,22,14),M.wood('#6B3E1E',.8),0,30,0);
  const green=['#155E35','#1B6F40'].map(c=>new THREE.MeshPhysicalMaterial({color:col(c),roughness:.75,sheen:.8,sheenColor:col('#7FD08A'),flatShading:true}));
  TIERS.forEach(([rad,h,y],ti)=>{
    const geo=new THREE.ConeGeometry(rad,h,60,6,false),p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),py=p.getY(i),z=p.getZ(i),d=Math.hypot(x,z);if(d<.5)continue;
      const a=Math.atan2(z,x),low=(h/2-py)/h,k=1+(.11*Math.sin(a*15+y)+(r()-.5)*.1)*low;
      p.setXYZ(i,x*k,py-(py<-h/2+1?Math.abs(Math.sin(a*13+y))*4.5:0),z*k);
    }
    geo.computeVertexNormals();mesh(geo,green[ti%2],0,y,0);
  });
  /* needle sprigs over the branches */
  {
    const N=1500,im=new THREE.InstancedMesh(new THREE.ConeGeometry(.7,7,4),new THREE.MeshStandardMaterial({color:col('#ffffff'),roughness:.8}),N);
    const mx=new THREE.Matrix4(),q=new THREE.Quaternion(),one=new THREE.Vector3(1,1,1),up=new THREE.Vector3(0,1,0),greens=['#14562F','#1F7A46','#2F9255'];
    for(let i=0;i<N;i++){
      const y=36+r()*186,a=r()*Math.PI*2,q0=radAt(y);
      const dir=new THREE.Vector3(Math.cos(a),-.35-r()*.3,Math.sin(a)).normalize();q.setFromUnitVectors(up,dir);
      mx.compose(new THREE.Vector3(Math.cos(a)*q0,y,Math.sin(a)*q0),q,one);im.setMatrixAt(i,mx);im.setColorAt(i,col(greens[(r()*3)|0]));
    }
    im.instanceMatrix.needsUpdate=true;add(im);
  }
  /* n places on the front half of the tree for one kind of ornament */
  const order=['lt_warm','lt_rain','lt_star','or_cane','or_abc','or_bauble','or_farol','or_heart','or_poinsettia','or_globe','or_orange','or_snow','or_soccer','or_football','tr_garland','tr_tinsel','tr_skirt','tr_bows','tr_star'];
  const hang=(id,n,make,off)=>{if(!has(id))return;const s=order.indexOf(id);
    for(let k=0;k<n;k++){const y=42+((k+.5)/n)*166+((s*13)%11-5),f=(((k*.618+s*.377)%1)*2-1),a=f*1.25,q=radAt(y)+(off==null?3.2:off);
      const o=make(k);o.position.set(Math.sin(a)*q,y,Math.cos(a)*q);o.rotation.y=a;g.add(o)}};
  const group=(...ms)=>{const o=new THREE.Group();ms.forEach(m=>o.add(m));return o};
  const M3=(geo,mat,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);return m};
  const cap=()=>M3(new THREE.CylinderGeometry(1.3,1.3,2,10),M.gold(),0,5.4,0);
  /* strings of lights spiral right round */
  const string=(id,cols,phase,size,star_)=>{if(!has(id))return;
    for(let k=0;k<64;k++){const t=k/63,y=38+t*176,a=t*Math.PI*11+phase,q=radAt(y)+2.4,c=cols[k%cols.length];
      const geo=star_?new THREE.OctahedronGeometry(size,0):new THREE.SphereGeometry(size,10,8);
      mesh(geo,glow(c,star_?3.4:2.8),Math.cos(a)*q,y,Math.sin(a)*q)}};
  string('lt_warm',['#FFD76A'],0,1.25);string('lt_rain',['#FF4D66','#FFC933','#33C2FF','#4FEA7A','#B97BFF'],2.1,1.35);string('lt_star',['#EAF6FF','#9FD0FF'],4.2,2,1);
  const rope=(id,mat,phase,turns,th)=>{if(!has(id))return;const pts=[];for(let i=0;i<=170;i++){const t=i/170,y=40+t*160,a=t*Math.PI*turns+phase,q=radAt(y)+2;pts.push(new THREE.Vector3(Math.cos(a)*q,y+Math.sin(a*5)*2.2,Math.sin(a)*q))}
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),420,th,7,false),mat))};
  rope('tr_garland',M.gold(),1,7,1.5);rope('tr_tinsel',new THREE.MeshStandardMaterial({color:col('#E4ECF8'),metalness:.9,roughness:.25}),3.6,6,1.1);
  hang('or_bauble',10,k=>group(M3(new THREE.SphereGeometry(4.8,22,16),shiny(k%2?'#E3B94F':'#E5283D')),cap()));
  hang('or_cane',7,()=>{const w=M.paint('#F6F4FA',.35),red=M.paint('#D7263D',.35),o=new THREE.Group();
    for(let i=0;i<6;i++)o.add(M3(new THREE.CylinderGeometry(1.2,1.2,2.2,10),i%2?w:red,-2.4,-7+i*2.2,0));
    for(let i=0;i<6;i++){const a=Math.PI-i*Math.PI/5.5;o.add(M3(new THREE.SphereGeometry(1.25,10,8),i%2?red:w,.4+Math.cos(a)*2.8,5.4+Math.sin(a)*2.8,0))}return o});
  hang('or_abc',5,k=>{const t=canvasTex(64,64,(c,w,h)=>{c.fillStyle=['#2B7BD6','#E5484D','#2E8A4F','#8E5CFF','#F2A51E'][k%5];c.fillRect(0,0,w,h);c.strokeStyle='#fff';c.lineWidth=5;c.strokeRect(3,3,w-6,h-6);c.fillStyle='#fff';c.font='800 40px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('LAILA'[k%5],w/2,h/2+2)});
    const m=M3(new RoundedBoxGeometry(8.6,8.6,8.6,2,1.2),new THREE.MeshStandardMaterial({map:t,roughness:.5}));m.rotation.z=(k%2?1:-1)*.2;return group(m)},4);
  hang('or_farol',6,k=>group(M3(new THREE.CylinderGeometry(3,4.6,10,6,1,true),new THREE.MeshStandardMaterial({color:col(['#E5484D','#FFC933','#3AA0F0'][k%3]),emissive:col(['#E5484D','#FFC933','#3AA0F0'][k%3]),emissiveIntensity:.7,side:THREE.DoubleSide,transparent:true,opacity:.85})),M3(new THREE.SphereGeometry(1.9,10,8),glow('#FFE9A8',3)),cap()),4.4);
  hang('or_heart',6,k=>{const s=new THREE.Shape();s.moveTo(0,-5);s.bezierCurveTo(-9,1,-5,8,0,3.4);s.bezierCurveTo(5,8,9,1,0,-5);
    return group(M3(new THREE.ExtrudeGeometry(s,{depth:1.2,bevelEnabled:true,bevelThickness:.5,bevelSize:.4,bevelSegments:2}),shiny(['#E5409B','#17A2A8','#FF9A3C'][k%3])))});
  hang('or_poinsettia',5,()=>{const o=new THREE.Group(),red=M.cloth('#D1132F',.6);for(let i=0;i<6;i++){const a=i*Math.PI/3,p=M3(new THREE.SphereGeometry(1,12,8),red,Math.cos(a)*3.6,Math.sin(a)*3.6,0);p.scale.set(4,1.8,.9);p.rotation.z=a;o.add(p)}o.add(M3(new THREE.SphereGeometry(1.6,10,8),glow('#FFD24D',.9),0,0,1));return o});
  hang('or_globe',6,()=>group(M3(new THREE.SphereGeometry(5,26,18),new THREE.MeshPhysicalMaterial({map:globeTex(),roughness:.3,clearcoat:.8})),cap()),3.8);
  hang('or_orange',6,()=>{const leaf=M3(new THREE.SphereGeometry(1,10,8),M.paint('#2E8A4F',.5),2,5,0);leaf.scale.set(2.8,1,.8);leaf.rotation.z=.5;return group(M3(new THREE.SphereGeometry(4.5,20,14),M.paint('#FF9A1F',.55)),leaf)},3.6);
  hang('or_snow',8,()=>{const ice=glow('#CFE8FF',.8),o=new THREE.Group();for(let i=0;i<3;i++){const b=M3(new THREE.BoxGeometry(1,12,1),ice);b.rotation.z=i*Math.PI/3;o.add(b)}o.add(M3(new THREE.TorusGeometry(2.6,.5,6,6),ice));return o},4.2);
  hang('or_soccer',4,()=>group(M3(new THREE.SphereGeometry(5,26,18),new THREE.MeshPhysicalMaterial({map:ballTex(),roughness:.35,clearcoat:.6})),cap()),4);
  hang('or_football',4,()=>{const b=M3(new THREE.SphereGeometry(1,20,14),M.paint('#8A4A24',.55));b.scale.set(6,3.8,3.8);const lace=M3(new THREE.BoxGeometry(5,.7,.7),M.paint('#fff',.5),0,0,3.9);const o=group(b,lace);o.rotation.z=-.3;return group(o)},4);
  hang('tr_bows',6,()=>{const bm=M.cloth('#E0142E',.5),o=new THREE.Group();[-1,1].forEach(s=>{const l=M3(new THREE.TorusGeometry(3,1.2,8,20),bm,s*4,0,0);l.scale.set(1.35,.8,1);l.rotation.z=s*.35;o.add(l);const t=M3(new RoundedBoxGeometry(2.2,9,.8,2,.3),bm,s*2.4,-5,0);t.rotation.z=s*.35;o.add(t)});o.add(M3(new THREE.SphereGeometry(1.8,12,8),bm));return o},3.6);
  if(has('tr_skirt')){
    mesh(new THREE.CylinderGeometry(30,54,7,48,1,true),new THREE.MeshPhysicalMaterial({color:col('#B71F34'),roughness:.85,sheen:.8,sheenColor:col('#FF9AA8'),side:THREE.DoubleSide}),0,3.6,0);
    const e=mesh(new THREE.TorusGeometry(53,2.2,8,64),M.cloth('#FFFFFF',.9),0,1.4,0);e.rotation.x=Math.PI/2;
  }
  if(has('tr_star')){
    const s=mesh(new THREE.ExtrudeGeometry(starShape(15,6.4),{depth:3,bevelEnabled:true,bevelThickness:1.2,bevelSize:1,bevelSegments:2}),glow('#FFC933',1.5),0,238,-1.5);s.rotation.z=Math.PI;
    const l=new THREE.PointLight(col('#FFD98A'),.35,1.1,2);l.position.set(0,232,24);g.add(l);
  }
  if(decor.some(d=>d.startsWith('lt_'))){const l=new THREE.PointLight(col('#FFD98A'),.45,1.6,2);l.position.set(0,110,70);g.add(l)}
  /* presents */
  (boxes||[]).forEach(b=>{
    const o=new THREE.Group();o.position.set(b.x,0,b.z);o.rotation.y=b.turn;
    const w=b.w,h=b.h,d=b.w*.86,rm=shiny(b.r);
    o.add(M3(new RoundedBoxGeometry(w,h,d,3,1.2),M.paint(b.c,.38),0,h/2,0));
    o.add(M3(new RoundedBoxGeometry(w*.17,h+.7,d+.7,2,.3),rm,0,h/2,0));
    o.add(M3(new RoundedBoxGeometry(w+.6,h+.5,d*.17,2,.3),rm,0,h/2,0));
    [-1,1].forEach(s=>{const l=M3(new THREE.TorusGeometry(w*.15,w*.045,8,22),rm,s*w*.14,h+w*.1,0);l.rotation.z=s*-.75;o.add(l)});
    g.add(o);
  });
  return g;
}
const FLOOR3D={
  xtree:()=>xmasTree(),presents:()=>presentPile(),snowman:()=>snowman(),
  'bin:basket':(o)=>{
    const g=new THREE.Group(),wk=new THREE.MeshStandardMaterial({map:wickerTex(),roughness:.85,side:THREE.DoubleSide});
    const body=new THREE.Mesh(new THREE.CylinderGeometry(19,15.5,40,40,1,true),wk);body.position.y=20;g.add(body);
    const bot=new THREE.Mesh(new THREE.CylinderGeometry(15.4,15.4,1.5,32),M.wood('#A8763F',.8));bot.position.y=.8;g.add(bot);
    const rim=new THREE.Mesh(new THREE.TorusGeometry(19,1.7,10,40),M.wood('#B5844F',.7));rim.rotation.x=Math.PI/2;rim.position.y=40;g.add(rim);
    const rb=new THREE.Mesh(new THREE.TorusGeometry(15.6,1.5,10,40),M.wood('#A8763F',.7));rb.rotation.x=Math.PI/2;rb.position.y=3;g.add(rb);
    const cl=new THREE.Mesh(new THREE.SphereGeometry(14,24,16),M.cloth(o.accent||'#F29BBB',.9));cl.scale.set(1.15,.55,1);cl.position.y=40;g.add(cl);
    const cl2=new THREE.Mesh(new THREE.SphereGeometry(8,20,14),M.cloth('#FFFFFF',.9));cl2.scale.set(1.2,.6,.9);cl2.position.set(7,42,5);g.add(cl2);
    return g},
  'bin:hamperp':()=>hamper('#F29BBB','#EE86AA'),
  'bin:hamperstar':()=>{const g=hamper('#8E5CFF','#6B4FB5');
    const st=new THREE.Mesh(new THREE.ExtrudeGeometry(starShape(8,3.6),{depth:1.2,bevelEnabled:true,bevelThickness:.4,bevelSize:.4,bevelSegments:2}),M.gold());st.position.set(0,20,16);g.add(st);return g},
  'bin:net':()=>{
    const g=new THREE.Group();
    const nm=new THREE.MeshStandardMaterial({map:netTex(),transparent:true,alphaTest:.3,side:THREE.DoubleSide,roughness:.9});
    const body=new THREE.Mesh(new THREE.CylinderGeometry(18,14,40,32,1,true),nm);body.position.y=20;g.add(body);
    const rim=new THREE.Mesh(new THREE.TorusGeometry(18,1.4,8,36),M.cloth('#14284B',.7));rim.rotation.x=Math.PI/2;rim.position.y=40;g.add(rim);
    const bs=new THREE.Mesh(new THREE.CylinderGeometry(14,14,1.6,28),M.cloth('#14284B',.7));bs.position.y=.8;g.add(bs);
    const b=soccerBall(9);b.position.set(-3,10,0);g.add(b);const b2=soccerBall(9);b2.position.set(7,20,-2);g.add(b2);
    return g},
  globe:()=>{
    const g=new THREE.Group(),wd=M.wood('#6B3E1E',.5);
    const base=new THREE.Mesh(new THREE.CylinderGeometry(10,12,3.2,32),wd);base.position.y=1.6;g.add(base);
    const stem=new THREE.Mesh(new THREE.CylinderGeometry(1.5,1.9,22,12),wd);stem.position.y=14;g.add(stem);
    const sp=new THREE.Mesh(new THREE.SphereGeometry(16,48,32),new THREE.MeshPhysicalMaterial({map:globeTex(),roughness:.32,clearcoat:.7,clearcoatRoughness:.2}));sp.position.y=32;sp.rotation.z=-.4;sp.rotation.y=.6;g.add(sp);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(18.6,1,10,64,Math.PI*1.1),M.gold());ring.position.y=32;ring.rotation.z=Math.PI/2+.4;g.add(ring);
    return g},
  bigplant:()=>{
    const g=new THREE.Group(),pot=new THREE.Mesh(new THREE.LatheGeometry([[0,0],[8,0],[8.6,1.5],[11.2,21],[12.4,21],[12.4,23.4],[11,23.4],[10.4,22],[0,22]].map(p=>new THREE.Vector2(p[0],p[1])),32),M.wood('#C8643A',.78));g.add(pot);
    const soil=new THREE.Mesh(new THREE.CylinderGeometry(10.6,10.6,1,24),M.paint('#4A2E1E',.95));soil.position.y=22.2;g.add(soil);
    const lm=new THREE.MeshPhysicalMaterial({color:col('#2E8A4F'),roughness:.45,sheen:.6,sheenColor:col('#9BE08A'),side:THREE.DoubleSide}),r=rand(3);
    for(let i=0;i<11;i++){
      const a=i*2.399963,tilt=.18+r()*.62,len=26+r()*20,lf=new THREE.Mesh(new THREE.SphereGeometry(1,16,10),lm);
      lf.scale.set(3.6+r()*1.6,len/2,.9);
      const pv=new THREE.Group();pv.position.y=22;pv.rotation.y=a;pv.rotation.z=tilt;lf.position.y=len/2;pv.add(lf);g.add(pv);
    }
    return g},
  ball:()=>{const g=new THREE.Group();g.add(soccerBall(9));return g},
  beanbag:(o)=>{
    const g=new THREE.Group(),geo=new THREE.SphereGeometry(1,48,32),p=geo.attributes.position;
    for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.05*Math.sin(x*5+z*3)*Math.cos(y*4);p.setXYZ(i,x*k,Math.max(-.62,y*k),z*k)}
    geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,M.cloth(o.accent||'#F29BBB',.92));m.scale.set(30,26,27);m.position.y=16.5;g.add(m);
    return g},
};
function placeFloor(model,x,yb,area){
  const z=Math.max(.05,floorZ(yb)),u=planePt(1,0,z).x-planePt(0,0,z).x,g=new THREE.Group();
  model.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;n.userData.area=area}});
  g.add(model);g.scale.setScalar(u);g.position.set(planePt(x,0,z).x,0,z);g.userData.z=z;g.userData.u=u;return g;
}

/* fairy lights strung across the whole wall */
function fairyLights(built){
    const zw=.045,cols=['#FFD24D','#FF7BAF','#8FA6F0','#7CCB8A'],pts=[],bulbs=[];
    const SW=LX>124?6:5,WD=(490+LX+6)/SW,X0=-(LX+6);
    for(let k=0;k<SW;k++){
      for(let i=0;i<=24;i++){const t=i/24,x=X0+k*WD+t*WD;pts.push(planePt(x,10+60*t*(1-t),zw))}
      for(let i=0;i<5;i++){const t=(i+.5)/5;bulbs.push([X0+k*WD+t*WD,10+60*t*(1-t)])}
    }
    const wire=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),260,.0035,6,false),M.paint('#6B5A3A',.7));wire.castShadow=true;built.add(wire);
    bulbs.forEach(([x,y],i)=>{
      const c=cols[i%4],p=planePt(x,y+4.5,zw+.012);
      const b=new THREE.Mesh(new THREE.SphereGeometry(.021,16,12),new THREE.MeshStandardMaterial({color:col(c),emissive:col(c),emissiveIntensity:2.6,roughness:.3}));b.position.copy(p);b.scale.y=1.2;built.add(b);
      const cap=new THREE.Mesh(new THREE.CylinderGeometry(.008,.01,.016,8),M.paint('#6B5A3A',.6));cap.position.set(p.x,p.y+.026,p.z);built.add(cap);
      const gl=new THREE.PointLight(col(c),.05,.35,2);gl.position.copy(p);gl.position.z+=.08;built.add(gl);
    });
}
/* ---------- one drawing standing in the room: a bevelled relief in room units, bottom middle at (0,0) ---------- */
function reliefObj(canvas,vb,cfg){
  const [vx,vy,vw,vh]=vb,W=Math.max(2,Math.ceil(vw)),H=Math.max(2,Math.ceil(vh)),cw=canvas.width,ch=canvas.height;
  const data=canvas.getContext('2d').getImageData(0,0,cw,ch).data,N=W*H,mask=new Uint8Array(N),D=new Float32Array(N);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){let a=0;const x0=(x*cw/W)|0,x1=Math.max(x0+1,((x+1)*cw/W)|0),y0=(y*ch/H)|0,y1=Math.max(y0+1,((y+1)*ch/H)|0);
    for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){const v=data[(j*cw+i)*4+3];if(v>a)a=v}mask[y*W+x]=a>80?1:0;D[y*W+x]=a>80?1e4:0}
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(!mask[i])continue;let d=Math.min(D[i],x>0?D[i-1]+1:1,y>0?D[i-W]+1:1);
    if(x>0&&y>0)d=Math.min(d,D[i-W-1]+1.414);if(x<W-1&&y>0)d=Math.min(d,D[i-W+1]+1.414);D[i]=d}
  for(let y=H-1;y>=0;y--)for(let x=W-1;x>=0;x--){const i=y*W+x;if(!mask[i])continue;let d=Math.min(D[i],x<W-1?D[i+1]+1:1,y<H-1?D[i+W]+1:1);
    if(x<W-1&&y<H-1)d=Math.min(d,D[i+W+1]+1.414);if(x>0&&y<H-1)d=Math.min(d,D[i+W-1]+1.414);D[i]=d}
  let maxd=0;for(let i=0;i<N;i++)if(D[i]>maxd)maxd=D[i];
  const Rr=Math.min(cfg.R,Math.max(1.6,maxd*.95)),k=cfg.k||.85;
  let stp=1;while((W/stp)*(H/stp)>9000)stp++;
  const nx=Math.ceil(W/stp),ny=Math.ceil(H/stp),at=(x,y)=>x<0||y<0||x>=W||y>=H||!mask[y*W+x]?0:Math.max(0,D[y*W+x]-.5);
  const hs=new Float32Array((nx+1)*(ny+1));
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const X=Math.min(W,i*stp),Y=Math.min(H,j*stp),t=Math.min(1,(at(X-1,Y-1)+at(X,Y-1)+at(X-1,Y)+at(X,Y))/4/Rr);hs[j*(nx+1)+i]=Math.sqrt(1-(1-t)*(1-t))}
  const pos=new Float32Array((nx+1)*(ny+1)*3),uv=new Float32Array((nx+1)*(ny+1)*2),idx=[];
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const X=Math.min(W,i*stp),Y=Math.min(H,j*stp),q=j*(nx+1)+i;
    let s=0,c=0;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const ii=i+a,jj=j+b;if(ii>=0&&jj>=0&&ii<=nx&&jj<=ny){s+=hs[jj*(nx+1)+ii];c++}}
    pos[q*3]=vx+X*vw/W;pos[q*3+1]=-(vy+Y*vh/H);pos[q*3+2]=s/c*Rr*k;uv[q*2]=X/W;uv[q*2+1]=1-Y/H}
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){let cov=0;for(let y=j*stp;y<Math.min(H,(j+1)*stp)&&!cov;y++)for(let x=i*stp;x<Math.min(W,(i+1)*stp);x++)if(mask[y*W+x]){cov=1;break}
    if(!cov)continue;const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;idx.push(a,c,b,b,c,d)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  const tex=texOf(canvas,16),m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:tex,roughness:.6,alphaTest:.42,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:.3,envMapIntensity:.7}));
  m.castShadow=cfg.cast!==false;m.receiveShadow=true;return m;
}
/* the soft shadow of something hanging on the wall: its own outline, a little down and to the right */
function hungShadow(canvas,vb){
  const [vx,vy,vw,vh]=vb,c=document.createElement('canvas');c.width=Math.max(4,canvas.width>>2)+8;c.height=Math.max(4,canvas.height>>2)+8;
  const g=c.getContext('2d');try{g.filter='blur(2px)'}catch(e){}g.drawImage(canvas,4,4,c.width-8,c.height-8);g.filter='none';g.globalCompositeOperation='source-in';g.fillStyle='#2a1235';g.fillRect(0,0,c.width,c.height);
  const sx_=vw/(c.width-8),sy_=vh/(c.height-8),m=new THREE.Mesh(new THREE.PlaneGeometry(c.width*sx_,c.height*sy_),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,opacity:.3,depthWrite:false}));
  m.position.set(vx+vw/2+2.4,-(vy+vh/2)-3.2,-.4);m.renderOrder=1;return m;
}
const unit=z=>planePt(1,0,z).x-planePt(0,0,z).x;      /* meters for one room unit at depth z */
const worldX=(x,z)=>planePt(x,0,z).x;

/* ---------- the built-in furniture, made where the flat room first draws it ---------- */
async function furniture(item,meta){
  const g=new THREE.Group(),add=(m,x,y,z)=>{if(x!=null)m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;g.add(m);return m};
  if(item.key==='f:bed'){
    const zF=floorZ(258),x1=X2(116),x2=X2(308),bw=x2-x1,cx=(x1+x2)/2,frameM=M.wood(meta.frame,.45),L0=zF-.04;
    const mk=(geo,mat,x,y,z)=>add(new THREE.Mesh(geo,mat),x,y,z);
    mk(new RoundedBoxGeometry(bw,.07,L0,3,.025),frameM,cx,.17,.04+L0/2);
    [[-1,0],[1,0],[-1,1],[1,1]].forEach(([s,f])=>mk(new RoundedBoxGeometry(.07,.17,.07,2,.02),frameM,cx+s*(bw/2-.05),.085,f?zF-.06:.1));
    mk(new RoundedBoxGeometry(bw,.98,.09,4,.03),frameM,cx,.49,.06);
    mk(new RoundedBoxGeometry(bw,.36,.07,4,.025),frameM,cx,.34,zF-.04);
    mk(new RoundedBoxGeometry(bw-.1,.2,L0-.14,6,.07),M.cloth('#F7F3FB',.9),cx,.31,.1+(L0-.14)/2);
    const sc=await svgCanvas(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 188 70" width="1128" height="420">${meta.sheet}</svg>`,1128,420);
    const st=texOf(sc,16);st.wrapS=st.wrapT=THREE.RepeatWrapping;
    const qLen=(L0-.14)*.7,qz=zF-.1-qLen/2;
    mk(new RoundedBoxGeometry(bw-.04,.07,qLen,6,.03),new THREE.MeshPhysicalMaterial({map:st,roughness:.88,sheen:1,sheenColor:col('#ffffff'),sheenRoughness:.6}),cx,.46,qz);
    mk(new RoundedBoxGeometry(bw-.02,.08,.17,6,.035),M.cloth('#FFFFFF',.85),cx,.485,qz-qLen/2+.04);
    const pm=M.cloth('#FFFFFF',.8);[173,241].forEach(px=>mk(new RoundedBoxGeometry(.58,.17,.38,8,.07),pm,X2(px),.5,.34));
    g.add(softShadow(cx,0,zF/2+.05,bw+.5,zF+.3,.8));
  }else if(item.key==='f:dresser'){
    const zF=floorZ(216),x1=X2(8),x2=X2(104),w=x2-x1,h=planePt(0,152,zF).y,cx=(x1+x2)/2,dc=meta.dresC;
    add(new THREE.Mesh(new RoundedBoxGeometry(w,h,zF,4,.025),M.wood(dc,.42)),cx,h/2,zF/2);
    [[161,16],[180,15],[198,15]].forEach(([y,hh])=>{const yt=planePt(0,y,zF).y,yb=planePt(0,y+hh,zF).y;
      add(new THREE.Mesh(new RoundedBoxGeometry(w-.1,yt-yb-.015,.04,3,.012),M.wood(dc,.38)),cx,(yt+yb)/2,zF+.008);
      add(new THREE.Mesh(new RoundedBoxGeometry(.16,.03,.03,3,.012),M.gold()),cx,(yt+yb)/2,zF+.04)});
    [-1,1].forEach(s=>add(new THREE.Mesh(new THREE.CylinderGeometry(.03,.025,.06,12),M.wood('#6B3E1E',.5)),cx+s*(w/2-.06),0,zF-.06));
    g.add(softShadow(cx,0,zF/2+.05,w+.3,zF+.2,.7));
  }else if(item.key==='f:desk'){
    const zF=floorZ(214),x1=X2(338),x2=X2(476),w=x2-x1,cx=(x1+x2)/2,dkc=meta.deskC,ty=planePt(0,150,zF).y,td=Math.max(.5,zF),dm=M.wood(dkc,.4);
    add(new THREE.Mesh(new RoundedBoxGeometry(w,.045,td,3,.015),dm),cx,ty-.02,td/2);
    [x1+.05,x2-.05].forEach(lx=>[.06,td-.06].forEach(lz=>add(new THREE.Mesh(new RoundedBoxGeometry(.05,ty-.04,.05,2,.012),dm),lx,(ty-.04)/2,lz)));
    add(new THREE.Mesh(new RoundedBoxGeometry(.5,.36,td-.06,3,.015),dm),x2-.32,ty-.2,td/2);
    [0,1].forEach(i=>{add(new THREE.Mesh(new RoundedBoxGeometry(.44,.15,.02,2,.008),M.wood(dkc,.35)),x2-.32,ty-.12-i*.16,td+.002);add(new THREE.Mesh(new RoundedBoxGeometry(.14,.025,.02,2,.01),M.gold()),x2-.32,ty-.12-i*.16,td+.016)});
    g.add(softShadow(cx,0,td/2+.05,w+.3,td+.2,.6));
  }else{ /* a wall shelf, made around room point (168,118) */
    const zf=.3,top=planePt(0,118,zf).y,x1=planePt(118,0,zf).x,x2=planePt(218,0,zf).x,w=x2-x1,cx=(x1+x2)/2,wd=M.wood('#B98A57',.55);
    add(new THREE.Mesh(new RoundedBoxGeometry(w,.05,zf,3,.012),wd),cx,top-.025,zf/2);
    [x1+.09,x2-.09].forEach(bx=>{add(new THREE.Mesh(new RoundedBoxGeometry(.035,.2,.02,2,.006),wd),bx,top-.15,.012);const br=add(new THREE.Mesh(new RoundedBoxGeometry(.03,.29,.03,2,.008),wd),bx,top-.125,.14);br.rotation.x=1.012});
  }
  return g;
}
const HOME={'f:bed':[212,258],'f:dresser':[56,216],'f:desk':[407,214]};

/* ---------- putting every thing in its place; the same rules move it while she drags ---------- */
function placeItem(rec){
  const it=rec.item,o=rec.obj,items=R3.items,p=it.on&&it.on!=='sill'&&items[it.on]&&items[it.on].item;
  if(it.key==='f:shelfA'||it.key==='f:shelfB'){const a=planePt(168,118,.15),b=planePt(it.x,it.y,.15);o.position.set(b.x-a.x,b.y-a.y,0);return}
  if(HOME[it.key]){const [ax,ay]=HOME[it.key],z0=floorZ(ay),z1=floorZ(it.y),s=unit(z1)/unit(z0);o.scale.setScalar(s);o.position.set(worldX(it.x,z1)-s*worldX(ax,z0),0,z1-s*z0);return}
  if(it.rug){const zc=floorZ(it.y),zA=floorZ(it.y-30),zB=floorZ(it.y+30);o.position.set(worldX(it.x,zc),.006+rec.n*.0004,zc);o.scale.set(unit(zc),1,(zB-zA)/60);return}
  /* where does its bottom go? */
  let z,H=0;
  if(it.kind==='wall'){z=.012;const q=planePt(it.x,it.y,z);o.position.set(q.x,q.y,z);o.scale.setScalar(unit(z));return}
  if(it.on==='sill'){z=.07;H=planePt(0,124,.016).y}
  else if(p){
    if(p.key==='f:shelfA'||p.key==='f:shelfB'){z=.17;H=planePt(0,p.y,.3).y}
    else if(HOME[p.key]){const [,ay]=HOME[p.key],z0=floorZ(ay),z1=floorZ(p.y),s=unit(z1)/unit(z0);
      if(p.key==='f:bed'){z=z1-s*(z0-.66*z0/2.07);H=.51*s}else{z=z1-s*Math.max(.5,z0)*.48;H=s*planePt(0,p.key==='f:desk'?150:152,z0).y}}
    else{const zp=floorZ(p.y),dy=p.surf?-p.surf.dy:-p.box[1]*.42;z=zp+unit(zp)*9;H=unit(zp)*dy}
  }else z=Math.max(.05,floorZ(it.y));
  if(it.kind==='me'){
    const z0=floorZ(291),U0=planePt(350,164.5,z0).y/161;
    o.rotation.set(0,0,0);rec.legs.forEach(l=>l.rotation.x=0);
    if(p&&p.key==='f:bed'){const zb=floorZ(p.y),s=unit(zb)/unit(floorZ(258)),U=U0*s,zf=zb-.42*s;o.scale.setScalar(U);o.rotation.set(-.2,0,Math.PI/2);o.position.set(worldX(p.x,zf)+88*U,.5*s+30*U,zf) /* across the bed, head by the left pillow */}
    else if(p){const zp=floorZ(p.y),U=U0*unit(zp)/unit(z0),dy=p.surf?-p.surf.dy:-p.box[1]*.42,seat=unit(zp)*Math.max(14,dy);o.scale.setScalar(U);rec.legs.forEach(l=>l.rotation.x=-Math.PI/2);
      const za=zp+unit(zp)*16;o.position.set(worldX(p.x,za),Math.max(0,seat-30*U),za);o.rotation.y=Math.atan2(XC-o.position.x,CAMZ-za)*.5}
    else{const U=U0*unit(z)/unit(z0);o.scale.setScalar(U);o.position.set(worldX(it.x,z),0,z);o.rotation.y=Math.atan2(XC-o.position.x,CAMZ-z)}
    return;
  }
  o.position.set(worldX(it.x,z),H,z);o.scale.setScalar(unit(z));
  if(rec.shadow)rec.shadow.visible=H<.01;
}
export function moveItem(id,x,y,on){
  if(!R3||!R3.items||!R3.items[id])return;
  const r=R3.items[id];r.item.x=x;r.item.y=y;r.item.on=on;placeItem(r);
  for(const k in R3.items)if(R3.items[k].item.on===id)placeItem(R3.items[k]);
  R3.key='';req();
}
async function buildItem(item,sc,n){
  const rec={item:Object.assign({},item),n};
  if(['f:bed','f:dresser','f:desk','f:shelfA','f:shelfB'].includes(item.key)){rec.obj=await furniture(item,sc.meta);return rec}
  if(item.kind==='me'){
    if(!sc.avatar)return null;
    const maps=await avatarMaps(sc.avatar),g=await buildAvatar(sc.avatar,{maps});
    /* a little taller in the room: scaled inside a holder so feet stay on the floor and placement code is unchanged */
    const W=new THREE.Group();g.scale.setScalar(1.1);W.add(g);W.userData=g.userData;rec.obj=W;rec.legs=g.userData.legs||[];return rec;
  }
  if(item.model){
    const g=new THREE.Group(),m=item.model==='tree'?bigTree(item.tree.decor,item.tree.boxes):FLOOR3D[item.model]&&FLOOR3D[item.model]({accent:sc.meta.accent});
    if(!m)return null;
    m.traverse(q=>{if(q.isMesh||q.isInstancedMesh){q.castShadow=true;q.receiveShadow=true}});g.add(m);
    const w=item.model==='tree'?150:Math.max(24,item.box[2]-item.box[0]),sh=softShadow(0,0,0,w*1.15,Math.max(20,w*.7),.85);sh.position.y=.7;g.add(sh);rec.shadow=sh;rec.obj=g;rec.item.kind=item.kind==='tree'?'floor':item.kind;return rec;
  }
  const b=item.box;
  if(item.rug){ /* flat on the floor */
    const c=await svgCanvas(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-122 -112 244 224" width="976" height="896">${sc.defs}<g>${item.art}</g></svg>`,976,896);
    /* 244 by 224 in the artwork becomes 293 wide and 60 deep, the same squash as the flat room */
    const g=new THREE.Group(),geo=new THREE.PlaneGeometry(244*1.2,60);geo.rotateX(-Math.PI/2);
    const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({map:texOf(c,16),transparent:true,alphaTest:.04,roughness:.95}));m.receiveShadow=true;g.add(m);
    rec.obj=g;rec.item.rug=1;return rec;
  }
  const pad=3,vb=[b[0]-pad,b[1]-pad,b[2]-b[0]+2*pad,b[3]-b[1]+2*pad],k=Math.max(2,Math.min(4,360/Math.max(vb[2],vb[3])));
  const cw=Math.ceil(vb[2]*k),ch=Math.ceil(vb[3]*k);
  const c=await svgCanvas(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" width="${cw}" height="${ch}">${sc.defs}${item.art}</svg>`,cw,ch);
  const g=new THREE.Group(),standing=item.kind==='floor'||item.kind==='furn';
  const mesh=reliefObj(c,vb,{R:item.kind==='wall'?5:standing?12:9,k:.85,cast:item.kind!=='wall'});g.add(mesh);
  if(item.kind==='wall')g.add(hungShadow(c,vb));
  else{const w=b[2]-b[0],sh=softShadow(0,0,4,w*1.15,Math.max(14,w*.45),.8);sh.position.y=.7;g.add(sh);rec.shadow=sh}
  rec.obj=g;return rec;
}

/* everything that decides how a thing looks (not where it is) */
function signature(item,sc){
  const art=item.art||'',me=item.kind==='me',built=['f:bed','f:dresser','f:desk','f:shelfA','f:shelfB'].includes(item.key);
  return JSON.stringify([item.key,item.kind,art,item.box,item.model,item.tree,item.rug,art.includes('url(#')?sc.defs:'',built||item.model?sc.meta:'',me?sc.avKey:'']);
}
export const reusedCount=()=>R3?R3.reused||0:0;
/* how much the room holds on the graphics card, for the browser check */
export const graphicsMemory=()=>R3?Object.assign({},R3.renderer.info.memory):null;
export async function mountScene(box,sc){
  const S=room3dRenderer();
  if(S.canvas.parentElement!==box)box.appendChild(S.canvas);
  if(S.content&&S.key===sc.key){S.w=0;req();return}
  const token=(S.token=(S.token||0)+1);
  const built=new THREE.Group(),items={},meta=sc.meta,pick=[];
  const ftex=floorTexture();ftex.repeat.set(5,2.6);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(14,10),new THREE.MeshPhysicalMaterial({map:ftex,roughness:.46,clearcoat:.5,clearcoatRoughness:.25}));
  floor.rotation.x=-Math.PI/2;floor.position.set(XC,0,3);floor.receiveShadow=true;built.add(floor);
  const wall=new THREE.Mesh(new THREE.PlaneGeometry(14,3.4),M.paint(meta.wall,.9));wall.position.set(XC,1.7,0);wall.receiveShadow=true;built.add(wall);
  const ceil=new THREE.Mesh(new THREE.PlaneGeometry(14,10),M.paint('#FFFFFF',.95));ceil.rotation.x=Math.PI/2;ceil.position.set(XC,3.4,3);built.add(ceil);
  const bb=new THREE.Mesh(new RoundedBoxGeometry(14,.1,.03,2,.01),M.paint('#FFFFFF',.5));bb.position.set(XC,.05,.016);bb.receiveShadow=true;built.add(bb);
  const crown=new THREE.Mesh(new RoundedBoxGeometry(14,.07,.03,2,.01),M.paint('#FFFFFF',.5));crown.position.set(XC,WALLH-.01,.016);built.add(crown);
  if(sc.lights)fairyLights(built);
  if(sc.xmas)christmasTrim(built,pick);
  /* the parts that belong to the room itself: window, and the party and Halloween touches */
  const wrap=inner=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-LX} 0 ${FW} 330" width="${FW*2}" height="660">${sc.defs}${inner}</svg>`;
  const jobs=[{inner:sc.window,R:5,k:.8,emi:.75,zOf:()=>({z:.016}),shadow:.3},{inner:sc.back,R:3,k:.9,emi:.3,zOf:()=>({z:.012}),shadow:.4},
    {inner:sc.front,R:10,k:.85,emi:.3,zOf:q=>{if(q.y1<208)return{z:.05};const z=Math.max(.05,floorZ(q.y1));return{z,dy:-planePt(0,q.y1,z).y,top:0,blob:1,cast:1}}}];
  for(const j of jobs){if(!j.inner)continue;const c=await svgCanvas(wrap(j.inner),FW*2,660);if(j.shadow)built.add(wallShadow(c,.004,j.shadow));built.add(reliefLayer(c,j,pick))}
  let n=0;const kept=[];
  for(const item of sc.items){
    const sig=signature(item,sc),old=S.content&&S.items&&S.items[item.id],i=n++;
    if(old&&old.sig===sig){ /* looks the same as before: keep the finished model and only move it */
      const rec=Object.assign({},old,{item:Object.assign({},item),n:i});if(item.model==='tree')rec.item.kind='floor';if(item.rug)rec.item.rug=1;items[item.id]=rec;kept.push(rec);continue}
    const rec=await buildItem(item,sc,i);if(!rec)continue;rec.sig=sig;items[item.id]=rec;built.add(rec.obj);
  }
  const winX=X2(202);
  const sun=new THREE.SpotLight('#FFE3AE',26,14,.34,.9,1.3);sun.position.set(winX,1.35,-.6);sun.target.position.set(X2(190),0,2.8);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;sun.shadow.camera.near=.2;sun.shadow.camera.far=12;
  if(sc.window)built.add(sun,sun.target);
  const dl=sc.items.find(q=>q.key.startsWith('r:dlamp:'));if(dl){const lamp=new THREE.PointLight('#FFD9A0',2.2,3.2,2);lamp.position.set(X2(dl.x),1.2,.35);built.add(lamp)}
  const fill=new THREE.DirectionalLight('#EAF0FF',.38);fill.position.set(XC-2,3,6);built.add(fill);
  built.add(new THREE.HemisphereLight('#FFF4F8','#B88A60',.32));
  if(token!==S.token){disposeTree(built);return}
  kept.forEach(rec=>built.add(rec.obj)); /* this lifts them out of the old picture before it is thrown away */
  if(S.content){S.scene.remove(S.content);disposeTree(S.content)}
  S.content=built;S.items=items;S.key=sc.key;S.scene.add(built);S.reused=kept.length;
  for(const k in items)placeItem(items[k]);
  req();
}
export function unmountRoom(){if(R3&&R3.canvas.parentElement)R3.canvas.remove()}
/* put the room canvas into a freshly drawn box right away, so the screen does not flash while the scene is rebuilt */
export function attachRoom(box){
  if(!R3||!R3.content)return false;
  if(R3.canvas.parentElement!==box)box.appendChild(R3.canvas);
  R3.w=0;req();return true;
}
