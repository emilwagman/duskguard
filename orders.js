import {assist} from './allies.js'
// Each province changes the terms of a rematch. Rules are applied by the
// simulation, so checkpoints and UI use the same recruitment constraints.
export const oaths=[
 ['The levy','Win with a single miner.','One miner'],
 ['Winter stores','Hold the pass with at most eleven troops.','11 troops'],
 ['Silent bows','Win without archers or a garrison volley.','No bows'],
 ['The foot guard','Win without recruiting a Knight.','No Knights'],
 ['Last muster','Win with a total of 18 or fewer casualties.','18 losses max']
]
export const captains=[
 ['Edric the Forester','The bowmen range the road. Hold to shelter your line.'],
 ['Lady Maud','Her men march in pairs. Break the front before the second rank arrives.'],
 ['Rolf of the Sound','Watch the road for archers. Hold through their volleys.'],
 ['Oswin the Smith','Armoured reserves guard the road. Bring spears.'],
 ['Marshal Aldren','He has both archers and a reserve guard. Watch for the horn.']
]
// The briefing must describe the patrols that actually appear in Story.
export function missionBrief(stage,brief,story){
 if(!story&&stage===11)return 'Tap Burn ram or send a Knight. Cross with two to stop the second ram.'
 if(!story&&stage===10)return 'Guard the mine with an Archer first. If raiders break through, ring the gold bell, then the blue bell.'
 if(!story&&stage===6)return 'Save your first Volley for the Archers at 20s. Tap Volley to hit a group or drag to aim.'
 if(!story&&stage===5)return 'Guard the wagon for 95s. Advance past the mine or use Long shot to silence the lookout.'
 if(!story&&stage===12)return 'Defend for 145s. Break the two rams with Knights or roll a log under their wheels.'
 if(!story&&stage===9)return 'Take the port in 155s. Hit the dock beacon with Volley to stop the landing.'
 if(!story&&stage===7)return 'Send two fighters past the flag to stop enemy shields.'
 if(!story&&stage===14)return 'Cross with two for 4s to stop the Abbey Knight. If he charges, brace a Spearman on Hold or throw a javelin.'
 if(!story)return brief
 return ({
  3:'Keep swords in front of bows. Watch for reserves at half gate health.',
  4:'Hold the flag with two fighters for four seconds to stop the patrol.',
  11:'Cross the flag to turn back the second patrol.',
  13:'Hold the far bank and send fresh troops to break the gate.'
 })[stage]||brief
}
// Ash Ridge: shelter the workers, then call a covering shot on Hold.
// The position check lets the player see the last step into the keep.
export function mineOrder(b){
 if(b.stage!==10||!b.terrain||b.terrain.cover!=null||b.result||b.daily||b.oath||b.watch||!b.difficulty||b.time>=22)return null
 let workers=0,safe=false,enemies=0,guards=0,close=false
 for(const u of b.units){
  if(u.hp<=0)continue
  if(u.side===1){
   if(!u.type){workers++;if(u.x<=-21.1)safe=true}
   else if(u.x<=-3)guards++
  }else if(u.x<=-3){
   enemies++
   if(u.x<=-14)close=true
  }
 }
 if(!workers)return null
 if(b.order===0)return safe&&close?1:enemies?-1:null
 return b.time<13&&!b.terrain.guarded&&enemies>guards&&enemies>=2&&guards<3&&b.time>=7.5?0:null
}
export function minePrompt(order){
 return order===0?'Tap bell or Fall back · Shelter miners':order===1?'Tap blue bell or Hold · Covering fire':order===-1?'Wait for the blue bell':''
}
export function command(b,order){
 if(b.result)return
 if(order===1&&mineOrder(b)===1)b.terrain.cover=b.time
 // Freeze the front on Hold. Infantry gathers on the banner and bows
 // dress the rear rank. A second Hold recentres the camera without moving it.
 if(order===1&&b.order!==1){
  const front=Math.max(-12,...b.units.filter(u=>u.side===1&&u.type).map(u=>u.x))
  b.line=Math.min(18,front)
 }else if(order!==1)b.line=null
 b.order=order
}
export function equipWoodsman(u,power){
 u.woodsman=true;u.range=2.05;u.delay=2.05
 u.hp=u.max=215*power;u.damage=82*power
 return u
}
export function axeSortie(b){
 return (b.stage===3||b.stage===6||b.stage===7)&&b.duel&&!b.daily
}
export function harbour(b){
 return b.stage===9&&b.difficulty>0&&!b.watch&&!b.daily&&!b.oath&&!b.result&&b.bases[1].hp>0
}
export const dockX=13,dockEnd=104
export function beaconLit(b){
 return harbour(b)&&!b.bases[1].port&&b.time+1e-8>=80&&b.time+1e-8<dockEnd
}
export function aimsAtBeacon(b,x){
 return beaconLit(b)&&Math.abs(x-dockX)<=2.5
}
export function hitBeacon(b,x){
 if(!aimsAtBeacon(b,x))return
 b.bases[1].port='dark'
 b.events.push(['harbourOut',dockX,0])
}
export function encounter(b,dt,add,power){
 // Westford teaches the horn once, when the first push reaches the gate.
 const west=b.stage===1
 // A failed block releases the garrison through the arch in single file.
 // Keep the remaining count and next exit on the gate for saves and replays.
 if(west&&b.bases[1].sortie){
  const keep=b.bases[1]
  if(keep.hp>0&&b.time+1e-8>=keep.exitAt){
   if(b.units.filter(v=>v.side<0&&v.hp>0).length<17)add(-1,1,20,true)
   keep.exitAt+=.5
   if(!--keep.sortie)delete keep.exitAt
  }
 }
 if(west&&(b.daily||b.oath||!b.difficulty||b.bases[1].spent||b.bases[1].empty&&!b.warning))return
 if(b.watch||b.stage===15&&b.bases[1].hp<=0&&!b.warning)return
 const {stage,time,level}=b
 // Once per battle a province sends a specific reserve. The horn gives
 // the player time to recruit the counter before contact.
 if(stage===2&&!b.daily&&!b.oath){
  if(time>=6&&time-dt<6){
   const caller=b.units.find(u=>u.caller&&u.hp>0)
   if(caller&&b.count()<b.cap){
    caller.callAt=time
    add(1,2,-18)
    b.events.push(['call',caller.x,caller.z])
   }
  }
  if(b.duel&&time>=14&&time-dt<14){
   for(const [i,t] of [1,1,2].entries())add(-1,t,17+i*.87)
   b.events.push(['bridge',17,0])
  }
 }
 // A lookout descends from the pass only if the road is unguarded.
 // The player can take the road early, advance on him or use Long shot.
 if(winterEscort(b)&&time>=52&&time-dt<52&&
    !b.units.some(u=>u.side===1&&u.hp>0&&u.type&&u.x>=-6)&&
    b.units.filter(u=>u.side<0).length<17){
  const scout=add(-1,1,-5.3)
  b.bases[1].lookoutSent=true
  scout.lookout=true;scout.hp=scout.max=60
  // The lookout chooses his party when he sees the line. The warning
  // and the ambush therefore agree even after casualties or a reload.
  scout.axes=b.units.filter(u=>u.side===1&&u.hp>0&&u.type===3).length>=3
  b.events.push(['lookout',scout.x,scout.z])
 }
 if(winterEscort(b)&&time>=60&&time-dt<60){
  const scout=b.units.find(u=>u.lookout&&u.hp>0&&!u.callAt)
  if(scout){
   scout.callAt=time;b.bases[1].ambush=true
   const slots=17-b.units.filter(u=>u.side<0).length
   // Enter from the side track ahead of the defenders. Never drop a
   // raider behind a line that has started to advance on the lookout.
   const front=b.units.reduce((x,u)=>u.side===1&&u.type&&u.hp>0?Math.max(x,u.x):x,-20)
   const start=Math.min(18,Math.max(front+1.5,scout.axes?-9:scout.x+1))
   const count=Math.max(0,Math.min(3,slots))
   for(let i=0;i<count;i++){
    const raider=add(-1,1,start+i*.82)
    if(scout.axes&&i<2)equipWoodsman(raider,power).ambusher=true
   }
   b.events.push(['ambush',start,scout.z,scout.axes?Math.min(2,count):0])
  }
 }
 if(stage===5&&!b.daily&&time>=61&&time-dt<61){
  // The final wagon is still exposed. The raiders send a column of
  // shields first, with bowmen and swords following close behind.
  for(const [i,type] of (b.bases[1].lookoutSent?[3,3,2]:[3,3,2,2,1]).entries())add(-1,type,17+i*.75)
  b.events.push(['wagon',18,0])
 }
 if(stage===4&&b.duel&&!b.daily&&time>=5&&time-dt<5){
  const u=add(-1,4,17)
  u.rushing=u.vanguard=true
  b.events.push(['ridgeStart',u.x,u.z])
 }
 if(stage===6&&b.duel&&!b.daily){
  if(time>=14&&time-dt<14)b.events.push(['passWarning',18,0])
  if(time>=20&&time-dt<20){
   const count=Math.min(4,17-b.units.filter(u=>u.side<0&&u.hp>0).length)
   for(let i=0;i<count;i++){
    const archer=add(-1,2,18+i*.72)
    archer.hp=archer.max=Math.min(48,archer.max)
    archer.passBow=true
   }
   if(count>0)b.events.push(['passBows',19,0,count])
  }
 }
 if(stage===8&&b.duel&&!b.daily){
  if(time>=5&&time-dt<5)b.events.push(['coast',18,0])
  if(time>=12&&time-dt<12){
   for(const [i,t] of [1,1,1,1,2].entries())add(-1,t,16+i*.9)
  }
 }
 if(harbour(b)){
  const gate=b.bases[1]
  if(beaconLit(b)&&time-dt+1e-8<80)b.events.push(['harbour',dockX,0])
  if(time+1e-8>=dockEnd&&time-dt+1e-8<dockEnd&&!gate.port){
   gate.port='landed'
   let slots=17-b.units.filter(u=>u.side<0&&u.hp>0).length
   for(const [i,t] of [3,2,2,1,1].entries()){
    if(slots--<=0)break
    add(-1,t,16+i*.78)
   }
   b.events.push(['landing',16,0])
  }
 }
 const iron=stage===11&&b.duel&&!b.daily
 function ram(forge=false){
  const u=add(-1,4,18)
  u.ram=true;u.z=-1.7;u.hp=u.max=680;u.damage=190
  if(forge)u.forgeRam=true
  b.events.push([forge?'forgeRam':'ram',u.x,u.z])
 }
 if(iron&&time>=12&&time-dt<12)ram()
 if(stage===12&&b.terrain&&b.difficulty&&!b.oath&&!b.daily){
  for(const at of [36,92]){
   if(time+1e-8>=at&&time-dt+1e-8<at&&b.units.filter(u=>u.side<0&&u.hp>0).length<17)ram(true)
  }
 }
 const crossing=b.crossing
 const reserve=crossing?({4:[1,1,2],7:[3,3],11:[4,2],14:[4,3]})[stage]:[null,null,[1,1],[2,1],[3],[1,2],[4,1]][level+Number(stage===15)]
 if(crossing&&!b.sent&&time+1e-8>=crossingStart(b)){
  if(time-dt+1e-8<crossingStart(b))b.events.push(['crossing',0,0])
  if(across(b)>=2){
   b.control+=dt
   if(b.control+1e-8>=4){
    b.sent=true;b.captured=true
    b.events.push(['cutoff',0,0])
   }
  }else b.control=0
 }
 if(reserve&&!b.sent&&time+(crossing?1e-8:0)>=b.muster){
  b.sent=true
  if(iron)ram()
  for(const [i,t] of reserve.entries()){
   const u=add(-1,t,20+i*.7)
   if(stage===7&&b.duel&&!b.daily)u.pavise=true
   if(stage===14&&b.duel&&!b.daily&&t===4){
    u.rushing=u.abbeyKnight=true
    u.hp=u.max=880
    b.events.push(['ridgeStart',u.x,u.z])
   }
  }
  b.events.push([stage===7&&b.duel&&!b.daily?'wall':'reserve',20,0,reserve.join('')])
 }
 if(b.warning>0){
  b.warning=Math.max(0,b.warning-dt)
  if(b.warning>0)return
  // A garrison can only sortie after a confirmed hit on an exposed line.
  const sortie=b.stage>=3&&b.duel&&!b.daily
  const mill=sortie&&stage===3
  const guard=b.order===1,damage=west?72:mill?30:sortie?38+level*9:stage<=3?17:level===5?37:28
  let blocked=0,hits=0
  for(const u of b.units){
   if(u.side!==1||!u.type||Math.abs(u.x-b.targetX)>5)continue
   if(guard)blocked++
   hits++
   u.hp-=damage*(guard?.12:!sortie&&u.type===3?.5:1)
   u.flash=b.time
   b.events.push([guard?'block':'incoming',u.x,u.z,1,u])
  }
  // At the mill the first raid scouts the road. An exposed hit gives
  // the next party a third fighter. A block or evasion breaks the chain.
  const party=mill?(b.bases[1].scouted?3:2):level<3?3:4
  if(mill)b.bases[1].scouted=!!hits&&!blocked
  let swords=0
  if(sortie&&hits&&!blocked){
   const space=17-b.units.filter(u=>u.side<0&&u.type).length
   swords=Math.max(0,Math.min(space,party,hits+1))
   for(let i=0;i<swords;i++){
    const u=add(-1,1,20+i*.32)
    // A missed block changes the patrol leader, never the head count.
    // Even an unupgraded aimed Long shot can bring him down.
    if(i===0&&axeSortie(b))equipWoodsman(u,Math.min(power,.81))
   }
  }
  b.blocks+=Number(blocked>0)
  if(blocked)assist(b,'guard',{x:b.targetX,z:0})
  if(west){
   const keep=b.bases[1]
   keep.spent=true
   if(blocked){keep.arrows=9;keep.reloadUntil=time+9}
   else if(hits&&!keep.empty){
    swords=Math.min(4,Math.max(0,17-b.units.filter(u=>u.side<0).length))
    if(swords){
     keep.sortie=swords;keep.guardsOut=true
     keep.exitAt=time+.4
    }
   }
   b.events.push(['salvo',b.targetX,0,blocked?keep.empty?'Blocked · Attack the gate':'Blocked · Attack while the tower reloads':swords?'Red gate opens · '+swords+(swords===1?' guard':' guards'):hits?'Volley hit':'Volley evaded',swords])
   return
  }
  const axe=swords>0&&axeSortie(b)
  const counter=axe&&b.units.some(u=>u.side===1&&u.type===2&&u.hp>0)&&b.time>=b.skillReady
   ?'Aim Long shot at the axe':b.mana>=18?'Volley the gate':'Train Archers'
  b.events.push(['salvo',b.targetX,0,blocked?'Shields held · Attack to advance':axe?'Woodsman charging · '+counter:swords?'Gate opens · '+swords+' swords charging':hits?'Volley hit · Hold to block the next':'Volley evaded',swords])
  // A hit gives the mill archers a quicker second shot. Holding or moving clear resets the interval.
  b.salvo=time+(mill&&b.bases[1].scouted?21:sortie&&stage!==3?24:[0,31,34,23,35,23][level])
 }else if(west){
  if(b.units.some(u=>u.side===1&&u.type&&u.hp>0&&u.x>=14)){
   b.targetX=16.5
   b.warning=4.5
   b.events.push(['horn',b.targetX,0])
  }
 }else if(time>=b.salvo){
  const front=b.units.filter(u=>u.side===1&&u.type&&u.x>-10).sort((a,c)=>c.x-a.x)
  if(!front.length)return
  b.targetX=front[0].x
  b.warning=stage===2?5:3.6
  b.events.push(['horn',b.targetX,0])
 }
}

// A victory, an intact keep and a mission-specific feat earn separate stars.
export function feat(n,story=false){
 return [
  ['Lose at most eight soldiers',b=>b.losses<=8],
  ['Block one volley',b=>b.blocks>0],
  ['Take the mill within 2:30',b=>b.time<=150],
  ['Finish with three Spearmen',b=>count(b,3)>=3],
  story?['Keep the gate undamaged',b=>b.bases[0].hp>=1000]:['Prevent the ambush and avoid delays',b=>!b.bases[1].ambush&&!b.wagonWait],
  ['Block two volleys',b=>b.blocks>=2],
  ['Take the road within 2:10',b=>b.time<=130],
  ['Finish with two Knights',b=>count(b,4)>=2],
  ['Beat the tide by 20 seconds',b=>b.time<=135],
  ['Keep all four miners at the finish',b=>count(b,0)>=4],
  ['Lose at most five soldiers',b=>b.losses<=5],
  ['Hold with 90% gate health',b=>b.bases[0].hp>=900],
  ['Block three volleys',b=>b.blocks>=3],
  ['Take the abbey within 2:45',b=>b.time<=165],
  ['Lose at most 18 soldiers',b=>b.losses<=18]
 ][n-1]
}
function count(b,type){return b.units.filter(u=>u.type===type&&u.side===1).length}

// Spotters on the far bank guide stones onto the gate. If they fall back,
// the crew tries to break the nearest enemy line instead.
export function fordSiege(b){return b.stage===13&&b.duel&&!b.daily}
export function siegeActive(b){
 return !!b.engine&&!b.result&&(b.time>=120||fordSiege(b)&&b.time>=40)
}
export function holdsFord(b){
 return b.locked===b.nextStone?b.aimed:across(b)===2
}
export function crossingOpen(b){
 return !!b.crossing&&!b.sent&&!b.result&&b.time+1e-8>=crossingStart(b)&&!crossingLost(b)
}
function crossingStart(b){
 return b.muster-(b.stage===7&&b.duel&&!b.daily?36:18)
}
export function marchCue(b){
 if(b.stage!==7||!b.duel||b.daily||b.sent||b.result||b.order!==1||b.regroup||
    b.warning||b.selected||b.aim||b.previewVolley!=null||b.previewLine!=null||
    b.time+1e-8<crossingStart(b)||b.time>=b.muster-18||across(b)>=2)return false
 let fighters=0,front=false
 for(const u of b.units){
  if(u.side!==1||u.hp<=0||!u.type)continue
  fighters++
  if(u.type!==2)front=true
 }
 return fighters>=3&&front
}
function across(b){
 let n=0
 for(const u of b.units)if(u.side===1&&u.type>0&&u.hp>0&&u.x>=0&&++n===2)break
 return n
}
// Count partial progress. The fourth second may land on the muster tick.
export function crossingLost(b){
 return !!b.crossing&&!b.sent&&!b.result&&b.muster-b.time+b.control<4-1e-8
}
// One countdown beside the flag. Keep the impact target fixed after launch.
export function fieldObjective(b){
 if(b.result||b.watch)return null
 if(b.crossing&&!b.sent&&b.time+1e-8>=crossingStart(b)){
  const left=Math.max(1,Math.ceil(b.muster-b.time-1e-8))
  if(crossingLost(b)){
   const special=b.duel&&!b.daily
   const threat=special&&b.stage===7?'Tower shields':special&&b.stage===11?'Second ram':special&&b.stage===14?'Abbey Knight':'Patrol'
   return {label:threat+' · '+left+'s',urgent:true}
  }
  const capture=Math.max(1,Math.ceil(4-b.control-1e-8))
  const task=across(b)===1?'Send 1 more past the flag':'Send 2 past the flag'
  return {label:b.control?'Securing '+capture+'s':task+' · '+Math.max(1,left-4)+'s',urgent:left<=10}
 }
 const early=fordSiege(b)&&b.time>=40&&b.nextStone<=120
 if(!siegeActive(b)||b.time>=b.nextStone)return null
 // Orders affect the shot until release. Never ask for a move during flight.
 const locked=b.locked===b.nextStone
 const seconds=Math.max(1,Math.ceil(b.nextStone-1-b.time-1e-8))
 const target=holdsFord(b)
 const risk=b.duel&&!b.daily&&b.bases[1].hp>0&&(fordSiege(b)||b.nextStone>=180)
 if(locked)return {label:target?(early?'Shot blocked':'Firing at their gate'):risk?'Incoming stone':'Firing at the road',urgent:!target&&risk}
 const label=target?(early?'Keep 2 across':'Targeting their gate'):
  (across(b)?'Send 1 more':'Send 2')+' past the flag'
 return {label:label+' · '+seconds+'s',urgent:!target&&risk&&seconds<=5}
}
export function siegeStep(b,dt){
 const ford=fordSiege(b)
 if(!b.engine||b.time<(ford?40:120))return
 if(ford&&b.time-dt<40){
  b.nextStone=60
  b.events.push(['ford',18,0])
 }
 if(b.time>=120&&b.time-dt<120)b.events.push(['engine',-18,0])
 const duel=b.duel&&!b.daily&&b.bases[1].hp>0
 if(duel&&!ford&&b.time-dt<165&&b.time>=165)b.events.push(['duel',0,0])
 if(b.time>=b.nextStone-1&&b.locked!==b.nextStone){
  b.aimed=b.bases[1].hp>0&&holdsFord(b)
  b.locked=b.nextStone
  b.siegeX=b.aimed?21:Math.max(3,Math.min(18,...b.units.filter(u=>u.side<0).map(u=>u.x)))
  if(b.nextStone>=140||!b.aimed)b.events.push(['launch',b.nextStone<140?18:-18,0])
 }
 if(b.time<b.nextStone)return
 const early=b.nextStone<140
 b.nextStone+=20
 if(early){
  if(b.aimed)b.events.push(['denied',0,0])
  else if(duel)countershot(b)
  return
 }
 b.siegeHit=b.time
 if(b.aimed){
  const gate=b.bases[1]
  gate.hp-=Math.round(gate.max*(duel&&b.time>=180?.25:.16))
  gate.flash=b.time
 }else{
  if(duel&&(ford||b.time>=180))countershot(b)
  for(const u of b.units)if(u.side===-1&&Math.abs(u.x-b.siegeX)<2.5){
   u.hp-=85;u.flash=b.time
  }
 }
 if(b.aimed||!duel||!ford&&b.time<180)b.events.push(['stone',b.siegeX,0,b.aimed])
}

function countershot(b){
 const keep=b.bases[0]
 keep.hp-=Math.round(keep.max*.25);keep.flash=b.time
 b.events.push(['countershot',keep.x,0])
}

// The wagon reaches the western turn above the mine at x = -12.
// Its head start is measured on the same road as the minimap.
const turn=61+26*34/40
export function winterEscort(b){
 return b.stage===5&&!!b.difficulty&&!b.watch&&!b.daily&&!b.oath
}
export function wagonPosition(b){
 if(b.stage!==5||b.watch||b.time<50)return null
 return 14-(b.time-(b.wagonWait||0)-61)*40/34
}
function escortSize(b){
 let n=0
 for(const u of b.units)if(u.side===1&&u.type>0&&u.hp>0)n++
 return n
}
export function escortPrompt(b){
 if(!winterEscort(b)||b.time<76||b.result||b.time>=turn-1e-8&&!b.waiting)return ''
 const guards=escortSize(b)
 if(!b.waiting&&guards>=2)return ''
 const seconds=Math.max(1,Math.ceil((b.waiting?10-b.wagonWait:turn-b.time)-1e-8))
 const status=b.waiting?'Wagon stopped':'Wagon approaching'
 const action=guards+b.queue.filter(q=>q.i>0).length>=2?'Guards training':b.gold<75?'Need ◆75':'Train fighters'
 return status+' · '+Math.min(2,guards)+'/2 · '+action+' · '+seconds+'s'
}
export function passEscort(b,dt){
 if(!winterEscort(b)||b.time<turn-1e-8)return
 const wait=b.wagonWait||0
 if(b.time-wait-dt>=turn-1e-8)return
 const threatened=b.units.some(u=>u.hp>0&&u.side<0&&u.x<=-12)
 const guards=escortSize(b)
 if(threatened&&guards<2&&wait<10-1e-8){
  if(!wait)b.events.push(['stalled',-12,0])
  b.wagonWait=Math.min(10,wait+dt)
  b.clock=95+b.wagonWait
  b.waiting=true
 }else{
  b.waiting=false
  b.events.push([wait>=10-1e-8?'detour':'escorted',-12,0])
 }
}
