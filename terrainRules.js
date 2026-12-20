// The battle clock drives cues and scenery together, including after a resume.
const dressings=360
const hints={
 6:'Fall back to heal by the mine while bandages last.',
 10:'Coals burn both armies. Hold back until they cool.',
 14:'At the bell, gate archers stop and melee blows hit harder.'
}
export function hint(stage){return hints[stage]||''}
export function init(b){
 b.terrain=b.watch||b.daily||!hint(b.stage)?null:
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
export function step(b,dt){
 if(!b.terrain||b.daily||b.watch||b.result)return
 if(b.stage===6)infirmary(b,dt)
 if(b.stage===10)forge(b,dt)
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
 const x=16.5,z=-3.3,open=bell(b.time)
 for(const side of [-1,1]){
  draw(0,wood,x+side*.69,1.38,z,.15,2.76,.18)
  draw(0,wood,x+side*.48,2.39,z,.11,.73,.11,-side*.73)
  draw(0,iron,x+side*.48,3.05,z,1.22,.13,1.12,-side*.51)
  draw(0,0x746451,x+side*.69,.28,z,.37,.56,.46)
 }
 draw(0,wood,x,2.69,z,1.86,.19,.22)
 const swing=open&&!still?.34*Math.sin(b.time*7):0
 const part=(i,c,d,w,h)=>draw(i,c,x+d*Math.sin(swing),2.62-d*Math.cos(swing),z,w,h,w,swing)
 part(6,iron,.15,.13,.3)
 part(1,brass,.55,.72,.84)
 part(6,brass,.78,.78,.36)
 part(6,open?0xffda73:brass,.98,.95,.1)
 part(1,iron,1.08,.22,.28)
 if(open)light?.(0xfdb449,x,1.78,z,1.9,1.9)
}
export function paint(ctx){
 const {b,focus,width}=ctx
 if(!b.terrain||b.daily||b.watch)return
 const visible=x=>Math.abs(focus-x)<width/2+4
 if(b.stage===6&&visible(-18))shelter(ctx)
 if(b.stage===10&&visible(1))coals(ctx)
 if(b.stage===14&&visible(16.5))belfry(ctx)
}
