import {init as initTerrain,step as stepTerrain,rollLog,forgeTarget} from './terrainRules.js'
import {breakShield,impact,secondTarget,openThrust,thrustTarget,advanceCharge,commitAim,loose,flight,attack,cancel} from './contact.js'
export {equipWoodsman} from './orders.js'
import {mineOrder,hitBeacon,missionBrief,encounter,command,siegeStep,equipWoodsman,passEscort,winterEscort} from './orders.js'
export const roster=[['Miner',60,65,0,0,1],['Swordsman',75,110,24,1.35,.85],['Archer',120,65,22,7,1.35],['Spearman',165,285,34,1.8,1.6],['Knight',345,510,75,2.4,2]]
const trainingTime=i=>1.55+i*.48
export const minerLoad=(index,rank)=>[0,34,28,17,9][index]+rank*1.5
// Miners are paid in roster order. Include queued workers when quoting
// the next slot, but only fielded workers when reporting current yields.
export function mineReport(b){
 const queued=b.queue.filter(q=>q.i===0).length
 const crew=b.miners(),loads=Array.from({length:crew-queued},(_,i)=>minerLoad(i+1,b.perks[0]))
 const next=b.oreLeft&&crew<b.minerCap?minerLoad(crew+1,b.perks[0]):0
 return {loads,queued,next,payback:next?Math.ceil(roster[0][1]/next):null}
}
export const outfitted=(base,rank)=>base*(1+rank*.04)
export const volleyRadius=5.25
// A quick tap covers the densest group. If groups tie, protect home.
export function volleyCenter(units){
 const xs=units.filter(u=>u.side<0&&u.hp>0).map(u=>u.x).sort((a,b)=>a-b)
 let best=0,center=null
 for(let left=0,right=0;right<xs.length;right++){
  while(xs[right]-xs[left]>volleyRadius*2)left++
  if(right-left+1>best){
   center=(xs[left]+xs[right])/2
   best=right-left+1
  }
 }
 return center
}
export function fireReady(b){
 return b.stage>=11&&!(b.defend&&!b.difficulty)&&!b.result&&!b.watch&&!b.daily&&!b.oath&&!!b.bases?.[1]&&!b.bases[1].pitchSpent
}
// Do not suggest waiting if the ram will pass the safe release point
// before Volley recharges. A ram advances 1.45 road units per second.
export function burnWindow(b){
 if(b.selected||b.barrage||!fireReady(b))return
 if(b.stage===11&&b.duel){
  return b.units.find(u=>u.ram&&u.hp>56&&!u.released)
 }
 if(b.stage!==12||!b.terrain?.logs||b.time<b.terrain.ready)return
 const ram=forgeTarget(b)
 const wait=Math.max(0,18-b.mana)
 if(ram&&ram.x>-14+1.45*wait&&ram.hp>56)return ram
}
export function fireTarget(b,x){
 if(!fireReady(b)||!Number.isFinite(x))return
 const ram=b.units.find(u=>u.ram&&u.side<0&&u.hp>0&&Math.abs(u.x-x)<=2.5)
 if(ram)return ram
 const gate=b.bases[1]
 if(!b.defend&&gate.hp>0&&Math.abs(gate.x-x)<=2.5)return gate
}
function burn(u,dt){
 if(!u.burnLeft||u.hp<=0)return
 u.hp-=(u.ram?90:20)*Math.min(u.burnLeft,dt)
 u.burnLeft=Math.max(0,u.burnLeft-dt)
}
export function troopName(u){
 return u?.gateGuard?'Gate guard':u?.warden?'Mine guard':u?.abbeyKnight?'Abbey Knight':u?.lookout?'Lookout':u?.pavise?'Tower shield':u?.caller?'Will · Swordsman':u?.ram?'Battering ram':u?.boss?'Commander':u?.woodsman?'Woodsman':u?.type===-1?'Gate':roster[u?.type]?.[0]
}
// Name, briefing, unlocked roster size, wave composition, interval, enemy power
export const stages=[
 ['Westford','Build a mining crew and train Swordsmen. Gather a company before storming the red gate.',2,'111',7,.64],
 ['Stonebridge','Use Long shot to save Will. His horn calls a second Archer.',3,'1112',6,.70],
 ['Windmill Hill','Hold at the horn to stop a Woodsman raid. Watch for reserves at half gate health.',3,'1211',5.9,.72],
 ['Pine Ridge','Hold at the horn to stop a counterattack. Push two troops past the flag for 4s.',4,'2121',6.2,.73],
 ['Frostwatch','Hold for 95 seconds while the villagers escape, or take the enemy gate first.',4,'21131',4.6,.76],
 ['North Pass','Tap Volley for a group or drag to aim. Lead moving troops. Your garrison fires every 18 seconds on command.',4,'1132',5.6,.77],
 ['Salt Road','Break their spear line with Swordsmen. Cross the flag to cut off reinforcements.',4,'3113',5.7,.78],
 ['Cape Guard','Knights hammer down gates. Support them with bowmen against enemy spears.',5,'2312',5.2,.82],
 ['Tidehaven','Capture the port within 155 seconds. Keep your siege force moving.',5,'31212',5.1,.82],
 ['Ash Ridge','A raiding party is headed for your mine. Recruit a guard early.',5,'11132',4.4,.85],
 ['Iron Hill','Break the ram with Knights. Hold the flag to stop a second ram.',5,'4112',5.6,.85],
 ['Black Forge','Hold for 145 seconds or take the forge. Screen archers with spears before saving for knights.',5,'32114',4.8,.87],
 ['Kingsford','Keep two fighters across the ford to turn the trebuchet on the enemy gate.',5,'32214',5.55,.88],
 ['Abbey Road','Cut off the armoured patrol at the flag. The city watch rallies at half gate health.',5,'431212',5.4,.89],
 ['The Last Keep','Train a guard before your fourth miner. Defeat Marshal Aldren and take the royal gate.',5,'431212',5.55,.89]
]
// The garrison sees only living troops already on the road. Forecast and
// muster use the same count, so adding support can cancel a threatened rush.
function swordReserve(b){
 if(b.stage<4||b.watch||b.oath||b.daily||!b.difficulty)return 0
 let spears=0,support=0,enemies=0
 for(const u of b.units){
  if(u.hp<=0)continue
  if(u.side<0){if(u.type)enemies++}
  else if(u.type===3)spears++
  else if(u.type)support++
 }
 if(spears<3||spears*2<support*3)return 0
 const size=b.stage<=5?2:b.stage<=7?4:b.stage===10?4:6
 // Leave room for the regular recruit and keep the normal army cap.
 return Math.max(0,Math.min(size,16-enemies))
}
export function battle(stage,perks=[0,0,0],difficulty=1,watch=false,oath=false,initialSeed){
 const [name,brief,limit,deck,interval,strength]=stages[stage-1]
 const level=Math.ceil(stage/3),power=strength*[.80,1,1.095][difficulty]*(watch?1:stage===1?1.32:stage<=3?1.015:stage<8?1.04:.99)
 let b={perks,veins:3,watch,round:0,breaches:0,difficulty,events:[],clock:stage===5?95:stage===9?155:stage===12?145:0,defend:stage===5||stage===12,stage,level,name,brief:missionBrief(stage,brief,!difficulty||oath),limit,time:0,gold:220,order:1,units:[],shots:[],queue:[],mana:0,wave:stage===10?1:6,result:0,losses:0,kills:0,earned:0,selected:null}

 // Count loads at extraction, never at delivery. A killed carrier loses the ore.
 b.homeLoads=stage===1&&!watch?16:56
 b.roadLoads=stage===1&&!watch?48:104
 b.extracted=0
 Object.defineProperties(b,{
  mineX:{get:()=>b.extracted<b.homeLoads?-16:-13.6},
  oreLeft:{get:()=>b.homeLoads+b.roadLoads-b.extracted},
  seamLeft:{get:()=>b.extracted<b.homeLoads?b.homeLoads-b.extracted:b.oreLeft}
 })
 function extract(u){
  b.extracted++
  u.load=true
  if(!b.oreLeft){
   for(const q of b.queue)if(!q.i)b.gold+=roster[0][1]
   b.queue=b.queue.filter(q=>q.i)
   b.events.push(['spent',u.x,u.z])
  }else if(b.extracted===b.homeLoads)b.events.push(['outcrop',u.x,u.z])
 }
 if(watch){
 b.name='Night Watch'
 b.brief='Defend the gate. Every fourth wave brings a captain. Breach the enemy gate for repairs and gold.'
 b.wave=10
 }
 Object.assign(b,{oath:oath&&!watch,line:null,blocks:0,sent:false,muster:[0,0,45,56,61,72][level],salvo:stage===2?18:32,warning:0,targetX:0})
 b.duel=stage>=2&&!watch&&!b.defend&&!b.clock&&!b.oath&&difficulty>0
 if(stage===3&&b.duel)b.brief='At the horn, Hold until the arrows land. An exposed hit brings a Woodsman and a faster volley. Block to reset.'
 if(stage===4&&b.duel)b.brief='Train a spearman to stop the knight.'
 // Separate the crossing signal from the first gate horn.
 if(stage===7&&b.duel)b.muster=58
 if(stage===8&&b.duel)b.brief='Tap Hold. Save ◆ 345 for a Knight, then drag Crush into the back row. Volley can also hit the group.'
 if(stage===11&&b.duel)b.brief='Tap Burn ram or lead a Knight to intercept. Two hits free a Woodsman. Cross with two to stop the second ram.'
 if(stage===13&&b.duel)b.brief='At 1:00 their trebuchet fires every 20s. Keep two fighters across the ford to stop it.'
 Object.assign(b,{engine:!watch&&!b.defend&&stage>=2,nextStone:140,locked:0,siegeHit:null,aimed:false,siegeX:21})
 b.control=0;b.captured=false;b.crossing=!watch&&[4,7,11,14].includes(stage)
 initTerrain(b)
 if(winterEscort(b))b.brief='Advance or use Long shot to stop the horn. Keep two guards alive as the wagon passes the mine.'
 b.rollLog=()=>rollLog(b)
 b.passReady=0;b.skillReady=0;b.guardUntil=0;b.guardReady=0;b.parries=0
 b.regroup=false
 b.rallyPoint=x=>{
  if(b.result||!Number.isFinite(x))return null
  let front=-Infinity
  for(const u of b.units)if(u.side===1&&u.type&&u.hp>0&&u!==b.selected)front=Math.max(front,u.x)
  if(!Number.isFinite(front))return null
  return Math.max(-16,Math.min(18,Math.max(-12,front),x))
 }
 b.regroupAt=x=>{
  const line=b.rallyPoint(x)
  if(line==null)return false
  b.command(1)
  b.line=line
  b.regroup=true
  return true
 }
 b.command=order=>{
  if(!b.result&&order!==1)b.regroup=false
  if(order===1&&b.order!==1&&b.time>=b.guardReady&&!b.result){
   b.guardUntil=b.time+.9;b.guardReady=b.time+6
  }
  command(b,order)
 }
 b.cap=b.oath&&level===2?11:20
 b.minerCap=b.oath&&level===1?1:4
 b.banned=i=>b.oath&&(level===3&&i===2||level===4&&i===4)
 let seed=initialSeed??Math.max(1,Math.floor(Math.random()*2147483647))
 const roll=()=>{const v=seed/2147483647;seed=seed*16807%2147483647;return v}
 let rally=false,serial=0,wave=0,rank=0
 b.flankSize=()=>wave%2===1?swordReserve(b):0
 // At the bridge and mill the sixth wave can bring two extra defenders.
 // Give a full wave to react. A casualty at muster cannot summon a patrol.
 const earlyPatrol=()=>b.duel&&!b.daily&&(stage===2||stage===3)
 // North Pass and Salt Road scouts report an unsupported line. The first
 // recruit in training is committed, so it counts before it walks out.
 function missingEscort(){
  let swords=false,bows=false,enemies=0
  for(const u of b.units){
   if(u.hp<=0)continue
   if(u.side<0){if(u.type)enemies++}
   else if(u.type===1)swords=true
   else if(u.type===2)bows=true
  }
  if(swords===bows||enemies>14)return 0
  const missing=swords?2:1
  return b.queue[0]?.i===missing?0:missing
 }
 function scoutLine(){
  if(earlyPatrol())return wave%6===5?missingEscort():0
  if(!b.duel||b.daily||(stage!==6&&stage!==7)||wave<7||wave%2!==1)return 0
  let bows=0,blades=0,red=0
  for(const u of b.units){
   if(u.hp<=0)continue
   if(u.side<0)red++
   else if(u.type===2)bows++
   else if(u.type===1)blades++
   else if(u.type)return 0
  }
  if(red>=16)return 0
  const support=blades>=3&&!bows?2:bows>=3&&!blades?1:0
  const training=b.queue[0]?.i
  if(support===1&&wave%8!==7)return 0
  return training===support||training===3?0:support
 }
 // Never send a patrol without first giving the player a full wave
 // to answer. The keep holds the report across saves and replay seeks.
 // At Cape Guard an isolated company of bows gives the garrison a
 // single chance to sortie. A melee recruit in training counts as cover.
 function exposedBows(minimum=3){
  if(b.queue.some((q,i)=>(stage===8||i===0)&&q.i&&q.i!==2))return false
  let bows=0
  for(const u of b.units)if(u.side===1&&u.hp>0&&u.type){
   if(u.type!==2)return false
   bows++
  }
  return bows>=minimum
 }
 // On the coastal road the garrison can spare one tower shield.
 // Store the deadline on the gate so continuing a save preserves the warning.
 b.shieldWarning=()=>Math.max(0,(b.bases[1].shieldAt||0)-b.time)
 // The final provinces recognise a spear screen. A sword or knight
 // in the line or first in training deters the shield patrol.
 function needsShield(){
  if(stage<=10)return exposedBows(4)
  if(b.queue[0]?.i===1||b.queue[0]?.i===4)return false
  let bows=0,spears=0
  for(const u of b.units){
   if(u.side!==1||u.hp<=0||!u.type)continue
   if(u.type===2)bows++
   else if(u.type===3)spears++
   else return false
  }
  return bows>=3&&bows>spears
 }
 function shieldPatrol(){
  if((stage!==9&&stage!==10&&(stage<12||stage>14))||!difficulty||watch||oath||b.daily)return
  const gate=b.bases[1]
  if(gate.hp<=0||gate.shieldAt===0||b.time<(stage===12?65:46))return
  if(gate.shieldAt==null){
   if(b.time<=(stage===12?87:78)&&needsShield()){
    gate.shieldAt=b.time+9
    b.events.push(['shieldScout',gate.x,0])
   }
   return
  }
  if(!needsShield()){
   gate.shieldAt=0
   b.events.push(['withdraw',gate.x,0])
  }else if(!b.shieldWarning()){
   gate.shieldAt=0
   if(b.units.filter(u=>u.side<0&&u.type).length<17){
    add(-1,3).pavise=true
    b.events.push(['wall',gate.x,0])
   }
  }
 }
 b.capeRisk=()=>!!b.bases[1].capeScout&&exposedBows()
 b.patrolCounter=()=>b.bases[1].scoutReport||0
 b.patrolTime=()=>b.bases[1].patrolLeft??b.wave
 b.checkpoint=()=>({version:2,watch,daily:b.daily,oath:b.oath,seed,stage,perks,difficulty,rally,serial,wave,rank,
  state:{extracted:b.extracted,wagonWait:b.wagonWait,waiting:b.waiting,barrage:b.barrage,regroup:b.regroup,veins:b.veins,ally:b.ally?{...b.ally}:null,passReady:b.passReady,skillReady:b.skillReady,terrain:b.terrain&&{...b.terrain},guardUntil:b.guardUntil,guardReady:b.guardReady,parries:b.parries,
   shots:b.shots.filter(a=>a.to.hp>0).map(a=>({...a,to:a.to.type===-1?(a.to.side===1?-1:-2):b.units.indexOf(a.to)})),control:b.control,captured:b.captured,nextStone:b.nextStone,locked:b.locked,siegeHit:b.siegeHit,aimed:b.aimed,siegeX:b.siegeX,line:b.line,blocks:b.blocks,sent:b.sent,salvo:b.salvo,warning:b.warning,targetX:b.targetX,round:b.round,breaches:b.breaches,time:b.time,units:b.units,order:b.order,gold:b.gold,queue:b.queue,losses:b.losses,kills:b.kills,earned:b.earned,mana:b.mana,wave:b.wave,bases:b.bases},
  marked:b.marked===b.bases[1]?-2:b.units.indexOf(b.marked),selected:b.units.indexOf(b.selected)})
 b.restore=data=>{
  const saved=data.state
  if(data.version!==2||stage!==data.stage||saved.units.length>44||saved.bases.length!==2||!Number.isFinite(saved.time))throw Error('Invalid battle')
  if(winterEscort(b)){
   b.wagonWait=saved.wagonWait
   b.waiting=saved.waiting
   b.clock=95+(b.wagonWait||0)
  }
  b.extracted=Number.isInteger(saved.extracted)?Math.max(0,Math.min(b.homeLoads+b.roadLoads,saved.extracted)):0
  b.barrage=saved.barrage
  b.regroup=saved.regroup===true&&saved.order===1&&Number.isFinite(saved.line)
  seed=data.seed;rally=data.rally;serial=data.serial;wave=data.wave;rank=data.rank
  for(const field of ['round','breaches','time','units','order','gold','queue','losses','kills','earned','mana','wave','bases'])b[field]=saved[field]
  // Westford saves before r174 stored only whether payment was made.
  if(stage===1&&b.bases[1].paid===true)b.bases[1].paid=wave===0?2:1
  for(const key of ["veins","passReady","guardUntil","guardReady","parries","control","captured","nextStone","locked","siegeHit","aimed","siegeX","line","blocks","sent","salvo","warning","targetX"])if(key in saved)b[key]=saved[key]
  if(b.terrain&&saved.terrain)Object.assign(b.terrain,saved.terrain)
  if(!saved.nextStone)b.nextStone=Math.max(140,20*(1+Math.floor(b.time/20)))
  b.shots=(saved.shots||[]).map(a=>({...a,to:a.to<0?b.bases[-1-a.to]:b.units[a.to]})).filter(a=>a.to)
  b.ally=saved.ally?{...saved.ally}:null
  b.skillReady=saved.skillReady??b.time+Math.max(0,...b.units.map(u=>u.special||0))
  b.selected=b.units[data.selected]||null
  const mark=data.marked===-2?b.bases[1]:b.units[data.marked]
  b.marked=b.selected&&mark?.side===-1&&mark.hp>0?mark:null
 }
 function add(side,type,x,gateGuard=false){
 const [,,hp,damage,range,delay]=roster[type],factor=side===1?1:power
 const max=side===1?outfitted(hp,perks[1]):hp*factor
 const u={side,type,x:x??-side*20,z:((serial++*7)%11-5)*.32,hp:max,max,damage:side===1?outfitted(damage,perks[2]):damage*factor,range,delay,cd:0,walk:0}
 // The reserve at Westford has the same base health as a blue swordsman.
 if(gateGuard){
   u.gateGuard=true;u.hp=u.max=Math.max(max,hp)
 }
 if((stage===1||earlyPatrol())&&b.time>0&&Math.abs(u.x)>=19.5){
  const gate=b.bases[side===1?0:1]
  gate.openedAt=b.time
  if(stage===1&&side<0)u.exitGateAt=b.time
 }
 b.units.push(u);return u}
 b.bases=[1,-1].map(side=>{const max=side===1?1000:1550+stage*115;return {side,x:-21*side,z:0,hp:max,max,arrows:1.75,type:-1}})
 add(1,0,-16);add(1,1,-13);if(stage>1&&!b.banned(2))add(1,2,-15);else if(b.banned(2))add(1,1,-15);add(-1,1,16)
 const rearGuard=add(-1,stage===10||stage===1||stage===2&&!watch&&!oath?1:2,18)
 // Stagger the road patrol behind the opening duel. Leave the first
 // swordsman on his original march and give the second a short watch.
 if(stage===2&&!watch&&!oath&&difficulty===1)rearGuard.marchAt=3
 if(stage===2&&!watch&&!oath){
  b.bases[1].signal=true
  b.units.find(u=>u.type===1&&u.side===1).caller=true
  // A forward patrol puts the first live Long shot within reach.
  add(-1,1,-9.5).bridgeGuard=true
  add(-1,2,-6.7).outrider=true
  b.brief='Tap your blue archer.'
 }
 if(stage===10||stage===13)add(-1,1,stage===10?7:10)
 if(stage===10&&difficulty>0&&!watch&&!oath){
  // Keep the normal recruit lanes intact. The extra raider marches in the centre.
  b.units.push({...b.units.at(-1),x:14,z:0,raider:true})
  b.brief="Four swordsmen are marching on the mine. Train an Archer or Spearman before expanding."
 }
 if(stage===15&&!watch)add(-1,1,16)
 if(stage<=3&&!watch&&!oath){
  const red=b.bases[1]
  if(stage>1&&difficulty){
   red.post=true
   add(-1,2,17.87).warden=true
  }
  red.purse=stage===1?70:difficulty?620:220
  red.loads=0
  red.mineX=16
  const count=stage===1?1:3
  for(let i=0;i<count;i++){
   const worker=add(-1,0,16+1.35*i)
   worker.hp=worker.max=roster[0][2]
   worker.z=0;worker.cd=.46+i*1.6
  }
 }
 const patrolPrice=roster[1][1]+roster[2][1]
 function clearReport(gate,refund){
  if(refund&&gate.reserved)gate.purse+=gate.reserved
  delete gate.reserved
  delete gate.scoutReport
  delete gate.patrolLeft
 }
 // Preview the deck without consuming its random draw. A paid order
 // keeps its original unit even if the opposing line changes later.
 function recruitment(){
  const gate=b.bases[1]
  if(gate.paid)return gate.paid
  if(stage===1)return wave===0?2:1
  const start=wave%deck.length===0?Math.floor(seed/2147483647*deck.length):rank
  if(wave%2){
   let swords=0,bows=0
   for(const u of b.units)if(u.side===1&&u.hp>0){
    if(u.type===1)swords++
    if(u.type===2)bows++
   }
   if(swords>=3&&swords>2*bows)return 2
   if(bows>=3&&bows>swords)return 3
  }
  return +deck[(wave+start)%deck.length]
 }
 const axeDue=()=>stage>1&&stage<=3&&difficulty>0&&(wave+1)%(stage===2?7:6)===2
 const orderPrice=type=>roster[type][1]+(axeDue()?roster[1][1]:0)
 b.redRecruit=()=>{
  const gate=b.bases[1]
  if(gate?.purse==null||gate.empty||gate.finished||b.daily||b.result)return
  const type=recruitment(),price=orderPrice(type)
  return {type,price,axe:axeDue(),gold:Math.floor(gate.purse),training:gate.paid?b.wave:0,waiting:!gate.paid&&b.wave<=trainingTime(type)}
 }
 b.count=()=>b.units.filter(u=>u.side===1).length+b.queue.length
 // A distant retreat still allows work. Once raiders approach, the keep
 // stands between sheltered workers and the nearest attacker.
 b.sheltering=()=>b.order===0&&b.units.some(v=>v.side<0&&v.hp>0&&v.x<=-3)
 // At this depth the worker has crossed the threshold, including
 // when the order changes before he has walked out again.
 b.inside=u=>u.type===0&&!u.nell&&u.hp>0&&!u.load&&(u.side===1||u.sheltered===true)&&u.x*u.side<=-21.62
 b.miners=()=>b.units.filter(u=>u.side===1&&!u.type).length+b.queue.filter(q=>!q.i).length
 b.can=i=>!b.result&&i>=0&&i<limit&&b.gold>=roster[i][1]&&!b.banned(i)&&b.count()<b.cap&&(i!==0||b.oreLeft>0&&b.miners()<b.minerCap)
 // Open the first seam before the Westford clock starts. Later, the
 // double diamond is only available while a worker is at the rock.
 b.seam=()=>{
  if(!b.oreLeft||!b.veins||b.result||b.units.some(v=>v.rich)||b.sheltering())return
  if(!b.time&&(stage!==1||b.daily||b.watch||b.oath))return
  return b.units.find(u=>u.type===0&&u.side===1&&u.hp>0&&!u.moving&&!u.load&&Math.abs(u.x-b.mineX)<.8)
 }
 b.hewing=i=>{
  const u=b.units[i]
  if(!u||b.seam()!==u)return false
  u.digAt=b.time;u.rich=true
  b.veins--
  return true
 }
 // One rich load in transit at a time. Cash is credited at the gate.
 b.prospect=i=>{
  const u=b.units[i]
  if(!u||b.result||!b.veins||u.type!==0||u.side!==1||u.hp<=0||!u.load||b.units.some(v=>v.rich))return false
  u.rich=true
  b.veins--
  return true
 }
 // The front recruit is committed. Only unstarted orders can move or
 // return their cost, so changes never transfer elapsed training time.
 b.revise=(action,index)=>{
  if(b.result||!Number.isInteger(index)||index<1||index>=b.queue.length)return false
  if(action==='refund'){
   const [q]=b.queue.splice(index,1)
   b.gold+=roster[q.i][1]
  }else if(action==='next'&&index>1){
   const [q]=b.queue.splice(index,1)
   b.queue.splice(1,0,q)
  }else return false
  return true
 }
 b.train=i=>{if(b.can(i)){b.gold-=roster[i][1];b.queue.push({i,t:trainingTime(i),total:trainingTime(i)});return true}return false}
 // Commands store indices only in the replay. A live mark follows the
 // same soldier when other units leave the field.
 b.lead=(action,arg)=>{
  if(b.result)return
  const unit=action==='mark'&&arg===-2?b.bases[1]:b.units[arg]
  if(action==='select'){
   b.selected=unit?.side===1&&unit.type?unit:null
   b.marked=null
   if(b.selected)b.selected.goal=null
  }else if(b.selected&&action==='mark'&&unit?.side===-1&&unit.hp>0&&!b.inside(unit)){
   b.marked=unit;b.selected.goal=null
  }else if(b.selected&&action==='move'){
   if(!Number.isFinite(arg))return
   const u=b.selected
   b.marked=null;u.goal=Math.max(-20,Math.min(20,arg))
   const dir=Math.sign(u.goal-u.x)
   if(u.type===1&&b.time>=b.passReady&&u.charge==null&&b.units.some(v=>
    v.side<0&&v.hp>0&&(v.x-u.x)*dir>0&&Math.abs(v.x-u.x)<=2.8&&(u.goal-v.x)*dir>=.3)){
    u.passUntil=b.time+.6;u.passDir=dir;u.passed=false;b.passReady=b.time+6
   }
  }
 }
 // Each Westford gate gets a single massed shot. The player chooses
 // when to spend theirs, and can let the regular tower keep firing.
 b.gateTarget=u=>u.side<0&&u.hp>0&&Math.abs(u.x+16.5)<=5
 b.gateReady=()=>stage===1&&!watch&&!oath&&!b.daily&&!b.result&&
  b.bases[0].hp>0&&!b.bases[0].spent&&b.units.some(b.gateTarget)
 b.gateVolley=()=>{
  if(!b.gateReady())return false
  const keep=b.bases[0]
  keep.spent=true
  keep.arrows=9
  keep.reloadUntil=b.time+9
  for(const u of b.units){
   if(!b.gateTarget(u))continue
   loose(b,keep,u,72,true)
   const shot=b.shots.at(-1)
   shot.duration=.65;shot.gateVolley=true
  }
  return true
 }
 b.cast=(x=volleyCenter(b.units),aimed=false)=>{
  if(b.result||stage<6||b.banned(2)||b.mana<18||!Number.isFinite(x)||Math.abs(x)>26)return false
  b.mana=0
  const target=aimed&&fireTarget(b,x)
  b.barrage={x,at:b.time+.5}
  if(target){
   b.bases[1].pitchSpent=true
   target.pitchTarget=true
   b.barrage.fire=true
   b.barrage.x=target.x
  }
  return true
 }
 b.strike=()=>{
 const u=b.selected
 if(b.result||!u)return false
 if(b.time<b.skillReady){
  const foe=secondTarget(b)
  if(foe){
   delete u.secondUntil
   cancel(u)
   u.hit=b.time;u.aimX=foe.x
   loose(b,u,foe,u.damage)
   b.shots.at(-1).second=true
   if(u.bridgeKill===u.directAt&&u.bridgeKill!=null&&foe.bridgeGuard)b.shots.at(-1).feather=true
   return true
  }
  const v=thrustTarget(b)
  if(!v)return false
  delete u.cutAt
  cancel(u)
  v.piercedAt=u.hit=u.directAt=u.thrustAt=b.time;u.aimX=v.x
  u.cd=Math.max(.22,u.cd)
  breakShield(b,v)
  v.hp-=u.damage*1.65;v.force=1;impact(b,v,u.x)
  b.events.push(['heavy',v.x,v.z,v.side,v])
  return true
 }
 if(u.type===2&&b.marked?.signal)return commitAim(b,-1)
 const victims=[...b.units,b.bases[1]].filter(v=>v.hp>0&&v.side<0&&!b.inside(v)&&Math.abs(v.x-u.x)<u.range+1.6).sort((a,c)=>Math.abs(a.x-u.x)-Math.abs(c.x-u.x))
 if(!victims.length||b.marked?.hp>0&&!victims.includes(b.marked))return false
 // A bow can pick off an opposing archer behind the front rank.
 if(u.type===2)victims.sort((a,c)=>Number(c.type===2)-Number(a.type===2))
 if(u.type===4)victims.sort((a,c)=>Number(c.type===-1)-Number(a.type===-1))
 if(b.marked)victims.sort((a,c)=>Number(c===b.marked)-Number(a===b.marked))
 const struck=victims.slice(0,u.type===2?1:u.type===4?4:3)
 u.aimX=struck.includes(b.bases[1])?b.bases[1].x:struck[0].x
 for(const v of struck){
  const gate=v.type===-1
  if(u.type===2){
   // A quick tap keeps its shorter reach and lower damage. Resolve the
   // hit in flight so the victim stays on the field until the arrow lands.
   loose(b,u,v,u.damage*(gate?.6:v.woodsman?4:2.6))
   const shot=b.shots.at(-1)
   if(gate&&v.signal&&v.hp>v.max*.5)shot.signal=shot.aimed=true
   else shot.quick=true
   continue
  }
  if(u.type===1)breakShield(b,v)
  v.force=1;v.hp-=u.damage*(u.type===4&&gate?2.45:1.35)
  openThrust(b,u,v)
  impact(b,v,u.x)
  if(u.type===3&&!gate&&!v.boss&&!v.ram){
   cancel(v)
   v.x=Math.min(20.5,v.x+1.65)
   v.cd=Math.max(v.cd,1.15)
  }
  b.events.push(['heavy',v.x,v.z,v.side,v])
 }
 // Keep an automatic cut from interrupting the manual follow-through.
 if(stage===1&&u.type===1)u.cd=Math.max(u.cd,.26)
 cancel(u);u.hit=b.time;u.special=7;b.skillReady=b.time+7;return true
 }
 b.step=dt=>{
 if(b.result)return
 b.events.length=0
 const west=stage===1&&!watch&&!b.oath&&!b.daily
 const red=b.bases[1]
 const income=(b.time+dt>165?6:5)*dt
 const funded=red.purse!=null&&!b.daily&&!watch&&!b.oath
 if(funded&&Number.isFinite(b.wave)&&!red.empty&&!red.finished)red.purse+=income
 b.time+=dt;b.gold+=income;b.mana=Math.min(18,b.mana+dt)
 flight(b,dt)
 if(b.bases[1].pitchSpent){
  burn(b.bases[1],dt)
  for(const u of b.units)if(u.ram)burn(u,dt)
 }
 if(b.barrage&&b.time+1e-8>=b.barrage.at){
  let hits=0,stopped=0
  for(const u of b.units){
   if(u.hp<=0||u.side!==-1||Math.abs(u.x-b.barrage.x)>volleyRadius)continue
   if(u.pavise){u.blocked=u.shieldArrow=b.time;stopped++;continue}
   u.hp-=(u.type===3?.5:1)*(Math.abs(u.x-b.barrage.x)<=2.5?56:48)
   u.flash=b.time
   u.force=.55
   hits++
  }
  b.events.push([stopped&&!hits?'deflected':'volley',b.barrage.x,0,hits])
  hitBeacon(b,b.barrage.x)
  if(b.barrage.fire){
   const gate=b.bases[1],target=gate.pitchTarget?gate:b.units.find(u=>u.pitchTarget)
   if(target&&target.hp>0){
    target.burnLeft=target.ram?3:6
    // A kill by an ally must not cancel the promised three-second window.
    if(target.forgeRam&&target===forgeTarget(b))b.terrain.hotUntil=b.time+3
    if(target===gate){
     gate.arrows=Math.max(gate.arrows,6+dt)
     b.wave+=6
     gate.silentUntil=Math.max(gate.silentUntil||0,b.time+6)
    }
    b.events.push(['ignite',target.x,target.z,target.ram?'ram':'gate'])
   }
  }
  if(b.barrage.abbey)b.mana=18
  if(b.barrage.horn){
   b.mana=18
   b.events.push(['warHorn',b.barrage.x,0])
  }
  b.barrage=null
 }
 encounter(b,dt,add,power)
 if(stage===5)passEscort(b,dt)
 stepTerrain(b,dt)
 siegeStep(b,dt)
 if(b.queue.length&&(b.queue[0].t-=dt)<=0){
  const type=b.queue.shift().i
  add(1,type)
  if(stage===10&&b.terrain&&type&&b.time<7.5)b.terrain.guarded=true
  b.events.push(['train',-20,0])
 }
 shieldPatrol()
 // Once scouts see support committed they retire for this wave.
 const alert=b.bases[1].scoutReport
 if(alert&&(b.queue[0]?.i===alert||b.queue[0]?.i===3||
    b.units.some(u=>u.hp>0&&u.side===1&&(u.type===alert||u.type===3)))){
  clearReport(red,true)
  b.events.push(['withdraw',20,0])
 }else if(alert&&earlyPatrol()){
  // Only the optional patrol waits. Ordinary troops keep marching.
  const gate=b.bases[1]
  if(!b.warning)gate.patrolLeft-=dt
  const exposed=missingEscort()===alert
  if(!exposed||gate.patrolLeft<=1e-8){
   if(exposed){
    add(-1,2);add(-1,1)
    b.events.push(['reserve',20,0,'21',alert])
   }
   clearReport(gate,!exposed)
  }
 }
 function sendMarshal(){
  const leader=add(-1,4,19.5)
  leader.boss=true;leader.marshal=!b.daily
  leader.hp=leader.max=b.duel&&!b.daily?1480:880
  b.bases[1].dawnAt=b.time
  add(-1,2,20.8)
  b.events.push(['rally',19.5,0])
  rally=true
 }
 if(!watch&&!rally&&stage===15&&b.bases[1].hp<b.bases[1].max*.52)sendMarshal()
 if(!watch&&!rally&&b.bases[1].hp<b.bases[1].max*.52&&[3,6,9,12,14].includes(stage)){
 rally=true
 add(-1,stage>=6?3:1,19.5)
 add(-1,stage===3?1:2,20.8)
 b.events.push(['rally',19.5,0])
 }
 // A novice can outlast the first garrison even with a slow muster.
 if(west&&wave>=16)b.bases[1].empty=true
 const patrolLimit=west?16:Math.ceil((stage===15?174:192)/interval)
 // Wait for a paid training slot. Once the gate has committed the gold,
 // killing a carrier can only delay a later recruit. The full clock runs
 // on both sides, including a save taken on the tick a worker arrives.
 const recruit=funded?recruitment():0
 const cost=funded?orderPrice(recruit):0
 if(watch||wave<patrolLimit){
  b.wave-=dt
  if(cost&&!red.paid&&b.wave<=trainingTime(recruit)){
   if(red.purse>=cost){
    red.purse-=cost
    // A longer counter may replace the predicted recruit just before payment.
    if(b.wave>0)b.wave=Math.max(b.wave,trainingTime(recruit)-dt)
    red.paid=recruit
   }else b.wave=trainingTime(recruit)
  }
 }
 if((watch||wave<patrolLimit)&&b.wave<=0&&(stage!==15||watch||b.bases[1].hp>0)){
 if(cost){
  const count=b.units.filter(u=>u.side<0&&u.type).length
  if(count>=17)red.purse+=cost
  else if(count===16&&axeDue())red.purse+=roster[1][1]
  delete red.paid
 }
 if(watch){
 b.round++
 b.wave=Math.max(9,18-b.round*.35)
 const count=Math.min(11,2+Math.floor(b.round*.65))
 const pack=['121','211','132','321','1232','4132','1324'] [Math.min(6,b.round-1)]
 for(let i=0;i<count&&b.units.filter(u=>u.side<0).length<22;i++){
 const champ=i===0&&b.round%4===0
 let unit=add(-1,champ?4:+pack[i%pack.length],Math.min(20.5,19.5+i*.35))
 const scale=(.68+b.round*.066)*(champ?1.6:1)
 unit.hp=unit.max*=scale;unit.damage*=scale;unit.boss=champ
 }
 b.events.push(['watch',0,0,b.round])
 }else{
 // Vary arrivals within a known formation. Each deck has the same total strength per cycle.
 if(wave%deck.length===0)rank=Math.floor(roll()*deck.length)
 const capeRush=wave===9&&b.capeRisk()
 if(stage===8&&wave===9)delete b.bases[1].capeScout
 const reportAtMuster=b.patrolCounter()
 const support=!earlyPatrol()&&reportAtMuster&&reportAtMuster===scoutLine()?reportAtMuster:0
 if(!earlyPatrol())delete b.bases[1].scoutReport
 let k=+deck[(wave++ + rank)%deck.length]
 if(support){
  if(support===2)equipWoodsman(add(-1,1),Math.min(power,.81))
  else add(-1,3)
  b.events.push(['patrol',20,0,support])
 }
 if(!west&&wave===patrolLimit){if(funded)red.finished=true;b.events.push(['lastWave',20,0])}
 if(west&&wave===16){
  if(difficulty&&b.units.filter(v=>v.side<0&&v.type).length<16&&(!cost||red.purse>=cost)){
   if(cost)red.purse-=cost
   add(-1,1,20.35)
  }
  b.bases[1].empty=true
  b.events.push(["lastPatrol",20,0])
 }
 if(stage===1&&wave===1&&!b.daily&&!b.oath)k=2
 b.wave=(b.time>180?interval*1.6:b.time>110&&wave%5===0?interval*2.7:interval)*(.9+roll()*.2)*Math.max(.94,1-b.time*.0004)
 if(stage===8&&wave===9&&b.duel&&!b.daily&&exposedBows()){
  b.bases[1].capeScout=true
  b.events.push(['capeScout',20,0])
 }
 const report=wave<patrolLimit?scoutLine():0
 if(report&&(!funded||red.purse>=patrolPrice)){
  if(funded){red.purse-=patrolPrice;red.reserved=patrolPrice}
  b.bases[1].scoutReport=report
  if(earlyPatrol())b.bases[1].patrolLeft=Math.min(7,b.wave)
  b.events.push(['scouts',20,0,report])
 }
 // The garrison can see the troops on the field. Reserve one levy per cycle for a counter.
 let charge=false
 if(funded)k=recruit
 else if(stage>=2&&wave%2===0){
 const field=[0,0,0,0,0]
 for(const v of b.units)if(v.side>0)field[v.type]++
 // At the bridge and hill a mixed patrol sorties against an unsupported
 // line. Leave Story forgiving and give a wiped-out company time to regroup.
 if((stage===2||stage===3)&&difficulty>0&&wave%6===0&&!earlyPatrol()&&
    Boolean(field[1])!==Boolean(field[2])&&b.units.filter(v=>v.side<0).length<=14){
  add(-1,2);add(-1,1)
  b.events.push(['reserve',20,0,'21'])
 }
 if(field[3]>=3&&field[3]>field[2]+field[1]+field[4]){
  k=1
  const reserve=swordReserve(b)
  const enemyCount=b.units.filter(v=>v.side<0).length
  if(reserve){
   for(let i=0;i<reserve;i++)add(-1,1)
   b.events.push(['flank',20,0,reserve+1])
  }else if(!field[2]&&stage>=6&&enemyCount<17)add(-1,1)
 }
 else if(field[4]>=2&&field[4]>field[2]+field[1])k=3
 else if(field[2]>=3&&field[2]>field[1]+field[3]){
  // One exposed bow line can draw a charge. Replace the usual shield
  // with the Pine Ridge Knight, leaving time to train a spear at the horn.
  charge=capeRush||wave===10&&winterEscort(b)&&!field[3]
  k=charge?4:3
 }
 else if(field[1]>=3&&field[1]>2*field[2]+field[3])k=stage>=8?4:2
 }
 if(b.units.filter(u=>u.side<0&&u.type).length<17){
 // The woodsman's broad axe punishes a packed line. He has no shield.
 // Keep the original decks for challenges, including the no-bows oath.
 if((stage===2||stage===3)&&difficulty>0&&!b.daily&&!b.oath&&wave%(stage===2?7:6)===2&&b.units.filter(v=>v.side<0&&v.type).length<16){
  const u=equipWoodsman(add(-1,1),power)
  if(wave===2){u.firstAxe=true;b.events.push(['woodsman',u.x,u.z])}
 }
 const recruit=add(-1,support===2?1:k)
 if(support===2)equipWoodsman(recruit,Math.min(power,.81))
 if(charge){
  recruit.rushing=true
  b.events.push(['ridgeStart',recruit.x,recruit.z])
 }
 if(stage===12&&wave%4===0)add(-1,1)
 }}}
 // Gate archers punish an unsupported rush. Shields absorb bolts and knights withstand them.
 for(const keep of b.bases){
 if(keep.signal&&keep.hp<=keep.max*.5){keep.signal=false;keep.dropped=b.time}
 if(keep.signal&&!keep.hinted&&!b.warning&&b.units.some(v=>v.type===2&&v.side>0&&v.hp>0&&v.x>=8)){
  keep.hinted=true;b.events.push(['signal',keep.x,0])
 }
 if(keep.empty||west&&keep.side<0&&b.warning>0||keep.hp<=0||(keep.arrows-=dt)>0)continue
 let nearest=null,d=9
 for(const u of b.units){
 const dist=Math.abs(keep.x-u.x)
 if(u.side!==keep.side&&u.hp>0&&dist<d){nearest=u;d=dist}
 }
 if(!nearest)continue
 keep.arrows=keep.side===1?2.8:stage===1?2.15:1.8
 let hit=(keep.side===1?14:stage===1?25:stage<=3?18:stage<=5?23:29)
 // A packed assault exposes the second and third ranks to the towers.
 if(keep.side<0&&stage>=2&&stage<=7&&d<5&&(stage!==2||keep.hp>keep.max*.5&&!(keep.quietUntil>b.time))){
  const exposed=b.units.filter(v=>v!==nearest&&v.side>0&&v.hp>0&&Math.abs(v.x-keep.x)<5)
  for(const v of exposed.slice(0,3))loose(b,keep,v,hit*(v.type===3?.35:1.75),true)
  if(nearest.type===1)hit*=2.25
 }
 loose(b,keep,nearest,hit*([1,1,1,.35,.55][nearest.type]),true)
 }
 const shelter=b.sheltering()
 // The red miner can see the raid once it reaches his seam. Wait for
 // the road to clear before sending him back out, even after the horn.
 const redFront=west&&difficulty&&red.mineX&&(red.spent||b.warning>0)?
  b.units.reduce((x,v)=>v.side===1&&v.type&&v.hp>0?Math.max(x,v.x):x,0):0
 let miners=0,redMiners=0
 for(let u of b.units){
 if(u.hp<=0)continue
 u.cd-=dt;if(u.special>0)u.special-=dt;u.moving=false
 if(u.charge!=null){advanceCharge(b,u,dt);continue}
 const move=x=>{cancel(u);let dx=x-u.x;if(Math.abs(dx)>.09){u.moving=true;u.walk+=dt*10;u.x+=Math.sign(dx)*Math.min(Math.abs(dx),dt*(u.rushing?2.85:[2.8,3,2.4,1.8,1.45][u.type]))}}
 if(!u.type){
  if(u.side<0){
   // Mirror the player's 2.4 second loading and unloading cycle. Credit
   // only cargo delivered alive at the gate. Retreat when no more troops can train.
   redMiners++
   if(!u.load&&!red.empty&&red.loads<b.homeLoads+b.roadLoads&&redFront>=(u.sheltered?12:15)){
    if(!u.sheltered)b.events.push(['redRetreat',u.x,u.z])
    u.sheltered=true
    move(22.74)
    continue
   }
   if(u.sheltered&&u.x<19.85)delete u.sheltered
   const goal=red.empty||red.finished||!u.load&&red.loads>=b.homeLoads+b.roadLoads?22.2:u.load?20:red.mineX
   if(Math.abs(goal-u.x)>.1)move(goal)
   else if(goal===22.2)u.retired=true
   else if(u.cd<=0){
    if(u.load){
     const amount=minerLoad(redMiners,0)
     red.purse+=amount
     b.events.push(['redGold',u.x,u.z,amount])
    }else if(++red.loads===b.homeLoads)red.mineX=13.6
    u.load=!u.load;u.cd=2.4
   }
   continue
  }
  miners++
  if(u.digAt!=null&&!u.load){
   if(shelter){delete u.digAt;u.rich=false;b.veins++}
   else{
    if(b.time-u.digAt>=.4){
     // Count the swing toward the same haul timer as automatic mining.
     extract(u);u.cd=2.4+u.cd+dt
     b.events.push(['ore',u.x+1.1,u.z])
    }
    continue
   }
  }
  if(!b.oreLeft&&!u.load){
   if(u.x>-21.9)move(-22.2)
   else u.retired=true
   continue
  }
  // Queue behind the threshold. On release, each following worker
  // reaches the arch about a third of a second after the one ahead.
  const goal=u.load?-20:shelter?-22.74-(miners-1)*.86:b.mineX+u.z*.32
  if(Math.abs(goal-u.x)>.1)move(goal)
  else if(u.cd<=0&&(u.load||!shelter)){
   if(u.load){
    const amount=minerLoad(miners,perks[0])+(u.rich?(u.digAt!=null?18:12):0)
    delete u.digAt;u.rich=false;b.gold+=amount;b.earned+=amount
    b.events.push(["gold",u.x,u.z,amount])
    u.load=false
   }else{
    // Reserve the last strike for a player already swinging at this seam.
    if(b.seamLeft===1&&b.units.some(v=>v.digAt!=null&&!v.load&&v.hp>0))continue
    extract(u)
   }
   u.cd=2.4
  }
  continue
 }
 if(u.lookout&&(!u.callAt||b.time-u.callAt<1.5))continue
 if(u.staggerUntil>b.time)continue
 if(u.ram){
  const gate=b.bases[0]
  if(u.x>gate.x+3.5)move(gate.x+3.4)
  else if(u.cd<=0){
   if(!u.impactAt){u.windAt=b.time;u.impactAt=b.time+1.15;u.aimX=gate.x}
   if(b.time>=u.impactAt){
    gate.hp-=u.damage;gate.flash=b.time
    u.impactAt=null;u.hit=b.time;u.cd=2
    b.events.push(['ramHit',gate.x,0,u.damage])
    if(stage===11&&b.duel&&!b.daily&&gate.hp>0){
     // The second blow frees the rear crewman to attack the mine.
     u.blows=(u.blows||0)+1
     if(u.blows===1)b.events.push(['crewWarning',u.x,u.z])
     if(u.blows===2&&b.units.filter(v=>v.side<0&&v.hp>0).length<17){
      const raider=equipWoodsman(add(-1,1,u.x+2.16),power)
      raider.sapper=u.released=true;raider.cd=.4;raider.leftRam=b.time
      b.events.push(['sapper',raider.x,raider.z])
     }
    }
   }
  }
  continue
 }
 let s=u.side,target=b.bases[s===1?1:0],d=Math.abs(target.x-u.x)
 if(target.hp<=0)d=Infinity
 // At Westford two raiders reach the same spot from different
 // distances. Ignore numerical noise so the first keeps the duel.
 const tolerance=west&&u.type===1?1e-8:0
 for(let v of b.units)if(v.hp>0&&v.side!==s&&Math.abs(v.x-u.x)<d-tolerance&&!b.inside(v)){target=v;d=Math.abs(v.x-u.x)}
 // Compare defenders with the gate centre first. Only the gate itself
 // gets extra reach for its projecting stonework.
 if(target.type===-1)d-=1.5
 const manual=b.selected===u
 if(manual&&b.marked?.hp>0&&!b.inside(b.marked)){
  target=b.marked;d=Math.abs(target.x-u.x)-(target.type===-1?1.5:0)
  if(d>u.range){move(target.x);continue}
 }
 if(manual&&u.goal!=null&&Math.abs(u.x-u.goal)>.15){
  if(u.passUntil>b.time&&Math.sign(u.goal-u.x)===u.passDir){
   cancel(u)
   const start=u.x
   u.x+=u.passDir*Math.min(Math.abs(u.goal-u.x),7.2*dt)
   u.moving=true;u.walk+=dt*16
   for(const v of b.units){
    if(u.passed||v.side>0||v.hp<=0||v.boss||v.type===4)continue
    if((v.x-start)*u.passDir>=0&&(v.x-u.x)*u.passDir<=0){
     cancel(v);v.cd=Math.max(v.cd,.8);u.passed=true
     b.events.push(['flanked',v.x,v.z,v.side,v])
    }
   }
  }else move(u.goal)
  continue
 }
 if(manual)u.goal=null
 if(u.warden){
  if(d<3.6)u.descendAt??=b.time
  if(d>u.range){cancel(u);continue}
 }
 if(!manual&&s===1&&b.order===0&&u.x>-19)move(-19.1)
 else if(!manual&&s===1&&b.regroup&&u.x>b.line+1)move(b.line)
 else if(d<=u.range)attack(b,u,target)
 else if(manual)cancel(u)
 else if(!manual){
 if(u.marchAt>b.time&&!b.daily)continue
 if(s<0||b.order===2)move(target.x)
 else move(b.order===0?-19.2:(b.line??-12)-(u.type===2?3:0)+u.z*.68)}
 }
 b.units=b.units.filter(u=>{if(u.retired)return false;if(u.hp>0)return true;if(u.side<0&&!u.type&&red.purse!=null){
  b.events.push(['raided',u.x,u.z,u.load,b.units.filter(v=>v.side<0&&!v.type&&v.hp>0).length])
 }if(u.side>0)b.losses++;else b.kills++;b.events.push(["fall",u.x,u.z,u.side,u]);if(b.selected===u)b.selected=null;return false})
 // Retire the recovery hint after this particular counterattack.
 if(west&&red.guardsOut&&!red.sortie&&!b.units.some(u=>u.gateGuard)){
  delete red.guardsOut
  if(b.order===0)red.rallyUntil=b.time+6
 }
 // Resolve the final blow before checking for victory. A single tick
 // of melee can cross both the rally threshold and zero gate health.
 if(stage===15&&!watch){
  if(!rally&&b.bases[1].hp<=0)sendMarshal()
  if(b.duel&&!b.daily&&b.bases[1].hp>0&&b.events.some(e=>e[0]==='hammer'&&!e[3])){
   const count=Math.min(2,17-b.units.filter(u=>u.side<0).length)
   // One shield bearer per battle. Later blows call ordinary guards,
   // so a broken shield stays broken even across a retreat and regroup.
   const wall=!b.bases[1].escortSent
   for(let j=0;j<count;j++){
    if(wall&&j===0)add(-1,3,20).pavise=true
    else add(-1,1,20+j*.5)
   }
   if(count>0)b.bases[1].escortSent=true
   if(count>0)b.events.push(['escort',20,0,count,null,wall])
  }
 }
 if(stage===10&&b.terrain&&b.time<22){
  const cue=mineOrder(b)
  if(cue===0)b.terrain.alarmAt??=b.time
  if(cue===1)b.terrain.blueAt??=b.time
 }
 if(!b.selected||b.marked&&(b.marked.hp<=0||b.inside(b.marked)))b.marked=null
 if(b.bases[0].hp<=0||b.oath&&level===5&&b.losses>18)b.result=-1
 else if(watch&&b.bases[1].hp<=0){
 if(!b.oreLeft)b.extracted=0
 b.breaches++;b.gold+=125;b.bases[0].hp=Math.min(1000,b.bases[0].hp+200)
 b.bases[1].hp=b.bases[1].max+=500;b.events.push(['breach',21,0])
 }else if(b.bases[1].hp<=0&&!b.units.some(u=>u.boss))b.result=1
 else if(b.clock&&b.time>=b.clock)b.result=b.defend?1:-1
 }
 return b
}

// A quiet first shift uses the real mining, training and movement ticks.
// The enemy column sets out only once the player hires a guard.
export function firstShift(b){
 if(b.stage!==1||b.time||b.watch||b.daily||b.oath||b.perks.some(Boolean))return
 const enemies=b.units.filter(u=>u.side<0)
 b.units=b.units.filter(u=>u.side>0&&!u.type)
 const wave=b.wave
 b.wave=Infinity
 b.gold=21
 const miner=b.units[0]
 let phase='pick'
 function act(){
  if(phase==='pick'){
   if(!b.hewing(0))return false
   phase='carry'
  }else if(phase==='miner'){
   if(!b.train(0))return false
   phase='crew'
  }else if(phase==='guard'){
   if(!b.train(1))return false
   phase='done'
   b.units.push(...enemies)
   b.wave=wave;b.time=0;b.mana=0;delete b.bases[0].openedAt
   b.events.length=0
  }else return false
  return true
 }
 function step(){
  if(phase!=='carry'&&phase!=='crew')return
  const cash=b.gold,earned=b.earned
  b.step(1/30)
  // The apprentice takes a normal 2.4s work cycle, including his walk
  // from the gate. This leaves time to plant his feet before he swings.
  if(phase==='crew'&&b.events.some(e=>e[0]==='train'))b.units[1].cd=2.4-1/30
  // Keep the first three deposits exact. Normal tax income begins at muster.
  b.gold=cash+b.earned-earned
  if(phase==='carry'&&b.can(0))phase='miner'
  else if(phase==='crew'&&b.can(1))phase='guard'
  return b.events
 }
 return {get phase(){return phase},get carrying(){return !!miner.load},act,step}
}
