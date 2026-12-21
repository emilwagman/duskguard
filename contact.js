import {mineOrder} from './orders.js'
import {assist} from './allies.js'
// Durations are in simulation seconds. Recovery and wind-up together take
// the weapon's normal attack interval. Moving out of reach can spoil a swing.
const windup=[0,.17,.22,.23,.43]
const preparation=u=>u.rushing?1.35:u.woodsman?.58:windup[u.type]
// World-space side of contact, independent of which way a fleeing unit faces.
export function impact(b,v,x){
 v.flash=b.time
 v.contactSide=Math.sign(x-v.x)||v.side
 v.contactAt=b.time
}
export function breakShield(b,v){
 if(!v.pavise)return
 v.pavise=false;v.shatteredAt=b.time;delete v.shieldArrow
 b.events.push(['shatter',v.x,v.z,v.side,v])
}
function hurt(b,v,damage,kind,x){
 if(v.hp<=0||b.inside?.(v))return
 impact(b,v,x)
 v.force=Math.min(1,damage/68)
 if(kind==='block'||kind==='parry')v.blocked=b.time
 v.hp-=damage
 b.events.push([kind,v.x,v.z,v.side,v])
}
// The first Knight commits to a single running blow. A spear within
// the front rank can cover a comrade, even when the sword is targeted.
export function ridgeGuard(b,u){
 return b.units.find(v=>v.side===1&&v.type===3&&v.hp>0&&Math.abs(v.x-u.x)<=4.4)
}
function stopRush(b,u,how){
 cancel(u)
 u.rushing=false
 u.staggerUntil=b.time+2.35
 u.blocked=u.hit=b.time
 u.cd=2.35
 if(u.abbeyKnight){
  // The abbey watch turns its bows on a halted charge. Preserve any
  // arrows already in flight and make a fresh volley available.
  if(b.barrage)b.barrage.abbey=true
  else b.mana=18
  u.hp=Math.min(u.hp,u.max*.4)
 }
 b.events.push(['ridge',u.x,u.z,how])
}
const flightTime=(from,to)=>.105+Math.abs(from.x-to.x)*.023
export function loose(b,from,to,damage,high=false){
 const duration=flightTime(from,to)
 b.shots.push({x:from.x,z:high?-2.3:from.z,to,t:0,high,duration,damage})
 b.events.push(['bow',from.x,from.z])
}
export function flight(b,dt){
 b.shots=b.shots.filter(a=>{
  a.t+=dt/(a.duration||.25)
  if(a.t<1)return true
  if(a.damage&&a.to.hp>0){
   if(a.javelin)breakShield(b,a.to)
   if(a.to.pavise){
    a.to.blocked=a.to.shieldArrow=b.time
    if(a.aimed||a.quick)b.events.push(['deflected',a.to.x,a.to.z])
    b.events.push(['block',a.to.x,a.to.z,a.to.side,a.to])
    return false
   }
   hurt(b,a.to,a.damage,a.to.type===3?'block':'shaft',a.x)
   if(a.to.type===3&&!a.javelin)a.to.shieldArrow=b.time
   if(a.javelin&&a.to.rushing)stopRush(b,a.to,'throw')
   if(a.signal&&a.to.signal){
    a.to.signal=false;a.to.dropped=b.time;a.to.quietUntil=b.time+9
    b.events.push(['silenced',a.to.x,0])
   }
   if(a.drawAt!=null&&a.to.hp<=0&&a.to.type>0){
    // Match the exact bow that released the arrow, even after a save.
    const archer=b.units.find(u=>u.type===2&&u.side===1&&u.hp>0&&u.directAt===a.drawAt)
    if(archer){
     archer.secondUntil=b.time+2
     if(a.to.outrider)archer.bridgeKill=a.drawAt
     if(a.to.firstAxe)archer.axeBonus=archer.secondUntil
    }
   }
   if(a.feather&&b.stage===2&&!b.watch&&!b.daily&&!b.oath&&!b.bases[0].feather){
    b.bases[0].feather=true
    b.events.push(['feather',a.to.x,a.to.z])
   }
   if(a.second)b.events.push(['second',a.to.x,a.to.z,2,a.to])
   if(a.aimed&&!a.javelin)assist(b,'bow',a.to)
   if((a.aimed||a.quick)&&!a.signal)b.events.push(['direct',a.to.x,a.to.z,a.javelin?3:2,a.to])
  }
  return false
 })
}
export function cancel(u){
 delete u.charge
 if(!u.impactAt)return
 const cancelledAt=u.impactAt
 u.impactAt=null;u.windAt=null
 if(u.overhead){u.overhead=false;u.nextHammer=cancelledAt+5}
 u.cd=Math.max(.12,u.cd)
}
export function attack(b,u,target){
 if(!u.impactAt){
  if(u.cd>0)return
  // In Westford, let the first committed blade finish its cut before
  // the other swordsman replies. Apply once per recruit, on either side.
  if(b.stage===1&&!b.watch&&!b.oath&&!b.daily&&!b.kills&&!b.losses&&u.type===1&&!u.swing&&
     target.type===1&&target.impactAt>b.time&&Math.abs(target.aimX-u.x)<.24){
   u.cd=target.impactAt-b.time+.105
   return
  }
  u.windAt=b.time
  if(u.rushing)b.events.push(['ridgeRaise',u.x,u.z])
  if(u.marshal&&target.type>0&&b.time>=(u.nextHammer||0)&&b.warning<=0){
   u.overhead=true
   b.events.push(['windup',u.x,u.z])
  }
  u.impactAt=b.time+(u.overhead?1.8:preparation(u))
  u.swing=(u.swing||0)+1
  if(u.type===4||u.woodsman)b.events.push(['swing',u.x,u.z])
 }
 u.aimX=target.x
 if(b.time+1e-8<u.impactAt)return
 u.impactAt=null
 u.hit=b.time
 u.cd=u.delay-preparation(u)
 if(u.rushing){
  const spear=b.order===1&&ridgeGuard(b,u)
  if(spear){
   stopRush(b,u,'brace')
   spear.blocked=b.time
   hurt(b,u,spear.damage*1.6,'hit',spear.x)
   b.events.push(['block',spear.x,spear.z,1,spear])
   return
  }
  u.rushing=false
  u.cd=1.6
  for(const v of b.units){
   if(v.side<0||v.hp<=0||Math.abs(v.x-target.x)>2.35)continue
   if(v.type===1&&b.order===1&&b.guardUntil>b.time){
    hurt(b,v,u.damage*1.8*.12,'parry',u.x)
    b.parries++
    continue
   }
   hurt(b,v,u.damage*(v===target?1.8:1.16),'heavy',u.x)
   cancel(v);v.x=Math.max(-20,v.x-1.6)
  }
  if(target.type===-1)hurt(b,target,u.damage*1.8,'heavy',u.x)
  b.events.push(['ridge',u.x,u.z,'hit'])
  return
 }
 if(u.overhead){
  u.overhead=false
  u.nextHammer=b.time+7
  if(target.type>0){
   const brace=b.order===1,perfect=brace&&b.guardUntil>b.time&&target.type!==2
   if(perfect){
    b.parries++
    hurt(b,target,u.damage*.08,'parry',u.x)
    u.cd=3.1;u.blocked=b.time
    if(b.duel&&!b.daily){
     const gate=b.bases[1]
     gate.arrows=Math.max(gate.arrows,6)
     gate.silentUntil=b.time+6
    }
    assist(b,'parry',target)
    b.events.push(['repel',u.x,u.z])
    return
   }
   for(const v of b.units){
    if(v.hp<=0||v.side===u.side||Math.abs(v.x-target.x)>2.35)continue
    hurt(b,v,u.damage*(v===target?1.53:.82)*(brace?.35:1),brace?'block':'heavy',u.x)
    if(!brace){
     cancel(v);v.x=Math.max(-20,v.x-1.42);v.cd=Math.max(v.cd,.42)
    }
   }
   b.events.push(['hammer',target.x,target.z,brace])
   u.cd=1.73
   return
  }
 }
 const gate=target.type===-1
 let damage=u.damage
 if(gate)damage*=[0,.54,.36,.36,1.32][u.type]
 else if(target.ram)damage*=[0,1,.5,1,1.8][u.type]
 else if(target.woodsman&&u.type===2)damage*=3.6
 else if(target.type===3)damage*=[1,1.65,.5,1,.55][u.type]
 else if(target.type===4&&u.type===3)damage*=2.45
 else if(target.type===4&&u.type===1)damage*=1.25
 else if(target.type===1&&u.type===2)damage*=u.side<0&&b.stage>1&&b.stage<8?1.9:1.16
 if(u.type===2){
  if(b.stage===1&&u.side<0&&u.swing===1&&!b.daily&&!b.watch&&!b.oath)
   b.events.push(['firstBow',u.x,u.z])
  loose(b,u,target,damage)
  return
 }
 // A timely shield wall catches the whole swing, including a Knight's cleave.
 if(target.side===1&&b.order===1&&b.guardUntil>b.time&&[1,3,4].includes(target.type)){
  u.deflectedAt=b.time
  hurt(b,target,damage*.12,'parry',u.x)
  assist(b,'parry',target)
  u.cd+=.45
  // Stonebridge steel grants one close counter per sword per parry window.
  if(b.stage>=3&&target.type===1&&target.hp>0&&target.counterUntil!==b.guardUntil&&Math.abs(u.x-target.x)<=target.range){
   target.counterUntil=b.guardUntil
   target.directAt=target.hit=b.time
   target.aimX=u.x
   breakShield(b,u)
   hurt(b,u,target.damage,'hit',target.x)
   b.events.push(['riposte',u.x,u.z])
  }
  b.parries++
  return
 }
 if(u.woodsman&&!gate){
  hurt(b,target,damage,'heavy',u.x)
  let extra=0
  for(const v of b.units){
   if(v===target||v.side===u.side||!v.type||v.hp<=0||Math.abs(v.x-target.x)>1.65)continue
   hurt(b,v,damage*.78,'hit',u.x)
   if(++extra===3)break
  }
  b.events.push(['chop',target.x,target.z,extra])
  return
 }
 if(u.type===1)breakShield(b,target)
 if(target.pavise)damage*=.55
 hurt(b,target,damage,u.type===4?'heavy':'hit',u.x)
 if(u.type===4)for(const v of b.units){
  if(v!==target&&v.side!==u.side&&Math.abs(v.x-target.x)<1.9)hurt(b,v,damage*.35,'hit',u.x)
 }
}

// Keep the Marshal's counter window in real seconds, including the first
// frame after resuming a checkpoint. Reviews retain their chosen speed.
// Westford offers one short sword lesson when the first two raiders meet
// the line. The player can leave it alone or take over as usual.
export function firstClash(b){
 if(!b.coachSword||b.stage!==1||b.daily||b.watch||b.oath||b.result||b.order===0||
    b.aim||b.marked||b.warning||b.time>=14||b.kills>=2)return
 const sword=b.selected||b.units.find(u=>u.type===1&&u.side===1&&u.hp>0)
 if(!sword||sword.type!==1||sword.hp<=0||sword.goal!=null||sword.charge!=null)return
 if(b.selected&&b.guidedSword!==sword)return
 if(b.skillReady>0&&!b.guidedSword)return
 const foes=b.units.filter(v=>v.type===1&&v.side<0&&v.hp>0&&Math.abs(v.x-sword.x)<=6.4)
 if(!foes.length)return
 const reach=sword.range+1.6
 const close=foes.filter(v=>Math.abs(v.x-sword.x)<reach)
 return {sword,close,approaching:foes.length,follow:thrustTarget(b)}
}
export function liveRate(b,preferred){
 if(b.aim)return .35
 // On an early attack the first knight can be mid-swing before the
 // spearman catches up. Give both taps time without changing battle ticks.
 const ridge=b.stage===4&&ridgeShot(b)
 if(ridge&&b.order===2&&ridge.target.impactAt!=null&&ridge.target.impactAt-b.time<.75)return .25
 if(preferred===.5)return .5
 if(b.stage===10){
  const cue=mineOrder(b)
  const age=b.time-(cue===1?b.terrain.blueAt:cue===0?b.terrain.alarmAt:undefined)
  if(age>=1-1e-8&&age<2)return .5
 }
 if(b.stage===4&&b.shots?.some(a=>a.javelin&&a.to?.vanguard))return .5
 if(ridge){
  if(b.selected||b.order===2)return .5
  if(preferred===2)return 1
 }
 if(b.stage===11&&b.units.some(u=>u.sapper&&b.time-u.leftRam<1.1)&&axeShot(b))return .5
 if(b.selected&&axeShot(b))return .5
 if(b.stage===5&&b.time>=60&&b.time<62&&b.selected&&lookoutShot(b)?.target.ambusher)return .5
 if(b.guidedSword&&b.selected===b.guidedSword&&firstClash(b))return .5
 if(preferred===2&&b.stage===1&&b.time<22&&b.order!==0&&!b.daily&&!b.watch&&!b.oath&&!b.result){
  const bow=b.units.find(u=>u.type===2&&u.side<0&&u.hp>0)
  if(bow&&(bow.hit==null?b.units.some(v=>v.side===1&&v.type&&v.hp>0&&Math.abs(v.x-bow.x)<10.5):
     bow.swing===1&&b.time-bow.hit<.42))return 1
 }
 if(preferred===2&&(thrustTarget(b)||bridgeShot(b)||axeShot(b)||lookoutShot(b)||capeCharge(b)||b.capeRisk?.()))return 1
 if((b.stage===1||b.stage===3&&b.duel&&!b.daily)&&b.warning>0||b.stage===10&&(mineOrder(b)!=null||b.time-b.terrain?.cover<.85))return 1
 return preferred===2&&(b.stage===15||b.stage===4||b.stage===5||b.stage===8||b.stage===14)&&b.units.some(u=>u.overhead||u.rushing&&u.impactAt)?1:preferred
}

// A drag commits to one projectile or to a point on the road. Only the
// latter can miss when the enemy withdraws before the charge reaches it.
export const reach=[0,5,11.5,7.5,5.8]
export const aimedSkills=['','Lunge','Long shot','Javelin','Charge']
export function inReach(u,v){
 return !!u&&u.hp>0&&u.side===1&&u.type>0&&v?.side===-1&&v.hp>0&&Math.abs(v.x-u.x)<=reach[u.type]+(v.type===-1?1.5:0)
}
// Offer the drill's two-tap counter only for Pine Ridge's opening knight.
// Flight resolves before melee each tick. Leave a tick for the tap.
export function ridgeShot(b){
 if(b.stage!==4||!b.duel||b.oath||b.watch||b.daily||b.rehearsing||b.result||
    b.order===0||b.line!=null||b.aim||b.marked||b.warning>0||b.time<b.skillReady)return
 const target=b.units.find(u=>u.vanguard&&u.rushing&&u.hp>0)
 if(!target)return
 let bow
 for(const u of b.units){
  if(u.type!==3||b.selected&&u!==b.selected||u.goal!=null||!inReach(u,target))continue
  if(target.impactAt!=null&&target.impactAt-b.time<=flightTime(u,target)+1/30)continue
  if(!bow||Math.abs(u.x-target.x)<Math.abs(bow.x-target.x))bow=u
 }
 if(bow)return {bow,target,ridge:true}
}

// Salt Road uses the same range and cooldown as a manually aimed throw.
// Prefer the front shield and the closest available Spearman.
export function shieldShot(b,any=false,requested=null){
 const salt=b.stage===7&&b.duel&&b.sent&&!b.captured
 const marches=b.stage>=12&&b.stage<=14&&b.difficulty&&!b.watch&&!b.oath
 if(!(salt||marches)||b.daily||b.result||b.time<b.skillReady)return
 if(!any&&(b.aim||b.marked||b.selected&&b.selected.type!==3))return
 let target,bow
 for(const v of b.units){
  if(!v.pavise||requested&&requested!==v||target&&v.x>=target.x)continue
  let nearest
  for(const u of b.units){
   if(u.type!==3||!any&&b.selected&&u!==b.selected||!inReach(u,v))continue
   if(!nearest||Math.abs(u.x-v.x)<Math.abs(nearest.x-v.x))nearest=u
  }
  if(nearest){target=v;bow=nearest}
 }
 if(target)return {bow,target,shield:true}
}

function readyBow(b,target){
 let bow=b.selected
 if(!bow)for(const u of b.units){
  if(u.type===2&&u.goal==null&&inReach(u,target)&&(!bow||Math.abs(u.x-target.x)<Math.abs(bow.x-target.x)))bow=u
 }
 if(bow?.type===2&&bow.goal==null&&inReach(bow,target))return bow
}

// The first axe on each approach is the live counterpart of the rescue
// drill. Respect explicit orders and leave the horn warning uncontested.
export function axeShot(b){
 // A patrol request owns the automatic hint. Direct control still works.
 if((b.stage===2||b.stage===3)&&!b.selected&&b.patrolCounter?.())return
 if((b.stage!==2&&b.stage!==3&&b.stage!==11)||!b.duel||b.daily||b.rehearsing||b.result||b.order===0||
    b.warning>0||b.aim||b.marked||b.time<b.skillReady)return
 const target=b.units.find(v=>(v.firstAxe||v.sapper)&&v.hp>0)
 if(!target)return
 const bow=readyBow(b,target)
 if(bow)return {bow,target,axe:true}
}

// A missed horn leaves a short chance to shoot an axe before the swing.
export function lookoutShot(b){
 if(b.stage!==5||b.time<52||b.time>=66||b.result||b.aim||b.marked||b.time<b.skillReady||b.order===0)return
 const target=b.units.find(u=>u.hp>0&&(b.time<60?u.lookout&&!u.callAt:u.ambusher))
 if(!target)return
 const bow=readyBow(b,target)
 if(bow)return {bow,target,lookout:true}
}
// Stonebridge follows the first bow drill. A player can still take the
// opening shot after buying a recruit. Respect movement and target orders.
export function bridgeShot(b){
 if(b.stage!==2||b.time>=3||b.watch||b.daily||b.oath||b.result||b.rehearsing||
    b.order===0||b.line!=null||b.aim||b.time<b.skillReady||b.marked)return
 const bow=b.selected||b.units.find(u=>u.type===2&&u.side===1&&u.hp>0)
 if(bow?.type!==2||bow.goal!=null||!b.units.some(u=>u.caller&&u.hp>0))return
 const target=b.units.find(u=>u.outrider)
 if(inReach(bow,target))return {bow,target}
}
export function commitAim(b,index){
 const u=b.selected,v=index===-1?b.bases[1]:b.units[index]
 if(b.result||!Number.isInteger(index)||!inReach(u,v)||b.time<b.skillReady)return false
 cancel(u)
 u.directAt=b.time;u.special=7;b.skillReady=b.time+7;u.goal=null;b.marked=null
 u.aimX=v.x
 if(u.type===2||u.type===3){
  const spear=u.type===3
  const factor=v.type===-1?.6:spear?(v.type===4?2.45:1.75):v.woodsman?8:3
  loose(b,u,v,u.damage*factor)
  const shot=b.shots.at(-1)
  if(!spear&&v.signal&&v.hp>v.max*.5)shot.signal=true
  shot.javelin=spear;shot.aimed=true
  if(!spear&&v.type>0)shot.drawAt=b.time
  u.hit=b.time
 }else{
  u.chargeGate=v.type===-1
  u.charge=chargeStop(u,v)
 }
 return true
}
// Both sides keep a timestamp so a checkpoint needs no live target reference.
// Only a survivor of this sword's last cut can take the second hit.
export function openThrust(b,u,v){
 if(u.type!==1||v.type<=0||v.ram||v.hp<=0)return
 u.cutAt=v.exposedAt=b.time
}
// The extra arrow is a normal hit. It cannot chain, hit a gate or spend
// the next Long shot. Respect a player's mark even when it is out of range.
export function secondTarget(b){
 const u=b.selected
 if(b.result||u?.type!==2||u.hp<=0||u.goal!=null||!(u.secondUntil>b.time)||b.time>=b.skillReady)return null
 let target=null,range=u.range+1.6
 for(const v of b.units){
  if(v.side!==-1||v.hp<=0||v.pavise||b.marked&&b.marked!==v)continue
  const gap=Math.abs(v.x-u.x)
  if(gap<=range){range=gap;target=v}
 }
 return target
}
// Only mark a free shot when the same tap will actually fire it.
export function bridgeFollow(b){
 if(b.stage!==2||b.time>=6||b.aim||b.marked||b.oath||b.daily||b.watch||
    b.selected?.bridgeKill==null||b.selected.bridgeKill!==b.selected.directAt)return
 const target=secondTarget(b)
 if(target?.bridgeGuard)return target
}
export function thrustLeft(b){
 const age=b.time-b.selected.cutAt
 return Math.max(0,Math.min(1,(1.35-age)/1.12))
}
// Preview only changes the label during recovery. The strike command
// still requires the live target and the full 0.23 s between attacks.
export function thrustTarget(b,preview=false){
 const u=b.selected
 if(b.result||!u||u.type!==1||u.hp<=0||u.cutAt==null||u.goal!=null||b.time>=b.skillReady)return null
 const age=b.time-u.cutAt
 if((age<.23&&!preview)||!thrustLeft(b))return null
 let target=null,range=Infinity
 for(const v of b.units){
  if(v.side!==-1||v.hp<=0||v.exposedAt!==u.cutAt||b.inside?.(v))continue
  const gap=Math.abs(v.x-u.x)
  if(gap>u.range+.65)continue
  if(v===b.marked)return v
  if(!target||gap<range-1e-8||Math.abs(gap-range)<=1e-8&&v.hp<target.hp){target=v;range=gap}
 }
 return target
}
function chargeStop(u,v){
 const gap=v.x-u.x
 return u.x+Math.sign(gap)*Math.max(0,Math.abs(gap)-u.range*.78-(v.type===-1?1.5:0))
}
// Preview the current formation, then recheck on impact. Defenders can move.
function chargeTargets(b,u,stop,aimX){
 return [...b.units,b.bases[1]].filter(v=>v?.side===-1&&v.hp>0&&Math.abs(v.x-stop)<=u.range+.55+(v.type===-1?1.5:0))
  .sort((a,c)=>Math.abs(a.x-aimX)-Math.abs(c.x-aimX)).slice(0,u.type===4?4:3)
}
export function chargePreview(b,u,v){
 if(!inReach(u,v)||u.type!==4)return []
 return chargeTargets(b,u,chargeStop(u,v),v.x)
}
// Only cue the opening pack when a real four-person charge is available.
export function capeCharge(b){
 if(b.stage!==8||!b.duel||b.daily||b.time<12||b.time>27||b.result||b.warning||b.time<b.skillReady||b.aim)return
 const knight=b.selected||b.units.find(u=>u.side===1&&u.type===4&&u.hp>0)
 if(knight?.type!==4||knight.charge!=null)return
 return b.units.find(v=>chargePreview(b,knight,v).filter(t=>t.type>0).length===4)
}
// Cape Guard teaches the charge. The horn rewards a later charge through
// three living soldiers. A gate or a siege engine never counts as a soldier.
export function hornReady(b){
 return b.stage>=9&&!b.watch&&!b.daily&&!b.oath&&!b.result&&b.time>=18&&b.mana<18&&!b.bases[0].hornSpent
}
export function hornCount(group){
 return group.filter(v=>v.type>0&&!v.ram&&v.hp>0).length
}
export function hornTarget(b,u=b.selected){
 if(u?.type!==4||u.side!==1||u.charge!=null||b.marked||b.aim||b.time<b.skillReady||!hornReady(b))return
 let best=2,target
 for(const v of b.units){
  if(v.side!==-1||!inReach(u,v))continue
  const hits=hornCount(chargePreview(b,u,v))
  if(hits>best){best=hits;target=v}
  if(best===4)break
 }
 return target
}
export function hornGuide(b){
 if(b.stage!==9||b.selected||b.rehearsing||b.order===0||b.warning||b.mana>14||
    b.time>=80&&b.time<104&&!b.bases[1].port||!hornReady(b))return
 const bow=b.units.find(u=>hornTarget(b,u))
 if(bow)return {bow,horn:true}
}
export function advanceCharge(b,u,dt){
 const dx=u.charge-u.x
 u.x+=Math.sign(dx)*Math.min(Math.abs(dx),dt*11)
 u.moving=true;u.walk+=dt*18
 if(Math.abs(dx)>dt*11)return
 delete u.charge
 u.directAt=b.time;u.hit=b.time;u.cd=Math.max(u.cd,.38)
 const victims=chargeTargets(b,u,u.x,u.aimX)
 const horn=u.type===4&&u.side===1&&hornReady(b)&&hornCount(victims)>=3
 for(const v of victims){
  if(u.type===1)breakShield(b,v)
  hurt(b,v,u.damage*(v.type===-1&&u.type===4?2.45:1.55),'heavy',u.x)
  if(u.type===4&&v.hp<=0&&v.type>0&&!v.ram)v.sweptAt=b.time
  openThrust(b,u,v)
  if(u.type===4&&v.type===-1&&u.chargeGate)assist(b,'charge',v)
 }
 if(victims.length)b.events.push(['direct',victims[0].x,victims[0].z,u.type,null,victims.length])
 if(horn){
  b.bases[0].hornSpent=true
  // Leave the previous flight intact until its arrows land.
  if(b.barrage)b.barrage.horn=true
  else {b.mana=18;b.events.push(['warHorn',u.x,u.z])}
 }
}

// Use the Marshal's actual nearest target. An Archer can block the
// blow, but only a melee defender can stagger him.
export function hammerReady(b,u){
 if(!u?.overhead||u.hp<=0||b.result||b.order===1||b.time<b.guardReady||u.impactAt<=b.time)return false
 let target=b.bases[0],distance=target.hp>0?Math.abs(target.x-u.x):Infinity
 for(const v of b.units){
  if(v.side!==1||v.hp<=0)continue
  const gap=Math.abs(v.x-u.x)
  if(gap<distance){target=v;distance=gap}
 }
 return target.type>0&&target.type!==2&&distance<=u.range
}
// Use simulation time so a delayed sound cannot outlive a cancelled blow.
export function hammerWindow(b,before){
 if(b.stage!==15)return false
 const u=b.units.find(v=>v.overhead)
 if(!hammerReady(b,u))return false
 const start=Math.max(b.guardReady,u.impactAt-.87)
 return before<start&&b.time>=start
}

// Tapping Hold stops our advance. Count only the enemy's travel time,
// then its windup. A moving target or a kill can still spoil the swing.
export function guardCue(b){
 if(b.order!==2||b.time<b.guardReady||b.result||b.warning>0||b.aim)return null
 let first=null,soonest=.81
 for(const u of b.units){
  if(u.side!==-1||u.hp<=0||!u.type||u.type===2||u.overhead||u.ram)continue
  if(u.staggerUntil>b.time)continue
  if(u.marshal&&!u.impactAt&&b.time>=(u.nextHammer||0))continue
  let nearest=null,d=Math.abs(u.x-b.bases[0].x)
  for(const v of b.units){
   if(v.side!==1||v.hp<=0)continue
   const gap=Math.abs(v.x-u.x)
   if(gap<d){nearest=v;d=gap}
  }
  if(!nearest||!nearest.type||nearest.type===2||nearest.goal!=null||nearest.charge!=null)continue
  const approach=Math.max(0,d-u.range)/(u.type===1?3:u.type===3?1.8:1.45)
  const wait=u.impactAt!=null?u.impactAt-b.time:Math.max(approach,u.cd)+preparation(u)
  if(!(wait>0&&wait<soonest))continue
  // Ignore a blow likely to be interrupted by a projectile or a
  // committed swing. Do not spend the player's cooldown on a dying foe.
  let health=u.hp
  for(const a of b.shots)if(a.to===u&&a.t+wait>=a.duration)health-=a.damage||0
  for(const v of b.units){
   if(v.side!==1||!v.type||v.hp<=0||Math.abs(v.x-u.x)>v.range)continue
   const impact=v.impactAt??(b.time+Math.max(0,v.cd)+preparation(v))
   if(impact+(v.type===2?.105+Math.abs(v.x-u.x)*.023:0)<=b.time+wait)health-=v.damage
  }
  if(health>0){first=u;soonest=wait}
 }
 return first
}

// Height above the straight line between bow and target. Long shots need
// clearance over an intervening helmet, even on a short phone screen.
export function shotRise(dx,longbow=false){
 const distance=Math.abs(dx)
 return .39+distance*.11+(longbow?Math.min(.86,distance*.15):0)
}
