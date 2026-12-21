import {crossingLost,fordSiege,wagonPosition,siegeActive,holdsFord} from './orders.js'
// Allocate each marker once. The viewport and touch mapping both cover
// the full 52 world units, including the space behind the two gates.
export function scoutStrip(container){
 const layer=cls=>{
  const node=container.ownerDocument.createElement('i')
  node.className=cls;container.append(node)
  return node
 }
 const flag=layer('flag'),danger=layer('danger-zone'),clash=layer('clash'),wagon=layer('wagon'),boxes=[],blue=layer('stone blue'),red=layer('stone red'),camera=layer('lens')
 let count=0
 const pct=x=>Math.round(x*10000/52)/100+'%'
 const place=(node,x)=>node.style.left=pct(x+26)
 function marker(u){
  if(u.hp<=0)return
  let node=boxes[count]
  if(!node){
   node=layer('')
   boxes.push(node)
   container.insertBefore(node,camera)
  }
  count++
  const cls=(u.side===1?'friend':'enemy')+(u.type===-1?' keep':u.type===0?' miner':u.ram?' ram':u.boss||u.rushing||u.pavise?' leader':'')
  if(node.className!==cls)node.className=cls
  if(node.hidden)node.hidden=false
  place(node,u.x)
 }
 return (b,{width,focus})=>{
  const x=wagonPosition(b)
  wagon.hidden=x==null||b.time<61
  if(!wagon.hidden){
   place(wagon,x+4.17)
   wagon.className=b.waiting?'wagon stalled':'wagon'
  }
  const siege=siegeActive(b),ford=fordSiege(b)
  flag.hidden=!(ford||siege||b.crossing&&!b.sent)
  flag.className=(siege||ford)?(holdsFord(b)?'flag held':'flag'):crossingLost(b)?'flag lost':'flag'
  const flying=siege&&b.locked===b.nextStone
  const t=1+b.time-b.nextStone
  blue.hidden=!flying||b.nextStone<140
  red.hidden=!flying||b.aimed||!b.duel||b.daily||!(ford||b.nextStone>=180)||b.bases[1].hp<=0
  if(!blue.hidden)place(blue,-18+(b.siegeX+18)*t)
  if(!red.hidden)place(red,18-39*t)
  danger.hidden=!(b.warning>0)
  if(!danger.hidden)place(danger,b.targetX-5)
  const fight=offscreenClash(b,focus,width)
  clash.hidden=fight==null
  if(!clash.hidden)place(clash,fight)
  count=0
  b.bases.forEach(marker)
  for(const u of b.units)if(!b.inside?.(u))marker(u)
  for(let i=count;i<boxes.length;i++)if(!boxes[i].hidden)boxes[i].hidden=true
  place(camera,width>=52?-26:focus-width/2)
  camera.style.width=pct(Math.min(52,width))
  return fight
 }
}

// Map markers use world coordinates. Clamp the camera only after locating
// the tap, and leave continuous drags free of snapping.
export function scoutTarget(t,width,pixels,clash){
 const x=(t-.5)*52,limit=Math.max(0,26-width/2)
 const snap=clash!=null&&Math.abs(x-clash)*pixels/52<=12
 return Math.max(-limit,Math.min(limit,snap?clash:x))
}

// Count recently hit soldiers near each impact. Prefer the larger battle,
// then the latest hit. Don't mark troops merely passing each other.
export function offscreenClash(b,focus,width){
 if(b.result||width>=52)return null
 let best=null,score=0
 for(const u of b.units){
  if(u.hp<=0||!(b.time-u.flash<=1.5)||Math.abs(u.x-focus)<=width/2)continue
  let nearby=0
  for(const v of b.units){
   if(v.hp>0&&b.time-v.flash<=1.5&&Math.abs(u.x-v.x)<=3)nearby++
  }
  if(nearby>score||nearby===score&&u.flash>best.flash){
   best=u;score=nearby
  }
 }
 return best?.x??null
}

// Both bars share one scale even when the enemy keep gains strength in Night Watch.
export function fortPercent({hp,max}){
 return hp<=0?0:hp>=max?100:Math.max(1,Math.floor(hp*100/max))
}
export function fortMeters(row){
 const values=[-1,-1]
 return bases=>{
  let changed=false
  for(let i=0;i<2;i++){
   const value=fortPercent(bases[i])
   if(values[i]===value)continue
   values[i]=value
   row.children[i].style.setProperty('--remaining',value+'%')
   changed=true
  }
  if(changed){
   row.hidden=values[0]===100&&values[1]===100
   row.setAttribute('aria-label','Your keep '+values[0]+'%, enemy keep '+values[1]+'%')
  }
 }
}
