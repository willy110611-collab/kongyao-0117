// 很小的 service worker：先走網路（拿最新版），斷網時才用上次存的頁面。
var C='kongyao-v1';
self.addEventListener('install',function(e){self.skipWaiting()});
self.addEventListener('activate',function(e){e.waitUntil(self.clients.claim())});
self.addEventListener('fetch',function(e){
  var r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith(fetch(r).then(function(res){if(res.ok&&(r.mode==='navigate'||/\/img\//.test(r.url))){var c=res.clone();caches.open(C).then(function(k){k.put(r,c)})}return res})
    .catch(function(){return caches.match(r).then(function(m){return m||caches.match('./')})}));
});
