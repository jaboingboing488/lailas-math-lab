// Full, restorable copy of the practice history and profile. Usage: node backup.js <folder>
// Reads only. Needs Node 18+ and curl. FAMILY_KEY (environment) selects the private family path once it is in use.
// The output holds a child's data: keep it somewhere private, never in this repository.
const fs=require('fs'),path=require('path'),cp=require('child_process');
const PROJECT='lailas-math-lab',ROOT=`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const KEY=(process.env.FAMILY_KEY||'').trim();
if(KEY&&!/^[A-Za-z0-9]{24,64}$/.test(KEY)){console.error('FAMILY_KEY has the wrong shape');process.exit(1)}
const curl=args=>JSON.parse(cp.execFileSync('curl',['-sS','--fail',...args],{maxBuffer:200*1024*1024}).toString());
function sessions(base){
  const out=[];let before=null;
  for(;;){
    const q={from:[{collectionId:'sessions'}],orderBy:[{field:{fieldPath:'ts'},direction:'DESCENDING'}],limit:500};
    if(before!=null)q.where={fieldFilter:{field:{fieldPath:'ts'},op:'LESS_THAN',value:before}};
    const rows=curl(['-X','POST','-H','content-type: application/json','-d',JSON.stringify({structuredQuery:q}),base+':runQuery']).filter(x=>x.document);
    rows.forEach(x=>out.push({id:x.document.name.split('/').pop(),fields:x.document.fields}));
    if(rows.length<500)return out;
    before=rows[rows.length-1].document.fields.ts;
  }
}
const profile=base=>{try{return{fields:curl([base+'/profile/laila']).fields}}catch(e){return null}};
/* the family path once it holds data; until then the original place */
function source(){
  if(KEY){try{const base=ROOT+'/fam/'+KEY,s=sessions(base);if(s.length)return{base,s,where:'family'}}catch(e){}}
  return{base:ROOT,s:sessions(ROOT),where:'original'};
}
const out=process.argv[2];
if(!out){console.error('give a folder for the backup');process.exit(1)}
const src=source(),p=profile(src.base);
if(!src.s.length||!p){console.error('nothing to back up, or the read failed: keeping the previous backup');process.exit(1)}
fs.mkdirSync(out,{recursive:true});
const months={};
src.s.forEach(d=>{const t=Number(d.fields.ts.integerValue||d.fields.ts.doubleValue),m=new Date(t).toISOString().slice(0,7);(months[m]=months[m]||[]).push(d)});
for(const m in months)fs.writeFileSync(path.join(out,`sessions-${m}.json`),JSON.stringify(months[m].sort((a,b)=>a.id<b.id?-1:1),null,1)+'\n');
fs.writeFileSync(path.join(out,'profile.json'),JSON.stringify(p,null,1)+'\n');
console.log(`backed up ${src.s.length} sessions and the profile from the ${src.where} location`);
