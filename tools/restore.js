// Puts back what a backup holds and the database lacks. Usage: node restore.js <backup folder> [--profile] [--write]
// Without --write it only reports what it would do. THIS CHANGES THE CHILD'S REAL DATA: the owner decides.
// Sessions are only ever added (the rules forbid changing or deleting them). --profile also replaces the profile.
const fs=require('fs'),path=require('path'),cp=require('child_process');
const PROJECT='lailas-math-lab',ROOT=`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const KEY=(process.env.FAMILY_KEY||'').trim(),BASE=KEY?ROOT+'/fam/'+KEY:ROOT;
const dir=process.argv[2],write=process.argv.includes('--write'),withProfile=process.argv.includes('--profile');
if(!dir){console.error('give the backup folder');process.exit(1)}
const status=args=>cp.execFileSync('curl',['-sS','-o',process.platform==='win32'?'NUL':'/dev/null','-w','%{http_code}',...args]).toString();
const saved=fs.readdirSync(dir).filter(f=>/^sessions-\d{4}-\d\d\.json$/.test(f)).flatMap(f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')));
let missing=0,added=0;
for(const d of saved){
  if(status([BASE+'/sessions/'+d.id])==='200')continue;
  missing++;
  if(write&&status(['-X','POST','-H','content-type: application/json','-d',JSON.stringify({fields:d.fields}),BASE+'/sessions?documentId='+d.id])==='200')added++;
}
console.log(`${saved.length} sessions in the backup, ${missing} missing from the database${write?`, ${added} put back`:' (nothing written: add --write)'}`);
if(withProfile){
  const p=JSON.parse(fs.readFileSync(path.join(dir,'profile.json'),'utf8'));
  p.fields.updated={doubleValue:Date.now()};
  if(write)console.log('profile restore: HTTP '+status(['-X','PATCH','-H','content-type: application/json','-d',JSON.stringify({fields:p.fields}),BASE+'/profile/laila']));
  else console.log('profile would be replaced with the backed-up one (add --write)');
}
