/* ===== Owl Post (starts the day after Christmas) =====
   Each day she does schoolwork, an owl brings one parcel. Every 7th day of a streak the parcel is golden.
   Every 4 practice days earns a feather (she can hold 2); a feather covers a missed day, so the streak carries on.
   Parcels give no stars. All of it is worked out from her practice history; only the opened parcels are saved
   (avatar.gifts: "owl:day" or "owlg:day"), so nothing she has opened can ever be lost. */
'use strict';
const OWL_START='2026-12-26',OWL_HOLD=2,OWL_EVERY=4,OWL_GOLD=7;
/* days: a Set of day keys with schoolwork. Returns the streak with feathers counted in. */
function owlStreak(days,today){
  const list=[...days].sort(),out={streak:0,best:0,feathers:0,at:{},used:[]};
  if(!list.length||today<OWL_START)return null;
  /* the run she carried into Christmas */
  let run=0,k=keyAdd(OWL_START,-1);
  while(days.has(k)){run++;k=keyAdd(k,-1)}
  let practiced=0;
  for(let d=OWL_START;d<=today;d=keyAdd(d,1)){
    if(days.has(d)){run++;practiced++;out.at[d]=run;if(practiced%OWL_EVERY===0)out.feathers=Math.min(OWL_HOLD,out.feathers+1)}
    else if(d===today)break; /* today is not over */
    else if(run>0&&out.feathers>0){out.feathers--;out.used.push(d)}
    else run=0;
    if(run>out.best)out.best=run;
  }
  out.streak=run;return out;
}
const schoolDays=()=>new Set(S.sessions.filter(schoolDay).map(s=>dayKey(s.ts)));
const owlOn=()=>etNow().key>=OWL_START;
const owlOpened=gold=>(getAv().gifts||[]).filter(g=>g.startsWith(gold?'owlg:':'owl:'));
function owlWaiting(){
  if(!owlOn())return[];
  const done=new Set((getAv().gifts||[]).filter(g=>/^owlg?:/.test(g)).map(g=>g.split(':')[1])),today=etNow().key;
  return[...schoolDays()].filter(d=>d>=OWL_START&&d<=today&&!done.has(d)).sort();
}

/* ---------- what the parcels hold: little friends and treasures for her shelves ---------- */
const OWL_COL=[['Rose','#FF7BAF'],['Sky','#4FA8F0'],['Mint','#4FD0A0'],['Plum','#8E5CFF'],['Sunny','#FFC933'],['Tangerine','#FF8A3C'],['Ruby','#E0334C'],['Teal','#17A2A8'],['Lilac','#B9A0F0'],['Leaf','#5BB84A'],['Cocoa','#A8703F'],['Snow','#DDE6F5']];
const OWL_SHAPE=(()=>{
  const C=(x,y,r,f)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`,E=(x,y,a,b,f)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"/>`,P=(d,f,s,w)=>`<path d="${d}" fill="${f||'none'}"${s?` stroke="${s}" stroke-width="${w||1}" stroke-linecap="round"`:''}/>`;
  const eye=(x,y,d)=>C(x-d,y,2.6,'#fff')+C(x+d,y,2.6,'#fff')+C(x-d,y,1.5,'#2A1630')+C(x+d,y,1.5,'#2A1630');
  return[
    ['owl',c=>E(0,-12,11,12,c)+E(0,-9,7,8,lighten(c,.5))+eye(0,-17,4.4)+P('M-2-14L0-11L2-14Z','#E8832A')+P('M-10-22L-7-27L-3-22M10-22L7-27L3-22',c,c,1.5)],
    ['kitty',c=>E(0,-8,10,8,c)+C(0,-18,9,c)+P('M-9-22L-8-31L-2-26ZM9-22L8-31L2-26Z',c)+eye(0,-19,3.6)+P('M-2-15L0-13L2-15Z','#FF7BAF')+P('M9-4Q17-5 15-15',null,c,3)],
    ['frog',c=>E(0,-8,13,8,c)+C(-6,-18,5.4,c)+C(6,-18,5.4,c)+eye(0,-18,6)+P('M-7-8Q0-2 7-8',null,darken(c,.45),1.6)],
    ['bunny',c=>E(-5,-29,3.6,10,c)+E(5,-29,3.6,10,c)+E(0,-7,10,7,c)+C(0,-17,8.4,c)+eye(0,-18,3.4)+C(0,-14,1.4,'#FF7BAF')+C(9,-5,3.4,'#fff')],
    ['fox',c=>E(0,-8,9,8,c)+P('M-11-24L0-8L11-24L9-31L3-25H-3L-9-31Z',c)+E(0,-12,5,4,'#fff')+eye(0,-21,4)+C(0,-10,1.6,'#2A1630')+P('M8-4Q19-2 17-16Q12-9 8-9Z',darken(c,.15))],
    ['turtle',c=>E(-2,-11,13,10,c)+P('M-15-11Q-2-3 11-11M-8-19L-6-5M2-20L3-4',null,darken(c,.35),1.4)+C(13,-12,5.4,'#9BD87A')+C(15,-13,1.2,'#2A1630')+E(-10,-2,4,2.4,'#9BD87A')+E(6,-2,4,2.4,'#9BD87A')],
    ['penguin',c=>E(0,-14,11,14,c)+E(0,-11,7,10,'#fff')+eye(0,-20,3.4)+P('M-3-16L0-12L3-16Z','#FF9A1F')+E(-5,-1,4,2,'#FF9A1F')+E(5,-1,4,2,'#FF9A1F')],
    ['dino',c=>E(-1,-10,12,10,c)+C(8,-24,8,c)+P('M-11-8Q-20-4-18-16Z',c)+P('M-8-19L-6-25L-3-20M-2-21L1-27L2-21','#FFD24D','#FFD24D',1.4)+eye(9,-26,2.8)+E(-5,-1,4,2,darken(c,.2))+E(5,-1,4,2,darken(c,.2))],
    ['flower pot',c=>P('M-8-10H8L6 0H-6Z','#C8643A')+P('M0-10V-22',null,'#2E8A4F',2.4)+P('M0-14Q-8-14-10-20M0-17Q7-17 9-22',null,'#2E8A4F',2)+[0,60,120,180,240,300].map(a=>`<ellipse cx="0" cy="-29" rx="3.2" ry="5.4" transform="rotate(${a} 0 -24)" fill="${c}"/>`).join('')+C(0,-24,3.4,'#FFF3B0')],
    ['rocket',c=>P('M-8-8Q-8-28 0-34Q8-28 8-8Z',c)+C(0,-20,3.6,'#fff')+P('M-8-16L-14-3L-8-8ZM8-16L14-3L8-8Z',darken(c,.25))+P('M-4-7Q0 3 4-7Z','#FF9A1F')],
    ['cupcake',c=>P('M-10-13H10L7 0H-7Z','#C8955E')+P('M-5-11L-4-2M0-11V-2M5-11L4-2',null,'#8A5A34')+P('M-12-13Q-12-22-5-21Q-4-30 3-27Q10-27 8-20Q14-18 12-13Z',c)+C(1,-29,3,'#E0334C')],
    ['gem',c=>P('M-12-20L-6-27H6L12-20L0-6Z',c,darken(c,.35))+P('M-12-20H12M-6-27L-3-20L0-6L3-20L6-27',null,'#fff',.9)+P('M-8-6H8L10 0H-10Z','#6B3E1E')]
  ];
})();
let OWLMEMO=null;
function owlItems(){
  if(OWLMEMO)return OWLMEMO;
  const out=[],n=OWL_SHAPE.length,m=OWL_COL.length,box=[-20,-40,20,1];
  for(let finish=0;finish<2;finish++)for(let i=0;i<n*m;i++){
    const[sname,draw]=OWL_SHAPE[i%n],[cname,c]=OWL_COL[(Math.floor(i/n)+5*(i%n))%m],k=finish*n*m+i+1;
    out.push({key:'w:owl:'+k,world:1,owl:1,n:k,name:`${finish?'Sparkly ':''}${cname} ${sname}`,kind:'top',box,at:Infinity,art:draw(c)+(finish?star(-14,-30,5,'#FFD24D')+star(15,-33,4,'#fff')+star(14,-8,3.4,'#FFD24D'):'')});
  }
  OWL_SHAPE.forEach(([sname,draw],i)=>out.push({key:'w:owlgold:'+(i+1),world:1,owl:1,gold:1,n:i+1,name:'Golden '+sname,kind:'top',box,at:Infinity,
    art:`<ellipse cx="0" cy="-1" rx="17" ry="3.6" fill="#8A5A0C"/>${draw('#E3B94F')}${star(-15,-29,5,'#FFF3B0')}${star(15,-18,4,'#FFD24D')}`}));
  return OWLMEMO=out;
}
const owlOwned=it=>owlOpened(it.gold).length>=it.n;

/* ---------- opening ---------- */
function owlOpen(){
  const day=owlWaiting()[0];if(!day)return;
  const st=owlStreak(schoolDays(),etNow().key),gold=st&&st.at[day]%OWL_GOLD===0&&owlOpened(1).length<OWL_SHAPE.length;
  const a=getAv();a.gifts=[...new Set([...(a.gifts||[]),(gold?'owlg:':'owl:')+day])];store.set('lmath.avatar',a);
  const count=owlOpened(gold).length;
  S.owlShow=(gold?'w:owlgold:':'w:owl:')+count;
  touchProfile();render();
}
const OWL_ART=`<svg viewBox="-40 -48 80 56" aria-hidden="true"><path d="M-12-26Q-38-34-36-14Q-26-20-14-14ZM12-26Q38-34 36-14Q26-20 14-14Z" fill="#D9CFC0"/><ellipse cx="0" cy="-24" rx="17" ry="19" fill="#F4F1EA"/><circle cx="-7" cy="-30" r="6.4" fill="#FFD24D"/><circle cx="7" cy="-30" r="6.4" fill="#FFD24D"/><circle cx="-7" cy="-30" r="3" fill="#2A1630"/><circle cx="7" cy="-30" r="3" fill="#2A1630"/><path d="M-3-25L0-20L3-25Z" fill="#E8832A"/><rect x="-11" y="-8" width="22" height="15" rx="2" fill="#C8955E"/><path d="M0-8V7M-11-1H11" stroke="#B8283A" stroke-width="2.4"/></svg>`;
function owlCard(){
  if(!owlOn())return'';
  const wait=owlWaiting(),days=schoolDays(),today=etNow().key,st=owlStreak(days,today)||{streak:0,feathers:0},done=days.has(today);
  const shown=S.owlShow&&itemInfo(S.owlShow);
  const toGold=OWL_GOLD-(st.streak%OWL_GOLD);
  return`<section class="card owlcard"><div class="row"><span class="owlpic">${OWL_ART}</span><div><h3>Owl Post</h3><span class="mute">${wait.length?`${wait.length} parcel${wait.length>1?'s are':' is'} waiting for you!`:done?'Today’s parcel is open. Come back tomorrow!':'Finish one lesson today and an owl will bring a parcel.'}</span></div></div>
  ${shown?`<div class="giftgrid"><div class="gift"><span class="th">${thumbSvg(shown)}</span><b>${esc(shown.name)}</b><small>In your drawer, under Tabletop</small></div></div>`:''}
  <p><span class="pill">🪶 ${st.feathers} of ${OWL_HOLD} feathers</span> <span class="pill plain">${toGold===OWL_GOLD&&st.streak?'Golden day!':`${toGold} more streak day${toGold>1?'s':''} to a golden parcel`}</span></p>
  <p class="mute">A feather saves your streak if you miss a day. You earn one every ${OWL_EVERY} practice days.</p>
  ${wait.length?'<div class="row"><button class="btn giftbtn" data-act="owl">Open a parcel</button></div>':''}</section>`;
}
const owlSnapKeys=()=>owlOn()?[...schoolDays()].filter(d=>d>=OWL_START).map(d=>['owlday:'+d,'An owl parcel is waiting at home']):[];
