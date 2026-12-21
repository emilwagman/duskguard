// Provincial alliances depend on the road already travelled in this
// campaign. Even a completed save cannot bring a rival into their own past.
export const allies=[
 {name:'Edric',place:'Windmill Hill',skill:'Quick draw',uses:3,
  story:'The mill feeds the widows of the west. Edric sends his best fletchers to your camp.',
  tip:'Hit with Long shot to use your next skill 3 seconds sooner.'},
 {name:'Maud',place:'North Pass',skill:'Field dressings',uses:3,
  story:'The last sleigh made it over the pass. Maud’s surgeons stayed behind to march with you.',
  tip:'A timed melee parry restores up to 40 health to the fighter who blocked.'},
 {name:'Rolf',place:'Tidehaven',skill:'Convoy pay',uses:2,
  story:'Rolf’s ships carry grain upriver. The crews pay the soldiers who guard them.',
  tip:'Block an enemy volley with Hold to earn 45 gold.'},
 {name:'Oswin',place:'Black Forge',skill:'Iron wedges',uses:2,
  story:'With the wagon rims finished, Oswin fits the knights with tools to split the royal gates.',
  tip:'Drag Crush onto a gate. A Knight’s charge deals 90 extra gate damage.'}
]
export function available(id,cleared){
 return Number.isInteger(id)&&id>=0&&id<allies.length&&cleared>=(id+1)*3
}
export function enlist(b,id,cleared){
 b.ally=null
 if(b.oath||b.daily||b.watch||!available(id,Math.min(cleared,b.stage-1)))return
 b.ally={id,left:allies[id].uses}
}
export function assist(b,kind,target){
 const aid=b.ally
 if(!aid?.left||b.oath||b.daily||b.watch)return
 let message
 if(aid.id===0&&kind==='bow'&&b.skillReady>b.time){
  b.skillReady=Math.max(b.time,b.skillReady-3)
  message='Long shot · Skill 3s sooner'
 }else if(aid.id===1&&kind==='parry'&&target.hp>0&&target.hp<target.max){
  const n=Math.min(40,target.max-target.hp)
  target.hp+=n
  message='Parry · +'+Math.round(n)+' health'
 }else if(aid.id===2&&kind==='guard'){
  b.gold+=45;b.earned+=45
  message='Volley blocked · +45 gold'
 }else if(aid.id===3&&kind==='charge'&&target.type===-1&&target.hp>0){
  target.hp-=90
  message='Charge · 90 extra gate damage'
 }else return
 aid.left--
 b.events.push(['ally',target.x,target.z,allies[aid.id].name+' · '+message])
}
