import {battle,roster,stages,equipWoodsman} from './battle.js'
import {secondTarget,commitAim,flight,advanceCharge,aimedSkills,attack} from './contact.js'

// Use the campaign roster boundary so reordering battles cannot award a
// recruit early. Only a first clear automatically opens the practice field.
export function recruitAfter(b){
 if(!b||b.daily||b.watch||b.oath||b.result!==1)return
 const next=stages[b.stage]?.[2]
 if(next>b.limit)return next-1
}
export function practiceAfter(b){
 if(b?.stage===2&&b.result===1&&!b.oath&&!b.watch&&!b.daily)return 1
 return recruitAfter(b)
}
export function earnedDrills(cleared){
 const list=[]
 for(let stage=1;stage<=Math.min(cleared,stages.length);stage++){
  const type=practiceAfter({stage,limit:stages[stage-1][2],result:1})
  if(type)list.push({stage,type})
  if(type===2)list.push({stage,type,rescue:true})
 }
 return list
}
const exercises={
 2:['Shoot over the guard. Tap the red archer.','Over the guard, straight to the bowman.'],
 3:['Tap the Knight to throw a javelin.','Charge stopped! He’s staggered for two seconds.'],
 4:['Tap the last soldier to hit all four.','Four down! Charge the rear of a packed line.']
}
export function drill(type,arms=0){
 const stage=stages.findIndex(row=>row[2]===type+1)+1
 const state=battle(stage,[0,0,0],1,false,false,113)
 state.units=[];state.arms=arms;state.veins=0;state.crossing=false
 function place(side,k,x,z){
  const [, ,hp,damage,range,delay]=roster[k]
  const u={side,type:k,x,z,hp,max:hp,damage,range,delay,cd:0,walk:0}
  state.units.push(u)
  return u
 }
 const hero=state.selected=place(1,type,type===2?-3.8:-2.8,0)
 let target
 if(type===2){
  place(-1,1,.6,.6)
  target=place(-1,2,3.55,-.4)
 }else if(type===3)target=place(-1,4,2.9,0)
 else{
  place(-1,1,-.75,-1.3)
  place(-1,1,.45,.8)
  place(-1,1,1.66,-1.3)
  target=place(-1,1,2.8,.8)
 }
 state.practiceTarget=target
 let fired=false,done=false,success=false,hitCount=0
 // A tap on a stationary foe shows the same guide as a dragged shot.
 // Aimed releases and the moving rescue need no additional wind-up.
 let drawing=null
 function draw(index=state.units.indexOf(target)){
  const foe=state.units[index]
  if(type!==2||fired||drawing||state.aim||!foe||foe.side!==-1||foe.hp<=0)return false
  drawing={index,start:state.time}
  state.aim={target:foe,pull:0}
  return true
 }
 function fire(index=state.units.indexOf(target)){
  if(fired||drawing||!commitAim(state,index))return false
  delete state.practiceTarget
  if(type===3)target.rushing=true
  if(type===2&&state.units[index]===target){
   const guard=state.units[1],shot=state.shots.at(-1)
   guard.duckAt=state.time+shot.duration*(guard.x-hero.x)/(target.x-hero.x)
  }
  fired=true
  return true
 }
 // Leave the rescue available even if the player skips the bonus arrow.
 function followUp(){
  return done&&success&&type===2&&secondTarget(state)
 }
 function bowAction(){
  if(!done||!success||type!==2)return null
  if(followUp())return {phase:'ready',left:Math.min(1,(hero.secondUntil-state.time)/2)}
  if(state.shots.length)return {phase:'flight'}
  return {phase:state.units[1].hp<state.units[1].max?'hit':'expired'}
 }
 function second(){
  if(!followUp()||!state.strike())return false
  delete state.practiceTarget
  return true
 }
 // No income, AI or reinforcements during a drill. Only advance the
 // committed attack and its impact, using the same physics as a battle.
 function step(dt){
  state.events.length=0;state.time+=dt
  if(drawing){
   const progress=(state.time-drawing.start)/.36
   state.aim.pull=Math.min(1,progress*1.35)
   if(progress<1)return
   const {index}=drawing
   drawing=null
   delete state.aim
   fire(index)
   return
  }
  if(done&&success&&type===2){
   // The guard recovers from his duck, looks back, then bolts for his gate.
   const guard=state.units[1],age=state.time-state.honourAt
   flight(state,dt)
   if(!followUp()){
    delete state.practiceTarget
    if(!state.shots.length)state.celebrateAt??=state.time
   }
   if(guard.flash!=null&&state.time-guard.flash<.29){
    guard.moving=false
   }else if(age>.28&&guard.x<26){
    guard.moving=true
    guard.x=Math.min(26,guard.x+dt*Math.min(followUp()?2.45:4.4,14*(age-.28)))
    guard.walk+=dt*14
   }else guard.moving=false
   return
  }
  if(!fired||done)return
  hero.moving=false
  if(hero.charge!=null)advanceCharge(state,hero,dt)
  if(type===3&&target.rushing){
   target.moving=true
   target.x-=2.85*dt
   target.walk+=10*dt
  }
  flight(state,dt)
  if(type===3&&!target.rushing)target.moving=false
  if(hero.charge!=null||state.shots.length)return
  hero.moving=false
  done=true
  const hits=state.units.filter(u=>u.hp<u.max)
  hitCount=hits.length
  success=type===4?hitCount===4:hits.includes(target)
  if(success){
   state.honourAt=state.time
   if(type!==2)state.celebrateAt=state.time
  }
  if(followUp())state.practiceTarget=followUp()
  for(const u of hits)if(u.hp<=0)state.events.push(['fall',u.x,u.z,u.side,u])
  state.units=state.units.filter(u=>u.hp>0)
 }
 return {state,fire,draw,step,followUp,second,bowAction,get success(){return success},skill:aimedSkills[type],get fired(){return fired},get done(){return done},
 get message(){
  if(followUp())return 'Tap the guard or Second shot.'
  if(bowAction()?.phase==='flight')return 'Second shot away!'
  if(bowAction()?.phase==='hit')return state.feather?'Two hits!':'Two hits! Repeat at Stonebridge for a gold feather.'
  if(bowAction()?.phase==='expired')return 'Archer down! Retry to hit the guard too.'
  return !done?type===2&&fired?'Arrow away!':exercises[type][0]:success?exercises[type][1]:type===2?'You hit the guard. Aim at the archer behind him.':hitCount+' of 4 · Aim farther back.'}}
}

// A second, optional shot after Westford. Freeze the economy and recruits.
// The first blow decides the exercise, including arrows still in flight.
export function rescue(arms=0){
 const state=battle(2,[0,0,0],1,false,false,113)
 const miner=state.units.find(u=>u.type===0)
 const hero=state.selected=state.units.find(u=>u.side===1&&u.type===2)
 const foe=state.units.find(u=>u.side<0&&u.type===1)
 equipWoodsman(foe,foe.max/roster[1][2])
 state.units=[hero,miner,foe]
 state.arms=arms;state.veins=0
 hero.x=-3.9;miner.x=-1.85;foe.x=4.05
 miner.nell=true
 miner.z=foe.z=.3
 let done=false,fired=false,success=false
 function fire(index=state.units.indexOf(foe)){
  if(done||fired||state.units[index]!==foe||!commitAim(state,index))return false
  fired=true
  return true
 }
 function step(dt){
  state.events.length=0
  state.time+=dt
  if(done)return
  flight(state,dt)
  if(foe.hp<=0){
   success=done=true
   state.events.push(['fall',foe.x,foe.z,foe.side,foe])
   miner.saluteAt=state.time
   state.units.pop()
   return
  }
  foe.moving=foe.x-miner.x>foe.range
  if(foe.moving){
   foe.x=Math.max(miner.x+foe.range,foe.x-3*dt)
   foe.walk+=10*dt
  }else attack(state,foe,miner)
  if(miner.hp<miner.max){
   done=true
   state.shots.length=0
  }
 }
 return {state,step,fire,rescue:true,skill:aimedSkills[2],
  get done(){return done},get fired(){return fired},get success(){return success},
  get message(){
   if(done)return success?'Nell is safe. Her lamp now shines in camp.':'The axe landed first. Shoot while he’s running.'
   return fired?'Arrow away!':'Stop the Woodsman before he reaches Nell.'
  }}
}

// Practice a real Hold transition against a single approaching swordsman.
// A second tap after the approach begins is the player's timing decision.
export function steelDrill(arms=0){
 const state=battle(3,[0,0,0],1,false,false,113)
 const hero=state.selected=state.units.find(u=>u.type===1&&u.side===1)
 const foe=state.units.find(u=>u.type===1&&u.side===-1)
 state.arms=arms;state.units=[hero,foe];state.veins=0
 hero.x=-1.1;foe.x=4.2;hero.z=foe.z=0
 state.command(2)
 let started=false,fired=false,done=false,success=false
 function fire(){
  if(done||fired)return false
  if(!started){started=true;return true}
  state.command(1)
  fired=true
  return true
 }
 function step(dt){
  state.events.length=0
  state.time+=dt
  if(done||!started)return
  foe.moving=foe.x-hero.x>foe.range+.001
  if(foe.moving){
   foe.x=Math.max(hero.x+foe.range,foe.x-2.6*dt)
   foe.walk+=10*dt
  }else attack(state,foe,hero)
  if(hero.hp<hero.max){
   done=true
   success=foe.hp<foe.max
  }
 }
 return {state,fire,step,steel:true,get started(){return started},get fired(){return fired},
  get skill(){return started?'Hold':'Face opponent'},get success(){return success},get done(){return done},
  get message(){
   if(done)return success?'Riposte! Your sword struck back.':fired?'Too early. Wait until he is closer.':'Too late. Tap Hold as he closes in.'
   if(!started)return 'Your new blade strikes back after a close parry.'
   if(fired)return 'Braced'
   return foe.x-hero.x<2.66?'Hold now!':'Wait for him to come close.'
  }}
}
