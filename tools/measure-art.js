/* Run after changing older room artwork:   node tools/measure-art.js
   Measures where each drawing sits (in a real browser, database blocked) and writes the ARTBOX table in world.js. */
const open = require('../tests/browser/chrome.js'), fs = require('fs'), path = require('path');
(async () => {
  const B = await open({ port: 8791 }); await B.go('2026-12-10');
  const { out, bad } = JSON.parse(await B.ev(`(()=>{const R=styleR('bed'),P=partsFor(R),NS='http://www.w3.org/2000/svg';
    const host=document.createElementNS(NS,'svg');host.setAttribute('width','900');host.setAttribute('height','500');host.setAttribute('viewBox','-130 -10 620 350');document.body.appendChild(host);
    const out={},bad=[];
    for(const it of catalog().values()){if(!it.o||it.g==='rug')continue;
      let raw='';try{raw=rawArt(it,R,P)}catch(e){bad.push(it.key+' '+e.message)}
      host.innerHTML=P.defs+'<g>'+raw+'</g>';const b=host.lastChild.getBBox();
      if(!raw||b.width<2||b.height<2){bad.push(it.key+' empty');continue}
      out[it.key]=[Math.floor(b.x-1),Math.floor(b.y-1),Math.ceil(b.x+b.width+1),Math.ceil(b.y+b.height+1)]}
    host.remove();return JSON.stringify({out,bad})})()`));
  console.log('measured', Object.keys(out).length, '| problems:', bad.join('; ') || 'none');
  if (!bad.length) {
    const F = path.join(__dirname, '..', 'world.js'), s = fs.readFileSync(F, 'utf8');
    fs.writeFileSync(F, s.replace(/\/\*ARTBOX\*\/[\s\S]*?\/\*END\*\//, () => '/*ARTBOX*/' + JSON.stringify(out) + '/*END*/'));
    console.log('world.js updated. Raise its ?v= tag, run the checks, and look at the rooms.');
  }
  B.close(); setTimeout(() => process.exit(bad.length ? 1 : 0), 1200);
})().catch(e => { console.log('ERR', e.message); process.exit(1) });
