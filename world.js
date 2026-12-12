/* ===== Laila's world: rooms, things that move, and a storage drawer =====
   Every thing in a room is its own object: a place (x, y = where its bottom middle sits, in room units), the room it is in,
   and what it rests on. Nothing is saved until she moves something: the starting places are worked out from the room she
   already had (avatar.room), and her changes are kept in avatar.put (places) and avatar.look (colors per room).
   Room units: x from -184 to 540, y from 0 (ceiling) to 330 (front of the floor). The wall meets the floor at 206. */
'use strict';
const WX0=-184,WW=724,WX1=WX0+WW;
const ROOMS=[
  {id:'bed',name:'Bedroom',at:0,win:1},
  {id:'nook',name:'Reading Nook',at:0},
  {id:'grad',name:'Common Room',at:5200,win:1,look:{wallcol:'#C9857C',view:'night',curtains:'night'}},
  {id:'sweet',name:'Sweet Shop',at:10000,win:1,look:{wallcol:'#FFD9E8',view:'day',curtains:'pink'}},
  {id:'creature',name:'Creature Room',at:16000,win:1,look:{wallcol:'#CDE8C4',view:'sunset',curtains:'sheer'}},
  {id:'stars',name:'Star Observatory',at:23000,win:1,look:{wallcol:'#8C93C9',view:'night',curtains:'blue'}},
  {id:'beach',name:'Beach House',at:31000,win:1,look:{wallcol:'#BDEBF2',view:'sea',curtains:'sheer'}},
  {id:'studio',name:'Art and Music Studio',at:40000,win:1,look:{wallcol:'#F6E7C8',view:'day',curtains:'lav'}},
  {id:'champ',name:"Champions' Hall",at:50000,look:{wallcol:'#D9C79A'}}
];
/* her star total, remembered until the history changes (it is asked for many times while drawing) */
let STARS=null;
function starsNow(){
  const l=S.sessions;
  if(!STARS||STARS.a!==l||STARS.n!==l.length||STARS.f!==l[0])STARS={a:l,n:l.length,f:l[0],v:stats().stars};
  return STARS.v;
}
const roomBy=id=>ROOMS.find(r=>r.id===id)||ROOMS[0];
const roomOpen=(r,stars)=>(stars==null?starsNow():stars)>=r.at;
const openRooms=()=>{const n=starsNow();return ROOMS.filter(r=>roomOpen(r,n))};
const curRoom=()=>{const r=roomBy(S.room||'bed');return roomOpen(r)?r.id:'bed'};

/* ---------- what exists ---------- */
const STYLE_G=['wallcol','sheets','frame','deskcol','dcol','curtains','view'];
const DUP_G={shelf:'dtop',ushelfM:'dmid',ushelfR:'dright',rug2:'rug',laundry2:'laundry'};
const GKIND={poster:'wall',walldeco:'wall',hook:'wall',rug:'rug',pillows:'top',dlamp:'top',dmid:'top',dright:'top',dtop:'top',laundry:'floor',floorx:'floor',windec:'top'};
/* furniture everybody has. surf: where things can rest on it (dy from its bottom, hw half width) */
const BASICS=[
  {key:'f:bed',name:'Bed',kind:'furn',surf:{dy:-40,hw:84},box:[-96,-144,96,2],at:[212,258]},
  {key:'f:dresser',name:'Dresser',kind:'furn',surf:{dy:-64,hw:48},box:[-50,-65,50,9],at:[56,216]},
  {key:'f:desk',name:'Desk',kind:'furn',surf:{dy:-64,hw:68},box:[-70,-65,70,2],at:[407,214]},
  {key:'f:shelfA',name:'Wall shelf',kind:'shelf',surf:{dy:0,hw:50},box:[-52,-4,52,19],at:[168,118]},
  {key:'f:shelfB',name:'Second wall shelf',kind:'shelf',surf:{dy:0,hw:50},box:[-52,-4,52,19],at:[168,162]},
  {key:'f:cal',name:'Wall calendar',kind:'wall',box:[-25,-58,27,2],at:[450,100]},
  {key:'me',name:'Laila',kind:'me',box:[-27,-122,27,2],at:[350,291]},
  {key:'f:tree',name:'Christmas tree',kind:'tree',box:[-58,-240,58,40],at:[-54,262]}
];
const SILL={x:202,y:124,hw:48};
let CATMEMO=null;
function catalog(){
  if(CATMEMO)return CATMEMO;
  const C=new Map();
  BASICS.forEach(b=>C.set(b.key,b));
  ROOM_G.forEach(g=>{
    if(g.dup||!GKIND[g.k])return;
    g.opts.forEach(o=>{
      if(!o.id||o.id==='none'||(g.k==='walldeco'&&o.id==='lights'))return;
      let kind=GKIND[g.k];
      if(g.k==='windec'&&o.id==='scope')kind='floor';
      C.set(`r:${g.k}:${o.id}`,{key:`r:${g.k}:${o.id}`,g:g.k,o,name:o.name,kind});
    });
  });
  worldPrizes().concat(owlItems()).forEach(p=>C.set(p.key,p));
  return CATMEMO=C;
}
const itemInfo=key=>catalog().get(key);
const keyOf=inst=>String(inst).split('~')[0];
/* has she earned it? */
function itemOwned(it,env){
  if(!it)return false;
  if(it.o)return prizeUnlocked(it.o,env);
  if(it.owl)return owlOwned(it);
  if(it.world)return env.stars>=it.at;
  if(it.key==='f:tree')return xmas();
  return true;
}

/* ---------- artwork for one thing, drawn around its own bottom middle ---------- */
function styleR(room){
  const av=getAv(),base=getRoom(av),r=roomBy(room),R=Object.assign({},base,{mine:base.mine});
  const L=av.look||{};
  if(r.look){Object.assign(R,{wallcol:r.look.wallcol,view:r.look.view||'day',curtains:r.look.curtains||'sheer'})}
  STYLE_G.forEach(k=>{if(L[room+'.'+k])R[k]=L[room+'.'+k]});
  R.lights=L[room+'.lights']!==undefined?L[room+'.lights']==='1':(room==='bed'||room==='nook')&&base.walldeco.includes('lights');
  return R;
}
const blankR=R=>Object.assign({},R,{walldeco:[],windec:[],floorx:[],dtop:[]});
function wallHex(R){return /^#/.test(R.wallcol)?R.wallcol:(WALLS.find(w=>w.id===R.wallcol)||WALLS[0]).sw}
function partsFor(R){const p=roomParts(R,getAv());if(/^#/.test(R.wallcol))p.wall=R.wallcol;return p}
const FLOORART={
  globe:`<g transform="translate(82 0)"><path d="M240 214V196" stroke="#6B3E1E" stroke-width="3"/><ellipse cx="240" cy="214" rx="11" ry="3.5" fill="#6B3E1E"/><circle cx="240" cy="182" r="16" fill="#4C9BD6"/><path d="M230 176Q236 170 242 176Q240 184 234 184ZM244 188Q250 186 252 192Q248 196 244 194Z" fill="#7CCB8A"/><path d="M226 182Q240 196 254 182" stroke="#fff" stroke-width=".8" fill="none" opacity=".6"/></g>`,
  bigplant:`<g transform="translate(-70 0)"><rect x="94" y="230" width="22" height="22" rx="3" fill="#C8643A"/><path d="M105 230Q90 212 88 196M105 230Q104 208 104 190M105 230Q120 212 124 198M105 230Q96 220 80 218M105 230Q116 218 130 214" stroke="#2E8A4F" stroke-width="5" fill="none" stroke-linecap="round"/></g>`,
  ball:`<g transform="translate(132 288)"><circle r="9" fill="#fff" stroke="#222" stroke-width="1.4"/><polygon points="0,-3.6 3.4,-1.1 2.1,2.9 -2.1,2.9 -3.4,-1.1" fill="#222"/></g>`
};
/* the drawing in its own original coordinates */
function rawArt(it,R,P){
  if(it.world)return it.art;
  switch(it.key){
    case'f:bed':return P.bedArt+P.quiltArt;
    case'f:dresser':return P.dresserArt;
    case'f:desk':return P.deskArt;
    case'f:shelfA':case'f:shelfB':return`<rect x="-48" y="2" width="100" height="6" rx="2" fill="#000" opacity=".14"/><rect x="-50" y="0" width="100" height="6" rx="2" fill="#B98A57" stroke="rgba(0,0,0,.2)"/><rect x="-50" y="0" width="100" height="2" rx="1" fill="#fff" opacity=".4"/><path d="M-42 6V17L-30 6M42 6V17L30 6" stroke="#7A5530" stroke-width="2.4" fill="none" stroke-linejoin="round"/>`;
    case'f:cal':return roomCal();
  }
  const g=it.g,id=it.o.id,R1=blankR(R);
  switch(g){
    case'poster':{const o=id==='mine'?minePoster(R.mine):POSTERS.find(p=>p.id===id);if(!o)return'';
      return`<g transform="scale(${id==='mine'?1.3:1})"><rect x="1.6" y="2.6" width="40" height="56" rx="2" fill="#000" opacity=".16"/><rect width="40" height="56" rx="2" fill="${o.bg}" stroke="#fff" stroke-width="2.5"/>${o.art}<path d="M0 0H26L0 34Z" fill="#fff" opacity=".1"/></g>`}
    case'walldeco':R1.walldeco=[id];
      if(id==='clock')return`<circle cx="80" cy="100" r="11" fill="#fff" stroke="#8A6B4A" stroke-width="3"/><path d="M80 100V92M80 100L85 102" stroke="#2A1630" stroke-width="2" stroke-linecap="round"/>`;
      if(id==='pennants')return`<path d="M336 100Q406 118 478 100" stroke="#6B5A3A" fill="none"/>`+[344,366,388,410,432,454].map((x,i)=>`<path d="M${x} ${106+Math.sin(i)*3}l9 0l-4.5 14Z" fill="${['#B8283A','#E3B94F','#2B4590','#2E8A4F','#B8283A','#E3B94F'][i]}"/>`).join('');
      return decoExtra(R1)+decoExtra2(R1)+xmasDeco(R1);
    case'hook':return partsFor(Object.assign({},R,{hook:id})).hookArt;
    case'rug':return P.rugOf(id);
    case'pillows':return partsFor(Object.assign({},R,{pillows:id})).pillow;
    case'dlamp':return partsFor(Object.assign({},R,{dlamp:id})).lamp;
    case'dmid':return P.MIDM[id]||'';
    case'dright':return P.RIGHTM[id]||'';
    case'dtop':return P.dtopOf([id]);
    case'laundry':return P.lbOf(id);
    case'windec':if(id==='scope')return`<g transform="translate(10 0)"><path d="M196 168L176 214M196 168L198 216M196 168L220 214" stroke="#6B3E1E" stroke-width="3" stroke-linecap="round"/><g transform="translate(196 168) rotate(32)"><rect x="-6" y="-48" width="12" height="54" rx="4" fill="#2B4590"/><rect x="-7" y="-30" width="14" height="5" fill="#E3B94F"/><rect x="-4" y="-56" width="8" height="10" rx="2" fill="#555"/></g></g>`;
      R1.windec=[id];return windExtra(R1);
    case'floorx':{if(FLOORART[id])return FLOORART[id];
      if(id==='beanbag')return`<g transform="translate(60 0)"><path d="M340 286Q336 252 366 244Q396 252 398 286Z" fill="${P.accent}"/><path d="M356 250Q366 258 376 250" stroke="rgba(0,0,0,.2)" stroke-width="2" fill="none"/></g>`;
      const x=XFLOOR.find(f=>f.id===id);if(x)return`<g transform="translate(${x.x} ${x.y})">${x.art}</g>`;
      R1.floorx=[id];return floorExtra(R1)+floorExtra2(R1)}
  }
  return'';
}
/* bounding boxes of the older artwork, in its own coordinates: [left, top, right, bottom] */
const ARTBOX=/*ARTBOX*/{"r:pillows:heart":[-15,-17,15,14],"r:pillows:star":[-18,-18,18,15],"r:pillows:round":[-15,-15,15,15],"r:pillows:moon":[-16,-17,20,16],"r:pillows:owl":[-15,-15,15,15],"r:pillows:shell":[-18,-15,18,11],"r:pillows:cat":[-15,-18,15,15],"r:pillows:brick":[-17,-11,17,11],"r:pillows:fball":[-19,-12,19,12],"r:pillows:pi":[-16,-16,16,16],"r:pillows:abc":[-16,-14,16,14],"r:pillows:sol":[-17,-17,17,17],"r:pillows:globep":[-16,-16,16,16],"r:pillows:pil_snow":[-16,-16,16,16],"r:pillows:g_pil_pepper":[-18,-18,19,19],"r:pillows:g_pil_ginger":[-16,-16,16,16],"r:dlamp:lamp":[-10,-41,25,1],"r:dlamp:starlamp":[-14,-42,14,1],"r:dlamp:moonlamp":[-15,-36,18,1],"r:dlamp:la_bulb":[-17,-42,17,1],"r:dlamp:la_read":[-14,-33,14,1],"r:dlamp:la_farol":[-12,-38,12,1],"r:dlamp:la_globe":[-17,-39,17,1],"r:dmid:books":[-16,-25,16,1],"r:dmid:art":[-15,-25,19,1],"r:dmid:laptop":[-18,-27,18,1],"r:dmid:scope":[-13,-33,13,1],"r:dmid:tablet":[-17,-31,21,1],"r:dmid:console":[-18,-18,18,1],"r:dmid:bricks":[-16,-30,16,1],"r:dmid:crunch":[-17,-33,17,1],"r:dmid:dm_abacus":[-17,-25,18,1],"r:dmid:dm_dict":[-17,-31,17,1],"r:dmid:dm_map":[-18,-19,18,6],"r:dmid:dm_chess":[-18,-19,18,6],"r:dmid:g_cookies":[-20,-23,19,3],"r:dmid:g_train":[-18,-31,18,1],"r:dright:penc":[-9,-29,9,1],"r:dright:plant":[-15,-35,15,1],"r:dright:photo":[-11,-27,11,1],"r:dright:snow":[-13,-30,13,1],"r:dright:owlfig":[-10,-22,10,2],"r:dright:trophy":[-15,-29,15,1],"r:dright:switch":[-16,-14,16,1],"r:dright:doll":[-8,-30,8,2],"r:dright:kitten":[-8,-19,14,2],"r:dright:blaster":[-16,-12,18,8],"r:dright:bottle":[-6,-27,6,1],"r:dright:dr_cubes":[-13,-25,13,2],"r:dright:dr_bee":[-10,-25,10,1],"r:dright:dr_cactus":[-10,-31,10,1],"r:dright:dr_maracas":[-11,-27,11,2],"r:dright:dr_hourglass":[-9,-28,9,0],"r:dright:nutcracker":[-9,-41,9,1],"r:dright:g_village":[-17,-39,17,1],"r:dright:g_deer":[-13,-42,22,1],"r:dright:g_minitree":[-14,-44,14,1],"r:poster:mine":[-1,-1,56,78],"r:poster:planets":[-1,-1,43,60],"r:poster:unicorn":[-1,-1,43,60],"r:poster:rainbow":[-1,-1,43,60],"r:poster:castle":[-1,-1,43,60],"r:poster:owlpost":[-1,-1,43,60],"r:poster:galaxy":[-1,-1,43,60],"r:poster:soccer":[-1,-1,43,60],"r:poster:football":[-1,-1,43,60],"r:poster:usa":[-1,-1,43,60],"r:poster:bee":[-1,-1,43,60],"r:poster:times":[-1,-1,43,60],"r:poster:palm":[-1,-1,43,60],"r:poster:flagfb":[-1,-1,43,60],"r:poster:sports":[-1,-1,43,60],"r:poster:tour":[-1,-1,43,60],"r:poster:kitten":[-1,-1,43,60],"r:poster:mermaid":[-1,-1,43,60],"r:poster:brickp":[-1,-1,43,60],"r:poster:game":[-1,-1,43,60],"r:poster:elems":[-1,-1,43,60],"r:poster:p_pi":[-1,-1,43,60],"r:poster:p_shapes":[-1,-1,43,60],"r:poster:p_clock":[-1,-1,43,60],"r:poster:p_abc":[-1,-1,43,60],"r:poster:p_dict":[-1,-1,43,60],"r:poster:p_hola":[-1,-1,43,60],"r:poster:p_mex":[-1,-1,43,60],"r:poster:p_esp":[-1,-1,43,60],"r:poster:p_numeros":[-1,-1,43,60],"r:poster:p_world":[-1,-1,43,60],"r:poster:p_compass":[-1,-1,43,60],"r:poster:p_scholar":[-1,-1,43,60],"r:poster:p_td":[-1,-1,43,60],"r:hook:backpack":[103,58,149,115],"r:hook:soccerbag":[103,61,149,101],"r:hook:robe":[103,61,149,125],"r:hook:jersey":[103,61,149,113],"r:hook:flagbelt":[103,61,149,99],"r:hook:hk_bookbag":[103,58,149,109],"r:hook:hk_sombrero":[95,57,157,96],"r:hook:hk_cap":[95,61,157,113],"r:walldeco:clock":[68,88,92,112],"r:walldeco:pennants":[335,99,479,124],"r:walldeco:shelf":[261,75,309,101],"r:walldeco:tv":[261,25,343,77],"r:walldeco:medals":[311,87,351,115],"r:walldeco:guitarw":[340,33,380,98],"r:walldeco:wd_ruler":[3,29,18,191],"r:walldeco:wd_abc":[337,11,479,40],"r:walldeco:wd_papel":[58,13,143,32],"r:walldeco:wd_worldmap":[423,55,473,93],"r:walldeco:wd_honor":[375,87,441,121],"r:walldeco:xwreath":[59,27,101,76],"r:walldeco:stockings":[-101,170,-33,203],"r:windec:scope":[185,115,243,217],"r:windec:wn_nook":[165,102,219,125],"r:windec:wn_cactus":[219,97,237,125],"r:dtop:mirror":[16,111,44,151],"r:dtop:jewel":[51,135,75,153],"r:dtop:music":[57,123,79,153],"r:dtop:plantd":[75,121,97,153],"r:dtop:cup":[33,129,59,153],"r:dtop:doll":[80,122,96,154],"r:dtop:kitten":[64,133,86,154],"r:dtop:shells":[10,140,36,154],"r:dtop:dt_bee":[87,130,105,154],"r:dtop:dt_pinata":[29,129,51,154],"r:dtop:velitas":[13,121,53,153],"r:dtop:gingerbread":[44,119,84,153],"r:laundry:basket":[309,237,347,285],"r:laundry:hamperp":[308,237,348,285],"r:laundry:hamperstar":[308,237,348,285],"r:laundry:net":[305,245,351,285],"r:floorx:globe":[305,165,339,219],"r:floorx:beanbag":[398,243,459,287],"r:floorx:bigplant":[9,189,61,253],"r:floorx:ball":[122,278,142,298],"r:floorx:dumbbells":[142,281,200,298],"r:floorx:mat":[297,278,347,298],"r:floorx:sneakers":[209,281,265,300],"r:floorx:football":[266,275,298,301],"r:floorx:brickbin":[358,245,394,281],"r:floorx:dollhouse":[403,209,461,255],"r:floorx:fx_robot":[49,236,79,294],"r:floorx:fx_bookpile":[15,264,45,290],"r:floorx:fx_guitar":[448,225,482,297],"r:floorx:xtree":[-57,156,-3,261],"r:floorx:presents":[-5,247,34,285],"r:floorx:snowman":[128,203,160,274]}/*END*/;
/* {art: svg around (0,0), box: [x0,y0,x1,y1] around (0,0)} */
function itemArt(key,R,P){
  const it=itemInfo(key);if(!it)return null;
  if(it.world)return{art:it.art,box:it.box,rug:it.rug};
  if(it.kind==='me')return{art:bodySvg(getAv()).replace('width="100%" height="100%"','x="-37.5" y="-122.5" width="75" height="127.5"'),box:it.box};
  if(it.kind==='tree')return{art:treeSvg(treeHung())+presBoxes().sort((a,b)=>a.z-b.z).map(b=>`<g transform="translate(${b.x} ${(b.z*.55).toFixed(1)})">${boxSvg(b.c,b.r,b.w,b.h)}</g>`).join(''),box:it.box};
  const raw=rawArt(it,R,P);
  if(it.at){const[ax,ay]=it.key.startsWith('f:shelf')?[0,0]:it.at;return{art:`<g transform="translate(${-ax} ${-ay})">${raw}</g>`,box:it.box}}
  if(it.g==='rug')return{art:raw,box:[-120,-28,120,28],rug:1};
  const b=ARTBOX[key]||[-20,-30,20,0],ax=(b[0]+b[2])/2,ay=b[3];
  return{art:`<g transform="translate(${-ax} ${-ay})">${raw}</g>`,box:[b[0]-ax,b[1]-ay,b[2]-ax,b[3]-ay]};
}
const surfOf=key=>{const it=itemInfo(key);return it&&it.surf};
const isSeat=key=>{const it=itemInfo(key);return!!(it&&(it.seat||key==='r:floorx:beanbag'))};

/* ---------- where everything is ---------- */
const pack=o=>`${o.room}|${Math.round(o.x)}|${Math.round(o.y)}|${o.on||''}`;
const unpack=(inst,v)=>{const[room,x,y,on]=String(v).split('|');return{id:inst,key:keyOf(inst),room,x:+x,y:+y,on:on||''}};
/* the starting arrangement: exactly what her one old room showed, with the nook now a room of its own */
function basePut(){
  const av=getAv(),R=getRoom(av),P={},stars=starsNow();
  const add=(key,room,x,y,on)=>{if(!itemInfo(key))return;let id=key,n=1;while(P[id])id=key+'~'+(++n);P[id]=pack({room,x,y,on});return id};
  const home=(key,dx)=>{const it=itemInfo(key);if(!it)return[200,280];if(it.at)return it.at;const b=ARTBOX[key]||[180,250,220,280];return[(b[0]+b[2])/2+(dx||0),b[3]]};
  const native=(key,room,on,dx)=>{const[x,y]=home(key,dx);add(key,room,x,y,on)};
  BASICS.forEach(b=>{const nook=b.key.startsWith('f:shelf');if(b.key==='f:tree'&&!xmas())return;add(b.key,nook?'nook':'bed',b.at[0],b.at[1])});
  if(R.rug&&R.rug!=='none')add('r:rug:'+R.rug,'bed',212,281);
  if(R.rug2&&R.rug2!=='none')add('r:rug:'+R.rug2,'nook',168,296);
  if(R.pillows&&R.pillows!=='none')add('r:pillows:'+R.pillows,'bed',262,218,'f:bed');
  if(R.dlamp)add('r:dlamp:'+R.dlamp,'bed',365,150,'f:desk');
  if(R.dmid)add('r:dmid:'+R.dmid,'bed',408,150,'f:desk');
  if(R.dright)add('r:dright:'+R.dright,'bed',450,150,'f:desk');
  const POS=[['bed',38,80],['bed',316,97],['bed',398,82],['nook',138,78],['nook',186,78]];
  (R.posters||[]).forEach((id,i)=>{if(id&&POS[i])add('r:poster:'+id,POS[i][0],POS[i][1],POS[i][2])});
  if(R.hook&&R.hook!=='none')native('r:hook:'+R.hook,'bed');
  (R.walldeco||[]).forEach(id=>{if(id!=='lights')native('r:walldeco:'+id,'bed')});
  (R.windec||[]).forEach(id=>native('r:windec:'+id,'bed',id==='scope'?'':'sill'));
  (R.dtop||[]).forEach(id=>{const[x]=home('r:dtop:'+id);add('r:dtop:'+id,'bed',x,152,'f:dresser')});
  (R.shelf||[]).forEach(id=>{const[x]=home('r:dtop:'+id);add('r:dtop:'+id,'nook',Math.max(122,Math.min(214,168+(x-56)*.9)),162,'f:shelfB')});
  if(R.ushelfM&&R.ushelfM!=='none')add('r:dmid:'+R.ushelfM,'nook',148,118,'f:shelfA');
  if(R.ushelfR&&R.ushelfR!=='none')add('r:dright:'+R.ushelfR,'nook',192,118,'f:shelfA');
  (R.floorx||[]).forEach(id=>{const at={globe:[322,214],bigplant:[35,262],ball:[132,288],beanbag:[429,286],xtree:[128,318],presents:[30,302],snowman:[144,272]}[id];
    if(at)add('r:floorx:'+id,'bed',at[0],at[1]);else native('r:floorx:'+id,'bed')});
  if(R.laundry&&R.laundry!=='none')add('r:laundry:'+R.laundry,'bed',84,284);
  if(R.laundry2&&R.laundry2!=='none')add('r:laundry:'+R.laundry2,'nook',60,292);
  /* every opened room comes with its first pieces already inside */
  ROOMS.forEach(r=>{if(r.at&&stars>=r.at)worldPrizes().filter(p=>p.room===r.id&&p.start).forEach(p=>add(p.key,r.id,p.start[0],p.start[1]))});
  return P;
}
/* things that can appear later and so are never part of the frozen arrangement: the built-ins and a new room's first pieces */
function newPieces(){
  const P={},stars=starsNow();
  BASICS.forEach(b=>{if(b.key!=='f:tree'||xmas())P[b.key]=pack({room:b.key.startsWith('f:shelf')?'nook':'bed',x:b.at[0],y:b.at[1]})});
  ROOMS.forEach(r=>{if(r.at&&stars>=r.at)worldPrizes().filter(p=>p.room===r.id&&p.start).forEach(p=>{P[p.key]=pack({room:r.id,x:p.start[0],y:p.start[1]})})});
  return P;
}
/* Once, after the shared copy has arrived: write down the whole arrangement. From then on the old one-room settings are
   not consulted, so an out-of-date computer cannot shift anything. Everyone starts from the same data, so copies agree. */
function freezeLayout(){
  const a=getAv();if(a.lv>=1)return false;
  const put=Object.assign(basePut(),a.put||{});
  a.put=put;a.lv=1;store.set('lmath.avatar',a);touchProfile();return true;
}
function placed(){
  const a=getAv(),P=Object.assign(a.lv>=1?newPieces():basePut(),a.put||{});
  return Object.keys(P).filter(k=>P[k]&&itemInfo(keyOf(k))).map(k=>unpack(k,P[k])).filter(o=>o.key!=='f:tree'||xmas());
}
function roomItems(room){
  const all=placed(),here=all.filter(o=>o.room===room);
  const by=Object.fromEntries(here.map(o=>[o.id,o]));
  /* anything resting on something that has left the room stays where it is, on its own */
  here.forEach(o=>{if(o.on&&o.on!=='sill'&&!by[o.on])o.on=''});
  /* shown, not saved: the tree keeps its star on screen, and anything saved behind furniture comes into view */
  here.forEach(o=>{if(o.key==='f:tree'&&o.y<TREE_MINY)o.y=TREE_MINY});
  here.slice().sort((a,b)=>b.y-a.y).forEach(o=>{
    const p=inView(o,o,here),dx=p.x-o.x,dy=p.y-o.y;if(!dx&&!dy)return;
    o.x=p.x;o.y=p.y;here.forEach(q=>{if(q.on===o.id){q.x+=dx;q.y+=dy}});
  });
  return here;
}
function savePut(changes){
  const a=getAv();a.put=Object.assign({},a.put||{},changes);store.set('lmath.avatar',a);touchProfile();
}
/* a sensible first spot for something coming out of the drawer */
function freshSpot(room,it,here){
  const k=here.length;
  if(it.kind==='rug')return{x:212,y:281};
  if(it.kind==='wall'){for(const x of[212,60,330,-40,420,140,270,-90])for(const y of[100,170,70])if(!here.some(o=>{const i=itemInfo(o.key);return i.kind==='wall'&&Math.abs(o.x-x)<42&&Math.abs(o.y-y)<46})&&!(roomBy(room).win&&x>130&&x<280&&y<200))return{x,y};return{x:60+k*17%330,y:110}}
  if(it.kind==='shelf')return{x:300,y:140};
  if(it.kind==='top'){
    const surfaces=here.filter(o=>surfOf(o.key));
    for(const s of surfaces){const sf=surfOf(s.key),y=s.y+sf.dy;
      for(const f of[0,-.55,.55,-.85,.85]){const x=s.x+f*sf.hw;if(!here.some(o=>o.on===s.id&&Math.abs(o.x-x)<22))return{x,y,on:s.id}}}
    return{x:60+(k*47)%360,y:296};
  }
  if(it.kind==='me')return{x:300,y:296};
  if(it.kind==='tree'){
    const s=[[-54,262],[-100,270],[500,270],[240,276]].find(([x,y])=>!here.some(o=>['floor','furn','tree'].includes(itemInfo(o.key).kind)&&Math.abs(o.x-x)<70&&Math.abs(o.y-y)<30));
    return{x:(s||[-54,262])[0],y:(s||[-54,262])[1]};
  }
  const spots=[[120,284],[300,300],[40,296],[430,296],[200,312],[-60,290],[370,262],[90,240]];
  const s=spots.find(([x,y])=>!here.some(o=>['floor','furn','me','tree'].includes(itemInfo(o.key).kind)&&Math.abs(o.x-x)<50&&Math.abs(o.y-y)<26))||spots[k%spots.length];
  return{x:s[0],y:it.kind==='furn'?Math.max(250,s[1]-30):s[1]};
}
/* Rooms are independent: each can have its own of anything she has won, and nothing done in one room touches another.
   Only she and the Christmas tree exist once; bringing them here moves them. */
const ONLY_ONE=['me','f:tree'];
function bringHere(key){
  const room=curRoom(),it=itemInfo(key);if(!it||!itemOwned(it,prizeEnv()))return;
  const all=placed(),here=all.filter(o=>o.room===room),inHere=here.find(o=>o.key===key);
  if(inHere){putAway(inHere.id);return}
  const spot=freshSpot(room,it,here);
  let id=key,n=1;
  const moved=ONLY_ONE.includes(key)&&all.find(o=>o.key===key);
  if(moved)id=moved.id;
  else if(ONLY_ONE.includes(key))id=key; /* put away earlier: it comes back under its own name */
  else{ /* the room is part of a copy's name, so two computers adding to different rooms never share one */
    id=key+'~'+room;while(all.some(o=>o.id===id))id=key+'~'+room+'_'+(++n)}
  S.sel=id;savePut({[id]:pack(Object.assign({room},spot))});render();
}
function putAway(id){
  if(keyOf(id)==='me')return;
  const all=placed(),o=all.find(q=>q.id===id);if(!o)return;
  const change={[id]:''};
  all.filter(q=>q.on===id&&q.room===o.room).forEach(q=>change[q.id]=pack(Object.assign({},q,{on:'',y:Math.max(230,o.y)})));
  S.sel=null;savePut(change);render();
}
function setStyle(k,v){
  const room=curRoom(),g=ROOM_G.find(x=>x.k===k),o=g&&g.opts.find(q=>q.id===v);
  if(!o||!prizeUnlocked(o,prizeEnv()))return;
  const a=getAv();a.look=Object.assign({},a.look||{},{[room+'.'+k]:v});store.set('lmath.avatar',a);touchProfile();render();
}
function toggleLights(){
  const room=curRoom(),on=styleR(room).lights,o=ROOM_G.find(x=>x.k==='walldeco').opts.find(q=>q.id==='lights');
  if(!on&&!prizeUnlocked(o,prizeEnv()))return;
  const a=getAv();a.look=Object.assign({},a.look||{},{[room+'.lights']:on?'0':'1'});store.set('lmath.avatar',a);touchProfile();render();
}

/* ---------- moving: everything lands on a real surface ---------- */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
/* the tree is 253 tall: any further back and the top, with its star, is cut off by the ceiling */
const TREE_MINY=264;
/* Nothing may end up hidden: something that would be mostly covered by a big piece standing in front of it
   comes out in front of that piece (things on the floor) or beside or above it (things on the wall). */
const SOLID={'f:bed':[-96,-100,96,0],'f:tree':[-34,-170,34,0]};
function coveredBy(o,b,x,y,s){
  const k=itemInfo(s.key).kind;
  if(s.id===o.id||s.on||(k!=='furn'&&k!=='floor'&&k!=='tree'))return null;
  const c=SOLID[s.key]||itemArtBox(s);if(c[2]-c[0]<50)return null;
  const w=Math.min(x+b[2],s.x+c[2])-Math.max(x+b[0],s.x+c[0]),h=Math.min(y+b[3],s.y+c[3])-Math.max(y+b[1],s.y+c[1]);
  return w>0&&h>0&&w*h>.6*(b[2]-b[0])*(b[3]-b[1])?c:null;
}
function inView(o,pos,others){
  const k=itemInfo(o.key).kind,hung=k==='wall'||k==='shelf';
  if(pos.on||k==='rug'||k==='me'||k==='tree')return pos;
  const b=itemArtBox(o);let x=pos.x,y=pos.y;
  for(let n=0;n<4;n++){
    let s=null,c=null;
    for(const q of others){if(!hung&&q.y<=y)continue;c=coveredBy(o,b,x,y,q);if(c){s=q;break}}
    if(!s)break;
    if(!hung&&s.y+6<=324){y=s.y+6;continue}
    const left=s.x+c[0]-b[2]-2,right=s.x+c[2]-b[0]+2,up=s.y+c[1]-b[3]-2;
    const ways=[];
    if(left+b[0]>=WX0)ways.push([Math.abs(x-left),left,y]);
    if(right+b[2]<=WX1)ways.push([Math.abs(right-x),right,y]);
    if(hung&&up+b[1]>=8)ways.push([Math.abs(y-up),x,up]);
    if(!ways.length)break;
    ways.sort((p,q)=>p[0]-q[0]);x=ways[0][1];y=ways[0][2];
  }
  return{x,y,on:pos.on};
}
/* where `o` would come to rest if let go at (x, y). others: the rest of the room */
function snapSpot(room,o,x,y,others){return inView(o,restSpot(room,o,x,y,others),others)}
function restSpot(room,o,x,y,others){
  const it=itemInfo(o.key),art=o.box||it.box||[-18,-30,18,0],left=WX0-art[0]+2,right=WX1-art[2]-2;
  const cx=clamp(x,Math.min(left,right),Math.max(left,right));
  if(it.kind==='wall'||it.kind==='shelf')return{x:cx,y:clamp(y,Math.min(196,8-art[1]),196),on:''};
  if(it.kind==='rug')return{x:clamp(x,-80,436),y:clamp(y,232,308),on:''};
  if(it.kind==='furn')return{x:cx,y:clamp(y,it.at?it.at[1]:222,318),on:''};
  if(it.kind==='tree')return{x:clamp(x,-124,480),y:clamp(y,TREE_MINY,290),on:''};
  if(it.kind==='floor')return{x:cx,y:clamp(y,214,324),on:''};
  const rests=[];
  others.forEach(s=>{if(s.id===o.id)return;const sf=surfOf(s.key);if(sf&&it.kind!=='me')rests.push({on:s.id,x:s.x,y:s.y+sf.dy,hw:sf.hw})});
  if(it.kind==='top'){
    if(roomBy(room).win)rests.push({on:'sill',x:SILL.x,y:SILL.y,hw:SILL.hw});
    let best=null;
    rests.forEach(s=>{const dx=Math.max(0,Math.abs(x-s.x)-s.hw),dy=y-s.y;if(dx<=10&&dy>=-46&&dy<=22){const d=dx+Math.abs(dy);if(!best||d<best.d)best={d,on:s.on,x:clamp(x,s.x-s.hw+6,s.x+s.hw-6),y:s.y}}});
    if(best)return{x:best.x,y:best.y,on:best.on};
    if(y<200){ /* let go up the wall: settle on the closest ledge, or fall to the floor */
      rests.forEach(s=>{const d=Math.abs(x-s.x)+Math.abs(y-s.y);if(d<90&&(!best||d<best.d))best={d,on:s.on,x:clamp(x,s.x-s.hw+6,s.x+s.hw-6),y:s.y}});
      if(best)return{x:best.x,y:best.y,on:best.on};
      return{x:cx,y:240,on:''};
    }
    return{x:cx,y:clamp(y,214,324),on:''};
  }
  /* Laila: onto the bed to lie down, onto a seat to sit, otherwise standing on the floor */
  for(const s of others){
    if(s.key==='f:bed'&&Math.abs(x-s.x)<=96&&y>=s.y-100&&y<=s.y+4)return{x:s.x,y:s.y,on:s.id};
    if(isSeat(s.key)){const b=itemArtBox(s);if(Math.abs(x-s.x)<=Math.max(24,(b[2]-b[0])/2)&&y>=s.y+b[1]-12&&y<=s.y+6)return{x:s.x,y:s.y,on:s.id}}
  }
  return{x:cx,y:clamp(y,220,320),on:''};
}
function itemArtBox(o){const it=itemInfo(o.key);if(it.box)return it.box;if(it.g==='rug')return[-120,-28,120,28];const b=ARTBOX[o.key]||[-20,-30,20,0],ax=(b[0]+b[2])/2;return[b[0]-ax,b[1]-b[3],b[2]-ax,0]}
const KIND_Z={top:6,me:5,floor:4,tree:3,furn:3,wall:2,shelf:1,rug:0};
function hitTest(room,x,y){
  const hits=roomItems(room).filter(o=>{const b=itemArtBox(o),px=Math.max(0,(22-(b[2]-b[0]))/2),py=Math.max(0,(22-(b[3]-b[1]))/2);return x>=o.x+b[0]-px&&x<=o.x+b[2]+px&&y>=o.y+b[1]-py&&y<=o.y+b[3]+py});
  const area=o=>{const b=itemArtBox(o);return(b[2]-b[0])*(b[3]-b[1])};
  /* furniture and Laila are picked before the rug under them; small things before big ones */
  hits.sort((a,b)=>{const ka=KIND_Z[itemInfo(a.key).kind],kb=KIND_Z[itemInfo(b.key).kind],ra=ka===0,rb=kb===0;if(ra!==rb)return ra?1:-1;const sa=ka>=5,sb=kb>=5;if(sa!==sb)return sa?-1:1;return area(a)-area(b)});
  return hits[0]||null;
}
/* the things that travel with `id` (resting on it) */
const riders=(items,id)=>items.filter(o=>o.on===id);

/* ---------- drawing a room ---------- */
function drawOrder(items){
  const by=Object.fromEntries(items.map(o=>[o.id,o]));
  const z=o=>{const k=itemInfo(o.key).kind;
    if(k==='rug')return-1000+o.y;
    if(k==='wall')return-500+o.y*.01;
    if(k==='shelf')return-400;
    if(o.on==='sill')return-300;
    const p=o.on&&by[o.on];
    if(p){const pk=itemInfo(p.key).kind;return pk==='shelf'?-390:pk==='wall'?-380:p.y+(k==='me'?.8:.5)}
    return o.y};
  return items.slice().sort((a,b)=>z(a)-z(b));
}
/* Laila lying on the bed or sitting on a seat, in the flat drawing */
function meArt(o,by){
  const p=o.on&&by[o.on],av=getAv(),body=bodySvg(av);
  if(!p)return itemArt('me').art;
  if(p.key==='f:bed')return`<g transform="translate(56 -52) rotate(-90)">${body.replace('width="100%" height="100%"','x="-30" y="-98" width="60" height="102"')}</g>`;
  const sf=surfOf(p.key),b=itemArtBox(p),seat=sf?sf.dy:Math.round(b[1]*.42);
  return`<svg x="-37.5" y="${seat-100}" width="75" height="106" viewBox="0 0 75 106" overflow="hidden">${body.replace('width="100%" height="100%"','x="0" y="0" width="75" height="127.5"')}</svg><path d="M-12 ${seat+4}v12M12 ${seat+4}v12" stroke="${SKIN[av.skin]||SKIN[1]}" stroke-width="6" stroke-linecap="round"/><path d="M-17 ${seat+18}h10M7 ${seat+18}h10" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`;
}
const itemShadow=(it,b)=>it.kind==='floor'||it.kind==='furn'||it.kind==='tree'||it.kind==='me'?`<ellipse cx="0" cy="0" rx="${((b[2]-b[0])*.52).toFixed(1)}" ry="${Math.min(8,(b[2]-b[0])*.07).toFixed(1)}" fill="#000" opacity=".17"/>`:'';
function roomBack(room,P){
  const wall=P.wall;let g=`<rect x="${WX0}" width="${WW}" height="214" fill="${wall}"/>`;
  for(let x=WX0;x<WX1;x+=24)g+=`<rect x="${x}" width="12" height="206" fill="#fff" opacity=".05"/>`;
  g+=`<rect x="${WX0}" width="${WW}" height="214" fill="url(#wl)"/><rect x="${WX0}" width="${WW}" height="8" fill="#fff" opacity=".55"/><rect x="${WX0}" y="8" width="${WW}" height="2" fill="#000" opacity=".06"/><rect x="${WX0}" y="206" width="${WW}" height="124" fill="url(#flx)"/>`;
  const FY=[206,222,240,261,286,300,316,330];
  for(let i=0;i<7;i++){
    g+=`<path d="M${WX0} ${FY[i+1]}H${WX1}" stroke="#8E6A45" stroke-width="1.1" opacity=".5"/>`;
    for(let x=(i%2)*60-240;x<WX1;x+=120)if(x>WX0)g+=`<path d="M${x} ${FY[i]}V${FY[i+1]}" stroke="#8E6A45" stroke-width="1" opacity=".4"/>`;
  }
  return g+`<rect x="${WX0}" y="199" width="${WW}" height="8" fill="#fff" opacity=".92"/><rect x="${WX0}" y="206" width="${WW}" height="3" fill="#000" opacity=".14"/>`;
}
function lightsArt(){
  const sw=[],W=WW/5;for(let k=0;k<5;k++){const a=WX0+k*W;sw.push(`${k?'':'M'+a+' 10'}Q${a+W/2} 40 ${a+W} 10`)}
  return`<path d="${sw.join('')}" stroke="#6B5A3A" stroke-width="1.2" fill="none"/>`+Array.from({length:25},(_,i)=>{const k=Math.floor(i/5),t=(i%5+.5)/5,x=WX0+k*W+t*W,y=10+30*t*(1-t)*2;return`<circle cx="${x.toFixed(1)}" cy="${(y+3).toFixed(1)}" r="3" fill="${['#FFD24D','#FF7BAF','#8FA6F0','#7CCB8A'][i%4]}"/>`}).join('');
}
function roomSvg(room){
  room=room||curRoom();
  const R=styleR(room),P=partsFor(R),r=roomBy(room),items=roomItems(room),by=Object.fromEntries(items.map(o=>[o.id,o]));
  let g=P.defs+roomBack(room,P);
  if(room==='bed'&&halloween())g+=hwBack();
  if(xmas())g+=xmasTrim();
  if(r.win)g+=`<g>${P.windowArt}</g>`;
  if(R.lights)g+=lightsArt();
  drawOrder(items).forEach(o=>{
    const it=itemInfo(o.key),a=itemArt(o.key,R,P);if(!a)return;
    const art=it.kind==='me'?meArt(o,by):a.art,sh=o.on?'':itemShadow(it,a.box);
    g+=`<g data-obj="${o.id}" class="obj${S.arrange&&S.sel===o.id?' sel':''}" transform="translate(${o.x} ${o.y})">${sh}${a.rug?`<g transform="scale(1.2 .27)">${art}</g>`:art}</g>`;
  });
  if(room==='bed'){g+=bdayRoom();if(halloween())g+=hwFront()}
  g+=`<rect x="${WX0}" width="${WW}" height="330" fill="url(#vig)" pointer-events="none"/>`;
  return`<svg class="roomsvg n64" viewBox="${WX0} 0 ${WW} 330" role="img" aria-label="${esc(r.name)}">${g}</svg>`;
}
/* what the 3D room needs to build the same room */
const MODEL3D=['globe','bigplant','ball','beanbag','xtree','presents','snowman'];
function scene3d(room){
  const R=styleR(room),P=partsFor(R),r=roomBy(room),items=roomItems(room);
  const out=items.map(o=>{
    const it=itemInfo(o.key),n={id:o.id,key:o.key,kind:it.kind,x:o.x,y:o.y,on:o.on};
    if(it.surf)n.surf=it.surf;if(it.seat||o.key==='r:floorx:beanbag')n.seat=1;
    n.box=itemArtBox(o);
    if(it.g==='floorx'&&MODEL3D.includes(it.o.id))n.model=it.o.id;
    else if(it.g==='laundry')n.model='bin:'+it.o.id;
    else if(it.kind==='tree'){n.model='tree';n.tree={decor:treeHung(),boxes:presBoxes(),spots:treeSpots(treeHung())}}
    else if(!['f:bed','f:dresser','f:desk','f:shelfA','f:shelfB'].includes(o.key)&&it.kind!=='me'){const a=itemArt(o.key,R,P);n.art=a.art;if(a.rug)n.rug=1;n.box=a.box}
    return n;
  });
  return{room,defs:P.defs,items:out,window:r.win?P.windowArt:'',back:room==='bed'&&halloween()?hwBack():'',front:room==='bed'?bdayRoom()+(halloween()?hwFront():''):'',lights:R.lights,xmas:xmas(),
    meta:{wall:P.wall,frame:P.frame,deskC:P.deskC,dresC:P.dresC,accent:P.accent,view:R.view,sheet:`<defs>${P.sh.defs}</defs><rect width="188" height="70" fill="${P.sh.fill}"/>`},
    avatar:items.some(o=>o.key==='me')?avatarSpec(getAv()):null};
}

/* ---------- the My Room screen ---------- */
const CATS=[['furn','Furniture'],['floor','Floor'],['rug','Rugs'],['wall','Wall'],['top','Tabletop'],['style','Colors'],['closet','Closet'],['prizes','Prize book']];
const catOf=it=>it.kind==='shelf'||it.kind==='tree'?'furn':it.surf||it.seat?'furn':it.kind==='me'?'closet':it.kind;
function thumbSvg(a){const b=a.box,w=b[2]-b[0],h=b[3]-b[1],p=Math.max(w,h)*.06;return`<svg viewBox="${b[0]-p} ${b[1]-p} ${w+2*p} ${h+2*p}" aria-hidden="true">${a.rug?`<g transform="scale(1.2 .27)">${a.art}</g>`:a.art}</svg>`}
function itemLock(it,env){return it.world?(it.room?`${roomBy(it.room).name} prize: at ${it.at} stars`:`Journey prize: at ${it.at} stars`):lockText(it.o,env)}
/* may a not-yet-won thing be listed at all? surprises stay surprises */
function listable(it,env){
  if(it.owl)return false; /* parcels stay a surprise */
  if(it.world){if(it.room)return roomOpen(roomBy(it.room),env.stars);if(it.way)return env.stars>=it.at;return false}
  const o=it.o;if(!o)return true;
  if(o.pres)return false;
  if(o.xmas)return xmasWin();
  return true;
}
function drawerPanel(cat,room){
  const env=prizeEnv(),R=styleR(room),P=partsFor(R),all=placed();
  const where={};all.forEach(o=>(where[o.key]=where[o.key]||[]).push(o.room));
  /* the tree is in the drawer too (December only), so a tree put away can always be put back */
  const list=[...catalog().values()].filter(it=>(it.kind!=='tree'||xmas())&&it.key!=='me'&&catOf(it)===cat&&(where[it.key]||(itemOwned(it,env)||listable(it,env))));
  const rank=it=>where[it.key]&&where[it.key].includes(room)?0:itemOwned(it,env)||where[it.key]?1:2;
  list.sort((a,b)=>rank(a)-rank(b));
  const btn=it=>{
    const own=itemOwned(it,env)||!!where[it.key],here=where[it.key]&&where[it.key].includes(room);
    const why=!own?itemLock(it,env):here?'In this room. Tap to take it out.':where[it.key]?(ONLY_ONE.includes(it.key)?`It is in ${roomBy(where[it.key][0]).name}. Tap to move it here.`:`Tap to add one here too. ${roomBy(where[it.key][0]).name} keeps its own.`):'In your drawer. Tap to put it here.';
    const a=itemArt(it.key,R,P);
    return`<button class="item ${here?'on':''} ${own?'':'lock'}" ${own?'':'disabled'} data-act="item" data-v="${it.key}"><span class="th">${a?thumbSvg(a):''}</span><span class="tx"><b>${esc(it.name)}</b><small>${esc(why)}</small></span></button>`};
  let extra='';
  if(cat==='wall'){
    const o=ROOM_G.find(x=>x.k==='walldeco').opts.find(q=>q.id==='lights'),own=prizeUnlocked(o,env)||R.lights;
    extra=`<section class="items"><button class="item ${R.lights?'on':''} ${own?'':'lock'}" ${own?'':'disabled'} data-act="lights"><b>Fairy lights</b><small>${own?(R.lights?'On in this room. Tap to turn off.':'Tap to string them up here.'):esc(lockText(o,env))}</small></button></section>`;
    if(where['r:poster:mine']&&where['r:poster:mine'].includes(room))extra+=mineEditor(getRoom(getAv()));
  }
  const shown=list.slice(0,S.more===cat?999:60);
  return`<p class="mute" style="padding-inline:6px">${cat==='top'?'Tabletop things sit on the bed, dresser, desk, shelves, windowsill, tables or the floor.':cat==='wall'?'Wall things can hang anywhere on the wall.':'Your storage drawer. Every room has its own things: what you do here does not change the other rooms.'}</p>${extra}<section class="items drawer">${shown.map(btn).join('')}</section>${list.length>shown.length?`<div class="row"><button class="btn quiet" data-act="more" data-v="${cat}">Show all ${list.length}</button></div>`:''}`;
}
function stylePanel(room){
  const env=prizeEnv(),R=styleR(room),here=roomItems(room),has=k=>here.some(o=>o.key===k);
  const need={sheets:'f:bed',frame:'f:bed',deskcol:'f:desk',dcol:'f:dresser'},r=roomBy(room);
  return ROOM_G.filter(g=>STYLE_G.includes(g.k)&&(!need[g.k]||has(need[g.k]))&&(r.win||!['curtains','view'].includes(g.k))).map(g=>{
    const btn=o=>{const un=prizeUnlocked(o,env),on=R[g.k]===o.id;
      return`<button class="item ${on?'on':''} ${un?'':'lock'}" ${un?'':'disabled'} data-act="look" data-k="${g.k}" data-v="${o.id}"><b>${o.sw?`<span class="sw" style="background:${o.sw}"></span>`:''}${esc(o.name)}</b><small>${un?(on?'In this room':'Tap to use'):esc(lockText(o,env))}</small></button>`};
    return`<div class="sect">${g.label}</div><section class="items">${g.opts.filter(o=>(!o.xmas||xmasWin()||prizeUnlocked(o,env)||R[g.k]===o.id)&&(!o.pres||prizeUnlocked(o,env))).map(btn).join('')}</section>`}).join('');
}
function roomTabs(room){
  const n=starsNow(),open=ROOMS.filter(r=>roomOpen(r,n)),next=ROOMS.find(r=>!roomOpen(r,n));
  return`<div class="seg wrap roomtabs">${open.map(r=>`<button class="${r.id===room?'on':''}" data-act="goroom" data-v="${r.id}">${esc(r.name)}</button>`).join('')}${next?`<button class="mystery" disabled>??? at ${next.at} stars</button>`:''}</div>`;
}
function selBar(room){
  if(!S.arrange)return'<p class="mute" style="padding-inline:6px">Tap <b>Move things</b> to drag anything, even the furniture and yourself.</p>';
  const o=S.sel&&roomItems(room).find(q=>q.id===S.sel);
  if(!o)return'<div class="selbar"><span>Touch something and drag it. Drop yourself on the bed to lie down, or on a seat to sit.</span></div>';
  const it=itemInfo(o.key),elsewhere=openRooms().filter(r=>r.id!==room);
  return`<div class="selbar"><b>${esc(it.name)}</b><span class="row">${o.key==='me'?'':'<button class="btn quiet" data-act="away">Put away</button>'}${elsewhere.map(r=>`<button class="btn tint" data-act="sendto" data-v="${r.id}">To ${esc(r.name)}</button>`).join('')}</span></div>`;
}
function sendTo(room){
  const from=curRoom(),all=placed(),o=all.find(q=>q.id===S.sel);if(!o||!roomOpen(roomBy(room)))return;
  const it=itemInfo(o.key),there=all.filter(q=>q.room===room),spot=freshSpot(room,it,there);
  /* if that room already has one, this one simply leaves; the other room is not disturbed */
  if(there.some(q=>q.key===o.key)){S.room=room;putAway(o.id);return}
  const change={[o.id]:pack(Object.assign({room},spot))};
  all.filter(q=>q.on===o.id&&q.room===from).forEach(q=>change[q.id]=pack({room,x:spot.x+(q.x-o.x),y:spot.y+(q.y-o.y),on:o.id}));
  S.room=room;savePut(change);render();
}
function closetView(){
  const st=stats(),av=getAv(),room=curRoom();
  let area=S.roomArea||'furn';
  if(area==='tree'&&!treeShown())area='furn';
  const tabs=(treeShown()?[['tree','My tree']]:[]).concat(CATS);
  if(!tabs.some(t=>t[0]===area))area='furn';
  const P=partsFor(styleR(room));
  return nav('My Room')+`<svg width="0" height="0" style="position:absolute" aria-hidden="true">${P.defs}</svg><div class="largehead"><h1>${esc(roomBy(room).name)}</h1><p class="mute">You have <b class="num">${st.stars}</b> stars. New things unlock as you practice.</p></div>
  ${roomTabs(room)}
  <div class="roombox${S.arrange?' arranging':''}">${roomSvg(room)}</div>
  <div class="row between"><button class="btn${S.arrange?' giftbtn':''}" data-act="arrange">${S.arrange?'Done moving':'Move things'}</button>${roomItems(room).some(o=>o.key==='me')?'':'<button class="btn tint" data-act="item" data-v="me">Bring me here</button>'}</div>
  ${selBar(room)}
  <div class="seg wrap">${tabs.map(([k,l])=>`<button class="${area===k?'on':''}" data-act="roomarea" data-v="${k}">${l}</button>`).join('')}</div>
  ${area==='tree'?(xmas()?treePanel():presentsPanel()):area==='closet'?closetPanel():area==='prizes'?prizeBook():area==='style'?stylePanel(room):drawerPanel(area,room)}
  <p class="mute" style="padding-inline:6px">Your rooms and your look sync between homes.</p>`+tabbar('closet');
}
function worldAct(a,v,d){
  switch(a){
    case'goroom':S.room=v;S.sel=null;render();return true;
    case'arrange':S.arrange=!S.arrange;S.sel=null;render();return true;
    case'item':if(v==='me'){const m=placed().find(o=>o.key==='me'),room=curRoom(),spot=freshSpot(room,itemInfo('me'),roomItems(room));savePut({[m?m.id:'me']:pack(Object.assign({room},spot))});render()}else bringHere(v);return true;
    case'away':if(S.sel)putAway(S.sel);return true;
    case'sendto':sendTo(v);return true;
    case'look':setStyle(d.k,v);return true;
    case'lights':toggleLights();return true;
    case'more':S.more=v;render();return true;
    case'reveal':openReveal(v);return true;
    case'owl':owlOpen();return true;
  }
  return false;
}

/* ---------- dragging (the same for the 3D room and the flat one) ---------- */
let DRAG=null;
function roomPoint(box,e){const r=box.getBoundingClientRect();return{x:WX0+(e.clientX-r.left)/r.width*WW,y:(e.clientY-r.top)/r.height*330}}
function dragStart(box,pt,client){
  const room=curRoom(),hit=hitTest(room,pt.x,pt.y);
  DRAG={box,room,hit,sx:client.x,sy:client.y,moved:false};
  if(!hit||!S.arrange)return;
  const items=roomItems(room);
  hit.box=itemArtBox(hit);
  Object.assign(DRAG,{items,dx:hit.x-pt.x,dy:hit.y-pt.y,pos:{x:hit.x,y:hit.y,on:hit.on},kids:riders(items,hit.id).map(k=>({o:k,dx:k.x-hit.x,dy:k.y-hit.y}))});
  /* a rider on a seat or bed starts where the finger is, not where the furniture is */
  if(hit.key==='me'&&hit.on){DRAG.dy=40;DRAG.dx=0}
}
function showMove(id,p){
  const g=DRAG.box.querySelector(`[data-obj="${id}"]`);if(g)g.setAttribute('transform',`translate(${p.x} ${p.y})`);
  if(typeof L3!=='undefined'&&L3&&L3.moveItem)L3.moveItem(id,p.x,p.y,p.on||'');
}
function dragMove(pt,client){
  if(!DRAG)return false;
  if(Math.hypot(client.x-DRAG.sx,client.y-DRAG.sy)>6)DRAG.moved=true;
  if(!DRAG.hit||!S.arrange||!DRAG.moved)return false;
  const o=DRAG.hit,others=DRAG.items.filter(q=>q.id!==o.id&&q.on!==o.id);
  DRAG.pos=snapSpot(DRAG.room,o,pt.x+DRAG.dx,pt.y+DRAG.dy,others);
  /* for her, the bed or seat under the finger counts, wherever her feet are */
  if(o.key==='me'){const under=snapSpot(DRAG.room,o,pt.x,pt.y,others);if(under.on)DRAG.pos=under}
  showMove(o.id,DRAG.pos);
  DRAG.kids.forEach(k=>showMove(k.o.id,{x:DRAG.pos.x+k.dx,y:DRAG.pos.y+k.dy,on:o.id}));
  return true;
}
function dragEnd(){
  const D=DRAG;DRAG=null;if(!D)return;
  if(!S.arrange){if(!D.moved&&D.hit){const it=itemInfo(D.hit.key);S.roomArea=it.kind==='tree'?'tree':it.key==='me'?'closet':catOf(it);render()}return}
  if(!D.hit){if(!D.moved){S.sel=null;render()}return}
  S.sel=D.hit.id;
  if(D.moved){
    const change={[D.hit.id]:pack(Object.assign({room:D.room},D.pos))};
    D.kids.forEach(k=>change[k.o.id]=pack({room:D.room,x:D.pos.x+k.dx,y:D.pos.y+k.dy,on:D.hit.id}));
    savePut(change);
  }
  render();
}
function worldPointers(){
  if(!document.addEventListener)return;
  document.addEventListener('pointerdown',e=>{const box=e.target&&e.target.closest&&e.target.closest('.roombox');if(!box||e.button>0)return;
    if(S.arrange){e.preventDefault();try{box.setPointerCapture(e.pointerId)}catch(x){}}
    dragStart(box,roomPoint(box,e),{x:e.clientX,y:e.clientY})});
  document.addEventListener('pointermove',e=>{if(!DRAG)return;if(dragMove(roomPoint(DRAG.box,e),{x:e.clientX,y:e.clientY}))e.preventDefault()},{passive:false});
  document.addEventListener('pointerup',()=>dragEnd());
  document.addEventListener('pointercancel',()=>{if(DRAG){DRAG=null;render()}});
}

/* ---------- the surprise when a new room opens ---------- */
const roomSeen=id=>(getAv().gifts||[]).includes('room:'+id);
const pendingRoom=()=>{const n=starsNow();return ROOMS.find(r=>r.at&&roomOpen(r,n)&&!roomSeen(r.id))};
const REVEAL_VIEWS=['home','closet','results','spres','esres','fbres'];
function revealOverlay(){
  if(!REVEAL_VIEWS.includes(S.view)||!S.home)return'';
  const r=pendingRoom();if(!r)return'';
  return`<div class="surprise" role="dialog" aria-label="A surprise">${confettiHtml()}<div class="card"><b class="door" aria-hidden="true">🚪✨</b><h2>Surprise, Laila!</h2><p>You travelled so far that a <b>secret door</b> appeared. A brand new room is waiting for you, with new things to win.</p><button class="btn giftbtn" data-act="reveal" data-v="${r.id}">Open the door</button></div></div>`;
}
function openReveal(id){
  const r=roomBy(id);if(!r.at||!roomOpen(r))return;
  const a=getAv();a.gifts=[...new Set([...(a.gifts||[]),'room:'+id])];store.set('lmath.avatar',a);touchProfile();
  S.room=id;S.roomArea='furn';S.arrange=false;S.view='closet';render();
}
/* the stop where a room appears keeps its secret until she gets there */
const stopRoom=p=>ROOMS.find(r=>r.at&&r.at===p.at);
const stopName=(p,stars)=>{const r=stopRoom(p);return r&&stars>=p.at?(p.n==='???'?r.name.split(' ')[0]:p.n):p.n};

/* ---------- room prizes in the prize book, and the notes after a lesson ---------- */
function worldBook(env){
  const rows=ROOMS.filter(r=>r.at&&roomOpen(r,env.stars)).map(r=>{const l=worldPrizes().filter(p=>p.room===r.id),w=l.filter(p=>env.stars>=p.at).length,next=l.find(p=>env.stars<p.at);
    return`<section class="card trk" style="--c:#7A5CC8"><div class="row between"><h3>${esc(r.name)} prizes</h3><span class="pill">${w} of ${l.length}</span></div><div class="pbar"><i style="width:${Math.round(100*w/l.length)}%"></i></div>${next?`<p class="mute">Next: <b>${esc(next.name)}</b> at <b class="num">${next.at}</b> stars.</p>`:'<p class="mute">Everything in this room is yours!</p>'}</section>`}).join('');
  return rows;
}
const worldSnapKeys=()=>{const n=starsNow();return worldPrizes().filter(p=>n>=p.at&&!p.start).map(p=>[p.key,p.name])};

/* ---------- starting up ---------- */
function worldInit(){
  CATMEMO=null;
  worldPointers();
}
