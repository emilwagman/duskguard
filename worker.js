const CACHE='duskguard-r100'
const routes=['./','index.html','manifest.webmanifest','style.css','title.css','fullscreen.js','fullscreen.css','hud.css','game.js','audio.js','actors.js','view.js','ink.js','trails.js','convoy.js','camp.js','weather.js','terrain.js','atlas.js','hud.js','road.js','valley.js','skyline.js','heraldry.js','scout.js','contact.js','aim.js','terrainRules.js','letters.js','pan.js','touch.js','review.js','checkpoints.js','daily.js','drill.js','siege.js','orders.js','allies.js','battle.js','three.js','captains.jpg','cinzel.woff2','crest.svg','icon-192.png','icon-512.png',...[1,2,3,4,5].map(i=>'region'+i+'.jpg')]
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const store=await caches.open(CACHE)
 await store.addAll(routes.map(url=>new Request(new URL(url,self.registration.scope),{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys()
 await Promise.all(keys.filter(k=>k.startsWith('duskguard-')&&k!==CACHE).map(k=>caches.delete(k)))
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return
 event.respondWith((async()=>{
 const store=await caches.open(CACHE)
 const cached=await store.match(req,{ignoreSearch:true})
 if(cached)return cached
 try{return await fetch(req)}catch(err){if(req.mode==='navigate')return store.match('./');throw err}
 })())
})
