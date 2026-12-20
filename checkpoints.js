import {battle} from './battle.js'
import {daily} from './daily.js'

export const slot=({daily,watch})=>daily?'daily':watch?'watch':'campaign'
const keys={campaign:'duskguard-battle',watch:'duskguard-watch',daily:'duskguard-daily'}

// Preserve the previous release's single checkpoint, including a daily raid
// or a Night Watch. Remove the old entry only after a successful copy.
export function checkpoints(cleared,storage){
 const saved={}
 try{storage??=window.localStorage}catch{}
 for(const [name,key] of Object.entries(keys)){
  try{
   const raw=storage.getItem(key)
   if(!raw)continue
   const c=JSON.parse(raw),kind=slot(c)
   if(c.version!==2||!Number.isInteger(c.stage)||c.stage<1||c.stage>15||!Array.isArray(c.perks)||!c.state)continue
   if(kind==='campaign'&&c.stage>cleared+1)continue
   if(kind==='watch'&&c.stage!==15)continue
   if(kind==='daily'){
    if(c.daily!==daily().id) {storage.removeItem(key);continue}
    if(daily(new Date(c.daily)).stage!==c.stage)continue
   }
   battle(c.stage,c.perks,c.difficulty,c.watch,c.oath).restore(c)
   saved[kind]=c
   if(kind!==name){
    if(!storage.getItem(keys[kind]))storage.setItem(keys[kind],raw)
    storage.removeItem(key)
   }
  }catch{}
 }
 return {
  reset(profile){
   // Remove only this game's slots, including battles held in memory.
   for(const [kind,key] of Object.entries(keys)){
    storage.removeItem(key)
    delete saved[kind]
   }
   storage.setItem('duskguard-v2',JSON.stringify(profile))
  },
  get:kind=>saved[kind],
  write(b){
   const kind=slot(b)
   // Keep in-memory saves independent of the live army, even in private tabs.
   const raw=JSON.stringify(b.checkpoint())
   saved[kind]=JSON.parse(raw)
   try{storage.setItem(keys[kind],raw)}catch{}
  },
  clear(b){
   const kind=slot(b)
   delete saved[kind]
   try{storage.removeItem(keys[kind])}catch{}
  }
 }
}
