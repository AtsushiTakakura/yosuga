/* 星月夜のサービスワーカー：同じサイトのファイルだけ、まずネットから取り、つながらないときは前に保存した分を出す。
   GAS（鑑定・支払い）への通信や他サイトには一切さわらない。将来の夜の通知もここに足す。 */
const CACHE='hoshizukiyo-v11';
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  if(/\.(mp4|webm)$/.test(new URL(r.url).pathname))return;
  e.respondWith(fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(CACHE).then(x=>x.put(r,c));}return res;}).catch(()=>caches.match(r,{ignoreSearch:false}).then(m=>m||caches.match(r,{ignoreSearch:true}))));});
