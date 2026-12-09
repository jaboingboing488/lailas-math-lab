/* keeps the page available offline (travel days); online visits always fetch the newest copy first */
const CACHE='labs-v10';
const FILES=['./','index.html','world.js?v=w5a','worldprizes.js?v=w1a','room3d.js?v=w5','usmap.js?v=m1','owl.js?v=o1','manifest.webmanifest','icon.svg','apple-touch-icon.png',
  /* the 3D rooms: three.js and every part of it that room3d.js reaches */
  'vendor/three.module.min.js',...['environments/RoomEnvironment','geometries/RoundedBoxGeometry','postprocessing/EffectComposer','postprocessing/RenderPass','postprocessing/UnrealBloomPass','postprocessing/OutputPass','postprocessing/Pass','postprocessing/ShaderPass','postprocessing/MaskPass','shaders/CopyShader','shaders/LuminosityHighPassShader','shaders/OutputShader'].map(f=>'vendor/addons/'+f+'.js')];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(fetch(r).then(res=>{
    if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(r,copy))}
    return res;
  }).catch(()=>caches.match(r).then(hit=>hit||caches.match('index.html'))));
});
