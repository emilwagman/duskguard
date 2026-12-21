import {battle} from './battle.js'
import {daily} from './daily.js'

export const slot=({daily,watch})=>daily?'daily':watch?'watch':'campaign'
const legacy='duskguard-battle'
const stageKey=(n,oath)=>'duskguard-stage-'+n+(oath?'-oath':'')
const keys=[legacy,'duskguard-watch','duskguard-daily']
for(let n=1;n<=15;n++)keys.push(stageKey(n,false),stageKey(n,true))
const keyFor=c=>slot(c)==='campaign'?stageKey(c.stage,c.oath):'duskguard-'+slot(c)

export function checkpoints(cleared,storage){
 const saved=new Map()
 let latest=0,legacyTarget
 function remember(key,raw,c){
  const at=Number.isSafeInteger(c.savedAt)?c.savedAt:0
  latest=Math.max(latest,at)
  saved.set(key,{raw,at,kind:slot(c),time:c.state?.time})
 }
 try{storage??=window.localStorage}catch{}
 for(const key of keys){
  try{
   const raw=storage.getItem(key)
   if(!raw)continue
   const c=JSON.parse(raw),kind=slot(c),target=keyFor(c)
   if(key!==legacy&&key!==target)continue
   if(c.version!==2||!Number.isInteger(c.stage)||c.stage<1||c.stage>15||!Array.isArray(c.perks)||!c.state)continue
   if(kind==='campaign'&&c.stage>cleared+(c.oath?0:1))continue
   if(kind==='watch'&&c.stage!==15)continue
   if(kind==='daily'){
    if(c.daily!==daily().id){storage.removeItem(key);continue}
    if(daily(new Date(c.daily)).stage!==c.stage)continue
   }
   battle(c.stage,c.perks,c.difficulty,c.watch,c.oath).restore(c)
   remember(target,raw,c)
   if(key===legacy){
    legacyTarget=target
    if(!storage.getItem(target))storage.setItem(target,raw)
   }
   if(target===legacyTarget){storage.removeItem(legacy);legacyTarget=null}
  }catch{}
 }
 return {
  reset(profile){
   for(const key of keys)storage.removeItem(key)
   saved.clear()
   storage.setItem('duskguard-v2',JSON.stringify(profile))
  },
  time:(n,oath)=>saved.get(stageKey(n,oath))?.time,
  get(kind,n,oath){
   let entry
   if(kind!=='campaign')entry=saved.get('duskguard-'+kind)
   else if(n)entry=saved.get(stageKey(n,oath))
   else for(const item of saved.values()){
    if(item.kind===kind&&(!entry||item.at>entry.at))entry=item
   }
   // The live battle mutates restored units and projectiles.
   return entry&&JSON.parse(entry.raw)
  },
  write(b,recording){
   const c={...b.checkpoint(),savedAt:Math.max(latest+1,Date.now())}
   if(b.coachSword&&b.guidedSword&&b.guidedSword===b.selected)c.guidedSword=true
   const key=slot(b)==='campaign'?stageKey(c.stage,c.oath):keyFor(b)
   if(recording)c.history=recording.history()
   const raw=JSON.stringify(c)
   remember(key,raw,c)
   try{
    try{storage.setItem(key,raw)}catch{
     if(!c.history)return
     delete c.history
     storage.setItem(key,JSON.stringify(c))
    }
    if(key===legacyTarget)storage.removeItem(legacy)
   }catch{}
  },
  clear(b){
   const key=keyFor(b)
   saved.delete(key)
   try{
    storage.removeItem(key)
    if(key===legacyTarget)storage.removeItem(legacy)
   }catch{}
  }
 }
}
