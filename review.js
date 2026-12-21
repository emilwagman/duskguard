import {forgeTarget,flameTime} from './terrainRules.js'
import {axeSortie,mineOrder} from './orders.js'
import {commitAim,aimedSkills,shieldShot} from './contact.js'
import {battle,burnWindow} from './battle.js'
import {daily} from './daily.js'

// Store the player's commands and a restore point every five seconds.
// Each seek then needs at most 149 simulation steps. Bound long Night
// Watch recordings to the most recent ten minutes of play.
const copy=value=>JSON.parse(JSON.stringify(value))
function applyInput(state,action,arg){
 if(['select','move','mark'].includes(action))state.lead(action,arg)
 else if(action==='order')state.command(arg)
 else if(action==='regroup')state.regroupAt(arg)
 else if(action==='hew')state.hewing(arg)
 else if(action==='prospect')state.prospect(arg)
 else if(action==='refund'||action==='next')state.revise(action,arg)
 else if(action==='train')state.train(arg)
 else if(action==='aim')commitAim(state,arg)
 else if(action==='strike')state.strike()
 else if(action==='gate')state.gateVolley()
 else if(action==='log')state.rollLog()
 else if(action==='fire')state.cast(arg,true)
 else if(action==='cast')state.cast(arg)
}

// The live checkpoint always wins. Rebuild highlights and practice opportunities
// only when replaying the compact input history reaches that exact position.
export function recorder(source,history){
 if(history&&!source.watch&&!source.daily){
  try{
   const {origin,ticks,inputs}=history
   if(Number.isInteger(ticks)&&ticks>=0&&ticks<=18150&&Array.isArray(inputs)&&inputs.length<=3000&&
      origin.stage===source.stage&&origin.difficulty===source.difficulty&&origin.oath===source.oath&&
      !origin.daily&&!origin.watch&&Math.abs(origin.state.time+ticks/30-source.time)<1e-5){
    const sim=battle(source.stage,source.perks,source.difficulty,false,source.oath,origin.seed)
    sim.restore(copy(origin))
    const log=record(sim)
    let index=0
    for(let k=0;k<=ticks&&!sim.result;k++){
     while(index<inputs.length&&inputs[index][0]===k){
      const [,action,arg]=inputs[index++]
      applyInput(sim,action,arg)
      log.command(action,arg)
     }
     if(k<ticks){sim.step(1/30);log.step()}
    }
    if(!sim.result&&index===inputs.length&&JSON.stringify(sim.checkpoint())===JSON.stringify(source.checkpoint())){
     log.attach(source)
     return log
    }
   }
  }catch{} // A damaged or outdated recording must never block the save.
 }
 return record(source)
}
function record(source){
 let tick=0
 const clips=[],moments=[]
 // Capture the first alarm before the next player command, including an
 // order issued on that same tick. The usual review still shows the loss.
 let raid=null,windup=null,missed=null
 let horn=null,exposed=null
 function hornLesson(){
  if(!exposed||source.result!==-1||exposed.tick<clips[0].tick)return null
  return {horn:true,tick:exposed.tick,practice:()=>fromSnapshot(copy(exposed.snapshot),source.arms,false,false,false,true)}
 }
 let approach=null,breach=null
 // The dock signal fires only once. Starting from its post-event snapshot
 // cannot award another retry, even after saving and resuming that attempt.
 let signal=null
 function dockRetry(){
  return signal&&source.result===-1&&source.time>=source.clock&&source.bases[1].port==='landed'
   ?copy(signal):null
 }
 function ramLesson(){
  if(!breach||source.result!==-1||breach.tick<clips[0].tick)return null
  return {ram:true,tick:breach.tick,practice:()=>fromSnapshot(copy(breach.snapshot),source.arms,false,false,true)}
 }
 let shield=null
 function shieldLesson(){
  if(!shield||source.result!==-1||shield.tick<clips[0].tick)return null
  return {shield:true,tick:shield.tick,practice:()=>fromSnapshot(copy(shield.snapshot),source.arms,false,true)}
 }
 function hammerLesson(){
  if(source.result!==-1||!missed||missed.tick<clips[0].tick)return null
  return {hammer:true,tick:missed.tick,practice:()=>fromSnapshot(copy(missed.snapshot),source.arms,true)}
 }
 function alarm(){
  if(!raid&&source.stage===10&&mineOrder(source)===0)
   raid={tick,snapshot:copy(source.checkpoint()),lost:0}
 }
 function raidLesson(){
  if(source.result!==-1||!raid?.lost||raid.tick<clips[0].tick)return null
  return {tick:raid.tick,lost:raid.lost,practice:()=>fromSnapshot(copy(raid.snapshot))}
 }
 let contact=false,minerLost=false,lesson=null
 // Store the simulation time separately. A restored recording starts at tick
 // zero even when the battle is already several minutes old.
 function remember(priority,x,label,advice){
  if(lesson&&priority<lesson.priority)return
  lesson={priority,tick,time:source.time,x,label,advice}
 }
 function setback(){
  return source.result===-1&&!source.daily&&!source.oath&&!source.watch&&
   lesson&&lesson.tick>=clips[0].tick?lesson:null
 }
 function note(label,x){
  const last=moments.at(-1)
  if(last&&tick-last.tick<60&&!source.result)return
  moments.push({tick,x,label})
 }
 function capture(){
  clips.push({tick,snapshot:copy(source.checkpoint()),inputs:[]})
  if(clips.length>121)clips.shift()
 }
 capture();alarm()
 function step(){
  tick++;alarm()
  if(source.stage===12&&!breach){
   const ram=forgeTarget(source)
   if(approach&&source.events.some(e=>e[0]==='ramHit'))breach=approach
   if(!ram)approach=null
   else if(!approach&&source.terrain.logs&&source.time>=source.terrain.ready)
    approach={tick,snapshot:copy(source.checkpoint())}
  }
  if(!shield&&shieldShot(source,true))shield={tick,snapshot:copy(source.checkpoint())}
  for(const [kind,x,,value,victim] of source.events){
   if((source.stage===3&&source.duel||source.stage===1&&!source.oath&&!source.watch)&&!source.daily){
    if(kind==='horn')horn={tick,snapshot:copy(source.checkpoint())}
    if(kind==='salvo'&&horn&&(source.bases[1].scouted||source.stage===1&&victim>0))exposed=horn
   }
   if(!missed&&source.stage===15&&source.duel&&!source.daily){
    if(kind==='windup')windup={tick,snapshot:copy(source.checkpoint())}
    if(kind==='hammer'&&!value&&windup)missed=windup
   }
   if(raid&&tick>raid.tick&&tick<=raid.tick+360&&kind==='fall'&&value===1&&victim?.type===0)raid.lost++
   if(kind==='redRetreat')note('Red miner retreats',x)
   if(kind==='raided'&&!victim)moments.push({tick,x,label:value?'Red shipment lost':'Red mine stopped'})
   if(!minerLost&&kind==='fall'&&value===1&&victim?.type===0){
    minerLost=true
    if(source.stage===12&&source.terrain?.logs&&source.time>=source.terrain.ready)
     remember(4,x,'Mine overrun','Roll a log as raiders reach the mine. Try the timing in Review before restarting.')
    else if(source.stage===10&&source.difficulty&&source.time<22&&source.terrain?.cover==null)
     remember(3,x,'First miner lost','Train an Archer first. At the mine alarm, Fall back. Tap Hold when the bell turns blue for covering fire.')
    else if(source.time<=30)remember(3,x,'First miner lost',source.stage===1?
     'A miner fell early. Train a Swordsman before expanding.':
     'Train an Archer first. Fall back during raids to bring miners home.')
    moments.push({tick,x,label:'First miner lost'})
   }
   if(!contact&&['hit','shaft','heavy'].includes(kind)){
    contact=true;note('First contact',x)
   }
   if(kind==='second')moments.push({tick,x,label:'Second shot'})
   if(kind==='direct'){
    // An arrow's damage event precedes the named skill on the same tick.
    // Replace a generic opening label, preserving unrelated highlights.
    const last=moments.at(-1)
    if(last?.label==='First contact'&&tick-last.tick<60)moments.pop()
    moments.push({tick,x,label:aimedSkills[value]})
   }
   if(kind==='warHorn'){
    if(moments.at(-1)?.label==='Charge'&&tick-moments.at(-1).tick<20)moments.pop()
    moments.push({tick,x,label:'War Horn · Volley ready'})
   }
   if(kind==='patrol'){
    const label=value===2?'Two Woodsmen':'Shield patrol'
    note(label,x)
    remember(2,x,label,'Start training '+(value===2?'an Archer':'a Swordsman')+' or a Spearman before the scout countdown ends. Only the first slot counts.')
   }
   if(kind==='reserve'&&value==='21'&&victim){
    note('Extra patrol',x)
    remember(2,x,'Extra patrol','Start training '+(victim===1?'a Swordsman':'an Archer')+' before the patrol arrives. Tap gold and choose Next if the recruit is behind others.')
   }
   if(kind==='withdraw')note('Patrol stopped',x)
   if(kind==='call')note('Will calls an Archer',x)
   if(kind==='fall'&&victim?.caller&&victim.callAt==null&&!source.daily){
    note('Will fell',x)
    remember(2,x,'Will fell','Use Long shot on the red Archer before training. Keep Will alive for six seconds to earn a second bow.')
   }
   if(kind==='ridge'){
    note(value==='hit'?'Knight broke through':value==='brace'?'Spears held':'Charge stopped',x)
    if(value==='hit')remember(4,x,'Knight charge','Keep a Spearman at the front. Hold before the blow or drag Bash onto the Knight to throw a javelin.')
   }
   if(kind==='embers'){
     if(moments.at(-1)?.label==='Fire arrows'&&tick-moments.at(-1).tick<60)moments.pop()
     moments.push({tick,x,label:'Fire log'})
   }
   if(kind==='axle'&&source.terrain.embers!==source.terrain.rolled)note('Axle broken',x)
   if(kind==='ignite')note('Fire arrows',x)
   if(kind==='forgeRam')note('Ram approaching',x)
   if(kind==='ram')note('Battering ram',x)
   if(kind==='ramHit'){
    note('Ram struck the gate',x)
    remember(4,x,'Ram at the gate',source.stage===12?'Save a log for each ram. Tap Break ram as it approaches the mine. If you have no logs, send a Knight.':'Lead a Knight and tap the ram. It rolls past your line even while under fire.')
   }
   if(kind==='fall'&&victim?.ram&&victim.logHit==null)note('Ram destroyed',x)
   if(kind==='lookout')note('Lookout on the pass',x)
   if(kind==='fall'&&victim?.lookout&&!victim.callAt)note('Horn silenced',x)
   if(kind==='ambush'){
    note(value?'Woodsmen ambush':'Ambush',x)
    remember(3,x,'Ambush',value?'The lookout saw three or more Spearmen and called Woodsmen. Shoot him before the horn or use Long shot on an axe.':'At the lookout warning, tap your Archer and use Long shot before the horn. Advancing past the mine early can prevent the ambush.')
   }
   if(kind==='stalled'){
    remember(3,x,'Wagon stopped','When raiders reach the mine, keep two fighters alive to cover the crossing. Queue replacements before the wagon arrives.')
    note('Wagon stopped',x)
   }
   if(kind==='escorted')note('Pass clear',x)
   if(kind==='detour')note('Wagon moving again',x)
   if(kind==='cover')note('Covering fire',x)
   if(kind==='harbour'&&source.stage===9&&source.difficulty===1&&!source.daily&&!source.watch&&!source.oath)
    signal=copy(source.checkpoint())
   if(kind==='harbourOut')note('Landing stopped',x)
   if(kind==='landing'){
    note('Raiders ashore',x)
    remember(3,x,'Raiders ashore','Save Volley for the dock fire. Tap Hit beacon while the countdown is running. Allow half a second for the arrows to land.')
   }
   if(kind==='timber')note('Rolling log · '+value+' hit',-12)
   if(kind==='volley')note('Volley · '+value+' hit',x)
   if(kind==='firstBow')moments.push({tick,x,label:'First enemy arrow'})
   if(kind==='silenced')note('Tower banner cut',x)
   if(kind==='countershot')remember(4,x,'Trebuchet hit','Your keep took a siege hit. Get two fighters across the centre before the shot.')
   if(kind==='fall'&&victim?.marshal)note('Aldren fell',x)
   if(kind==='escort')note(source.bases[1].escortSent&&source.units.some(u=>u.pavise)?'Tower shield arrives':'Guards join the fight',x)
   if(kind==='hammer'&&!value)remember(4,x,'Hammer strike','The hammer landed. Tap Hold just before impact with infantry in front.')
   if(kind==='salvo'){
    const hits=source.events.filter(e=>e[0]==='incoming').length
    if(source.stage===1&&victim>0)remember(4,x,'Gate guards','The volley let the guards out. Tap Hold at the horn, then Attack after the arrows land.')
    else if(victim>0&&axeSortie(source))remember(2,x,'Woodsman counterattack','Hold through the horn to stop the counterattack. If the Woodsman gets through, drag Long shot onto him.')
    else if(hits>=2)remember(2,x,'Arrows hit '+hits+' fighters',hits+' fighters took arrows. Tap Hold at the horn, then Attack after impact.')
   }
   if(kind==='salvo')note(value.split(' · ')[0],x)
   if(kind==='parry')note(source.events.some(e=>e[0]==='repel')?'Aldren staggered':source.events.some(e=>e[0]==='riposte')?'Riposte':'Parry',x)
   if(kind==='hammer')note(value?'Hammer blocked':'Hammer strike',x)
   if(kind==='rally')note(source.stage===15?'The Marshal arrives':'Gate reinforcements',x)
   if(kind==='denied')note('Ford held',x)
   if(kind==='countershot')note('Your gate struck',x)
   if(kind==='stone')note(value?'Gate struck':'Road struck',x)
   if(kind==='wall'){
    note('Tower shields',x)
    remember(3,x,'Tower shields',source.stage>=12?'Put a Swordsman or Knight first in training when the scouts arrive. If the shield advances, tap the marked Spearman and then Javelin.':source.stage===7?'Cross with two for four seconds. Train one Swordsman per shield as soon as the flag falls. Replace losses or tap a Spearman and then the shield.':'Start training a melee fighter when the scouts arrive. If the tower shield marches out, send two Swordsmen or throw a javelin.')
   }
   if(kind==='shatter'){
    note('Shield broken',x)
    if(!source.units.some(u=>u.pavise))shield=null
   }
   if(kind==='cutoff')note('Patrol cut off',x)
   if(kind==='breach')note('Gate breached',x)
   if(kind==='terrain')note(value.split(' · ')[0],x)
  }
  if(source.result)note(source.result===1?'Victory':'Defeat',source.bases[1].hp<=0?21:source.bases[0].hp<=0?-21:null)
  while(moments.length&&moments[0].tick<clips[0].tick)moments.shift()
  if(tick%150===0&&!source.result)capture()
 }
 function command(name,arg){
  clips.at(-1).inputs.push([tick,name,arg])
 }
 function reader(){
  let current=-1,state,index,clip
  function seek(target){
   target=Math.max(clips[0].tick,Math.min(tick,Math.floor(target)))
   const chosen=clips[Math.min(clips.length-1,Math.floor((target-clips[0].tick)/150))]
   if(clip!==chosen||target<current){
    clip=chosen
    const c=copy(clip.snapshot)
    state=battle(c.stage,c.perks,c.difficulty,c.watch,c.oath,c.seed)
    if(c.daily)daily(new Date(c.daily)).setup(state)
    state.restore(c)
    current=clip.tick
    index=0
   }
   for(;;){
    while(index<clip.inputs.length&&clip.inputs[index][0]===current){
     const [,action,arg]=clip.inputs[index++]
     applyInput(state,action,arg)
    }
    if(current===target)return state
    state.step(1/30)
    current++
   }
  }
  return {seek,first:clips[0].tick,last:tick,moments:moments.filter(m=>m.tick>=clips[0].tick)}
 }
 function history(){
  if(source.daily||source.watch)return
  const first=clips[0],inputs=[]
  for(const clip of clips)for(const [at,key,arg] of clip.inputs){
   if(inputs.length===3000)return
   inputs.push([at-first.tick,key,arg])
  }
  return {origin:first.snapshot,ticks:tick-first.tick,inputs}
 }
 return {attach:live=>{source=live},history,step,command,reader,setback,dockRetry,hornLesson,raidLesson,hammerLesson,shieldLesson,ramLesson}
}

// A short, isolated rehearsal. The original reader retains its own live
// objects and command stream, even if the player repeats this point.
export function rehearse(source){
 if(source.result||source.daily||source.oath||source.watch)return null
 return fromSnapshot(copy(source.checkpoint()),source.arms)
}
function fromSnapshot(c,arms,hammer=false,shield=false,ram=false,horn=false){
 const state=battle(c.stage,c.perks,c.difficulty,false,false,c.seed)
 state.restore(c)
 state.arms=arms
 state.lead('select',-1)
 const initial=state.losses
 let ticks=0,started=false,workersLost=0
 let outcome='',settledAt=Infinity
 const limit=ram?450:360
 let rolled=false,lit=false
 const done=()=>ticks>=settledAt||!!state.result||ticks>=limit
 function fireOption(){
  if(!ram||done()||rolled||outcome||!burnWindow(state))return null
  return Math.ceil(18-state.mana)
 }
 return {
  state,
  throwAtShield(){
   if(!shield||started||done())return false
   const guide=shieldShot(state)
   if(!guide)return false
   if(!state.selected){
    state.lead('select',state.units.indexOf(guide.bow))
    return true
   }
   started=commitAim(state,state.units.indexOf(guide.target))
   if(started)state.lead('select',-1)
   return started
  },
  get fireWait(){return fireOption()},
  get rolled(){return rolled},
  get lit(){return lit},
  burnRam(){
   const wait=fireOption()
   if(wait==null)return false
   // Waiting advances the original battle, without borrowing Volley.
   if(wait>0){
    if(started)return false
    started=true
    return true
   }
   if(!state.cast(burnWindow(state).x,true))return false
   started=true
   return true
  },
  rollLog(){
   if(done()||ram&&(rolled||outcome||state.barrage?.fire)||!state.rollLog())return false
   rolled=true
   started=true
   return true
  },
  order(i){
   if(done()||outcome||![0,1,2].includes(i))return
   started=true
   state.command(i)
  },
  advance(){
   if(!started||done())return
   state.step(1/30)
   for(const [kind,,,side,victim] of state.events)if(kind==='fall'&&side===1&&victim?.type===0)workersLost++
   if(horn&&!outcome&&state.events.some(e=>e[0]==='salvo')){
    outcome=state.events.some(e=>e[0]==='incoming')?'Volley hit':state.events.some(e=>e[0]==='block')?'Blocked':'Evaded'
    settledAt=ticks+(state.stage===1?69:30)
   }
   if(ram&&!outcome){
    if(rolled&&state.events.some(e=>e[0]==='embers'))lit=true
    if(state.events.some(e=>e[0]==='ramHit'))outcome='Gate hit'
    else if(lit){
     if(state.events.some(e=>e[0]==='scorched'))outcome='Volley restored'
    }else if(state.events.some(e=>e[0]==='axle'))outcome='Axle broken'
    else if(!forgeTarget(state)&&!flameTime(state))outcome='Ram stopped'
    if(outcome)settledAt=ticks+(lit?12:32)
   }
   if(shield&&!outcome){
    if(state.events.some(e=>e[0]==='shatter'))outcome='Shield broken'
    else if(!state.shots.some(a=>a.javelin))outcome='Target fell'
    if(outcome)settledAt=ticks+26
   }
   if(hammer&&!outcome){
    const blow=state.events.find(e=>e[0]==='hammer'||e[0]==='repel')
    if(blow)outcome=blow[0]==='repel'?'Parried':blow[3]?'Blocked':'Hit'
    else if(!state.units.some(u=>u.overhead))outcome='Avoided'
    // Let the recoil and the Marshal’s stagger read before freezing.
    if(outcome)settledAt=ticks+13
   }
   ticks++
  },
  get outcome(){return outcome},
  get done(){return done()},
  get started(){return started},
  get left(){return Math.ceil((limit-ticks)/30)},
  get workersLost(){return workersLost},
  get lost(){return state.losses-initial},
  get miners(){return state.units.filter(u=>u.side===1&&!u.type&&u.hp>0).length}
 }
}
