import {mineOrder} from './orders.js'
import {bridgeShot} from './contact.js'
// Velocity is measured in CSS pixels per millisecond. Use event timestamps
// so touch sampling and frame rate can vary independently on slower phones.
export function panCamera(read,write,reduced=false){
 let drag=null,velocity=0,sensitivity=1
 const clamp=(v,n)=>Math.max(-n,Math.min(n,v))
 function slide(distance){
  const {focus,width}=read()
  const x=focus+distance, end=clamp(x,Math.max(0,26-width/2))
  write(end)
  if(end!==x)velocity=0
 }
 function cancel(){drag=null;velocity=0}
 function down(e,pixels,onHold){
  cancel()
  if(!e.isPrimary||!pixels)return
  drag={onHold,elapsed:0,id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,t:e.timeStamp,speed:0,moved:false,scale:read().width/pixels}
 }
 function move(e){
  if(!drag||drag.id!==e.pointerId)return
  if(Math.abs(e.clientY-drag.y)>=10){drag.onHold=null;drag.vertical=true}
  const dx=drag.last-e.clientX,dt=Math.max(1,e.timeStamp-drag.t)
  if(!drag.moved&&Math.abs(drag.x-e.clientX)<6)return
  if(!dx)return
  const sample=clamp(dx/dt,3)
  drag.speed=drag.moved&&sample*drag.speed>0?drag.speed+(sample-drag.speed)*(1-Math.exp(-dt/32)):sample
  drag.t=e.timeStamp
  drag.moved=true
  drag.last=e.clientX
  // Follow the finger at low speed. A short thumb sweep gets more travel.
  const gain=1+sensitivity*Math.min(1.15,Math.max(0,Math.abs(drag.speed)-.16)*1.3)
  slide(dx*drag.scale*gain)
 }
 function up(e){
  if(!drag||drag.id!==e.pointerId)return false
  move(e)
  const d=drag
  drag=null
  if(!d.moved)return !d.vertical
  if(!reduced&&e.timeStamp-d.t<85&&Math.abs(d.speed)>.22){
   velocity=clamp(d.speed*sensitivity*1000*Math.max(.123,d.scale*2),200)
  }
  return false
 }
 function frame(dt){
  if(drag?.onHold&&!drag.moved&&(drag.elapsed+=dt)>=.38){
   const open=drag.onHold
   cancel()
   open()
  }
  if(!velocity)return
  const decay=Math.exp(-dt/.18)
  slide(velocity*.18*(1-decay))
  velocity*=decay
  if(Math.abs(velocity)<.75)velocity=0
 }
 return {down,move,up,frame,cancel,busy:()=>!!drag||!!velocity,tune:value=>{sensitivity=Math.min(1.6,Math.max(.5,value))},lose:()=>{drag=null}}
}

// Keep the return cue and the tracking camera pointed at the same group.
export function followPoint(b,width){
 if(b.selected&&b.marked?.hp>0&&!b.result){
  const gap=b.marked.x-b.selected.x
  return b.selected.x+Math.sign(gap)*Math.min(Math.abs(gap)/2,width*.39)
 }
 const home=companyFocus(b,width)
 if(b.stage===10&&!b.selected&&width<20&&mineOrder(b)!=null)return -15.6
 // Give the first enemy archer room to draw on narrow screens. Keep
 // the foremost defender visible, then return to the ordinary framing.
 if(b.stage!==1||width>=23||b.order===0||b.selected||b.line!=null||
    b.daily||b.watch||b.oath||b.result)return home
 const bow=b.units.find(u=>u.type===2&&u.side===-1&&u.hp>0)
 if(!bow)return home
 const gap=bow.x-home
 if(gap<=width*.32)return home
 let front=-Infinity
 for(const u of b.units)if(u.side===1&&u.type&&u.hp>0)front=Math.max(u.x,front)
 if(!Number.isFinite(front))return home
 const ease=n=>Math.min(1,Math.max(0,n))
 const weight=ease((15-(bow.x-front))/4)*ease((23-width)/4)*ease((gap-width*.32)/1.4)
 const target=Math.min(front+width*.5-.72,(front+bow.x)*.5)
 return home+Math.max(0,target-home)*weight
}
function companyFocus(b,width){
 if(b.stage===12&&b.terrain?.rolled!=null&&!b.selected&&b.order===1&&b.line==null&&width<20){
  const age=b.time-b.terrain.rolled
  if(age<3){
   const home=guardPoint(b,width)
   const t=Math.max(0,Math.min(1,age/.9,(3-age)/1.2))
   return home+(-11-home)*t*t*(3-2*t)
  }
 }
 if(b.stage===2&&b.selected&&bridgeShot(b))return -10.85
 // Keep the receiver of the opening arrow in view through impact.
 // Ease back to the mine only after the swords have met.
 if(b.stage===2&&b.time<7&&!b.oath&&!b.watch&&!b.daily&&b.order===1&&b.line==null&&
    (!b.selected||b.selected.type===2&&b.selected.goal==null&&!b.marked&&
     (b.time===0||b.selected.directAt!=null&&b.selected.directAt<3))){
  const end=guardPoint(b,width)
  const t=Math.max(0,(b.time-1.45)/5.55)
  return -10.85+(end+10.85)*t*t*(3-2*t)
 }
 // On a narrow screen, leave the mine gradually as the first Knight
 // closes. Keep the spear and hammer together until the duel is over.
 if(b.stage===4&&width<24&&b.order===1&&b.line==null&&(!b.selected||b.selected.type===3)){
  const knight=b.units.find(u=>u.vanguard&&u.hp>0)
  if(knight){
   const home=b.selected?b.selected.x+1:guardPoint(b,width)
   const front=b.selected?.x??Math.max(-18,...b.units.filter(v=>v.side===1&&v.type&&v.hp>0).map(v=>v.x))
   const t=Math.max(0,Math.min(1,(front+14-knight.x)/6))
   const mid=front+Math.max(0,Math.min(width*.24,(knight.x-front)*.5))
   return home+(mid-home)*t*t*(3-2*t)
  }
 }
 if(b.stage===15&&!b.selected&&b.order!==0){
  const marshal=b.units.find(u=>u.marshal&&u.hp>0)
  if(marshal&&b.units.some(v=>v.side===1&&v.type&&Math.abs(v.x-marshal.x)<5))
   return marshal.x-1.6
 }
 if(b.selected)return b.selected.x+1
 const home=width<17?-17:-15
 if(b.order===2||b.order===0||b.line!=null&&b.order===1){
  let front=-Infinity
  for(const u of b.units)if(u.side===1&&u.type>0&&u.hp>0)front=Math.max(front,u.x)
  // Keep the rearguard visible as it withdraws, with room ahead toward home.
  if(b.order===0)return Math.max(home,front-Math.min(2,width*.16))
  // On a sortie the banner may be a whole phone screen ahead of the
  // defenders. Keep them in view until they actually reach the line.
  if(b.order===1?Number.isFinite(front):front>-20){
   const lead=b.order===1?Math.min(front,b.line):front
   // Leave the back rank in frame when the army reaches the gate.
   // An archer can begin shooting well before the infantry gets there.
   if(width<20&&lead>=12&&b.bases?.[1]?.hp>0){
    const gate=b.bases[1].x
    return Math.min(gate-3.5,lead+2+Math.min(1.7,(lead-12)*3))
   }
   return lead+2
  }
 }
 return b.order===1?guardPoint(b,width):home
}

function guardPoint(b,width){
 // Allow space beyond the point of the starting sword in tall portrait.
 const home=width>=17?-15:b.stage>=3?Math.max(-17,-11.2-width*.5):-17
 if(width<25){
  // Let the player see the mine during setup. As the first attack
  // approaches, frame the defenders with room for incoming arrows.
  let nearest=Infinity,front=-Infinity
  for(const u of b.units){
   if(u.hp<=0||!u.type)continue
   if(u.side===1)front=Math.max(front,u.x)
   else nearest=Math.min(nearest,u.x)
  }
  if(front>-18&&nearest!==Infinity){
   const f=Math.min(1,Math.max(0,(6-nearest)/11,((b.time??0)-5)/9))
   const line=Math.min(-10.8,front+2,nearest+1.65)
   const shift=Math.max(0,Math.min(line-home,(25-width)*.55))
   return home+shift*f*f*(3-2*f)
  }
 }
 return home
}

export function returnDirection(b,{focus,width,follow}){
 if(follow||b.result||width>=52)return 0
 const offset=followPoint(b,width)-focus
 return Math.abs(offset)>width*.43?Math.sign(offset):0
}

// While following one soldier, offer a look at combat beyond the screen.
// Scouting keeps the existing return arrow bound to that soldier.
export function distantFight(b,{focus,width,follow}){
 if(!follow||!b.selected||b.result||width>=52||Math.abs(b.selected.x-focus)>width*.43)return null
 let nearest=null,distance=Infinity
 for(const u of b.units){
  if(u===b.selected||u.side!==1||!u.type||u.hp<=0)continue
  const gap=Math.abs(u.x-focus)
  if(gap<=width*.55||gap>=distance)continue
  for(const v of b.units){
   if(v.side!==-1||v.hp<=0||Math.abs(v.x-u.x)>Math.max(v.range,u.range))continue
   const middle=(u.x+v.x)/2
   if(Math.abs(middle-focus)<=width*.5)continue
   nearest=middle
   distance=gap
   break
  }
 }
 return nearest
}

// Give the player time to react to approaching infantry as well as ranged fire.
export function keepDanger(b,{focus,width}){
 const home=b.bases[0]
 if(b.result||home.hp<=0||home.x>=focus-width/2-0.5)return false
 return b.time-home.flash<=3.5||b.units.some(u=>
  u.side===-1&&u.hp>0&&u.type>0&&Math.abs(u.x-home.x)<=Math.max(8,u.range+2))
}

// A raid can overwhelm the line several seconds before the first miner is hit.
export function mineOutnumbered(b){
 let workers=0,guards=0,raiders=0
 for(const u of b.units){
  if(u.hp<=0||u.x>-3)continue
  // A staggered Knight is no longer an immediate threat to the mine.
  if(u.side===-1&&u.staggerUntil>b.time)continue
  if(u.side===-1)raiders++
  else if(!u.type)workers++
  else guards++
 }
 return workers>0&&raiders>=2&&raiders>guards
}

// While dragging a ranged skill, the edge of a narrow viewport should
// reveal the full reach of the weapon, with space to aim at the last rank.
export function aimFocus(from,focus,width,reach,pointer,dt){
 const travel=reach+1.5-width*.40
 if(travel<=0||!Number.isFinite(pointer))return focus
 const edge=Math.max(-1,Math.min(1,(Math.abs(pointer-.5)-.38)/.09))
 if(edge<=0)return focus
 const dir=pointer>.5?1:-1
 const left=travel-(focus-from)*dir
 return focus+dir*Math.max(0,Math.min(left,edge*dt*12))
}

// When scouting, use the same recent impact as the map. A tap near
// the moving front should resume tracking so the fight doesn't run away.
export function fightCue(b,view,clash){
 if(b.selected)return distantFight(b,view)
 if(b.result||clash==null||view.width>=52)return null
 // Suppress a transient cue while the camera is already catching up.
 // A second fight behind the front still needs a way to jump to it.
 if(view.follow&&tracksFight(b,view.width,clash))return null
 return Math.abs(clash-view.focus)>view.width*.5?clash:null
}

// A volley can light up both ends of a ranged exchange. Frame both
// casualties when they fit, so the button doesn't immediately point back.
export function fightCenter(b,width,x){
 if(b.selected)return x
 let left=x,right=x
 for(const u of b.units){
  if(u.hp<=0||!(b.time-u.flash<=1.5))continue
  const lo=Math.min(left,u.x),hi=Math.max(right,u.x)
  if(hi-lo<=width*.78){left=lo;right=hi}
 }
 return (left+right)/2
}

export function tracksFight(b,width,x){
 return x==null||(!b.selected&&Math.abs(followPoint(b,width)-x)<width*.35)
}

// Give the player time to inspect a flank. Only hand control back when
// the tracked line is fighting and the current view has gone quiet.
export function scoutReturn(){
 let quiet=0
 return function update(b,view,dt,busy=false){
  const {focus,width,follow}=view
  if(busy||follow||width>=52||b.result||b.selected||b.aim||b.previewVolley!=null||b.previewLine!=null){
   quiet=0
   return false
  }
  const visible=x=>Math.abs(x-focus)<=width*.5
  const recent=u=>b.time-u.flash<=1.5
  if(b.units.some(u=>visible(u.x)&&(recent(u)||b.time-u.hit<=1.2))||
     b.bases.some(u=>visible(u.x)&&recent(u))||
     b.shots.some(s=>visible(s.x)||s.to&&visible(s.to.x))){
   quiet=0
   return false
  }
  quiet+=dt
  if(quiet<2.4)return false
  const limit=26-width/2
  const goal=Math.max(-limit,Math.min(limit,followPoint(b,width)))
  const missed=u=>recent(u)&&!visible(u.x)&&Math.abs(u.x-goal)<width*.43
  if(!b.units.some(missed)&&!b.bases.some(missed))return false
  quiet=0
  return true
 }
}

// A timed defense can finish anywhere on the road. Frame the surviving
// company when neither gate fell, including the last seconds of a replay.
export function finishFocus(b){
 if(b.bases[0].hp<=0)return -18
 if(b.bases[1].hp<=0)return 18
 const survivors=b.units.filter(u=>u.hp>0&&u.side===1&&!u.nell)
 const troops=survivors.filter(u=>u.type>0)
 const line=(troops.length?troops:survivors).map(u=>u.x).sort((a,b)=>a-b)
 return line[Math.floor(line.length/2)]??-18
}
