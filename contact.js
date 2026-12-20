// Durations are in simulation seconds. Recovery and wind-up together take
// the weapon's normal attack interval. Moving out of reach can spoil a swing.
const windup=[0,.17,.22,.23,.43]
function hurt(b,v,damage,kind){
 if(v.hp<=0)return
 v.flash=b.time
 v.force=Math.min(1,damage/68)
 if(kind==='block'||kind==='parry')v.blocked=b.time
 v.hp-=damage
 b.events.push([kind,v.x,v.z,v.side])
}
export function loose(b,from,to,damage,high=false){
 const duration=.105+Math.abs(from.x-to.x)*.023
 b.shots.push({x:from.x,z:high?-2.3:from.z,to,t:0,high,duration,damage})
 b.events.push(['bow',from.x,from.z])
}
export function flight(b,dt){
 b.shots=b.shots.filter(a=>{
  a.t+=dt/(a.duration||.25)
  if(a.t<1)return true
  if(a.damage&&a.to.hp>0)hurt(b,a.to,a.damage,a.to.type===3?'block':'shaft')
  return false
 })
}
export function cancel(u){
 if(!u.impactAt)return
 u.impactAt=null;u.windAt=null
 u.cd=Math.max(.12,u.cd)
}
export function attack(b,u,target){
 if(!u.impactAt){
  if(u.cd>0)return
  u.windAt=b.time
  u.impactAt=b.time+windup[u.type]
  u.swing=(u.swing||0)+1
  if(u.type===4)b.events.push(['swing',u.x,u.z])
 }
 u.aimX=target.x
 if(b.time+1e-8<u.impactAt)return
 u.impactAt=null
 u.hit=b.time
 u.cd=u.delay-windup[u.type]
 const gate=target.type===-1
 let damage=u.damage
 if(gate)damage*=[0,.54,.36,.36,1.32][u.type]
 else if(target.type===3)damage*=[1,1.65,.5,1,.55][u.type]
 else if(target.type===4&&u.type===3)damage*=2.45
 else if(target.type===4&&u.type===1)damage*=1.25
 else if(target.type===1&&u.type===2)damage*=u.side<0&&b.stage<8?1.9:1.16
 if(u.type===2){loose(b,u,target,damage);return}
 // A timely shield wall catches the whole swing, including a Knight's cleave.
 if(target.side===1&&b.order===1&&b.guardUntil>b.time&&[1,3,4].includes(target.type)){
  hurt(b,target,damage*.12,'parry')
  u.cd+=.45
  b.parries++
  return
 }
 hurt(b,target,damage,u.type===4?'heavy':'hit')
 if(u.type===4)for(const v of b.units){
  if(v!==target&&v.side!==u.side&&Math.abs(v.x-target.x)<1.9)hurt(b,v,damage*.35,'hit')
 }
}
