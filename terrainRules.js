import {mineOrder,fordSiege,holdsFord,crossingLost,siegeActive} from './orders.js'
import {breakShield,cancel,loose} from './contact.js'
// The battle clock drives cues and scenery together, including after a resume.
const dressings=360
const hints={
 6:'Fall back to heal by the mine while bandages last.',
 10:'Coals burn both armies. Hold back until they cool.',
 12:'Roll logs through raiders at the mine. Two logs per battle.',
 14:'At the bell, gate archers stop and melee blows hit harder.'
}
export function hint(stage){return hints[stage]||''}
export function init(b){
 b.terrain=b.watch||b.daily||!hint(b.stage)||b.stage===12&&b.oath?null:
  b.stage===12?{logs:2,ready:30,rolled:null}:
  b.stage===6?{supply:dressings}:{}
 return b.terrain
}
const patient=u=>u.side===1&&u.type>0&&u.hp>0&&u.hp<u.max&&u.x<=-16
const cue=(b,x,label)=>b.events.push(['terrain',x,0,label])
function infirmary(b,dt){
 const state=b.terrain
 if(b.order!==0||!state.supply)return
 const wounded=b.units.filter(patient)
 if(!wounded.length)return
 if(state.supply===dressings)cue(b,-18,'Surgeon treating the wounded')
 const ration=Math.min(12*dt,state.supply/wounded.length)
 for(const u of wounded){
  const n=Math.min(u.max-u.hp,ration)
  u.hp+=n
  state.supply-=n
 }
 if(state.supply<1e-6){
  state.supply=0
  cue(b,-18,'Bandages spent')
 }
}
// Four seconds of glowing embers precede each three-second discharge.
const phase=t=>(t+8)%30
function forge(b,dt){
 if(b.terrain.cover!=null&&!b.terrain.fired){
  b.terrain.fired=true
  const targets=b.units.filter(u=>u.side<0&&u.hp>0&&u.x<=-11).sort((a,c)=>a.x-c.x).slice(0,4)
  for(const u of targets){
   loose(b,b.bases[0],u,55,true)
   const shot=b.shots.at(-1)
   shot.cover=true
   shot.duration=.44+.02*Math.abs(u.x+16)
  }
  b.events.push(['cover',-16,0,targets.length])
 }
 const p=phase(b.time)
 if(p>=26&&phase(b.time-dt)<26)cue(b,1,'Coals ignite in 4s')
 if(p>=3)return
 if(phase(b.time-dt)>p)b.events.push(['heavy',1,0])
 for(const u of b.units){
  if(u.hp<=0||Math.abs(u.x-1)>2)continue
  u.hp-=22*dt
  if(p%.5<dt){u.flash=b.time;u.force=.28}
 }
}
const bell=t=>(t+10)%36<7
function abbey(b,dt){
 const gate=b.bases[1]
 if(gate.hp<=0)return
 if(bell(b.time)){
  if(!bell(b.time-dt))cue(b,18,'Abbey bell · Gate exposed for 7s')
  gate.arrows=Math.max(gate.arrows,dt+.01)
 }
 // Combat resolves after terrain. Reward only actual melee strikes from
 // the preceding tick, even if the opening has just ended.
 const previous=b.terrain.checked??b.time-dt-1e-8
 for(const u of b.units){
  if(u.side===1&&u.type!==2&&u.hit>=previous&&u.hit<b.time&&u.aimX===gate.x&&bell(u.hit))
   gate.hp-=u.damage*[0,.27,0,.18,.66][u.type]
 }
 b.terrain.checked=b.time
}
// The forge has two iron-bound timbers. Roll from the gate past the
// mine, striking each raider once, even across a checkpoint or a seek.
// The forge ramp slopes far enough to catch an approaching ram. A log
// meets it before the end of the run even at the earliest prompt.
const ramp=-5
export function forgeTarget(b){
 if(b.stage!==12||b.daily||b.watch||b.oath||!b.terrain||b.result)return
 return b.units.find(u=>u.forgeRam&&u.hp>0&&u.x<=ramp)
}
export function flameTime(b){
 return Math.max(0,(b.terrain?.hotUntil||0)-b.time,forgeTarget(b)?.burnLeft||0)
}
export function logTargets(b){
 if(b.stage!==12||b.daily||b.oath||b.watch||!b.terrain?.logs||b.result)return 0
 let n=0
 if(flameTime(b)>0)return 1
 for(const u of b.units)if(u.side<0&&u.hp>0&&u.x<=(u.forgeRam?ramp:-10.5))n++
 return n
}
export function rollLog(b){
 if(!logTargets(b)||b.time<b.terrain.ready)return false
 // Lock in Fire log on release, even if an arrow destroys the ram in transit.
 if(flameTime(b)>0)b.terrain.fireRoll=b.time
 Object.assign(b.terrain,{rolled:b.time,ready:b.time+30,logs:b.terrain.logs-1,hits:0})
 return true
}
const logX=t=>-20+9*t
function ignited(s){return s.rolled!=null&&s.embers===s.rolled}
const rollDuration=s=>ignited(s)?3.4:2
function roll(b,dt){
 const s=b.terrain
 if(s.rolled==null)return
 const age=b.time-s.rolled
 if(s.stopped===s.rolled)return
 const x=logX(Math.min(rollDuration(s),age))
 // Resolve the axle first so the same contact lights the log regardless of troop order.
 const ram=b.units.find(u=>u.forgeRam&&u.hp>0&&(u.burnLeft>0||u.hotRoll===s.rolled)&&u.x<=x+.5&&u.x>=logX(age-dt)-.8)
 if((ram||s.fireRoll===s.rolled)&&!ignited(s)){
  s.embers=s.rolled
  s.scorched=0
  b.mana=18
  b.events.push(['embers',ram?.x??x,ram?.z??0])
 }
 for(const u of b.units){
  if(u.side>0||u.hp<=0||u.logHit===s.rolled||u.x>x+.5||u.x<logX(age-dt)-.8)continue
  u.logHit=s.rolled;s.hits++
  cancel(u)
  if(u.forgeRam){
   u.hp=0
   s.broken=s.rolled;s.breakTime=b.time
   s.axleX=u.x
   b.events.push(['axle',u.x,u.z])
   continue
  }
  if(u.pavise)breakShield(b,u)
  if(ignited(s))s.scorched++
  u.hp-=(u.type===4?48:78)+(ignited(s)?64:0)
  u.flash=b.time;u.force=1
  u.x+=1.35;u.cd=Math.max(u.cd,.97)
  b.events.push(['heavy',u.x,u.z,u.side,u])
 }
 if(age>=rollDuration(s)){
  s.stopped=s.rolled
  if(ignited(s))b.events.push(['scorched',x,0,s.scorched])
  else if(s.broken!==s.rolled)b.events.push(['timber',x,0,s.hits])
 }
}
export function step(b,dt){
 if(!b.terrain||b.daily||b.watch||b.result)return
 if(b.stage===6)infirmary(b,dt)
 if(b.stage===10)forge(b,dt)
 if(b.stage===12)roll(b,dt)
 if(b.stage===14)abbey(b,dt)
}

const wood=0x5b3928,iron=0x352f30,brass=0xc08b43
function shelter({b,draw,t,still}){
 const x=-18.55,z=-3,s=b.terrain.supply/dressings
 for(const side of [-1,1]){
  draw(0,wood,x+side*.78,.8,z,.105,1.6,.105)
  draw(0,0xeee4cd,x+side*.46,1.73,z,1.1,.1,1.2,-side*.47)
  draw(0,0x365364,x+side*.93,1.4,z,.08,.23,1.18)
 }
 draw(0,0x365364,x,1.05,z,.72,.92,.07)
 draw(0,0xffe6a8,x,1.05,z+.05,.14,.62,.045)
 draw(0,0xffe6a8,x,1.1,z+.05,.48,.14,.045)
 draw(0,wood,x,.24,z+.32,1.28,.45,.5)
 draw(0,iron,x,.28,z+.58,1.15,.16,.03)
 if(s>0)draw(5,0xa9efd1,x-.54*(1-s),.28,z+.6,1.08*s,.09,.03)
 if(s>0&&b.order===0)for(const u of b.units){
  if(!patient(u))continue
  const y=2.2+(still?0:.14*Math.sin(t*4+u.x))
  draw(5,0xaeffcd,u.x,y,u.z,.08,.31,.06)
  draw(5,0xaeffcd,u.x,y,u.z,.29,.08,.06)
 }
}
function coals({b,draw,t,still,light}){
 const p=phase(b.time),hot=p<3,warn=p>=26
 const color=hot?0xffba39:warn?0xff6722:0x522d26
 draw(0,iron,1,.038,0,4,.055,6.6)
 for(let i=0;i<9;i++){
  const x=-.8+i*.45
  draw(5,color,x,.073,0,.27,.03,6.5)
  for(const z of [-3.22,3.22])draw(0,0x695343,x,.1,z,.41,.19,.28)
 }
 for(let i=0;i<8;i++)draw(0,iron,1,.103,i*.84-2.94,4,.04,.12)
 if(!hot&&!warn)return
 for(let i=0;i<25;i++){
  const x=-.8+i%9*.45,z=(i*17%25-12)*.25
  const a=still?.5:(1+Math.sin(i*12.3+t*12))*.5
  const h=hot?.25+a*.65:.07+a*.15
  draw(7,i%2?0xff8427:0xffe07d,x,.09+h/2,z,.135,h,.12)
 }
 light?.(0xff7926,1,.3,0,4,hot?2.3:1)
}
function belfry({b,draw,still,light}){
 const mine=b.stage===10
 const x=mine?-16.35:16.5,z=mine?-2.65:-3.3
 const order=mine?mineOrder(b):null
 const open=mine?order===0||order===1:bell(b.time)
 const rise=mine?1.72:0
 const baseDraw=draw
 if(mine)draw=(k,c,a,y,l,...args)=>baseDraw(k,c,a,y+rise,l,...args)
 for(const side of [-1,1]){
  draw(0,wood,x+side*.69,1.38-rise*.5,z,.15,2.76+rise,.18)
  draw(0,wood,x+side*.48,2.39,z,.11,.73,.11,-side*.73)
  draw(0,iron,x+side*.48,3.05,z,1.22,.13,1.12,-side*.51)
  draw(0,0x746451,x+side*.69,.28-rise,z,.37,.56,.46)
 }
 draw(0,wood,x,2.69,z,1.86,.19,.22)
 const swing=open&&!still?.34*Math.sin(b.time*7):0
 const part=(i,c,d,w,h)=>draw(i,c,x+d*Math.sin(swing),2.62-d*Math.cos(swing),z,w,h,w,swing)
 part(6,iron,.15,.13,.3)
 part(1,order===1?0x468acd:brass,.55,.72,.84)
 part(6,brass,.78,.78,.36)
 part(6,order===1?0x56b9ff:open?0xffda73:brass,.98,.95,.1)
 part(1,iron,1.08,.22,.28)
 if(open)light?.(order===1?0x9deaff:0xfdb449,x,1.78+rise,z+.4,1.9,1.9)
}
// An octagonal trunk with two riveted bands. Each facet travels one
// circumference per turn. The blue ranks step over it on the signal.
export function logPosition(b){
 const t=b.terrain?.rolled
 if(b.stage!==12||t==null||b.time-t>=rollDuration(b.terrain)+.32)return null
 return logX(b.time-t)
}
function timber({b,draw,still,light}){
 const age=b.time-(b.terrain.breakTime??b.terrain.broken)
 if(!still&&age>=0&&age<1.38){
  // The shattered axle throws the near wheel clear of the wreck.
  const roll=age*3.1,x=b.terrain.axleX+roll,z=1.94
  const bounce=age<.67?5*age*(.67-age):age<1?3*(age-.67)*(1-age):0
  const y=.48+bounce-Math.max(0,age-1)*1.6
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6-roll/.46
   draw(0,iron,x+.44*Math.cos(a),y+.44*Math.sin(a),z,.09,.26,.12,a)
   if(i<4)draw(0,wood,x,y,z,.82,.08,.08,a*1.5)
  }
  draw(1,brass,x,y,z+.08,.18)
 }
 const x=logPosition(b)
 if(x==null)return
 const split=Math.max(0,(b.time-b.terrain.rolled-rollDuration(b.terrain))/.32)
 if(ignited(b.terrain)){
  for(let i=-5;i<=5;i++){
   const h=(still?.83:.9+.33*Math.sin(b.time*19+i*2.7)+.16*Math.sin(b.time*32+i))*(1-split)
   draw(7,0xe95213,x-.26,.58+h*.38,i*.45,.45,h*1.35,.49,.5)
   draw(7,0xffbf39,x-.14,.54+h*.24,i*.45+.05,.27,h*.85,.35,.39)
   if(!still)draw(1,0xffc143,x-1.6-.61*Math.sin(i*15+b.time*8),h*1.1,i*.43,.08)
  }
  light?.(0xff7722,x,.78,1.5,2.4*(1-split))
 }
 if(still){
  draw(5,0xffdb91,x,.08,0,.2,.08,5)
  return
 }
 const w=1-split,a=-(x+20)/.37
 const y=.38+.044*Math.abs(Math.sin(a*4))-.39*split
 for(let j=0;j<8;j++){
  const theta=a+Math.PI*j/4,c=Math.cos(theta),s=Math.sin(theta)
  const dx=x+c*.34,dy=y+s*.34
  draw(0,[0x74452b,0x9c6135,0x623620][j%3],dx+split*c,dy+split*(1+s),0,.085,.303,5.1*w,theta)
  for(const z of [-2,2]){
   draw(0,iron,dx,dy,z,.13,.34,.23*w,theta)
   draw(1,brass,x+c*.415,y+s*.415,z,.061*w)
  }
  draw(0,j%2?0xa67042:0xc6894a,x+c*.18,y+s*.18,2.56*w,.36,.19,.037,theta)
 }
 draw(0,0x64371c,x,y,2.6*w,.28,.28,.04,a)
 draw(0,0xf6c568,x,y,2.63*w,.21,.066,.03,a)
}
export function paint(ctx){
 const {b,focus,width}=ctx
 if(!b.terrain||b.daily||b.watch)return
 const visible=x=>Math.abs(focus-x)<width/2+4
 if(b.stage===6&&visible(-18))shelter(ctx)
 if(b.stage===12)timber(ctx)
 if(b.stage===10&&b.difficulty&&!b.oath&&visible(-16.35))belfry(ctx)
 if(b.stage===10&&visible(1))coals(ctx)
 if(b.stage===14&&visible(16.5))belfry(ctx)
}

// A second of holding the crossing earns a quarter of the pennant.
// Use the battle clock so replay, pause and reduced motion agree.
export function roadFlag({b,t,still,draw}){
 const ford=fordSiege(b)||siegeActive(b)
 if(!b.crossing&&!ford)return
 const held=ford?holdsFord(b):b.captured
 const lost=!held&&!ford&&(b.sent||crossingLost(b))
 const blue=0x275fbe,neutral=0xf5c15b
 const color=held?blue:lost?0xa82d2a:neutral
 const fill=held?1:lost||ford?0:Math.min(1,b.control/4)
 draw(0,0x56391c,0,1.88,-3.3,.09,3.8,.09)
 draw(1,0xe7be70,0,3.82,-3.3,.18,.26,.18)
 for(let j=0;j<12;j++){
  const phase=t*4-j*.51
  const fold=still?0:(.014+.009*j)*Math.sin(phase)
  const x=.104+j*.137,y=3.22+fold,z=-3.3+(still?0:.092*Math.cos(phase))
  const height=.91-.015*j-.09*Math.max(0,j-7)
  const cloth=j+1<=12*fill?blue:color
  draw(0,cloth,x,y,z,.144,height,.08)
  if(held&&j<9)draw(0,0xffdc81,x,y,z+.055,.144,j===2||j===3?height:.145,.035)
  if(lost&&j<7)for(const d of [-1,1])draw(0,0xffede0,x,y+d*(j-3)*.094,z+.055,.144,.139,.035)
 }
 if(!lost)for(let j=-4;j<=4;j++)draw(5,j+5<=fill*9?0x83baff:color,0,.052,j*.66,.077,.034,.42)
}
