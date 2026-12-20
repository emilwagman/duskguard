import {battle,roster,stages} from './battle.js'
import {commitAim,flight,advanceCharge,aimedSkills} from './contact.js'

// Use the campaign roster boundary so reordering battles cannot award a
// recruit early. Only a first clear automatically opens the practice field.
export function recruitAfter(b){
 if(!b||b.daily||b.watch||b.oath||b.result!==1)return
 const next=stages[b.stage]?.[2]
 if(next>b.limit)return next-1
}
const exercises={
 2:['Aim past the guard at the red archer.','Your shot reached the back line. Keep archers behind swords.'],
 3:['Throw a javelin at the knight.','A javelin hits knights especially hard. Keep spears in front.'],
 4:['Charge the middle of the line.','A charge can hit four foes. Lead with knights against gates.']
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
  place(-1,1,.9,-1.2)
  target=place(-1,1,1.9,0)
  place(-1,1,2.85,1.2)
 }
 let fired=false,done=false,success=false
 function fire(index=state.units.indexOf(target)){
  if(fired||!commitAim(state,index))return false
  fired=true
  return true
 }
 // No income, AI or reinforcements during a drill. Only advance the
 // committed attack and its impact, using the same physics as a battle.
 function step(dt){
  state.events.length=0;state.time+=dt
  if(!fired||done)return
  hero.moving=false
  if(hero.charge!=null)advanceCharge(state,hero,dt)
  flight(state,dt)
  if(hero.charge!=null||state.shots.length)return
  hero.moving=false
  done=true
  const hits=state.units.filter(u=>u.hp<u.max)
  success=type===4?hits.length===3:hits.includes(target)
  for(const u of hits)if(u.hp<=0)state.events.push(['fall',u.x,u.z,u.side,u])
  state.units=state.units.filter(u=>u.hp>0)
 }
 return {state,fire,step,skill:aimedSkills[type],get fired(){return fired},get done(){return done},
 get message(){return !done?exercises[type][0]:success?exercises[type][1]:type===2?'You hit the guard. Aim at the archer behind him.':'Aim for the center to hit all three.'}}
}
