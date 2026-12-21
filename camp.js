import {liveries,embroider} from './heraldry.js'
import {stages,roster,minerLoad,outfitted} from './battle.js'
const {cos,sin,PI}=Math
// Use the very same progression and kit as the next campaign battle.
// These poses are independent of any suspended battle or saved checkpoint.
export function campsite(cleared,arms,perks,lamp=false,feather=false){
 const stage=Math.min(stages.length,cleared+1)
 const count=stages[stage-1][2]
 const units=[]
 const ranks=[[1,0],[2,1,0],[3,2,1,0],[4,3,2,1,0]][count-2]
 for(const [i,type] of ranks.entries()){
  const x=[0,-1.56,-2.97,-4.32,-5.47][i]
  const z=[.45,-.75,-.16,-1.42,-.45][i]
  units.push({x,z,side:1,type,hp:1,max:1,range:roster[type][4],cd:0,walk:0})
 }
 return {units,bases:[],stage,level:1,order:1,time:0,arms,perks:[...perks],camp:true,lamp,feather}
}
export function campFrame(b,ratio){
 const portrait=ratio<=1
 const spread=b.units.length-2
 const h=portrait?Math.max(11.1+spread*.47,(6+spread*1.22)/ratio):Math.max(6.34+.23*spread,(10.65+spread*2.83)/ratio)
 const w=h*ratio
 const x=portrait?-.39-spread*.61:-(w*.25+.56+spread*.64)
 return {width:w,height:h,x,y:h*(portrait?-.074:.235),portrait}
}
export function campProps({draw,light,b,t}){
 const arms=liveries[b.arms]
 const oak=0x5d3823,iron=0x29232a
 // A sewn standard. The hem waves further from the staff.
 const pole=-.98,drop=Math.max(0,.44-.22*(b.units.length-2))
 draw(6,oak,pole,1.98-drop/2,-1.91,.083,3.98-drop,.083)
 draw(6,arms.metal,pole,3.89-drop,-1.91,.106,.23,.106)
 draw(3,arms.metal,pole,4.118-drop,-1.91,.186,.39,.17)
 const flap=.04*sin(2*t)
 for(let j=0;j<43;j++){
  const p=j/42,x=pole-.07-p*1.88
  const wave=sin(p*7.7-t*2.8)
  const y=3.22-drop+flap-.084*p+.07*p*wave,z=-1.91+.086*p*cos(p*7.7-t*2.8)
  const h=1.069-.46*Math.max(0,(p-.71)/.29)
  draw(0,wave>.19?arms.silk:arms.coat,x,y,z,.05,h,.053)
  for(const a of [-1,1])draw(0,arms.metal,x,y+a*h*.46,z+.034,.05,.045,.032)
 }
 embroider(draw,arms,pole-.69,3.19-drop+flap,-1.774,.555)
 // Nell hangs her pit lamp on the standard after the rescue.
 if(b.lamp){
  const x=pole+.48,y=2.66-drop+.035*sin(t*2.7),z=-1.85
  draw(0,oak,pole+.23,3.21-drop,z,.71,.075,.09)
  draw(6,iron,x,2.998-drop,z,.036,.405,.036)
  draw(5,0xffdb76,x,y,z,.265,.352,.24)
  draw(2,iron,x,y+.235,z,.444,.19,.4)
  draw(0,iron,x,y-.201,z,.35,.066,.3)
  for(const s of [-1,1])draw(0,iron,x+s*.134,y,z+.12,.038,.372,.03)
  light(0xff982f,x,y,z+.29,1.65+.08*sin(t*7))
  light(0xffdf8e,x,y,z+.31,.74)
 }
 // Stone-ringed fire, split logs and rising sparks.
 const fire=1.21
 for(let j=0;j<12;j++){
  const a=j*PI/6
  draw(1,j%2?0x4c4340:0x635346,fire+.57*cos(a),.088,1.16+.44*sin(a),.29,.194,.232,a)
 }
 for(const s of [-1,1])draw(6,oak,fire,.2,1.19+s*.123,.16,.96,.16,PI/2+s*.28)
 for(let j=0;j<9;j++){
  const q=(j*.39+t*(1.17+.09*j))%1
  const a=j*2.41
  const r=.325*(1-q)
  draw(7,j%2?0xff8222:0xffe68c,fire+.235*cos(a)+q*q*.17,.26+.66*q,1.18+.19*sin(a),r,.6*(1-q)+.08,r,-q*.4)
  draw(7,0xffbb60,fire+.36*sin(a+t)+q*.42,.47+q*1.6,1.16+.38*cos(a),.024*(1-q),.073*(1-q),.021,-.51)
 }
 light(0xff6a21,fire,.49,1.54,2.38+.12*sin(12*t),1.87)
 light(0xffcb70,fire,.28,1.62,1.07,.62)
 for(let j=0;j<150;j++){
  const x=-9+j*.085,z=2.83+.28*cos(j*61)
  const h=.125+.154*(1+sin(j*4.11))
  draw(2,j%3?0x463d27:0x806130,x,h*.32,z,.134,h,.117,.24*sin(t*1.9+x)+.54*cos(j))
 }
}

// The map shows the next recruit, a local ally or the threat named in the
// briefing. No combat objects are borrowed from a suspended battle.
export function fieldPortrait(stage,arms,perks,story=false){
 const type=story&&[4,11].includes(stage)?3:[0,2,1,3,4,0,2,4,4,2,0,4,3,3,4,4][stage]
 const side=stage>=14||!story&&[4,11].includes(stage)?-1:1
 const b=portrait(stage,arms,perks,type,side)
 const hero=b.units[0]
 if(stage===2)hero.caller=true
 if(stage===5)hero.nell=true
 if(stage===11&&!story)hero.ram=true
 return b
}
export function raidPortrait({stage,perks},arms){
 // A daily can feature a different company from its campaign mission.
 const role={4:3,5:2,6:2,7:0,8:1,9:4,10:1,11:4,12:3,13:3,14:4,15:4}[stage]
 const b=portrait(stage,arms,perks,role,[8,10,11,15].includes(stage)?-1:1)
 if(stage===8)b.units[0].boss=true
 if(stage===7)b.units[0].load=true
 return b
}
function portrait(stage,arms,perks,type,side){
 const hero={type,side,x:0,z:0,hp:1,max:1,range:roster[type][4],cd:0,walk:0}
 if(stage===15)hero.marshal=hero.boss=true
 return {units:[hero],bases:[],stage,level:Math.ceil(stage/3),order:1,time:0,arms,perks:[...perks],camp:true}
}
export function portraitPose(b,time){
 const u=b.units[0],phase=time%5
 b.time=time
 if(u.caller)u.callAt=time-phase+1
 if(u.nell)u.saluteAt=time-phase+1
 if(u.ram||u.type===3||u.type===4){
  const start=time-phase+1
  const end=start+(u.ram?1.15:u.type===3?.48:1.04)
  u.windAt=start
  u.impactAt=time>=start&&time<end?end:null
  u.hit=time>=end?end:undefined
  u.overhead=!!u.impactAt&&u.type===4&&!u.ram
 }
 if(u.type===2){
  u.aimX=5
  u.windAt=time-phase+.55
  u.impactAt=u.windAt+1.23
  u.hit=phase>=1.78?u.impactAt:undefined
 }
}

// Compare like with like. Both portraits use the same province, livery,
// stance and other equipment. A capped track compares base to equipped.
export const equipment=[
 ['Deep veins','Steel pick','Brass fittings','Pit lamp'],
 ['Tempered armor','Shoulder plates','Steel collars','Gilt trim'],
 ['Keen edges','Honed steel','Bound grips','Masterwork']
]
export function fitting(cleared,arms,perks,track,type){
 const stage=Math.min(15,cleared+1),limit=stages[stage-1][2]
 if(!track)type=0
 else if(!Number.isInteger(type)||type<1||type>=limit)type=1
 const rank=perks[track],full=rank===3
 const pair=[full?0:rank,full?rank:rank+1].map(n=>{
  const kit=[...perks]
  kit[track]=n
  const scene=portrait(stage,arms,kit,type,1)
  scene.fitting=true
  const u=scene.units[0]
  u.marshal=u.boss=false
  if(type===2)portraitPose(scene,1.52)
  const amount=track===0?minerLoad(1,n):outfitted(roster[type][track===1?2:3],n)
  return {scene,rank:n,name:n?equipment[track][n]:'Base gear',value:Math.round(amount*100)/100}
 })
 return {type,limit,full,pair}
}

// An upgrade is quoted against one rank. Check it again before spending.
export function forgePoints({cleared,perks}){
 return Math.floor(cleared/3)-perks.reduce((total,n)=>total+n,0)
}
export function equipRank(save,track,rank){
 if(!Number.isInteger(track)||track<0||track>2||rank!==save.perks[track]||rank>=3||forgePoints(save)<1)return false
 save.perks=save.perks.map((v,i)=>v+Number(i===track))
 return true
}
