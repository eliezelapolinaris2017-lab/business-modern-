const CACHE='nexus-business-mobile-v167';
const ASSETS=['./cash-ledger.js?v=130','./document-links.js?v=132','./invoice-number.js?v=132','./client-search.js?v=126','./whatsapp-tab.js?v=125','./ui-context.js?v=124','./mobile.html','./mobile.css','./mobile-field.css?v=136','./mobile.js?v=167-quotes','./mobile-jobs.js?v=1','./mobile-jobs.css?v=2','./mobile-quotes.js?v=1','./stripe-tap-payments.mjs?v=1','./mobile-stripe.js?v=3','./payment-reference.js?v=1','./service-request-import.js?v=2','./oasis-rewards.js?v=2','./inventory.js?v=1','./invoice-labor.js?v=5','./labor-report.js?v=3','./labor-report.css?v=2','./portal-sync.js?v=121','./client-portal-data.js?v=118','./firebase-config.js','./manifest.webmanifest','./assets/logo.png'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS).catch(()=>{})));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('nexus-business-')&&k!==CACHE).map(k=>caches.delete(k)))));self.clients.claim();});
self.addEventListener('message',event=>{if(event.data&&event.data.type==='SKIP_WAITING') self.skipWaiting();});
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET') return;
  const url=new URL(req.url);
  if(url.origin!==location.origin){event.respondWith(fetch(req).catch(()=>caches.match(req)));return;}
  event.respondWith(fetch(req).then(res=>{const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{});return res;}).catch(()=>caches.match(req).then(res=>res||(req.mode==='navigate'?caches.match(url.pathname.endsWith('/mobile.html')?'./mobile.html':'./index.html'):undefined))));
});
